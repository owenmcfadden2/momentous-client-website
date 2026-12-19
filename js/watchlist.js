/*
 * Watchlist: players we're interested in or talking to (data/watchlist.js). Not clients.
 * Everything else (school, position, season averages, last game, next game) loads from ESPN
 * with the player's ESPN id, the same feed the client pages use.
 */
(function () {
  var T = window.TP, E = window.ESPN, esc = T.esc;
  var LIST = ((window.WATCHLIST && window.WATCHLIST.players) || []).slice();
  var TT = window.ESPN_TEAMS || {}, CONF = window.CONFERENCES || { list: {} };
  var STATUS = ["Interested", "Talking", "Signed"];
  var info = {}; // id -> { bio, season, last, next }
  var state = { q: "", status: "" };
  var main = document.getElementById("list");
  T.footer();

  document.getElementById("search").addEventListener("input", function (e) { state.q = e.target.value.trim().toLowerCase(); render(); });
  main.addEventListener("click", function (e) {
    var c = e.target.closest("[data-status]"); if (!c) return;
    state.status = state.status === c.getAttribute("data-status") ? "" : c.getAttribute("data-status"); render();
  });

  function confOf(teamId) {
    var t = TT[teamId]; if (!t) return null;
    var c = String(t.conf || "").toLowerCase(), best = null, len = 0;
    Object.keys(CONF.list || {}).forEach(function (k) { (CONF.list[k].match || []).forEach(function (m) { if (c.indexOf(m) !== -1 && m.length > len) { best = CONF.list[k]; len = m.length; } }); });
    return best;
  }
  function fmtDay(iso) { var d = new Date(iso); return isNaN(d) ? "" : d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }); }
  function fmtTime(iso) { var d = new Date(iso); return isNaN(d) ? "" : d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZoneName: "short" }); }
  function n(v) { return v == null || v === "" ? "—" : v; }
  // "W 75-70" from the player's side (ESPN game logs give the winner's score first)
  function result(g) {
    if (g.result !== "W" && g.result !== "L") return "";
    var m = String(g.score || "").match(/(\d+)-(\d+)/), a = m ? Math.max(+m[1], +m[2]) : "", b = m ? Math.min(+m[1], +m[2]) : "";
    return '<span class="final ' + (g.result === "W" ? "won" : "lost") + '"><b>' + g.result + "</b>" + (m ? " " + (g.result === "W" ? a + "-" + b : b + "-" + a) : "") + "</span>";
  }

  function lastCell(x) {
    var g = x && x.last;
    if (x && x.last === null) return '<span class="wl-game"><small class="muted">No games yet</small></span>';
    if (!g) return '<span class="wl-game"><small class="muted">Loading…</small></span>';
    var s = g.stats || {}, dnp = !s.MIN && !s.PTS;
    var line = dnp ? "Did not play" : [["PTS", "PTS"], ["REB", "REB"], ["AST", "AST"]].map(function (k) { return "<b>" + esc(n(E.pick(s, [k[0]]))) + "</b> " + k[1]; }).join(" · ") +
      ' <span class="muted">' + esc(n(E.pick(s, ["MIN"]))) + " MIN · " + esc(n(E.pick(s, ["FG"]))) + " FG</span>";
    return '<span class="wl-game"><small>' + esc(fmtDay(g.date)) + " · " + esc(g.atVs === "@" ? "at" : "vs") + " " + esc(g.opp) + " " + result(g) + "</small><span class=\"wl-line\">" + line + "</span></span>";
  }
  function nextCell(x) {
    var g = x && x.next;
    if (x && x.next === null) return '<span class="wl-game"><small class="muted">No game scheduled</small></span>';
    if (!g) return '<span class="wl-game"><small class="muted">Loading…</small></span>';
    var live = g.state === "in";
    return '<span class="wl-game"><small>' + (live ? '<span class="live-badge"><i></i>Live</span> ' + esc(g.detail || "") : esc(fmtDay(g.date)) + " · " + esc(fmtTime(g.date))) + (g.tv ? " · " + esc(g.tv) : "") + "</small>" +
      '<span class="wl-line">' + (g.oppLogo ? '<img class="ol" src="' + esc(g.oppLogo) + '" alt="" loading="lazy" onerror="this.remove()">' : "") + esc(g.neutral ? "vs" : g.home ? "vs" : "at") + " " + esc(g.opp) + "</span></span>";
  }

  function row(p) {
    var x = info[p.id] || {}, b = x.bio || {}, s = x.season ? x.season.stats : null;
    var face = b.headshot || (p.espnId ? "https://a.espncdn.com/i/headshots/mens-college-basketball/players/full/" + p.espnId + ".png" : "");
    var meta = [b.position, b.height, b.experience].filter(Boolean).map(function (v) { return '<span class="mi">' + esc(v) + "</span>"; }).join('<i class="dot"></i>');
    var tt = TT[b.teamId] || {}, logo = tt.logo || b.teamLogo || "", c = confOf(b.teamId);
    var espn = p.espnId ? "https://www.espn.com/mens-college-basketball/player/_/id/" + encodeURIComponent(p.espnId) : "";
    var st = STATUS.indexOf(p.status) !== -1 ? p.status : "";
    return '<div class="row wl-row" id="' + esc(p.id) + '">' + T.portrait(face, p.name) +
      '<span class="name">' + (espn ? '<a href="' + esc(espn) + '" target="_blank" rel="noopener" title="Open on ESPN">' + esc(b.name || p.name) + "</a>" : esc(p.name)) +
        (st ? ' <em class="wl-status ' + st.toLowerCase() + '">' + esc(st) + "</em>" : "") +
        "<small>" + (meta || "&nbsp;") + "</small>" + (p.note ? '<small class="wl-note">' + esc(p.note) + "</small>" : "") + "</span>" +
      '<span class="team">' + (logo ? '<img class="tl" src="' + esc(logo) + '" alt="" loading="lazy">' : '<span class="tl"></span>') +
        '<span class="tn"><b>' + esc(b.team || (x.bio ? "" : "Loading…")) + "</b>" + (c ? "<small>" + (c.logo ? '<img class="cl" src="' + esc(c.logo) + '" alt="" width="16" height="16">' : "") + esc(c.label) + "</small>" : "") + "</span></span>" +
      '<span class="wl-cell" data-l="Last game">' + lastCell(x) + "</span>" +
      '<span class="wl-cell" data-l="Next game">' + nextCell(x) + "</span>" +
      [["PTS", ["PTS"]], ["REB", ["REB"]], ["AST", ["AST"]], ["MIN", ["MIN"]]].map(function (k) {
        return '<span class="stat' + (k[0] === "PTS" ? " pts" : "") + '" data-l="' + k[0] + '">' + esc(s ? E.pick(s, k[1]) : "—") + "</span>";
      }).join("") + "</div>";
  }

  function render() {
    var list = LIST.filter(function (p) {
      var b = (info[p.id] || {}).bio || {};
      if (state.status && p.status !== state.status) return false;
      if (state.q && (p.name + " " + (b.team || "") + " " + (p.status || "") + " " + (p.note || "")).toLowerCase().indexOf(state.q) === -1) return false;
      return true;
    }).sort(function (a, b) { return STATUS.indexOf(b.status) - STATUS.indexOf(a.status) || a.name.localeCompare(b.name); });
    var used = STATUS.filter(function (s) { return LIST.some(function (p) { return p.status === s; }); });
    var chips = used.length > 1 ? '<div class="sort-chips wl-chips" role="group" aria-label="Status"><small>Status</small>' + used.map(function (s) {
      var k = LIST.filter(function (p) { return p.status === s; }).length;
      return '<button type="button" class="chip' + (state.status === s ? " on" : "") + '" data-status="' + esc(s) + '">' + esc(s) + " " + k + "</button>";
    }).join("") + "</div>" : "";
    var head = '<div class="row head"><span></span><span>PLAYER</span><span>SCHOOL</span><span>LAST GAME</span><span>NEXT GAME</span><span class="stat">PTS</span><span class="stat">REB</span><span class="stat">AST</span><span class="stat">MIN</span></div>';
    main.innerHTML = !LIST.length ? '<div class="empty-state"><b>No one on the Watchlist yet</b><span>Add players to data/watchlist.js with their ESPN id.</span></div>'
      : chips + (list.length ? '<div class="rows wl stack">' + head + list.map(row).join("") + "</div>" : '<p class="empty">No players match.</p>');
    if (location.hash && !render.jumped) { var el = document.getElementById(decodeURIComponent(location.hash.slice(1))); if (el) { render.jumped = true; el.classList.add("wl-hi"); el.scrollIntoView({ block: "center" }); } }
  }
  var pending = null;
  function soon() { clearTimeout(pending); pending = setTimeout(render, 120); }
  render();

  var now = new Date(), cy = now.getMonth() >= 6 ? now.getFullYear() + 1 : now.getFullYear(), season = (cy - 1) + "-" + String(cy).slice(2);
  E.pool(LIST.filter(function (p) { return p.espnId; }), 4, function (p) {
    var x = info[p.id] = info[p.id] || {};
    var bioP = E.bio(p.espnId).then(function (b) {
      x.bio = b; soon();
      if (!b.teamId) { x.next = null; return; }
      return E.schedule(b.teamId).then(function (ev) {
        var cut = Date.now() - 4 * 3600e3;
        x.next = ev.filter(function (g) { return !g.completed && g.state !== "post" && Date.parse(g.date) > cut; })
          .sort(function (a, c) { return Date.parse(a.date) - Date.parse(c.date); })[0] || null;
        soon();
      }, function () { x.next = null; soon(); });
    }, function () { x.bio = {}; x.next = null; soon(); });
    var statP = E.stats(p.espnId).then(function (s) {
      var lr = s && s.rows.length ? s.rows[s.rows.length - 1] : null;
      if (lr && (!lr.season || lr.season === season)) x.season = lr;
      soon();
    }, function () {});
    var logP = E.gamelog(p.espnId).then(function (g) { x.last = g && g.games.length ? g.games[0] : null; soon(); }, function () { x.last = null; soon(); });
    return Promise.all([bioP, statP, logP]);
  }).then(render);
})();
