(function () {
  var T = window.TP, E = window.ESPN;
  var all = ((window.PORTAL && window.PORTAL.players) || []).filter(function (p) { return !p.hidden && p.level !== "High School"; });
  // Saved game logs stand in for ESPN where it doesn't carry the school (Jack Bachelor, Washburn)
  var LOC = {}; all.forEach(function (p) { var l = !p.espnId && E.local ? E.local(p.id) : null; if (l) LOC[p.id] = l; });
  var withId = all.filter(function (p) { return p.espnId || LOC[p.id]; });
  var TOT = function (p) { return LOC[p.id] ? LOC[p.id].totals() : E.totals(p.espnId); };
  var AVG = function (p) { return LOC[p.id] ? LOC[p.id].stats() : E.stats(p.espnId); };
  var LOG = function (p) { return LOC[p.id] ? LOC[p.id].gamelog("") : E.gamelog(p.espnId); };
  var HIG = function (p) { return LOC[p.id] ? LOC[p.id].highs() : E.highs(p.espnId); };
  var KEYS = E.TRACKED.map(function (k) { return k[0]; });
  var state = { view: "totals", sort: "PTS", q: "" };
  var totals = {}, seasonNow = {}, paces = {}, games = {}, highs = {}, highsStarted = false, failed = 0, loadedTotals = 0, failedNames = [], why = {};
  var fmt = function (v) { return v == null || isNaN(v) ? "—" : Number(v).toLocaleString("en-US"); };
  var fmtDate = function (d) { var x = new Date(d); return isNaN(x) ? "" : x.toLocaleDateString("en-US", { timeZone: "America/New_York", month: "short", day: "numeric", year: "numeric" }); };

  var WORD = { PTS: "PTS", REB: "REB", AST: "AST", FG: "FG", "3PM": "3PM", FT: "FT", STL: "STL", BLK: "BLK" };
  function isMajor(stat, t, pid) { return !!(window.MILESTONE_IS_MAJOR && window.MILESTONE_IS_MAJOR(stat, t, pid)); }
  function school(p) { var lg = T.teamOf(p).logo; return (lg ? '<img class="tl" src="' + T.esc(lg) + '" alt="" loading="lazy" onerror="this.remove()">' : "") + T.esc(p.school || ""); }
  function badge(stat, t, pid) {
    var big = isMajor(stat, t, pid);
    return '<span class="ms-badge' + (big ? " major" : "") + '">' + (big ? '<i aria-hidden="true">★</i>' : "") + fmt(t) + " " + T.esc(WORD[stat] || stat) + "</span>";
  }
  function progress(total, next, liveAdd) {
    var pct = Math.max(2, Math.min(100, 100 * total / next));
    return '<span class="ms-prog"><span class="ms-nums"><b>' + fmt(total) + "</b> / " + fmt(next) +
      (liveAdd != null ? ' <span class="ms-live"><i></i>+' + fmt(liveAdd || 0) + " tonight</span>" : "") + '</span><span class="ms-bar"><i style="width:' + pct.toFixed(1) + '%"></i></span>' +
      '<small>' + fmt(next - total) + " to go</small></span>";
  }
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
  // Two search boxes (top of the page and above the leaderboard) share one filter
  ["search", "lbSearch"].forEach(function (id) {
    var el = document.getElementById(id); if (!el) return;
    el.addEventListener("input", function (e) {
      state.q = e.target.value.trim().toLowerCase();
      ["search", "lbSearch"].forEach(function (o) { var x = document.getElementById(o); if (x && x !== e.target) x.value = e.target.value; });
      render();
    });
  });
  document.getElementById("table").addEventListener("click", function (e) {
    var h = e.target.closest("[data-sort]"); if (!h) return;
    state.sort = h.getAttribute("data-sort"); render();
  });

  function value(p, k) {
    if (state.view === "totals") { var cu = totals[p.id] && current(p.id); return cu ? cu.career[k] : NaN; }
    var h = highs[p.id]; if (!h) return NaN;
    var x = h.highs.filter(function (z) { return z.label === k; })[0];
    return x && x.best ? x.best.value : NaN;
  }
  function title(p, k) {
    if (state.view !== "highs" || !highs[p.id]) return "";
    var x = highs[p.id].highs.filter(function (z) { return z.label === k; })[0];
    return x && x.best ? (x.best.atVs ? x.best.atVs + " " : "") + x.best.opp + ", " + fmtDate(x.best.date) : "";
  }

  // ---- Live tracking
  // ESPN's career and season totals only update the day after a game, but each player's game log
  // and tonight's box score are current. So: career = (career - this season) + this season's game log
  // + tonight's line when that game isn't in the log yet. A game is only ever counted once (by game id).
  var teamIds = {}, tonight = {}, liveTimer = null;
  function logIds(id) { var o = {}; (logs[id] || []).forEach(function (g) { o[g.id] = 1; }); return o; }
  function tonightFor(id) { var t = tonight[id]; return t && logs[id] && !logIds(id)[t.id] ? t : null; } // needs the log, so a game is never counted twice
  function addUp(a, b, sign) { var o = {}; KEYS.forEach(function (k) { var x = a[k], y = b ? b[k] : 0; o[k] = isNaN(x) ? x : x + (isNaN(y) ? 0 : y) * (sign || 1); }); return o; }
  function seasonFromLog(id) {
    var o = {}; KEYS.forEach(function (k) { o[k] = 0; });
    (logs[id] || []).forEach(function (g) { var st = E.tracked(g.stats); KEYS.forEach(function (k) { if (!isNaN(st[k])) o[k] += st[k]; }); });
    return o;
  }
  // { career, season, before } where before = career before tonight's game
  function current(id) {
    var c = totals[id], s0 = seasonNow[id]; if (!c) return null;
    var season = s0, career = c;
    if (logs[id] && s0) { season = seasonFromLog(id); career = addUp(addUp(c, s0, -1), season); }
    var t = tonightFor(id);
    return { before: career, season: t ? addUp(season, t.stats) : season, career: t ? addUp(career, t.stats) : career, live: t };
  }
  function scoreboardDay(d) { return new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(d).replace(/-/g, ""); }
  function loadTonight() {
    var SITE = "https://site.api.espn.com/apis/site/v2/sports/basketball/mens-college-basketball/";
    var want = {}; Object.keys(teamIds).forEach(function (pid) { if (teamIds[pid]) want[String(teamIds[pid])] = 1; });
    var days = [scoreboardDay(new Date()), scoreboardDay(new Date(Date.now() - 864e5))];
    return Promise.all(days.map(function (d) {
      return fetch(SITE + "scoreboard?groups=50&limit=500&dates=" + d).then(function (r) { return r.json(); }).then(function (j) { return j.events || []; }, function () { return []; });
    })).then(function (lists) {
      var evs = [].concat.apply([], lists).filter(function (e) {
        var c = (e.competitions || [])[0] || {}, st = ((e.status || {}).type || {});
        return st.state !== "pre" && (c.competitors || []).some(function (t) { return want[String(t.team && t.team.id)]; });
      });
      var anyLive = false;
      return Promise.all(evs.map(function (e) {
        var st = e.status.type;
        if (st.state === "in") anyLive = true;
        return fetch(SITE + "summary?event=" + e.id).then(function (r) { return r.json(); }).then(function (sum) {
          var c = e.competitions[0];
          ((sum.boxscore || {}).players || []).forEach(function (tb) {
            var opp = (c.competitors || []).filter(function (t) { return String(t.team.id) !== String(tb.team.id); })[0] || {};
            (tb.statistics || []).forEach(function (grp) {
              (grp.athletes || []).forEach(function (a) {
                var p = withId.filter(function (x) { return String(x.espnId) === String(a.athlete.id); })[0];
                if (!p || !a.stats || !a.stats.length) return;
                var raw = {}; (grp.labels || []).forEach(function (l, i) { raw[l] = a.stats[i]; });
                tonight[p.id] = { id: String(e.id), live: st.state === "in", detail: st.shortDetail || "", date: e.date, stats: E.tracked(raw),
                  opp: (opp.team || {}).location || (opp.team || {}).displayName || "", oppLogo: (opp.team || {}).logo || "",
                  atVs: opp.homeAway === "home" ? "@" : "vs", final: !!st.completed };
              });
            });
          });
        }, function () {});
      })).then(function () {
        soon();
        clearTimeout(liveTimer);
        liveTimer = setTimeout(loadTonight, anyLive ? 60000 : 10 * 60000);
      });
    });
  }
  var liveDot = '<span class="ms-live"><i></i>Live</span>';
  var etToday = function () { return new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date()); };
  var etDay = function (d) { return new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date(d)); };
  // Milestones he passed today: in tonight's game (live or just final), or in today's game once it's in his log
  function passedToday(id) {
    var cur = current(id); if (!cur) return [];
    var before = cur.before, after = cur.career, g = null, t = tonightFor(id);
    if (t) g = { date: t.date, opp: t.opp, atVs: t.atVs, live: t.live, detail: t.detail, stats: t.stats };
    else {
      var today = (logs[id] || []).filter(function (x) { return x.date && etDay(x.date) === etToday(); })[0];
      if (!today) return [];
      var st = E.tracked(today.stats); before = addUp(cur.career, st, -1);
      g = { date: today.date, opp: today.opp || "", atVs: today.atVs || "", live: false, stats: st };
    }
    var out = [];
    Object.keys(window.MILESTONES || {}).forEach(function (k) {
      if (isNaN(before[k]) || isNaN(after[k])) return;
      window.MILESTONES[k].forEach(function (th) { if (before[k] < th && after[k] >= th) out.push({ stat: k, next: th, total: after[k], g: g }); });
    });
    return out;
  }
  var shareItems = {};
  var SHARE_ICON = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M12 3v12M7 8l5-5 5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  function shareBtn(key) { return '<button type="button" class="ms-share" data-ms="' + T.esc(key) + '" aria-label="Share this milestone" title="Share">' + SHARE_ICON + "</button>"; }
  function passedProg(total, next) {
    return '<span class="ms-prog done"><span class="ms-nums"><b>' + fmt(total) + "</b> / " + fmt(next) + ' <span class="ms-passed">✓ Passed today</span></span><span class="ms-bar"><i style="width:100%"></i></span><small>' + fmt(total - next) + " past it</small></span>";
  }

  function renderWatch() {
    var list = [];
    Object.keys(totals).forEach(function (id) {
      var p = all.filter(function (x) { return x.id === id; })[0]; if (!p || !games[id]) return;
      var cur = current(id);
      window.MS.analyze(cur.career, cur.season).forEach(function (m) {
        var pj = window.MS.project(m, paces[id], games[id]);
        if (pj && !pj.beyond) list.push({ p: p, m: m, pj: pj, t: new Date(pj.game.date).getTime(), live: cur.live && cur.live.live });
      });
    });
    list.sort(function (a, b) { return a.t - b.t || a.m.remaining / a.m.next - b.m.remaining / b.m.next; });
    // Milestones passed today stay at the top, marked green
    var done = [];
    Object.keys(totals).forEach(function (id) {
      var p = all.filter(function (x) { return x.id === id; })[0]; if (!p) return;
      passedToday(id).forEach(function (d) { done.push({ p: p, m: { stat: d.stat, next: d.next, total: d.total }, passed: true, g: d.g, live: d.g.live }); });
    });
    done.sort(function (a, b) { return (isMajor(b.m.stat, b.m.next, b.p.id) - isMajor(a.m.stat, a.m.next, a.p.id)) || b.m.next - a.m.next; });
    list = done.concat(list);
    shareItems = {};
    list.forEach(function (x, i) { x.key = x.p.id + ":" + x.m.stat + ":" + x.m.next; shareItems[x.key] = x; });
    var q = state.q;
    if (q) list = list.filter(function (x) { return (x.p.name + " " + (x.p.school || "")).toLowerCase().indexOf(q) !== -1; });
    var loading = loadedTotals < withId.length, total = list.length;
    var fullList = list;
    if (!state.allProj) list = list.slice(0, 20);
    var dayOf = function (g, opts) { return new Date(g.date).toLocaleDateString("en-US", Object.assign({ timeZone: "America/New_York" }, opts || { weekday: "short", month: "short", day: "numeric" })); };
    var when = function (x) { return x.passed ? (x.live ? "Live now" : "Today") : x.pj.n === 1 ? "Next game" : x.pj.n + " games out"; };
    var gameOf = function (x) { return x.passed ? { date: x.g.date, opp: x.g.opp, home: x.g.atVs !== "@" } : x.pj.game; };
    // Spotlight: the next big milestones, as cards
    var big = fullList.filter(function (x) { return isMajor(x.m.stat, x.m.next, x.p.id); }).slice(0, 8);
    document.getElementById("spot").innerHTML = big.length
      ? '<div class="ms-spot">' + big.map(function (x) {
          var g = gameOf(x);
          return '<a class="ms-card' + (x.passed ? " passed" : "") + '" href="player.html?id=' + encodeURIComponent(x.p.id) + '#career">' + shareBtn(x.key) +
            '<div class="ms-card-top">' + T.portrait(x.p.photo, x.p.name, "md") + '<div><b>' + T.esc(x.p.name) + "</b><small>" + school(x.p) + "</small></div></div>" +
            '<div class="ms-goal"><i aria-hidden="true">★</i>' + fmt(x.m.next) + "<span>" + T.esc(WORD[x.m.stat] || x.m.stat) + "</span></div>" +
            (x.passed ? passedProg(x.m.total, x.m.next) : progress(x.m.total, x.m.next, x.live ? tonight[x.p.id].stats[x.m.stat] : null)) +
            '<div class="ms-when"><span>' + T.esc(when(x)) + "</span>" + T.esc(dayOf(g) + " " + (g.home || g.neutral ? "vs " : "at ") + g.opp) + "</div></a>";
        }).join("") + "</div>"
      : "";
    document.getElementById("spotWrap").hidden = !big.length;
    document.getElementById("near").innerHTML = list.length
      ? '<div class="rows watch proj-list stack"><div class="row head"><span></span><span>PLAYER</span><span>MILESTONE</span><span>CURRENT TOTAL</span><span>PROJECTED GAME</span></div>' +
        list.map(function (x) {
          var g = gameOf(x);
          return '<a class="row' + (isMajor(x.m.stat, x.m.next, x.p.id) ? " major" : "") + (x.passed ? " passed" : "") + '" href="player.html?id=' + encodeURIComponent(x.p.id) + '#career">' + T.portrait(x.p.photo, x.p.name) +
            '<span class="name">' + T.esc(x.p.name) + "<small>" + school(x.p) + "</small></span>" +
            '<span data-l="MILESTONE">' + badge(x.m.stat, x.m.next, x.p.id) + "</span>" +
            '<span data-l="CURRENT TOTAL">' + (x.passed ? passedProg(x.m.total, x.m.next) : progress(x.m.total, x.m.next, x.live ? tonight[x.p.id].stats[x.m.stat] : null)) + "</span>" +
            '<span data-l="' + (x.passed ? "PASSED" : "PROJECTED GAME") + '">' + T.esc(dayOf(g)) + '<small class="proj">' + (g.home || g.neutral ? "vs " : "at ") + T.esc(g.opp) + " · " + T.esc(when(x).toLowerCase()) + "</small></span>" + shareBtn(x.key) + "</a>";
        }).join("") + "</div>" +
        (total > 20 ? '<div class="controls" style="margin-top:12px"><button type="button" class="btn" id="projMore">' + (state.allProj ? "Show fewer" : "Show all " + total) + "</button></div>" : "")
      : '<p class="empty">' + (loading ? "Loading…" : "No milestones projected for the rest of this season.") + "</p>";
  }

  // ---- Share one milestone as a picture: where he is, the projection, and his live line if he's playing
  function loadImg(src) {
    return new Promise(function (ok) {
      if (!src) return ok(null);
      var im = new Image(); im.crossOrigin = "anonymous";
      im.onload = function () { ok(im); }; im.onerror = function () { ok(null); };
      var u; try { u = new URL(src, location.href); } catch (e) { u = null; }
      if (u && u.origin !== location.origin) { u.searchParams.set("share", "1"); src = u.href; }
      im.src = src; setTimeout(function () { ok(null); }, 6000);
    });
  }
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function fit(c, text, max) { var t = String(text); if (c.measureText(t).width <= max) return t; while (t.length > 1 && c.measureText(t + "…").width > max) t = t.slice(0, -1); return t + "…"; }
  function drawMilestone(x) {
    var W = 1080, H = 1350, SF = '-apple-system, BlinkMacSystemFont, "Helvetica Neue", Arial, sans-serif', MONO = '"JetBrains Mono", ui-monospace, Menlo, monospace';
    var cv = document.createElement("canvas"); cv.width = W; cv.height = H; var c = cv.getContext("2d");
    var tm = T.teamOf(x.p), GREEN = "#3fbf6f", live = tonight[x.p.id], word = WORD[x.m.stat] || x.m.stat, major = isMajor(x.m.stat, x.m.next, x.p.id);
    return Promise.all([loadImg(new URL("assets/logo.png", location.href).href), loadImg(x.p.photo), loadImg(tm.logo)]).then(function (im) {
      c.fillStyle = "#000"; c.fillRect(0, 0, W, H);
      c.fillStyle = "#16161e"; rr(c, 48, 170, W - 96, H - 290, 36); c.fill();
      c.strokeStyle = x.passed ? GREEN : "#303037"; c.lineWidth = x.passed ? 4 : 2; c.stroke();
      if (tm.color) { c.fillStyle = "#" + tm.color; rr(c, 48, 170, W - 96, 10, 5); c.fill(); }
      if (im[2]) { c.save(); c.globalAlpha = .07; var wk = 380 / Math.max(im[2].width, im[2].height); c.drawImage(im[2], W - 96 - im[2].width * wk + 20, 190, im[2].width * wk, im[2].height * wk); c.restore(); }
      if (im[0]) { var lh = 74, lw = im[0].width * lh / im[0].height; c.drawImage(im[0], 60, 54, lw, lh); }
      c.textAlign = "right"; c.fillStyle = "#aaaab0"; c.font = "700 26px " + MONO; c.fillText(x.passed ? "MILESTONE REACHED" : "MILESTONE WATCH", W - 60, 102); c.textAlign = "left";
      // photo, name, school
      var px = 96, py = 222, ps = 170;
      c.save(); c.beginPath(); c.arc(px + ps / 2, py + ps / 2, ps / 2, 0, Math.PI * 2); c.closePath(); c.fillStyle = "#22222c"; c.fill(); c.clip();
      if (im[1]) { var r = Math.max(ps / im[1].width, ps / im[1].height); c.drawImage(im[1], px + (ps - im[1].width * r) / 2, py, im[1].width * r, im[1].height * r); }
      else { c.fillStyle = "#fff"; c.font = "700 64px " + SF; c.textAlign = "center"; c.fillText(x.p.name.split(" ").map(function (w) { return w[0]; }).join("").slice(0, 2), px + ps / 2, py + ps / 2 + 22); c.textAlign = "left"; }
      c.restore(); c.strokeStyle = "#fff"; c.lineWidth = 4; c.beginPath(); c.arc(px + ps / 2, py + ps / 2, ps / 2, 0, Math.PI * 2); c.stroke();
      var tx = px + ps + 40, tw = W - 96 - tx;
      c.fillStyle = "#fff"; c.font = "800 62px " + SF; c.fillText(fit(c, x.p.name, tw), tx, py + 76);
      if (im[2]) c.drawImage(im[2], tx, py + 102, 40, 40);
      c.fillStyle = "#bbbbbb"; c.font = "600 36px " + SF; c.fillText(fit(c, x.p.school || "", tw - 52), tx + (im[2] ? 52 : 0), py + 134);
      // the milestone
      var y = 470;
      c.fillStyle = x.passed ? GREEN : "#aaaab0"; c.font = "700 26px " + MONO; c.fillText(x.passed ? "✓ PASSED " + (x.live ? "TONIGHT, LIVE" : "TODAY") : "CHASING", 96, y);
      c.fillStyle = x.passed ? GREEN : major ? "#d4af37" : "#fff"; c.font = "800 132px " + SF; var big = (major ? "★ " : "") + fmt(x.m.next); c.fillText(big, 90, y + 130);
      var bw = c.measureText(big).width; c.fillStyle = "#bbbbbb"; c.font = "700 40px " + SF; c.fillText(fit(c, "career " + word, W - 192 - bw - 20), 90 + bw + 20, y + 128);
      // tracking bar
      var by = y + 190, barW = W - 192, pct = Math.max(.02, Math.min(1, x.m.total / x.m.next));
      c.fillStyle = "#2a2a36"; rr(c, 96, by, barW, 26, 13); c.fill();
      c.fillStyle = x.passed ? GREEN : "#fff"; rr(c, 96, by, barW * pct, 26, 13); c.fill();
      c.fillStyle = "#fff"; c.font = "800 44px " + SF; c.fillText(fmt(x.m.total), 96, by + 86);
      var tw2 = c.measureText(fmt(x.m.total)).width; c.fillStyle = "#aaaab0"; c.font = "600 32px " + SF; c.fillText(" / " + fmt(x.m.next) + " career " + word, 96 + tw2, by + 86);
      c.textAlign = "right"; c.fillStyle = x.passed ? GREEN : "#fff"; c.font = "800 34px " + SF;
      c.fillText(x.passed ? fmt(x.m.total - x.m.next) + " past it" : fmt(x.m.next - x.m.total) + " to go", W - 96, by + 86); c.textAlign = "left";
      // projection or the game it happened in
      var py2 = by + 150, g = x.passed ? x.g : x.pj.game;
      c.fillStyle = "#22222c"; rr(c, 96, py2, W - 192, 150, 24); c.fill();
      c.fillStyle = "#aaaab0"; c.font = "700 24px " + MONO; c.fillText(x.passed ? "THE GAME" : "PROJECTED", 130, py2 + 50);
      var gd = g && g.date ? new Date(g.date).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }) : "";
      var vs = x.passed ? (g.atVs === "@" ? "at " : "vs ") : (g.home || g.neutral ? "vs " : "at ");
      c.fillStyle = "#fff"; c.font = "700 40px " + SF; c.fillText(fit(c, gd + "  " + vs + (g.opp || ""), W - 260), 130, py2 + 110);
      if (!x.passed) {
        c.textAlign = "right"; c.fillStyle = "#aaaab0"; c.font = "600 28px " + SF;
        c.fillText((x.pj.n === 1 ? "Next game" : x.pj.n + " games out") + (x.pj.avg ? " · " + (Math.round(x.pj.avg * 10) / 10) + " " + x.m.stat + "/game" : ""), W - 130, py2 + 50); c.textAlign = "left";
      }
      // live line at the time
      var ly = py2 + 190;
      if (live && (live.live || x.passed)) {
        c.fillStyle = live.live ? "#e5484d" : "#aaaab0"; c.font = "700 24px " + MONO;
        c.fillText(live.live ? "● LIVE  " + String(live.detail || "").replace(/\s+-\s+/, " ").toUpperCase() : "FINAL LINE", 96, ly);
        var cells = [["PTS", "PTS"], ["REB", "REB"], ["AST", "AST"], ["3PM", "3PM"], ["STL", "STL"], ["BLK", "BLK"]], cw = (W - 192) / 6;
        if (!cells.some(function (k) { return k[0] === x.m.stat; })) cells[3] = [x.m.stat, x.m.stat + " made"]; // always show the stat he's chasing
        cells.forEach(function (k, i) {
          var cx = 96 + i * cw, v = live.stats[k[0]], hot = k[0] === x.m.stat;
          c.fillStyle = hot ? (x.passed ? "rgba(63,191,111,.18)" : "#2a2a36") : "#1c1c25"; rr(c, cx + (i ? 6 : 0), ly + 22, cw - 6, 130, 18); c.fill();
          if (hot) { c.strokeStyle = x.passed ? GREEN : "rgba(255,255,255,.5)"; c.lineWidth = 2; c.stroke(); }
          c.fillStyle = "#aaaab0"; c.font = "700 22px " + MONO; c.fillText(k[1], cx + 22, ly + 60);
          c.fillStyle = "#fff"; c.font = "800 50px " + SF; c.fillText(isNaN(v) || v == null ? "—" : String(v), cx + 20, ly + 126);
        });
      } else {
        c.fillStyle = "#aaaab0"; c.font = "600 30px " + SF; c.fillText(fmt(x.m.next - x.m.total) + " " + word + " to go for " + x.p.name.split(" ")[0] + ".", 96, ly + 40);
      }
      c.fillStyle = "#aaaab0"; c.font = "700 24px " + MONO; c.textAlign = "center"; c.fillText("MOMENTOUS SPORTS PARTNERS", W / 2, H - 60); c.textAlign = "left";
      return new Promise(function (ok) { cv.toBlob(function (b) { ok(b); }, "image/png"); });
    });
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest(".ms-share"); if (!b) return;
    e.preventDefault(); e.stopPropagation();
    var x = shareItems[b.getAttribute("data-ms")]; if (!x) return;
    var word = WORD[x.m.stat] || x.m.stat, text = x.p.name + (x.passed ? " passed " : ": " + fmt(x.m.next - x.m.total) + " to go for ") + fmt(x.m.next) + " career " + word + ".";
    b.classList.add("busy");
    drawMilestone(x).then(function (blob) {
      b.classList.remove("busy");
      var name = x.p.id + "-" + x.m.next + "-" + x.m.stat.toLowerCase() + ".png";
      var file = blob && window.File ? new File([blob], name, { type: "image/png" }) : null;
      if (file && navigator.canShare && navigator.canShare({ files: [file] })) return navigator.share({ files: [file], title: x.p.name, text: text }).catch(function () {});
      if (blob) { var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000); }
    }, function () { b.classList.remove("busy"); });
  }, true);

  // Milestones crossed this season: walk the game log forward from the
  // career total before this season, and note the game each one fell in.
  var logs = {};
  function renderRecent() {
    var list = [];
    Object.keys(logs).forEach(function (id) {
      var p = all.filter(function (x) { return x.id === id; })[0], c = totals[id], s = seasonNow[id];
      if (!p || !c || !s) return;
      var games = logs[id].slice().sort(function (a, b) { return String(a.date).localeCompare(String(b.date)); });
      var tn = tonightFor(id);
      if (tn) games.push({ id: tn.id, date: tn.date, opp: tn.opp, oppLogo: tn.oppLogo, atVs: tn.atVs, result: "", score: "", tracked: tn.stats, tonight: tn });
      Object.keys(window.MILESTONES || {}).forEach(function (k) {
        if (isNaN(c[k]) || isNaN(s[k])) return;
        var run = c[k] - s[k];
        games.forEach(function (g) {
          var v = (g.tracked || E.tracked(g.stats))[k]; if (isNaN(v)) return;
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
          var g = x.g, st = g.tracked || E.tracked(g.stats), tm = teamByName(g.opp);
          var oppName = tm ? tm.short : g.opp, oppLogo = tm ? tm.logo : g.oppLogo, where = g.atVs === "@" ? "at" : (g.atVs || "vs");
          var day = new Date(g.date).toLocaleDateString("en-US", { timeZone: "America/New_York", month: "short", day: "numeric" });
          return '<a class="row' + (isMajor(x.stat, x.t, x.p.id) ? " major" : "") + (x.g.tonight ? " tonight" : "") + '" href="player.html?id=' + encodeURIComponent(x.p.id) + '#career">' + T.portrait(x.p.photo, x.p.name) +
            '<span class="name">' + T.esc(x.p.name) + "<small>" + school(x.p) + "</small></span>" +
            "<span>" + badge(x.stat, x.t, x.p.id) + "</span>" +
            '<span><span class="opp-l">' + (oppLogo ? '<img src="' + T.esc(oppLogo) + '" alt="" loading="lazy">' : "") + "<span>" + T.esc(where + " " + oppName) + "</span>" + "</span><small>" + (g.tonight ? (g.tonight.live ? liveDot + " " + T.esc(g.tonight.detail) : "Tonight · Final") : T.esc(day) + (g.result ? " · " + T.esc(g.result) + " " + T.esc(g.score || "") : "")) + "</small></span>" +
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
    // Leaderboard: one row per player. Name and school on the left, the eight stats in aligned columns
    // (on phones the stats drop to a second line under the name, lined up with the sort buttons)
    var head = '<div class="lb-row lb-head"><span class="lb-player">PLAYER</span><span class="lb-stats">' + KEYS.map(function (k) {
      return '<button type="button" class="sort-btn' + (k === state.sort ? " on" : "") + '" data-sort="' + k + '">' + k + (k === state.sort ? " ↓" : "") + "</button>";
    }).join("") + "</span></div>";
    document.getElementById("table").innerHTML = '<div class="lb">' + head + list.map(function (p, i) {
      return '<a class="lb-row" href="player.html?id=' + encodeURIComponent(p.id) + '#career"><span class="lb-player"><span class="lb-rank">' + (i + 1) + "</span>" + T.portrait(p.photo, p.name) +
        '<span class="lb-id"><b>' + T.esc(p.name) + '</b><small class="ms-school">' + school(p) + "</small></span></span>" +
        '<span class="lb-stats">' + KEYS.map(function (k) { var t = title(p, k); return '<span' + (k === state.sort ? ' class="on"' : "") + (t ? ' title="' + T.esc(t) + '"' : "") + ">" + fmt(value(p, k)) + "</span>"; }).join("") + "</span></a>";
    }).join("") + (list.length ? "" : '<p class="empty">No players or schools match that search.</p>') + "</div>";
    document.getElementById("viewNote").textContent = state.view === "totals"
      ? "Career totals across every college season. FG, 3PM and FT are makes."
      : "Best single game in each stat, from every college game log. Hover a number for the game.";
    renderWatch(); renderRecent();
  }

  var timer = null;
  function soon() { clearTimeout(timer); timer = setTimeout(render, 150); }

  function loadHighs() {
    if (highsStarted) return; highsStarted = true;
    E.pool(withId, 4, function (p) { return HIG(p).then(function (h) { highs[p.id] = h; soon(); }); }).then(render);
  }

  render();
  setTimeout(loadTonight, 6000);
  E.pool(withId, 6, function (p) {
    return TOT(p).then(function (t) {
      loadedTotals++;
      var c = E.careerTotals(t); if (c) totals[p.id] = c;
      if (t && t.rows.length) seasonNow[p.id] = E.tracked(t.rows[t.rows.length - 1].stats);
      soon();
      // Pace comes from ESPN's per-game averages (same response, already cached).
      return AVG(p).then(function (avg) {
        var pc = window.MS.pace(avg, t);
        if (!pc) { why[p.name] = "no games logged this season"; return; }
        paces[p.id] = pc;
        logsPending++;
        LOG(p).then(function (gl) { logs[p.id] = (gl && gl.games) || []; }, function () {}).then(function () { logsPending--; soon(); });
        return (LOC[p.id] ? LOC[p.id].upcoming() : (pc.teamId ? Promise.resolve(pc.teamId) : E.teamIdFor(p.school)).then(function (tid) { teamIds[p.id] = tid; return tid; }).then(window.MS.upcoming)).then(function (g) {
          games[p.id] = g; if (!g.length) why[p.name] = "no remaining games on the schedule"; soon();
        });
      }).catch(function (e) { why[p.name] = "projection error: " + (e && e.message); });
    }, function () { loadedTotals++; failed++; failedNames.push(p.name); });
  }).then(function () {
    render();
    loadTonight();
    // Failures stay off the page; they're listed in the console for debugging.
    if (failed && window.console) console.info("ESPN did not return career stats for:", failedNames.join(", "));
    if (window.console && Object.keys(why).length) console.info("Milestone projections skipped:", why);
  });
})();
