(function () {
  var T = window.TP, E = window.ESPN, D = window.PORTAL;
  var id = new URLSearchParams(location.search).get("id");
  var p = T.players().filter(function (x) { return x.id === id; })[0];
  var main = document.getElementById("main");
  T.footer();

  if (!p) {
    main.innerHTML = '<a class="back" href="index.html">← ALL PLAYERS</a><p class="empty">Player not found.</p>';
    return;
  }
  document.title = p.name + " · Momentous Transfer Portal";

  var bio = { position: p.position, height: p.height, weight: p.weight, hometown: p.hometown };
  var stats = null;
  var espnFailed = false;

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

    var html = '<a class="back" href="index.html">← ALL PLAYERS</a>' +
      '<div class="profile">' + T.portrait(p.photo, p.name, "lg") + "<div>" +
        "<h1>" + T.esc(p.name) + "</h1>" +
        '<p class="team">' + T.esc(p.school || "") + (p.status ? " <span>· " + T.esc(p.status) + "</span>" : "") + "</p>" +
        (arch ? '<div class="pills">' + arch + "</div>" : "") +
        '<div class="vitals">' + vitals + "</div>" +
      "</div></div>";

    // Season tiles
    if (last) {
      html += section("Season", '<div class="rail">' + TILES.map(function (t) {
        return '<div class="tile"><small>' + t[0] + "</small><b>" + T.esc(E.pick(last.stats, t[1])) + "</b></div>";
      }).join("") + "</div>", '<span class="dateline"><span>' + T.esc(last.season) + "</span><span>Per game</span></span>");
    } else if (!p.espnId || espnFailed) {
      html += section("Season", '<p class="empty">' + (p.espnId ? "ESPN stats are unavailable right now." : "No ESPN profile for this player yet.") + "</p>");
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
        return '<div class="row' + (i === stats.rows.length - 1 ? " focus" : "") + '"><span>' + T.esc(r.season) + '</span><span class="school">' + T.esc(r.team || p.school || "") + "</span>" +
          HIST.map(function (h, j) { return '<span class="stat' + (h[0] === "PTS" ? " pts" : "") + '">' + T.esc(E.pick(r.stats, h[1])) + "</span>"; }).join("") + "</div>";
      }).reverse().join("");
      html += section("Career history", '<div class="history table-scroll"><div class="rows">' + head + rows + "</div></div>");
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
      '<div class="controls">' + (ct.email ? '<a class="btn btn--primary" href="mailto:' + T.esc(ct.email) + "?subject=" + encodeURIComponent(p.name + " (Transfer Portal)") + '">Email us</a>' : "") +
      '<a class="btn" href="index.html">All players</a></div></div>');

    main.innerHTML = html;
  }

  render();
  if (p.espnId) {
    E.bio(p.espnId).then(function (b) {
      Object.keys(b).forEach(function (k) { if (!bio[k] && b[k]) bio[k] = b[k]; });
      render();
    }, function () {});
    E.stats(p.espnId).then(function (s) { stats = s; render(); }, function () { espnFailed = true; render(); });
  }
})();
