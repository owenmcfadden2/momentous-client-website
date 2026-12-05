(function () {
  var D = window.PORTAL, T = window.TP;
  var id = new URLSearchParams(location.search).get("id");
  var p = (D.players || []).filter(function (x) { return x.id === id; })[0];
  var main = document.getElementById("main");

  if (!p) {
    main.innerHTML = '<div class="wrap"><a class="back" href="index.html">&larr; All players</a>' +
      '<p class="empty">Player not found.</p></div>';
    document.getElementById("footer").outerHTML = T.footer(D);
    return;
  }
  document.title = p.name + " · Momentous Transfer Portal " + (D.season || "");

  var from = p.from || {};
  var sections = [];
  var nav = [];

  // ---- Overview: hero numbers + summary + highlights
  var ov = "";
  if (p.heroStats && p.heroStats.length) {
    ov += '<div class="hero-nums">' + p.heroStats.map(function (s) {
      return '<div class="hero-num"><span class="num">' + T.esc(s.value) + '</span><span class="label">' + T.esc(s.label) + "</span>" +
        (s.rank ? '<span class="rank">' + T.rich(s.rank) + "</span>" : "") + "</div>";
    }).join("") + "</div>";
  }
  if (p.summary || (p.highlights && p.highlights.length)) {
    ov += '<div class="summary">' +
      '<div><p class="label" style="margin:0 0 14px">Scouting Summary</p><p class="lead" style="margin:0">' + T.rich(p.summary || "") + "</p></div>" +
      '<div><p class="label" style="margin:0 0 6px">Key Points</p><ul class="bullets">' +
        (p.highlights || []).map(function (h) { return "<li>" + T.rich(h) + "</li>"; }).join("") +
      "</ul></div></div>";
  }
  if (ov) { sections.push(section("overview", "Overview", ov)); nav.push(["overview", "Overview"]); }

  // ---- History table
  if (p.history && p.history.rows && p.history.rows.length) {
    var h = p.history;
    // Keep one decimal across a column if any value in it has one (so 3.0 does not show as 3).
    var dec = h.columns.map(function (_, i) {
      return h.rows.some(function (r) { var v = (r.values || [])[i]; v = v && typeof v === "object" ? v.value : v; return typeof v === "number" && v % 1 !== 0; });
    });
    var tbl = '<div class="table-wrap"><table class="stats"><thead><tr><th>Season</th><th class="l">School</th>' +
      h.columns.map(function (c) { return "<th>" + T.esc(c) + "</th>"; }).join("") + "</tr></thead><tbody>" +
      h.rows.map(function (r) {
        return '<tr' + (r.focus ? ' class="focus"' : "") + "><td>" + T.esc(r.season) + '</td><td class="l">' + T.esc(r.school) + "</td>" +
          (r.values || []).map(function (v, i) {
            var val = v, rk = "";
            if (v && typeof v === "object") { val = v.value; rk = v.rank ? '<span class="rk">' + T.esc(v.rank) + "</span>" : ""; }
            if (typeof val === "number" && dec[i]) val = val.toFixed(1);
            return "<td>" + T.esc(val) + rk + "</td>";
          }).join("") + "</tr>";
      }).join("") + "</tbody></table></div>";
    sections.push(section("history", "Career History", tbl)); nav.push(["history", "History"]);
  }

  // ---- Comp ledger (gold = better number, ties plain)
  if (p.comp && p.comp.rows && p.comp.rows.length) {
    var c = p.comp;
    var head = '<div class="comp-head">' +
      '<div class="who">' + T.headshot(p.photo, p.name, "md") + '<span class="nm">' + T.esc(p.name) + '</span><span class="sub">' + T.esc(from.school || "") + (from.conference ? " · " + T.esc(from.conference) : "") + "</span></div>" +
      '<div class="who">' + T.headshot(c.photo, c.name, "md") + '<span class="nm">' + T.esc(c.name) + '</span><span class="sub">' + T.esc(c.sub || "") + "</span></div></div>";
    var rows = c.rows.map(function (r) {
      var a = parseFloat(r.player), b = parseFloat(r.comp), wa = false, wb = false;
      if (!isNaN(a) && !isNaN(b) && a !== b) {
        var aBetter = r.lowerIsBetter ? a < b : a > b;
        wa = aBetter; wb = !aBetter;
      }
      return "<tr><td" + (wa ? ' class="stat-win"' : "") + ">" + T.esc(r.player) + '</td><td class="stat-label">' + T.esc(r.label) +
        "</td><td" + (wb ? ' class="stat-win"' : "") + ">" + T.esc(r.comp) + "</td></tr>";
    }).join("");
    sections.push(section("comp", "Player Comparison", head + '<table class="ledger"><tbody>' + rows + "</tbody></table>"));
    nav.push(["comp", "Comparison"]);
  }

  // ---- Film
  if (p.film && p.film.length) {
    var film = '<div class="film-grid">' + p.film.map(function (f) {
      var vid = T.youtubeId(f.youtube);
      var frame = vid
        ? '<iframe src="https://www.youtube-nocookie.com/embed/' + vid + '" title="' + T.esc(f.title) + '" loading="lazy" allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowfullscreen></iframe>'
        : '<div class="film__placeholder"><div><div class="film__play">&#9654;</div><span class="label">Film coming soon</span></div></div>';
      return '<div><div class="film__frame">' + frame + '</div><p class="film__title">' + T.esc(f.title) + '</p><p class="film__note">' + T.esc(f.note || "") + "</p></div>";
    }).join("") + "</div>";
    sections.push(section("film", "Film", film)); nav.push(["film", "Film"]);
  }

  // ---- Resources
  if (p.resources && p.resources.length) {
    var res = '<ul class="resources">' + p.resources.map(function (r) {
      return '<li><a href="' + T.esc(r.url || "#") + '" target="_blank" rel="noopener"><div><div class="res-label">' + T.esc(r.label) +
        '</div><div class="res-note">' + T.esc(r.note || "") + '</div></div><span class="arrow" aria-hidden="true">&nearr;</span></a></li>';
    }).join("") + "</ul>";
    sections.push(section("resources", "Resources", res)); nav.push(["resources", "Resources"]);
  }

  // ---- Contact
  var ct = D.contact || {};
  sections.push(section("contact", "Interested?",
    '<div class="contact"><p class="lead">Contact Momentous Sports Partners for full film access, references and next steps on <strong>' + T.esc(p.name) + "</strong>.</p>" +
    '<div class="contact__actions">' +
      (ct.email ? '<a class="btn" href="mailto:' + T.esc(ct.email) + "?subject=" + encodeURIComponent(p.name + " (Transfer Portal)") + '">Email Us</a>' : "") +
      '<a class="btn btn--ghost" href="index.html">All Players</a></div></div>'));
  nav.push(["contact", "Contact"]);

  function section(id, title, body) {
    return '<section class="section" id="' + id + '"><div class="wrap"><h2 class="section-title">' + T.esc(title) + "</h2>" + body + "</div></section>";
  }

  var arch = (p.archetypes || []).map(function (a, i) {
    return '<span class="pill' + (i === 0 ? " pill--primary" : "") + '">' + T.esc(a) + "</span>";
  }).join("");
  var vitals = [["Position", p.position], ["Height", p.height], ["Weight", p.weight], ["Class", p.class], ["Eligibility", p.eligibility], ["Hometown", p.hometown]]
    .filter(function (v) { return v[1]; })
    .map(function (v) { return '<div class="vital"><span class="label">' + v[0] + '</span><span class="v">' + T.esc(v[1]) + "</span></div>"; }).join("");

  main.innerHTML =
    '<div class="wrap"><a class="back" href="index.html">&larr; All players</a>' +
    '<div class="p-hero">' + T.headshot(p.photo, p.name, "lg") +
      "<div>" +
        (p.status ? '<span class="label">' + T.esc(p.status) + "</span>" : "") +
        '<h1 class="display">' + T.esc(p.name) + "</h1>" +
        '<p class="p-hero__move"><strong>' + T.esc(from.school || "") + "</strong>" + (from.conference ? " · " + T.esc(from.conference) : "") + " &rarr; Transfer Portal</p>" +
        '<div class="pills">' + arch + "</div>" +
        '<div class="vitals">' + vitals + "</div>" +
      "</div></div></div>" +
    '<nav class="p-nav" aria-label="Sections"><div class="wrap">' + nav.map(function (n) {
      return '<a href="#' + n[0] + '">' + n[1] + "</a>";
    }).join("") + "</div></nav>" +
    sections.join("");

  document.getElementById("footer").outerHTML = T.footer(D);
})();
