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

  function row(p) {
    var s = latest[p.id];
    var cells = COLS.map(function (c, i) {
      return '<span class="stat' + (i ? "" : " pts") + '">' + T.esc(s ? E.pick(s.stats, c[1]) : "—") + "</span>";
    }).join("");
    return '<a class="row" href="player.html?id=' + encodeURIComponent(p.id) + '">' + T.portrait(p.photo, p.name) +
      '<span class="name">' + T.esc(p.name) + (p.status ? "<small>" + T.esc(p.status) + "</small>" : "") + "</span>" +
      '<span class="school">' + T.esc(p.school || "") + (p.year ? '<small style="display:block;font-weight:400;color:var(--muted);font-size:.8rem">Year ' + T.esc(p.year) + "</small>" : "") + "</span>" +
      cells + "</a>";
  }

  function render() {
    var list = all.filter(function (p) {
      return !state.q || (p.name + " " + (p.school || "") + " " + (p.status || "")).toLowerCase().indexOf(state.q) !== -1;
    });
    var head = '<div class="row head"><span></span><span>PLAYER</span><span class="school">SCHOOL</span>' +
      COLS.map(function (c) { return '<span class="stat">' + c[0] + "</span>"; }).join("") + "</div>";
    document.getElementById("list").innerHTML = list.length
      ? '<div class="rows">' + head + list.map(row).join("") + "</div>"
      : '<p class="empty">No matching players.</p>';
  }

  render(); T.footer();

  var notice = document.getElementById("notice");
  var failed = 0, pending = null;
  E.pool(all.filter(function (p) { return p.espnId; }), 6, function (p) {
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
