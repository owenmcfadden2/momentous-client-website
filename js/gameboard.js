/*
 * Gameboard: daily scoreboard and stat leaders for every Momentous client.
 * Ported from Momentous-Gameboard.html. Uses the roster in data/players.js
 * (hidden players included, since the Gameboard tracks every client).
 */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var T = window.TP;
  var esc = T.esc;
  var norm = function (s) { return String(s == null ? "" : s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]/g, ""); };
  var pacificDate = function () { return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date()); };
  var ARCH = window.GAMEBOARD_ARCHIVE || { date: "", rows: [] };
  var labels = ["MIN", "PTS", "FG", "3PT", "FT", "REB", "AST", "STL", "BLK", "TO", "PF", "OREB", "DREB"];
  // Gameday columns: [header, index into labels]
  var COLS = [["MIN", 0], ["PTS", 1], ["FG", 2], ["3PM", 3], ["FT", 4], ["REB", 5], ["AST", 6], ["STL", 7], ["BLK", 8], ["TOV", 9], ["PF", 10], ["+/-", 13]];
  var PM = 13; // +/- is worked out from the play-by-play (who was on the floor for each point), slot 13 of a line
  var MANUAL = window.MANUAL_SCHEDULES || {};
  // Tip times in the viewer's own time zone (7:00 PM PST for the West Coast, 10:00 PM EST in the East)
  var etTime = function (iso) { var d = new Date(iso); return isNaN(d) ? "" : d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZoneName: "short" }); };
  var roster = ((window.PORTAL && window.PORTAL.players) || []).map(function (p) {
    var hs = p.level === "High School";
    return { slug: p.id, name: p.name, aka: p.aka || [], team: p.school, year: p.year, id: p.espnId || "", face: p.photo || "", hidden: !!p.hidden, hs: hs, grp: hs ? 1 : 0, teamLogo: p.teamLogo || "" };
  });
  // Watchlist players (data/watchlist.js): followed like clients but always listed last, and never
  // counted as clients (no standout rail, PDF, profiles). Their school comes from their ESPN page.
  var WATCH = ((window.WATCHLIST && window.WATCHLIST.players) || []).filter(function (w) { return w.espnId; }).map(function (w) {
    return { slug: "wl-" + w.id, name: w.name, aka: [], team: "", teamId: "", year: "", id: String(w.espnId), hidden: false, watch: true, grp: 2, href: "watchlist.html#" + encodeURIComponent(w.id),
      face: "https://a.espncdn.com/i/headshots/mens-college-basketball/players/full/" + w.espnId + ".png" };
  });
  roster = roster.concat(WATCH);
  var watchReady = !WATCH.length || !window.ESPN ? Promise.resolve() : Promise.race([
    Promise.all(WATCH.map(function (p) {
      return window.ESPN.bio(p.id).then(function (b) { p.team = b.team || ""; p.teamId = String(b.teamId || ""); p.teamLogo = b.teamLogo || ""; if (b.name) p.name = b.name; if (b.headshot) p.face = b.headshot; }, function () {});
    })),
    new Promise(function (ok) { setTimeout(ok, 6000); })
  ]);
  // Profile link: client profile, or the player's spot on the Watchlist
  function profHref(p) { return p.href || "player.html?id=" + encodeURIComponent(p.slug); }
  function onTeam(t, p) { return p.watch ? !!p.teamId && String(t.team.id) === p.teamId : matches(t.team, p.team); }
  var games = [], lines = [], filter = "", version = 0, loading = false, expanded = {}, boxes = {};
  var byName = {}; roster.forEach(function (p) { [p.name].concat(p.aka).forEach(function (n) { byName[norm(n)] = p; }); });
  function sameName(a, p) { var n = norm(a.athlete.displayName); return n === norm(p.name) || p.aka.some(function (k) { return norm(k) === n; }); }
  // Remember an ESPN id found by name so profile pages can use it too.
  function learnId(p, id) {
    if (p.id || !id) return; p.id = String(id);
    try { var m = JSON.parse(localStorage.getItem("espn:learnedIds") || "{}"); m[p.slug] = p.id; localStorage.setItem("espn:learnedIds", JSON.stringify(m)); } catch (e) {}
  }
  function teamLogo(name, logo) { return logo || schoolLogos[name] || (logoIds[name] ? "https://a.espncdn.com/i/teamlogos/ncaa/500/" + logoIds[name] + ".png" : ""); }
  // Client's team score first: { won, text: "126-65" }, shown as "W 126-65" / "L 67-88".
  function finalText(us, them) {
    var a = Number(us), b = Number(them); if (!isFinite(a) || !isFinite(b)) return null;
    return { text: a + "-" + b, won: a > b };
  }
  var SITE = { home: "H", away: "A", neutral: "N" };
  var aliases = { "Miami": ["Miami (FL)"], "Saint Mary's": ["Saint Mary's (CA)", "St. Mary's"], "UC San Diego": ["UCSD"], "Charleston": ["College of Charleston"], "UConn": ["Connecticut"], "Mississippi State": ["Mississippi St."] };
  var logoIds = { "Providence": 2507, "Rhode Island": 227, "UCLA": 26, "Gonzaga": 2250, "Louisville": 97, "Michigan": 130, "Belmont": 2057, "Boise State": 68, "USC": 30, "Oregon": 2483, "Wake Forest": 154, "Dayton": 2168, "Colorado": 38, "Troy": 2653, "Western Michigan": 2711, "North Carolina": 153, "Miami (FL)": 2390, "Boston College": 103, "Bowling Green": 189, "Colorado State": 36, "Delaware": 48, "Denver": 2172, "Detroit Mercy": 2174, "Drexel": 2182, "Florida Atlantic": 2226, "Florida State": 52, "George Washington": 45, "Grand Canyon": 2253, "Houston Christian": 2277, "La Salle": 2325, "Long Island": 112358, "McNeese": 2377, "Middle Tennessee": 2393, "Northern Kentucky": 94, "Oklahoma State": 197, "SIU Edwardsville": 2565, "San Jose State": 23, "Santa Clara": 2541, "Seattle": 2547, "St. Bonaventure": 179, "St. Mary's": 2608, "Stetson": 56, "UAB": 5, "UC Irvine": 300, "UCSD": 28, "UMass Lowell": 2349, "Wichita State": 2724, "Yale": 43, "St. John's": 2599 };
  var schoolLogos = { "Washburn": "https://wusports.com/images/logos/site/site.png", "Missouri Western State": "https://gogriffons.com/images/logos/site/site.png" };

  function matches(team, teamName) {
    var keys = [teamName].concat(aliases[teamName] || []).map(norm);
    return [team.location, team.displayName, team.shortDisplayName].some(function (x) { return keys.indexOf(norm(x)) !== -1; });
  }
  // "BC leads 54-43" / "GW leads 50-41" / "Tied 40-40": who is ahead, leader's score first
  function liveLead(x) {
    var L = x.live, a = Number(L.us), b = Number(L.them);
    var us = L.usAb || x.p.team, them = L.themAb || oppName(x);
    if (!isFinite(a) || !isFinite(b)) return { who: "", text: L.us + "-" + L.them, score: L.us + "-" + L.them, ahead: 0 };
    if (a === b) return { who: "Tied", text: "Tied " + a + "-" + b, score: a + "-" + b, ahead: 0 };
    var up = a > b;
    return { who: (up ? us : them) + " leads", text: (up ? us : them) + " leads " + Math.max(a, b) + "-" + Math.min(a, b), score: Math.max(a, b) + "-" + Math.min(a, b), ahead: up ? 1 : -1 };
  }
  function points(x) { return isFinite(parseFloat(x.stats[1])) ? Number(x.stats[1]) : -1; }

  function fromReport() {
    var map = {}; lines = [];
    ARCH.rows.forEach(function (r) {
      var name = r[0], team = r[1], opp = r[2], rest = r.slice(3);
      var p = byName[norm(name)]; if (!p) return;
      var other = opp.replace(/^@ /, "").replace(/ \((N|DII)\)$/, "");
      var result = rest[10].match(/^(\d+)-(\d+) (.+)$/); if (!result) return;
      var won = norm(result[3]) === norm(team) || (team === "Miami (FL)" && result[3] === "Miami");
      var key = [team, other].sort().join("|");
      if (!map[key]) map[key] = { id: key, status: "Final", teams: [{ name: team, score: result[won ? 1 : 2] }, { name: other, score: result[won ? 2 : 1] }] };
      lines.push({ p: p, game: key, status: rest[0] === "DNP" ? "DNP" : "Final", stats: rest.slice(0, 10), opp: other,
        logo: teamLogo(team), final: finalText(result[won ? 1 : 2], result[won ? 2 : 1]),
        site: /^@ /.test(opp) ? "A" : / \(N\)$/.test(opp) ? "N" : "H" });
    });
    games = Object.keys(map).map(function (k) { return map[k]; });
    var best = function (g) { return Math.max.apply(null, lines.filter(function (x) { return x.game === g.id; }).map(points).concat(-1)); };
    games.sort(function (a, b) { return best(b) - best(a); });
  }

  // Live games first, then upcoming, then finals; each group by tip time
  function isPre(g) { return g.teams.every(function (t) { return t.score === "—" || t.score === "" || t.score == null; }); }
  function stage(g) { return g.status === "Final" || g.status === "Ended" ? 2 : isPre(g) ? 1 : 0; }
  function tipAt(g) { var t = Date.parse(g.start || ""); return isNaN(t) ? Infinity : t; }
  function byStage(a, b) { return stage(a) - stage(b) || tipAt(a) - tipAt(b); }
  // Where to watch: the TV or streaming networks listed for the game ("ESPN2", "ESPN+", "Fox")
  function networks(c) {
    var out = [];
    (c.broadcasts || []).forEach(function (b) { (b.names || []).forEach(function (n) { if (n && out.indexOf(n) === -1) out.push(n); }); });
    (c.geoBroadcasts || []).forEach(function (b) { var n = b.media && b.media.shortName; if (n && out.indexOf(n) === -1) out.push(n); });
    return out.slice(0, 3).join(" / ");
  }
  var TV_ICON = '<svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true"><rect x="2" y="5" width="20" height="13" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8 21h8" stroke="currentColor" stroke-width="2"/></svg>';
  function gameTv(x) { var g = games.filter(function (y) { return y.id === x.game; })[0]; return g && g.tv || ""; }
  function tvTag(tv) { return tv ? '<span class="tv-tag" title="Where to watch">' + TV_ICON + esc(tv) + "</span>" : ""; }
  // On-court +/-: start from the starters, follow every "X subbing in/out", and credit each scoring
  // change to the five on the floor. Returns { athleteId: number } or null when the game has no subs logged.
  function plusMinus(s) {
    var box = s.boxscore && s.boxscore.players, plays = s.plays || [];
    if (!box || !box.length || !plays.some(function (p) { return / subbing (in|out) for /.test(p.text || ""); })) return null;
    var comp = s.header && s.header.competitions && s.header.competitions[0], home = null;
    ((comp && comp.competitors) || []).forEach(function (c) { if (c.homeAway === "home") home = String(c.id); });
    if (!home) return null;
    var who = {}, on = {}, pm = {};
    box.forEach(function (tb) {
      var t = String(tb.team.id); on[t] = {};
      (tb.statistics || []).forEach(function (g) { (g.athletes || []).forEach(function (a) { who[a.athlete.displayName] = { id: a.athlete.id, t: t }; pm[a.athlete.id] = 0; if (a.starter) on[t][a.athlete.id] = 1; }); });
    });
    var lh = 0, la = 0;
    plays.forEach(function (p) {
      var h = Number(p.homeScore), a = Number(p.awayScore);
      if (isFinite(h) && isFinite(a) && (h !== lh || a !== la)) {
        Object.keys(on).forEach(function (t) { var d = t === home ? (h - lh) - (a - la) : (a - la) - (h - lh); Object.keys(on[t]).forEach(function (id) { pm[id] += d; }); });
        lh = h; la = a;
      }
      var m = /^(.*) subbing (in|out) for /.exec(p.text || "");
      if (m && who[m[1]]) { var w = who[m[1]]; if (m[2] === "in") on[w.t][w.id] = 1; else delete on[w.t][w.id]; }
    });
    var now = {}; Object.keys(on).forEach(function (t) { Object.keys(on[t]).forEach(function (id) { now[id] = 1; }); });
    pm.__on = now; // who is on the floor as of the last logged play
    return pm;
  }
  // Clients first, then HS players, then the Watchlist, whatever the tip times
  function grpOf(p) { return (p && p.grp) || 0; }
  function render() {
    var gGrp = {}; lines.forEach(function (x) { var r = grpOf(x.p); if (gGrp[x.game] == null || r < gGrp[x.game]) gGrp[x.game] = r; });
    games.sort(function (a, b) { return (gGrp[a.id] || 0) - (gGrp[b.id] || 0) || byStage(a, b); });
    var gameRank = {}; games.forEach(function (g, i) { gameRank[g.id] = i; });
    $("games").innerHTML = games.map(function (g, i) {
      var final = g.status === "Final";
      var pre = g.teams.every(function (t) { return t.score === "—" || t.score === "" || t.score == null; });
      var scores = g.teams.map(function (t) { return Number(t.score); });
      var label = final ? "Final" : g.status;
      var rows = g.teams.map(function (t, k) {
        var logo = t.logo || schoolLogos[t.name] || (logoIds[t.name] ? "https://a.espncdn.com/i/teamlogos/ncaa/500/" + logoIds[t.name] + ".png" : "");
        var abbr = t.name.split(" ").map(function (w) { return w[0]; }).slice(0, 3).join("");
        var slot = '<span class="logo-slot">' + esc(abbr) + (logo ? '<img src="' + esc(logo) + '" width="28" height="28" loading="lazy" alt="" onerror="this.remove()">' : "") + "</span>";
        var other = scores[1 - k];
        var cls = pre ? "even" : final ? (scores[k] > other ? "win" : scores[k] < other ? "" : "even") : "even";
        return '<span class="team ' + cls + '">' + slot + '<span class="nm">' + esc(t.name) + '</span><span class="pts">' + (pre ? "" : esc(t.score)) + "</span></span>";
      }).join("");
      return '<button type="button" class="tile-game" data-game="' + i + '" aria-pressed="' + (filter === g.id) + '">' +
        '<span class="status"><span class="' + (final || pre ? "" : "live") + '">' + esc(label) + "</span>" + (pre ? "<span>Upcoming</span>" : final ? "<span></span>" : '<span class="live-badge"><i></i>Live</span>') + "</span>" +
        rows + (!final && g.tv ? '<span class="tile-tv">' + tvTag(g.tv) + "</span>" : "") + "</button>";
    }).join("");
    $("boxscore").innerHTML = filter ? boxScore(games.filter(function (g) { return g.id === filter; })[0]) : "";
    var list = lines.slice() // opening a box score no longer narrows the player list
      .sort(function (a, b) { var ra = gameRank[a.game], rb = gameRank[b.game]; return grpOf(a.p) - grpOf(b.p) || (ra == null ? 999 : ra) - (rb == null ? 999 : rb) || String(a.p.team).localeCompare(String(b.p.team)) || a.p.name.localeCompare(b.p.name); });
    var n = games.length;
    $("counts").textContent = list.length + " player" + (list.length === 1 ? "" : "s") + " · " + n + " matchup" + (n === 1 ? "" : "s");
    var head = '<div class="row head"><span></span><span>PLAYER</span><span class="school">OPPONENT</span>' +
      COLS.map(function (c) { return '<span class="stat">' + c[0] + "</span>"; }).join("") + '<span class="final">SCORE</span></div>';
    loadHighs();
    $("standouts").innerHTML = standouts(list);
    var day = $("date").value, isToday = day === pacificDate();
    var emptyMsg = loading ? '<div class="empty-state"><b>Loading games…</b></div>'
      : !games.length ? '<div class="empty-state"><b>' + (isToday ? "No games today" : "No client games on this date") + "</b><span>Use the arrows to check another day.</span></div>" : "";
    liveIds = {}; games.forEach(function (g) { var pre = g.teams.every(function (t) { return t.score === "—" || t.score === "" || t.score == null; }); if (g.status !== "Final" && !pre && !g.manual) liveIds[g.id] = 1; });
    shown = list;
    if (SLIM) { paintTonight(list, emptyMsg); return; }
    if (!list.length) { $("leaderboard").innerHTML = emptyMsg; cardCache = {}; return; }
    paintCards(head, list);
  }

  // ---- Tonight page: one slim row per client, live first, built to glance at
  var SLIM = document.body.classList.contains("tonight");
  function paintTonight(list, emptyMsg) {
    var live = 0, done = 0, next = null;
    list.forEach(function (x) {
      if (x.final) done++; else if (x.live || liveIds[x.game]) live++;
      else { var g = games.filter(function (gg) { return gg.id === x.game; })[0], t = g && Date.parse(g.start || ""); if (t && (!next || t < next)) next = t; }
    });
    var sum = !list.length ? "" : [live ? live + " live" : "", done ? done + " final" : "",
      next ? "next tip " + new Date(next).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }) : ""].filter(Boolean).join(" · ");
    $("tnSum").textContent = sum;
    $("tnUpdated").textContent = loading ? "" : "Updated " + new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
    if (!list.length) { $("leaderboard").innerHTML = emptyMsg; return; }
    $("leaderboard").innerHTML = '<div class="tn-list">' + list.map(function (x) {
      var flags = careerFlags(x), byCol = {}; flags.forEach(function (f) { byCol[f.col] = f; });
      var isLive = !x.final && (x.live || liveIds[x.game]), played = points(x) >= 0;
      var g = games.filter(function (gg) { return gg.id === x.game; })[0];
      var right = x.final ? '<span class="tn-score ' + (x.final.won ? "won" : "lost") + '"><b>' + (x.final.won ? "W" : "L") + " " + esc(x.final.text) + "</b><small>Final</small></span>"
        : x.live ? '<span class="tn-score live' + (liveLead(x).ahead > 0 ? " up" : liveLead(x).ahead < 0 ? " down" : " tie") + '"><em>' + esc(liveLead(x).who) + "</em><b>" + esc(liveLead(x).score) + '</b><small><i></i>' + esc(x.live.detail.replace(/\s+-\s+/, " ")) + "</small></span>"
        : '<span class="tn-score"><b class="tip">' + esc(g && g.start ? etTime(g.start).replace(/ [A-Z]{2,4}$/, "") : String(x.status).replace(/^Tips /, "")) + "</b><small>" + (isLive ? "Live" : g && g.tv ? esc(g.tv) : "Tip") + "</small></span>";
      var stat = function (k, label) { var f = byCol[k]; return "<span" + (f ? ' class="ch"' : "") + "><b>" + esc(x.stats[k] == null ? "—" : x.stats[k]) + "</b> " + label + (f ? " <em>CH</em>" : "") + "</span>"; };
      var line = x.status === "DNP" ? '<span class="tn-dnp">Did not play</span>'
        : played ? stat(1, "PTS") + stat(5, "REB") + stat(6, "AST") + (standout(x) ? '<span class="tn-so">Standout</span>' : "")
        : '<span class="tn-wait">' + esc(isLive ? "Hasn't checked in yet" : x.status.indexOf("Final") === 0 ? x.status : "Stats at tip-off") + "</span>";
      return '<a class="tn-row' + (isLive ? " is-live" + (x.live && liveLead(x).ahead > 0 ? " up" : x.live && liveLead(x).ahead < 0 ? " down" : x.live ? " tie" : "") : "") + '" href="' + (x.p.hidden ? "#" : profHref(x.p)) + '">' +
        T.portrait(x.p.face, x.p.name) +
        '<span class="tn-mid"><span class="tn-name">' + esc(x.p.name) + "</span>" +
        '<span class="tn-opp">' + (x.logo ? '<img src="' + esc(x.logo) + '" alt="" width="14" height="14" onerror="this.remove()">' : "") + esc(x.p.team) + " " + (x.site === "A" ? "at" : "vs") + " " + esc(oppName(x)) + "</span>" +
        '<span class="tn-line">' + line + "</span></span>" + right + "</a>";
    }).join("") + "</div>";
  }

  // ---- Player cards. Only cards whose numbers changed are redrawn, so live updates don't flicker
  var liveIds = {}, shown = [], cardCache = {};
  var SHARE_ICON = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12"/><path d="m7 8 5-5 5 5"/><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg>';
  function paintCards(head, list) {
    var box = $("leaderboard"), wrap = box.querySelector(".rows.gb");
    var keys = list.map(function (x) { return x.p.slug + "@" + x.game; });
    var htmls = list.map(cardHtml);
    var same = wrap && wrap.getAttribute("data-keys") === keys.join(",");
    if (!same) {
      box.innerHTML = '<div class="rows gb stack" data-keys="' + esc(keys.join(",")) + '">' + head + htmls.join("") + "</div>";
    } else {
      keys.forEach(function (k, i) {
        if (cardCache[k] === htmls[i]) return;
        var old = wrap.querySelector('.play-row[data-line="' + cssEsc(k) + '"]'); if (!old) return;
        var next = old.nextElementSibling && old.nextElementSibling.classList.contains("plays") ? old.nextElementSibling : null;
        var t = document.createElement("template"); t.innerHTML = htmls[i];
        if (next) next.remove();
        var nodes = [].slice.call(t.content.childNodes);
        old.replaceWith.apply(old, nodes);
        if (nodes[0] && nodes[0].classList) { nodes[0].classList.add("bumped"); setTimeout(function () { nodes[0].classList.remove("bumped"); }, 1300); }
      });
    }
    cardCache = {}; keys.forEach(function (k, i) { cardCache[k] = htmls[i]; });
  }
  function cssEsc(v) { return window.CSS && CSS.escape ? CSS.escape(v) : String(v).replace(/["\\]/g, "\\$&"); }
  // The school's main color from the saved team list (or the live feed), for the strip on each card
  function teamColor(x) {
    var col = x.color || (T.teamOf ? T.teamOf(x.p).color : "") || "";
    col = String(col).replace(/^#/, "");
    if (!/^[0-9a-f]{6}$/i.test(col)) return "";
    var n = parseInt(col, 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    if (r + g + b < 60) return "8a8a95"; // near-black teams get grey so the strip still shows on the dark card
    if (.299 * r + .587 * g + .114 * b < 80) { // dark navy and the like: lighten so it reads on the dark card
      var up = function (v) { return Math.round(v + (255 - v) * .35).toString(16).padStart(2, "0"); }; return up(r) + up(g) + up(b);
    }
    return col;
  }
  // Offensive / defensive split, shown small under the REB number
  // Starter: from the box score, or for sheet-only clients (Jack Bachelor) when he has started every saved game this season
  function isStarter(x) {
    if (x.starter) return true;
    if (points(x) < 0) return false;
    var h = window.HISTORY && window.HISTORY[x.p.slug], sn = h && h.seasons[h.seasons.length - 1];
    return !!(sn && sn.games.length && sn.games.every(function (g) { return g[3]; }));
  }
  function rebSplit(x) {
    var o = x.stats && x.stats[11], d = x.stats && x.stats[12];
    if (points(x) < 0 || o == null || d == null || o === "—" || d === "—") return "";
    return '<small class="reb-split">' + esc(o) + " OR · " + esc(d) + " DR</small>";
  }
  function cardHtml(x) {
      var key = x.p.slug + "@" + x.game, open = !!expanded[key];
      var flags = careerFlags(x), byCol = {}; flags.forEach(function (f) { byCol[f.col] = f; });
      var strong = standout(x), tc = teamColor(x), pf = Number(x.stats && x.stats[10]), fouls = x.live && pf >= 4 ? (pf >= 5 ? "Fouled out" : "4 fouls") : "";
      return '<div class="row play-row' + (open ? " open" : "") + (strong ? " strong" : "") + (strong && elite(x) ? " elite" : "") + (tc ? " tc" : "") + (fouls ? " foul-trouble" : "") + (x.onCourt ? " on-court" : "") + '"' + (tc ? ' style="--tc:#' + esc(tc) + '"' : "") + ' role="button" tabindex="0" aria-expanded="' + open + '" data-line="' + esc(key) + '">' +
        T.portrait(x.p.face, x.p.name) +
        '<span class="name"><span class="nm">' + (x.p.hidden ? esc(x.p.name) : '<a href="' + esc(profHref(x.p)) + '">' + esc(x.p.name) + "</a>") + (isStarter(x) ? '<span class="starter-tag" title="Starter">S</span>' : "") + "</span>" +
        "<small>" + (x.logo ? '<img class="tl" src="' + esc(x.logo) + '" width="16" height="16" alt="" onerror="this.remove()">' : "") + '<span class="tm">' + esc(x.p.team) + '</span><span class="dot">·</span>' + (x.live || liveIds[x.game] ? '<span class="live-badge"><i></i>Live</span>' : '<span class="st">' + esc(x.status) + "</span>") + "</small>" +
        (x.onCourt ? '<span class="oc-tag" title="On the court right now"><i></i>On court</span>' : "") + (strong || fouls || x.p.grp ? '<span class="row-tags">' + (x.p.grp ? '<span class="pill grp">' + (x.p.watch ? "Watchlist" : "HS") + "</span>" : "") + (strong ? '<span class="pill so">Standout</span>' : "") + (fouls ? '<span class="pill foul" title="Personal fouls">' + fouls + "</span>" : "") + "</span>" : "") +
        "</span>" +
        (function () { var oi = oppInfo(oppName(x)); return '<span class="school opp-cell"><span class="opp-nm" title="' + esc(oppName(x)) + '">' + (oi && oi.logo ? '<img class="ol" src="' + esc(oi.logo) + '" alt="" loading="lazy">' : "") + esc(oppName(x)) + "</span>" + "<small>" +
          (oi && oi.conf ? (oi.conf.logo ? '<img class="cl" src="' + esc(oi.conf.logo) + '" alt="" title="' + esc(oi.conf.label) + '">' : "") + '<span class="cn">' + esc(oi.conf.label) + "</span>" : "") +
          (x.site ? '<span class="site">(' + x.site + ")</span>" : ""); })() + '<span class="chev" aria-hidden="true">' + (open ? "▴" : "▾") + "</span></small></span>" +
(x.ext ? '<span class="dnp-cell ext-cell" data-l="" style="grid-column: span ' + COLS.length + '"><span class="ext-why">' + esc(x.ext.text) + "</span>" + (x.ext.link ? '<a class="ext-link" href="' + esc(x.ext.link) + '" target="_blank" rel="noopener">' + esc(x.ext.label) + " ↗</a>" : "") + "</span>" :
 x.status === "DNP" ? '<span class="dnp-cell" data-l="" style="grid-column: span ' + COLS.length + '"><span class="dnp-tag">DNP</span><span class="dnp-why">Did not play</span></span>' :
        COLS.map(function (c) {
          var k = c[1], f = byCol[k];
          var pmv = k === PM && points(x) >= 0 ? Number(x.stats[k]) : NaN;
          return '<span class="stat' + (c[0] === "PTS" ? " pts" : "") + (k === PM ? " pm" + (pmv > 0 ? " pm-pos" : pmv < 0 ? " pm-neg" : "") : "") + (f ? " ch-cell" : "") + (fouls && k === 10 ? " foul-cell" : "") + '"' + (f ? ' title="' + (f.tie ? "Ties" : "New") + " career high in " + f.stat + " (previous best " + f.prior + ')"' : "") + ">" +
            (k === 5 && rebSplit(x) ? '<span class="reb-n">' : "") +
            (f ? '<span class="ch-box">' : "") + esc(points(x) >= 0 ? (x.stats[k] == null ? "—" : x.stats[k]) : "—") + (f ? '<sup class="ch-mark">' + (f.tie ? "=" : "CH") + "</sup></span>" : "") + (k === 5 && rebSplit(x) ? rebSplit(x) + "</span>" : "") + "</span>";
        }).join("")) +
        '<span class="final' + (x.final ? (x.final.won ? " won" : " lost") : x.live ? " is-live" + (liveLead(x).ahead > 0 ? " up" : liveLead(x).ahead < 0 ? " down" : " tie") : " pre") + '" data-l="' + (x.final ? "FINAL" : x.live ? "LIVE" : "") + '">' + (x.final ? '<b>' + (x.final.won ? "W" : "L") + "</b> " + esc(x.final.text)
          : x.live ? '<span class="live-score' + (liveLead(x).ahead > 0 ? " up" : liveLead(x).ahead < 0 ? " down" : " tie") + '" title="Live"><i></i><span><b>' + esc(liveLead(x).score) + "</b><small>" + esc((liveLead(x).who ? liveLead(x).who + " · " : "") + x.live.detail.replace(/\s+-\s+/, " ")) + "</small></span></span>" : "") + (!x.final ? tvTag(gameTv(x)) : "") + "</span>" +
        '<button type="button" class="card-share" data-l="" data-share="' + esc(key) + '" aria-label="Share ' + esc(x.p.name) + '\'s line" title="Share">' + SHARE_ICON + "</button>" + (!x.final && gameTv(x) ? '<span class="card-tv" data-l="">' + tvTag(gameTv(x)) + "</span>" : "") +
        "</div>" + (open ? playLog(x) : "");
  }

  // ---- Box score panel for the selected game (ESPN summary already fetched for the leaderboard)
  var BOX_COLS = [["MIN", "MIN"], ["PTS", "PTS"], ["REB", "REB"], ["AST", "AST"], ["FG", "FG"], ["3PT", "3PT"], ["FT", "FT"], ["STL", "STL"], ["BLK", "BLK"], ["TO", "TOV"], ["PF", "PF"]];
  // [label, ESPN stat names to try, lower is better]
  var TEAM_STATS = [
    ["FG", ["fieldGoalsMade-fieldGoalsAttempted"]], ["FG%", ["fieldGoalPct"]],
    ["3PT", ["threePointFieldGoalsMade-threePointFieldGoalsAttempted"]], ["3P%", ["threePointFieldGoalPct"]],
    ["FT", ["freeThrowsMade-freeThrowsAttempted"]], ["FT%", ["freeThrowPct"]],
    ["REB", ["totalRebounds", "rebounds"]], ["AST", ["assists"]], ["STL", ["steals"]], ["BLK", ["blocks"]],
    ["TOV", ["turnovers", "totalTurnovers"], true], ["Largest lead", ["largestLead"]]
  ];
  var clientIds = {}; roster.forEach(function (p) { if (p.id) clientIds[p.id] = p; });
  function clientFor(a) { return (a && a.athlete && (clientIds[a.athlete.id] || byName[norm(a.athlete.displayName)])) || null; }
  function teamStat(t, names) {
    var s = (t && t.statistics) || [];
    for (var i = 0; i < names.length; i++) { var x = s.filter(function (z) { return z.name === names[i]; })[0]; if (x) return x.displayValue; }
    return "";
  }
  function lead(v) { var n = parseFloat(String(v).split("-")[0]); return isNaN(n) ? null : n; }
  function boxScore(g) {
    if (!g) return "";
    var head = function (body) { return '<section class="box-panel" aria-label="Box score"><div class="box-head"><h3>Box score</h3><button type="button" class="btn" id="boxClose">Close</button></div>' + body + "</section>"; };
    if (g.manual) return head('<p class="empty">' + esc(g.manual) + " isn't covered by our live stats feed, so there is no box score here." + (g.boxLink ? ' <a href="' + esc(g.boxLink) + '" target="_blank" rel="noopener">Open the school\'s box score</a>' : "") + "</p>");
    var s = boxes[g.id], box = s && s.boxscore;
    if (!box || !box.players || !box.players.length) {
      var pre = g.teams.every(function (t) { return t.score === "—"; });
      return head('<p class="empty">' + (pre ? "The box score posts once the game tips off." : g.id.indexOf("|") !== -1 ? "Box scores aren't saved for archived recap days." : "The box score hasn't posted yet.") + "</p>");
    }
    // Away first, like the scoreboard.
    var comp = ((s.header || {}).competitions || [])[0] || {};
    var side = {}; (comp.competitors || []).forEach(function (c) { side[String((c.team || {}).id)] = c; });
    var order = box.players.slice().sort(function (a, b) { return ((side[String(a.team.id)] || {}).homeAway === "home") - ((side[String(b.team.id)] || {}).homeAway === "home"); });
    var teamTables = order.map(function (tp) {
      var c = side[String(tp.team.id)] || {};
      var grp = (tp.statistics || [])[0] || {}, labelsB = grp.labels || [];
      var ath = (grp.athletes || []).slice();
      var idx = function (k) { return labelsB.indexOf(k); };
      var row = function (a) {
        var cl = clientFor(a), dnp = a.didNotPlay || !(a.stats && a.stats.length);
        var nm = (a.athlete.shortName || a.athlete.displayName || "") + (a.starter ? "" : "");
        return '<div class="row' + (cl ? " client" : "") + (dnp ? " dnp" : "") + '"><span class="name">' +
          (cl && !cl.hidden ? '<a href="' + esc(profHref(cl)) + '">' + esc(a.athlete.displayName) + "</a>" : esc(nm)) +
          (a.athlete.position && a.athlete.position.abbreviation ? " <small>" + esc(a.athlete.position.abbreviation) + "</small>" : "") + "</span>" +
          (dnp ? '<span class="muted dnp-note">' + esc(a.reason || "DNP") + "</span>" : BOX_COLS.map(function (k) { var i = idx(k[0]); return '<span class="stat' + (k[0] === "PTS" ? " pts" : "") + '">' + esc(i >= 0 && a.stats[i] != null ? (k[0] === "MIN" && /^(--|-)?$/.test(String(a.stats[i])) ? "0" : a.stats[i]) : "—") + "</span>"; }).join("")) + "</div>";
      };
      var isDnp = function (a) { return !clientFor(a) && (a.didNotPlay || !(a.stats && a.stats.length)); };
      var starters = ath.filter(function (a) { return a.starter; }), bench = ath.filter(function (a) { return !a.starter && !isDnp(a); });
      // Everyone who didn't play goes on one compact line under the team totals (clients keep their own row)
      var dnps = ath.filter(function (a) { return !a.starter && isDnp(a); });
      var dnpLine = dnps.length ? '<p class="box-dnp"><b>Did not play</b> ' + dnps.map(function (a) { return esc(a.athlete.shortName || a.athlete.displayName || ""); }).join(", ") + "</p>" : "";
      var h = function (t) { return '<div class="row head"><span>' + t + "</span>" + BOX_COLS.map(function (k) { return '<span class="stat">' + k[1] + "</span>"; }).join("") + "</div>"; };
      var tot = grp.totals || [];
      var totals = tot.length ? '<div class="row total"><span class="name">Team</span>' + BOX_COLS.map(function (k) { var i = idx(k[0]); return '<span class="stat">' + esc(i >= 0 && tot[i] != null && tot[i] !== "" ? tot[i] : "") + "</span>"; }).join("") + "</div>" : "";
      return '<div class="box-team"><div class="box-team-name">' + (tp.team.logo ? '<img src="' + esc(tp.team.logo) + '" width="24" height="24" alt="" onerror="this.remove()">' : "") +
        "<span>" + esc(tp.team.displayName || tp.team.location || "") + "</span><b>" + esc(c.score || "") + "</b></div>" +
        '<div class="table-scroll"><div class="rows box">' + h("STARTERS") + starters.map(row).join("") + (bench.length ? h("BENCH") + bench.map(row).join("") : "") + totals + "</div></div>" + dnpLine + "</div>";
    }).join("");
    // Team stats, side by side; gold marks the better number.
    var tt = (box.teams || []).slice().sort(function (a, b) { return ((side[String(a.team.id)] || {}).homeAway === "home") - ((side[String(b.team.id)] || {}).homeAway === "home"); });
    var teamRows = "";
    if (tt.length === 2) {
      teamRows = '<div class="box-team"><div class="box-team-name"><span>Team stats</span></div><div class="rows box-ts"><div class="row head"><span>' + esc(tt[0].team.abbreviation || tt[0].team.location || "") + '</span><span></span><span>' + esc(tt[1].team.abbreviation || tt[1].team.location || "") + "</span></div>" +
        TEAM_STATS.map(function (d) {
          var a = teamStat(tt[0], d[1]), b = teamStat(tt[1], d[1]); if (a === "" && b === "") return "";
          var x = lead(a), y = lead(b), better = x == null || y == null || x === y ? -1 : ((d[2] ? x < y : x > y) ? 0 : 1);
          return '<div class="row"><span class="' + (better === 0 ? "gold" : "") + '">' + esc(a) + '</span><span class="muted">' + esc(d[0]) + '</span><span class="' + (better === 1 ? "gold" : "") + '">' + esc(b) + "</span></div>";
        }).join("") + "</div></div>";
    }
    return head('<div class="box-grid">' + teamTables + "</div>" + teamRows + '<p class="hint">Momentous clients are highlighted. Gold marks the better team number.</p>');
  }

  var base = "https://site.api.espn.com/apis/site/v2/sports/basketball/mens-college-basketball/";
  function get(path) {
    var ctl = new AbortController(); var t = setTimeout(function () { ctl.abort(); }, 14000);
    return fetch(base + path, { signal: ctl.signal }).then(function (r) { clearTimeout(t); if (!r.ok) throw Error("Feed unavailable"); return r.json(); });
  }
  function live(date) {
    return get("scoreboard?groups=50&limit=500&dates=" + date.replace(/-/g, "")).then(function (data) {
      if (!Array.isArray(data.events)) throw Error("Invalid schedule");
      return Promise.all(data.events.map(function (e) {
        var c = e.competitions && e.competitions[0]; if (!c) return null;
        var sides = c.competitors || [];
        var clients = roster.map(function (p) { return { p: p, side: sides.filter(function (t) { return onTeam(t, p); })[0] }; }).filter(function (x) { return x.side; });
        if (!clients.length) return null;
        var st = e.status.type, pre = st.state === "pre", final = st.completed;
        var status = final ? "Final" : pre ? etTime(e.date) : st.shortDetail;
        var game = { id: e.id, start: e.date, status: status, tv: networks(c), teams: sides.map(function (t) { return { name: t.team.location || t.team.displayName, logo: t.team.logo, score: pre ? "—" : t.score }; }) };
        var boxP = pre ? Promise.resolve(null) : get("summary?event=" + encodeURIComponent(e.id)).then(function (s) { return s; }, function () { return null; });
        return boxP.then(function (summary) {
          if (summary) boxes[e.id] = summary;
          var pmMap = summary ? plusMinus(summary) : null;
          var box = summary && summary.boxscore;
          var plays = (summary && summary.plays) || [];
          var failed = !pre && !(box && box.players && box.players.length);
          return { game: game, failed: failed, lines: clients.map(function (cl) {
            var p = cl.p, side = cl.side;
            var teamBox = box && box.players ? box.players.filter(function (t) { return String(t.team.id) === String(side.team.id); })[0] : null;
            var groups = (teamBox && teamBox.statistics) || [];
            var stats = [], onCourt = false, starter = false, statusText = pre ? status : "Awaiting stats";
            for (var gi = 0; gi < groups.length; gi++) {
              var g = groups[gi];
              var a = (g.athletes || []).filter(function (a) { return (p.id && a.athlete.id === p.id) || sameName(a, p); })[0];
              if (!a) continue;
              learnId(p, a.athlete.id); starter = !!a.starter;
              if (a.didNotPlay) { statusText = final ? "DNP" : "Yet to play"; break; }
              if (a.stats && a.stats.length) { stats = labels.map(function (k) { var ix = (g.labels || []).indexOf(k); return ix >= 0 && a.stats[ix] != null ? a.stats[ix] : "—"; }); if (/^(--|—|-)?$/.test(String(stats[0]))) stats[0] = "0"; /* checked in, no minute logged yet */ stats[PM] = pmMap && pmMap[a.athlete.id] != null ? (pmMap[a.athlete.id] > 0 ? "+" : "") + pmMap[a.athlete.id] : "—"; statusText = status; onCourt = !!(pmMap && pmMap.__on[a.athlete.id]); break; }
            }
            var opp = sides.filter(function (t) { return t !== side; })[0];
            return { p: p, game: e.id, status: statusText, stats: stats, onCourt: st.state === "in" && onCourt, starter: starter, opp: opp ? opp.team.location : "",
              logo: side.team.logo || teamLogo(p.team), color: side.team.color || "",
              final: final && opp ? finalText(side.score, opp.score) : null,
              live: st.state === "in" && opp ? { us: side.score, them: opp.score, detail: st.shortDetail || "", usAb: side.team.abbreviation || "", themAb: opp.team.abbreviation || "" } : null,
              site: c.neutralSite ? "N" : side.homeAway === "home" ? "H" : "A",
              plays: playsFor(plays, p, side, pre), ourHome: side.homeAway === "home" };
          }) };
        });
      })).then(function (r) { return r.filter(Boolean); });
    });
  }

  // Games for schools ESPN does not cover, from data/manual-schedules.js.
  // Adds a tile and a stat-less line for each client at that school, unless the date already has their line.
  function addManual(date) {
    var notes = [];
    Object.keys(MANUAL).forEach(function (school) {
      var info = MANUAL[school];
      (info.games || []).filter(function (m) { return m.date === date; }).forEach(function (m) {
        var players = roster.filter(function (p) { return p.team === school && !lines.some(function (x) { return x.p === p; }); });
        if (!players.length) return;
        var sc = (m.score || "").split("-");
        var played = !!m.result;
        // No result entered yet: treat the game as over about 2.5 hours after tip, or once the sheet has his line
        var hasLine = !!(window.SHEET && window.SHEET.lines[school] && window.SHEET.lines[school][date]);
        var ended = !played && (hasLine || (m.start && Date.now() > Date.parse(m.start) + 2.5 * 3600e3));
        var us = { name: school, score: played ? sc[0] : "—" }, them = { name: (m.oppRank ? "#" + m.oppRank + " " : "") + m.opp, score: played ? sc[1] : "—" };
        var id = "manual|" + school + "|" + date;
        games.push({ id: id, start: m.start || "", status: played ? "Final" : ended ? "Ended" : etTime(m.start), teams: m.site === "home" ? [them, us] : [us, them], manual: school, boxLink: m.boxScore || m.liveStats || "" });
        players.forEach(function (p) {
          var sl = window.SHEET && window.SHEET.lines[school] && window.SHEET.lines[school][date];
          var st = sl ? [sl.MIN, sl.PTS, sl.FG, sl["3PT"], sl.FT, sl.REB, sl.AST, sl.STL, sl.BLK, sl.TO, null] : [];
          lines.push({ p: p, game: id, status: sl ? "Final" : played ? "Final, stats not in our feed" : ended ? "Game over, stats coming" : "Tips " + etTime(m.start), stats: st, opp: m.opp,
            logo: teamLogo(school), final: played ? finalText(sc[0], sc[1]) : null, site: SITE[m.site] || "",
            ext: sl ? null : { text: school + (info.division ? " (" + info.division + ")" : "") + " isn't covered by our live stats feed, so live stats don't show here.", link: m.liveStats || m.boxScore || "", label: m.liveStats ? "Live stats" : "Box score" } });
        });
        // Sheet-fed schools (Washburn) already show their stats, so no "not on ESPN" note
        if (!(window.SHEET && window.SHEET.lines[school] && window.SHEET.lines[school][date])) notes.push({ school: school, division: info.division || "", names: players.map(function (p) { return p.name; }), box: m.boxScore || m.liveStats || "" });
      });
    });
    addHS(date);
    return notes;
  }

  // "7:00 PM" (Pacific, as typed in the HS sheets) on a date -> ISO time, or "" when there's no time
  function pacificISO(date, time) {
    var m = String(time || "").trim().match(/^(\d{1,2})(?::(\d{2}))?\s*([ap])?\.?\s*m?\.?$/i);
    if (!m || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return "";
    var h = Number(m[1]), mi = Number(m[2] || 0);
    if (m[3]) h = h % 12 + (/p/i.test(m[3]) ? 12 : 0);
    var out = "";
    [8, 7].forEach(function (off) {
      if (out) return;
      var t = new Date(Date.UTC(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10), h + off, mi));
      var local = new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", hour: "numeric", hourCycle: "h23" }).format(t);
      if (Number(local) % 24 === h) out = t.toISOString();
    });
    return out;
  }
  // High school clients' games, from their Google Sheets (listed after the college clients)
  function addHS(date) {
    if (!window.SHEET) return;
    roster.filter(function (p) { return p.hs && !p.hidden; }).forEach(function (p) {
      var g = (window.SHEET.games[p.slug] || []).filter(function (x) { return x.date === date; })[0];
      if (!g || lines.some(function (x) { return x.p === p; })) return;
      var t = String(g.opp || "").trim(), site = g.site;
      if (/^vs\.?\s+/i.test(t)) { site = site || "neutral"; t = t.replace(/^vs\.?\s+/i, ""); }
      else if (/^(at|@)\s+/i.test(t)) { site = site || "away"; t = t.replace(/^(at|@)\s+/i, ""); }
      if (!SITE[site]) site = "home";
      var start = pacificISO(date, g.time);
      var sc = String(g.score || "").match(/(\d+)\s*-\s*(\d+)/), won = g.result === "W", decided = g.result === "W" || g.result === "L";
      var hi = sc ? Math.max(+sc[1], +sc[2]) : "", lo = sc ? Math.min(+sc[1], +sc[2]) : "";
      var usS = decided && sc ? (won ? hi : lo) : "—", themS = decided && sc ? (won ? lo : hi) : "—";
      var over = decided || g.played || g.dnp, ended = !over && start && Date.now() > Date.parse(start) + 2.5 * 3600e3;
      var id = "hs|" + p.team + "|" + date; // teammates (Mater Dei) share one scoreboard tile
      var us = { name: p.team, logo: p.teamLogo, score: usS }, them = { name: t, score: themS };
      if (!games.some(function (x) { return x.id === id; })) games.push({ id: id, start: start, status: over ? "Final" : ended ? "Ended" : start ? etTime(start) : "Time TBA", teams: site === "home" ? [them, us] : [us, them], manual: p.team });
      var s = g.stats;
      lines.push({ p: p, game: id, stats: g.played ? [s.MIN, s.PTS, s.FG, s["3PT"], s.FT, s.REB, s.AST, s.STL, s.BLK, s.TO, null] : [], opp: t,
        status: g.dnp ? "DNP" : g.played ? "Final" : over ? "Final, stats coming" : ended ? "Game over, stats coming" : start ? "Tips " + etTime(start) : "Tip time TBA",
        logo: p.teamLogo, final: decided && sc ? finalText(usS, themS) : null, site: SITE[site] || "",
        ext: g.played || g.dnp ? null : { text: "High school stats are added to the sheet after the game.", link: "", label: "" } });
    });
  }
  function manualNotice(notes) {
    return ""; // the note now sits on the player's own card (x.ext)
    return notes.map(function (n) {
      return esc(n.school) + (n.division ? " (" + esc(n.division) + ")" : "") + " isn't covered by our live stats feed, so " + esc(n.names.join(" and ")) + "'s stats don't show here." +
        (n.box ? ' <a href="' + esc(n.box) + '" target="_blank" rel="noopener">Box score</a>' : "");
    }).join(" ");
  }

  // Plays involving one player: ESPN participant id match, else full-name match in the play text (covers subs).
  function playsFor(plays, p, side, pre) {
    if (pre) return null;
    var name = norm(p.name);
    return plays.filter(function (pl) {
      var parts = pl.participants || [];
      if (p.id && parts.some(function (x) { return x.athlete && String(x.athlete.id) === String(p.id); })) return true;
      return name && norm(pl.text).indexOf(name) !== -1;
    }).map(function (pl) {
      return {
        period: (pl.period && (pl.period.displayValue || (pl.period.number ? (pl.period.number <= 2 ? (pl.period.number === 1 ? "1st" : "2nd") : "OT" + (pl.period.number > 3 ? pl.period.number - 2 : "")) : ""))) || "",
        clock: (pl.clock && pl.clock.displayValue) || "",
        text: pl.text || (pl.type && pl.type.text) || "",
        type: (pl.type && pl.type.text) || "",
        scoring: !!pl.scoringPlay, value: pl.scoreValue || 0,
        home: pl.homeScore, away: pl.awayScore
      };
    });
  }
  function playKind(pl) {
    var t = (pl.type + " " + pl.text).toLowerCase();
    if (/subbing in|enters the game|substitution.*in\b/.test(t)) return "in";
    if (/subbing out|leaves the game|substitution.*out\b/.test(t)) return "out";
    if (pl.scoring) return "score";
    if (/foul/.test(t)) return "foul";
    if (/turnover/.test(t)) return "to";
    return "";
  }
  var KIND = { "in": "IN", "out": "OUT", score: "", foul: "FOUL", to: "TOV" };
  function playLog(x) {
    if (!x.plays) {
      var why = x.game.indexOf("manual|") === 0 ? "Play-by-play isn't available for this school."
        : x.game.indexOf("hs|") === 0 ? "Play-by-play isn't available for high school games."
        : x.game.indexOf("|") !== -1 ? "This date comes from a saved recap that has box scores only, no play-by-play."
        : "Play-by-play starts once the game tips off.";
      return '<div class="plays"><p class="empty">' + esc(why) + "</p></div>";
    }
    if (!x.plays.length) return '<div class="plays"><p class="empty">No plays logged for ' + esc(x.p.name) + " yet.</p></div>";
    var made = x.plays.filter(function (pl) { return pl.scoring; }).length;
    var subs = x.plays.filter(function (pl) { return playKind(pl) === "in"; }).length;
    var head = '<div class="plays-sum"><span><strong>' + x.plays.length + "</strong> plays</span><span><strong>" + made + "</strong> scoring plays</span>" +
      (subs ? "<span>Subbed in <strong>" + subs + "</strong>x</span>" : "") +
      (x.p.hidden ? "" : '<a href="' + esc(profHref(x.p)) + '">' + (x.p.watch ? "Open on Watchlist" : "Open profile") + " →</a>") + "</div>";
    var last = "";
    return '<div class="plays">' + head + '<ol class="plays-list">' + x.plays.map(function (pl) {
      var k = playKind(pl);
      var per = pl.period !== last ? '<li class="per">' + esc(pl.period) + "</li>" : "";
      last = pl.period;
      var us = x.ourHome ? pl.home : pl.away, them = x.ourHome ? pl.away : pl.home;
      return per + '<li class="play ' + k + '"><span class="clk">' + esc(pl.clock) + '</span><span class="tag">' + (k === "score" ? "+" + pl.value : esc(KIND[k] || "")) +
        '</span><span class="txt">' + esc(pl.text) + '</span><span class="sc">' + (us != null && them != null ? esc(us + "-" + them) : "") + "</span></li>";
    }).join("") + "</ol></div>";
  }

  // ---- Standouts and career highs
  // A line counts as a standout when this score reaches STANDOUT_SCORE.
  // The statline counts most (PTS, REB, AST, STL, BLK); misses and turnovers only shave a little off.
  var STANDOUT_SCORE = 18;
  function pair(v) { var m = String(v == null ? "" : v).match(/^(\d+)-(\d+)$/); return m ? [Number(m[1]), Number(m[2])] : [0, 0]; }
  function score(x) {
    if (points(x) < 0) return -99;
    var s = x.stats, n = function (i) { var v = parseFloat(s[i]); return isNaN(v) ? 0 : v; };
    var fg = pair(s[2]), ft = pair(s[4]);
    return n(1) + 0.8 * n(5) + n(6) + 1.5 * n(7) + 1.5 * n(8) - 0.3 * (fg[1] - fg[0]) - 0.15 * (ft[1] - ft[0]) - 0.4 * n(9);
  }
  function standout(x) { return score(x) >= STANDOUT_SCORE; }
  // A top-tier night gets a gold trim: the classic box-score efficiency formula at 17.5 or better
  var ELITE = 17.5;
  function elite(x) {
    if (points(x) < 0 || !standout(x)) return false;
    var s = x.stats, n = function (i) { var v = parseFloat(s[i]); return isNaN(v) ? 0 : v; }, fg = pair(s[2]), ft = pair(s[4]);
    var reb = s[11] != null && s[12] != null && s[11] !== "" ? 0.7 * n(11) + 0.3 * n(12) : 0.42 * n(5);
    return n(1) + 0.4 * fg[0] - 0.7 * fg[1] - 0.4 * (ft[1] - ft[0]) + reb + n(7) + 0.7 * n(6) + 0.7 * n(8) - 0.4 * n(10) - n(9) >= ELITE;
  }
  var CH_KEYS = [["PTS", 1], ["REB", 5], ["AST", 6], ["FG", 2, true], ["3PM", 3, true], ["FT", 4, true], ["STL", 7], ["BLK", 8]];
  var highsCache = {}, highsPending = {};
  function statNum(v, made) { if (v == null) return NaN; var s = String(v); if (made) s = s.split("-")[0]; return parseFloat(s); }
  function careerFlags(x) {
    var h = hkey(x) && highsCache[hkey(x)];
    if (!h || points(x) < 0) return [];
    var day = $("date").value, out = [];
    CH_KEYS.forEach(function (k) {
      var v = statNum(x.stats[k[1]], k[2]);
      if (isNaN(v) || v <= 0) return;
      var prior = window.ESPN.priorBest(h, k[0], day);
      if (prior == null) return;
      if (v > prior) out.push({ stat: k[0], col: k[1], tie: false, prior: prior });
    });
    return out;
  }
  // Clients ESPN doesn't carry (Jack Bachelor) use their saved game logs plus the live sheet
  function localFor(x) { return !x.p.id && x.p.slug && window.ESPN && window.ESPN.local ? window.ESPN.local(x.p.slug) : null; }
  function hkey(x) { return x.p.id || (localFor(x) ? "local:" + x.p.slug : ""); }
  function loadHighs() {
    if (!window.ESPN) return;
    var need = lines.filter(function (x) { var k = hkey(x); return k && points(x) >= 0 && !highsCache[k] && !highsPending[k]; });
    if (!need.length) return;
    need.forEach(function (x) { highsPending[hkey(x)] = 1; });
    window.ESPN.pool(need, 4, function (x) {
      var L = localFor(x), k = hkey(x);
      return (L ? L.highs() : window.ESPN.highs(x.p.id)).then(function (h) { highsCache[k] = h; render(); }, function () {});
    });
  }
  // Opponent team and conference logos, from the saved ESPN team list
  var oppIdx = null, CONF = window.CONFERENCES || { list: {} };
  function nrm(v) { return String(v || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, ""); }
  function oppInfo(name) {
    var TT = window.ESPN_TEAMS; if (!TT || !name) return null;
    if (!oppIdx) { oppIdx = {}; Object.keys(TT).forEach(function (id) { TT[id].names.forEach(function (n) { oppIdx[nrm(n)] = TT[id]; }); }); }
    var t = oppIdx[nrm(name)] || oppIdx[nrm(name.replace(/ St\.$/, " State"))] || oppIdx[nrm(name.replace(/^St\. /, "Saint "))];
    if (!t) return null;
    var c = String(t.conf || "").toLowerCase(), best = null, len = 0;
    Object.keys(CONF.list || {}).forEach(function (k) { CONF.list[k].match.forEach(function (m) { if (c.indexOf(m) !== -1 && m.length > len) { best = CONF.list[k]; len = m.length; } }); });
    return { logo: t.logo, conf: best };
  }
  function oppName(x) { return String(x.opp || "").replace(/^(vs|@) /, "").replace(/ \((N|DII)\)$/, ""); }
  function standouts(list) {
    var s = list.filter(function (x) { return !x.p.watch && standout(x); }).sort(function (a, b) { return score(b) - score(a); });
    if (!s.length) return "";
    return '<div class="bar"><h2>Standout performances</h2></div>' +
      '<div class="rail standouts">' + s.map(function (x) {
        var f = careerFlags(x), ch = {}; f.forEach(function (c) { ch[c.col] = c; });
        var mark = function (col) { return ch[col] ? '<sup class="ch-mark" title="New career high in ' + esc(ch[col].stat) + " (previous best " + esc(ch[col].prior) + ')">CH</sup>' : ""; };
        // Career highs: the number sits in a light outlined box, with a small "CH" tag beside the label (no superscript)
        var tip = function (col) { return ch[col] ? ' title="New career high in ' + esc(ch[col].stat) + " (previous best " + esc(ch[col].prior) + ')"' : ""; };
        var big = [["PTS", 1], ["REB", 5], ["AST", 6]].map(function (k) { return '<span class="so-big' + (ch[k[1]] ? " is-ch" : "") + '"' + tip(k[1]) + "><b>" + esc(x.stats[k[1]]) + "</b><small>" + k[0] + (ch[k[1]] ? '<i class="so-ch">CH</i>' : "") + "</small></span>"; }).join("");
        var small = function (k, v) { return "<span" + (ch[k[1]] ? ' class="is-ch"' + tip(k[1]) : "") + "><b>" + esc(v) + "</b> " + k[0] + (ch[k[1]] ? '<i class="so-ch">CH</i>' : "") + "</span>"; };
        var shoot = [["FG", 2], ["3PM", 3], ["FT", 4]].map(function (k) { return small(k, x.stats[k[1]] || "—"); }).join("");
        var extra = [["STL", 7], ["BLK", 8]].filter(function (k) { return statNum(x.stats[k[1]]) > 0; })
          .map(function (k) { return small(k, statNum(x.stats[k[1]])); }).join("");
        var res = x.final ? ' <span class="final ' + (x.final.won ? "won" : "lost") + '"><b>' + (x.final.won ? "W" : "L") + "</b> " + esc(x.final.text) + "</span>" : "";
        var prof = x.p.slug && !x.p.hidden ? "player.html?id=" + encodeURIComponent(x.p.slug) : "";
        var face = T.portrait(x.p.face, x.p.name, "md"), nm = esc(x.p.name);
        var oi = oppInfo(oppName(x)), lg = function (src, t) { return src ? '<img src="' + esc(src) + '" alt="" title="' + esc(t) + '" onerror="this.style.visibility=\'hidden\'">' : '<span class="so-ml">' + esc(String(t || "").slice(0, 3).toUpperCase()) + "</span>"; };
        var match = '<div class="so-match">' + lg(x.logo, x.p.team) + '<span class="so-at">' + (x.site === "A" ? "at" : "vs") + "</span>" + lg(oi && oi.logo, oppName(x)) + "</div>";
        return '<div class="tile standout' + (elite(x) ? " elite" : "") + '">' + match + '<div class="so-head">' + (prof ? '<a class="so-face" href="' + prof + '" title="Open client profile">' + face + "</a>" : face) +
          '<div class="so-id">' + (prof ? '<a class="so-name" href="' + prof + '" title="Open client profile">' + nm + "</a>" : '<span class="so-name">' + nm + "</span>") +
          '<span class="so-sub">' + (x.site === "A" ? "at " : "vs ") + esc(oppName(x)) + res + "</span></div></div>" +
          '<div class="so-bigs">' + big + "</div>" +
          '<div class="so-shoot">' + shoot + "</div>" + (extra ? '<div class="so-shoot so-extra">' + extra + "</div>" : "") +
          "</div>";
      }).join("") + "</div>";
  }


  // Last scores for a day, saved so the Gameboard opens instantly next time (players stored by id)
  function saveDay(date, results) {
    try {
      var slim = JSON.stringify(results, function (k, v) { return k === "p" && v && v.slug ? { slug: v.slug } : v; });
      localStorage.setItem("gb:" + date, '{"t":' + Date.now() + ',"r":' + slim + "}");
      var keys = []; for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (/^gb:\d{4}/.test(k)) keys.push(k); }
      keys.sort().slice(0, Math.max(0, keys.length - 3)).forEach(function (k) { localStorage.removeItem(k); });
    } catch (e) {}
  }
  var savedAt = 0;
  function savedDay(date) {
    try {
      var o = JSON.parse(localStorage.getItem("gb:" + date)), r = o && (Array.isArray(o) ? o : o.r); if (!Array.isArray(r)) return null;
      savedAt = o && o.t || 0;
      var bySlug = {}; roster.forEach(function (p) { bySlug[p.slug] = p; });
      var ok = true;
      r.forEach(function (x) { (x.lines || []).forEach(function (l) { l.p = bySlug[l.p && l.p.slug]; if (!l.p) ok = false; }); });
      return ok ? r : null;
    } catch (e) { return null; }
  }
  function apply(results) {
    games = results.map(function (x) { return x.game; });
    lines = [].concat.apply([], results.map(function (x) { return x.lines; }));
  }

  // Printable report of every client line for the day (all games), standouts highlighted.
  // Opens a clean page and the print dialog, where "Save as PDF" downloads it.
  function exportPDF() {
    var list = lines.filter(function (x) { return !x.p.watch; }).sort(function (a, b) { return (a.p.grp || 0) - (b.p.grp || 0) || String(a.p.team).localeCompare(String(b.p.team)) || a.p.name.localeCompare(b.p.name); });
    if (!list.length) { $("notice").textContent = "No client performances to export for this date."; return; }
    var day = $("dateLabel").textContent;
    var heads = ["Player", "Team", "Opponent"].concat(COLS.map(function (c) { return c[0]; })).concat(["Final"]);
    var rows = list.map(function (x) {
      var so = standout(x), ch = {}; careerFlags(x).forEach(function (f) { ch[f.col] = 1; });
      var played = points(x) >= 0;
      return "<tr" + (so ? ' class="so"' : "") + "><td class=\"pl\">" + esc(x.p.name) + (isStarter(x) ? '<span class="s">S</span>' : "") + (so ? ' <span class="tag">Standout</span>' : "") + "</td><td>" + esc(x.p.team) + "</td><td>" +
        esc(oppName(x)) + (x.site ? " (" + x.site + ")" : "") + "</td>" +
        COLS.map(function (c) { var v = played ? (x.stats[c[1]] == null ? "—" : x.stats[c[1]]) : "—"; return "<td class=\"n\">" + esc(v) + (ch[c[1]] ? '<sup>CH</sup>' : "") + "</td>"; }).join("") +
        "<td class=\"n " + (x.final ? (x.final.won ? "w" : "l") : "") + "\">" + (x.final ? (x.final.won ? "W " : "L ") + esc(x.final.text) : esc(played ? "" : x.status)) + "</td></tr>";
    }).join("");
    var logo = new URL("assets/logo.png", location.href).href;
    var home = new URL("index.html", location.href).href;
    var html = '<!DOCTYPE html><html><head><meta charset="utf-8"><title>Momentous Gameboard ' + esc($("date").value) + "</title><style>" +
      "@page{size:letter landscape;margin:12mm}*{-webkit-print-color-adjust:exact;print-color-adjust:exact;box-sizing:border-box}" +
      "body{font:11px -apple-system,BlinkMacSystemFont,'Helvetica Neue',Arial,sans-serif;color:#111;margin:0}" +
      "header{background:#000;color:#fff;padding:12px 16px;display:flex;align-items:center;justify-content:space-between;border-radius:6px}" +
      "header img{height:28px}header div{text-align:right}header b{display:block;font-size:15px;letter-spacing:.15em;text-transform:uppercase}header span{color:#bbb}" +
      "table{width:100%;border-collapse:collapse;margin-top:12px}th{font:700 9px ui-monospace,Menlo,monospace;text-transform:uppercase;color:#555;text-align:left;border-bottom:2px solid #111;padding:6px 5px}" +
      "td{padding:6px 5px;border-bottom:1px solid #ddd;white-space:nowrap}td.n,th.n{text-align:center}td.pl{font-weight:700}td:first-child,th:first-child{padding-left:12px}.s{display:inline-block;font:700 8px/12px ui-monospace,Menlo,monospace;border:1px solid #999;color:#555;border-radius:3px;width:13px;text-align:center;margin-left:4px;vertical-align:1px}" +
      "tr.so td{background:#f3eed6;font-weight:700}tr.so td.pl{box-shadow:inset 4px 0 0 #a8961c}.tag{font:700 8px ui-monospace,Menlo,monospace;text-transform:uppercase;border:1px solid #a8961c;color:#6b5f10;border-radius:9px;padding:1px 6px;margin-left:4px}" +
      "sup{font:700 7px ui-monospace,Menlo,monospace;background:#111;color:#fff;border-radius:2px;padding:0 3px;margin-left:2px}td.w{color:#1e8a4a;font-weight:700}td.l{color:#c4282d;font-weight:700}" +
      "footer{margin-top:10px;color:#666;font-size:9px}tr{page-break-inside:avoid}" +
      // Narrow pages (phones print portrait): names, teams and opponents wrap so the Final column always fits
      "td:nth-child(-n+3){white-space:normal}td:last-child,th:last-child{white-space:nowrap}" +
      "@media (max-width:900px){body{font-size:9px}td,th{padding:5px 3px}td:first-child,th:first-child{padding-left:8px}th{font-size:8px}}" +
      "@media (max-width:640px){body{font-size:8px}td,th{padding:4px 2px}th{font-size:7px}.tag{display:none}}" +
      ".topbar{display:flex;gap:8px;justify-content:space-between;align-items:center;margin:0 0 12px;padding:10px 0;position:sticky;top:0;background:#fff}" +
      ".topbar a,.topbar button{font:700 12px ui-monospace,Menlo,monospace;letter-spacing:.06em;text-transform:uppercase;padding:10px 14px;border-radius:999px;border:1px solid #111;background:#fff;color:#111;text-decoration:none;cursor:pointer}" +
      ".topbar button{background:#111;color:#fff}@media print{.topbar{display:none}}</style></head><body>" +
      '<div class="topbar"><a href="' + esc(home) + '" id="back">‹ Back to Gameboard</a><button type="button" onclick="window.print()">Save as PDF</button></div>' +
      '<header><img src="' + esc(logo) + '" alt="Momentous Sports Partners"><div><b>Gameboard</b><span>' + esc(day) + "</span></div></header>" +
      "<table><thead><tr>" + heads.map(function (t, i) { return "<th" + (i > 2 ? ' class="n"' : "") + ">" + esc(t) + "</th>"; }).join("") + "</tr></thead><tbody>" + rows + "</tbody></table>" +
      "<footer>Highlighted rows are standout performances. S marks a starter. CH marks a new career high. (H) home, (A) away, (N) neutral. Final shows the client's team score first.</footer>" +
      "<script>window.onload=function(){setTimeout(function(){window.print()},300)}<\/script></body></html>";
    html = html.replace("<\/body>", "<script>document.getElementById('back').onclick=function(e){if(window.opener&&!window.opener.closed){e.preventDefault();window.close();}};<\/script></body>");
    var w = window.open("", "_blank");
    if (!w) { $("notice").textContent = "Allow pop-ups for this site to download the PDF."; return; }
    w.document.open(); w.document.write(html); w.document.close();
  }

  function loadDate() {
    var date = $("date").value; if (!date) return;
    $("today").setAttribute("aria-pressed", String(date === pacificDate()));
    // Keep the date in the address so a refresh or shared link opens the same day (today needs no param).
    try {
      var u = new URL(location.href);
      if (date === pacificDate()) u.searchParams.delete("date"); else u.searchParams.set("date", date);
      if (u.href !== location.href) history.replaceState(null, "", u.href);
    } catch (e) {}
    var v = ++version; loading = true; filter = ""; games = []; lines = []; render();
    $("dateLabel").textContent = new Date(date + "T12:00:00").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" });
    if ($("dateText")) $("dateText").textContent = new Date(date + "T12:00:00").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
    $("mode").textContent = date === ARCH.date ? "Report archive" : "Live scoreboard";
    if (date === ARCH.date) { fromReport(); $("notice").innerHTML = manualNotice(addManual(date)); loading = false; render(); return; }
    var saved = savedDay(date);
    if (saved) { apply(saved); addManual(date); loading = false; render(); $("notice").textContent = "Updating scores…"; }
    else $("notice").textContent = "Checking the schedule…";
    live(date).then(function (results) {
      if (v !== version) return; apply(results); saveDay(date, results);
      var espnGames = games.length, notes = addManual(date);
      $("notice").innerHTML = (espnGames ? (results.some(function (x) { return x.failed; }) ? "Some box scores are pending. " : "") : "") + manualNotice(notes);
    }, function () {
      if (v !== version) return;
      if (saved) {
        var when = savedAt ? new Date(savedAt).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }) : "";
        $("notice").textContent = (navigator.onLine === false ? "You're offline. " : "Couldn't reach the stats feed. ") + "Showing the scores saved" + (when ? " at " + when : "") + "."; return;
      }
      var notes = addManual(date);
      $("notice").innerHTML = 'The live stats feed is unavailable. <button id="retry">Retry</button>' + (ARCH.date ? ' <button id="archive">Open ' + esc(ARCH.date) + " recap</button>" : "") + " " + manualNotice(notes);
    }).then(function () { if (v === version) { loading = false; render(); } });
  }

  // ---- Share one card as a picture (score and stats), using the phone's share sheet when it has one
  function loadImg(src) {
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
  function fit(c, text, max) { var t = String(text); if (c.measureText(t).width <= max) return t; while (t.length > 1 && c.measureText(t + "…").width > max) t = t.slice(0, -1); return t + "…"; }
  function drawCard(x) {
    var W = 1080, H = 1350, SF = '-apple-system, BlinkMacSystemFont, "Helvetica Neue", Arial, sans-serif', MONO = '"JetBrains Mono", ui-monospace, Menlo, monospace';
    var cv = document.createElement("canvas"); cv.width = W; cv.height = H; var c = cv.getContext("2d");
    var oi = oppInfo(oppName(x)), flags = careerFlags(x), byCol = {}; flags.forEach(function (f) { byCol[f.col] = f; });
    return Promise.all([loadImg(new URL("assets/logo.png", location.href).href), loadImg(x.p.face), loadImg(x.logo), loadImg(oi && oi.logo)]).then(function (im) {
      c.fillStyle = "#000"; c.fillRect(0, 0, W, H);
      c.fillStyle = "#16161e"; rr(c, 48, 170, W - 96, H - 290, 36); c.fill();
      c.strokeStyle = "#303037"; c.lineWidth = 2; c.stroke();
      if (im[2]) { c.save(); c.globalAlpha = .07; var wk = 380 / Math.max(im[2].width, im[2].height); c.drawImage(im[2], W - 96 - im[2].width * wk + 20, 150, im[2].width * wk, im[2].height * wk); c.restore(); }
      if (im[0]) { var lh = 74, lw = im[0].width * lh / im[0].height; c.drawImage(im[0], 60, 54, lw, lh); }
      c.textAlign = "right"; c.fillStyle = "#aaaab0"; c.font = "700 26px " + MONO;
      c.fillText(new Date($("date").value + "T12:00:00Z").toLocaleDateString("en-US", { timeZone: "UTC", weekday: "short", month: "short", day: "numeric", year: "numeric" }).toUpperCase(), W - 60, 102);
      c.textAlign = "left";
      // photo
      var px = 96, py = 222, ps = 170;
      c.save(); c.beginPath(); c.arc(px + ps / 2, py + ps / 2, ps / 2, 0, Math.PI * 2); c.closePath(); c.fillStyle = "#22222c"; c.fill(); c.clip();
      if (im[1]) { var r = Math.max(ps / im[1].width, ps / im[1].height); c.drawImage(im[1], px + (ps - im[1].width * r) / 2, py, im[1].width * r, im[1].height * r); }
      else { c.fillStyle = "#fff"; c.font = "700 64px " + SF; c.textAlign = "center"; c.fillText(x.p.name.split(" ").map(function (w) { return w[0]; }).join("").slice(0, 2), px + ps / 2, py + ps / 2 + 22); c.textAlign = "left"; }
      c.restore();
      c.strokeStyle = "#fff"; c.lineWidth = 4; c.beginPath(); c.arc(px + ps / 2, py + ps / 2, ps / 2, 0, Math.PI * 2); c.stroke();
      var tx = px + ps + 40, tw = W - 96 - tx;
      c.fillStyle = "#fff"; c.font = "800 62px " + SF; c.fillText(fit(c, x.p.name, tw), tx, py + 70);
      var ty = py + 126; if (im[2]) { c.drawImage(im[2], tx, ty - 34, 40, 40); }
      c.fillStyle = "#bbbbbb"; c.font = "600 36px " + SF; c.fillText(fit(c, x.p.team, tw - 52), tx + (im[2] ? 52 : 0), ty);
      if (standout(x)) { c.font = "700 24px " + MONO; var sw = c.measureText("STANDOUT").width + 36; c.fillStyle = "#a8961c"; rr(c, tx, py + 150, sw, 44, 22); c.fill(); c.fillStyle = "#000"; c.fillText("STANDOUT", tx + 18, py + 181); }
      // matchup + score
      var my = 470; c.fillStyle = "#22222c"; rr(c, 96, my, W - 192, 220, 24); c.fill();
      // both team logos, ours first
      var badge = function (img, name, bx) {
        c.fillStyle = "#fff"; rr(c, bx, my + 24, 112, 112, 20); c.fill();
        if (img) { var k = Math.min(88 / img.width, 88 / img.height); c.drawImage(img, bx + (112 - img.width * k) / 2, my + 24 + (112 - img.height * k) / 2, img.width * k, img.height * k); }
        else { c.fillStyle = "#000"; c.font = "800 34px " + SF; c.textAlign = "center"; c.fillText(String(name).split(" ").map(function (w) { return w[0]; }).join("").slice(0, 3), bx + 56, my + 92); c.textAlign = "left"; }
      };
      badge(im[2], x.p.team, 126);
      c.fillStyle = "#aaaab0"; c.font = "800 30px " + MONO; c.textAlign = "center"; c.fillText(x.site === "A" ? "AT" : "VS", 290, my + 92); c.textAlign = "left";
      badge(im[3], oppName(x), 342);
      c.fillStyle = "#fff"; c.font = "700 34px " + SF; c.fillText(fit(c, oppName(x) + (x.site ? " (" + x.site + ")" : ""), 450), 126, my + 186);
      // Result panel on the right: tinted green for a win or lead, red for a loss or deficit, yellow when tied
      var px0 = 600, pw0 = W - 120 - px0, py0 = my + 24, ph0 = 172, cx0 = px0 + pw0 / 2;
      var tone = null, top = "", mid = "", bot = "", midCol = "#fff";
      if (x.final) { tone = x.final.won ? "g" : "r"; top = "FINAL"; mid = (x.final.won ? "W  " : "L  ") + x.final.text; midCol = x.final.won ? "#3fbf6f" : "#e5484d"; }
      else if (x.live) { var ll = liveLead(x); tone = ll.ahead > 0 ? "g" : ll.ahead < 0 ? "r" : "y"; top = "●  LIVE  ·  " + String(x.live.detail).replace(/\s+-\s+/, " ").toUpperCase(); mid = ll.score; bot = (ll.who || "").toUpperCase(); }
      var TONES = { g: ["rgba(63,191,111,.14)", "rgba(63,191,111,.7)", "#3fbf6f"], r: ["rgba(229,72,77,.14)", "rgba(229,72,77,.7)", "#e5484d"], y: ["rgba(240,200,60,.14)", "rgba(240,200,60,.7)", "#f0c83c"] };
      var tc0 = tone ? TONES[tone] : ["#1c1c25", "#303037", "#aaaab0"];
      c.fillStyle = tc0[0]; rr(c, px0, py0, pw0, ph0, 20); c.fill(); c.strokeStyle = tc0[1]; c.lineWidth = 2; c.stroke();
      c.textAlign = "center";
      if (tone) {
        var dy = bot ? 0 : 14; // finals have no third line, so center the two that remain
        c.fillStyle = x.live ? "#e5484d" : "#aaaab0"; c.font = "700 22px " + MONO; c.fillText(fit(c, top, pw0 - 30), cx0, py0 + 42 + dy);
        c.fillStyle = midCol; c.font = "800 60px " + SF; c.fillText(fit(c, mid, pw0 - 30), cx0, py0 + 110 + dy);
        c.fillStyle = tc0[2]; c.font = "700 24px " + MONO; c.fillText(fit(c, bot, pw0 - 30), cx0, py0 + 150);
      } else { c.fillStyle = "#fff"; c.font = "700 34px " + SF; c.fillText(fit(c, x.status, pw0 - 30), cx0, py0 + 98); }
      c.textAlign = "left";
      // stats
      var dnp = x.status === "DNP", val = function (k) { return points(x) >= 0 && x.stats[k] != null && x.stats[k] !== "" ? String(x.stats[k]) : "—"; };
      var big = [["PTS", 1], ["REB", 5], ["AST", 6]], small = [["MIN", 0], ["FG", 2], ["3PM", 3], ["FT", 4], ["STL", 7], ["BLK", 8], ["TOV", 9], ["PF", 10], ["+/-", 13]];
      if (dnp) { c.fillStyle = "#fff"; c.font = "800 64px " + SF; c.fillText("DNP", 96, 850); }
      else {
        var bw = (W - 192) / 3;
        big.forEach(function (b, i) {
          var bx = 96 + i * bw, by = 740, f = byCol[b[1]];
          c.fillStyle = f ? "#2a2a36" : "#1c1c25"; rr(c, bx + (i ? 10 : 0), by, bw - 10, 210, 22); c.fill();
          if (f) { c.strokeStyle = "rgba(255,255,255,.5)"; c.lineWidth = 2; c.stroke(); }
          c.fillStyle = "#aaaab0"; c.font = "700 26px " + MONO; c.fillText(b[0], bx + 34, by + 54);
          if (b[0] === "REB" && points(x) >= 0 && x.stats[11] != null && x.stats[12] != null && x.stats[11] !== "—" && x.stats[12] !== "—") { c.textAlign = "right"; c.font = "700 22px " + MONO; c.fillText(x.stats[11] + " OR · " + x.stats[12] + " DR", bx + bw - 30, by + 54); c.textAlign = "left"; }
          c.fillStyle = "#fff"; c.font = "800 104px " + SF; c.fillText(val(b[1]), bx + 30, by + 166);
          if (f) { var vw = c.measureText(val(b[1])).width; c.fillStyle = "#f4f4f4"; rr(c, bx + 42 + vw, by + 96, 64, 36, 6); c.fill(); c.fillStyle = "#000"; c.font = "700 22px " + MONO; c.fillText(f.tie ? "=" : "CH", bx + 54 + vw, by + 122); }
        });
        var sw2 = (W - 192) / 5;
        small.forEach(function (b, i) {
          var sx = 96 + (i % 5) * sw2, sy = 990 + Math.floor(i / 5) * 110, f = byCol[b[1]], v = val(b[1]), n = Number(v);
          c.fillStyle = "#aaaab0"; c.font = "700 22px " + MONO; c.fillText(b[0], sx + 8, sy + 26);
          c.fillStyle = b[1] === PM && n > 0 ? "#3fbf6f" : b[1] === PM && n < 0 ? "#e5484d" : "#fff"; c.font = "700 40px " + SF; c.fillText(v + (f ? " CH" : ""), sx + 8, sy + 72);
        });
      }
      c.fillStyle = "#aaaab0"; c.font = "700 24px " + MONO; c.textAlign = "center";
      c.fillText("MOMENTOUS SPORTS PARTNERS", W / 2, H - 60); c.textAlign = "left";
      return new Promise(function (ok) { cv.toBlob(function (b) { ok(b); }, "image/png"); });
    });
  }
  function shareCard(key, btn) {
    var x = shown.filter(function (l) { return l.p.slug + "@" + l.game === key; })[0]; if (!x) return;
    var line = x.p.name + (x.final ? " (" + (x.final.won ? "W " : "L ") + x.final.text + ")" : x.live ? " (live, " + liveLead(x).text + ")" : "") + ": " +
      [["PTS", 1], ["REB", 5], ["AST", 6]].map(function (k) { return (x.stats[k[1]] == null ? "—" : x.stats[k[1]]) + " " + k[0]; }).join(", ") + " vs " + oppName(x);
    btn.classList.add("busy");
    drawCard(x).then(function (blob) {
      btn.classList.remove("busy");
      var name = x.p.slug + "-" + $("date").value + ".png";
      var file = blob && window.File ? new File([blob], name, { type: "image/png" }) : null;
      if (file && navigator.canShare && navigator.canShare({ files: [file] })) return navigator.share({ files: [file], title: x.p.name, text: line }).catch(function () {});
      if (blob) { var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000); $("notice").textContent = "Saved a picture of " + x.p.name + "'s line."; return; }
      if (navigator.share) return navigator.share({ title: x.p.name, text: line }).catch(function () {});
    }, function () { btn.classList.remove("busy"); $("notice").textContent = "Couldn't make the picture. Try again."; });
  }
  // ---- One picture of every client's line for the day, best nights first
  function drawRecap(list) {
    var W = 1080, SF = '-apple-system, BlinkMacSystemFont, "Helvetica Neue", Arial, sans-serif', MONO = '"JetBrains Mono", ui-monospace, Menlo, monospace';
    var RH = 84, top = 300, H = top + list.length * RH + 150;
    var cv = document.createElement("canvas"); cv.width = W; cv.height = H; var c = cv.getContext("2d");
    var logos = {}; list.forEach(function (x) { if (x.logo) logos[x.logo] = 1; });
    var srcs = Object.keys(logos);
    return Promise.all([loadImg(new URL("assets/logo.png", location.href).href)].concat(srcs.map(loadImg))).then(function (im) {
      var lg = {}; srcs.forEach(function (s, i) { lg[s] = im[i + 1]; });
      c.fillStyle = "#000"; c.fillRect(0, 0, W, H);
      if (im[0]) { var lh = 74, lw = im[0].width * lh / im[0].height; c.drawImage(im[0], 60, 54, lw, lh); }
      c.textAlign = "right"; c.fillStyle = "#aaaab0"; c.font = "700 26px " + MONO;
      c.fillText(new Date($("date").value + "T12:00:00Z").toLocaleDateString("en-US", { timeZone: "UTC", weekday: "short", month: "short", day: "numeric", year: "numeric" }).toUpperCase(), W - 60, 102);
      c.textAlign = "left";
      var allFinal = list.every(function (x) { return x.final || x.status === "DNP"; });
      c.fillStyle = "#fff"; c.font = "800 64px " + SF; c.fillText(allFinal ? "Final recap" : "Recap so far", 60, 226);
      var so = list.filter(standout).length, wins = list.filter(function (x) { return x.final && x.final.won; }).length, fin = list.filter(function (x) { return x.final; }).length;
      c.fillStyle = "#aaaab0"; c.font = "700 24px " + MONO;
      c.fillText((list.length + " CLIENTS" + (fin ? " · " + wins + "-" + (fin - wins) + " IN FINALS" : "") + (so ? " · " + so + " STANDOUT" + (so === 1 ? "" : "S") : "")).toUpperCase(), 62, 268);
      // column heads
      var cols = [["PTS", 1, 640], ["REB", 5, 730], ["AST", 6, 820]];
      list.forEach(function (x, i) {
        var y = top + i * RH, tc = teamColor(x);
        c.fillStyle = i % 2 ? "#121218" : "#18181f"; rr(c, 48, y, W - 96, RH - 8, 14); c.fill();
        if (standout(x)) { c.strokeStyle = "#a8961c"; c.lineWidth = 2; c.stroke(); }
        if (tc) { c.fillStyle = "#" + tc; rr(c, 48, y, 8, RH - 8, 4); c.fill(); }
        var img = lg[x.logo]; if (img) { var k = Math.min(44 / img.width, 44 / img.height); c.drawImage(img, 76 + (44 - img.width * k) / 2, y + 16 + (44 - img.height * k) / 2, img.width * k, img.height * k); }
        c.fillStyle = "#fff"; c.font = "700 30px " + SF; c.fillText(fit(c, x.p.name, 300), 136, y + 36);
        c.fillStyle = "#aaaab0"; c.font = "500 22px " + SF; c.fillText(fit(c, (x.site === "A" ? "at " : "vs ") + oppName(x), 300), 136, y + 64);
        var played = points(x) >= 0 && x.status !== "DNP";
        c.textAlign = "right";
        if (!played) { c.fillStyle = "#aaaab0"; c.font = "700 26px " + SF; c.fillText(x.status === "DNP" ? "DNP" : fit(c, x.status || "", 300), 820, y + 50); }
        else cols.forEach(function (col) {
          var v = x.stats[col[1]] == null ? "—" : String(x.stats[col[1]]);
          c.fillStyle = "#fff"; c.font = "800 34px " + SF; c.fillText(v, col[2], y + 42);
          c.fillStyle = "#77777f"; c.font = "700 16px " + MONO; c.fillText(col[0], col[2], y + 66);
        });
        var res = x.final ? (x.final.won ? "W " : "L ") + x.final.text : x.live ? liveLead(x).score : "";
        c.fillStyle = x.final ? (x.final.won ? "#3fbf6f" : "#e5484d") : x.live ? (liveLead(x).ahead >= 0 ? "#3fbf6f" : "#e5484d") : "#aaaab0";
        c.font = "800 28px " + SF; c.fillText(res, W - 76, y + 42);
        c.fillStyle = "#77777f"; c.font = "700 16px " + MONO; c.fillText(x.final ? "FINAL" : x.live ? "LIVE" : "", W - 76, y + 66);
        c.textAlign = "left";
      });
      c.fillStyle = "#aaaab0"; c.font = "700 24px " + MONO; c.textAlign = "center";
      c.fillText("MOMENTOUS SPORTS PARTNERS", W / 2, H - 60); c.textAlign = "left";
      return new Promise(function (ok) { cv.toBlob(function (b) { ok(b); }, "image/png"); });
    });
  }
  function shareRecap(btn) {
    var list = lines.filter(function (x) { return x.final || x.live || points(x) >= 0; });
    if (!list.length) { $("notice").textContent = "No client lines to share for this date yet."; return; }
    list.sort(function (a, b) { return (standout(b) - standout(a)) || (Number(b.stats[1]) || 0) - (Number(a.stats[1]) || 0) || a.p.name.localeCompare(b.p.name); });
    btn.classList.add("busy");
    drawRecap(list).then(function (blob) {
      btn.classList.remove("busy");
      var name = "momentous-recap-" + $("date").value + ".png", text = "Momentous clients, " + $("dateLabel").textContent;
      var file = blob && window.File ? new File([blob], name, { type: "image/png" }) : null;
      if (file && navigator.canShare && navigator.canShare({ files: [file] })) return navigator.share({ files: [file], title: "Recap", text: text }).catch(function () {});
      if (blob) { var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000); $("notice").textContent = "Saved the recap picture."; }
    }, function () { btn.classList.remove("busy"); $("notice").textContent = "Couldn't make the recap picture. Try again."; });
  }
  // The date box shows a centered label; tapping anywhere on it opens the calendar
  (function () {
    var dp = document.querySelector(".datepick"); if (!dp) return;
    dp.addEventListener("click", function (e) { var i = $("date"); if (e.target === i && i.showPicker) { try { e.preventDefault(); i.showPicker(); } catch (err) {} } });
  })();
  function toggleRow(r) {
    var k = r.getAttribute("data-line"); expanded[k] = !expanded[k];
    var x = shown.filter(function (l) { return l.p.slug + "@" + l.game === k; })[0];
    if (!x) { render(); return; }
    var open = expanded[k], next = r.nextElementSibling && r.nextElementSibling.classList.contains("plays") ? r.nextElementSibling : null;
    r.classList.toggle("open", open); r.setAttribute("aria-expanded", open);
    var chev = r.querySelector(".chev"); if (chev) chev.textContent = open ? "▴" : "▾";
    if (open && !next) { var t = document.createElement("template"); t.innerHTML = playLog(x); var el = t.content.firstElementChild; if (el) { el.classList.add("opening"); r.after(el); el.getBoundingClientRect(); setTimeout(function () { el.classList.remove("opening"); }, 16); } }
    if (!open && next) { next.classList.add("closing"); setTimeout(function () { next.remove(); }, 180); }
    cardCache[k] = cardHtml(x);
  }
  $("leaderboard").addEventListener("keydown", function (e) {
    var r = e.target.closest(".play-row"); if (r && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); toggleRow(r); }
  });
  document.addEventListener("click", function (e) {
    var sh = e.target.closest(".card-share");
    if (sh) { e.stopPropagation(); shareCard(sh.getAttribute("data-share"), sh); return; }
    var r = e.target.closest(".play-row");
    if (r && !e.target.closest("a")) { toggleRow(r); return; }
    var b = e.target.closest("button"); if (!b) return;
    if (b.dataset.game !== undefined) { var g = games[Number(b.dataset.game)]; filter = filter === g.id ? "" : g.id; render(); }
    if (b.id === "boxClose") { filter = ""; render(); }
    if (b.id === "pdf") { exportPDF(); return; }
    if (b.id === "recap") { shareRecap(b); return; }
    if (b.id === "prevDay" || b.id === "nextDay") {
      var d = new Date(($("date").value || pacificDate()) + "T12:00:00Z");
      d.setUTCDate(d.getUTCDate() + (b.id === "nextDay" ? 1 : -1));
      $("date").value = d.toISOString().slice(0, 10); loadDate(); return;
    }
    if (["archive", "today", "retry"].indexOf(b.id) !== -1) { if (b.id !== "retry") $("date").value = b.id === "today" ? pacificDate() : ARCH.date; loadDate(); }
  });
  $("date").onchange = loadDate;
  $("date").value = new URLSearchParams(location.search).get("date") || pacificDate();
  if (document.body.classList.contains("tonight") && $("date").value !== pacificDate()) { var th = document.querySelector(".tn-head h1"); if (th) th.textContent = "Summary"; }
  T.footer();
  // Show the last saved scores right away, before the sheets and ESPN answer
  (function () { var d = $("date").value, sv = d !== ARCH.date && savedDay(d); if (sv) { apply(sv); loading = false; render(); } })();
  // Sheet-fed clients (Washburn) load first so their lines are ready
  Promise.all([window.SHEET ? window.SHEET.ready : Promise.resolve(), watchReady]).then(loadDate);

  // Pull fresh scores for the day on screen without clearing it
  function refreshNow() {
    var v = version, date = $("date").value;
    return live(date).then(function (r) {
      if (v !== version) return; apply(r); saveDay(date, r);
      var notes = addManual($("date").value);
      $("notice").innerHTML = (r.some(function (x) { return x.failed; }) ? "Some box scores are pending. " : "") + manualNotice(notes);
      render();
    }, function () { if (v === version) $("notice").textContent = "Refresh unavailable. Showing the last received update."; });
  }
  document.addEventListener("visibilitychange", function () {
    if (!document.hidden && !loading && $("date").value === pacificDate()) refreshNow();
  });
  setInterval(function () {
    if (document.hidden || loading || $("date").value !== pacificDate()) return;
    refreshNow();
  }, 60000);

  // Pull to refresh (phones): drag down from the top of the page
  (function () {
    var ind = document.createElement("div"); ind.className = "ptr"; ind.innerHTML = '<span class="ptr-spin"></span><span class="ptr-txt">Pull to refresh</span>';
    document.body.appendChild(ind);
    var y0 = null, dy = 0, busy = false, LIMIT = 70;
    function show(h, txt) { ind.style.setProperty("--pull", Math.min(h, 90) + "px"); ind.classList.toggle("on", h > 6); if (txt) ind.querySelector(".ptr-txt").textContent = txt; }
    document.addEventListener("touchstart", function (e) { if (busy || window.scrollY > 0 || e.touches.length !== 1) { y0 = null; return; } y0 = e.touches[0].clientY; dy = 0; }, { passive: true });
    document.addEventListener("touchmove", function (e) {
      if (y0 == null) return;
      dy = (e.touches[0].clientY - y0) * 0.5;
      if (dy <= 0 || window.scrollY > 0) { show(0); return; }
      show(dy, dy > LIMIT ? "Release to refresh" : "Pull to refresh");
    }, { passive: true });
    document.addEventListener("touchend", function () {
      if (y0 == null) return; y0 = null;
      if (dy > LIMIT && !busy) {
        busy = true; ind.classList.add("busy"); show(56, "Refreshing…");
        (loading ? Promise.resolve() : refreshNow()).then(function () {}, function () {}).then(function () { busy = false; ind.classList.remove("busy"); show(0); });
      } else show(0);
    });
  })();
})();

// Tonight panel: the Tonight screen opens over the Gameboard and closes with the X, the backdrop or Esc
(function () {
  var open = document.getElementById("tonightOpen"), sheet = document.getElementById("tonightSheet");
  if (!open || !sheet) return;
  var frame = document.getElementById("tonightFrame");
  function show() {
    // Summarize the day the Gameboard is showing, not always today
    var dEl = document.getElementById("date"), day = dEl && dEl.value || "";
    var src = "tonight.html?embed=1" + (day ? "&date=" + encodeURIComponent(day) : "");
    if (frame.getAttribute("src") !== src) frame.setAttribute("src", src);
    sheet.hidden = false; document.documentElement.classList.add("sheet-open");
    setTimeout(function () { document.getElementById("tonightClose").focus(); }, 30);
  }
  function hide() { sheet.hidden = true; document.documentElement.classList.remove("sheet-open"); open.focus(); }
  open.addEventListener("click", show);
  document.getElementById("tonightClose").addEventListener("click", hide);
  document.getElementById("tonightBack").addEventListener("click", hide);
  sheet.addEventListener("click", function (e) { if (e.target === sheet) hide(); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !sheet.hidden) hide(); });
})();
