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
  window.MS = { analyze: analyze };
})();
