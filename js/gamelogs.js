/*
 * Game Log + HC: every game on a client's 2026-27 schedule with the opponent's head coach,
 * the stat line and result. Shown on the player page (player.html?id=...&view=log) under
 * the same banner as the profile. Standout games are highlighted.
 * Data: data/game-logs.js (Owen's workbook), with newer games filled in from ESPN.
 */
(function () {
  var T = window.TP, E = window.ESPN, esc = T.esc;
  var LOGS = ((window.GAME_LOGS && window.GAME_LOGS.players) || []).slice()
    .sort(function (a, b) { return a.name.localeCompare(b.name); });
  var roster = (window.PORTAL && window.PORTAL.players) || [];
  var norm = function (s) { return String(s == null ? "" : s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]/g, ""); };
  var STANDOUT = 18; // same line as the Gameboard
  var COLS = [["MIN", 3], ["PTS", 4], ["FG", 5], ["3PT", 6], ["FT", 7], ["REB", 8], ["AST", 9], ["STL", 10], ["BLK", 11], ["TO", 12]];
  var espnRows = {}; // slug -> { 'YYYY-MM-DD': row overrides }

  function slug(n) { return String(n).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); }
  function client(name) {
    var k = norm(name);
    return roster.filter(function (p) { return norm(p.name) === k || (p.aka || []).some(function (a) { return norm(a) === k; }); })[0] || null;
  }
  LOGS.forEach(function (l) { l.p = client(l.name); l.slug = l.p ? l.p.id : slug(l.name); if (l.p) l.name = l.p.name; });
  LOGS.sort(function (a, b) { return a.name.localeCompare(b.name); });

  var onUpdate = function () {};
  function find(id) { return LOGS.filter(function (l) { return l.slug === id; })[0] || null; }

  function pair(v) { var m = String(v == null ? "" : v).match(/^(\d+)\s*-\s*(\d+)$/); return m ? [Number(m[1]), Number(m[2])] : null; }
  function n(v) { var x = parseFloat(v); return isNaN(x) ? 0 : x; }
  function played(r) { return r[3] !== "" && r[3] != null || r[4] !== "" && r[4] != null; }
  function score(r) {
    if (!played(r)) return -99;
    var fg = pair(r[5]) || [0, 0], ft = pair(r[7]) || [0, 0];
    return n(r[4]) + 0.8 * n(r[8]) + n(r[9]) + 1.5 * n(r[10]) + 1.5 * n(r[11]) - 0.3 * (fg[1] - fg[0]) - 0.15 * (ft[1] - ft[0]) - 0.4 * n(r[12]);
  }
  function standout(r) { return r[15] === 1 || score(r) >= STANDOUT; }
  // Gold trim for a top-tier night: the classic box-score efficiency formula at 17.5 or better
  function elite(r) {
    if (!played(r) || !standout(r)) return false;
    var fg = pair(r[5]) || [0, 0], ft = pair(r[7]) || [0, 0];
    return n(r[4]) + 0.4 * fg[0] - 0.7 * fg[1] - 0.4 * (ft[1] - ft[0]) + 0.42 * n(r[8]) + n(r[10]) + 0.7 * n(r[9]) + 0.7 * n(r[11]) - 0.4 * n(r[18]) - n(r[12]) >= 17.5;
  }
  function isDate(d) { return /^\d{4}-\d{2}-\d{2}$/.test(d); }
  function fmtDate(d) {
    if (!isDate(d)) return String(d || "").replace(/\n/g, " ");
    return new Date(d + "T12:00:00Z").toLocaleDateString("en-US", { timeZone: "UTC", weekday: "short", month: "short", day: "numeric" });
  }
  // "109-96 Miami (FL)" + won -> "W 109-96"; loss shows the client's score first.
  function result(r) {
    var m = String(r[13] || "").match(/(\d+)\s*-\s*(\d+)/);
    if (!m || r[17] == null) return r[13] ? '<span class="muted">' + esc(r[13]) + "</span>" : "";
    var a = Math.max(+m[1], +m[2]), b = Math.min(+m[1], +m[2]);
    return '<span class="final ' + (r[17] ? "won" : "lost") + '"><b>' + (r[17] ? "W" : "L") + "</b> " + (r[17] ? a + "-" + b : b + "-" + a) + "</span>";
  }

  // Rows for the current client, with ESPN results merged into games the workbook hasn't filled yet.
  function sitePrefix(site) { return site === "neutral" ? "vs. " : site === "away" ? "at " : ""; }
  function rowsFor(l) {
    var extra = espnRows[l.slug] || {}, sheet = !!(l.p && l.p.statsSheet), seen = {};
    var out = l.rows.map(function (r) {
      seen[r[0]] = 1;
      // A stats sheet is the source of truth, so it also corrects games already filled in
      if (!isDate(r[0]) || !extra[r[0]]) return r;
      // Games already in the import keep their line, but pick up fouls from the live log
      if (played(r) && !sheet) { if (extra[r[0]][18] == null || r[18] != null) return r; var k = r.slice(); k[18] = extra[r[0]][18]; return k; }
      var e = extra[r[0]], c = r.slice();
      if (sheet && e.opp) c[1] = sitePrefix(e.site) + e.opp;
      [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 18].forEach(function (i) { if (e[i] != null) c[i] = e[i]; });
      if (e.res) { c[13] = e.res; c[17] = e.won; }
      c.fromEspn = true;
      return c;
    });
    // Games on the sheet that the workbook doesn't have yet
    if (sheet) Object.keys(extra).forEach(function (d) {
      if (seen[d] || !extra[d].opp) return;
      var e = extra[d], c = [d, sitePrefix(e.site) + e.opp, "", "", "", "", "", "", "", "", "", "", "", "", "", 0, "", null];
      [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 18].forEach(function (i) { if (e[i] != null) c[i] = e[i]; });
      if (e.res) { c[13] = e.res; c[17] = e.won; }
      out.push(c);
    });
    return sheet ? out.sort(function (a, b) { return String(a[0]).localeCompare(String(b[0])); }) : out;
  }

  // Team logos and conferences (ESPN), loaded once.
  var teamIdx = null, confMap = {}, CONF = window.CONFERENCES || { list: {}, schools: {} };
  var OPP_ALIAS = { "cal": "California", "bu": "Boston University", "binghampton": "Binghamton", "unc": "North Carolina", "umass": "Massachusetts",
    "uconn": "UConn", "ucsd": "UC San Diego", "fiu": "FIU", "fau": "Florida Atlantic", "smu": "SMU", "tcu": "TCU", "byu": "BYU", "vcu": "VCU",
    "ucf": "UCF", "lsu": "LSU", "usc": "USC", "ucla": "UCLA", "unlv": "UNLV", "utep": "UTEP", "utsa": "UTSA", "ole miss": "Ole Miss",
    "miami": "Miami", "miami (fl)": "Miami", "saint mary's": "Saint Mary's", "st. mary's": "Saint Mary's", "san jose state": "San José State",
    "college of charleston": "Charleston", "arkansas pine-bluff": "Arkansas-Pine Bluff", "texas a&m-corpus christi": "Texas A&M-Corpus Christi",
    "usc upstate": "South Carolina Upstate", "ulm": "UL Monroe", "louisiana-monroe": "UL Monroe", "appalachian state": "App State",
    "albany": "UAlbany", "canisus": "Canisius", "st. joes": "Saint Joseph's", "st. joe's": "Saint Joseph's", "csun": "Cal State Northridge",
    "uncw": "UNC Wilmington", "niu": "Northern Illinois", "central connecticut state": "Central Connecticut", "southeastern louisiana": "SE Louisiana",
    "southeasten louisiana": "SE Louisiana", "umes": "Maryland Eastern Shore", "wku": "Western Kentucky", "southern mississippi": "Southern Miss",
    "valpraiso": "Valparaiso", "liu": "Long Island University", "seattle": "Seattle U", "utrgv": "UT Rio Grande Valley",
    "cal baptist": "California Baptist", "sam houston state": "Sam Houston", "loyola (md)": "Loyola Maryland", "usf": "South Florida", "miami (ohio)": "Miami (OH)" };
  var EVENT = /tournament|tourney|championship|madness|tbd|classic|invitational|showcase|bye|festival/i;
  var SITE_TAG = { H: "Home", A: "Away", N: "Neutral" };

  function confKey(name) {
    if (!name) return "";
    var t = String(name).toLowerCase(), list = CONF.list || {};
    // Longest match wins, so "Mid-American" is MAC, not "American".
    var best = "", len = 0;
    for (var k in list) list[k].match.forEach(function (m) { if (t.indexOf(m) !== -1 && m.length > len) { best = k; len = m.length; } });
    return best;
  }
  function confBadge(key, name, big) {
    var c = (CONF.list || {})[key];
    var label = c ? c.label : String(name || "").replace(/\s*(men's basketball|conference)\s*$/i, "");
    if (!label) return "";
    if (c && c.logo) return '<img class="conf-logo' + (big ? " big" : "") + '" src="' + esc(c.logo) + '" alt="' + esc(label) + '" title="' + esc(label) + '">';
    return '<span class="conf-tag' + (big ? " big" : "") + '">' + esc(label) + "</span>";
  }
  function lookup(name) {
    if (!teamIdx) return null;
    var tries = [name, OPP_ALIAS[name.toLowerCase()] || "", name.replace(/\bSt\.$/, "State"), name.replace(/\bState\b/, "St."), name.replace(/^Saint\b/, "St."), name.replace(/^St\.\s/, "Saint ")];
    for (var i = 0; i < tries.length; i++) { var id = tries[i] && teamIdx.byName[norm(tries[i])]; if (id) return id; }
    return null;
  }
  // "vs. Kansas State (Exhibition)" -> { name: "Kansas State", site: "N", logo, conf }
  function opp(raw) {
    var t = String(raw || "").replace(/\s+/g, " ").trim(), site = "H";
    if (/^vs\.?\s+/i.test(t)) { site = "N"; t = t.replace(/^vs\.?\s+/i, ""); }
    else if (/^(at|@)\s+/i.test(t)) { site = "A"; t = t.replace(/^(at|@)\s+/i, ""); }
    var tag = "", m = t.match(/\s*\(([^)]*)\)\s*$/);
    if (m && !/^(fl|oh|ohio|ca|pa|ny|md)$/i.test(m[1])) { tag = m[1]; t = t.slice(0, m.index).trim(); }
    if (EVENT.test(t) || !t) return { name: String(raw || "").trim(), event: true };
    var id = lookup(t), info = id && teamIdx.byId[id] || {};
    var ck = confKey(id && confMap[id]);
    // Not in ESPN's Division I list: mark it Non DI (only once the list has loaded)
    var nonD1 = !!teamIdx && !id;
    return { name: t, tag: tag, site: site, logo: info.logo || "", nonD1: nonD1,
      conf: nonD1 ? '<span class="conf-tag nond1">Non DI</span>' : id && confMap[id] ? confBadge(ck, confMap[id]) : "" };
  }
  function logoImg(o, cls, color) {
    return o.logo ? '<img class="' + cls + '" src="' + esc(o.logo) + '" alt="" loading="lazy">'
      : '<i class="' + cls + ' ph"' + (color ? ' style="background:' + esc(color) + '"' : "") + "></i>";
  }
  function schoolLogo(school) {
    var id = teamIdx && lookup(school);
    return id && teamIdx.byId[id] ? teamIdx.byId[id] : null;
  }
  function avg(rows, i) {
    var v = rows.filter(function (r) { return r[i] !== "" && r[i] != null && !isNaN(parseFloat(r[i])); });
    return v.length ? (v.reduce(function (a, r) { return a + n(r[i]); }, 0) / v.length).toFixed(1) : "—";
  }
  function monthOf(d) { return isDate(d) ? new Date(d + "T12:00:00Z").toLocaleDateString("en-US", { timeZone: "UTC", month: "long" }) : ""; }

  // "5-9" -> " 56%" (nothing when there were no attempts)
  function pct(v) { var m = String(v == null ? "" : v).match(/^(\d+)\s*-\s*(\d+)$/); return m && +m[2] ? ' <em class="gl-pct">' + Math.round(100 * m[1] / m[2]) + "%</em>" : ""; }
  var soOnly = false, openRows = {};
  function section(l) {
    var p = l.p || {}, rows = rowsFor(l);
    var today = new Date().toISOString().slice(0, 10);
    var so = rows.filter(standout), html = "";

    // Game log: same rows as the profile's season game log, with the opposing head coach under each opponent.
    // Played games open to the full stat line.
    var body = "", count = 0;
    var cell = function (v) { return v === "" || v == null ? "—" : v; };
    rows.forEach(function (r, i) {
      var on = played(r), dnp = /^DNP/i.test(String(r[3])) || /^DNP/i.test(String(r[4]));
      var s = on && !dnp && standout(r), up = !on && (isDate(r[0]) ? r[0] >= today : !!r[0]), o = opp(r[1]);
      if (soOnly && !s) return;
      if (o.event) { body += '<div class="gl-event"><span>' + esc(fmtDate(r[0])) + "</span>" + esc(o.name) + "</div>"; return; }
      count++;
      var live = on && !dnp, id = l.slug + ":" + i, open = live && !!openRows[id];
      var dt = isDate(r[0]) ? new Date(r[0] + "T12:00:00Z") : null;
      var date = dt ? '<span class="gl-date"><b>' + esc(dt.toLocaleDateString("en-US", { timeZone: "UTC", month: "short", day: "numeric" })) + "</b><small>" +
        esc(dt.toLocaleDateString("en-US", { timeZone: "UTC", weekday: "short" })) + "</small></span>" : '<span class="gl-date"><b>' + esc(fmtDate(r[0])) + "</b></span>";
      var pre = o.site === "A" ? "@ " : "vs ";
      var res = live ? result(r) : dnp ? (r[13] ? result(r) : "") : up ? '<span class="muted">Upcoming</span>' : "";
      var prev = live ? [["PTS", 4], ["REB", 8], ["AST", 9]].map(function (k) { return "<span><b>" + esc(cell(r[k[1]])) + "</b><small>" + k[0] + "</small></span>"; }).join("")
        : dnp ? '<span class="dnp-tag">DNP</span>' : "";
      var full = open ? '<div class="gl-full">' + [["MIN", 3], ["PTS", 4], ["REB", 8], ["AST", 9], ["STL", 10], ["BLK", 11], ["TO", 12], ["PF", 18], ["FG", 5], ["3PT", 6], ["FT", 7]].map(function (k) {
        if (k[0] === "PF" && (r[18] === "" || r[18] == null)) return "";
        return "<span><small>" + k[0] + "</small><b>" + esc(cell(r[k[1]])) + "</b>" + (k[1] >= 5 && k[1] <= 7 ? pct(r[k[1]]) : "") + "</span>";
      }).join("") + "</div>" : "";
      body += '<div class="gl-game hc' + (s ? " strong" : "") + (s && elite(r) ? " elite" : "") + (up ? " upcoming" : "") + (dnp ? " dnp" : "") + (open ? " open" : "") + '"' +
        (live ? ' role="button" tabindex="0" aria-expanded="' + open + '" data-lg="' + esc(id) + '"' : "") + ">" +
        '<div class="gl-line">' + date + '<span class="gl-opp">' + logoImg(o, "ol", r[16]) +
        '<span class="gl-who"><span class="gl-team-n">' + esc(pre + o.name) + (o.tag ? ' <em class="gl-opp-tag">' + esc(o.tag) + "</em>" : "") + "</span>" +
        '<small class="gl-hc">HC <b>' + esc(r[2] || "—") + "</b>" + (o.conf || "") + "</small></span>" + (s ? '<i class="gl-so" title="Standout"></i>' : "") + "</span>" +
        '<span class="gl-res">' + res + "</span>" + '<span class="gl-prev">' + prev + "</span>" + '<span class="gl-chev" aria-hidden="true">' + (live ? (open ? "▴" : "▾") : "") + "</span></div>" + full + "</div>";
    });
    html += '<section class="section"><div class="bar"><h2>Game log</h2><span class="dateline gl-key"><button type="button" class="so-filter" id="soFilter" aria-pressed="' + soOnly + '" title="' + (soOnly ? "Show every game" : "Show only standout games") + '"><i class="key-strong"></i>Standout games' + (soOnly ? " only" : "") + " · " + so.length + "</button></span></div>" +
      (soOnly && !count ? '<p class="empty">No standout games yet this season.</p>' : '<div class="gl-list gl-hc-list">' + body + "</div>") + "</section>";

    return html;
  }

  // Fill games played since the import from the client's ESPN game log.
  function loadEspn(l) {
    if (l.p && l.p.statsSheet && window.SHEET) {
      if (espnRows[l.slug]) return;
      espnRows[l.slug] = {};
      window.SHEET.ready.then(function () {
        var map = {};
        (window.SHEET.games[l.p.id] || []).forEach(function (g) {
          var s = g.stats, num = function (v) { return v === "" ? "" : isNaN(+v) ? v : +v; };
          var sc = String(g.score || "").match(/(\d+)-(\d+)/);
          map[g.date] = { opp: g.opp, site: g.site, 3: num(s.MIN), 4: num(s.PTS), 5: s.FG, 6: s["3PT"], 7: s.FT, 8: num(s.REB), 9: num(s.AST), 10: num(s.STL), 11: num(s.BLK), 12: num(s.TO), 18: s.PF == null ? null : num(s.PF),
            res: sc ? sc[1] + "-" + sc[2] : "", won: g.result === "W" ? 1 : g.result === "L" ? 0 : null };
        });
        espnRows[l.slug] = map;
        onUpdate();
      });
      return;
    }
    if (!E || !l.p || !l.p.espnId || espnRows[l.slug]) return;
    espnRows[l.slug] = {};
    E.gamelog(l.p.espnId, "").then(function (g) {
      var map = {};
      ((g && g.games) || []).forEach(function (x) {
        var d = E.etDay ? E.etDay(x.date) : String(x.date).slice(0, 10), s = x.stats || {};
        var sc = String(x.score || "").match(/(\d+)\s*-\s*(\d+)/);
        map[d] = { 3: s.MIN, 4: s.PTS, 5: s.FG, 6: s["3PT"], 7: s.FT, 8: s.REB, 9: s.AST, 10: s.STL, 11: s.BLK, 12: s.TO, 18: s.PF,
          res: sc ? sc[1] + "-" + sc[2] : "", won: x.result === "W" ? 1 : x.result === "L" ? 0 : null };
      });
      espnRows[l.slug] = map;
      onUpdate();
    }, function () {});
  }

  if (E && E.teamIndex) E.teamIndex().then(function (m) { teamIdx = m; onUpdate(); }, function () {});
  if (E && E.conferences) E.conferences().then(function (m) { confMap = m || {}; if (teamIdx) onUpdate(); }, function () {});

  document.addEventListener("click", function (e) {
    if (e.target.closest("#soFilter")) { soOnly = !soOnly; onUpdate(); return; }
    var g = e.target.closest(".gl-game[data-lg]");
    if (g && !e.target.closest("a")) { var k = g.getAttribute("data-lg"); openRows[k] = !openRows[k]; onUpdate(); }
  });
  document.addEventListener("keydown", function (e) {
    var g = e.target.closest && e.target.closest(".gl-game[data-lg]");
    if (g && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); var k = g.getAttribute("data-lg"); openRows[k] = !openRows[k]; onUpdate(); }
  });

  window.GAMELOG = {
    ids: function () { return LOGS.filter(function (l) { return l.p && !l.p.hidden; }).map(function (l) { return l.slug; }); },
    has: function (id) { return !!find(id); },
    // HTML for the game log and standout cards; calls back when newer games or logos arrive
    section: function (id) { var l = find(id); if (!l) return '<p class="empty">No game log for this client yet.</p>'; loadEspn(l); return section(l); },
    onUpdate: function (fn) { onUpdate = fn; }
  };
})();
