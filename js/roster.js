(function () {
  var D = window.PORTAL, T = window.TP;
  var players = D.players || [];
  var state = { pos: "All", q: "" };

  document.getElementById("season").textContent = D.season || "";
  document.getElementById("count").textContent = players.length;
  document.getElementById("count-portal").textContent =
    players.filter(function (p) { return (p.status || "").toLowerCase() === "in portal"; }).length;
  var schools = {};
  players.forEach(function (p) { if (p.from && p.from.conference) schools[p.from.conference] = 1; });
  document.getElementById("count-conf").textContent = Object.keys(schools).length;

  var positions = ["All"].concat(players.map(function (p) { return p.position; })
    .filter(function (v, i, a) { return v && a.indexOf(v) === i; }));
  var filters = document.getElementById("filters");

  function renderFilters() {
    filters.innerHTML = positions.map(function (p) {
      return '<button type="button" class="pill' + (p === state.pos ? " pill--primary" : "") +
        '" data-pos="' + T.esc(p) + '" aria-pressed="' + (p === state.pos) + '">' + T.esc(p) + "</button>";
    }).join("");
  }
  filters.addEventListener("click", function (e) {
    var b = e.target.closest("button[data-pos]");
    if (!b) return;
    state.pos = b.getAttribute("data-pos");
    renderFilters(); renderList();
  });
  document.getElementById("search").addEventListener("input", function (e) {
    state.q = e.target.value.trim().toLowerCase(); renderList();
  });

  function row(p) {
    var from = p.from || {};
    var arch = (p.archetypes || []).map(function (a, i) {
      return '<span class="pill' + (i === 0 ? " pill--primary" : "") + '">' + T.esc(a) + "</span>";
    }).join("");
    var stats = (p.keyStats || []).slice(0, 3).map(function (s) {
      return '<div class="mini-stat"><span class="num">' + T.esc(s.value) + '</span><span class="label">' + T.esc(s.label) + "</span></div>";
    }).join("");
    var meta = [p.position, p.height, p.class].filter(Boolean).map(T.esc).join(" · ");
    return '<li class="player-row"><a href="player.html?id=' + encodeURIComponent(p.id) + '">' +
      T.headshot(p.photo, p.name, "md") +
      "<div>" +
        '<h2 class="player-row__name">' + T.esc(p.name) + "</h2>" +
        '<div class="player-row__meta">' + meta + '<br><strong>' + T.esc(from.school || "") + "</strong>" +
          (from.conference ? " · " + T.esc(from.conference) : "") +
          (p.status ? " · " + T.esc(p.status) : "") + "</div>" +
        '<div class="pills">' + arch + "</div>" +
        (p.blurb ? '<p class="player-row__blurb">' + T.rich(p.blurb) + "</p>" : "") +
      "</div>" +
      '<div class="mini-stats">' + stats + "</div>" +
      '<span class="arrow" aria-hidden="true">&rarr;</span>' +
    "</a></li>";
  }

  function renderList() {
    var list = players.filter(function (p) {
      if (state.pos !== "All" && p.position !== state.pos) return false;
      if (!state.q) return true;
      var hay = [p.name, p.position, p.from && p.from.school, p.from && p.from.conference]
        .concat(p.archetypes || []).join(" ").toLowerCase();
      return hay.indexOf(state.q) !== -1;
    });
    document.getElementById("roster").innerHTML = list.length
      ? list.map(row).join("")
      : '<li class="empty">No players match that search.</li>';
  }

  renderFilters(); renderList();
  document.getElementById("footer").outerHTML = T.footer(D);
})();
