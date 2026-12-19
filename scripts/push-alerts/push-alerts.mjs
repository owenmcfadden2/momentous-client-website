/*
 * Phone alerts checker. Runs every 10 minutes from GitHub Actions.
 * Looks for things worth an alert and sends each one once to every phone that picked that type:
 *   tipoff     a client's game starts
 *   clutch     a client's made shot in the last 2:00 of the 2nd half or OT that ties the game or takes the lead
 *   gameday    one morning alert (from 9 AM Pacific) listing every client who plays today, with tip
 *              times in each phone's own time zone
 *   halftime   his line and the score at the half
 *   bighalf    at the half, only when he has 15+ PTS or is on double-double pace (5+ in two of PTS/REB/AST/STL/BLK)
 *   close      his game is within 5 points with 4 minutes or less left in the 2nd half or overtime
 *   final      his line and the result when the game ends
 *   standout   a client's game is final and the line clears the Standout bar (same rule as the site)
 *   milestone  a client passes a career milestone, checked live during the game
 *   birthday   a client's birthday, sent from 8 AM Pacific
 *   HS games   high school stats come in only when the sheet is updated, so for HS clients
 *              followers get a game-day alert (from 9 AM Pacific) and a tip-off alert when
 *              the sheet has a Time column (for example 7:00 PM, Pacific)
 * Phones sign up in the app (bell in the top bar); sign-ups live in Cloudflare KV.
 * Each alert is remembered in KV ("sent:<key>") so it is never sent twice.
 *
 * Environment:
 *   VAPID_PRIVATE_KEY   push signing key (GitHub secret)
 *   CF_API_TOKEN        Cloudflare token with Workers KV Storage: Edit
 *   CF_ACCOUNT_ID, CF_KV_NAMESPACE_ID
 *   DAY=YYYY-MM-DD      check a different game day (default: tonight)
 *   DRY_RUN=1           print the alerts instead of sending (and don't mark them sent)
 *   TEST=1              send one test alert to every phone and stop
 */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import { sendPush } from "../../lib/webpush.mjs";
import { collect, gameDay, matches } from "../daily-email/daily-email.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "../..");
const ESPN = "https://site.api.espn.com/apis/site/v2/sports/basketball/mens-college-basketball/";
const ATHLETE = "https://site.web.api.espn.com/apis/common/v3/sports/basketball/mens-college-basketball/athletes/";
const DRY = !!process.env.DRY_RUN;

// ---------- site data
function loadData() {
  const ctx = { window: {} };
  vm.createContext(ctx);
  for (const f of ["data/players.js", "data/manual-schedules.js", "data/birthdays.js", "js/milestones-config.js"]) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, f), "utf8"), ctx, { filename: f });
  }
  const w = ctx.window;
  return { players: (w.PORTAL && w.PORTAL.players) || [], manual: w.MANUAL_SCHEDULES || {}, birthdays: w.BIRTHDAYS || [],
    milestones: w.MILESTONES || {}, isMajor: w.MILESTONE_IS_MAJOR || (() => false) };
}

// ---------- Cloudflare KV over the REST API
const KV = `https://api.cloudflare.com/client/v4/accounts/${process.env.CF_ACCOUNT_ID}/storage/kv/namespaces/${process.env.CF_KV_NAMESPACE_ID}`;
const kvHeaders = () => ({ Authorization: "Bearer " + process.env.CF_API_TOKEN });
async function kvList(prefix) {
  const keys = []; let cursor = "";
  do {
    const r = await fetch(`${KV}/keys?prefix=${encodeURIComponent(prefix)}&limit=1000${cursor ? "&cursor=" + cursor : ""}`, { headers: kvHeaders() });
    const j = await r.json();
    if (!j.success) throw new Error("KV list failed: " + JSON.stringify(j.errors));
    keys.push(...j.result.map((k) => k.name));
    cursor = j.result_info && j.result_info.cursor;
  } while (cursor);
  return keys;
}
async function kvGet(key) {
  const r = await fetch(`${KV}/values/${encodeURIComponent(key)}`, { headers: kvHeaders() });
  return r.ok ? r.text() : null;
}
async function kvPut(key, value, ttl) {
  const r = await fetch(`${KV}/values/${encodeURIComponent(key)}${ttl ? "?expiration_ttl=" + ttl : ""}`, { method: "PUT", headers: kvHeaders(), body: value });
  if (!r.ok) throw new Error("KV put failed: " + r.status);
}
async function kvDelete(key) { await fetch(`${KV}/values/${encodeURIComponent(key)}`, { method: "DELETE", headers: kvHeaders() }); }

// ---------- helpers
async function getJSON(url) {
  for (let i = 0; i < 3; i++) {
    try { const r = await fetch(url, { signal: AbortSignal.timeout(15000) }); if (r.ok) return await r.json(); } catch (e) {}
    await new Promise((res) => setTimeout(res, 1200 * (i + 1)));
  }
  throw new Error("ESPN unavailable: " + url);
}
const num = (v, made) => { if (v == null || v === "") return NaN; let s = String(v); if (made) s = s.split("-")[0]; return parseFloat(s); };
const TRACKED = [["PTS", "PTS"], ["REB", "REB"], ["AST", "AST"], ["FG", "FG", true], ["3PM", "3PT", true], ["FT", "FT", true], ["STL", "STL"], ["BLK", "BLK"]];
const tracked = (stats) => Object.fromEntries(TRACKED.map(([k, l, m]) => [k, num(stats && stats[l], m)]));
const fmtN = (v) => Number(v).toLocaleString("en-US");
const lineText = (s) => [["PTS", "PTS"], ["REB", "REB"], ["AST", "AST"]].map(([k, l]) => (s[k] ?? "0") + " " + l).join(", ") +
  (s.STL && Number(s.STL) >= 3 ? ", " + s.STL + " STL" : "") + (s.BLK && Number(s.BLK) >= 3 ? ", " + s.BLK + " BLK" : "");
const siteWord = (site) => (site === "A" ? "at " : "vs ");
const slugOf = (p) => p.id;

// ---------- Full-game updates: every client line once the game is final
function finalAlerts(day, lines) {
  const out = [];
  for (const l of lines) {
    if (!l.final || (!l.stats && l.note !== "DNP")) continue;
    if (l.stats && isNaN(parseFloat(l.stats.PTS))) continue; // stats not entered on the sheet yet
    out.push({
      key: `final:${day}:${slugOf(l.p)}`, type: "final", player: l.p.id,
      title: "Final: " + l.p.name + (l.stats && isStandout(l.stats) ? " ★" : ""),
      body: (l.stats ? lineText(l.stats) : "Did not play") + " · " + (l.final.won ? "W " : "L ") + l.final.text + " " + siteWord(l.site) + l.opp,
      url: "player.html?id=" + encodeURIComponent(l.p.id)
    });
  }
  return out;
}

// ---------- 1. Standout games (final only, so the line can't change after the alert)
function standoutAlerts(day, lines) {
  const out = [];
  for (const l of lines) {
    if (!l.stats || !l.final) continue;
    if (!isStandout(l.stats)) continue;
    out.push({
      key: `standout:${day}:${slugOf(l.p)}`, type: "standout", player: l.p.id,
      title: "Standout: " + l.p.name,
      body: lineText(l.stats) + " · " + (l.final.won ? "W " : "L ") + l.final.text + " " + siteWord(l.site) + l.opp,
      url: "player.html?id=" + encodeURIComponent(l.p.id)
    });
  }
  return out;
}
const pair = (v) => { const m = String(v ?? "").match(/^(\d+)-(\d+)$/); return m ? [Number(m[1]), Number(m[2])] : [0, 0]; };
const n0 = (v) => { const x = parseFloat(v); return isNaN(x) ? 0 : x; };
function isStandout(s) { // same rule as the site and the nightly email
  if (!s || s.PTS === "" || s.PTS == null || isNaN(parseFloat(s.PTS))) return false;
  const fg = pair(s.FG), ft = pair(s.FT);
  return n0(s.PTS) + 0.8 * n0(s.REB) + n0(s.AST) + 1.5 * n0(s.STL) + 1.5 * n0(s.BLK) - 0.3 * (fg[1] - fg[0]) - 0.15 * (ft[1] - ft[0]) - 0.4 * n0(s.TO) >= 18;
}

// ---------- 2. Milestones, live: career before this game + this game's box score so far
async function careerBefore(p, eventId) {
  const st = await getJSON(ATHLETE + p.espnId + "/stats");
  const cat = (st.categories || []).find((c) => c.name === "totals");
  if (!cat) return null;
  const labels = cat.labels || [];
  const row = (s) => Object.fromEntries(labels.map((l, i) => [l, (s || [])[i]]));
  const seasons = cat.statistics || [];
  const career = cat.totals && cat.totals.length ? tracked(row(cat.totals)) : null;
  const season = seasons.length ? tracked(row(seasons[seasons.length - 1].stats)) : null;
  if (!career || !season) return null;
  // This season from the game log (current), leaving out tonight's game
  const gl = await getJSON(ATHLETE + p.espnId + "/gamelog");
  const seen = new Set(), sum = Object.fromEntries(TRACKED.map(([k]) => [k, 0]));
  for (const t of gl.seasonTypes || []) for (const c of t.categories || []) for (const e of c.events || []) {
    if (seen.has(e.eventId) || String(e.eventId) === String(eventId)) continue;
    seen.add(e.eventId);
    const s = tracked(Object.fromEntries((gl.labels || []).map((l, i) => [l, (e.stats || [])[i]])));
    for (const [k] of TRACKED) if (!isNaN(s[k])) sum[k] += s[k];
  }
  return Object.fromEntries(TRACKED.map(([k]) => [k, career[k] - season[k] + sum[k]]));
}
// Tip-off, half-time and milestones all come from tonight's live box scores
async function liveAlerts(day, data) {
  const out = [];
  const board = await getJSON(ESPN + "scoreboard?groups=50&limit=500&dates=" + day.replace(/-/g, ""));
  const roster = data.players.filter((p) => p.espnId && !p.hidden && p.level !== "High School");
  for (const e of board.events || []) {
    const st = e.status && e.status.type; if (!st || st.state === "pre") continue;
    let sum; try { sum = await getJSON(ESPN + "summary?event=" + e.id); } catch (err) { continue; }
    const c = e.competitions[0];
    const period = Number(e.status.period) || 0, clock = Number(e.status.clock) || 0;
    // Half-time: ESPN's halftime status, or the first few minutes of the 2nd half in case a run missed the break
    const atHalf = st.state === "in" && (st.name === "STATUS_HALFTIME" || (period === 2 && clock >= 15 * 60));
    const tipped = st.state === "in" && period === 1;
    const sideOf = (teamId) => (c.competitors || []).find((t) => String(t.team.id) === String(teamId)) || {};
    const scoreLine = (teamId) => { const us = sideOf(teamId), them = (c.competitors || []).find((t) => t !== us) || {};
      return ((us.team && us.team.abbreviation) || "") + " " + (us.score || 0) + ", " + ((them.team && them.team.abbreviation) || "") + " " + (them.score || 0); };
    // Clutch shots: a client's made basket or free throw in the last 2:00 of the 2nd half or any overtime
    // that ties the game or puts his team ahead (it was tied or behind before the shot)
    {
      const homeId = String(((c.competitors || []).find((t) => t.homeAway === "home") || {}).team?.id || "");
      let prevH = 0, prevA = 0;
      for (const pl of sum.plays || []) {
        const h = Number(pl.homeScore), aw = Number(pl.awayScore);
        if (pl.scoringPlay && isFinite(h) && isFinite(aw)) {
          const per = Number(pl.period && pl.period.number) || 0;
          const mm = /^(\d+):(\d+)/.exec((pl.clock && pl.clock.displayValue) || ""), left = mm ? Number(mm[1]) * 60 + Number(mm[2]) : 999;
          const shooter = String(((pl.participants || [])[0] || {}).athlete?.id || "");
          const p = shooter && roster.find((x) => String(x.espnId) === shooter);
          const fresh = !pl.wallclock || Date.now() - new Date(pl.wallclock).getTime() < 20 * 60 * 1000;
          if (p && per >= 2 && left <= 120 && fresh) {
            const home = String(pl.team && pl.team.id) === homeId;
            const us = home ? h : aw, them = home ? aw : h, usB = home ? prevH : prevA, themB = home ? prevA : prevH;
            if (us >= them && usB <= themB && !(us === them && usB === themB)) {
              const side = sideOf(pl.team && pl.team.id), other = (c.competitors || []).find((t) => t !== side) || {};
              const ab = (t) => (t.team && t.team.abbreviation) || "";
              const what = us === them ? "ties it " + us + "-" + them : (usB === themB ? "puts " + ab(side) + " ahead " : "gives " + ab(side) + " the lead ") + us + "-" + them;
              const perName = per === 2 ? "2nd half" : per === 3 ? "OT" : (per - 2) + "OT";
              out.push({ key: `clutch:${e.id}:${pl.id}`, type: "clutch", player: p.id, title: "Clutch: " + p.name,
                body: (pl.text || p.name + " scores") + ", " + what + " with " + ((pl.clock && pl.clock.displayValue) || "") + " left in " + perName + ". vs " + ((other.team && other.team.location) || "") + ".",
                url: "index.html" });
            }
          }
          prevH = h; prevA = aw;
        }
      }
    }
    const tipSeen = new Set(), closeSeen = new Set();
    for (const tb of (sum.boxscore && sum.boxscore.players) || []) {
      for (const g of tb.statistics || []) for (const a of g.athletes || []) {
        const p = roster.find((x) => String(x.espnId) === String(a.athlete.id));
        if (!p) continue;
        const us = sideOf(tb.team.id), them = (c.competitors || []).find((t) => t !== us) || {};
        const vs = (us.homeAway === "away" ? "at " : "vs ") + ((them.team && them.team.location) || "");
        // Tip-off: one alert per team per game, naming every client on that team
        if (tipped && !tipSeen.has(p.id)) {
          tipSeen.add(p.id);
          const tk = `tipoff:${e.id}:team${tb.team.id}`;
          let t = out.find((x) => x.key === tk);
          if (!t) { t = { key: tk, type: "tipoff", players: [], names: [], altKeys: [], team: (us.team && us.team.location) || p.school, vs, url: "index.html" }; out.push(t); }
          t.players.push(p.id); t.names.push(p.name); t.altKeys.push(`tipoff:${e.id}:${p.id}`); // older per-player keys, so a game already alerted isn't sent again
          const list = t.names.length === 1 ? t.names[0] : t.names.length === 2 ? t.names.join(" and ") : t.names.slice(0, -1).join(", ") + " and " + t.names[t.names.length - 1];
          t.title = "Tip-off: " + (t.names.length === 1 ? t.names[0] : t.team);
          t.body = t.team + " " + vs + " is underway" + (t.names.length > 1 ? " with " + list : "") + ".";
        }
        if (!a.stats || !a.stats.length) continue;
        const raw = Object.fromEntries((g.labels || []).map((l, i) => [l, a.stats[i]]));
        if (atHalf) {
          out.push({ key: `halftime:${e.id}:${p.id}`, type: "halftime", player: p.id, title: "Half-time: " + p.name, body: lineText(raw) + " · " + scoreLine(tb.team.id) + " " + vs,
            url: "player.html?id=" + encodeURIComponent(p.id) });
          const h = tracked(raw), pts = h.PTS || 0, dd = ["PTS", "REB", "AST", "STL", "BLK"].filter((k) => (h[k] || 0) >= 5).length >= 2;
          if (pts >= 15 || dd) out.push({ key: `bighalf:${e.id}:${p.id}`, type: "bighalf", player: p.id,
            title: "Big first half: " + p.name, body: lineText(raw) + (pts >= 15 ? "" : ", on double-double pace") + " · " + scoreLine(tb.team.id) + " " + vs,
            url: "player.html?id=" + encodeURIComponent(p.id) });
        }
        // Close game: within 5 points with 4:00 or less left in the 2nd half or overtime
        if (st.state === "in" && period >= 2 && clock > 0 && clock <= 240 && st.name !== "STATUS_HALFTIME" && !closeSeen.has(p.id)) {
          const a = Number(us.score), b = Number(them.score);
          if (isFinite(a) && isFinite(b) && Math.abs(a - b) <= 5) {
            closeSeen.add(p.id);
            const ab = (t) => (t.team && t.team.abbreviation) || "", left = (st.shortDetail || "").replace(/\s+-\s+/, " ");
            const lead = a === b ? "Tied " + a + "-" + b : (a > b ? ab(us) : ab(them)) + " leads " + Math.max(a, b) + "-" + Math.min(a, b);
            out.push({ key: `close:${e.id}:${p.id}`, type: "close", player: p.id, title: "Close game: " + p.name,
              body: lead + ", " + left + ". " + ((us.team && us.team.location) || p.school) + " " + vs + ".", url: "index.html" });
          }
        }
        const tonight = tracked(raw);
        if (!TRACKED.some(([k]) => tonight[k] > 0)) continue;
        let before; try { before = await careerBefore(p, e.id); } catch (err) { console.log("Career for", p.name, "unavailable:", err.message); continue; }
        if (!before) continue;
        const opp = (c.competitors || []).find((t) => String(t.team.id) !== String(tb.team.id)) || {};
        const when = st.state === "in" ? "Live, " + (st.shortDetail || "").replace(/\s+-\s+/, " ") : "Final";
        for (const [k] of TRACKED) {
          const b = before[k], after = b + (tonight[k] || 0);
          if (isNaN(b)) continue;
          for (const t of data.milestones[k] || []) {
            if (b < t && after >= t) {
              out.push({
                key: `milestone:${p.id}:${k}:${t}`, type: "milestone", player: p.id,
                title: (data.isMajor(k, t, p.id) ? "★ " : "") + p.name + ": " + fmtN(t) + " career " + k,
                body: when + " " + (opp.homeAway === "home" ? "at " : "vs ") + ((opp.team && opp.team.location) || "") + ". " + fmtN(after) + " " + k + " for his career.",
                url: "player.html?id=" + encodeURIComponent(p.id) + "#career"
              });
            }
          }
        }
      }
    }
  }
  return out;
}

// ---------- Morning game-day lineup: every college client who plays today, from 9 AM Pacific
async function gamedayAlert(data, now = new Date()) {
  const ptHour = Number(new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", hour: "numeric", hourCycle: "h23" }).format(now));
  if (ptHour < 9 || ptHour >= 14) return [];
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles" }).format(now);
  const board = await getJSON(ESPN + "scoreboard?groups=50&limit=500&dates=" + today.replace(/-/g, ""));
  const roster = data.players.filter((p) => !p.hidden && p.level !== "High School" && p.school);
  const games = [];
  for (const e of board.events || []) {
    const c = e.competitions && e.competitions[0]; if (!c) continue;
    const st = e.status && e.status.type; if (!st || st.state === "post") continue;
    for (const side of c.competitors || []) {
      const who = roster.filter((p) => matches(side.team, p.school)); if (!who.length) continue;
      const them = (c.competitors || []).find((t) => t !== side) || {};
      games.push({ tip: new Date(e.date), names: who.map((p) => p.name.split(" ").slice(-1)[0]), vs: (side.homeAway === "away" ? "at " : "vs ") + ((them.team && them.team.abbreviation) || "") });
    }
  }
  if (!games.length) return [];
  games.sort((a, b) => a.tip - b.tip);
  const n = games.reduce((t, g) => t + g.names.length, 0);
  const bodyFor = (tz) => {
    const z = tz || "America/New_York";
    const time = (d) => d.toLocaleTimeString("en-US", { timeZone: z, hour: "numeric", minute: "2-digit" }).replace(":00", "");
    const zone = new Intl.DateTimeFormat("en-US", { timeZone: z, timeZoneName: "short" }).formatToParts(games[0].tip).find((x) => x.type === "timeZoneName").value;
    return games.map((g) => time(g.tip) + " " + g.names.join(", ") + " " + g.vs).join(" · ") + " (" + zone + ")";
  };
  return [{ key: `gameday:${today}`, type: "gameday", title: n + (n === 1 ? " client plays today" : " clients play today"), body: bodyFor(""), bodyFor, url: "tonight.html" }];
}

// ---------- 3. Birthdays, from 8 AM Pacific
function birthdayAlerts(data, now = new Date()) {
  const pt = new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", hourCycle: "h23" }).formatToParts(now);
  const get = (t) => Number(pt.find((x) => x.type === t).value);
  if (get("hour") < 8 || get("hour") >= 21) return [];
  return data.birthdays.filter((b) => b.month === get("month") && b.day === get("day")).map((b) => ({
    key: `birthday:${get("year")}:${b.id || b.name}`, type: "birthday",
    title: "Happy birthday, " + b.name + "!",
    body: (b.school ? b.school + ". " : "") + "Today is his birthday.",
    url: b.id ? "player.html?id=" + encodeURIComponent(b.id) : "index.html"
  }));
}

// ---------- 4. High school game day and tip-off, from each HS client's sheet
function csvRows(text) {
  const rows = []; let row = [], cell = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; }
    else if (ch === '"') q = true;
    else if (ch === ",") { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") { if (ch === "\r" && text[i + 1] === "\n") i++; row.push(cell); rows.push(row); row = []; cell = ""; }
    else cell += ch;
  }
  if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
  return rows;
}
// "7:00 PM" on a Pacific date, as a real moment in time
function pacificTime(day, text) {
  const m = String(text || "").trim().match(/^(\d{1,2})(?::(\d{2}))?\s*([AaPp])\.?[Mm]?\.?$/); if (!m) return null;
  const h = (+m[1] % 12) + (/p/i.test(m[3]) ? 12 : 0), min = +(m[2] || 0);
  const guess = new Date(day + "T" + String(h).padStart(2, "0") + ":" + String(min).padStart(2, "0") + ":00Z");
  const asPT = new Date(guess.toLocaleString("en-US", { timeZone: "America/Los_Angeles" }));
  const asUTC = new Date(guess.toLocaleString("en-US", { timeZone: "UTC" }));
  return new Date(guess.getTime() + (asUTC - asPT));
}
const SITE_WORD = { home: "vs", away: "at", neutral: "vs" };
async function hsAlerts(data, now = new Date()) {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles" }).format(now);
  const hour = Number(new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", hour: "numeric", hourCycle: "h23" }).format(now));
  const out = [];
  for (const p of data.players.filter((x) => x.level === "High School" && x.statsSheet)) {
    let rows;
    try { const r = await fetch(p.statsSheet + (p.statsSheet.includes("?") ? "&" : "?") + "t=" + Date.now(), { signal: AbortSignal.timeout(15000) }); if (!r.ok) continue; rows = csvRows(await r.text()); } catch (e) { console.log("HS sheet for", p.name, "did not load:", e.message); continue; }
    if (!rows.length) continue;
    const head = rows[0].map((h) => String(h).trim().toUpperCase());
    const get = (row, k) => { const i = head.indexOf(k); return i === -1 ? "" : String(row[i] ?? "").trim(); };
    const games = rows.slice(1).filter((r) => get(r, "DATE") === today && !get(r, "RESULT"));
    games.forEach((g, n) => {
      const opp = get(g, "OPPONENT"), site = get(g, "SITE").toLowerCase(), tip = pacificTime(today, get(g, "TIME"));
      const when = tip ? tip.toLocaleTimeString("en-US", { timeZone: "America/Los_Angeles", hour: "numeric", minute: "2-digit" }) + " PT" : "";
      const vs = (SITE_WORD[site] || "vs") + " " + opp, url = "player.html?id=" + encodeURIComponent(p.id);
      const note = "HS stats come in once the sheet is updated after the game.";
      const base = { type: "tipoff", player: p.id, followersOnly: true, url };
      if (hour >= 9 && hour < 21 && (!tip || now < tip)) out.push({ ...base, key: `hsday:${today}:${p.id}:${n}`,
        title: "Game day: " + p.name, body: (p.school ? p.school + " " : "") + vs + (when ? " at " + when : " today") + ". " + note });
      if (tip && now >= tip && now - tip < 45 * 60e3) out.push({ ...base, key: `hstip:${today}:${p.id}:${n}`,
        title: "Tip-off: " + p.name, body: (p.school ? p.school + " " : "") + vs + " is starting. " + note });
    });
  }
  return out;
}

// ---------- send
async function subscribers() {
  const keys = await kvList("sub:");
  const subs = [];
  for (const k of keys) { const v = await kvGet(k); if (v) try { subs.push({ key: k, ...JSON.parse(v) }); } catch (e) {} }
  return subs;
}
async function deliver(alert, subs) {
  let sent = 0;
  for (const s of subs) {
    // A phone gets an alert when it ticked that type, or when it follows that player closely
    // HS game-day and tip-off alerts only go to phones that follow that player
    const follows = (alert.players || (alert.player ? [alert.player] : [])).some((id) => (s.follow || []).includes(id));
    const wants = alert.followersOnly ? follows : !alert.type || !s.types || s.types.includes(alert.type) || follows;
    if (!wants) continue;
    try {
      const body = alert.bodyFor ? alert.bodyFor(s.tz) : alert.body;
      const r = await sendPush(s.subscription, { title: alert.title, body, url: alert.url, tag: alert.key }, { privateKey: process.env.VAPID_PRIVATE_KEY });
      if (r.ok) sent++;
      else if (r.gone) { console.log("Removing a phone that turned alerts off:", s.key); await kvDelete(s.key); }
      else console.log("Push failed", r.status, r.text.slice(0, 160));
    } catch (e) { console.log("Push error:", e.message); }
  }
  return sent;
}

async function main() {
  const data = loadData();
  const day = process.env.DAY || gameDay();
  const needKV = !DRY || process.env.TEST;
  // Until the secrets are added on GitHub, finish quietly instead of failing every 10 minutes
  if (needKV && !(process.env.CF_API_TOKEN && process.env.CF_ACCOUNT_ID && process.env.CF_KV_NAMESPACE_ID)) { console.log("Alerts aren't set up yet: CF_API_TOKEN, CF_ACCOUNT_ID or CF_KV_NAMESPACE_ID is missing."); return; }
  if (!DRY && !process.env.VAPID_PRIVATE_KEY) { console.log("Alerts aren't set up yet: VAPID_PRIVATE_KEY is missing."); return; }

  if (process.env.TEST) {
    const subs = await subscribers();
    const n = DRY ? 0 : await deliver({ title: "Momentous test alert", body: "Phone alerts are working. Sent " + new Date().toLocaleTimeString("en-US", { timeZone: "America/New_York", hour: "numeric", minute: "2-digit" }) + " ET.", url: "index.html", key: "test" }, subs);
    console.log(`Test alert sent to ${n} of ${subs.length} phone(s).`);
    return;
  }

  const alerts = [];
  const { lines } = await collect(day, data);
  alerts.push(...finalAlerts(day, lines));
  alerts.push(...standoutAlerts(day, lines));
  alerts.push(...await liveAlerts(day, data));
  alerts.push(...birthdayAlerts(data));
  try { alerts.push(...await gamedayAlert(data, process.env.NOW ? new Date(process.env.NOW) : new Date())); } catch (e) { console.log("Game-day lineup skipped:", e.message); }
  alerts.push(...await hsAlerts(data, process.env.NOW ? new Date(process.env.NOW) : new Date()));
  console.log(`Day ${day}: ${alerts.length} alert(s) found.`);

  if (DRY) { for (const a of alerts) console.log(`[${a.type}] ${a.title} | ${a.bodyFor ? a.bodyFor("America/Los_Angeles") : a.body} | ${a.url}`); return; }
  const fresh = [];
  for (const a of alerts) {
    if (await kvGet("sent:" + a.key)) continue;
    let old = false; for (const k of a.altKeys || []) if (await kvGet("sent:" + k)) { old = true; break; }
    if (old) { await kvPut("sent:" + a.key, new Date().toISOString(), 60 * 60 * 24 * 400); continue; }
    fresh.push(a);
  }
  if (!fresh.length) { console.log("Nothing new to send."); return; }
  const subs = await subscribers();
  console.log(`${fresh.length} new alert(s), ${subs.length} phone(s).`);
  for (const a of fresh) {
    const n = await deliver(a, subs);
    await kvPut("sent:" + a.key, new Date().toISOString(), 60 * 60 * 24 * 400);
    console.log(`Sent to ${n}: ${a.title} | ${a.body}`);
  }
}

main().catch((e) => { console.error(e.message); process.exit(1); });
