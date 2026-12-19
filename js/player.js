(function () {
  var T = window.TP, E = window.ESPN, D = window.PORTAL;
  var params = new URLSearchParams(location.search), id = params.get("id");
  // view=log shows the Game Log + HC under the same banner as the profile
  var GLOG = window.GAMELOG, HSLOG = window.HSLOG;
  // Watchlist players (data/watchlist.js) open here too with ?watch=id: same profile, no Game Log + HC
  var WID = params.get("watch"), WL = (window.WATCHLIST && window.WATCHLIST.players) || [];
  function watchPlayer(w) {
    return { id: w.id, name: w.name, espnId: String(w.espnId || ""), school: "", watch: true, status: w.status || "", note: w.note || "",
      photo: w.espnId ? "https://a.espncdn.com/i/headshots/mens-college-basketball/players/full/" + w.espnId + ".png" : "" };
  }
  var p = WID ? WL.filter(function (w) { return w.id === WID; }).map(watchPlayer)[0] : T.players().filter(function (x) { return x.id === id; })[0];
  // High school clients get their sheet's game log here too
  var HASLOG = function (x) { return (GLOG && GLOG.has(x.id)) || (HSLOG && HSLOG.has(x)); };
  var LOGVIEW = params.get("view") === "log" && !!p && !p.watch && HASLOG(p), LOGNAME = p && HSLOG && HSLOG.has(p) ? "Game Log" : "Game Log + HC";
  var main = document.getElementById("main");
  T.footer();

  if (!p) {
    main.innerHTML = '<nav class="crumbs"><a href="' + (WID ? "watchlist.html" : "profiles.html") + '">' + (WID ? "Watchlist" : "Client Profiles") + '</a></nav><p class="empty">We couldn\'t find that player. Try the search box above.</p>';
    return;
  }
  if (p.watch) [].forEach.call(document.querySelectorAll("header.site nav a"), function (a) {
    if (/watchlist\.html/.test(a.getAttribute("href"))) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
  });
  if (LOGVIEW) [].forEach.call(document.querySelectorAll("header.site nav a"), function (a) {
    if ((HSLOG && HSLOG.has(p) ? /hsgames\.html/ : /gamelogs\.html/).test(a.getAttribute("href"))) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
  });
  document.title = p.name + (LOGVIEW ? " · " + LOGNAME : "") + " · Momentous Sports Partners";

  var bio = { position: p.position, height: p.height, weight: p.weight, hometown: p.hometown };
  var stats = null;
  var espnFailed = false;
  var sched = null, schedMsg = "Loading schedule…";
  var glog = null, glSeason = "", glMsg = "Loading game log…", latestLog = null;
  var fmtDate = function (d, opts) { var x = new Date(d); return isNaN(x) ? "" : x.toLocaleDateString("en-US", Object.assign({ timeZone: "America/New_York" }, opts || { weekday: "short", month: "short", day: "numeric" })); };
  var fmtTime = function (d) { var x = new Date(d); return isNaN(x) ? "" : x.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZoneName: "short" }); };
  var GL = [["MIN", ["MIN"]], ["PTS", ["PTS"]], ["REB", ["REB"]], ["AST", ["AST"]], ["STL", ["STL"]], ["BLK", ["BLK"]], ["FG", ["FG"]], ["3PT", ["3PT"]]];

  var TILES = [["PTS", ["PTS"]], ["REB", ["REB"]], ["AST", ["AST"]], ["FG%", ["FG%"]], ["3P%", ["3P%"]], ["MIN", ["MIN"]]];
  var HIST = [["GP", ["GP"]], ["MIN", ["MIN"]], ["PTS", ["PTS"]], ["REB", ["REB"]], ["AST", ["AST"]], ["STL", ["STL"]], ["FG%", ["FG%"]], ["3P%", ["3P%"]]];

  function section(title, body, extra) {
    return '<section class="section"><div class="bar"><h2>' + T.esc(title) + "</h2>" + (extra || "") + "</div>" + body + "</section>";
  }

  // Standout rule, the same one Client Game Logs and the Gameboard use, plus games Owen flagged on the workbook
  var STANDOUT = 18;
  var flagged = {};
  ((window.GAME_LOGS && window.GAME_LOGS.players) || []).forEach(function (l) {
    var nm = function (v) { return String(v || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z]/g, ""); };
    if (nm(l.name) === nm(p.name)) (l.rows || []).forEach(function (r) { if (r[15] === 1) flagged[r[0]] = 1; });
  });
  function pairOf(v) { var m = String(v == null ? "" : v).match(/^(\d+)\s*-\s*(\d+)$/); return m ? [+m[1], +m[2]] : [0, 0]; }
  function isStandout(st, day) {
    if (day && flagged[day]) return true;
    if (!st) return false;
    var n = function (k) { var v = parseFloat(st[k]); return isNaN(v) ? 0 : v; };
    if (!["PTS", "REB", "AST", "MIN"].some(function (k) { return st[k] != null && st[k] !== "" && st[k] !== "—"; })) return false;
    var fg = pairOf(st.FG), ft = pairOf(st.FT);
    return n("PTS") + 0.8 * n("REB") + n("AST") + 1.5 * n("STL") + 1.5 * n("BLK") - 0.3 * (fg[1] - fg[0]) - 0.15 * (ft[1] - ft[0]) - 0.4 * n("TO") >= STANDOUT;
  }
  // Gold trim for a top-tier night: the classic box-score efficiency formula at 17.5 or better
  function isElite(st, day) {
    if (!st || !isStandout(st, day)) return false;
    var n = function (k) { var v = parseFloat(st[k]); return isNaN(v) ? 0 : v; }, fg = pairOf(st.FG), ft = pairOf(st.FT);
    var reb = st.OREB != null && st.DREB != null && st.OREB !== "" ? 0.7 * n("OREB") + 0.3 * n("DREB") : 0.42 * n("REB");
    return n("PTS") + 0.4 * fg[0] - 0.7 * fg[1] - 0.4 * (ft[1] - ft[0]) + reb + n("STL") + 0.7 * n("AST") + 0.7 * n("BLK") - 0.4 * n("PF") - n("TO") >= 17.5;
  }
  var soTag = '<span class="pill so">Standout</span>';
  var soKey = '<span class="dateline gl-key"><span><i class="key-strong"></i>Standout game</span></span>';
  var etDayOf = function (d) { var x = new Date(d); return isNaN(x) ? String(d || "").slice(0, 10) : x.toLocaleDateString("en-CA", { timeZone: "America/New_York" }); };

  // Last game and next game, from whichever source this player has
  function lastNext() {
    var last = null, next = null, today = etDayOf(new Date());
    if (p.level === "High School" && window.SHEET) {
      var hs = (window.SHEET.games[p.id] || []).slice().sort(function (a, b) { return a.date.localeCompare(b.date); });
      var done = hs.filter(function (g) { return g.played || g.dnp || g.result === "W" || g.result === "L"; });
      var g = done[done.length - 1];
      if (g) {
        var m = String(g.score || "").match(/(\d+)-(\d+)/), sc = "";
        if (m && (g.result === "W" || g.result === "L")) { var a = Math.max(+m[1], +m[2]), b = Math.min(+m[1], +m[2]); sc = g.result === "W" ? a + "-" + b : b + "-" + a; }
        last = { date: g.date, opp: g.opp, pre: g.site.charAt(0) === "a" ? "@ " : "vs ", result: g.result, score: sc, stats: g.played ? g.stats : null, dnp: g.dnp };
      }
      var n = hs.filter(function (x) { return x.date >= today && !x.played && !x.dnp && !x.result; })[0];
      if (n) next = { date: n.date, day: true, opp: n.opp, pre: n.site.charAt(0) === "a" ? "@ " : "vs " };
      return { last: last, next: next };
    }
    if (p.espnId) {
      var lg = latestLog && latestLog.games[0];
      if (lg && new Date(lg.date) < SEASON_START) {
        // No game this season yet: the last card is his team's last game, as a DNP
        lg = null;
        var tl = (sched || []).filter(function (g) { return g.completed || g.state === "post"; }), tg = tl[tl.length - 1];
        if (tg) last = { date: tg.date, opp: tg.opp, logo: tg.oppLogo, pre: tg.home || tg.neutral ? "vs " : "@ ", result: tg.result || "", score: tg.score || "", stats: null, dnp: true };
      }
      if (lg) last = { date: lg.date, opp: lg.opp, logo: lg.oppLogo, pre: lg.atVs === "@" ? "@ " : "vs ", result: lg.result, score: lg.score, stats: lg.stats };
    } else if (sched) {
      var pl = sched.filter(function (g) { return g.completed; }), lm = pl[pl.length - 1];
      var lines = window.SHEET && window.SHEET.lines[p.school];
      if (lm) {
        var sg = window.SHEET && (window.SHEET.games[p.id] || []).filter(function (x) { return x.date === lm.day; })[0];
        last = { date: lm.date, opp: lm.opp, logo: lm.oppLogo, pre: lm.home || lm.neutral ? "vs " : "@ ", result: lm.result, score: lm.score,
          stats: lines && lines[lm.day] || null, dnp: !!(sg && sg.dnp), day: lm.day };
      }
    }
    if (sched) {
      var nx = sched.filter(function (g) { return !g.completed && g.state !== "post"; })[0];
      if (nx) next = { date: nx.date, opp: nx.opp, logo: nx.oppLogo, pre: nx.home || nx.neutral ? "vs " : "@ ", tv: nx.tv, live: nx.state === "in" ? nx.detail : "" };
    }
    return { last: last, next: next };
  }
  function gameCard() {
    var ln = lastNext(), L = ln.last, N = ln.next;
    if (!L && !N) return "";
    var logo = function (g) { return g.logo ? '<img src="' + T.esc(g.logo) + '" width="28" height="28" alt="" onerror="this.remove()">' : ""; };
    var opp = function (g) { return '<div class="pg-opp">' + logo(g) + "<span>" + T.esc(g.pre + g.opp) + "</span></div>"; };
    var h = '<aside class="p-games">';
    if (L) {
      var so = isStandout(L.stats, L.day || etDayOf(L.date));
      h += '<div class="pg' + (so ? " so" : "") + '"><div class="pg-h"><small>Last game</small><span>' + T.esc(fmtDate(L.day ? L.day + "T12:00:00" : L.date)) + "</span></div>" + opp(L) +
        (L.result === "W" || L.result === "L" ? '<div class="pg-res"><b class="' + (L.result === "W" ? "w" : "l") + '">' + L.result + "</b> " + T.esc(L.score || "") + (so ? soTag : "") + "</div>" : so ? '<div class="pg-res">' + soTag + "</div>" : "") +
        (L.dnp ? '<div class="pg-line"><span class="dnp-tag">DNP</span><span class="dnp-why">Did not play</span></div>'
          : L.stats ? '<div class="pg-line">' + [["PTS", "PTS"], ["REB", "REB"], ["AST", "AST"], ["FG", "FG"], ["MIN", "MIN"]].map(function (k) {
              var v = L.stats[k[1]]; return "<span><b>" + T.esc(v == null || v === "" ? "—" : v) + "</b><small>" + k[0] + "</small></span>"; }).join("") + "</div>"
          : "") + "</div>";
    }
    if (N) {
      h += '<div class="pg"><div class="pg-h"><small>Next game</small><span>' + T.esc(N.live ? "" : fmtDate(N.day ? N.date + "T12:00:00" : N.date)) + (N.live ? '<span class="live-badge"><i></i>' + T.esc(N.live) + "</span>" : "") + "</span></div>" + opp(N) +
        '<div class="pg-when">' + T.esc([N.day || N.live ? "" : fmtTime(N.date), N.tv || ""].filter(Boolean).join(" · ")) + "</div></div>";
    }
    return h + "</aside>";
  }

  // ---- Full schedule for one season
  var latestKey = null, openSeasons = null, logs = {}, logErr = {}, EMPTY_KEY = null;
  // The season in progress ("2026-27"); a stats row from an older season is not this season's line
  var SEASON_END = (function () { var d = new Date(); return d.getMonth() >= 6 ? d.getFullYear() + 1 : d.getFullYear(); })();
  var SEASON_LABEL = (SEASON_END - 1) + "-" + String(SEASON_END).slice(2), SEASON_START = new Date(SEASON_END - 1, 6, 1);
  function currentRow(st) { var r = st && st.rows.length ? st.rows[st.rows.length - 1] : null; return r && (!r.season || r.season === SEASON_LABEL) ? r : null; }
  var LH = !p.espnId && E.local ? E.local(p.id) : null; // saved game logs for schools ESPN doesn't carry (Jack Bachelor)
  function gameRows(key) {
    var out = [], isLatest = key === latestKey;
    if (p.level === "High School") {
      var today = etDayOf(new Date());
      return ((window.SHEET && window.SHEET.games[p.id]) || []).slice().sort(function (a, b) { return a.date.localeCompare(b.date); }).map(function (g) {
        var m = String(g.score || "").match(/(\d+)-(\d+)/), sc = g.score;
        if (m && (g.result === "W" || g.result === "L")) { var x = Math.max(+m[1], +m[2]), y = Math.min(+m[1], +m[2]); sc = g.result === "W" ? x + "-" + y : y + "-" + x; }
        var up = !g.played && !g.dnp && !g.result;
        return { day: g.date, opp: g.opp, pre: g.site.charAt(0) === "a" ? "@ " : g.site.charAt(0) === "n" ? "vs " : "vs ", result: g.result, score: sc,
          stats: g.played ? g.stats : null, dnp: g.dnp, upcoming: up && g.date >= today };
      });
    }
    if (LH && key !== latestKey && logs[key]) {
      return logs[key].games.slice().reverse().map(function (g) { return { day: g.day, date: g.date, opp: g.opp, pre: g.atVs === "@" ? "@ " : "vs ", result: g.result, score: g.score, stats: g.stats }; });
    }
    if (!p.espnId) {
      if (!sched) return null;
      var lhCur = LH && logs[latestKey] ? logs[latestKey].games : [];
      var lines = window.SHEET && window.SHEET.lines[p.school], sg = (window.SHEET && window.SHEET.games[p.id]) || [];
      return sched.map(function (g) {
        var dn = sg.filter(function (x) { return x.date === g.day && x.dnp; }).length > 0;
        return { day: g.day, date: g.date, opp: g.opp, pre: g.home || g.neutral ? "vs " : "@ ", result: g.result, score: g.score,
          stats: (function () { var h = lhCur.filter(function (x) { return x.day === g.day; })[0]; return h ? h.stats : g.completed && lines ? lines[g.day] || null : null; })(), dnp: dn, upcoming: !g.completed, tv: g.tv, box: g.box };
      });
    }
    var lg = logs[key];
    if (!lg && key === EMPTY_KEY && sched) lg = { games: [] };
    if (!lg) return null;
    var byDay = {};
    lg.games.forEach(function (g) {
      byDay[etDayOf(g.date)] = { eid: g.id, day: etDayOf(g.date), date: g.date, opp: g.opp, logo: g.oppLogo, pre: g.atVs === "@" ? "@ " : "vs ", result: g.result, score: g.score, stats: g.stats };
    });
    if (isLatest && sched) {
      sched.forEach(function (g) {
        var d = etDayOf(g.date);
        if (byDay[d]) { if (!byDay[d].logo) byDay[d].logo = g.oppLogo; return; }
        var done = g.completed || g.state === "post";
        byDay[d] = { day: d, date: g.date, opp: g.opp, logo: g.oppLogo, pre: g.home || g.neutral ? "vs " : "@ ", upcoming: !done, live: g.state === "in" ? g.detail : "", result: g.result || "", score: g.score || "",
          dnp: done && Date.now() - new Date(g.date) > 6 * 3600e3, tv: g.tv }; // ESPN's log can lag a few hours after a game
      });
    }
    out = Object.keys(byDay).sort().map(function (k) { return byDay[k]; });
    return out;
  }
  // Season schedule: one thin row per game (date, opponent, result, PTS/REB/AST); tap a row for the full line
  var openGames = {}, rebSplit = {};
  // The season log has no OREB/DREB, so fetch that game's box score once when its row is opened
  function loadSplit(eid) {
    if (rebSplit[eid]) return; rebSplit[eid] = ["—", "—"];
    fetch("https://site.api.espn.com/apis/site/v2/sports/basketball/mens-college-basketball/summary?event=" + encodeURIComponent(eid)).then(function (r) { return r.json(); }).then(function (s) {
      ((s.boxscore && s.boxscore.players) || []).forEach(function (tb) { (tb.statistics || []).forEach(function (st) {
        var a = (st.athletes || []).filter(function (x) { return x.athlete && String(x.athlete.id) === String(p.espnId); })[0]; if (!a) return;
        var L = st.labels || [], o = a.stats[L.indexOf("OREB")], d = a.stats[L.indexOf("DREB")];
        if (o != null && d != null) { rebSplit[eid] = [o, d]; render(); }
      }); });
    }).catch(function () {});
  }
  var FULL = [["MIN", ["MIN"]], ["PTS", ["PTS"]], ["REB", ["REB"]], ["AST", ["AST"]], ["STL", ["STL"]], ["BLK", ["BLK"]], ["TO", ["TO", "TOV"]], ["PF", ["PF"]],
    ["FG", ["FG"]], ["3PT", ["3PT", "3PM"]], ["FT", ["FT"]], ["OREB", ["OREB"]], ["DREB", ["DREB"]]];
  function seasonGames(key) {
    var list = gameRows(key);
    if (!list) return '<p class="empty">' + (logErr[key] ? "This season's games are unavailable right now." : "Loading schedule…") + "</p>";
    if (!list.length) return '<p class="empty">No games on the schedule yet.</p>';
    var val = function (g, k) { var v = g.stats ? E.pick(g.stats, k) : "—"; return v === "" || v == null ? "—" : v; };
    return '<div class="gl-list">' + list.map(function (g, i) {
      var id = key + ":" + i, open = !!openGames[id], played = !g.upcoming && !g.dnp && !!g.stats;
      var so = played && isStandout(g.stats, g.day);
      var d = new Date(g.date || g.day + "T12:00:00");
      var date = '<span class="gl-date"><b>' + T.esc(fmtDate(d, { month: "short", day: "numeric" })) + "</b><small>" + T.esc(fmtDate(d, { weekday: "short" })) + "</small></span>";
      var res = g.upcoming ? (g.live ? '<span class="live-badge"><i></i>' + T.esc(g.live) + "</span>" : '<span class="muted">' + T.esc(g.date ? fmtTime(g.date) : "Upcoming") + "</span>")
        : g.result === "W" || g.result === "L" ? '<b class="' + (g.result === "W" ? "w" : "l") + '">' + T.esc(g.result) + "</b> " + T.esc(g.score || "") : "";
      var prev = played ? [["PTS", ["PTS"]], ["REB", ["REB"]], ["AST", ["AST"]]].map(function (h) { return "<span><b>" + T.esc(val(g, h[1])) + "</b><small>" + h[0] + "</small></span>"; }).join("")
        : g.dnp ? '<span class="dnp-tag">DNP</span>' : g.upcoming && g.tv ? '<span class="muted gl-tv">' + T.esc(g.tv) + "</span>" : "";
      var orb = val(g, ["OREB"]), drb = val(g, ["DREB"]);
      if (orb === "—" && g.eid && rebSplit[g.eid]) { orb = rebSplit[g.eid][0]; drb = rebSplit[g.eid][1]; }
      if (open && played && orb === "—" && g.eid && p.espnId) loadSplit(g.eid);
      var full = open && played ? '<div class="gl-full">' + FULL.map(function (h) {
        if (h[0] === "OREB" || h[0] === "DREB") return "";
        var v = val(g, h[1]); if (v === "—" && !/^(MIN|PTS|REB|AST|STL|BLK|FG|3PT|FT)$/.test(h[0])) return "";
        return "<span><small>" + h[0] + "</small>" + (h[0] === "REB" && orb !== "—" && drb !== "—" ? '<b class="reb-n">' + T.esc(v) + '<small class="reb-split">' + T.esc(orb) + " OR · " + T.esc(drb) + " DR</small></b>" : "<b>" + T.esc(v) + "</b>") + "</span>";
      }).join("") + "</div>" : "";
      return '<div class="gl-game' + (so ? " strong" : "") + (so && isElite(g.stats, g.day) ? " elite" : "") + (g.upcoming ? " upcoming" : "") + (g.dnp ? " dnp" : "") + (open ? " open" : "") + '"' + (played ? ' role="button" tabindex="0" aria-expanded="' + open + '" data-game="' + T.esc(id) + '"' : "") + ">" +
        '<div class="gl-line">' + date + '<span class="gl-opp">' + (g.logo ? '<img src="' + T.esc(g.logo) + '" width="22" height="22" alt="" onerror="this.remove()">' : "") +
        "<span>" + T.esc(g.pre + g.opp) + "</span>" + (so ? '<i class="gl-so" title="Standout"></i>' : "") + "</span>" +
        '<span class="gl-res">' + res + "</span>" + '<span class="gl-prev">' + prev + "</span>" + '<span class="gl-chev" aria-hidden="true">' + (played ? (open ? "▴" : "▾") : "") + "</span></div>" + full + "</div>";
    }).join("") + "</div>";
  }
  function toggleSeason(key) {
    openSeasons[key] = !openSeasons[key];
    if (openSeasons[key] && LH && !logs[key]) LH.gamelog(key).then(function (g) { logs[key] = g; render(); });
    if (openSeasons[key] && p.espnId && !logs[key] && key !== latestKey) {
      E.gamelog(p.espnId, key).then(function (g) { logs[key] = g; render(); }, function () { logErr[key] = 1; render(); });
    }
    render();
  }
  // ---- Player switcher (A to Z, like Client Game Logs)
  var ALL = (p.watch ? WL.map(watchPlayer) : T.players().filter(function (x) { return !x.hidden && (!LOGVIEW || HASLOG(x)); })).sort(function (a, b) { return a.name.localeCompare(b.name); });
  var at = ALL.map(function (x) { return x.id; }).indexOf(p.id);
  function picker() {
    return '<div class="controls gl-pick"><div class="datestep"><button type="button" id="pPrev" aria-label="Previous player">‹</button>' +
      '<select id="pPick" aria-label="Player">' + ALL.map(function (x, i) { return '<option value="' + T.esc(x.id) + '"' + (i === at ? " selected" : "") + ">" + T.esc(x.name) + "</option>"; }).join("") + "</select>" +
      '<button type="button" id="pNext" aria-label="Next player">›</button></div></div>';
  }
  function goTo(pid) { if (pid && pid !== p.id) location.href = "player.html?" + (p.watch ? "watch=" : "id=") + encodeURIComponent(pid) + (LOGVIEW ? "&view=log" : ""); }
  function step(d) { goTo(ALL[(at + d + ALL.length) % ALL.length].id); }
  main.addEventListener("change", function (e) { if (e.target.id === "pPick") goTo(e.target.value); });
  document.addEventListener("keydown", function (e) {
    if (e.target.closest && e.target.closest("input, select, textarea")) return;
    if (e.key === "ArrowLeft") step(-1);
    if (e.key === "ArrowRight") step(1);
  });

  // ---- Follow bell: tip-off, half-time and full-game alerts for just this player on this device
  var followMsg = "", BELL_ON = '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" fill="none"/></svg>';
  function followBell() {
    var A = window.MSP_ALERTS; if (!A || p.watch) return ""; // alerts are for clients only
    var on = A.isFollowing(p.id);
    return '<button type="button" class="follow-bell' + (on ? " on" : "") + '" id="followBell" aria-pressed="' + on + '" title="' + (on ? "Following: tap to stop" : p.level === "High School" ? "Get game-day and tip-off alerts for " + T.esc(p.name) : "Get tip-off, half-time and full-game alerts for " + T.esc(p.name)) + '">' +
      (on ? BELL_ON : BELL_ON.replace('fill="currentColor"', 'fill="none"')) + "<span>" + (on ? "Following" : "Follow") + "</span></button>";
  }
  main.addEventListener("click", function (e) {
    var rt = e.target.closest("[data-rate]");
    if (rt) { PER40 = rt.getAttribute("data-rate") === "40"; try { localStorage.setItem("tp_per40", PER40 ? "1" : "0"); } catch (x) {} render(); return; }
    if (e.target.closest("#pPrev")) return step(-1);
    if (e.target.closest("#pNext")) return step(1);
    var sp = e.target.closest("#shareProfile"); if (sp) { shareProfile(sp); return; }
    var fb = e.target.closest("#followBell");
    if (fb) {
      var A = window.MSP_ALERTS, on = !A.isFollowing(p.id), first = p.name.split(" ")[0];
      fb.disabled = true;
      A.follow(p.id, on).then(function () {
        followMsg = !on ? "Stopped following " + p.name + "."
          : p.level === "High School" ? "Following " + p.name + ". You'll get a game-day alert and a tip-off alert for " + first + " on this device. HS stats and scores won't come in until they're updated by hand after the game."
          : "Following " + p.name + ". You'll get tip-off, half-time and full-game alerts for " + first + " on this device.";
      }, function (err) { followMsg = err.message; }).then(render);
      return;
    }
    var gr = e.target.closest(".gl-game[data-game]"); if (gr && !e.target.closest("a")) { var gid = gr.getAttribute("data-game"); openGames[gid] = !openGames[gid]; render(); return; }
    var r = e.target.closest(".season-row"); if (r && !e.target.closest("a")) toggleSeason(r.getAttribute("data-season"));
  });
  main.addEventListener("keydown", function (e) {
    var r = e.target.closest && e.target.closest(".season-row");
    if (r && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); toggleSeason(r.getAttribute("data-season")); }
    var gk = e.target.closest && e.target.closest(".gl-game[data-game]");
    if (gk && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); var k2 = gk.getAttribute("data-game"); openGames[k2] = !openGames[k2]; render(); }
  });

  // ---- Career and Milestones (moved here from the old per-player career page)
  var tot = null, totMsg = "Loading career totals…", hi = null, hiMsg = "Loading career highs from every game log…", hiStarted = false;
  var careerOpen = true; // starts open; #career also scrolls to it
  var CCOLS = ["GP", "PTS", "REB", "AST", "FG", "3PM", "FT", "STL", "BLK"];
  var fmtLong = function (d) { var x = new Date(d); return isNaN(x) ? "" : x.toLocaleDateString("en-US", { timeZone: "America/New_York", month: "short", day: "numeric", year: "numeric" }); };
  var nf = function (v) { return isNaN(v) ? "—" : Number(v).toLocaleString("en-US"); };
  var isMajorMs = function (k, t) { return !!(window.MILESTONE_IS_MAJOR && window.MILESTONE_IS_MAJOR(k, t, p.id)); };
  function loadHighs() {
    if (hiStarted || (!p.espnId && !LH)) return; hiStarted = true;
    (LH ? LH.highs() : E.highs(p.espnId)).then(function (h) { hi = h; render(); }, function () { hiMsg = "Career highs are unavailable right now."; render(); });
  }
  // ESPN's totals table has no games played column; take it from the per-game table
  function gpOf(r) {
    var g = parseFloat(r.stats.GP); if (!isNaN(g)) return g;
    var m = stats && stats.rows.filter(function (x) { return x.season === r.season && (!r.year || String(x.year) === String(r.year)); })[0];
    return m ? parseFloat(m.stats.GP) : NaN;
  }
  // ---- Live milestones, the same way the Milestones page does it: ESPN's career totals only update the
  // day after a game, so career = (career - this season) + this season's game log + tonight's line
  // when that game isn't in the log yet. A game is only ever counted once (by game id).
  var tonightLine = null, liveMsTimer = null;
  function liveCareer(career) {
    var out = { career: career, season: null, tonight: null };
    if (!tot || !latestLog || !window.MS) return out;
    var curRows = tot.rows.filter(function (r) { return r.season === SEASON_LABEL; });
    var logCur = latestLog.seasons && latestLog.seasons[0] && String(latestLog.seasons[0].value) === String(SEASON_END);
    var add = function (a, b, sign) { var o = {}; Object.keys(a).forEach(function (k) { var x = a[k], y = b ? b[k] : 0; o[k] = isNaN(x) ? x : x + (isNaN(y) ? 0 : y) * (sign || 1); }); return o; };
    var c = career;
    if (logCur) {
      var season = {}; Object.keys(career).forEach(function (k) { season[k] = 0; });
      latestLog.games.forEach(function (g) { var st = E.tracked(g.stats); Object.keys(season).forEach(function (k) { if (!isNaN(st[k])) season[k] += st[k]; }); });
      curRows.forEach(function (r) { c = add(c, E.tracked(r.stats), -1); });
      c = add(c, season); out.season = season;
    }
    var ids = {}; latestLog.games.forEach(function (g) { ids[String(g.id)] = 1; });
    if (tonightLine && !ids[tonightLine.id]) {
      c = add(c, tonightLine.stats); if (out.season) out.season = add(out.season, tonightLine.stats);
      out.tonight = tonightLine;
    }
    out.career = c;
    return out;
  }
  // Today's game (live or just final): his line from the box score, every minute while it's live
  function loadTonightLine() {
    clearTimeout(liveMsTimer);
    if (!p.espnId || !sched) return;
    var now = Date.now(), g = sched.filter(function (x) {
      return x.id && (x.state === "in" || (x.state === "post" && now - new Date(x.date).getTime() < 18 * 36e5));
    }).pop();
    if (!g) { liveMsTimer = setTimeout(loadTonightLine, 10 * 60000); return; }
    fetch("https://site.api.espn.com/apis/site/v2/sports/basketball/mens-college-basketball/summary?event=" + g.id).then(function (r) { return r.json(); }).then(function (sum) {
      var line = null;
      ((sum.boxscore || {}).players || []).forEach(function (tb) {
        (tb.statistics || []).forEach(function (grp) {
          (grp.athletes || []).forEach(function (a) {
            if (String(a.athlete && a.athlete.id) !== String(p.espnId) || !a.stats || !a.stats.length) return;
            var raw = {}; (grp.labels || []).forEach(function (l, i) { raw[l] = a.stats[i]; });
            line = { id: String(g.id), live: g.state === "in", stats: E.tracked(raw) };
          });
        });
      });
      var st = ((sum.header || {}).competitions || [{}])[0].status || {};
      if (line && st.type) line.live = st.type.state === "in";
      tonightLine = line; render();
      liveMsTimer = setTimeout(loadTonightLine, line && line.live || g.state === "in" ? 60000 : 10 * 60000);
    }, function () { liveMsTimer = setTimeout(loadTonightLine, 120000); });
  }

  function careerBlock() {
    if (!p.espnId && !LH) return '<p class="empty">Career totals and milestones aren\'t available for this ' + (p.watch ? "player" : "client") + " yet.</p>";
    var out = "", career = tot && tot.rows.length ? E.careerTotals(tot) : null;
    // Milestones: where he is against the next one, plus every one he's passed
    out += '<h3 class="cm-h">Milestones</h3>';
    if (career && window.MS) {
      var lastRow = tot.rows[tot.rows.length - 1];
      var lc = liveCareer(career), ms = window.MS.analyze(lc.career, lc.season || (lastRow ? E.tracked(lastRow.stats) : null));
      career = lc.career;
      out += '<div class="ms-grid">' + ms.map(function (m) {
        var next = m.next ? '<span class="ms-badge' + (isMajorMs(m.stat, m.next) ? " major" : "") + '">' + (isMajorMs(m.stat, m.next) ? "<i>★</i>" : "") + nf(m.next) + " " + T.esc(m.stat) + "</span>" : '<span class="muted">All reached</span>';
        var prog = m.next ? '<span class="ms-prog"><span class="ms-nums"><b>' + nf(m.total) + "</b> / " + nf(m.next) +
          (lc.tonight ? ' <span class="ms-live"><i></i>+' + nf(lc.tonight.stats[m.stat] || 0) + (lc.tonight.live ? " live" : " tonight") + "</span>" : "") + '</span><span class="ms-bar"><i style="width:' + Math.max(2, Math.min(100, 100 * m.total / m.next)).toFixed(1) + '%"></i></span><small>' + nf(m.remaining) + " to go</small></span>"
          : '<span class="ms-nums"><b>' + nf(m.total) + "</b></span>";
        return '<div class="ms-cell' + (m.next && isMajorMs(m.stat, m.next) ? " major" : "") + '"><div class="ms-cell-h"><span class="ms-stat">' + T.esc(m.stat) + "</span>" + next + "</div>" + prog + "</div>";
      }).join("") + '</div>';
    } else out += '<p class="empty">' + T.esc(tot ? "No career totals yet." : totMsg) + "</p>";

    // Career highs
    out += '<h3 class="cm-h">Career highs</h3>';
    if (hi && hi.highs.some(function (h) { return h.best; })) {
      out += '<div class="hi-grid">' + hi.highs.filter(function (h) { return h.best; }).map(function (h) {
        var b = h.best;
        return '<div class="hi-cell" title="' + T.esc((b.atVs ? b.atVs + " " : "") + b.opp + ", " + fmtLong(b.date) + (b.result ? " · " + b.result + " " + b.score : "")) + '"><small>' + T.esc(h.label) + "</small><b>" + T.esc(b.value) + "</b>" +
          '<span>' + T.esc((b.atVs ? b.atVs + " " : "") + b.opp) + "<br>" + T.esc(fmtLong(b.date).replace(/, \d{4}$/, "")) + "</span></div>";
      }).join("") + "</div>";
    } else out += '<p class="empty">' + T.esc(hi ? "No games logged yet." : hiMsg) + "</p>";

    // Career totals by season
    out += '<h3 class="cm-h">Career totals</h3>';
    if (tot && tot.rows.length) {
      var gp = tot.rows.reduce(function (a, r) { return a + (gpOf(r) || 0); }, 0);
      var per = function (v) { var n = Number(v); return gp && isFinite(n) ? (n / gp).toFixed(1) : "—"; };
      // Season by season, one aligned row each, newest first, career line at the bottom
      var cols = CCOLS;
      var head = '<div class="ct-row ct-head"><span class="ct-sn">SEASON</span>' + cols.map(function (c) { return "<span>" + c + "</span>"; }).join("") + "</div>";
      var rows = tot.rows.slice().reverse().map(function (r) {
        var t = E.tracked(r.stats); t.GP = gpOf(r);
        var tm = E.teamOf(r, teamIdx, p.school);
        return '<div class="ct-row"><span class="ct-sn">' + (tm.logo ? '<img src="' + T.esc(tm.logo) + '" width="18" height="18" alt="" title="' + T.esc(tm.name) + '" onerror="this.remove()">' : "") +
          "<b>" + T.esc(String(r.season).replace(/^20(\d\d)-/, "$1-")) + '</b><small class="ct-school">' + T.esc(tm.name) + "</small></span>" +
          cols.map(function (c) { return '<span' + (c === "PTS" ? ' class="pts"' : "") + ">" + T.esc(nf(t[c])) + "</span>"; }).join("") + "</div>";
      }).join("");
      out += '<div class="ct-table" style="--n:' + cols.length + '">' + head + rows +
        '<div class="ct-row ct-career"><span class="ct-sn"><b>Career</b></span>' + cols.map(function (c) { return "<span>" + T.esc(nf(c === "GP" ? gp : career[c])) + "</span>"; }).join("") + "</div></div>";
    } else out += '<p class="empty">' + T.esc(tot ? "No season totals yet." : totMsg) + "</p>";
    return out;
  }
  main.addEventListener("toggle", function (e) {
    if (e.target.id !== "careerFold" || e.target.open === careerOpen) return;
    careerOpen = e.target.open;
    if (careerOpen) loadHighs();
    render();
  }, true);

  // ---- Share this profile as a branded picture (same look as the Gameboard share cards)
  var SHARE_SVG = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12"/><path d="m7 8 5-5 5 5"/><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg>';
  // Fuller season line under the headline numbers: games, minutes, shooting, then the rest of the box score
  // Season numbers in the hero: playing time as a line in the bio, then PTS / REB / AST
  // as three columns, each with its related box score stats underneath
  // Per 40 minutes: counting stats scaled by 40 / MIN; GP, GS, MIN and percentages stay as they are
  var PER40 = false; try { PER40 = localStorage.getItem("tp_per40") === "1"; } catch (e) {}
  function per40(st) {
    var m = parseFloat(st && (st.MIN != null ? st.MIN : st.min)), out = {};
    Object.keys(st || {}).forEach(function (k) {
      var v = st[k], keep = /^(GP|GS|MIN)$/i.test(k) || /%/.test(k);
      if (keep || v == null || v === "" || v === "—") { out[k] = v; return; }
      if (!(m > 0)) { out[k] = "—"; return; }
      var sc = function (x) { var n = parseFloat(x); return isNaN(n) ? x : (n * 40 / m).toFixed(1); };
      var pr = String(v).match(/^\s*([\d.]+)\s*-\s*([\d.]+)\s*$/);
      out[k] = pr ? sc(pr[1]) + "-" + sc(pr[2]) : isNaN(parseFloat(v)) ? v : sc(v);
    });
    return out;
  }
  function viewStats(st) { return PER40 ? per40(st) : st; }
  function rateToggle() {
    return '<div class="rate-toggle" role="group" aria-label="Stat view">' +
      '<button type="button" data-rate="game" aria-pressed="' + !PER40 + '"' + (PER40 ? "" : ' class="on"') + ">Per Game</button>" +
      '<button type="button" data-rate="40" aria-pressed="' + PER40 + '"' + (PER40 ? ' class="on"' : "") + ">Per 40</button></div>";
  }
  function seasonPick(cur, k) { var v = E.pick(cur.stats, k); return v == null || v === "" || v === "—" ? "" : String(v); }
  function playTime(cur) {
    // Games played out of the team's games so far (3/10), when this is the current season
    var gp = seasonPick(cur, ["GP"]), now = new Date(), cy = now.getMonth() >= 6 ? now.getFullYear() + 1 : now.getFullYear();
    var curLabel = (cy - 1) + "-" + String(cy).slice(2), isCur = !cur.season || cur.season === curLabel;
    var teamGames = isCur && sched && sched.length ? sched.filter(function (g) { return (g.completed || g.state === "post") && !g.event; }).length : 0;
    if (gp && teamGames && teamGames >= Number(gp)) gp = gp + "/" + teamGames;
    var rows = [["GP", gp], ["GS", seasonPick(cur, ["GS"])], ["MIN", seasonPick(cur, ["MIN"])]].filter(function (x) { return x[1]; });
    return rows.length ? '<div class="pa-time"><small>Playing time</small>' + rows.map(function (x) { return "<p><b>" + T.esc(x[1]) + "</b><span>" + x[0] + "</span></p>"; }).join("") + "</div>" : "";
  }
  function seasonCols(raw, sa) {
    var cur = { season: raw.season, stats: viewStats(raw.stats) };
    var pc = function (k) { var v = seasonPick(cur, k); return v ? v + "%" : ""; };
    var cols = [
      ["PTS", ["PTS"], [["FG", ["FG"], pc(["FG%"])], ["3PT", ["3PT"], pc(["3P%"])], ["FT", ["FT"], pc(["FT%"])]]],
      ["REB", ["REB"], [["OR", ["OR", "OREB"]], ["DR", ["DR", "DREB"]], ["STL", ["STL"]]]],
      ["AST", ["AST"], [["BLK", ["BLK"]], ["TO", ["TO", "TOV"]], ["PF", ["PF"]]]]
    ];
    var pt = playTime(raw);
    return rateToggle() + '<div class="gl-tiles p-nums pa-cols' + (pt ? " has-time" : "") + '">' + pt + cols.map(function (c) {
      var sub = c[2].map(function (x) { var v = seasonPick(cur, x[1]); if (sa && x[2] === "0.0%") v = ""; return v ? "<div><small>" + x[0] + "</small><b>" + T.esc(v) + "</b>" + (x[2] ? "<em>" + T.esc(x[2]) + "</em>" : "") + "</div>" : ""; }).join("");
      return '<div class="pa-col' + (c[0] === "PTS" ? " pa-shoot" : "") + '"><small>' + c[0] + "</small><b>" + T.esc(E.pick(cur.stats, c[1])) + "</b>" + (sub ? '<div class="pa-sub">' + sub + "</div>" : "") + "</div>";
    }).join("") + "</div>";
  }
  function shareBtn() { return '<button type="button" class="follow-bell share-profile" id="shareProfile" title="Share a picture of this profile">' + SHARE_SVG + "<span>Share</span></button>"; }
  function img(src) {
    return new Promise(function (ok) {
      if (!src) return ok(null);
      var im = new Image(); im.crossOrigin = "anonymous";
      im.onload = function () { ok(im); }; im.onerror = function () { ok(null); };
      // Logos from other sites need a fresh copy sent with permission to draw (a copy the page already
      // showed can't go into a picture), so ask for it with a marker that skips the saved one
      var u; try { u = new URL(src, location.href); } catch (e) { u = null; }
      if (u && u.origin !== location.origin) { u.searchParams.set("share", "1"); src = u.href; }
      im.src = src; setTimeout(function () { ok(null); }, 6000);
    });
  }
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function fit(c, t, max) { t = String(t); if (c.measureText(t).width <= max) return t; while (t.length > 1 && c.measureText(t + "…").width > max) t = t.slice(0, -1); return t + "…"; }
  function recentGames() {
    if (p.level === "High School" || (!p.espnId && p.statsSheet)) {
      return ((window.SHEET && window.SHEET.games[p.id]) || []).filter(function (g) { return g.played; }).sort(function (a, b) { return b.date.localeCompare(a.date); }).slice(0, 5).map(function (g) {
        return { date: g.date + "T12:00:00Z", vs: (g.site === "away" ? "at " : "vs ") + g.opp, res: g.result ? g.result + " " + g.score : "", pts: g.stats.PTS, reb: g.stats.REB, ast: g.stats.AST };
      });
    }
    return ((latestLog && latestLog.games) || []).filter(function (g) { return g.stats && g.stats.PTS != null && g.stats.PTS !== ""; }).slice(0, 5).map(function (g) {
      return { date: g.date, vs: (g.atVs === "@" ? "at " : "vs ") + g.opp, res: g.result ? g.result + " " + g.score : "", pts: g.stats.PTS, reb: g.stats.REB, ast: g.stats.AST };
    });
  }
  function drawProfile() {
    var W = 1080, H = 1350, SF = '-apple-system, BlinkMacSystemFont, "Helvetica Neue", Arial, sans-serif', MONO = '"JetBrains Mono", ui-monospace, Menlo, monospace';
    var cv = document.createElement("canvas"); cv.width = W; cv.height = H; var c = cv.getContext("2d");
    var tm = T.teamOf(p), cf = T.confOf(p), last = currentRow(stats), cur = last || (p.statsSheet ? T.sheetAvg(p) : null);
    return Promise.all([img(new URL("assets/logo.png", location.href).href), img(p.photo), img(tm.logo), img(cf && cf.logo)]).then(function (im) {
      c.fillStyle = "#000"; c.fillRect(0, 0, W, H);
      c.fillStyle = "#16161e"; rr(c, 48, 160, W - 96, H - 270, 36); c.fill(); c.strokeStyle = "#303037"; c.lineWidth = 2; c.stroke();
      if (im[2]) { c.save(); c.globalAlpha = .07; var wk = 400 / Math.max(im[2].width, im[2].height); c.drawImage(im[2], W - 96 - im[2].width * wk + 30, 140, im[2].width * wk, im[2].height * wk); c.restore(); }
      if (tm.color) { c.fillStyle = "#" + tm.color; rr(c, 48, 160, W - 96, 10, 5); c.fill(); }
      if (im[0]) { var lh = 70, lw = im[0].width * lh / im[0].height; c.drawImage(im[0], 60, 50, lw, lh); }
      c.textAlign = "right"; c.fillStyle = "#aaaab0"; c.font = "700 26px " + MONO; c.fillText(p.watch ? "WATCHLIST" : "CLIENT PROFILE", W - 60, 96); c.textAlign = "left";
      // photo + identity
      var px = 96, py = 214, ps = 190;
      c.save(); c.beginPath(); c.arc(px + ps / 2, py + ps / 2, ps / 2, 0, Math.PI * 2); c.closePath(); c.fillStyle = "#22222c"; c.fill(); c.clip();
      if (im[1]) { var r = Math.max(ps / im[1].width, ps / im[1].height); c.drawImage(im[1], px + (ps - im[1].width * r) / 2, py, im[1].width * r, im[1].height * r); }
      c.restore(); c.strokeStyle = "#fff"; c.lineWidth = 4; c.beginPath(); c.arc(px + ps / 2, py + ps / 2, ps / 2, 0, Math.PI * 2); c.stroke();
      var tx = px + ps + 40, tw = W - 96 - 40 - tx;
      c.fillStyle = "#fff"; c.font = "800 60px " + SF; c.fillText(fit(c, p.name, tw), tx, py + 62);
      c.fillStyle = "#bbbbbb"; c.font = "600 30px " + SF; c.fillText(fit(c, [bio.position, bio.height, p.year ? "Year " + p.year : ""].filter(Boolean).join(" · "), tw), tx, py + 110);
      var lx = tx;
      if (im[2]) { var k2 = 52 / Math.max(im[2].width, im[2].height); c.drawImage(im[2], lx, py + 132, im[2].width * k2, im[2].height * k2); lx += 66; }
      c.fillStyle = "#fff"; c.font = "700 34px " + SF; var sch = fit(c, p.school || "", tw - 160); c.fillText(sch, lx, py + 170); lx += c.measureText(sch).width + 22;
      if (im[3] && lx < W - 150) { var k3 = 46 / Math.max(im[3].width, im[3].height); c.drawImage(im[3], lx, py + 136, im[3].width * k3, im[3].height * k3); }
      else if (p.level === "High School") { c.fillStyle = "#aaaab0"; c.font = "700 22px " + MONO; c.fillText("HIGH SCHOOL", lx, py + 168); }
      if (p.committed) { c.fillStyle = "#aaaab0"; c.font = "700 22px " + MONO; c.fillText("COMMITTED", tx, py + 214); c.fillStyle = "#fff"; c.font = "700 28px " + SF; c.fillText(fit(c, p.committed, tw - 170), tx + 160, py + 215); }
      // season averages
      var y = 462;
      c.fillStyle = "#aaaab0"; c.font = "700 24px " + MONO; c.fillText(((cur && cur.season) || "This season").toUpperCase() + " · PER GAME", 96, y);
      var pick = function (keys, avgOnly) { var v = cur ? E.pick(cur.stats, keys) : null; return v == null || v === "" || (!last && avgOnly && String(v) === "0.0") ? "—" : String(v); };
      // Games and minutes: their own small pills, top right of the section
      var pills = [["GP", pick(["GP"])], ["MIN", pick(["MIN"], true)]].filter(function (q) { return q[1] !== "—"; });
      var gs = pick(["GS"]); if (gs !== "—" && pills.length && pills[0][0] === "GP") pills.splice(1, 0, ["GS", gs]);
      c.textAlign = "right"; var rx = W - 96;
      pills.slice().reverse().forEach(function (q) {
        c.font = "700 30px " + SF; var vw = c.measureText(q[1]).width; c.font = "700 20px " + MONO; var lw2 = c.measureText(q[0]).width, pw = vw + lw2 + 44;
        c.fillStyle = "#22222c"; rr(c, rx - pw, y - 36, pw, 50, 25); c.fill();
        c.fillStyle = "#aaaab0"; c.textAlign = "left"; c.fillText(q[0], rx - pw + 18, y - 3);
        c.fillStyle = "#fff"; c.font = "700 30px " + SF; c.fillText(q[1], rx - pw + 26 + lw2, y - 0);
        rx -= pw + 10;
      });
      c.textAlign = "left";
      // PTS / REB / AST big, then six smaller tiles
      var tw2 = (W - 192 - 20) / 3;
      [["PTS", ["PTS"]], ["REB", ["REB"]], ["AST", ["AST"]]].forEach(function (t, i) {
        var bx = 96 + i * (tw2 + 10), by = y + 22;
        c.fillStyle = "#22222c"; rr(c, bx, by, tw2, 120, 18); c.fill();
        c.fillStyle = "#aaaab0"; c.font = "700 22px " + MONO; c.fillText(t[0], bx + 22, by + 40);
        c.fillStyle = "#fff"; c.font = "800 60px " + SF; c.fillText(pick(t[1]), bx + 20, by + 104);
      });
      var smallT = [["STL", ["STL"]], ["BLK", ["BLK"]], ["TO", ["TO", "TOV"]], ["FG%", ["FG%"]], ["3P%", ["3P%"]], ["FT%", ["FT%"]]], sw6 = (W - 192 - 50) / 6;
      smallT.forEach(function (t, i) {
        var bx = 96 + i * (sw6 + 10), by = y + 154;
        c.fillStyle = "#1c1c25"; rr(c, bx, by, sw6, 96, 16); c.fill();
        c.textAlign = "center"; c.fillStyle = "#aaaab0"; c.font = "700 20px " + MONO; c.fillText(t[0], bx + sw6 / 2, by + 34);
        c.fillStyle = "#fff"; c.font = "700 36px " + SF; c.fillText(pick(t[1], i >= 3), bx + sw6 / 2, by + 78); c.textAlign = "left";
      });
      // last 5 games
      y = 770;
      c.fillStyle = "#aaaab0"; c.font = "700 24px " + MONO; c.fillText("LAST 5 GAMES", 96, y);
      var games = recentGames();
      if (!games.length) { c.fillStyle = "#777"; c.font = "500 28px " + SF; c.fillText("No games yet this season", 96, y + 50); }
      games.forEach(function (g, i) {
        var ry = y + 18 + i * 58;
        if (i % 2 === 0) { c.fillStyle = "#1c1c25"; rr(c, 84, ry, W - 168, 54, 12); c.fill(); }
        var d = new Date(g.date), ds = isNaN(d) ? "" : d.toLocaleDateString("en-US", { timeZone: "America/New_York", month: "short", day: "numeric" });
        c.fillStyle = "#aaaab0"; c.font = "700 22px " + MONO; c.fillText(ds.toUpperCase(), 104, ry + 36);
        c.fillStyle = "#fff"; c.font = "600 28px " + SF; c.fillText(fit(c, g.vs, 270), 222, ry + 37);
        var won = /^W/.test(g.res); c.fillStyle = g.res ? (won ? "#3fbf6f" : "#e5484d") : "#aaaab0"; c.font = "700 26px " + SF; c.fillText(g.res, 506, ry + 37);
        c.textAlign = "right"; c.fillStyle = "#fff"; c.font = "700 25px " + SF;
        c.fillText((g.pts || "—") + " PTS  " + (g.reb || "—") + " REB  " + (g.ast || "—") + " AST", W - 104, ry + 37); c.textAlign = "left";
      });
      // career highs
      y = 1112;
      var highs = hi && hi.highs ? ["PTS", "REB", "AST", "3PM", "STL", "BLK"].map(function (l) { return hi.highs.filter(function (h) { return h.label === l && h.best; })[0]; }).filter(Boolean).slice(0, 4) : [];
      if (highs.length) {
        c.fillStyle = "#aaaab0"; c.font = "700 24px " + MONO; c.fillText("CAREER HIGHS", 96, y);
        var hw = (W - 192 - 30) / 4;
        highs.forEach(function (h, i) {
          var bx = 96 + i * (hw + 10);
          c.fillStyle = "#22222c"; rr(c, bx, y + 16, hw, 112, 18); c.fill();
          c.fillStyle = "#aaaab0"; c.font = "700 22px " + MONO; c.fillText(fit(c, String(h.label).toUpperCase(), hw - 30), bx + 18, y + 50);
          c.fillStyle = "#fff"; c.font = "800 50px " + SF; c.fillText(String(h.best.value), bx + 16, y + 108);
        });
      }
      c.fillStyle = "#aaaab0"; c.font = "700 24px " + MONO; c.textAlign = "center"; c.fillText("MOMENTOUS SPORTS PARTNERS", W / 2, H - 56); c.textAlign = "left";
      return new Promise(function (ok) { cv.toBlob(function (b) { ok(b); }, "image/png"); });
    });
  }
  function shareProfile(btn) {
    btn.disabled = true; btn.classList.add("busy");
    drawProfile().then(function (blob) {
      btn.disabled = false; btn.classList.remove("busy");
      var name = p.id + ".png", file = blob && window.File ? new File([blob], name, { type: "image/png" }) : null;
      if (file && navigator.canShare && navigator.canShare({ files: [file] })) return navigator.share({ files: [file], title: p.name }).catch(function () {});
      if (blob) { var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000); }
    }, function () { btn.disabled = false; btn.classList.remove("busy"); });
  }
  function render() {
    var last = currentRow(stats);
    // Two rows: Position | Height | Weight, then Hometown | Year
    var vrow = function (list) {
      var cells = list.filter(function (v) { return v[1]; }).map(function (v) { return '<div class="vital"><small>' + v[0] + "</small>" + T.esc(v[1]) + "</div>"; }).join("");
      return cells ? '<div class="vitals-row">' + cells + "</div>" : "";
    };
    var vitals = vrow([["Position", bio.position], ["Height", bio.height], ["Weight", bio.weight]]) + vrow([["Hometown", bio.hometown], ["Year", p.year ? "Year " + p.year : p.watch ? bio.experience : ""]]);
    var arch = (p.archetypes || []).map(function (a, i) { return '<span class="pill' + (i ? "" : " pill--primary") + '">' + T.esc(a) + "</span>"; }).join("");

    // Hero: big headshot over the team's colors, with the four headline numbers
    var tm = T.teamOf(p), cf = T.confOf(p), sa = !last && p.statsSheet ? T.sheetAvg(p) : null, cur = last || sa;
    var nums = [["PTS", ["PTS"]], ["REB", ["REB"]], ["AST", ["AST"]]];
    var logBtn = !HASLOG(p) ? "" : LOGVIEW ? '<a class="log-btn" href="player.html?id=' + encodeURIComponent(p.id) + '">‹ Profile</a>'
      : '<a class="log-btn" href="player.html?id=' + encodeURIComponent(p.id) + '&view=log">' + LOGNAME + "</a>";
    var crumbs = p.watch ? '<nav class="crumbs" aria-label="Breadcrumb"><a href="watchlist.html">Watchlist</a><span class="sep">/</span><span aria-current="page">' + T.esc(p.name) + "</span></nav>" : T.crumbs(p, LOGVIEW ? LOGNAME : "");
    var html = '<div class="p-nav">' + crumbs + picker() + "</div>" +
      '<section class="p-hero"' + (tm.color ? ' style="--team:#' + T.esc(tm.color) + '"' : "") + ">" +
        (tm.logo ? '<img class="gl-watermark" src="' + T.esc(tm.logo) + '" alt="">' : "") +
        '<div class="p-top"><div class="p-id">' + T.portrait(p.photo, p.name, "xl") + "<div>" +
          '<div class="p-name"><h1>' + T.esc(p.name) + "</h1></div>" + '<div class="p-actions">' + followBell() + shareBtn() + logBtn + "</div>" + (followMsg ? '<p class="follow-msg">' + T.esc(followMsg) + "</p>" : "") +
          '<div class="gl-team">' + (tm.logo ? '<img class="tl" src="' + T.esc(tm.logo) + '" alt="">' : "") + "<span>" + T.esc(p.school || "") + "</span>" +
            (cf && cf.logo ? '<img class="conf-logo big" src="' + T.esc(cf.logo) + '" alt="' + T.esc(cf.label) + '" title="' + T.esc(cf.label) + '">' : p.level === "High School" ? '<span class="conf-tag hs">High School</span>' : "") +
            (p.status ? '<span class="yr">' + T.esc(p.status) + "</span>" : "") + "</div>" +
          (p.watch && p.note ? '<p class="p-note">' + T.esc(p.note) + "</p>" : "") +
          (teamRec && teamRec.record ? '<div class="p-rec"><b>' + T.esc(teamRec.record) + "</b> overall" +
            (teamRec.conf ? '<span class="sep">·</span><b>' + T.esc(teamRec.conf) + "</b>" + (teamRec.place ? " " + ordinal(teamRec.place) : "") + " " + T.esc((T.confOf(p) || {}).label || "conference") : "") + "</div>" : "") +
          (p.committed ? (function () { var cl = T.teamOf({ school: p.committed }).logo; return '<div class="gl-team hs-commit"><small>Committed</small>' + (cl ? '<img class="tl" src="' + T.esc(cl) + '" alt="" onerror="this.remove()">' : "") + "<span>" + T.esc(p.committed) + "</span></div>"; })() : "") +
          (arch ? '<div class="pills">' + arch + "</div>" : "") +
          '<div class="vitals">' + vitals + "</div>" +
        "</div></div>" + gameCard() + "</div>" +
        (cur ? seasonCols(cur, sa)
          : p.espnId && !espnFailed && !stats ? '<p class="p-cap">Loading season stats…</p>' : "") +
      "</section>";

    // Game Log + HC view: the banner above, then the game log instead of the profile sections
    if (LOGVIEW) { main.innerHTML = html + (HSLOG && HSLOG.has(p) ? HSLOG.section(p, render) : GLOG.section(p.id)); return; }

    // Scouting summary
    if (p.blurb || (p.highlights && p.highlights.length)) {
      html += section("Scouting report", '<div class="split">' +
        '<div class="panel"><h3>Summary</h3><p>' + T.rich(p.blurb || "") + "</p></div>" +
        '<div class="panel"><h3>Key points</h3><ul>' + (p.highlights || []).map(function (h) { return "<li>" + T.rich(h) + "</li>"; }).join("") + "</ul></div></div>");
    }

    // Seasons: one row per season; click to open that season's full schedule
    var seasons = [];
    if (stats && stats.rows.length) seasons = stats.rows.map(function (r) { return { key: String(r.year || r.season), season: r.season, row: r, team: E.teamOf(r, teamIdx, p.school) }; }).reverse();
    // A client who hasn't played yet this season still gets this season's row: his team's games, each marked DNP
    if (seasons.length && p.espnId && p.level !== "High School") {
      var now = new Date(), curYear = now.getMonth() >= 6 ? now.getFullYear() + 1 : now.getFullYear();
      if (Number(seasons[0].key) < curYear) {
        var blank = { GP: "0" }; HIST.forEach(function (h) { if (h[0] !== "GP") blank[h[1][0]] = "—"; });
        var tmc = T.teamOf(p);
        seasons.unshift({ key: String(curYear), season: (curYear - 1) + "-" + String(curYear).slice(2), row: { stats: blank }, team: { name: p.school || "", logo: tmc.logo || "" }, empty: true });
        EMPTY_KEY = String(curYear);
        if (latestKey !== EMPTY_KEY) latestKey = EMPTY_KEY;
      }
    }
    else if (!p.espnId) {
      var sa2 = T.sheetAvg(p), tm2 = T.teamOf(p);
      seasons = [{ key: "cur", season: "2026-27", row: { stats: sa2 ? sa2.stats : {} }, team: { name: p.school || "", logo: tm2.logo || p.teamLogo || "" } }];
    }
    if (seasons.length) {
      if (latestKey == null) latestKey = seasons[0].key;
      if (openSeasons == null) openSeasons = {}; // every season starts closed
      var head = '<div class="row head"><span>SEASON</span><span>SCHOOL</span>' + HIST.map(function (h) { return '<span class="stat">' + h[0] + "</span>"; }).join("") + "</div>";
      var rows = seasons.map(function (sn, i) {
        var open = !!openSeasons[sn.key];
        return '<div class="row season-row' + (i === 0 ? " focus" : "") + (open ? " open" : "") + '" role="button" tabindex="0" aria-expanded="' + open + '" data-season="' + T.esc(sn.key) + '">' +
          '<span class="sn"><span class="chev" aria-hidden="true">' + (open ? "▴" : "▾") + "</span>" + T.esc(sn.season) + "</span>" +
          '<span class="school team-cell">' + (sn.team.logo ? '<img src="' + T.esc(sn.team.logo) + '" width="26" height="26" alt="" onerror="this.remove()">' : "") + "<span>" + T.esc(sn.team.name) + "</span></span>" +
          HIST.map(function (h) { return '<span class="stat' + (h[0] === "PTS" ? " pts" : "") + '" data-l="' + h[0] + '">' + T.esc(E.pick(viewStats(sn.row.stats), h[1])) + "</span>"; }).join("") + "</div>" +
          (open ? '<div class="season-games">' + seasonGames(sn.key) + "</div>" : "");
      }).join("");
      html += section("Seasons", '<div class="history table-scroll"><div class="rows stack">' + head + rows + "</div></div>",
        '<span class="dateline gl-key"><span>Click a season for its full schedule</span></span>' + rateToggle());
    } else if (p.espnId && !espnFailed) {
      html += section("Seasons", '<p class="empty">Loading seasons…</p>');
    }

    // Career and Milestones dropdown
    html += '<details class="section fold" id="careerFold"' + (careerOpen ? " open" : "") + '><summary class="bar"><div><h2>Career and Milestones</h2></div><span class="fold-icon" aria-hidden="true"></span></summary>' +
      (careerOpen ? careerBlock() : "") + "</details>";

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

    main.innerHTML = html;
  }

  var teamIdx = null;
  function ordinal(n) { var v = n % 100; return n + (v >= 11 && v <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] || "th"); }
  // Record for schools ESPN doesn't carry: Washburn from the hand-kept schedule, HS from the sheet
  function manualRecord() {
    var ms = (window.MANUAL_SCHEDULES || {})[p.school], games = [];
    if (ms) games = (ms.games || []).filter(function (g) { return g.result; }).map(function (g) { return { r: g.result, conf: g.event && g.event === (T.confOf(p) || {}).label }; });
    else if (p.statsSheet && window.SHEET) games = (window.SHEET.games[p.id] || []).filter(function (g) { return g.result === "W" || g.result === "L"; }).map(function (g) { return { r: g.result }; });
    if (!games.length) return null;
    var wl = function (l) { var w = l.filter(function (g) { return g.r === "W"; }).length; return w + "-" + (l.length - w); };
    var cg = games.filter(function (g) { return g.conf; });
    return { record: wl(games), conf: cg.length ? wl(cg) : "", place: 0 };
  }
  var teamRec = p.espnId ? null : manualRecord();
  if (!p.espnId && window.SHEET) window.SHEET.ready.then(function () { var r = manualRecord(); if (r) { teamRec = r; render(); } });
  if (LOGVIEW) GLOG.onUpdate(function () { render(); });
  render();
  if (p.statsSheet && window.SHEET) window.SHEET.ready.then(render);
  if (LH) {
    var lhLoad = function () {
      LH.stats().then(function (s) { stats = s; latestKey = s.rows.length ? String(s.rows[s.rows.length - 1].year) : latestKey; render(); });
      LH.totals().then(function (t) { tot = t; hiStarted = false; hi = null; loadHighs(); render(); });
      LH.gamelog("").then(function (g) { logs[latestKey] = g; render(); });
    };
    lhLoad();
    if (window.SHEET && window.SHEET.ready) window.SHEET.ready.then(lhLoad); // the live sheet updates the current season
  }
  if (p.espnId) {
    E.teamIndex().then(function (i) { teamIdx = i; render(); }, function () {});
    E.bio(p.espnId).then(function (b) {
      Object.keys(b).forEach(function (k) { if (!bio[k] && b[k]) bio[k] = b[k]; });
      if (p.watch) { if (b.team) p.school = b.team; if (b.headshot) p.photo = b.headshot; if (b.name) { p.name = b.name; document.title = p.name + " · Momentous Sports Partners"; } }
      render();
    }, function () {});
    E.stats(p.espnId).then(function (s) { stats = s; render(); }, function () { espnFailed = true; render(); });
    E.totals(p.espnId).then(function (t) { tot = t || { rows: [], labels: [] }; if (careerOpen) render(); }, function () { totMsg = "Career totals are unavailable right now."; if (careerOpen) render(); });
    if (careerOpen) loadHighs();
    if (location.hash === "#career") setTimeout(function () { var f = document.getElementById("careerFold"); if (f) f.scrollIntoView({ behavior: "smooth" }); }, 600);
    loadLog("");
  }

  function loadLog(season) {
    glSeason = season; glog = null; glMsg = "Loading game log…"; render();
    E.gamelog(p.espnId, season).then(function (g) {
      if (glSeason !== season) return;
      glog = g;
      if (!season) { latestLog = g; if (g.seasons.length) logs[String(g.seasons[0].value)] = g; else if (latestKey) logs[latestKey] = g; }
      if (!season && g.seasons.length) glSeason = g.seasons[0].value;
      render();
    }, function () { if (glSeason === season) { glMsg = "The game log is unavailable right now."; if (latestKey) logErr[latestKey] = 1; render(); } });
  }


  // Upcoming schedule: team id from the data file, else ESPN bio, else ESPN team list by school name
  (function () {
    var manual = (window.MANUAL_SCHEDULES || {})[p.school];
    if (manual && !p.espnTeamId) {
      (window.SHEET ? window.SHEET.ready : Promise.resolve()).then(function () { sched = manual.games.map(function (m) {
        return { id: m.date, date: m.start, completed: !!m.result, state: m.result ? "post" : "pre", home: m.site === "home", neutral: m.site === "neutral",
          opp: (m.oppRank ? "#" + m.oppRank + " " : "") + m.opp, oppLogo: "", tv: m.watch ? "MIAA Network" : "", result: m.result, score: m.score, box: m.boxScore, event: m.event, venue: m.venue, day: m.date };
      }); render(); });
      return;
    }
    // High school clients: their schedule lives on the HS Games tab
    if (p.level === "High School") { sched = []; schedMsg = "hs"; render(); return; }
    var start = p.espnTeamId ? Promise.resolve(p.espnTeamId)
      : (p.espnId ? E.bio(p.espnId).then(function (b) { if (b.teamId) return b.teamId; throw 0; }) : Promise.reject(0))
        .catch(function () { return E.teamIdFor(p.school); });
    start.then(function (tid) { E.teamRecord(tid).then(function (r) { teamRec = r; render(); }, function () {}); return tid; })
      .then(E.schedule).then(function (s) { sched = s; render(); loadTonightLine(); }, function () {
      schedMsg = p.espnId ? "The schedule is unavailable right now." : "This school's schedule isn't available yet.";
      render();
    });
  })();
})();
