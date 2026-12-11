/*
 * Weekly client email: birthdays and milestones in reach this week (Mon to Sun).
 *
 * Runs from GitHub Actions every Monday at 6 AM Pacific (.github/workflows/weekly-email.yml).
 * Reads the same data files as the site (data/players.js, data/birthdays.js,
 * js/milestones-config.js) and the same ESPN feeds.
 *
 * Env:
 *   GMAIL_USER, GMAIL_APP_PASSWORD   Gmail account that sends the email (app password, not the login password)
 *   EMAIL_TO                         where it goes (comma separated for more than one)
 *   WEEK_OF=YYYY-MM-DD               optional: build the email for the week containing this date
 *   DRY_RUN=1                        build the email and save it to weekly-email.html without sending
 *   STRETCH=1.5                      optional: how far past this week's pace still counts as "in reach"
 */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const TZ = "America/New_York"; // the site shows Eastern; the week and game dates use it too
const STRETCH = parseFloat(process.env.STRETCH || "1.5");
const SITE_URL = process.env.SITE_URL || "";

// ---------- site data files (they assign to window.*)
export function loadData(root = ROOT) {
  const ctx = { window: {}, localStorage: { getItem: () => null } };
  vm.createContext(ctx);
  for (const f of ["data/players.js", "data/birthdays.js", "js/milestones-config.js"]) {
    vm.runInContext(fs.readFileSync(path.join(root, f), "utf8"), ctx, { filename: f });
  }
  const w = ctx.window;
  return { players: (w.PORTAL && w.PORTAL.players) || [], birthdays: w.BIRTHDAYS || [], milestones: w.MILESTONES || {} };
}

// ---------- dates (all as YYYY-MM-DD strings in Eastern)
const dayFmt = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" });
export const etDay = (d) => dayFmt.format(new Date(d));
const addDays = (ymd, n) => { const d = new Date(ymd + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
// Accepts YYYY-MM-DD, M/D/YYYY or M/D/YY. Returns YYYY-MM-DD or null.
export function parseDay(v) {
  v = String(v || "").trim();
  let m = v.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  let y, mo, d;
  if (m) [, y, mo, d] = m.map(Number);
  else if ((m = v.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2}|\d{4})$/))) { [, mo, d, y] = m.map(Number); if (y < 100) y += 2000; }
  else return null;
  const dt = new Date(Date.UTC(y, mo - 1, d, 12));
  if (isNaN(dt) || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
  return dt.toISOString().slice(0, 10);
}
export function weekOf(ymd) {
  const dow = new Date(ymd + "T12:00:00Z").getUTCDay(); // 0 Sun
  const mon = addDays(ymd, dow === 0 ? -6 : 1 - dow);
  return { start: mon, end: addDays(mon, 6), days: [0, 1, 2, 3, 4, 5, 6].map((i) => addDays(mon, i)) };
}
const pretty = (ymd, opts = { weekday: "short", month: "short", day: "numeric" }) =>
  new Date(ymd + "T12:00:00Z").toLocaleDateString("en-US", { timeZone: "UTC", ...opts });

// ---------- birthdays
export function birthdaysThisWeek(list, week, players) {
  const byName = Object.fromEntries(players.map((p) => [p.name.toLowerCase(), p]));
  const out = [];
  for (const day of week.days) {
    const [, m, d] = day.split("-").map(Number);
    for (const b of list) if (b.month === m && b.day === d) {
      const p = players.find((x) => x.id === b.id) || byName[b.name.toLowerCase()];
      out.push({ day, name: b.name, school: (p && p.school) || b.school, onRoster: !!p });
    }
  }
  return out;
}

// ---------- ESPN (same feeds and parsing as js/espn.js)
const ATHLETE = "/apis/common/v3/sports/basketball/mens-college-basketball/athletes/";
const HOSTS = ["https://site.web.api.espn.com", "https://site.api.espn.com"];
const SITE = "https://site.api.espn.com/apis/site/v2/sports/basketball/mens-college-basketball/";
async function getJSON(url) {
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(15000) });
      if (r.ok) return await r.json();
      if (r.status === 404) throw new Error("HTTP 404");
    } catch (e) { if (String(e.message).includes("404")) throw e; }
    await new Promise((res) => setTimeout(res, 1000 * (i + 1)));
  }
  throw new Error("ESPN unavailable: " + url);
}
async function athleteStats(id) {
  let last;
  for (const h of HOSTS) { try { return await getJSON(h + ATHLETE + encodeURIComponent(id) + "/stats"); } catch (e) { last = e; } }
  throw last;
}
function parseCat(json, name) {
  const cat = ((json && json.categories) || []).find((c) => c.name === name);
  if (!cat || !cat.statistics) return null;
  const labels = cat.labels || [];
  const rows = cat.statistics.map((s) => {
    const stats = {}; labels.forEach((l, i) => { stats[l] = (s.stats || [])[i]; });
    return { season: (s.season && (s.season.displayName || s.season.year)) || "", year: (s.season && s.season.year) || "", teamId: s.teamId || "", stats };
  });
  let career = null;
  if (cat.totals && cat.totals.length) { career = {}; labels.forEach((l, i) => { career[l] = cat.totals[i]; }); }
  return { rows, career };
}
const TRACKED = [["PTS", "PTS"], ["REB", "REB"], ["AST", "AST"], ["FG", "FG", true], ["3PM", "3PT", true], ["FT", "FT", true], ["STL", "STL"], ["BLK", "BLK"]];
const num = (v, made) => { if (v == null) return NaN; let s = String(v); if (made) s = s.split("-")[0]; return parseFloat(s); };
const tracked = (stats) => Object.fromEntries(TRACKED.map((k) => [k[0], num(stats && stats[k[1]], k[2])]));
function careerTotals(t) {
  if (!t || !t.rows.length) return null;
  if (t.career) return tracked(t.career);
  return Object.fromEntries(TRACKED.map((k) => [k[0], t.rows.reduce((a, r) => { const v = num(r.stats[k[1]], k[2]); return a + (isNaN(v) ? 0 : v); }, 0)]));
}
export function seasonYear(d = new Date()) { return d.getMonth() >= 6 ? d.getFullYear() + 1 : d.getFullYear(); }
function isCurrent(row, y) { return !!row && (String(row.year) === String(y) || String(row.season).indexOf(String(y - 1) + "-" + String(y).slice(2)) === 0); }
function pace(avg, tot, y) {
  const a = avg && avg.rows[avg.rows.length - 1], t = tot && tot.rows[tot.rows.length - 1];
  if (isCurrent(a, y)) return { perGame: tracked(a.stats), gp: parseFloat(a.stats.GP), teamId: a.teamId || (t && t.teamId) || "" };
  if (isCurrent(t, y)) {
    const gp = parseFloat(t.stats.GP); if (!(gp > 0)) return null;
    const w = tracked(t.stats);
    return { perGame: Object.fromEntries(Object.entries(w).map(([k, v]) => [k, v / gp])), gp, teamId: t.teamId || "" };
  }
  return null;
}
const schedCache = {};
function schedule(teamId) {
  if (!schedCache[teamId]) schedCache[teamId] = getJSON(SITE + "teams/" + encodeURIComponent(teamId) + "/schedule").then((j) =>
    (j.events || []).map((e) => {
      const c = (e.competitions || [])[0] || {};
      const sides = c.competitors || [];
      const us = sides.find((s) => String((s.team || {}).id) === String(teamId)) || sides[0] || {};
      const them = sides.find((s) => s !== us) || {};
      const st = ((c.status || e.status || {}).type) || {};
      return { date: e.date, completed: !!st.completed, home: us.homeAway === "home", neutral: !!c.neutralSite, opp: (them.team || {}).displayName || (them.team || {}).location || "" };
    }));
  return schedCache[teamId];
}

// ---------- milestones in reach this week
// A milestone shows when this week's games at this season's pace would get there ("On pace"),
// or when it is within STRETCH times that ("Stretch").
export function milestonesInReach({ player, career, pc, games, thresholds }) {
  const out = [];
  if (!career || !pc || !games.length) return out;
  for (const [stat, list] of Object.entries(thresholds)) {
    const total = career[stat], avg = pc.perGame[stat];
    if (isNaN(total) || !(avg > 0)) continue;
    const expected = avg * games.length;
    for (const t of list) {
      if (t <= total) continue;
      const remaining = t - total;
      if (remaining > expected * STRETCH) break;
      const n = Math.ceil(remaining / avg); // game it should land in at this pace
      out.push({
        player, stat, milestone: t, total, remaining, avg, games: games.length,
        perGameNeeded: remaining / games.length,
        status: n <= games.length ? "On pace" : "Stretch",
        game: n <= games.length ? games[n - 1] : null
      });
    }
  }
  return out;
}

export async function collectMilestones(players, thresholds, week, now = new Date()) {
  const y = seasonYear(new Date(week.start + "T12:00:00Z"));
  const results = [], skipped = [];
  const queue = players.filter((p) => !p.hidden && p.espnId);
  const noEspn = players.filter((p) => !p.hidden && !p.espnId).map((p) => p.name);
  async function one(p) {
    try {
      const json = await athleteStats(p.espnId);
      const tot = parseCat(json, "totals"), avg = parseCat(json, "averages");
      const career = careerTotals(tot), pc = pace(avg, tot, y);
      if (!career || !pc) { skipped.push(p.name + " (no games this season)"); return; }
      if (!pc.teamId) { skipped.push(p.name + " (no team on ESPN)"); return; }
      const sched = await schedule(pc.teamId);
      const games = sched.filter((g) => !g.completed && etDay(g.date) >= week.start && etDay(g.date) <= week.end)
        .sort((a, b) => new Date(a.date) - new Date(b.date));
      results.push(...milestonesInReach({ player: p, career, pc, games, thresholds }));
    } catch (e) { skipped.push(p.name + " (" + e.message + ")"); }
  }
  const workers = Array.from({ length: 5 }, async () => { while (queue.length) await one(queue.shift()); });
  await Promise.all(workers);
  results.sort((a, b) => (a.status === b.status ? 0 : a.status === "On pace" ? -1 : 1) || a.remaining / a.milestone - b.remaining / b.milestone || a.player.name.localeCompare(b.player.name));
  return { results, skipped, noEspn };
}

// ---------- email
const esc = (v) => String(v == null ? "" : v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmt = (n) => Number(n).toLocaleString("en-US");
const one = (n) => (Math.round(n * 10) / 10).toFixed(1);
const MONO = "'IBM Plex Mono','JetBrains Mono',Menlo,Consolas,monospace";
const HEAD = "Orbitron,'Arial Black',Arial,sans-serif";
const gameText = (g) => g ? pretty(etDay(g.date)) + " " + (g.home || g.neutral ? "vs " : "at ") + g.opp : "";

export function buildEmail({ week, birthdays, ms }) {
  const range = pretty(week.start, { month: "short", day: "numeric" }) + " to " + pretty(week.end, { month: "short", day: "numeric" });
  const onPace = ms.results.filter((r) => r.status === "On pace").length;
  const subject = "Week of " + range + ": " + birthdays.length + " birthday" + (birthdays.length === 1 ? "" : "s") + ", " +
    ms.results.length + " milestone" + (ms.results.length === 1 ? "" : "s") + " in reach";

  const cell = "padding:12px 10px;border-bottom:1px solid #353535;vertical-align:top;font-family:" + MONO + ";font-size:14px;color:#ffffff;";
  const th = "padding:8px 10px;border-bottom:1px solid #353535;text-align:left;font-family:" + MONO + ";font-size:12px;letter-spacing:1px;color:#9a9a9a;font-weight:500;";
  const small = "display:block;color:#9a9a9a;font-size:13px;margin-top:3px;";
  const h2 = (t) => '<h2 style="margin:36px 0 8px;font-family:' + HEAD + ';font-weight:900;font-style:italic;text-transform:uppercase;letter-spacing:4px;font-size:18px;color:#ffffff;">' + t + "</h2>";

  const bdays = birthdays.length
    ? '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;">' +
      birthdays.map((b) => "<tr>" +
        '<td style="' + cell + 'width:120px;color:#9a9a9a;">' + esc(pretty(b.day)) + "</td>" +
        '<td style="' + cell + '"><strong>' + esc(b.name) + '</strong><span style="' + small + '">' + esc(b.school || "") + (b.onRoster ? "" : " · not on the site roster") + "</span></td></tr>").join("") +
      "</table>"
    : '<p style="font-family:' + MONO + ';font-size:14px;color:#9a9a9a;">No client birthdays this week.</p>';

  const pill = (s) => s === "On pace"
    ? '<span style="display:inline-block;padding:3px 10px;border-radius:999px;background:#ffffff;color:#111111;font-size:12px;font-weight:700;">ON PACE</span>'
    : '<span style="display:inline-block;padding:3px 10px;border-radius:999px;border:1px solid #6a6a6a;color:#cfcfcf;font-size:12px;">STRETCH</span>';
  const mrows = ms.results.length
    ? '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;"><tr>' +
      '<th style="' + th + '">PLAYER</th><th style="' + th + '">MILESTONE</th><th style="' + th + '">THIS WEEK</th></tr>' +
      ms.results.map((r) => "<tr>" +
        '<td style="' + cell + '"><strong>' + esc(r.player.name) + '</strong><span style="' + small + '">' + esc(r.player.school || "") + "</span></td>" +
        '<td style="' + cell + '"><strong>' + fmt(r.milestone) + " " + esc(r.stat) + '</strong><span style="' + small + '">' + fmt(r.remaining) + " to go (career " + fmt(r.total) + ")</span></td>" +
        '<td style="' + cell + '">' + pill(r.status) + '<span style="' + small + '">' +
          (r.game ? "Projected " + esc(gameText(r.game)) : "Needs " + one(r.perGameNeeded) + " per game, averaging " + one(r.avg)) +
          " · " + r.games + " game" + (r.games === 1 ? "" : "s") + "</span></td></tr>").join("") +
      "</table>"
    : '<p style="font-family:' + MONO + ';font-size:14px;color:#9a9a9a;">No milestones in reach this week.</p>';

  const notes = [];
  if (ms.skipped.length) notes.push("No projection for: " + ms.skipped.join(", ") + ".");
  if (ms.noEspn.length) notes.push("Not on ESPN, check by hand: " + ms.noEspn.join(", ") + ".");

  const html = '<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark">' +
    '<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500;700&family=Orbitron:ital,wght@0,500;0,900&display=swap" rel="stylesheet"></head>' +
    '<body style="margin:0;padding:0;background:#111111;">' +
    '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#111111;"><tr><td align="center" style="padding:32px 16px;">' +
    '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:640px;"><tr><td>' +
    '<div style="font-family:' + MONO + ';font-size:12px;letter-spacing:2px;color:#9a9a9a;">MOMENTOUS SPORTS PARTNERS</div>' +
    '<h1 style="margin:8px 0 4px;font-family:' + HEAD + ';font-weight:900;font-style:italic;text-transform:uppercase;letter-spacing:4px;font-size:24px;color:#ffffff;">This Week</h1>' +
    '<div style="font-family:' + MONO + ';font-size:14px;color:#cfcfcf;padding-bottom:16px;border-bottom:1px solid #353535;">' + esc(pretty(week.start, { weekday: "long", month: "long", day: "numeric" })) + " to " + esc(pretty(week.end, { weekday: "long", month: "long", day: "numeric", year: "numeric" })) +
      " · <strong style=\"color:#fff\">" + birthdays.length + "</strong> birthday" + (birthdays.length === 1 ? "" : "s") + " · <strong style=\"color:#fff\">" + onPace + "</strong> on pace · <strong style=\"color:#fff\">" + (ms.results.length - onPace) + "</strong> stretch</div>" +
    h2("Birthdays") + bdays +
    h2("Milestones in Reach") +
    '<p style="margin:0 0 8px;font-family:' + MONO + ';font-size:13px;color:#9a9a9a;line-height:1.5;">On pace: this season\'s per game average over this week\'s games gets there. Stretch: within ' + STRETCH + "x of that pace.</p>" + mrows +
    (notes.length ? '<p style="margin:28px 0 0;font-family:' + MONO + ';font-size:13px;color:#9a9a9a;line-height:1.5;">' + notes.map(esc).join("<br>") + "</p>" : "") +
    (SITE_URL ? '<p style="margin:28px 0 0;"><a href="' + esc(SITE_URL) + 'milestones.html" style="display:inline-block;padding:10px 20px;border-radius:999px;background:#ffffff;color:#111111;font-family:' + MONO + ';font-size:14px;font-weight:700;text-decoration:none;">Open Career Totals and Milestones</a></p>' : "") +
    '<p style="margin:32px 0 0;padding-top:16px;border-top:1px solid #353535;font-family:' + MONO + ';font-size:12px;color:#6a6a6a;">Stats from ESPN. Game dates in Eastern time. Sent every Monday at 6 AM Pacific.</p>' +
    "</td></tr></table></td></tr></table></body></html>";

  const text = [subject, "", "BIRTHDAYS", ...(birthdays.length ? birthdays.map((b) => pretty(b.day) + "  " + b.name + " (" + (b.school || "") + ")") : ["None this week."]), "",
    "MILESTONES IN REACH", ...(ms.results.length ? ms.results.map((r) => r.status.toUpperCase() + "  " + r.player.name + ": " + fmt(r.milestone) + " " + r.stat + ", " + fmt(r.remaining) + " to go" +
      (r.game ? ", projected " + gameText(r.game) : ", needs " + one(r.perGameNeeded) + "/game vs " + one(r.avg))) : ["None this week."]), "", ...notes].join("\n");
  return { subject, html, text };
}

async function send({ subject, html, text }) {
  const { default: nodemailer } = await import("nodemailer");
  // App passwords are shown as "abcd efgh ijkl mnop"; Gmail wants the 16 letters only.
  const user = (process.env.GMAIL_USER || "").trim(), pass = (process.env.GMAIL_APP_PASSWORD || "").replace(/\s+/g, ""), to = (process.env.EMAIL_TO || "").trim() || user;
  if (pass && pass.length !== 16) console.log("Note: GMAIL_APP_PASSWORD is " + pass.length + " characters; Google app passwords are 16.");
  if (!user || !pass) throw new Error("GMAIL_USER and GMAIL_APP_PASSWORD are required to send (or set DRY_RUN=1).");
  const t = nodemailer.createTransport({ service: "gmail", auth: { user, pass } });
  const info = await t.sendMail({ from: '"Momentous Weekly" <' + user + ">", to, subject, html, text });
  console.log("Sent:", info.messageId);
}

async function main() {
  const data = loadData();
  let day = etDay(new Date());
  if (process.env.WEEK_OF && process.env.WEEK_OF.trim()) {
    const parsed = parseDay(process.env.WEEK_OF);
    if (parsed) day = parsed;
    else console.log("Could not read week_of \"" + process.env.WEEK_OF + "\", using this week instead.");
  }
  const week = weekOf(day);
  console.log("Week:", week.start, "to", week.end);
  const birthdays = birthdaysThisWeek(data.birthdays, week, data.players);
  const ms = await collectMilestones(data.players, data.milestones, week);
  console.log(birthdays.length, "birthdays,", ms.results.length, "milestones,", ms.skipped.length, "skipped");
  if (ms.skipped.length) console.log("Skipped:", ms.skipped.join("; "));
  const email = buildEmail({ week, birthdays, ms });
  fs.writeFileSync(path.join(process.cwd(), "weekly-email.html"), email.html);
  console.log("Subject:", email.subject);
  if (process.env.DRY_RUN === "1") { console.log("DRY_RUN: saved weekly-email.html, not sent."); return; }
  await send(email);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => { console.error(e); process.exit(1); });
}
