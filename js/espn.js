/*
 * ESPN loader. Uses ESPN's public JSON feeds, the same source as the
 * Gameboard. Results are saved in the browser (see policy below) so pages open instantly.
 * If ESPN is unreachable, pages still render with the data file only.
 */
(function () {
  var HOSTS = ["https://site.web.api.espn.com", "https://site.api.espn.com"];
  var PATH = "/apis/common/v3/sports/basketball/mens-college-basketball/athletes/";
  // Saved copies live in localStorage so the installed app opens instantly, even after it was closed.
  // fresh: use the saved copy as is. keep: past fresh, show the saved copy right away and refresh it
  // in the background for next time. Game logs are never shown stale (they change during games).
  var MIN = 60 * 1000;
  function policy(k) {
    if (/\/gamelog/.test(k)) return { fresh: 5 * MIN, keep: 0 };
    if (/\/schedule/.test(k)) return { fresh: 15 * MIN, keep: 60 * MIN };
    if (/\/stats/.test(k)) return { fresh: 15 * MIN, keep: 12 * 60 * MIN };
    return { fresh: 24 * 60 * MIN, keep: 14 * 24 * 60 * MIN }; // bios and the rest
  }
  var store = (function () { try { localStorage.setItem("espn:t", "1"); localStorage.removeItem("espn:t"); return localStorage; } catch (e) { return sessionStorage; } })();
  function cacheRead(k) { try { var v = JSON.parse(store.getItem(k)); if (v && v.t) return v; } catch (e) {} return null; }
  function cacheGet(k) { var v = cacheRead(k); return v && Date.now() - v.t < policy(k).fresh ? v.d : null; }
  function cacheStale(k) { var v = cacheRead(k), pl = policy(k); return v && pl.keep && Date.now() - v.t < pl.keep ? v.d : null; }
  function evict() { // drop the oldest third of saved ESPN copies when storage is full
    var items = [];
    for (var i = 0; i < store.length; i++) { var k = store.key(i); if (k && /^espn(site)?:/.test(k) && k !== "espn:learnedIds") { var v = cacheRead(k); items.push([k, v ? v.t : 0]); } }
    items.sort(function (a, b) { return a[1] - b[1]; }).slice(0, Math.ceil(items.length / 3) || 1).forEach(function (x) { store.removeItem(x[0]); });
  }
  function cacheSet(k, d) {
    var s; try { s = JSON.stringify({ t: Date.now(), d: d }); } catch (e) { return; }
    try { store.setItem(k, s); } catch (e) { evict(); try { store.setItem(k, s); } catch (e2) {} }
  }
  // Serve the saved copy now and fetch a new one quietly; returns null when there is nothing usable
  // Offline or ESPN down: any saved copy, however old, beats an error
  function lastResort(key, err) { var v = cacheRead(key); if (v) { window.MSP_STALE = true; return v.d; } throw err; }
  function staleThen(key, refetch) { var old = cacheStale(key); if (old) { refetch().catch(function () {}); return Promise.resolve(old); } return null; }

  function getJSON(suffix) {
    var key = "espn:" + suffix, hit = cacheGet(key);
    if (hit) return Promise.resolve(hit);
    var quick = staleThen(key, fetchIt); if (quick) return quick;
    return fetchIt();
    function fetchIt() { i = 0; return attempt(); }
    var i = 0;
    function attempt() {
      if (i >= HOSTS.length) { try { return Promise.resolve(lastResort(key, new Error("ESPN unavailable"))); } catch (e) { return Promise.reject(e); } }
      var url = HOSTS[i++] + PATH + suffix;
      var ctl = window.AbortController ? new AbortController() : null;
      var timer = ctl ? setTimeout(function () { ctl.abort(); }, 12000) : null;
      return fetch(url, ctl ? { signal: ctl.signal } : {}).then(function (r) {
        clearTimeout(timer);
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.json();
      }).then(function (d) { cacheSet(key, d); return d; }, function () { clearTimeout(timer); return attempt(); });
    }
  }

  // Season averages, one row per season, oldest first.
  function parseStats(json, catName) {
    var cats = (json && json.categories) || [];
    var cat = cats.filter(function (c) { return c.name === (catName || "averages"); })[0] || (catName ? null : cats[0]);
    if (!cat || !cat.statistics) return null;
    var labels = cat.labels || [];
    var teams = json.teams || {};
    var rows = cat.statistics.map(function (s) {
      var vals = {};
      labels.forEach(function (l, i) { vals[l] = (s.stats || [])[i]; });
      var t = teams[s.teamId] || {};
      return {
        season: (s.season && (s.season.displayName || s.season.year)) || "",
        year: (s.season && s.season.year) || "",
        team: t.displayName || t.location || t.name || "",
        teamId: s.teamId || "", slug: s.teamSlug || "",
        stats: vals
      };
    });
    var career = null;
    if (cat.totals && cat.totals.length) { career = {}; labels.forEach(function (l, i) { career[l] = cat.totals[i]; }); }
    return { labels: labels, rows: rows, career: career };
  }

  function parseBio(json) {
    var a = (json && json.athlete) || {};
    var bp = a.displayBirthPlace || (a.birthPlace ? [a.birthPlace.city, a.birthPlace.state].filter(Boolean).join(", ") : "");
    return {
      position: (a.position && (a.position.displayName || a.position.name)) || "",
      height: a.displayHeight || "",
      weight: a.displayWeight || "",
      hometown: bp,
      jersey: a.jersey || "",
      experience: (a.displayExperience) || (a.experience && a.experience.displayValue) || "",
      teamId: (a.team && a.team.id) || "",
      // Used by the Watchlist (players who aren't in data/players.js)
      name: a.displayName || "",
      team: (a.team && (a.team.location || a.team.displayName)) || "",
      teamLogo: (a.team && ((a.team.logos || [])[0] || {}).href) || (a.team && a.team.id ? "https://a.espncdn.com/i/teamlogos/ncaa/500/" + a.team.id + ".png" : ""),
      headshot: (a.headshot && a.headshot.href) || ""
    };
  }

  function stats(id) { return id ? getJSON(encodeURIComponent(id) + "/stats").then(parseStats) : Promise.reject(new Error("no id")); }
  function bio(id) { return id ? getJSON(encodeURIComponent(id)).then(parseBio) : Promise.reject(new Error("no id")); }

  // Run tasks with a small concurrency limit so 50 players do not flood ESPN.
  function pool(items, limit, fn) {
    var i = 0;
    function next() { if (i >= items.length) return Promise.resolve(); var it = items[i++]; return Promise.resolve(fn(it)).catch(function () {}).then(next); }
    var runners = []; for (var k = 0; k < Math.min(limit, items.length); k++) runners.push(next());
    return Promise.all(runners);
  }

  // Pick a stat by any of several label spellings.
  function pick(vals, keys) { for (var i = 0; i < keys.length; i++) if (vals[keys[i]] != null && vals[keys[i]] !== "") return vals[keys[i]]; return "—"; }

  // ---- Game log for one season (season = ESPN year, e.g. 2027 for 2026-27)
  function parseGamelog(json) {
    if (!json) return null;
    var labels = json.labels || [];
    var evMeta = json.events || {};
    var games = [];
    (json.seasonTypes || []).forEach(function (st) {
      (st.categories || []).forEach(function (c) {
        (c.events || []).forEach(function (e) {
          var m = evMeta[e.eventId] || {};
          var opp = m.opponent || {};
          var vals = {};
          labels.forEach(function (l, i) { vals[l] = (e.stats || [])[i]; });
          games.push({
            id: e.eventId, date: m.gameDate || "", type: st.displayName || "",
            opp: opp.displayName || opp.abbreviation || "", oppLogo: opp.logo || "",
            atVs: m.atVs || "", result: m.gameResult || "", score: m.score || "", stats: vals
          });
        });
      });
    });
    games.sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); });
    var seen = {}; games = games.filter(function (g) { if (seen[g.id]) return false; seen[g.id] = 1; return true; });
    var seasons = [];
    (json.filters || []).forEach(function (f) {
      if (f.name === "season") (f.options || []).forEach(function (o) { seasons.push({ value: String(o.value), label: o.displayValue || String(o.value) }); });
    });
    return { labels: labels, games: games, seasons: seasons };
  }
  function gamelog(id, season) {
    if (!id) return Promise.reject(new Error("no id"));
    return getJSON(encodeURIComponent(id) + "/gamelog" + (season ? "?season=" + encodeURIComponent(season) : "")).then(parseGamelog);
  }

  // ---- Team schedule (site API, same host the Gameboard uses)
  var SITE = "https://site.api.espn.com/apis/site/v2/sports/basketball/mens-college-basketball/";
  function siteJSON(path) {
    var key = "espnsite:" + path, hit = cacheGet(key);
    if (hit) return Promise.resolve(hit);
    function fetchIt() {
      return fetch(SITE + path).then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
        .then(function (d) { if (path.indexOf("teams?") !== 0) cacheSet(key, d); return d; });
    }
    return staleThen(key, fetchIt) || fetchIt().catch(function (err) { return lastResort(key, err); });
  }
  var ALIASES = { "Miami": ["Miami (FL)"], "Saint Mary's": ["Saint Mary's (CA)", "St. Mary's"], "UC San Diego": ["UCSD"], "Charleston": ["College of Charleston"], "UConn": ["Connecticut"], "Mississippi State": ["Mississippi St."], "San José State": ["San Jose State"] };
  var norm = function (s) { return String(s == null ? "" : s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, ""); };
  // ESPN team list, cached: names -> id and id -> { name, logo }.
  var teamIndexP = null;
  function teamIndex() {
    if (window.ESPN_TEAMS) {
      if (!teamIndexP) {
        var out = { byName: {}, byId: {} };
        Object.keys(window.ESPN_TEAMS).forEach(function (id) {
          var t = window.ESPN_TEAMS[id];
          (t.names || []).forEach(function (n) { out.byName[norm(n)] = id; });
          out.byId[id] = { name: t.name, short: t.short, logo: t.logo, color: t.color };
        });
        teamIndexP = Promise.resolve(out);
      }
      return teamIndexP;
    }
    var key = "espn:teamindex3", idx = cacheGet(key);
    if (idx) return Promise.resolve(idx);
    if (!teamIndexP) teamIndexP = siteJSON("teams?limit=1000").then(function (j) {
      var out = { byName: {}, byId: {} };
      ((((j.sports || [])[0] || {}).leagues || [{}])[0].teams || []).forEach(function (t) {
        t = t.team || t;
        [t.location, t.displayName, t.shortDisplayName, t.nickname].forEach(function (n) { if (n) out.byName[norm(n)] = t.id; });
        out.byId[t.id] = { name: t.displayName || t.location || "", short: t.location || t.shortDisplayName || "", logo: ((t.logos || [])[0] || {}).href || "", color: t.color || "" };
      });
      cacheSet(key, out); return out;
    });
    return teamIndexP;
  }
  // ESPN team id -> conference name, from the conference list (groups). Best effort.
  var confP = null;
  function conferences() {
    if (window.ESPN_TEAMS) {
      var m = {}; Object.keys(window.ESPN_TEAMS).forEach(function (id) { if (window.ESPN_TEAMS[id].conf) m[id] = window.ESPN_TEAMS[id].conf; });
      return Promise.resolve(m);
    }
    var key = "espn:conf1", hit = cacheGet(key);
    if (hit) return Promise.resolve(hit);
    if (!confP) confP = fetch(SITE + "groups").then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); }).then(function (j) {
      var out = {};
      (function walk(node, conf) {
        if (!node || typeof node !== "object") return;
        if (Array.isArray(node)) { node.forEach(function (x) { walk(x, conf); }); return; }
        var here = node.teams && node.name ? (node.name || node.shortName || node.abbreviation) : conf;
        (node.teams || []).forEach(function (t) { t = t.team || t; if (t && t.id && here) out[t.id] = here; });
        walk(node.children, here); walk(node.groups, here);
      })(j.groups || j, null);
      cacheSet(key, out); return out;
    });
    return confP;
  }
  function teamIdFor(school) {
    return teamIndex().then(function (m) {
      var names = [school].concat(ALIASES[school] || []);
      for (var i = 0; i < names.length; i++) if (m.byName[norm(names[i])]) return m.byName[norm(names[i])];
      throw new Error("team not found");
    });
  }
  // "lafayette-leopards" -> "Lafayette Leopards" (fallback only)
  function prettySlug(s) {
    return String(s || "").split("-").filter(Boolean).map(function (w) { return w.charAt(0).toUpperCase() + w.slice(1); }).join(" ");
  }
  // Display name and logo for a season row's team.
  function teamOf(row, idx, fallback) {
    var info = (idx && row.teamId && idx.byId[row.teamId]) || {};
    return {
      name: info.name || row.team || prettySlug(row.slug) || fallback || "",
      logo: info.logo || row.logo || (row.teamId ? "https://a.espncdn.com/i/teamlogos/ncaa/500/" + row.teamId + ".png" : "")
    };
  }
  function schedule(teamId) {
    return siteJSON("teams/" + encodeURIComponent(teamId) + "/schedule").then(function (j) {
      return (j.events || []).map(function (e) {
        var c = (e.competitions || [])[0] || {};
        var sides = c.competitors || [];
        var us = sides.filter(function (s) { return String((s.team || {}).id) === String(teamId); })[0] || sides[0] || {};
        var them = sides.filter(function (s) { return s !== us; })[0] || {};
        var st = ((c.status || e.status || {}).type) || {};
        var tv = ((c.broadcasts || [])[0] || {}).media;
        return {
          id: e.id, date: e.date, completed: !!st.completed, state: st.state || "", detail: st.shortDetail || "",
          home: us.homeAway === "home", neutral: !!c.neutralSite,
          opp: (them.team || {}).displayName || (them.team || {}).location || "",
          oppLogo: ((them.team || {}).logos || [{}])[0].href || (them.team || {}).logo || "",
          tv: tv ? tv.shortName || "" : ""
        };
      });
    });
  }

  // Conference standings for every team, loaded once: id -> { conf: "3-1", place: 2, of: 11 }
  // Place follows conference record once league play starts, ESPN's standings order before that.
  var standingsP = null;
  function standings() {
    if (!standingsP) standingsP = fetch("https://site.api.espn.com/apis/v2/sports/basketball/mens-college-basketball/standings")
      .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .then(function (j) {
        var out = {};
        (j.children || []).forEach(function (g) {
          var rows = ((g.standings || {}).entries || []).map(function (e) {
            var st = {}; (e.stats || []).forEach(function (x) { st[x.type || x.name] = x; });
            var w = Number((st.vsconf_wins || {}).value) || 0, l = Number((st.vsconf_losses || {}).value) || 0;
            return { id: String(e.team.id), w: w, l: l, pct: w + l ? w / (w + l) : 0, seed: Number((st.playoffseed || {}).value) || 999 };
          });
          var played = rows.filter(function (r) { return r.w + r.l; }).length;
          // Before league play, ESPN's own order (by overall record); after, conference record, then ESPN's order
          rows.slice().sort(function (a, b) { return played ? (b.pct - a.pct || b.w - a.w || a.l - b.l || a.seed - b.seed) : a.seed - b.seed; }).forEach(function (r, i) {
            out[r.id] = { conf: r.w + "-" + r.l, place: i + 1, of: rows.length };
          });
        });
        return out;
      });
    return standingsP;
  }
  // Team record ("10-1") from the schedule feed, plus the conference record and place
  function teamRecord(teamId) {
    var rec = siteJSON("teams/" + encodeURIComponent(teamId) + "/schedule").then(function (j) { return (j.team || {}).recordSummary || ""; });
    return Promise.all([rec, standings().catch(function () { return {}; })]).then(function (r) {
      var s = r[1][String(teamId)] || {};
      return { record: r[0], conf: s.conf || "", place: s.place || 0, of: s.of || 0 };
    });
  }

  // Season-by-season totals plus the career total row.
  function totals(id) {
    return getJSON(encodeURIComponent(id) + "/stats").then(function (j) { return parseStats(j, "totals"); });
  }

  // Career highs from every season's game log.
  var HIGH_KEYS = [
    ["PTS", "PTS"], ["REB", "REB"], ["AST", "AST"], ["FG", "FG", true],
    ["3PM", "3PT", true], ["FT", "FT", true], ["STL", "STL"], ["BLK", "BLK"]
  ];
  function num(v, made) {
    if (v == null) return NaN;
    var s = String(v); if (made) s = s.split("-")[0];
    return parseFloat(s);
  }
  function etDay(iso) {
    var d = new Date(iso); if (isNaN(d)) return "";
    return new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
  }
  // Best value before a given ET day (YYYY-MM-DD), ignoring games on that day. null if no earlier games.
  function priorBest(h, label, day) {
    var x = (h.highs || []).filter(function (z) { return z.label === label; })[0];
    if (!x) return null;
    var prior = x.values.filter(function (v) { return v.day !== day; });
    return prior.length ? Math.max.apply(null, prior.map(function (v) { return v.value; })) : null;
  }
  function highs(id) {
    return gamelog(id, "").then(function (first) {
      var seasons = first.seasons.map(function (o) { return o.value; });
      var rest = seasons.slice(1);
      var logs = [{ season: (first.seasons[0] || {}).label || "", log: first }];
      return pool(rest, 3, function (yr) {
        return gamelog(id, yr).then(function (g) {
          logs.push({ season: (first.seasons.filter(function (o) { return o.value === yr; })[0] || {}).label || yr, log: g });
        });
      }).then(function () {
        var games = 0;
        var out = HIGH_KEYS.map(function (k) {
          var best = null, values = [];
          logs.forEach(function (L) {
            L.log.games.forEach(function (g) {
              var v = num(g.stats[k[1]], k[2]);
              if (isNaN(v)) return;
              values.push({ value: v, day: etDay(g.date) });
              if (!best || v > best.value || (v === best.value && String(g.date) > String(best.date))) {
                best = { value: v, date: g.date, opp: g.opp, atVs: g.atVs, result: g.result, score: g.score, season: L.season };
              }
            });
          });
          return { label: k[0], key: k[1], best: best, values: values };
        });
        logs.forEach(function (L) { games += L.log.games.length; });
        return { highs: out, games: games, seasons: logs.length };
      });
    });
  }

  // The 8 tracked stats: [display label, ESPN label, made-part of a pair]
  var TRACKED = [["PTS", "PTS"], ["REB", "REB"], ["AST", "AST"], ["FG", "FG", true], ["3PM", "3PT", true], ["FT", "FT", true], ["STL", "STL"], ["BLK", "BLK"]];
  function tracked(stats) {
    var out = {};
    TRACKED.forEach(function (k) { out[k[0]] = num(stats && stats[k[1]], k[2]); });
    return out;
  }
  // Career totals for the tracked stats: ESPN's career row, else the sum of seasons.
  function careerTotals(t) {
    if (!t || !t.rows.length) return null;
    if (t.career) return tracked(t.career);
    var out = {};
    TRACKED.forEach(function (k) {
      out[k[0]] = t.rows.reduce(function (a, r) { var v = num(r.stats[k[1]], k[2]); return a + (isNaN(v) ? 0 : v); }, 0);
    });
    return out;
  }


  // ---- Clients ESPN doesn't carry (data/history.js): the same shapes as the ESPN helpers above,
  // so profiles and the Milestones page treat them like everyone else. The live sheet wins for the
  // current season; the saved rows fill any game the sheet doesn't have yet.
  function local(pid) {
    var H = window.HISTORY && window.HISTORY[pid];
    if (!H) return null;
    var P = ((window.PORTAL && window.PORTAL.players) || []).filter(function (x) { return x.id === pid; })[0] || {};
    var SITE = { h: "vs", a: "@", n: "vs" };
    // Wait for the live sheet (at most 5 seconds) so the current season uses its numbers
    var ready = function (fn) { var sh = window.SHEET && window.SHEET.ready; return (sh ? Promise.race([sh.catch(function () {}), new Promise(function (ok) { setTimeout(ok, 5000); })]) : Promise.resolve()).then(fn); };
    function sheetLine(day) { var L = window.SHEET && window.SHEET.lines && window.SHEET.lines[P.school]; return L && L[day]; }
    function fromRow(r) {
      return { MIN: String(r[4]), FG: r[5], "3PT": r[6], FT: r[7], OREB: String(r[8]), DREB: String(r[9]), REB: String(r[10]), PF: String(r[11]),
        AST: String(r[12]), TO: String(r[13]), BLK: String(r[14]), STL: String(r[15]), PTS: String(r[16]) };
    }
    var MS_GAMES = ((window.MANUAL_SCHEDULES || {})[P.school] || {}).games || [];
    function games(sn, isLast) {
      var out = sn.games.map(function (r) {
        var st = fromRow(r), sl = isLast ? sheetLine(r[0]) : null;
        if (sl) ["MIN", "PTS", "FG", "3PT", "FT", "REB", "AST", "STL", "BLK", "TO"].forEach(function (k) { if (sl[k] != null && sl[k] !== "") st[k] = String(sl[k]); });
        if (sl && st.REB !== String(r[10])) { delete st.OREB; delete st.DREB; } // the sheet changed REB, so the saved split no longer adds up
        var m = isLast ? MS_GAMES.filter(function (x) { return x.date === r[0]; })[0] || {} : {};
        return { id: "", day: r[0], date: m.start || r[0] + "T19:00:00-06:00", opp: r[1] + (r[2] === "n" ? " (N)" : ""), oppLogo: "", atVs: SITE[r[2]], site: r[2], started: !!r[3], result: m.result || "", score: m.score || "", stats: st };
      });
      // Sheet games newer than the saved rows (the season keeps going)
      if (isLast) {
        var L = window.SHEET && window.SHEET.lines && window.SHEET.lines[P.school], have = {};
        out.forEach(function (g) { have[g.day] = 1; });
        var ms = ((window.MANUAL_SCHEDULES || {})[P.school] || {}).games || [];
        Object.keys(L || {}).forEach(function (day) {
          if (have[day]) return;
          var sl = L[day], m = ms.filter(function (x) { return x.date === day; })[0] || {};
          out.push({ id: "", day: day, date: day + "T19:00:00-06:00", opp: m.opp || "", oppLogo: "", atVs: m.site === "away" ? "@" : "vs", result: m.result || "", score: m.score || "",
            stats: { MIN: String(sl.MIN || ""), PTS: String(sl.PTS || ""), FG: sl.FG || "", "3PT": sl["3PT"] || "", FT: sl.FT || "", REB: String(sl.REB || ""), AST: String(sl.AST || ""), STL: String(sl.STL || ""), BLK: String(sl.BLK || ""), TO: String(sl.TO || "") } });
        });
        out.sort(function (a, b) { return a.day.localeCompare(b.day); });
      }
      return out;
    }
    function seasonGames() { return H.seasons.map(function (sn, i) { return { sn: sn, games: games(sn, i === H.seasons.length - 1) }; }); }
    function made(v) { return parseFloat(String(v).split("-")[0]) || 0; }
    function att(v) { return parseFloat(String(v).split("-")[1]) || 0; }
    function sum(list, k) { return list.reduce(function (a, g) { var v = parseFloat(g.stats[k]); return a + (isNaN(v) ? 0 : v); }, 0); }
    function pair(list, k) { return list.reduce(function (a, g) { return a + made(g.stats[k]); }, 0) + "-" + list.reduce(function (a, g) { return a + att(g.stats[k]); }, 0); }
    function seasonRows(avg) {
      return seasonGames().map(function (x) {
        var L = x.games, n = L.length || 1, st = { GP: String(L.length), GS: String(L.filter(function (g) { return g.started; }).length) };
        var pct = function (k) { var a = L.reduce(function (s, g) { return s + att(g.stats[k]); }, 0); return a ? (100 * L.reduce(function (s, g) { return s + made(g.stats[k]); }, 0) / a).toFixed(1) : "0.0"; };
        ["MIN", "PTS", "REB", "AST", "STL", "BLK", "TO", "PF", "OREB", "DREB"].forEach(function (k) { st[k] = avg ? (sum(L, k) / n).toFixed(1) : String(sum(L, k)); });
        ["FG", "3PT", "FT"].forEach(function (k) { st[k] = avg ? (L.reduce(function (s, g) { return s + made(g.stats[k]); }, 0) / n).toFixed(1) + "-" + (L.reduce(function (s, g) { return s + att(g.stats[k]); }, 0) / n).toFixed(1) : pair(L, k); });
        st["FG%"] = pct("FG"); st["3P%"] = pct("3PT"); st["FT%"] = pct("FT");
        return { season: x.sn.season, year: x.sn.year, team: x.sn.school, teamId: "", slug: "", logo: (window.TP && window.TP.teamOf ? window.TP.teamOf(P).logo : "") || "", stats: st };
      });
    }
    return {
      stats: function () { return ready(function () { return { labels: [], rows: seasonRows(true), career: null }; }); },
      totals: function () { return ready(function () { return { labels: [], rows: seasonRows(false), career: null }; }); },
      gamelog: function (year) { return ready(function () {
        var all = seasonGames(), pick = all.filter(function (x) { return !year || String(x.sn.year) === String(year); });
        var x = pick[pick.length - 1] || all[all.length - 1];
        return { labels: [], games: x.games.slice().reverse(), seasons: all.slice().reverse().map(function (y) { return { value: y.sn.year, label: y.sn.season }; }) };
      }); },
      // Games still to play this season, from the hand-kept schedule (for milestone projections)
      upcoming: function () {
        var now = Date.now() - 3 * 3600e3;
        return Promise.resolve(MS_GAMES.filter(function (g) { return !g.result && new Date(g.start || g.date).getTime() > now; }).map(function (g) {
          return { id: "", date: g.start || g.date + "T19:00:00-06:00", completed: false, state: "pre", home: g.site === "home", neutral: g.site === "neutral", opp: g.opp, oppLogo: "", tv: "" };
        }));
      },
      highs: function () { return ready(function () {
        var all = seasonGames(), n = 0;
        var out = HIGH_KEYS.map(function (k) {
          var best = null, values = [];
          all.forEach(function (x) { x.games.forEach(function (g) {
            var v = num(g.stats[k[1]], k[2]); if (isNaN(v)) return;
            values.push({ value: v, day: g.day });
            if (!best || v > best.value || (v === best.value && g.date > best.date)) best = { value: v, date: g.date, opp: g.opp, atVs: g.atVs, result: g.result, score: g.score, season: x.sn.season };
          }); });
          return { label: k[0], key: k[1], best: best, values: values };
        });
        all.forEach(function (x) { n += x.games.length; });
        return { highs: out, games: n, seasons: all.length };
      }); }
    };
  }

  window.ESPN = { local: local, teamRecord: teamRecord, etDay: etDay, stats: stats, bio: bio, pool: pool, pick: pick, gamelog: gamelog, totals: totals, highs: highs, priorBest: priorBest, tracked: tracked, careerTotals: careerTotals, TRACKED: TRACKED, teamIdFor: teamIdFor, teamIndex: teamIndex, conferences: conferences, teamOf: teamOf, schedule: schedule };
})();
