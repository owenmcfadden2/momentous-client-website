/*
 * HS Games: schedules and stat lines for the high school clients, one at a time.
 * Data: each player's "statsSheet" in data/players.js (a published Google Sheet CSV,
 * same columns as Jack Bachelor's). Until a sheet is linked the page says so.
 */
(function () {
  var T = window.TP, E = window.ESPN, esc = T.esc;
  // On hsgames.html this runs the whole page. On a profile (player.html?view=log) it only
  // provides window.HSLOG, which draws the game log under the profile banner.
  var PAGE = !window.GAMELOG; // the profile page loads the college game log first
  var main = document.getElementById("main");
  var PLAYERS = T.players().filter(function (p) { return p.level === "High School"; })
    .sort(function (a, b) { return a.name.localeCompare(b.name); });
  var COLS = ["MIN", "PTS", "FG", "3PT", "FT", "REB", "AST", "STL", "BLK", "TO"];
  var SITE = { home: "Home", away: "Away", neutral: "Neutral" };
  var teamIdx = null;

  if (PAGE) T.footer();
  if (PAGE && !PLAYERS.length) { main.innerHTML = '<p class="empty">No high school clients yet.</p>'; return; }

  var idx = Math.max(0, PLAYERS.map(function (p) { return p.id; }).indexOf(new URLSearchParams(location.search).get("player")));
  var norm = function (s) { return String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, ""); };
  function college(name) { var id = teamIdx && teamIdx.byName[norm(name)]; return id ? teamIdx.byId[id] : null; }
  function fmtDate(d) { return new Date(d + "T12:00:00Z").toLocaleDateString("en-US", { timeZone: "UTC", weekday: "short", month: "short", day: "numeric" }); }
  function monthOf(d) { return new Date(d + "T12:00:00Z").toLocaleDateString("en-US", { timeZone: "UTC", month: "long" }); }
  function num(v) { var x = parseFloat(v); return isNaN(x) ? 0 : x; }
  function avg(g, k) { return g.length ? (g.reduce(function (a, x) { return a + num(x.stats[k]); }, 0) / g.length).toFixed(1) : "—"; }
  // Opponent cell text: "at Servite" -> { name: "Servite", site: "away" }
  function opp(g) {
    var t = String(g.opp || "").trim(), site = g.site;
    if (/^vs\.?\s+/i.test(t)) { site = site || "neutral"; t = t.replace(/^vs\.?\s+/i, ""); }
    else if (/^(at|@)\s+/i.test(t)) { site = site || "away"; t = t.replace(/^(at|@)\s+/i, ""); }
    return { name: t, site: SITE[site] ? site : "home" };
  }
  // Same Standout rule as the Gameboard and Client Game Logs
  function pair(v) { var m = String(v == null ? "" : v).match(/^(\d+)-(\d+)$/); return m ? [+m[1], +m[2]] : [0, 0]; }
  function standout(g) {
    if (!g.played || g.dnp) return false;
    var s = g.stats, fg = pair(s.FG), ft = pair(s.FT);
    return num(s.PTS) + 0.8 * num(s.REB) + num(s.AST) + 1.5 * num(s.STL) + 1.5 * num(s.BLK) - 0.3 * (fg[1] - fg[0]) - 0.15 * (ft[1] - ft[0]) - 0.4 * num(s.TO) >= 18;
  }
  var soOnly = false;
  function result(g) {
    var m = String(g.score || "").match(/(\d+)-(\d+)/);
    if (g.result !== "W" && g.result !== "L") return "";
    var a = m ? Math.max(+m[1], +m[2]) : "", b = m ? Math.min(+m[1], +m[2]) : "";
    var sc = m ? " " + (g.result === "W" ? a + "-" + b : b + "-" + a) : "";
    return '<span class="final ' + (g.result === "W" ? "won" : "lost") + '"><b>' + g.result + "</b>" + sc + "</span>";
  }

  // Follow bell: game-day and tip-off alerts for this player (HS stats are entered by hand later)
  var followMsg = "", BELL = '<svg width="18" height="18" viewBox="0 0 24 24" fill="F" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" fill="none"/></svg>';
  function followBell(p) {
    var A = window.MSP_ALERTS; if (!A || !p.id) return "";
    var on = A.isFollowing(p.id);
    return '<button type="button" class="follow-bell' + (on ? " on" : "") + '" id="followBell" aria-pressed="' + on + '" title="' + (on ? "Following: tap to stop" : "Get game-day and tip-off alerts for " + esc(p.name)) + '">' +
      BELL.replace('fill="F"', 'fill="' + (on ? "currentColor" : "none") + '"') + "<span>" + (on ? "Following" : "Follow") + "</span></button>";
  }
  var SHARE_ICON = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M12 3v12M7 8l5-5 5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  var shown = [];
  function shareBtn(i) { return '<button type="button" class="hs-share" data-g="' + i + '" aria-label="Share this game" title="Share">' + SHARE_ICON + "</button>"; }
  function logSections(p) {
    var games = ((window.SHEET && window.SHEET.games[p.id]) || []).slice().sort(function (a, b) { return a.date.localeCompare(b.date); });
    var today = new Date().toISOString().slice(0, 10), lines = games.filter(function (g) { return g.played; }), so = lines.filter(standout), html = "";
    var body = "", lastMonth = null; shown = games;
    games.forEach(function (g) {
      if (soOnly && !standout(g)) return;
      var o = opp(g), on = g.played, up = !on && !g.result && g.date >= today, mo = monthOf(g.date);
      // Type DNP in any stat cell on the sheet to mark a game he didn't play
      var dnp = !!g.dnp, s = standout(g);
      body += '<div class="row' + (s ? " strong" : "") + (up ? " upcoming" : "") + (dnp ? " dnp" : "") + '"><span class="date">' + esc(fmtDate(g.date)) + "</span>" +
        '<span class="opp"><span class="on"><span class="nm">' + esc(o.name) + "</span>" +
          '<small><span class="site">' + SITE[o.site] + "</span></small></span></span>" +
        (dnp ? '<span class="dnp-cell" data-l="" style="grid-column: span ' + COLS.length + '"><span class="dnp-tag">DNP</span><span class="dnp-why">Did not play</span></span>' :
        COLS.map(function (k) { return '<span class="stat' + (k === "PTS" ? " pts" : "") + '">' + (on ? esc(g.stats[k] === "" ? "—" : g.stats[k]) : "") + "</span>"; }).join("")) +
        '<span class="res" data-l="RESULT">' + (result(g) || (up ? '<span class="muted">Upcoming</span>' : "")) + "</span>" + (on && !dnp ? shareBtn(games.indexOf(g)) : "") + "</div>";
    });
    var head = '<div class="row head"><span>DATE</span><span>OPPONENT</span>' + COLS.map(function (k) { return '<span class="stat">' + k + "</span>"; }).join("") + '<span class="res">RESULT</span></div>';
    var filter = '<span class="dateline gl-key"><button type="button" class="so-filter" id="soFilter" aria-pressed="' + soOnly + '" title="' + (soOnly ? "Show every game" : "Show only standout games") + '"><i class="key-strong"></i>Standout games' + (soOnly ? " only" : "") + "</button></span>";
    html += '<section class="section"><div class="bar"><h2>Game log</h2>' + (games.length ? filter : "") + "</div>" + (games.length
      ? (soOnly && !body ? '<p class="empty">No standout games yet this season.</p>' : '<div class="table-scroll"><div class="rows gl hs stack">' + head + body + "</div></div>")
      : '<p class="empty">' + (p.statsSheet ? "Loading schedule..." : "Schedule coming soon.") + "</p>") + "</section>";

    // Standout games as cards, like Client Game Logs
    if (games.length) html += '<section class="section"><div class="bar"><h2>Standout games</h2><span class="dateline"><span>' + so.length + " this season</span></span></div>" + (so.length
      ? '<div class="gl-cards">' + so.slice().reverse().map(function (g) {
          var o = opp(g);
          return '<article class="gl-card">' + shareBtn(games.indexOf(g)) + '<header><span>' + esc(fmtDate(g.date)) + " · " + SITE[o.site] + "</span>" + result(g) + "</header>" +
            '<div class="gl-card-opp"><div><b>' + esc(o.name) + "</b></div></div>" +
            '<div class="gl-card-line">' + ["PTS", "REB", "AST"].map(function (k) { return "<div><b>" + esc(g.stats[k] === "" ? "0" : g.stats[k]) + "</b><small>" + k + "</small></div>"; }).join("") + "</div>" +
            '<div class="gl-card-shoot">' + ["FG", "3PT", "FT"].map(function (k) { return "<span><b>" + esc(g.stats[k] || "—") + "</b> " + k + "</span>"; }).join("") + "</div></article>";
        }).join("") + "</div>"
      : '<p class="empty">No standout games yet this season.</p>') + "</section>";

    return html;
  }
  window.HSLOG = {
    has: function (p) { return !!(p && p.level === "High School" && p.statsSheet); },
    section: function (p, rerender) { embed = { p: p, rerender: rerender }; return '<div class="hs-embed">' + logSections(p) + "</div>"; }
  };
  var embed = null;
  // Buttons inside the embedded log (profile page)
  document.addEventListener("click", function (e) {
    if (PAGE || !embed) return;
    var b = e.target.closest(".hs-embed button"); if (!b) return;
    if (b.id === "soFilter") { soOnly = !soOnly; embed.rerender(); return; }
    if (b.classList.contains("hs-share")) shareGame(shown[Number(b.getAttribute("data-g"))], b, embed.p);
  });
  function render() {
    var p = PLAYERS[idx], games = ((window.SHEET && window.SHEET.games[p.id]) || []).slice().sort(function (a, b) { return a.date.localeCompare(b.date); });
    var done = games.filter(function (g) { return g.played || g.result || g.dnp; }), today = new Date().toISOString().slice(0, 10);
    var w = games.filter(function (g) { return g.result === "W"; }).length, l = games.filter(function (g) { return g.result === "L"; }).length;
    var lines = games.filter(function (g) { return g.played; });
    var cs = p.committed ? college(p.committed) : null;

    var picker = '<div class="controls gl-pick"><div class="datestep"><button type="button" id="glPrev" aria-label="Previous player">‹</button>' +
      '<select id="glPlayer" aria-label="Player">' + PLAYERS.map(function (x, i) { return '<option value="' + i + '"' + (i === idx ? " selected" : "") + ">" + esc(x.name) + "</option>"; }).join("") + "</select>" +
      '<button type="button" id="glNext" aria-label="Next player">›</button></div></div>';
    var html = '<div class="bar page-head"><div><h1>HS Games</h1><div class="dateline"><span>Schedules for our high school clients</span></div></div>' + picker + "</div>";

    var so = lines.filter(standout);
    var prof = p.id && !p.hidden ? "player.html?id=" + encodeURIComponent(p.id) : "";
    var tiles = [["GP", done.length], ["Record", w + l ? w + "-" + l : "—"], ["PPG", avg(lines, "PTS")], ["RPG", avg(lines, "REB")], ["APG", avg(lines, "AST")], ["Standouts", so.length]];
    html += '<section class="gl-hero">' + (p.teamLogo ? '<img class="gl-watermark" src="' + esc(p.teamLogo) + '" alt="">' : "") +
      '<div class="gl-id">' + (prof ? '<a class="gl-face" href="' + prof + '" title="Open client profile">' + T.portrait(p.photo || "", p.name, "lg") + "</a>" : T.portrait(p.photo || "", p.name, "lg")) +
        '<div><div class="p-name"><h1>' + (prof ? '<a class="gl-name" href="' + prof + '" title="Open client profile">' + esc(p.name) + "</a>" : esc(p.name)) + "</h1></div>" + '<div class="p-actions">' + followBell(p) + (prof ? '<a class="log-btn" href="' + prof + '">‹ Profile</a>' : "") + "</div>" +
        (followMsg ? '<p class="follow-msg">' + esc(followMsg) + "</p>" : "") +
        '<div class="gl-team">' + (p.teamLogo ? '<img class="tl" src="' + esc(p.teamLogo) + '" alt="">' : "") + "<span>" + esc(p.school || "") + "</span>" +
          '<span class="yr">' + [p.position, p.height].filter(Boolean).map(esc).join(" · ") + "</span></div>" +
        (p.committed ? '<div class="gl-team hs-commit"><small>Committed</small>' + (cs && cs.logo ? '<img class="tl" src="' + esc(cs.logo) + '" alt="">' : "") + "<span>" + esc(p.committed) + "</span></div>" : "") +
      "</div></div>" +
      '<div class="gl-tiles">' + tiles.map(function (t) { return "<div><small>" + t[0] + "</small><b>" + esc(t[1]) + "</b></div>"; }).join("") + "</div></section>";

    html += logSections(p);
    main.innerHTML = html;
    document.title = p.name + " · HS Games · Momentous Sports Partners";
  }

  // ---- Share one HS game as a picture, same look as the Gameboard card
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
  function drawGame(p, g) {
    var W = 1080, H = 1350, SF = '-apple-system, BlinkMacSystemFont, "Helvetica Neue", Arial, sans-serif', MONO = '"JetBrains Mono", ui-monospace, Menlo, monospace';
    var cv = document.createElement("canvas"); cv.width = W; cv.height = H; var c = cv.getContext("2d");
    var o = opp(g), val = function (k) { var v = g.stats[k]; return v == null || v === "" ? "—" : String(v); };
    return Promise.all([loadImg(new URL("assets/logo.png", location.href).href), loadImg(p.photo), loadImg(p.teamLogo)]).then(function (im) {
      c.fillStyle = "#000"; c.fillRect(0, 0, W, H);
      c.fillStyle = "#16161e"; rr(c, 48, 170, W - 96, H - 290, 36); c.fill(); c.strokeStyle = "#303037"; c.lineWidth = 2; c.stroke();
      if (im[2]) { c.save(); c.globalAlpha = .07; var wk = 380 / Math.max(im[2].width, im[2].height); c.drawImage(im[2], W - 96 - im[2].width * wk + 20, 150, im[2].width * wk, im[2].height * wk); c.restore(); }
      if (im[0]) { var lh = 74, lw = im[0].width * lh / im[0].height; c.drawImage(im[0], 60, 54, lw, lh); }
      c.textAlign = "right"; c.fillStyle = "#aaaab0"; c.font = "700 26px " + MONO;
      c.fillText(new Date(g.date + "T12:00:00Z").toLocaleDateString("en-US", { timeZone: "UTC", weekday: "short", month: "short", day: "numeric", year: "numeric" }).toUpperCase(), W - 60, 102); c.textAlign = "left";
      var px = 96, py = 222, ps = 170;
      c.save(); c.beginPath(); c.arc(px + ps / 2, py + ps / 2, ps / 2, 0, Math.PI * 2); c.closePath(); c.fillStyle = "#22222c"; c.fill(); c.clip();
      if (im[1]) { var r = Math.max(ps / im[1].width, ps / im[1].height); c.drawImage(im[1], px + (ps - im[1].width * r) / 2, py, im[1].width * r, im[1].height * r); }
      else { c.fillStyle = "#fff"; c.font = "700 64px " + SF; c.textAlign = "center"; c.fillText(p.name.split(" ").map(function (w) { return w[0]; }).join("").slice(0, 2), px + ps / 2, py + ps / 2 + 22); c.textAlign = "left"; }
      c.restore(); c.strokeStyle = "#fff"; c.lineWidth = 4; c.beginPath(); c.arc(px + ps / 2, py + ps / 2, ps / 2, 0, Math.PI * 2); c.stroke();
      var tx = px + ps + 40, tw = W - 96 - tx;
      c.fillStyle = "#fff"; c.font = "800 62px " + SF; c.fillText(fit(c, p.name, tw), tx, py + 70);
      if (im[2]) c.drawImage(im[2], tx, py + 92, 40, 40);
      c.fillStyle = "#bbbbbb"; c.font = "600 36px " + SF; c.fillText(fit(c, p.school || "", tw - 52), tx + (im[2] ? 52 : 0), py + 126);
      var tags = [["HIGH SCHOOL", "#2a2a36", "#fff"]].concat(standout(g) ? [["STANDOUT", "#a8961c", "#000"]] : []), tgx = tx;
      c.font = "700 24px " + MONO;
      tags.forEach(function (t) { var w2 = c.measureText(t[0]).width + 36; c.fillStyle = t[1]; rr(c, tgx, py + 150, w2, 44, 22); c.fill(); c.fillStyle = t[2]; c.fillText(t[0], tgx + 18, py + 181); tgx += w2 + 12; });
      // matchup + result
      var my = 470; c.fillStyle = "#22222c"; rr(c, 96, my, W - 192, 200, 24); c.fill();
      c.fillStyle = "#aaaab0"; c.font = "700 26px " + MONO; c.fillText(o.site === "away" ? "AT" : "VS", 130, my + 64);
      c.fillStyle = "#fff"; c.font = "800 48px " + SF; c.fillText(fit(c, o.name, 520), 130, my + 124);
      c.fillStyle = "#aaaab0"; c.font = "600 28px " + SF; c.fillText(SITE[o.site] || "", 130, my + 166);
      var m = String(g.score || "").match(/(\d+)-(\d+)/);
      if (g.result === "W" || g.result === "L") {
        var a = m ? Math.max(+m[1], +m[2]) : "", b = m ? Math.min(+m[1], +m[2]) : "";
        c.textAlign = "right"; c.fillStyle = g.result === "W" ? "#3fbf6f" : "#e5484d"; c.font = "800 64px " + SF;
        c.fillText(g.result + (m ? " " + (g.result === "W" ? a + "-" + b : b + "-" + a) : ""), W - 126, my + 110);
        c.fillStyle = "#aaaab0"; c.font = "700 24px " + MONO; c.fillText("FINAL", W - 126, my + 150); c.textAlign = "left";
      }
      // stats
      var bw = (W - 192) / 3;
      [["PTS"], ["REB"], ["AST"]].forEach(function (k, i) {
        var bx = 96 + i * bw, by = 720;
        c.fillStyle = "#1c1c25"; rr(c, bx + (i ? 10 : 0), by, bw - 10, 210, 22); c.fill();
        c.fillStyle = "#aaaab0"; c.font = "700 26px " + MONO; c.fillText(k[0], bx + 34, by + 54);
        c.fillStyle = "#fff"; c.font = "800 104px " + SF; c.fillText(val(k[0]), bx + 30, by + 166);
      });
      var small = ["MIN", "FG", "3PT", "FT", "STL", "BLK", "TO"], sw = (W - 192) / 4;
      small.forEach(function (k, i) {
        var sx = 96 + (i % 4) * sw, sy = 980 + Math.floor(i / 4) * 120;
        c.fillStyle = "#aaaab0"; c.font = "700 24px " + MONO; c.fillText(k === "TO" ? "TOV" : k === "3PT" ? "3PM" : k, sx + 8, sy + 30);
        c.fillStyle = "#fff"; c.font = "700 46px " + SF; c.fillText(val(k), sx + 8, sy + 86);
      });
      c.fillStyle = "#aaaab0"; c.font = "700 24px " + MONO; c.textAlign = "center"; c.fillText("MOMENTOUS SPORTS PARTNERS", W / 2, H - 60); c.textAlign = "left";
      return new Promise(function (ok) { cv.toBlob(function (b) { ok(b); }, "image/png"); });
    });
  }
  function shareGame(g, btn, who) {
    var p = who || PLAYERS[idx]; if (!g || !p) return;
    var o = opp(g), text = p.name + ": " + ["PTS", "REB", "AST"].map(function (k) { return (g.stats[k] || "0") + " " + k; }).join(", ") + (o.site === "away" ? " at " : " vs ") + o.name;
    btn.classList.add("busy");
    drawGame(p, g).then(function (blob) {
      btn.classList.remove("busy");
      var name = p.id + "-" + g.date + ".png";
      var file = blob && window.File ? new File([blob], name, { type: "image/png" }) : null;
      if (file && navigator.canShare && navigator.canShare({ files: [file] })) return navigator.share({ files: [file], title: p.name, text: text }).catch(function () {});
      if (blob) { var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000); }
    }, function () { btn.classList.remove("busy"); });
  }
  function go(i) {
    followMsg = "";
    idx = (i + PLAYERS.length) % PLAYERS.length;
    var u = new URL(location.href); u.searchParams.set("player", PLAYERS[idx].id); history.replaceState(null, "", u.href);
    render();
  }
  if (!PAGE) return;
  main.addEventListener("click", function (e) {
    var b = e.target.closest("button"); if (!b) return;
    if (b.id === "followBell") {
      var A = window.MSP_ALERTS, p = PLAYERS[idx], on = !A.isFollowing(p.id);
      b.disabled = true;
      A.follow(p.id, on).then(function () {
        followMsg = on ? "Following " + p.name + ". You'll get a game-day alert and a tip-off alert for " + p.name.split(" ")[0] + " on this device. HS stats and scores won't come in until they're updated by hand after the game." : "Stopped following " + p.name + ".";
      }, function (err) { followMsg = err.message; }).then(render);
      return;
    }
    if (b.id === "soFilter") { soOnly = !soOnly; render(); return; }
    if (b.classList.contains("hs-share")) { shareGame(shown[Number(b.getAttribute("data-g"))], b); return; }
    if (b.id === "glPrev") go(idx - 1);
    if (b.id === "glNext") go(idx + 1);
  });
  main.addEventListener("change", function (e) { if (e.target.id === "glPlayer") go(Number(e.target.value)); });
  document.addEventListener("keydown", function (e) {
    if (e.target.closest && e.target.closest("input, select, textarea")) return;
    if (e.key === "ArrowLeft") go(idx - 1);
    if (e.key === "ArrowRight") go(idx + 1);
  });

  if (E && E.teamIndex) E.teamIndex().then(function (m) { teamIdx = m; render(); }, function () {});
  if (window.SHEET) window.SHEET.ready.then(render);
  render();
})();
