(function () {
  var T = window.TP, E = window.ESPN;
  var id = new URLSearchParams(location.search).get("id");
  var p = ((window.PORTAL && window.PORTAL.players) || []).filter(function (x) { return x.id === id; })[0];
  var main = document.getElementById("main");
  T.footer();
  if (!p) { main.innerHTML = '<a class="back" href="profiles.html">← ALL CLIENTS</a><p class="empty">Client not found.</p>'; return; }
  document.title = p.name + " career · Momentous Sports Partners";

  var tot = null, totMsg = "Loading career totals…";
  var hi = null, hiMsg = "Loading career highs from every game log…";
  var COLS = ["GP", "PTS", "REB", "AST", "FG", "3PM", "FT", "STL", "BLK"];
  var fmtDate = function (d) { var x = new Date(d); return isNaN(x) ? "" : x.toLocaleDateString("en-US", { timeZone: "America/New_York", month: "short", day: "numeric", year: "numeric" }); };

  function section(title, body, extra) {
    return '<section class="section"><div class="bar"><h2>' + T.esc(title) + "</h2>" + (extra || "") + "</div>" + body + "</section>";
  }

  function render() {
    var html = '<a class="back" href="milestones.html">← CAREER TOTALS AND MILESTONES</a>' +
      '<div class="profile">' + T.portrait(p.photo, p.name, "lg") + "<div><h1>" + T.esc(p.name) + '</h1><p class="team">' + T.esc(p.school || "") +
      ' <span>· Career</span></p><div class="controls profile-actions"><a class="btn" href="player.html?id=' + encodeURIComponent(p.id) + '">Client profile</a></div></div></div>';

    if (!p.espnId) {
      main.innerHTML = html + section("Career", '<p class="empty">No ESPN profile for this client, so career stats are not available yet.</p>');
      return;
    }

    // Career highs
    var hb;
    if (hi && hi.highs.some(function (h) { return h.best; })) {
      hb = '<div class="highs">' + hi.highs.filter(function (h) { return h.best; }).map(function (h) {
        var b = h.best;
        return '<div class="tile high"><small>' + T.esc(h.label) + "</small><b>" + T.esc(b.value) + "</b>" +
          '<span class="meta">' + T.esc((b.atVs ? b.atVs + " " : "") + b.opp) + "<br>" + T.esc(fmtDate(b.date)) +
          (b.result ? ' · <strong>' + T.esc(b.result) + "</strong> " + T.esc(b.score) : "") + "</span></div>";
      }).join("") + "</div>";
    } else {
      hb = '<p class="empty">' + T.esc(hi ? "No games logged yet." : hiMsg) + "</p>";
    }
    html += section("Career highs", hb, hi ? '<span class="dateline"><span>' + hi.games + " games</span><span>" + hi.seasons + " season" + (hi.seasons === 1 ? "" : "s") + "</span></span>" : "");

    // Career totals
    var tb, career = tot ? E.careerTotals(tot) : null;
    if (tot && tot.rows.length) {
      var head = '<div class="row head"><span>SEASON</span><span>SCHOOL</span>' + COLS.map(function (c) { return '<span class="stat">' + c + "</span>"; }).join("") + "</div>";
      var cell = function (v) { return isNaN(v) ? "—" : String(v); };
      var rows = tot.rows.slice().reverse().map(function (r) {
        var t = E.tracked(r.stats); t.GP = parseFloat(r.stats.GP);
        return '<div class="row"><span>' + T.esc(r.season) + '</span>' + (function () { var tm = E.teamOf(r, teamIdx, p.school); return '<span class="school team-cell">' + (tm.logo ? '<img src="' + T.esc(tm.logo) + '" width="26" height="26" alt="" onerror="this.remove()">' : "") + "<span>" + T.esc(tm.name) + "</span></span>"; })() +
          COLS.map(function (c) { return '<span class="stat' + (c === "PTS" ? " pts" : "") + '">' + T.esc(cell(t[c])) + "</span>"; }).join("") + "</div>";
      }).join("");
      var gp = tot.career ? parseFloat(tot.career.GP) : tot.rows.reduce(function (a, r) { return a + (parseFloat(r.stats.GP) || 0); }, 0);
      var crow = '<div class="row focus"><span>Career</span><span class="school"></span>' +
        COLS.map(function (c) { return '<span class="stat">' + T.esc(cell(c === "GP" ? gp : career[c])) + "</span>"; }).join("") + "</div>";
      tb = '<div class="table-scroll"><div class="rows totals" style="--cols:' + COLS.length + '">' + head + rows + crow + "</div></div>";
    } else {
      tb = '<p class="empty">' + T.esc(tot ? "No season totals yet." : totMsg) + "</p>";
    }
    html += section("Career totals", tb);

    // Milestones
    if (career) {
      var last = tot.rows[tot.rows.length - 1];
      var ms = window.MS.analyze(career, last ? E.tracked(last.stats) : null);
      var pc = window.MS.pace(tot);
      if (pc && !games && !gamesLoading) { gamesLoading = true; window.MS.upcoming(pc.teamId).then(function (g) { games = g; render(); }); }
      html += section("Milestones", '<div class="rows ms">' + '<div class="row head"><span>STAT</span><span>CAREER</span><span>REACHED</span><span>NEXT</span><span>PROJECTED</span></div>' +
        ms.map(function (m) {
          return '<div class="row"><span class="name">' + T.esc(m.stat) + '</span><span class="pts">' + T.esc(m.total.toLocaleString("en-US")) + "</span><span>" +
            (m.reached.length ? m.reached.map(function (t) { return '<span class="pill' + (m.thisSeason.indexOf(t) !== -1 ? " pill--primary" : "") + '">' + t.toLocaleString("en-US") + "</span>"; }).join(" ") : '<span class="muted">None yet</span>') +
            "</span><span>" + (m.next ? "<strong>" + m.remaining.toLocaleString("en-US") + "</strong> to " + m.next.toLocaleString("en-US") : "All reached") + "</span>" +
            '<span class="proj">' + (function () {
              if (!m.next) return "";
              if (!pc) return '<span class="muted">No games this season yet</span>';
              if (!games) return '<span class="muted">Loading…</span>';
              var pj = window.MS.project(m, pc, games);
              return pj ? T.esc(window.MS.gameLabel(pj)) : '<span class="muted">No pace yet</span>';
            })() + "</span></div>";
        }).join("") + '</div><p class="hint">White pills were reached this season. Projections use this season\'s per-game average and the remaining schedule.</p>');
    }
    main.innerHTML = html;
  }

  var teamIdx = null, games = null, gamesLoading = false;
  render();
  if (p.espnId) {
    E.teamIndex().then(function (i) { teamIdx = i; render(); }, function () {});
    E.totals(p.espnId).then(function (t) { tot = t || { rows: [], labels: [] }; render(); }, function () { totMsg = "Career totals are unavailable from ESPN right now."; render(); });
    E.highs(p.espnId).then(function (h) { hi = h; render(); }, function () { hiMsg = "Career highs are unavailable from ESPN right now."; render(); });
  }
})();
