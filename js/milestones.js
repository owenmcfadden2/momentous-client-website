(function () {
  var T = window.TP, E = window.ESPN;
  var all = ((window.PORTAL && window.PORTAL.players) || []).filter(function (p) { return !p.hidden && p.level !== "High School"; });
  var withId = all.filter(function (p) { return p.espnId; });
  var KEYS = E.TRACKED.map(function (k) { return k[0]; });
  var state = { view: "totals", sort: "PTS", q: "" };
  var totals = {}, seasonNow = {}, paces = {}, games = {}, highs = {}, highsStarted = false, failed = 0, loadedTotals = 0, failedNames = [], why = {};
  var fmt = function (v) { return v == null || isNaN(v) ? "—" : Number(v).toLocaleString("en-US"); };
  var fmtDate = function (d) { var x = new Date(d); return isNaN(x) ? "" : x.toLocaleDateString("en-US", { timeZone: "America/New_York", month: "short", day: "numeric", year: "numeric" }); };

  T.footer();

  // Collapsible sections remember whether they were open
  ["recentFold", "boardFold"].forEach(function (id) {
    var d = document.getElementById(id); if (!d) return;
    try { if (localStorage.getItem("fold:" + id) === "0") d.open = false; } catch (e) {}
    d.addEventListener("toggle", function () { try { localStorage.setItem("fold:" + id, d.open ? "1" : "0"); } catch (e) {} });
  });

  var viewEl = document.getElementById("view");
  viewEl.addEventListener("click", function (e) {
    var b = e.target.closest("button[data-view]"); if (!b) return;
    state.view = b.getAttribute("data-view");
    [].forEach.call(viewEl.querySelectorAll("button"), function (x) { x.setAttribute("aria-pressed", x === b); });
    if (state.view === "highs") loadHighs();
    render();
  });
  document.getElementById("near").addEventListener("click", function (e) {
    if (!e.target.closest("#projMore")) return;
    state.allProj = !state.allProj; renderWatch();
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
    var list = [];
    Object.keys(totals).forEach(function (id) {
      var p = all.filter(function (x) { return x.id === id; })[0]; if (!p || !games[id]) return;
      window.MS.analyze(totals[id], seasonNow[id]).forEach(function (m) {
        var pj = window.MS.project(m, paces[id], games[id]);
        if (pj && !pj.beyond) list.push({ p: p, m: m, pj: pj, t: new Date(pj.game.date).getTime() });
      });
    });
    list.sort(function (a, b) { return a.t - b.t || a.m.remaining / a.m.next - b.m.remaining / b.m.next; });
    var q = state.q;
    if (q) list = list.filter(function (x) { return (x.p.name + " " + (x.p.school || "")).toLowerCase().indexOf(q) !== -1; });
    var loading = loadedTotals < withId.length, total = list.length;
    if (!state.allProj) list = list.slice(0, 20);
    document.getElementById("near").innerHTML = list.length
      ? '<div class="rows watch proj-list stack"><div class="row head"><span></span><span>PLAYER</span><span>MILESTONE</span><span>PROJECTED GAME</span><span>CAREER</span></div>' +
        list.map(function (x) {
          var g = x.pj.game, d = new Date(g.date);
          var day = d.toLocaleDateString("en-US", { timeZone: "America/New_York", weekday: "short", month: "short", day: "numeric" });
          return '<a class="row" href="career.html?id=' + encodeURIComponent(x.p.id) + '">' + T.portrait(x.p.photo, x.p.name) +
            '<span class="name">' + T.esc(x.p.name) + "<small>" + T.esc(x.p.school || "") + "</small></span>" +
            "<span><strong>" + fmt(x.m.next) + " " + T.esc(x.m.stat) + '</strong><small class="proj">' + fmt(x.m.remaining) + " to go</small></span>" +
            "<span>" + T.esc(day) + '<small class="proj">' + (g.home || g.neutral ? "vs " : "at ") + T.esc(g.opp) + " · " + (x.pj.n === 1 ? "next game" : x.pj.n + " games out") + "</small></span>" +
            '<span class="muted">' + fmt(x.m.total) + "</span></a>";
        }).join("") + "</div>" +
        (total > 20 ? '<div class="controls" style="margin-top:12px"><button type="button" class="btn" id="projMore">' + (state.allProj ? "Show fewer" : "Show all " + total) + "</button></div>" : "")
      : '<p class="empty">' + (loading ? "Loading…" : "No milestones projected for the rest of this season.") + "</p>";
  }

  // Milestones crossed this season: walk the game log forward from the
  // career total before this season, and note the game each one fell in.
  var logs = {};
  function renderRecent() {
    var list = [];
    Object.keys(logs).forEach(function (id) {
      var p = all.filter(function (x) { return x.id === id; })[0], c = totals[id], s = seasonNow[id];
      if (!p || !c || !s) return;
      var games = logs[id].slice().sort(function (a, b) { return String(a.date).localeCompare(String(b.date)); });
      Object.keys(window.MILESTONES || {}).forEach(function (k) {
        if (isNaN(c[k]) || isNaN(s[k])) return;
        var run = c[k] - s[k];
        games.forEach(function (g) {
          var v = E.tracked(g.stats)[k]; if (isNaN(v)) return;
          var before = run; run += v;
          window.MILESTONES[k].forEach(function (t) { if (before < t && run >= t) list.push({ p: p, stat: k, t: t, g: g, ts: new Date(g.date).getTime() }); });
        });
      });
    });
    list.sort(function (a, b) { return b.ts - a.ts || b.t - a.t; });
    var q = state.q;
    if (q) list = list.filter(function (x) { return (x.p.name + " " + (x.p.school || "")).toLowerCase().indexOf(q) !== -1; });
    var total = list.length, loading = loadedTotals < withId.length || logsPending > 0;
    if (!state.allRecent) list = list.slice(0, 10);
    document.getElementById("recent").innerHTML = list.length
      ? '<div class="rows watch recent-list stack"><div class="row head"><span></span><span>PLAYER</span><span>MILESTONE</span><span>GAME</span><span>LINE</span></div>' +
        list.map(function (x) {
          var g = x.g, st = E.tracked(g.stats), tm = teamByName(g.opp);
          var oppName = tm ? tm.short : g.opp, oppLogo = tm ? tm.logo : g.oppLogo, where = g.atVs === "@" ? "at" : (g.atVs || "vs");
          var day = new Date(g.date).toLocaleDateString("en-US", { timeZone: "America/New_York", month: "short", day: "numeric" });
          return '<a class="row" href="career.html?id=' + encodeURIComponent(x.p.id) + '">' + T.portrait(x.p.photo, x.p.name) +
            '<span class="name">' + T.esc(x.p.name) + "<small>" + T.esc(x.p.school || "") + "</small></span>" +
            '<span><span class="ms-badge">' + fmt(x.t) + " " + T.esc(x.stat) + "</span></span>" +
            '<span><span class="opp-l">' + (oppLogo ? '<img src="' + T.esc(oppLogo) + '" alt="" loading="lazy">' : "") + "<span>" + T.esc(where + " " + oppName) + "</span>" + "</span><small>" + T.esc(day) + (g.result ? " · " + T.esc(g.result) + " " + T.esc(g.score || "") : "") + "</small></span>" +
            '<span class="muted">' + fmt(st[x.stat]) + " " + T.esc(x.stat) + "</span></a>";
        }).join("") + "</div>" +
        (total > 10 ? '<div class="controls" style="margin-top:12px"><button type="button" class="btn" id="recentMore">' + (state.allRecent ? "Show fewer" : "Show all " + total) + "</button></div>" : "")
      : '<p class="empty">' + (loading ? "Loading…" : "No career milestones passed yet this season.") + "</p>";
  }
  var logsPending = 0, teamNames = null;
  function teamByName(n) {
    var TT = window.ESPN_TEAMS; if (!TT || !n) return null;
    if (!teamNames) { teamNames = {}; Object.keys(TT).forEach(function (id) { TT[id].names.forEach(function (x) { teamNames[x.toLowerCase()] = TT[id]; }); }); }
    return teamNames[String(n).toLowerCase()] || null;
  }
  document.getElementById("recent").addEventListener("click", function (e) {
    if (!e.target.closest("#recentMore")) return;
    state.allRecent = !state.allRecent; renderRecent();
  });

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
    document.getElementById("table").innerHTML = '<div class="rows mt stack">' + head + list.map(function (p) {
      return '<a class="row" href="career.html?id=' + encodeURIComponent(p.id) + '">' + T.portrait(p.photo, p.name) +
        '<span class="name">' + T.esc(p.name) + "</span>" + '<span class="school">' + T.esc(p.school || "") + "</span>" +
        KEYS.map(function (k) { var t = title(p, k); return '<span class="stat' + (k === state.sort ? " pts" : "") + '"' + (t ? ' title="' + T.esc(t) + '"' : "") + ">" + fmt(value(p, k)) + "</span>"; }).join("") + "</a>";
    }).join("") + "</div>";
    document.getElementById("viewNote").textContent = state.view === "totals"
      ? "Career totals across every season on ESPN. FG, 3PM and FT are makes."
      : "Best single game in each stat, from every game log on ESPN. Hover a number for the game.";
    renderWatch(); renderRecent();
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
      soon();
      // Pace comes from ESPN's per-game averages (same response, already cached).
      return E.stats(p.espnId).then(function (avg) {
        var pc = window.MS.pace(avg, t);
        if (!pc) { why[p.name] = "no games logged this season"; return; }
        paces[p.id] = pc;
        logsPending++;
        E.gamelog(p.espnId).then(function (gl) { logs[p.id] = (gl && gl.games) || []; }, function () {}).then(function () { logsPending--; soon(); });
        return (pc.teamId ? Promise.resolve(pc.teamId) : E.teamIdFor(p.school)).then(window.MS.upcoming).then(function (g) {
          games[p.id] = g; if (!g.length) why[p.name] = "no remaining games on the ESPN schedule"; soon();
        });
      }).catch(function (e) { why[p.name] = "projection error: " + (e && e.message); });
    }, function () { loadedTotals++; failed++; failedNames.push(p.name); });
  }).then(function () {
    render();
    // Failures stay off the page; they're listed in the console for debugging.
    if (failed && window.console) console.info("ESPN did not return career stats for:", failedNames.join(", "));
    if (window.console && Object.keys(why).length) console.info("Milestone projections skipped:", why);
  });
})();
