(function () {
  var T = window.TP, E = window.ESPN;
  // Sorted by school A to Z, then by name
  var all = T.players().slice().sort(function (a, b) {
    return (a.school || "~").localeCompare(b.school || "~") || a.name.localeCompare(b.name);
  });
  var state = { q: "", pos: "", conf: "", year: "", sort: "school", dir: 1 };
  var latest = {}; // player id -> latest season stats
  var COLS = [["PTS", ["PTS"]], ["REB", ["REB"]], ["AST", ["AST"]], ["STL", ["STL"]], ["BLK", ["BLK"]], ["FG%", ["FG%"]], ["3P%", ["3P%"]]];

  document.getElementById("search").addEventListener("input", function (e) { state.q = e.target.value.trim().toLowerCase(); render(); });
  ["fPos", "fConf", "fYear"].forEach(function (id) {
    document.getElementById(id).addEventListener("change", function (e) { state[{ fPos: "pos", fConf: "conf", fYear: "year" }[id]] = e.target.value; render(); });
  });
  document.getElementById("fReset").addEventListener("click", function () {
    state.q = state.pos = state.conf = state.year = ""; state.sort = "school"; state.dir = 1;
    ["search", "fPos", "fConf", "fYear"].forEach(function (id) { document.getElementById(id).value = ""; });
    render();
  });
  document.getElementById("list").addEventListener("click", function (e) {
    var h = e.target.closest("[data-sort]"); if (h) setSort(h.getAttribute("data-sort"));
  });
  // Text columns sort A to Z first, stats high to low first; clicking the same column flips it
  function setSort(key, fromMenu) {
    var text = key === "name" || key === "school" || key === "conf";
    if (!fromMenu && state.sort === key) state.dir = -state.dir; else state.dir = text ? 1 : -1;
    state.sort = key; render();
  }
  function posOf(p) { return p.position || (bios[p.id] || {}).position || ""; }
  function confOf(p) { if (p.level === "High School") return "High School"; var c = CONF.list[(CONF.schools || {})[p.school]]; return c ? c.label : ""; }
  function statOf(p, key) {
    var s = latest[p.id]; if (!s) return NaN;
    var col = COLS.filter(function (c) { return c[0] === key; })[0];
    return parseFloat(E.pick(s.stats, col[1]));
  }
  function fillMenus() {
    var confs = {}; all.forEach(function (p) { var c = confOf(p); if (c) confs[c] = 1; });
    var el = document.getElementById("fConf"), cur = el.value;
    el.innerHTML = '<option value="">All conferences</option>' + Object.keys(confs).sort().map(function (c) { return "<option>" + T.esc(c) + "</option>"; }).join("");
    el.value = cur;
  }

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

  var sheetAvg = T.sheetAvg;
  if (window.SHEET) window.SHEET.ready.then(function () {
    all.forEach(function (p) { if (p.statsSheet) { var a = sheetAvg(p); if (a) latest[p.id] = a; } });
    render();
  });

  function row(p) {
    var s = latest[p.id], b = bios[p.id] || {};
    var pos = p.position || b.position || "", ht = p.height || b.height || "";
    var hs = p.level === "High School";
    // Each item stays on one line (heights like 6' 3" used to split)
    var meta = [pos, ht, p.year ? "Year " + p.year : ""].filter(Boolean)
      .map(function (x) { return '<span class="mi">' + T.esc(x) + "</span>"; }).join('<i class="dot"></i>');
    var cl = hs && p.committed ? teamLogo(p.committed) : "";
    var tl = p.teamLogo || teamLogo(p.school), c = CONF.list[(CONF.schools || {})[p.school]] || null;
    var cells = COLS.map(function (c, i) {
      return '<span class="stat' + (i ? "" : " pts") + '">' + T.esc(s ? E.pick(s.stats, c[1]) : "—") + "</span>";
    }).join("");
    return '<a class="row" href="player.html?id=' + encodeURIComponent(p.id) + '">' + T.portrait(p.photo, p.name) +
      '<span class="name">' + T.esc(p.name) + (p.status ? ' <em class="status">' + T.esc(p.status) + "</em>" : "") +
        "<small>" + (meta || "&nbsp;") + "</small></span>" +
      '<span class="team">' + (tl ? '<img class="tl" src="' + T.esc(tl) + '" alt="" loading="lazy">' : '<span class="tl"></span>') +
        '<span class="tn"><b>' + T.esc(p.school || "") + "</b></span></span>" +
      '<span class="conf">' + (hs ? (p.committed ? (cl ? '<img class="cl" src="' + T.esc(cl) + '" alt="">' : "") + '<span class="cm"><small>Committed</small>' + T.esc(p.committed) + "</span>" : '<span class="conf-tag hs">High School</span>') : c ? (c.logo ? '<img class="cl" src="' + T.esc(c.logo) + '" alt="">' : "") + "<span>" + T.esc(c.label) + "</span>" : "") + "</span>" +
      cells + "</a>";
  }

  function render() {
    var list = all.filter(function (p) {
      if (state.q && (p.name + " " + (p.school || "") + " " + (p.status || "") + " " + confOf(p)).toLowerCase().indexOf(state.q) === -1) return false;
      if (state.pos && posOf(p).toLowerCase().indexOf(state.pos) === -1) return false;
      if (state.conf && confOf(p) !== state.conf) return false;
      if (state.year && String(p.year) !== state.year) return false;
      return true;
    });
    var k = state.sort, d = state.dir;
    list.sort(function (a, b) {
      var r;
      if (k === "name") r = a.name.localeCompare(b.name);
      else if (k === "school") r = (a.school || "~").localeCompare(b.school || "~");
      else if (k === "conf") r = (confOf(a) || "~").localeCompare(confOf(b) || "~");
      else {
        var va = statOf(a, k), vb = statOf(b, k);
        if (isNaN(va) && isNaN(vb)) r = 0; else if (isNaN(va)) return 1; else if (isNaN(vb)) return -1; else r = va - vb;
      }
      return r * d || a.name.localeCompare(b.name);
    });
    var arrow = function (key) { return state.sort === key ? (state.dir > 0 ? " ↑" : " ↓") : ""; };
    var hb = function (key, label, cls) { return '<button type="button" class="sort-btn' + (cls ? " " + cls : "") + (state.sort === key ? " on" : "") + '" data-sort="' + key + '">' + label + arrow(key) + "</button>"; };
    var head = function (hs) {
      return '<div class="row head"><span></span>' + hb("name", "PLAYER") + hb("school", "SCHOOL") + hb("conf", hs ? "COMMITTED" : "CONFERENCE") +
        COLS.map(function (c) { return hb(c[0], c[0], "stat"); }).join("") + "</div>";
    };
    var isHs = function (p) { return p.level === "High School"; };
    var college = list.filter(function (p) { return !isHs(p); }), hsList = list.filter(isHs);
    // Phones hide the header row, so the sort options show as chips (tap again to flip)
    var chips = [["name", "Name"], ["school", "School"]].concat(COLS.map(function (c) { return [c[0], c[0]]; }));
    var html = '<div class="sort-chips" role="group" aria-label="Sort by"><small>Sort</small>' + chips.map(function (c) {
      return '<button type="button" class="chip' + (state.sort === c[0] ? " on" : "") + '" data-sort="' + c[0] + '">' + c[1] + (state.sort === c[0] ? (state.dir > 0 ? " ↑" : " ↓") : "") + "</button>";
    }).join("") + "</div>";
    if (college.length) html += '<div class="rows roster stack">' + head(false) + college.map(row).join("") + "</div>";
    if (hsList.length) html += '<h2 class="roster-sec">HS Players</h2><div class="rows roster stack">' + head(true) + hsList.map(row).join("") + "</div>";
    document.getElementById("list").innerHTML = college.length || hsList.length ? html : '<p class="empty">No players match these filters.</p>';
  }

  fillMenus();
  // Breadcrumb links open the list filtered to one conference (?conf=Big East)
  var qc = new URLSearchParams(location.search).get("conf");
  if (qc) { state.conf = qc; document.getElementById("fConf").value = qc; }
  render(); T.footer();

  var notice = document.getElementById("notice");
  var failed = 0, pending = null;
  E.pool(all.filter(function (p) { return p.espnId; }), 6, function (p) {
    E.bio(p.espnId).then(function (b) { bios[p.id] = b; clearTimeout(pending); pending = setTimeout(render, 120); }, function () {});
    return E.stats(p.espnId).then(function (s) {
      if (s && s.rows.length) {
        latest[p.id] = s.rows[s.rows.length - 1];
        clearTimeout(pending); pending = setTimeout(render, 120);
      }
    }, function () { failed++; });
  }).then(function () {
    render();
    if (failed && window.console) console.info("ESPN stats missing for " + failed + " players"); // not shown on the page
  });
})();
