/*
 * ESPN loader. Uses ESPN's public JSON feeds, the same source as the
 * Gameboard. Results are cached in the browser for 30 minutes.
 * If ESPN is unreachable, pages still render with the data file only.
 */
(function () {
  var HOSTS = ["https://site.web.api.espn.com", "https://site.api.espn.com"];
  var PATH = "/apis/common/v3/sports/basketball/mens-college-basketball/athletes/";
  var TTL = 30 * 60 * 1000;

  function cacheGet(k) {
    try { var v = JSON.parse(sessionStorage.getItem(k)); if (v && Date.now() - v.t < TTL) return v.d; } catch (e) {}
    return null;
  }
  function cacheSet(k, d) { try { sessionStorage.setItem(k, JSON.stringify({ t: Date.now(), d: d })); } catch (e) {} }

  function getJSON(suffix) {
    var key = "espn:" + suffix, hit = cacheGet(key);
    if (hit) return Promise.resolve(hit);
    var i = 0;
    function attempt() {
      if (i >= HOSTS.length) return Promise.reject(new Error("ESPN unavailable"));
      var url = HOSTS[i++] + PATH + suffix;
      var ctl = window.AbortController ? new AbortController() : null;
      var timer = ctl ? setTimeout(function () { ctl.abort(); }, 12000) : null;
      return fetch(url, ctl ? { signal: ctl.signal } : {}).then(function (r) {
        clearTimeout(timer);
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.json();
      }).then(function (d) { cacheSet(key, d); return d; }, function () { clearTimeout(timer); return attempt(); });
    }
    return attempt();
  }

  // Season averages, one row per season, oldest first.
  function parseStats(json) {
    var cats = (json && json.categories) || [];
    var cat = cats.filter(function (c) { return c.name === "averages"; })[0] || cats[0];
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
        team: t.displayName || t.location || t.name || s.teamSlug || "",
        stats: vals
      };
    });
    return { labels: labels, rows: rows };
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
      teamId: (a.team && a.team.id) || ""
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
    return fetch(SITE + path).then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .then(function (d) { if (path.indexOf("teams?") !== 0) cacheSet(key, d); return d; });
  }
  var ALIASES = { "Miami": ["Miami (FL)"], "Saint Mary's": ["Saint Mary's (CA)", "St. Mary's"], "UC San Diego": ["UCSD"], "Charleston": ["College of Charleston"], "UConn": ["Connecticut"], "Mississippi State": ["Mississippi St."], "San José State": ["San Jose State"] };
  var norm = function (s) { return String(s == null ? "" : s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, ""); };
  function teamIdFor(school) {
    var key = "espn:teamindex", idx = cacheGet(key);
    var p = idx ? Promise.resolve(idx) : siteJSON("teams?limit=1000").then(function (j) {
      var out = {};
      (((j.sports || [])[0] || {}).leagues || [{}])[0].teams.forEach(function (t) {
        t = t.team || t; [t.location, t.displayName, t.shortDisplayName, t.nickname].forEach(function (n) { if (n) out[norm(n)] = t.id; });
      });
      cacheSet(key, out); return out;
    });
    return p.then(function (m) {
      var names = [school].concat(ALIASES[school] || []);
      for (var i = 0; i < names.length; i++) if (m[norm(names[i])]) return m[norm(names[i])];
      throw new Error("team not found");
    });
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

  window.ESPN = { stats: stats, bio: bio, pool: pool, pick: pick, gamelog: gamelog, teamIdFor: teamIdFor, schedule: schedule };
})();
