/*
 * HS Games: schedules and stat lines for the high school clients, one at a time.
 * Data: each player's "statsSheet" in data/players.js (a published Google Sheet CSV,
 * same columns as Jack Bachelor's). Until a sheet is linked the page says so.
 */
(function () {
  var T = window.TP, E = window.ESPN, esc = T.esc;
  var main = document.getElementById("main");
  var PLAYERS = T.players().filter(function (p) { return p.level === "High School"; })
    .sort(function (a, b) { return a.name.localeCompare(b.name); });
  var COLS = ["MIN", "PTS", "FG", "3PT", "FT", "REB", "AST", "STL", "BLK", "TO"];
  var SITE = { home: "Home", away: "Away", neutral: "Neutral" };
  var teamIdx = null;

  T.footer();
  if (!PLAYERS.length) { main.innerHTML = '<p class="empty">No high school clients yet.</p>'; return; }

  var idx = Math.max(0, PLAYERS.map(function (p) { return p.id; }).indexOf(new URLSearchParams(location.search).get("player")));
  var norm = function (s) { return String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, ""); };
  function college(name) { var id = teamIdx && teamIdx.byName[norm(name)]; return id ? teamIdx.byId[id] : null; }
  function fmtDate(d) { return new Date(d + "T12:00:00Z").toLocaleDateString("en-US", { timeZone: "UTC", weekday: "short", month: "short", day: "numeric" }); }
  function monthOf(d) { return new Date(d + "T12:00:00Z").toLocaleDateString("en-US", { timeZone: "UTC", month: "long" }); }
  function num(v) { var x = parseFloat(v); return isNaN(x) ? 0 : x; }
  function avg(g, k) { return g.length ? (g.reduce(function (a, x) { return a + num(x.stats[k]); }, 0) / g.length).toFixed(1) : "—"; }
  // Opponent cell text: "at Servite" -> { name: "Servite", site: "away" }
  function opp(g) {
    var t = String(g.opp || "").trim(), site = g.site;
    if (/^vs\.?\s+/i.test(t)) { site = site || "neutral"; t = t.replace(/^vs\.?\s+/i, ""); }
    else if (/^(at|@)\s+/i.test(t)) { site = site || "away"; t = t.replace(/^(at|@)\s+/i, ""); }
    return { name: t, site: SITE[site] ? site : "home" };
  }
  // Same Standout rule as the Gameboard and Client Game Logs
  function pair(v) { var m = String(v == null ? "" : v).match(/^(\d+)-(\d+)$/); return m ? [+m[1], +m[2]] : [0, 0]; }
  function standout(g) {
    if (!g.played || g.dnp) return false;
    var s = g.stats, fg = pair(s.FG), ft = pair(s.FT);
    return num(s.PTS) + 0.4 * fg[0] - 0.7 * fg[1] - 0.4 * (ft[1] - ft[0]) + 0.35 * num(s.REB) + num(s.STL) + 0.7 * num(s.AST) + 0.7 * num(s.BLK) - num(s.TO) >= 10;
  }
  var soOnly = false;
  function result(g) {
    var m = String(g.score || "").match(/(\d+)-(\d+)/);
    if (g.result !== "W" && g.result !== "L") return "";
    var a = m ? Math.max(+m[1], +m[2]) : "", b = m ? Math.min(+m[1], +m[2]) : "";
    var sc = m ? " " + (g.result === "W" ? a + "-" + b : b + "-" + a) : "";
    return '<span class="final ' + (g.result === "W" ? "won" : "lost") + '"><b>' + g.result + "</b>" + sc + "</span>";
  }

  // Follow bell: game-day and tip-off alerts for this player (HS stats are entered by hand later)
  var followMsg = "", BELL = '<svg width="18" height="18" viewBox="0 0 24 24" fill="F" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" fill="none"/></svg>';
  function followBell(p) {
    var A = window.MSP_ALERTS; if (!A || !p.id) return "";
    var on = A.isFollowing(p.id);
    return '<button type="button" class="follow-bell' + (on ? " on" : "") + '" id="followBell" aria-pressed="' + on + '" title="' + (on ? "Following: tap to stop" : "Get game-day and tip-off alerts for " + esc(p.name)) + '">' +
      BELL.replace('fill="F"', 'fill="' + (on ? "currentColor" : "none") + '"') + "<span>" + (on ? "Following" : "Follow") + "</span></button>";
  }
  function render() {
    var p = PLAYERS[idx], games = ((window.SHEET && window.SHEET.games[p.id]) || []).slice().sort(function (a, b) { return a.date.localeCompare(b.date); });
    var done = games.filter(function (g) { return g.played || g.result || g.dnp; }), today = new Date().toISOString().slice(0, 10);
    var w = games.filter(function (g) { return g.result === "W"; }).length, l = games.filter(function (g) { return g.result === "L"; }).length;
    var lines = games.filter(function (g) { return g.played; });
    var cs = p.committed ? college(p.committed) : null;

    var picker = '<div class="controls gl-pick"><div class="datestep"><button type="button" id="glPrev" aria-label="Previous player">‹</button>' +
      '<select id="glPlayer" aria-label="Player">' + PLAYERS.map(function (x, i) { return '<option value="' + i + '"' + (i === idx ? " selected" : "") + ">" + esc(x.name) + "</option>"; }).join("") + "</select>" +
      '<button type="button" id="glNext" aria-label="Next player">›</button></div></div>';
    var html = '<div class="bar page-head"><div><h1>HS Games</h1><div class="dateline"><span>Schedules for our high school clients</span></div></div>' + picker + "</div>";

    var so = lines.filter(standout);
    var prof = p.id && !p.hidden ? "player.html?id=" + encodeURIComponent(p.id) : "";
    var tiles = [["GP", done.length], ["Record", w + l ? w + "-" + l : "—"], ["PPG", avg(lines, "PTS")], ["RPG", avg(lines, "REB")], ["APG", avg(lines, "AST")], ["Standouts", so.length]];
    html += '<section class="gl-hero">' + (p.teamLogo ? '<img class="gl-watermark" src="' + esc(p.teamLogo) + '" alt="">' : "") +
      '<div class="gl-id">' + (prof ? '<a class="gl-face" href="' + prof + '" title="Open client profile">' + T.portrait(p.photo || "", p.name, "lg") + "</a>" : T.portrait(p.photo || "", p.name, "lg")) +
        '<div><div class="p-name"><h1>' + (prof ? '<a class="gl-name" href="' + prof + '" title="Open client profile">' + esc(p.name) + "</a>" : esc(p.name)) + "</h1>" + followBell(p) + "</div>" +
        (followMsg ? '<p class="follow-msg">' + esc(followMsg) + "</p>" : "") +
        '<div class="gl-team">' + (p.teamLogo ? '<img class="tl" src="' + esc(p.teamLogo) + '" alt="">' : "") + "<span>" + esc(p.school || "") + "</span>" +
          '<span class="yr">' + [p.position, p.height].filter(Boolean).map(esc).join(" · ") + "</span></div>" +
        (p.committed ? '<div class="gl-team hs-commit"><small>Committed</small>' + (cs && cs.logo ? '<img class="tl" src="' + esc(cs.logo) + '" alt="">' : "") + "<span>" + esc(p.committed) + "</span></div>" : "") +
      "</div></div>" +
      '<div class="gl-tiles">' + tiles.map(function (t) { return "<div><small>" + t[0] + "</small><b>" + esc(t[1]) + "</b></div>"; }).join("") + "</div></section>";

    var body = "", lastMonth = null;
    games.forEach(function (g) {
      if (soOnly && !standout(g)) return;
      var o = opp(g), on = g.played, up = !on && !g.result && g.date >= today, mo = monthOf(g.date);
      // Type DNP in any stat cell on the sheet to mark a game he didn't play
      var dnp = !!g.dnp, s = standout(g);
      body += '<div class="row' + (s ? " strong" : "") + (up ? " upcoming" : "") + (dnp ? " dnp" : "") + '"><span class="date">' + esc(fmtDate(g.date)) + "</span>" +
        '<span class="opp"><span class="on"><span class="nm">' + esc(o.name) + "</span>" +
          '<small><span class="site">' + SITE[o.site] + "</span></small></span></span>" +
        (dnp ? '<span class="dnp-cell" data-l="" style="grid-column: span ' + COLS.length + '"><span class="dnp-tag">DNP</span><span class="dnp-why">Did not play</span></span>' :
        COLS.map(function (k) { return '<span class="stat' + (k === "PTS" ? " pts" : "") + '">' + (on ? esc(g.stats[k] === "" ? "—" : g.stats[k]) : "") + "</span>"; }).join("")) +
        '<span class="res" data-l="RESULT">' + (result(g) || (up ? '<span class="muted">Upcoming</span>' : "")) + "</span></div>";
    });
    var head = '<div class="row head"><span>DATE</span><span>OPPONENT</span>' + COLS.map(function (k) { return '<span class="stat">' + k + "</span>"; }).join("") + '<span class="res">RESULT</span></div>';
    var filter = '<span class="dateline gl-key"><button type="button" class="so-filter" id="soFilter" aria-pressed="' + soOnly + '" title="' + (soOnly ? "Show every game" : "Show only standout games") + '"><i class="key-strong"></i>Standout games' + (soOnly ? " only" : "") + "</button></span>";
    html += '<section class="section"><div class="bar"><h2>Game log</h2>' + (games.length ? filter : "") + "</div>" + (games.length
      ? (soOnly && !body ? '<p class="empty">No standout games yet this season.</p>' : '<div class="table-scroll"><div class="rows gl hs stack">' + head + body + "</div></div>")
      : '<p class="empty">' + (p.statsSheet ? "Loading schedule..." : "Schedule coming soon.") + "</p>") + "</section>";

    // Standout games as cards, like Client Game Logs
    if (games.length) html += '<section class="section"><div class="bar"><h2>Standout games</h2><span class="dateline"><span>' + so.length + " this season</span></span></div>" + (so.length
      ? '<div class="gl-cards">' + so.slice().reverse().map(function (g) {
          var o = opp(g);
          return '<article class="gl-card"><header><span>' + esc(fmtDate(g.date)) + " · " + SITE[o.site] + "</span>" + result(g) + "</header>" +
            '<div class="gl-card-opp"><div><b>' + esc(o.name) + "</b></div></div>" +
            '<div class="gl-card-line">' + ["PTS", "REB", "AST"].map(function (k) { return "<div><b>" + esc(g.stats[k] === "" ? "0" : g.stats[k]) + "</b><small>" + k + "</small></div>"; }).join("") + "</div>" +
            '<div class="gl-card-shoot">' + ["FG", "3PT", "FT"].map(function (k) { return "<span><b>" + esc(g.stats[k] || "—") + "</b> " + k + "</span>"; }).join("") + "</div></article>";
        }).join("") + "</div>"
      : '<p class="empty">No standout games yet this season.</p>') + "</section>";

    main.innerHTML = html;
    document.title = p.name + " · HS Games · Momentous Sports Partners";
  }

  function go(i) {
    followMsg = "";
    idx = (i + PLAYERS.length) % PLAYERS.length;
    var u = new URL(location.href); u.searchParams.set("player", PLAYERS[idx].id); history.replaceState(null, "", u.href);
    render();
  }
  main.addEventListener("click", function (e) {
    var b = e.target.closest("button"); if (!b) return;
    if (b.id === "followBell") {
      var A = window.MSP_ALERTS, p = PLAYERS[idx], on = !A.isFollowing(p.id);
      b.disabled = true;
      A.follow(p.id, on).then(function () {
        followMsg = on ? "Following " + p.name + ". You'll get a game-day alert and a tip-off alert for " + p.name.split(" ")[0] + " on this device. HS stats and scores won't come in until they're updated by hand after the game." : "Stopped following " + p.name + ".";
      }, function (err) { followMsg = err.message; }).then(render);
      return;
    }
    if (b.id === "soFilter") { soOnly = !soOnly; render(); return; }
    if (b.id === "glPrev") go(idx - 1);
    if (b.id === "glNext") go(idx + 1);
  });
  main.addEventListener("change", function (e) { if (e.target.id === "glPlayer") go(Number(e.target.value)); });
  document.addEventListener("keydown", function (e) {
    if (e.target.closest && e.target.closest("input, select, textarea")) return;
    if (e.key === "ArrowLeft") go(idx - 1);
    if (e.key === "ArrowRight") go(idx + 1);
  });

  if (E && E.teamIndex) E.teamIndex().then(function (m) { teamIdx = m; render(); }, function () {});
  if (window.SHEET) window.SHEET.ready.then(render);
  render();
})();
