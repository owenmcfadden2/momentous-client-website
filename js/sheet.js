/*
 * Stats from a published Google Sheet, for clients ESPN doesn't cover (Jack Bachelor, Washburn).
 * In data/players.js, a player's "statsSheet" is the sheet's "Publish to web" CSV link.
 * Row 1 holds the column names: Date, Opponent, Site, Result, Score, MIN, PTS, FG, 3PT, FT,
 * REB, AST, STL, BLK, TO. Columns are found by name, so order doesn't matter and extras are ignored.
 *
 * When the sheet loads, its results and box score lines are folded into MANUAL_SCHEDULES and
 * SHEET.lines so the Gameboard, the player page and the game log all show the same numbers.
 * SHEET.ready resolves once every sheet has loaded (or after 5 seconds, so pages never hang).
 */
(function () {
  var STATS = ["MIN", "PTS", "FG", "3PT", "FT", "REB", "AST", "STL", "BLK", "TO"];

  function parseCSV(text) {
    var rows = [], row = [], cell = "", q = false;
    for (var i = 0; i < text.length; i++) {
      var ch = text[i];
      if (q) {
        if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; }
        else cell += ch;
      } else if (ch === '"') q = true;
      else if (ch === ",") { row.push(cell); cell = ""; }
      else if (ch === "\n" || ch === "\r") {
        if (ch === "\r" && text[i + 1] === "\n") i++;
        row.push(cell); rows.push(row); row = []; cell = "";
      } else cell += ch;
    }
    if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
    return rows;
  }

  // "2026-11-07", "11/7/2026" or "11/7/26" -> "2026-11-07"
  function isoDate(v) {
    v = String(v || "").trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
    var m = v.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
    if (!m) return "";
    var y = m[3].length === 2 ? "20" + m[3] : m[3];
    return y + "-" + ("0" + m[1]).slice(-2) + "-" + ("0" + m[2]).slice(-2);
  }

  function load(url) {
    var sep = url.indexOf("?") === -1 ? "?" : "&";
    return fetch(url + sep + "t=" + Math.floor(Date.now() / 60000)).then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.text();
    }).then(function (text) {
      var rows = parseCSV(text).filter(function (r) { return r.some(function (c) { return String(c).trim(); }); });
      if (!rows.length) return [];
      var head = rows[0].map(function (h) { return String(h).trim().toUpperCase(); });
      var col = function (name) { return head.indexOf(name.toUpperCase()); };
      var get = function (r, name) { var i = col(name); return i === -1 ? "" : String(r[i] == null ? "" : r[i]).trim(); };
      return rows.slice(1).map(function (r) {
        var g = { date: isoDate(get(r, "Date")), opp: get(r, "Opponent"), site: get(r, "Site").toLowerCase(),
          result: get(r, "Result").toUpperCase().charAt(0), score: get(r, "Score").replace(/\s+/g, ""), time: get(r, "Time"), stats: {} };
        // Placeholders like "--" or "N/A" mean the stats aren't in yet, so the game doesn't count toward averages
        STATS.forEach(function (k) { var v = get(r, k); g.stats[k] = /^([-\u2013\u2014.\s]*|N\/?A)$/i.test(v) ? "" : v; });
        // "DNP" typed in any stat cell marks a game he didn't play (not counted in averages)
        g.dnp = STATS.some(function (k) { return /^DNP/i.test(g.stats[k]); });
        g.played = !g.dnp && STATS.some(function (k) { return g.stats[k] !== ""; });
        return g;
      }).filter(function (g) { return g.date; });
    });
  }

  var SHEET = { lines: {}, games: {}, parseCSV: parseCSV };
  var players = ((window.PORTAL && window.PORTAL.players) || []).filter(function (p) { return p.statsSheet && !p.hidden; });

  var all = Promise.all(players.map(function (p) {
    return load(p.statsSheet).then(function (games) {
      SHEET.games[p.id] = games;
      if (p.level === "High School") return; // HS games live on their own page
      var lines = SHEET.lines[p.school] = SHEET.lines[p.school] || {};
      games.forEach(function (g) { if (g.played) lines[g.date] = g.stats; });
      // Fold results into the hand-kept schedule (it keeps tip times, venues and links)
      var ms = window.MANUAL_SCHEDULES && window.MANUAL_SCHEDULES[p.school];
      if (ms) {
        var byDate = {}; (ms.games || []).forEach(function (m) { byDate[m.date] = m; });
        games.forEach(function (g) {
          var m = byDate[g.date];
          if (!m) {
            m = { date: g.date, start: g.date + "T19:00:00Z", site: g.site || "home", opp: g.opp };
            ms.games.push(m); byDate[g.date] = m;
          }
          if (g.result === "W" || g.result === "L") { m.result = g.result; if (g.score) m.score = g.score; }
          if (g.site === "home" || g.site === "away" || g.site === "neutral") m.site = g.site;
        });
        ms.games.sort(function (a, b) { return a.date.localeCompare(b.date); });
      }
    }, function (e) { if (window.console) console.info("Stats sheet for " + p.name + " did not load:", e && e.message); });
  }));
  SHEET.ready = Promise.race([all, new Promise(function (r) { setTimeout(r, 5000); })]);
  window.SHEET = SHEET;
})();
