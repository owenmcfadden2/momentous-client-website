(function () {
  var T = window.TP, E = window.ESPN;
  var all = ((window.PORTAL && window.PORTAL.players) || []).filter(function (p) { return !p.hidden; });
  var withId = all.filter(function (p) { return p.espnId; });
  var KEYS = E.TRACKED.map(function (k) { return k[0]; });
  var state = { view: "totals", sort: "PTS", q: "" };
  var totals = {}, seasonNow = {}, paces = {}, games = {}, highs = {}, highsStarted = false, failed = 0, loadedTotals = 0;
  var fmt = function (v) { return v == null || isNaN(v) ? "—" : Number(v).toLocaleString("en-US"); };
  var fmtDate = function (d) { var x = new Date(d); return isNaN(x) ? "" : x.toLocaleDateString("en-US", { timeZone: "America/New_York", month: "short", day: "numeric", year: "numeric" }); };

  T.footer();
  document.getElementById("count").textContent = all.length + " clients";

  var viewEl = document.getElementById("view");
  viewEl.addEventListener("click", function (e) {
    var b = e.target.closest("button[data-view]"); if (!b) return;
    state.view = b.getAttribute("data-view");
    [].forEach.call(viewEl.querySelectorAll("button"), function (x) { x.setAttribute("aria-pressed", x === b); });
    if (state.view === "highs") loadHighs();
    render();
  });
  document.getElementById("search").addEventListener("input", function (e) { state.q = e.target.value.trim().toLowerCase(); render(); });
  document.getElementById("table").addEventListener("click", function (e) {
    var h = e.target.closest("[data-sort]"); if (!h) return;
    state.sort = h.getAttribute("data-sort"); render();
  });

  function value(p, k) {
    if (state.view === "totals") return totals[p.id] ? totals[p.id][k] : NaN;
    var h = highs[p.id]; if (!h) return NaN;
    var x = h.highs.filter(function (z) { return z.label === k; })[0];
    return x && x.best ? x.best.value : NaN;
  }
  function title(p, k) {
    if (state.view !== "highs" || !highs[p.id]) return "";
    var x = highs[p.id].highs.filter(function (z) { return z.label === k; })[0];
    return x && x.best ? (x.best.atVs ? x.best.atVs + " " : "") + x.best.opp + ", " + fmtDate(x.best.date) : "";
  }

  function renderWatch() {
    var reached = [], near = [];
    Object.keys(totals).forEach(function (id) {
      var p = all.filter(function (x) { return x.id === id; })[0]; if (!p) return;
      window.MS.analyze(totals[id], seasonNow[id]).forEach(function (m) {
        m.thisSeason.forEach(function (t) { reached.push({ p: p, stat: m.stat, t: t }); });
        if (m.next && m.remaining <= m.next * (window.MILESTONE_WINDOW || 0.15)) near.push({ p: p, m: m });
      });
    });
    reached.sort(function (a, b) { return b.t - a.t; });
    near.sort(function (a, b) { return a.m.remaining / a.m.next - b.m.remaining / b.m.next; });
    var line = function (p, main, sub) {
      return '<a class="row" href="career.html?id=' + encodeURIComponent(p.id) + '">' + T.portrait(p.photo, p.name) +
        '<span class="name">' + T.esc(p.name) + "<small>" + T.esc(p.school || "") + "</small></span><span>" + main + "</span><span class=\"muted\">" + sub + "</span></a>";
    };
    var loading = loadedTotals < withId.length;
    document.getElementById("reached").innerHTML = reached.length
      ? '<div class="rows watch">' + reached.slice(0, 12).map(function (r) { return line(r.p, "<strong>" + fmt(r.t) + " " + T.esc(r.stat) + "</strong>", "Career " + T.esc(r.stat) + ": " + fmt(totals[r.p.id][r.stat])); }).join("") + "</div>"
      : '<p class="empty">' + (loading ? "Loading…" : "No milestones reached yet this season.") + "</p>";
    document.getElementById("near").innerHTML = near.length
      ? '<div class="rows watch">' + near.slice(0, 12).map(function (n) { var pj = games[n.p.id] ? window.MS.project(n.m, paces[n.p.id], games[n.p.id]) : null;
        return line(n.p, "<strong>" + fmt(n.m.remaining) + "</strong> to " + fmt(n.m.next) + " " + T.esc(n.m.stat) + (pj ? '<small class="proj">Projected: ' + T.esc(window.MS.gameLabel(pj)) + "</small>" : ""), "Career: " + fmt(n.m.total)); }).join("") + "</div>"
      : '<p class="empty">' + (loading ? "Loading…" : "Nobody is close to a milestone right now.") + "</p>";
  }

  function render() {
    var list = all.filter(function (p) { return !state.q || (p.name + " " + (p.school || "")).toLowerCase().indexOf(state.q) !== -1; });
    list.sort(function (a, b) {
      var va = value(a, state.sort), vb = value(b, state.sort);
      va = isNaN(va) ? -1 : va; vb = isNaN(vb) ? -1 : vb;
      return vb - va || a.name.localeCompare(b.name);
    });
    var head = '<div class="row head"><span></span><span>PLAYER</span><span class="school">SCHOOL</span>' + KEYS.map(function (k) {
      return '<button type="button" class="stat sort-btn' + (k === state.sort ? " on" : "") + '" data-sort="' + k + '">' + k + (k === state.sort ? " ↓" : "") + "</button>";
    }).join("") + "</div>";
    document.getElementById("table").innerHTML = '<div class="rows mt">' + head + list.map(function (p) {
      return '<a class="row" href="career.html?id=' + encodeURIComponent(p.id) + '">' + T.portrait(p.photo, p.name) +
        '<span class="name">' + T.esc(p.name) + "</span>" + '<span class="school">' + T.esc(p.school || "") + "</span>" +
        KEYS.map(function (k) { var t = title(p, k); return '<span class="stat' + (k === state.sort ? " pts" : "") + '"' + (t ? ' title="' + T.esc(t) + '"' : "") + ">" + fmt(value(p, k)) + "</span>"; }).join("") + "</a>";
    }).join("") + "</div>";
    document.getElementById("viewNote").textContent = state.view === "totals"
      ? "Career totals across every season on ESPN. FG, 3PM and FT are makes."
      : "Best single game in each stat, from every game log on ESPN. Hover a number for the game.";
    renderWatch();
  }

  var timer = null;
  function soon() { clearTimeout(timer); timer = setTimeout(render, 150); }

  function loadHighs() {
    if (highsStarted) return; highsStarted = true;
    E.pool(withId, 4, function (p) { return E.highs(p.espnId).then(function (h) { highs[p.id] = h; soon(); }); }).then(render);
  }

  render();
  E.pool(withId, 6, function (p) {
    return E.totals(p.espnId).then(function (t) {
      loadedTotals++;
      var c = E.careerTotals(t); if (c) totals[p.id] = c;
      if (t && t.rows.length) seasonNow[p.id] = E.tracked(t.rows[t.rows.length - 1].stats);
      var pc = window.MS.pace(t);
      if (pc) { paces[p.id] = pc; window.MS.upcoming(pc.teamId).then(function (g) { games[p.id] = g; soon(); }); }
      soon();
    }, function () { loadedTotals++; failed++; });
  }).then(function () {
    render();
    if (failed) document.getElementById("notice").textContent = failed === withId.length ? "ESPN stats are unavailable right now." : "Career stats for " + failed + " clients could not be loaded from ESPN.";
  });
})();
