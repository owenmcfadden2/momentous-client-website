(function () {
  var T = window.TP, E = window.ESPN, D = window.PORTAL;
  var id = new URLSearchParams(location.search).get("id");
  var p = T.players().filter(function (x) { return x.id === id; })[0];
  var main = document.getElementById("main");
  T.footer();

  if (!p) {
    main.innerHTML = '<a class="back" href="profiles.html">← ALL CLIENTS</a><p class="empty">Player not found.</p>';
    return;
  }
  document.title = p.name + " · Momentous Sports Partners";

  var bio = { position: p.position, height: p.height, weight: p.weight, hometown: p.hometown };
  var stats = null;
  var espnFailed = false;
  var sched = null, schedMsg = "Loading schedule…";
  var glog = null, glSeason = "", glMsg = "Loading game log…";
  var fmtDate = function (d, opts) { var x = new Date(d); return isNaN(x) ? "" : x.toLocaleDateString("en-US", Object.assign({ timeZone: "America/New_York" }, opts || { weekday: "short", month: "short", day: "numeric" })); };
  var fmtTime = function (d) { var x = new Date(d); return isNaN(x) ? "" : x.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "America/New_York" }) + " ET"; };
  var GL = [["MIN", ["MIN"]], ["PTS", ["PTS"]], ["REB", ["REB"]], ["AST", ["AST"]], ["STL", ["STL"]], ["BLK", ["BLK"]], ["FG", ["FG"]], ["3PT", ["3PT"]]];

  var TILES = [["PTS", ["PTS"]], ["REB", ["REB"]], ["AST", ["AST"]], ["FG%", ["FG%"]], ["3P%", ["3P%"]], ["MIN", ["MIN"]]];
  var HIST = [["GP", ["GP"]], ["MIN", ["MIN"]], ["PTS", ["PTS"]], ["REB", ["REB"]], ["AST", ["AST"]], ["STL", ["STL"]], ["FG%", ["FG%"]], ["3P%", ["3P%"]]];

  function section(title, body, extra) {
    return '<section class="section"><div class="bar"><h2>' + T.esc(title) + "</h2>" + (extra || "") + "</div>" + body + "</section>";
  }

  function render() {
    var last = stats && stats.rows.length ? stats.rows[stats.rows.length - 1] : null;
    var vitals = [["Position", bio.position], ["Height", bio.height], ["Weight", bio.weight], ["Hometown", bio.hometown], ["Year", p.year ? "Year " + p.year : ""]]
      .filter(function (v) { return v[1]; })
      .map(function (v) { return '<div class="vital"><small>' + v[0] + "</small>" + T.esc(v[1]) + "</div>"; }).join("");
    var arch = (p.archetypes || []).map(function (a, i) { return '<span class="pill' + (i ? "" : " pill--primary") + '">' + T.esc(a) + "</span>"; }).join("");

    var html = '<a class="back" href="profiles.html">← ALL CLIENTS</a>' +
      '<div class="profile">' + T.portrait(p.photo, p.name, "lg") + "<div>" +
        "<h1>" + T.esc(p.name) + "</h1>" +
        '<p class="team">' + T.esc(p.school || "") + (p.status ? " <span>· " + T.esc(p.status) + "</span>" : "") + "</p>" +
        (arch ? '<div class="pills">' + arch + "</div>" : "") +
        '<div class="vitals">' + vitals + "</div>" +
      "</div></div>";

    // Season tiles
    if (last) {
      html += section("Season", '<div class="rail">' + TILES.map(function (t) {
        return '<div class="tile tile--center"><small>' + t[0] + "</small><b>" + T.esc(E.pick(last.stats, t[1])) + "</b></div>";
      }).join("") + "</div>", '<span class="dateline"><span>' + T.esc(last.season) + "</span><span>Per game</span></span>");
    } else if (!p.espnId || espnFailed) {
      html += section("Season", '<p class="empty">' + (p.espnId ? "ESPN stats are unavailable right now." : ((window.MANUAL_SCHEDULES || {})[p.school] ? p.school + " is " + ((window.MANUAL_SCHEDULES[p.school].division) || "not on ESPN") + ", so ESPN does not carry individual stats." : "No ESPN profile for this player yet.")) + "</p>");
    } else {
      html += section("Season", '<p class="empty">Loading stats from ESPN…</p>');
    }

    // Scouting summary
    if (p.blurb || (p.highlights && p.highlights.length)) {
      html += section("Scouting report", '<div class="split">' +
        '<div class="panel"><h3>Summary</h3><p>' + T.rich(p.blurb || "") + "</p></div>" +
        '<div class="panel"><h3>Key points</h3><ul>' + (p.highlights || []).map(function (h) { return "<li>" + T.rich(h) + "</li>"; }).join("") + "</ul></div></div>");
    }

    // Career history
    if (stats && stats.rows.length) {
      var head = '<div class="row head"><span>SEASON</span><span>SCHOOL</span>' + HIST.map(function (h) { return '<span class="stat">' + h[0] + "</span>"; }).join("") + "</div>";
      var rows = stats.rows.map(function (r, i) {
        return '<div class="row' + (i === stats.rows.length - 1 ? " focus" : "") + '"><span>' + T.esc(r.season) + '</span>' + (function () { var tm = E.teamOf(r, teamIdx, p.school); return '<span class="school team-cell">' + (tm.logo ? '<img src="' + T.esc(tm.logo) + '" width="26" height="26" alt="" onerror="this.remove()">' : "") + "<span>" + T.esc(tm.name) + "</span></span>"; })() +
          HIST.map(function (h, j) { return '<span class="stat' + (h[0] === "PTS" ? " pts" : "") + '">' + T.esc(E.pick(r.stats, h[1])) + "</span>"; }).join("") + "</div>";
      }).reverse().join("");
      html += section("Career history", '<div class="history table-scroll"><div class="rows">' + head + rows + "</div></div>");
    }

    // Upcoming schedule
    if (p.espnId || p.school) {
      var up = sched ? sched.filter(function (g) { return !g.completed && g.state !== "post"; }) : null;
      var body = up && up.length
        ? '<div class="table-scroll"><div class="rows sched">' + '<div class="row head"><span>DATE</span><span>OPPONENT</span><span class="school">TIME</span><span>TV</span></div>' +
          up.map(function (g) {
            return '<div class="row"><span>' + T.esc(fmtDate(g.date)) + '</span><span class="opp">' + (g.oppLogo ? '<img src="' + T.esc(g.oppLogo) + '" width="24" height="24" alt="">' : "") +
              "<span>" + (g.home ? "vs " : g.neutral ? "vs " : "@ ") + T.esc(g.opp) + "</span></span>" +
              '<span class="school">' + T.esc(g.state === "in" ? g.detail : fmtTime(g.date)) + "</span><span>" + T.esc(g.tv || "") + "</span></div>";
          }).join("") + "</div></div>"
        : '<p class="empty">' + T.esc(up ? "No upcoming games on the schedule." : schedMsg) + "</p>";
      html += section("Upcoming schedule", body);
    }

    // Results for schools ESPN does not cover (team results only, no individual stats)
    var manualInfo = (window.MANUAL_SCHEDULES || {})[p.school];
    if (!p.espnId && manualInfo && sched) {
      var played = sched.filter(function (g) { return g.completed; }).reverse();
      var w = played.filter(function (g) { return g.result === "W"; }).length;
      html += section("Results", played.length
        ? '<div class="table-scroll"><div class="rows sched res"><div class="row head"><span>DATE</span><span>OPPONENT</span><span class="school">RESULT</span><span>BOX SCORE</span></div>' +
          played.map(function (g) {
            return '<div class="row"><span>' + T.esc(fmtDate(g.date)) + '</span><span class="opp"><span>' + (g.home ? "vs " : g.neutral ? "vs " : "@ ") + T.esc(g.opp) + "</span></span>" +
              '<span class="school"><b class="' + (g.result === "W" ? "w" : "l") + '">' + T.esc(g.result) + "</b> " + T.esc(g.score) + "</span>" +
              "<span>" + (g.box ? '<a href="' + T.esc(g.box) + '" target="_blank" rel="noopener">Box score ↗</a>' : "") + "</span></div>";
          }).join("") + '</div></div><p class="hint">' + T.esc(manualInfo.division || "") + " school, so individual stats are not on ESPN. Team results from the school's schedule.</p>"
        : '<p class="empty">No games played yet.</p>', '<span class="dateline"><span>' + w + "-" + (played.length - w) + "</span></span>");
    }

    // Game log, any season
    if (p.espnId) {
      var opts = (glog && glog.seasons.length ? glog.seasons : (stats ? stats.rows.map(function (r) { return { value: String(r.year), label: r.season }; }).filter(function (o) { return o.value; }).reverse() : []));
      var picker = opts.length ? '<div class="controls"><select id="glSeason" aria-label="Season">' + opts.map(function (o) {
        return '<option value="' + T.esc(o.value) + '"' + (String(o.value) === String(glSeason) ? " selected" : "") + ">" + T.esc(o.label) + "</option>";
      }).join("") + "</select></div>" : "";
      var gbody;
      if (glog && glog.games.length) {
        gbody = '<div class="table-scroll"><div class="rows glog"><div class="row head"><span>DATE</span><span>OPPONENT</span><span class="school">RESULT</span>' +
          GL.map(function (h) { return '<span class="stat">' + h[0] + "</span>"; }).join("") + "</div>" +
          glog.games.map(function (g) {
            return '<div class="row"><span>' + T.esc(fmtDate(g.date, { month: "short", day: "numeric" })) + '</span><span class="opp">' +
              (g.oppLogo ? '<img src="' + T.esc(g.oppLogo) + '" width="24" height="24" alt="">' : "") + "<span>" + T.esc((g.atVs ? g.atVs + " " : "") + g.opp) + "</span></span>" +
              '<span class="school"><b class="' + (g.result === "W" ? "w" : "l") + '">' + T.esc(g.result) + "</b> " + T.esc(g.score) + "</span>" +
              GL.map(function (h, j) { return '<span class="stat' + (h[0] === "PTS" ? " pts" : "") + '">' + T.esc(E.pick(g.stats, h[1])) + "</span>"; }).join("") + "</div>";
          }).join("") + "</div></div>";
      } else {
        gbody = '<p class="empty">' + T.esc(glog ? "No games logged for this season yet." : glMsg) + "</p>";
      }
      html += section("Game log", gbody, picker);
    }

    // Comparison ledger: gold on the better number, ties plain
    if (p.comp && p.comp.rows && p.comp.rows.length) {
      var c = p.comp;
      var lr = c.rows.map(function (r) {
        var a = parseFloat(r.player), b = parseFloat(r.comp), wa = false, wb = false;
        if (!isNaN(a) && !isNaN(b) && a !== b) { wa = r.lowerIsBetter ? a < b : a > b; wb = !wa; }
        return '<div class="row"><span' + (wa ? ' class="stat-win"' : "") + ">" + T.esc(r.player) + '</span><span class="lbl">' + T.esc(r.label) +
          "</span><span" + (wb ? ' class="stat-win"' : "") + ">" + T.esc(r.comp) + "</span></div>";
      }).join("");
      html += section("Comparison", '<div class="ledger"><div class="row">' +
        '<span class="who">' + T.portrait(p.photo, p.name, "md") + T.esc(p.name) + "<small>" + T.esc(p.school || "") + "</small></span><span></span>" +
        '<span class="who">' + T.portrait(c.photo, c.name, "md") + T.esc(c.name) + "<small>" + T.esc(c.sub || "") + "</small></span></div>" + lr + "</div>");
    }

    // Film
    var film = p.film && p.film.length ? p.film : [{ title: "Highlights", note: "Film coming soon", youtube: "" }];
    html += section("Film", '<div class="film">' + film.map(function (f) {
      var vid = T.youtubeId(f.youtube);
      return "<div><div class=\"frame\">" + (vid
        ? '<iframe src="https://www.youtube-nocookie.com/embed/' + vid + '" title="' + T.esc(f.title) + '" loading="lazy" allow="encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>'
        : '<div class="ph">▶<br>FILM COMING SOON</div>') + "</div><p>" + T.esc(f.title) + "<small>" + T.esc(f.note || "") + "</small></p></div>";
    }).join("") + "</div>");

    // Resources
    var res = (p.resources || []).slice();
    if (p.espnId) res.push({ label: "ESPN player page", note: "Full game logs and splits", url: "https://www.espn.com/mens-college-basketball/player/_/id/" + p.espnId });
    if (res.length) {
      html += section("Resources", '<div class="links">' + res.map(function (r) {
        return '<a href="' + T.esc(r.url || "#") + '" target="_blank" rel="noopener"><span>' + T.esc(r.label) + "<small>" + T.esc(r.note || "") + "</small></span><span>↗</span></a>";
      }).join("") + "</div>");
    }

    // Contact
    var ct = (D && D.contact) || {};
    html += section("Contact", '<div class="contact"><p>Reach Momentous Sports Partners for full film, references and next steps on <strong>' + T.esc(p.name) + "</strong>.</p>" +
      '<div class="controls">' + (ct.email ? '<a class="btn btn--primary" href="mailto:' + T.esc(ct.email) + "?subject=" + encodeURIComponent(p.name + "") + '">Email us</a>' : "") +
      '<a class="btn" href="profiles.html">All clients</a></div></div>');

    main.innerHTML = html;
  }

  var teamIdx = null;
  render();
  if (p.espnId) {
    E.teamIndex().then(function (i) { teamIdx = i; render(); }, function () {});
    E.bio(p.espnId).then(function (b) {
      Object.keys(b).forEach(function (k) { if (!bio[k] && b[k]) bio[k] = b[k]; });
      render();
    }, function () {});
    E.stats(p.espnId).then(function (s) { stats = s; render(); }, function () { espnFailed = true; render(); });
    loadLog("");
  }

  function loadLog(season) {
    glSeason = season; glog = null; glMsg = "Loading game log…"; render();
    E.gamelog(p.espnId, season).then(function (g) {
      if (glSeason !== season) return;
      glog = g;
      if (!season && g.seasons.length) glSeason = g.seasons[0].value;
      render();
    }, function () { if (glSeason === season) { glMsg = "The game log is unavailable from ESPN right now."; render(); } });
  }

  main.addEventListener("change", function (e) { if (e.target.id === "glSeason") loadLog(e.target.value); });

  // Upcoming schedule: team id from the data file, else ESPN bio, else ESPN team list by school name
  (function () {
    var manual = (window.MANUAL_SCHEDULES || {})[p.school];
    if (manual && !p.espnTeamId) {
      sched = manual.games.map(function (m) {
        return { id: m.date, date: m.start, completed: !!m.result, state: m.result ? "post" : "pre", home: m.site === "home", neutral: m.site === "neutral",
          opp: (m.oppRank ? "#" + m.oppRank + " " : "") + m.opp, oppLogo: "", tv: m.watch ? "MIAA Network" : "", result: m.result, score: m.score, box: m.boxScore, event: m.event, venue: m.venue };
      });
      render();
      return;
    }
    var start = p.espnTeamId ? Promise.resolve(p.espnTeamId)
      : (p.espnId ? E.bio(p.espnId).then(function (b) { if (b.teamId) return b.teamId; throw 0; }) : Promise.reject(0))
        .catch(function () { return E.teamIdFor(p.school); });
    start.then(E.schedule).then(function (s) { sched = s; render(); }, function () {
      schedMsg = p.espnId ? "The schedule is unavailable from ESPN right now." : "ESPN does not carry this school's schedule.";
      render();
    });
  })();
})();
