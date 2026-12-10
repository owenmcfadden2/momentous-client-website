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
      experience: (a.displayExperience) || (a.experience && a.experience.displayValue) || ""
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

  window.ESPN = { stats: stats, bio: bio, pool: pool, pick: pick };
})();
