/*
 * Milestone thresholds for career totals. Edit freely.
 * Keys match the tracked stats: PTS, REB, AST, FG (made), 3PM, FT (made), STL, BLK.
 */
window.MILESTONES = {
  PTS: [500, 750, 1000, 1250, 1500, 1750, 2000, 2250, 2500],
  REB: [100, 250, 500, 750, 1000, 1250],
  AST: [100, 250, 500, 750, 1000],
  FG: [100, 250, 500, 750],
  "3PM": [100, 200, 300],
  FT: [250, 500],
  STL: [100, 200],
  BLK: [100, 200]
};
// How close (as a share of the milestone) a player must be to show as "approaching".
window.MILESTONE_WINDOW = 0.15;
