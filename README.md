# Momentous Sports Partners · Gameboard and Client Profiles

One site for every Momentous client. The look, roster, headshots and logo come from the Momentous Gameboard.

- `index.html`: the **Gameboard** (home page). Daily scoreboard and stat leaders for every client, live from ESPN, with a date picker and the saved Dec 5 recap (`data/gameboard-archive.js`).
- `profiles.html`: **Client Profiles**. Every client in stat rows with season averages, year filters and search.
- `milestones.html`: **Career Totals and Milestones**. Milestone watch (reached this season, approaching) and a sortable leaderboard of career totals or career highs in PTS, REB, AST, FG, 3PM, FT, STL and BLK. Thresholds live in `js/milestones-config.js`. Each row opens `career.html?id=<player-id>` with that client's highs, season-by-season totals and milestones.
- `birthdays.html`: **Birthdays**. Next 30 days as cards, then every birthday by month starting with the current month. Data in `data/birthdays.js` (month and day only).
- `player.html?id=<player-id>`: one client's profile with bio, season tiles, career history, upcoming schedule, game log (pick any season), comparison, film, resources and contact.

## Data

Everything is in **`data/players.js`**. Stats, bio, schedule and game logs load live in the browser from ESPN using each player's `espnId` (the same public feed the Gameboard uses). If a schedule doesn't show, add `espnTeamId` for that player. Type in only what ESPN doesn't have: status, archetypes, scouting notes, film links, resources and comparisons. Set `hidden: true` to leave a player off Client Profiles; they still show on the Gameboard.

## Schools ESPN doesn't cover

`data/manual-schedules.js` holds full schedules for schools that aren't on ESPN (Washburn, Division II). Those games show on the Gameboard on their dates, with a note and box score link on those days only, and on the client's profile as upcoming games and results. Add a result and box score link after each game.

## Running it

Static site, no build step. Open `index.html` or host the folder on GitHub Pages. When you change CSS or JS, bump the `?v=` number in the HTML files so browsers load the new files.

All game times show in Eastern time.

## Weekly email

`.github/workflows/weekly-email.yml` emails this week's client birthdays and milestones in reach every Monday at 6 AM Pacific (the schedule's timezone field handles PST and PDT). The script is `scripts/weekly-email/weekly-email.mjs`; it reads `data/birthdays.js`, `data/players.js` and `js/milestones-config.js` plus ESPN. "On pace" means this season's average over this week's games reaches the milestone; "Stretch" means it is within 1.5x of that.

Setup, in the repo's Settings > Secrets and variables > Actions: add secrets `GMAIL_USER` (the Gmail address that sends), `GMAIL_APP_PASSWORD` (a Google app password for that account) and `EMAIL_TO` (where it goes). To test, run the workflow from the Actions tab with "dry run" checked; the built email is saved as a downloadable artifact. Scheduled runs only fire from the repo's default branch.
