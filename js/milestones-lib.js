(function () {
  var M = window.MILESTONES || {};
  // Milestones reached (all), reached this season, and the next one up, per stat.
  function analyze(career, season) {
    var out = [];
    Object.keys(M).forEach(function (k) {
      var total = career ? career[k] : NaN;
      if (isNaN(total)) return;
      var before = season && !isNaN(season[k]) ? total - season[k] : null;
      var reached = M[k].filter(function (t) { return total >= t; });
      var next = M[k].filter(function (t) { return total < t; })[0];
      out.push({
        stat: k, total: total,
        reached: reached,
        thisSeason: before == null ? [] : reached.filter(function (t) { return before < t; }),
        next: next || null, remaining: next ? next - total : null, pct: next ? total / next : 1
      });
    });
    return out;
  }

  // ESPN season year now: 2027 for the 2026-27 season (seasons start in the fall).
  function seasonYear(d) { d = d || new Date(); return d.getMonth() >= 6 ? d.getFullYear() + 1 : d.getFullYear(); }

  // This season's per-game pace. Prefers ESPN's averages rows; falls back to totals / GP.
  // Returns null when the latest row is not this season.
  function isCurrent(row) {
    if (!row) return false;
    var y = seasonYear();
    return String(row.year) === String(y) || String(row.season).indexOf(String(y - 1) + "-" + String(y).slice(2)) === 0;
  }
  function pace(avg, tot) {
    var E = window.ESPN, per = {}, gp = NaN, teamId = "";
    var a = avg && avg.rows && avg.rows[avg.rows.length - 1];
    var t = tot && tot.rows && tot.rows[tot.rows.length - 1];
    if (isCurrent(a)) {
      var v = E.tracked(a.stats);
      Object.keys(v).forEach(function (k) { per[k] = v[k]; });
      gp = parseFloat(a.stats.GP); teamId = a.teamId || "";
    } else if (isCurrent(t)) {
      gp = parseFloat(t.stats.GP);
      if (!(gp > 0)) return null;
      var w = E.tracked(t.stats);
      Object.keys(w).forEach(function (k) { per[k] = isNaN(w[k]) ? NaN : w[k] / gp; });
      teamId = t.teamId || "";
    } else return null;
    if (!teamId && isCurrent(t)) teamId = t.teamId || "";
    return { perGame: per, gp: gp, teamId: teamId };
  }

  // Remaining games for a team (not finished yet), cached per team.
  var upcomingP = {};
  function upcoming(teamId) {
    if (!teamId) return Promise.resolve([]);
    if (!upcomingP[teamId]) upcomingP[teamId] = window.ESPN.schedule(teamId).then(function (g) {
      var now = Date.now() - 3 * 3600 * 1000;
      return g.filter(function (x) { return !x.completed && new Date(x.date).getTime() > now; }).sort(function (a, b) { return new Date(a.date) - new Date(b.date); });
    }, function () { return []; });
    return upcomingP[teamId];
  }

  // Which upcoming game a milestone should fall in at this season's pace.
  // Returns { n, game } when it lands on the schedule, { n, beyond: true } when it is past the last game,
  // or null when there is no pace to project from.
  function project(m, pc, games) {
    if (!m || !m.next || !pc) return null;
    var avg = pc.perGame[m.stat];
    if (!(avg > 0)) return null;
    var n = Math.max(1, Math.ceil(m.remaining / avg));
    if (games && games.length >= n) return { n: n, game: games[n - 1], avg: avg };
    return { n: n, beyond: true, avg: avg };
  }

  // "Sat, Jan 10 vs Lafayette" style label, Eastern time.
  function gameLabel(pj) {
    if (!pj) return "";
    if (pj.beyond) return "After this season (about " + pj.n + " games at this pace)";
    var g = pj.game, d = new Date(g.date);
    var day = d.toLocaleDateString("en-US", { timeZone: "America/New_York", weekday: "short", month: "short", day: "numeric" });
    return day + " " + (g.home ? "vs" : g.neutral ? "vs" : "at") + " " + g.opp + (pj.n === 1 ? " (next game)" : " (" + pj.n + " games out)");
  }

  window.MS = { analyze: analyze, pace: pace, upcoming: upcoming, project: project, gameLabel: gameLabel, seasonYear: seasonYear };
})();
