/*
 * Milestone thresholds for career totals. Edit freely.
 * Keys match the tracked stats: PTS, REB, AST, FG (made), 3PM, FT (made), STL, BLK.
 */
window.MILESTONES = {
  PTS: [250, 500, 750, 1000, 1250, 1500, 1750, 2000, 2250, 2500, 2750, 3000],
  REB: [100, 250, 500, 750, 1000, 1250],
  AST: [100, 250, 500, 750, 1000],
  FG: [100, 250, 500, 750],
  "3PM": [50, 100, 200, 300],
  FT: [250, 500],
  STL: [50, 100, 200, 300],
  BLK: [50, 100, 200, 300]
};
// How close (as a share of the milestone) a player must be to show as "approaching".
window.MILESTONE_WINDOW = 0.15;
// The key milestones Owen picked, per player. These are the only ones shown in gold with a star
// and pulled into the spotlight at the top of the Milestones page. Every other milestone gets a plain white outline.
window.KEY_MILESTONES = {
  "pearson-carmichael": { PTS: [500] },
  "dylan-williamson": { PTS: [1500] },
  "brandon-jennings": { PTS: [500], STL: [100] },
  "jordan-pope": { PTS: [2000] },
  "malik-mack": { PTS: [1500] },
  "jacoi-hutchinson": { PTS: [1000] },
  "rodney-rice": { PTS: [1000] }
};
window.MILESTONE_IS_MAJOR = function (stat, t, playerId) {
  var k = window.KEY_MILESTONES[playerId];
  return !!(k && k[stat] && k[stat].indexOf(Number(t)) !== -1);
};
