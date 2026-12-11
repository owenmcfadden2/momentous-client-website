/*
 * Client Game Logs: one client at a time, every game on the 2026-27 schedule with the
 * opponent's head coach, the stat line, result and notes. Standout games are highlighted
 * so the staff can see which coaches watched each client's best nights.
 * Data: data/game-logs.js (Owen's workbook), with newer games filled in from ESPN.
 */
(function () {
  var T = window.TP, E = window.ESPN, esc = T.esc;
  var main = document.getElementById("main");
  var LOGS = ((window.GAME_LOGS && window.GAME_LOGS.players) || []).slice()
    .sort(function (a, b) { return a.name.localeCompare(b.name); });
  var roster = (window.PORTAL && window.PORTAL.players) || [];
  var norm = function (s) { return String(s == null ? "" : s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]/g, ""); };
  var STANDOUT = 10; // same line as the Gameboard
  var COLS = [["MIN", 3], ["PTS", 4], ["FG", 5], ["3PT", 6], ["FT", 7], ["REB", 8], ["AST", 9], ["STL", 10], ["BLK", 11], ["TO", 12]];
  var espnRows = {}; // slug -> { 'YYYY-MM-DD': row overrides }

  function slug(n) { return String(n).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); }
  function client(name) {
    var k = norm(name);
    return roster.filter(function (p) { return norm(p.name) === k || (p.aka || []).some(function (a) { return norm(a) === k; }); })[0] || null;
  }
  LOGS.forEach(function (l) { l.p = client(l.name); l.slug = l.p ? l.p.id : slug(l.name); if (l.p) l.name = l.p.name; });
  LOGS.sort(function (a, b) { return a.name.localeCompare(b.name); });

  T.footer();
  if (!LOGS.length) { main.innerHTML = '<p class="empty">No game logs yet.</p>'; return; }

  var params = new URLSearchParams(location.search);
  var idx = Math.max(0, LOGS.map(function (l) { return l.slug; }).indexOf(params.get("player")));

  function pair(v) { var m = String(v == null ? "" : v).match(/^(\d+)\s*-\s*(\d+)$/); return m ? [Number(m[1]), Number(m[2])] : null; }
  function n(v) { var x = parseFloat(v); return isNaN(x) ? 0 : x; }
  function played(r) { return r[3] !== "" && r[3] != null || r[4] !== "" && r[4] != null; }
  function score(r) {
    if (!played(r)) return -99;
    var fg = pair(r[5]) || [0, 0], ft = pair(r[7]) || [0, 0];
    return n(r[4]) + 0.4 * fg[0] - 0.7 * fg[1] - 0.4 * (ft[1] - ft[0]) + 0.35 * n(r[8]) + n(r[10]) + 0.7 * n(r[9]) + 0.7 * n(r[11]) - n(r[12]);
  }
  function standout(r) { return r[15] === 1 || score(r) >= STANDOUT; }
  function isDate(d) { return /^\d{4}-\d{2}-\d{2}$/.test(d); }
  function fmtDate(d) {
    if (!isDate(d)) return String(d || "").replace(/\n/g, " ");
    return new Date(d + "T12:00:00Z").toLocaleDateString("en-US", { timeZone: "UTC", weekday: "short", month: "short", day: "numeric" });
  }
  // "109-96 Miami (FL)" + won -> "W 109-96"; loss shows the client's score first.
  function result(r) {
    var m = String(r[13] || "").match(/(\d+)\s*-\s*(\d+)/);
    if (!m || r[17] == null) return r[13] ? '<span class="muted">' + esc(r[13]) + "</span>" : "";
    var a = Math.max(+m[1], +m[2]), b = Math.min(+m[1], +m[2]);
    return '<span class="final ' + (r[17] ? "won" : "lost") + '"><b>' + (r[17] ? "W" : "L") + "</b> " + (r[17] ? a + "-" + b : b + "-" + a) + "</span>";
  }
  function line(r) {
    return [["PTS", 4], ["REB", 8], ["AST", 9]].map(function (k) { return "<b>" + esc(r[k[1]]) + "</b> " + k[0]; }).join(" · ");
  }

  // Rows for the current client, with ESPN results merged into games the workbook hasn't filled yet.
  function rowsFor(l) {
    var extra = espnRows[l.slug] || {};
    return l.rows.map(function (r) {
      if (played(r) || !isDate(r[0]) || !extra[r[0]]) return r;
      var e = extra[r[0]], c = r.slice();
      [3, 4, 5, 6, 7, 8, 9, 10, 11, 12].forEach(function (i) { if (e[i] != null) c[i] = e[i]; });
      if (e.res) { c[13] = e.res; c[17] = e.won; }
      c.fromEspn = true;
      return c;
    });
  }

  function render() {
    var l = LOGS[idx], p = l.p || {}, rows = rowsFor(l);
    var today = new Date().toISOString().slice(0, 10);
    var done = rows.filter(played), so = rows.filter(standout);
    var w = done.filter(function (r) { return r[17] === 1; }).length, lo = done.filter(function (r) { return r[17] === 0; }).length;

    var picker = '<div class="controls gl-pick"><div class="datestep"><button type="button" id="glPrev" aria-label="Previous client">‹</button>' +
      '<select id="glPlayer" aria-label="Client">' + LOGS.map(function (x, i) { return "<option value=\"" + i + "\"" + (i === idx ? " selected" : "") + ">" + esc(x.name) + "</option>"; }).join("") + "</select>" +
      '<button type="button" id="glNext" aria-label="Next client">›</button></div></div>';

    var html = '<div class="bar" style="margin-top:6px"><div><h1>Client Game Logs</h1><div class="dateline"><span>' + LOGS.length + " clients</span><span>2026-27 · A to Z</span></div></div>" + picker + "</div>";

    html += '<div class="profile gl-head">' + T.portrait(p.photo || "", l.name, "lg") + "<div><h1>" + esc(l.name) + '</h1><p class="team">' + esc(p.school || "") + "</p>" +
      '<div class="gl-sum"><span><b>' + done.length + "</b> GP</span>" + (w + lo ? "<span><b>" + w + "-" + lo + "</b> record</span>" : "") + "<span><b>" + so.length + "</b> standout game" + (so.length === 1 ? "" : "s") + "</span></div>" +
      (p.id && !p.hidden ? '<div class="controls profile-actions"><a class="btn" href="player.html?id=' + encodeURIComponent(p.id) + '">Client profile</a></div>' : "") + "</div></div>";

    // Standout games, with the coach on the other bench
    html += '<section class="section"><div class="bar"><h2>Standout games</h2></div>' + (so.length
      ? '<div class="rows gl-so">' + so.map(function (r) {
          return '<div class="row"><span class="muted">' + esc(fmtDate(r[0])) + '</span><span class="name">' + esc(r[1]) + "<small>HC " + esc(r[2] || "—") + "</small></span><span>" + line(r) + "</span><span>" + result(r) + "</span></div>";
        }).join("") + "</div>"
      : '<p class="empty">No standout games yet this season.</p>') + "</section>";

    // Full schedule and game log
    var head = '<div class="row head"><span>DATE</span><span>OPPONENT</span><span>HEAD COACH</span>' + COLS.map(function (c) { return '<span class="stat">' + c[0] + "</span>"; }).join("") + "<span>RESULT</span><span>NOTES</span></div>";
    var body = rows.map(function (r) {
      var on = played(r), s = on && standout(r), up = !on && isDate(r[0]) && r[0] >= today;
      return '<div class="row' + (s ? " strong" : "") + (up ? " upcoming" : "") + '">' +
        '<span class="muted">' + esc(fmtDate(r[0])) + "</span>" +
        '<span class="opp">' + (r[16] ? '<i class="dot" style="background:' + esc(r[16]) + '"></i>' : "") + "<span>" + esc(r[1]) + "</span></span>" +
        '<span class="coach' + (s ? " hl" : "") + '">' + esc(r[2]) + "</span>" +
        COLS.map(function (c) { return '<span class="stat' + (c[0] === "PTS" ? " pts" : "") + '">' + (on ? esc(r[c[1]] === "" ? "—" : r[c[1]]) : "") + "</span>"; }).join("") +
        "<span>" + (on ? result(r) : up ? '<span class="muted">Upcoming</span>' : "") + "</span>" +
        '<span class="notes">' + (s ? '<span class="pill so">Standout</span> ' : "") + esc(r[14] || "") + "</span></div>";
    }).join("");
    html += '<section class="section"><div class="bar"><h2>Game log</h2><span class="dateline"><span>Highlighted rows and coaches are standout games</span></span></div>' +
      '<div class="table-scroll"><div class="rows gl">' + head + body + "</div></div></section>";

    main.innerHTML = html;
    document.title = l.name + " game log · Momentous Sports Partners";
  }

  function go(i) {
    idx = (i + LOGS.length) % LOGS.length;
    var u = new URL(location.href); u.searchParams.set("player", LOGS[idx].slug); history.replaceState(null, "", u.href);
    render(); loadEspn(LOGS[idx]);
  }

  // Fill games played since the import from the client's ESPN game log.
  function loadEspn(l) {
    if (!E || !l.p || !l.p.espnId || espnRows[l.slug]) return;
    espnRows[l.slug] = {};
    E.gamelog(l.p.espnId, "").then(function (g) {
      var map = {};
      ((g && g.games) || []).forEach(function (x) {
        var d = E.etDay ? E.etDay(x.date) : String(x.date).slice(0, 10), s = x.stats || {};
        var sc = String(x.score || "").match(/(\d+)\s*-\s*(\d+)/);
        map[d] = { 3: s.MIN, 4: s.PTS, 5: s.FG, 6: s["3PT"], 7: s.FT, 8: s.REB, 9: s.AST, 10: s.STL, 11: s.BLK, 12: s.TO,
          res: sc ? sc[1] + "-" + sc[2] : "", won: x.result === "W" ? 1 : x.result === "L" ? 0 : null };
      });
      espnRows[l.slug] = map;
      if (LOGS[idx] === l) render();
    }, function () {});
  }

  main.addEventListener("click", function (e) {
    var b = e.target.closest("button"); if (!b) return;
    if (b.id === "glPrev") go(idx - 1);
    if (b.id === "glNext") go(idx + 1);
  });
  main.addEventListener("change", function (e) { if (e.target.id === "glPlayer") go(Number(e.target.value)); });
  document.addEventListener("keydown", function (e) {
    if (e.target.closest && e.target.closest("input, select, textarea")) return;
    if (e.key === "ArrowLeft") go(idx - 1);
    if (e.key === "ArrowRight") go(idx + 1);
  });

  render();
  loadEspn(LOGS[idx]);
})();
