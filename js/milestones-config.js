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
// The big ones: shown with a star and pulled into the spotlight at the top of the page.
// Points: 500, then every 250 from 1,000. Rebounds and assists: every 250. Threes: 200 and 300. FG: 250 and 500. Steals and blocks: every 100.
window.MILESTONE_IS_MAJOR = function (stat, t) {
  if (stat === "PTS") return t === 500 || (t >= 1000 && t % 250 === 0);
  if (stat === "REB" || stat === "AST") return t >= 250 && t % 250 === 0;
  if (stat === "3PM") return t === 200 || t === 300;
  if (stat === "FG") return t === 250 || t === 500;
  if (stat === "STL" || stat === "BLK") return t >= 100 && t % 100 === 0;
  return false;
};
