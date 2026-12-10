# Momentous Sports Partners · Transfer Portal

A shareable site for coaches, GMs and other interested parties to browse Momentous clients in the NCAA Transfer Portal. The look, roster, headshots and logo come from the Momentous Gameboard.

- `index.html`: every player in Gameboard-style stat rows, with year filters and search.
- `gameboard.html`: the Gameboard. Daily scoreboard and stat leaders for every client, live from ESPN, with a date picker and the saved Dec 5 recap (`data/gameboard-archive.js`). Hidden players still show here.
- `player.html?id=<player-id>`: player page with bio, season tiles, career history, comparison, film, resources and contact.

## Data

Everything is in **`data/players.js`**. Stats, position, height, weight, hometown and career history load live in the browser from ESPN using each player's `espnId` (the same public feed the Gameboard uses). Type in only what ESPN does not have: portal status, archetypes, scouting blurb, highlights, film links, resources and comparisons. The comments at the top of the file explain each field. Set `hidden: true` to leave a player off the site.

## Running it

Static site, no build step. Open `index.html` or host the folder on GitHub Pages, Netlify or Vercel.

## Style rules

Gameboard look: black background, `#16161e` rows, circle headshots, Mozilla Headline section titles. Gold `#a8961c` only marks the better number in a comparison. No em dashes in copy, players in the third person.
