(function () {
  var T = window.TP, E = window.ESPN;
  // Sorted by school A to Z, then by name
  var all = T.players().slice().sort(function (a, b) {
    return (a.school || "~").localeCompare(b.school || "~") || a.name.localeCompare(b.name);
  });
  var state = { q: "" };
  var latest = {}; // player id -> latest season stats
  var COLS = [["PTS", ["PTS"]], ["REB", ["REB"]], ["AST", ["AST"]], ["STL", ["STL"]], ["BLK", ["BLK"]], ["FG%", ["FG%"]], ["3P%", ["3P%"]]];

  document.getElementById("search").addEventListener("input", function (e) { state.q = e.target.value.trim().toLowerCase(); render(); });

  var bios = {};   // player id -> { position, height }
  var teamIdx = null, CONF = window.CONFERENCES || { list: {}, schools: {} };
  E.teamIndex().then(function (m) { teamIdx = m; render(); }, function () {});

  function teamLogo(school) {
    if (!teamIdx || !school) return "";
    var names = [school, school.replace(/^Miami$/, "Miami (FL)"), school.replace(/ State$/, " St."), school.replace("San José", "San Jose")];
    var norm = function (x) { return String(x).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, ""); };
    for (var i = 0; i < names.length; i++) { var id = teamIdx.byName[norm(names[i])]; if (id && teamIdx.byId[id].logo) return teamIdx.byId[id].logo; }
    return "";
  }

  function row(p) {
    var s = latest[p.id], b = bios[p.id] || {};
    var pos = p.position || b.position || "", ht = p.height || b.height || "";
    var meta = [pos, ht, p.year ? "Year " + p.year : ""].filter(Boolean).map(T.esc).join('<i class="dot"></i>');
    var tl = p.teamLogo || teamLogo(p.school), c = CONF.list[(CONF.schools || {})[p.school]] || null;
    var cells = COLS.map(function (c, i) {
      return '<span class="stat' + (i ? "" : " pts") + '">' + T.esc(s ? E.pick(s.stats, c[1]) : "—") + "</span>";
    }).join("");
    return '<a class="row" href="player.html?id=' + encodeURIComponent(p.id) + '">' + T.portrait(p.photo, p.name) +
      '<span class="name">' + T.esc(p.name) + (p.status ? ' <em class="status">' + T.esc(p.status) + "</em>" : "") +
        "<small>" + (meta || "&nbsp;") + "</small></span>" +
      '<span class="team">' + (tl ? '<img class="tl" src="' + T.esc(tl) + '" alt="" loading="lazy">' : '<span class="tl"></span>') +
        '<span class="tn"><b>' + T.esc(p.school || "") + "</b>" +
        (c ? "<small>" + (c.logo ? '<img class="cl" src="' + T.esc(c.logo) + '" alt="">' : "") + T.esc(c.label) + "</small>" : "") + "</span></span>" +
      cells + "</a>";
  }

  function render() {
    var list = all.filter(function (p) {
      return !state.q || (p.name + " " + (p.school || "") + " " + (p.status || "")).toLowerCase().indexOf(state.q) !== -1;
    });
    var head = '<div class="row head"><span></span><span>PLAYER</span><span>SCHOOL</span>' +
      COLS.map(function (c) { return '<span class="stat">' + c[0] + "</span>"; }).join("") + "</div>";
    document.getElementById("list").innerHTML = list.length
      ? '<div class="rows roster">' + head + list.map(row).join("") + "</div>"
      : '<p class="empty">No matching players.</p>';
  }

  render(); T.footer();

  var notice = document.getElementById("notice");
  var failed = 0, pending = null;
  E.pool(all.filter(function (p) { return p.espnId; }), 6, function (p) {
    E.bio(p.espnId).then(function (b) { bios[p.id] = b; clearTimeout(pending); pending = setTimeout(render, 120); }, function () {});
    return E.stats(p.espnId).then(function (s) {
      if (s && s.rows.length) {
        latest[p.id] = s.rows[s.rows.length - 1];
        document.getElementById("season").textContent = latest[p.id].season + " season averages";
        clearTimeout(pending); pending = setTimeout(render, 120);
      }
    }, function () { failed++; });
  }).then(function () {
    render();
    if (failed && window.console) console.info("ESPN stats missing for " + failed + " players"); // not shown on the page
  });
})();
