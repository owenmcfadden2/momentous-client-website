/*
 * Daily stats email: once every client game for the day is final, email a PDF of the day's
 * client stat lines (the same report as the Gameboard's Download PDF button).
 *
 * Runs from GitHub Actions every 30 minutes through the evening (.github/workflows/daily-email.yml).
 * The workflow remembers which days were sent, so each day goes out once.
 *
 * Sources: ESPN scoreboard and box scores for Division I clients, and each client's
 * published Google Sheet (statsSheet in data/players.js) for Washburn and the high school clients.
 *
 * When it sends:
 *   - Days with ESPN client games: as soon as every one of them is final. Sheet games are
 *     included if their stats are entered by then, otherwise marked "Stats not entered yet".
 *   - Days with only sheet games: on the last run of the night (LAST_CALL), with what's entered.
 *   - Days with no client games: never.
 *
 * Env:
 *   GMAIL_USER, GMAIL_APP_PASSWORD, EMAIL_TO   same as the weekly email
 *   DAY=YYYY-MM-DD    report this day (default: the game day that is ending, in Eastern time)
 *   DRY_RUN=1         build daily-report.html and daily-report.pdf without sending
 *   FORCE=1           send even if games are still going
 *   LAST_CALL=1       last run of the night (set automatically after 2:30 AM Eastern)
 *   SITE_URL          link to the site in the email
 *   CHROME_PATH       Chrome or Edge used to print the PDF (found automatically if unset)
 * Output (for the workflow): writes "sent" next to this file after a successful send.
 * `node daily-email.mjs --print-day` prints day=YYYY-MM-DD and exits.
 */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import os from "node:os";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "../..");
const TZ = "America/New_York";
const SITE_URL = (process.env.SITE_URL || "https://momentous-client-website.pages.dev/").replace(/\/?$/, "/");
const ESPN = "https://site.api.espn.com/apis/site/v2/sports/basketball/mens-college-basketball/";

// ---------- site data (files assign to window.*)
function loadData() {
  const ctx = { window: {} };
  vm.createContext(ctx);
  for (const f of ["data/players.js", "data/manual-schedules.js"]) vm.runInContext(fs.readFileSync(path.join(ROOT, f), "utf8"), ctx, { filename: f });
  return { players: ctx.window.PORTAL.players || [], manual: ctx.window.MANUAL_SCHEDULES || {} };
}

// ---------- dates
const fmt = (tz, d) => new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
// The game day that is ending: Eastern date five hours ago, so a 2 AM run still reports the night before.
export function gameDay(now = new Date()) { return fmt(TZ, new Date(now.getTime() - 5 * 3600e3)); }
function etHour(now = new Date()) { return Number(new Intl.DateTimeFormat("en-US", { timeZone: TZ, hour: "numeric", hourCycle: "h23" }).format(now)) + Number(new Intl.DateTimeFormat("en-US", { timeZone: TZ, minute: "numeric" }).format(now)) / 60; }
const pretty = (ymd) => new Date(ymd + "T12:00:00Z").toLocaleDateString("en-US", { timeZone: "UTC", weekday: "short", month: "short", day: "numeric", year: "numeric" });

// ---------- fetch helpers
async function getJSON(url) {
  for (let i = 0; i < 3; i++) {
    try { const r = await fetch(url, { signal: AbortSignal.timeout(15000) }); if (r.ok) return await r.json(); } catch (e) {}
    await new Promise((res) => setTimeout(res, 1500 * (i + 1)));
  }
  throw new Error("ESPN unavailable: " + url);
}
function parseCSV(text) {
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
  return rows.filter((r) => r.some((c) => String(c).trim()));
}
function isoDate(v) {
  v = String(v || "").trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
  const m = v.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
  return m ? (m[3].length === 2 ? "20" + m[3] : m[3]) + "-" + m[1].padStart(2, "0") + "-" + m[2].padStart(2, "0") : "";
}
const SHEET_STATS = ["MIN", "PTS", "FG", "3PT", "FT", "REB", "AST", "STL", "BLK", "TO"];
async function sheetGames(url) {
  const r = await fetch(url + (url.includes("?") ? "&" : "?") + "t=" + Date.now(), { signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error("sheet HTTP " + r.status);
  const rows = parseCSV(await r.text()); if (!rows.length) return [];
  const head = rows[0].map((h) => String(h).trim().toUpperCase());
  const get = (row, k) => { const i = head.indexOf(k); return i === -1 ? "" : String(row[i] ?? "").trim(); };
  return rows.slice(1).map((row) => {
    // "--" or "N/A" placeholders mean no stats yet
    const stats = Object.fromEntries(SHEET_STATS.map((k) => { const v = get(row, k); return [k, /^([-\u2013\u2014.\s]*|N\/?A)$/i.test(v) ? "" : v]; }));
    return { date: isoDate(get(row, "DATE")), opp: get(row, "OPPONENT"), site: get(row, "SITE").toLowerCase(), result: get(row, "RESULT").toUpperCase().charAt(0),
      score: get(row, "SCORE").replace(/\s+/g, ""), stats, dnp: SHEET_STATS.some((k) => /^DNP/i.test(stats[k])), played: SHEET_STATS.some((k) => stats[k] !== "") && !SHEET_STATS.some((k) => /^DNP/i.test(stats[k])) };
  }).filter((g) => g.date);
}

// ---------- matching (same rules as the Gameboard)
const norm = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
const ALIASES = { "Miami": ["Miami (FL)"], "Saint Mary's": ["Saint Mary's (CA)", "St. Mary's"], "UC San Diego": ["UCSD"], "Charleston": ["College of Charleston"], "UConn": ["Connecticut"], "Mississippi State": ["Mississippi St."] };
export function matches(team, school) {
  const keys = [school, ...(ALIASES[school] || [])].map(norm);
  return [team.location, team.displayName, team.shortDisplayName].some((x) => keys.includes(norm(x)));
}
const sameName = (a, p) => { const n = norm(a.athlete.displayName); return n === norm(p.name) || (p.aka || []).some((k) => norm(k) === n); };

// Line columns: MIN PTS FG 3PT FT REB AST STL BLK TO
const COLS = [["MIN", "MIN"], ["PTS", "PTS"], ["FG", "FG"], ["3PM", "3PT"], ["FT", "FT"], ["REB", "REB"], ["AST", "AST"], ["STL", "STL"], ["BLK", "BLK"], ["TOV", "TO"]];
const pair = (v) => { const m = String(v ?? "").match(/^(\d+)-(\d+)$/); return m ? [Number(m[1]), Number(m[2])] : [0, 0]; };
const n = (v) => { const x = parseFloat(v); return isNaN(x) ? 0 : x; };
// Same standout rule as the Gameboard
function standout(s) {
  if (!s || s.PTS === "" || s.PTS == null || isNaN(parseFloat(s.PTS))) return false;
  const fg = pair(s.FG), ft = pair(s.FT);
  return n(s.PTS) + 0.8 * n(s.REB) + n(s.AST) + 1.5 * n(s.STL) + 1.5 * n(s.BLK) - 0.3 * (fg[1] - fg[0]) - 0.15 * (ft[1] - ft[0]) - 0.4 * n(s.TO) >= 18;
}

// ---------- collect the day
export async function collect(day, data) {
  const roster = data.players.filter((p) => p.level !== "High School");
  const lines = [], pending = [];
  let espnGames = 0;

  const board = await getJSON(ESPN + "scoreboard?groups=50&limit=500&dates=" + day.replace(/-/g, ""));
  for (const e of board.events || []) {
    const c = e.competitions && e.competitions[0]; if (!c) continue;
    const sides = c.competitors || [];
    const clients = roster.map((p) => ({ p, side: sides.find((t) => matches(t.team, p.school)) })).filter((x) => x.side);
    if (!clients.length) continue;
    espnGames++;
    const st = e.status.type;
    if (st.state !== "post") { pending.push(clients.map((x) => x.p.school)[0] + " (" + (st.shortDetail || st.state) + ")"); continue; }
    let box = null;
    try { box = (await getJSON(ESPN + "summary?event=" + encodeURIComponent(e.id))).boxscore; } catch (err) {}
    for (const { p, side } of clients) {
      const opp = sides.find((t) => t !== side);
      let stats = null, note = st.completed ? "" : st.shortDetail || "Not played";
      const teamBox = box && box.players ? box.players.find((t) => String(t.team.id) === String(side.team.id)) : null;
      for (const g of (teamBox && teamBox.statistics) || []) {
        const a = (g.athletes || []).find((a) => (p.espnId && a.athlete.id === String(p.espnId)) || sameName(a, p));
        if (!a) continue;
        if (a.didNotPlay) { note = "DNP"; break; }
        if (a.stats && a.stats.length) { stats = {}; for (const [, k] of COLS) { const ix = (g.labels || []).indexOf(k); stats[k] = ix >= 0 ? a.stats[ix] : ""; } break; }
      }
      if (!stats && !note) note = box ? "Did not appear" : "Box score not posted";
      const us = Number(side.score), them = Number(opp && opp.score);
      lines.push({ p, group: "college", team: p.school, opp: opp ? opp.team.location : "", site: c.neutralSite ? "N" : side.homeAway === "home" ? "H" : "A",
        stats, note, final: st.completed && isFinite(us) && isFinite(them) ? { won: us > them, text: us + "-" + them } : null });
    }
  }

  // Sheet-fed clients (Washburn, high school)
  let sheetCount = 0, sheetMissing = 0;
  for (const p of data.players.filter((x) => x.statsSheet && !x.hidden)) {
    let games;
    try { games = await sheetGames(p.statsSheet); } catch (err) { console.log("Sheet for", p.name, "did not load:", err.message); continue; }
    for (const g of games.filter((x) => x.date === day)) {
      sheetCount++;
      if (!g.played && !g.dnp) sheetMissing++;
      const site = /^(at|@)\s/i.test(g.opp) ? "A" : /^vs\.?\s/i.test(g.opp) ? "N" : ({ home: "H", away: "A", neutral: "N" })[g.site] || "H";
      const sc = g.score.match(/(\d+)-(\d+)/);
      const res = g.result === "W" || g.result === "L" ? { won: g.result === "W", text: sc ? (g.result === "W" ? Math.max(sc[1], sc[2]) + "-" + Math.min(sc[1], sc[2]) : Math.min(sc[1], sc[2]) + "-" + Math.max(sc[1], sc[2])) : "" } : null;
      lines.push({ p, group: p.level === "High School" ? "hs" : "college", team: p.school, opp: g.opp.replace(/^(vs\.?|at|@)\s+/i, ""), site,
        stats: g.played ? g.stats : null, note: g.played ? "" : g.dnp ? "DNP" : "Stats not entered yet", final: res });
    }
  }
  return { lines, pending, espnGames, sheetCount, sheetMissing };
}

// ---------- report (same look as the Gameboard's Download PDF)
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
export function buildReport(day, lines) {
  const order = (a, b) => String(a.team).localeCompare(String(b.team)) || a.p.name.localeCompare(b.p.name);
  const groups = [["college", "College clients"], ["hs", "High school clients"]].map(([k, label]) => [label, lines.filter((x) => x.group === k).sort(order)]).filter(([, l]) => l.length);
  const so = lines.filter((x) => standout(x.stats));
  const logo = "data:image/png;base64," + fs.readFileSync(path.join(ROOT, "assets/logo.png")).toString("base64");
  const head = ["Player", "Team", "Opponent", ...COLS.map((c) => c[0]), "Final"];
  const row = (x) => {
    const s = standout(x.stats);
    return "<tr" + (s ? ' class="so"' : "") + '><td class="pl">' + esc(x.p.name) + (s ? ' <span class="tag">Standout</span>' : "") + "</td><td>" + esc(x.team) + "</td><td>" +
      esc(x.opp) + (x.site ? " (" + x.site + ")" : "") + "</td>" +
      (x.stats ? COLS.map(([, k]) => '<td class="n">' + esc(x.stats[k] === "" || x.stats[k] == null ? "—" : x.stats[k]) + "</td>").join("") : '<td class="note" colspan="' + COLS.length + '">' + esc(x.note) + "</td>") +
      '<td class="n ' + (x.final ? (x.final.won ? "w" : "l") : "") + '">' + (x.final ? (x.final.won ? "W " : "L ") + esc(x.final.text) : "") + "</td></tr>";
  };
  const tables = groups.map(([label, l]) => (groups.length > 1 ? "<h2>" + esc(label) + "</h2>" : "") +
    "<table><thead><tr>" + head.map((t, i) => "<th" + (i > 2 ? ' class="n"' : "") + ">" + t + "</th>").join("") + "</tr></thead><tbody>" + l.map(row).join("") + "</tbody></table>").join("");
  const html = '<!DOCTYPE html><html><head><meta charset="utf-8"><title>Momentous Gameboard ' + day + "</title><style>" +
    "@page{size:letter landscape;margin:12mm}*{-webkit-print-color-adjust:exact;print-color-adjust:exact;box-sizing:border-box}" +
    "body{font:11px -apple-system,BlinkMacSystemFont,'Segoe UI','Helvetica Neue',Arial,sans-serif;color:#111;margin:0}" +
    "header{background:#000;color:#fff;padding:10px 16px;display:flex;align-items:center;justify-content:space-between;border-radius:6px}" +
    "header img{height:28px}header div{text-align:right}header b{display:block;font-size:15px;letter-spacing:.15em;text-transform:uppercase}header span{color:#bbb}" +
    "h2{font:700 10px ui-monospace,Menlo,Consolas,monospace;text-transform:uppercase;letter-spacing:.12em;margin:16px 0 0;color:#333}" +
    "table{width:100%;border-collapse:collapse;margin-top:8px}th{font:700 9px ui-monospace,Menlo,Consolas,monospace;text-transform:uppercase;color:#555;text-align:left;border-bottom:2px solid #111;padding:6px 5px}" +
    "td{padding:4px 5px;border-bottom:1px solid #ddd;white-space:nowrap}td.n,th.n{text-align:center}td.pl{font-weight:700}td.note{color:#777;font-style:italic}" +
    "tr.so td{background:#f3eed6}tr.so td.pl{box-shadow:inset 3px 0 0 #a8961c}.tag{font:700 8px ui-monospace,Menlo,Consolas,monospace;text-transform:uppercase;border:1px solid #a8961c;color:#6b5f10;border-radius:9px;padding:1px 6px;margin-left:4px}" +
    "td.w{color:#1e8a4a;font-weight:700}td.l{color:#c4282d;font-weight:700}footer{margin-top:10px;color:#666;font-size:9px}tr{page-break-inside:avoid}</style></head><body>" +
    '<header><img src="' + logo + '" alt="Momentous Sports Partners"><div><b>Gameboard</b><span>' + esc(pretty(day)) + " · " + lines.length + " client line" + (lines.length === 1 ? "" : "s") + " · " + so.length + " standout" + (so.length === 1 ? "" : "s") + "</span></div></header>" +
    tables + "<footer>Highlighted rows are standout performances. (H) home, (A) away, (N) neutral. Final shows the client's team score first.</footer></body></html>";
  return { html, standouts: so };
}

function findChrome() {
  const c = [process.env.CHROME_PATH, "/usr/bin/google-chrome", "/usr/bin/google-chrome-stable", "/usr/bin/chromium", "/usr/bin/chromium-browser",
    "C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"].filter(Boolean);
  const hit = c.find((p) => fs.existsSync(p));
  if (!hit) throw new Error("No Chrome or Edge found to print the PDF. Set CHROME_PATH.");
  return hit;
}
function printPDF(html, out) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "daily-"));
  const file = path.join(tmp, "report.html"); fs.writeFileSync(file, html);
  execFileSync(findChrome(), ["--headless=new", "--disable-gpu", "--no-sandbox", "--no-pdf-header-footer", "--user-data-dir=" + path.join(tmp, "profile"),
    "--print-to-pdf=" + out, "file://" + file.replace(/\\/g, "/")], { stdio: "ignore", timeout: 60000 });
  if (!fs.existsSync(out)) throw new Error("PDF was not created");
}

function buildEmail(day, lines, standouts) {
  const link = SITE_URL + "index.html?date=" + day;
  const top = standouts.slice().sort((a, b) => n(b.stats.PTS) - n(a.stats.PTS));
  const li = (x) => "<li><b>" + esc(x.p.name) + "</b> (" + esc(x.team) + ") " + esc(x.stats.PTS) + " PTS, " + esc(x.stats.REB) + " REB, " + esc(x.stats.AST) + " AST " +
    (x.site === "A" ? "at " : "vs ") + esc(x.opp) + (x.final ? " · " + (x.final.won ? "W " : "L ") + esc(x.final.text) : "") + "</li>";
  const subject = "Gameboard " + pretty(day) + ": " + lines.length + " client line" + (lines.length === 1 ? "" : "s") + (standouts.length ? ", " + standouts.length + " standout" + (standouts.length === 1 ? "" : "s") : "");
  const html = '<div style="font:14px/1.5 -apple-system,Segoe UI,Arial,sans-serif;color:#111">' +
    "<p>Every client game for " + esc(pretty(day)) + " is final. The full report is attached as a PDF.</p>" +
    (top.length ? "<p><b>Standout performances</b></p><ul>" + top.map(li).join("") + "</ul>" : "<p>No standout performances today.</p>") +
    '<p><a href="' + esc(link) + '">Open this day on the Gameboard</a></p></div>';
  const text = "Every client game for " + pretty(day) + " is final. The full report is attached.\n\n" +
    (top.length ? "Standout performances:\n" + top.map((x) => "- " + x.p.name + " (" + x.team + ") " + x.stats.PTS + " PTS, " + x.stats.REB + " REB, " + x.stats.AST + " AST").join("\n") + "\n\n" : "") + link;
  return { subject, html, text };
}

async function send({ subject, html, text }, pdfPath, day) {
  const { default: nodemailer } = await import("nodemailer");
  const user = (process.env.GMAIL_USER || "").trim(), pass = (process.env.GMAIL_APP_PASSWORD || "").replace(/\s+/g, ""), to = (process.env.EMAIL_TO || "").trim() || user;
  if (!user || !pass) throw new Error("GMAIL_USER and GMAIL_APP_PASSWORD are required to send (or set DRY_RUN=1).");
  const t = nodemailer.createTransport({ service: "gmail", auth: { user, pass } });
  const info = await t.sendMail({ from: '"Momentous Gameboard" <' + user + ">", to, subject, html, text,
    attachments: [{ filename: "Momentous Gameboard " + day + ".pdf", path: pdfPath, contentType: "application/pdf" }] });
  console.log("Sent:", info.messageId);
}

async function main() {
  const day = (process.env.DAY || "").trim() || gameDay();
  if (process.argv.includes("--print-day")) { console.log("day=" + day); return; }
  const lastCall = process.env.LAST_CALL === "1" || (day === gameDay() && etHour() >= 2.5 && etHour() < 12);
  const force = process.env.FORCE === "1";
  console.log("Day:", day, lastCall ? "(last call)" : "");

  const data = loadData();
  const r = await collect(day, data);
  console.log(r.espnGames, "ESPN client games,", r.sheetCount, "sheet games,", r.lines.length, "lines");
  if (!r.espnGames && !r.sheetCount) { console.log("No client games on " + day + ". Nothing to send."); return; }
  if (r.pending.length && !force) { console.log("Still going: " + r.pending.join(", ") + ". Will check again."); return; }
  if (!r.espnGames && r.sheetMissing && !lastCall && !force) { console.log("Only sheet games, and " + r.sheetMissing + " not entered yet. Waiting for the last run of the night."); return; }

  const rep = buildReport(day, r.lines);
  fs.writeFileSync(path.join(HERE, "daily-report.html"), rep.html);
  const pdf = path.join(HERE, "daily-report.pdf");
  printPDF(rep.html, pdf);
  const email = buildEmail(day, r.lines, rep.standouts);
  console.log("Subject:", email.subject);
  if (process.env.DRY_RUN === "1") { console.log("DRY_RUN: saved daily-report.html and daily-report.pdf, not sent."); return; }
  await send(email, pdf, day);
  fs.writeFileSync(path.join(HERE, "sent"), day + "\n");
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => { console.error(e); process.exit(1); });
}
