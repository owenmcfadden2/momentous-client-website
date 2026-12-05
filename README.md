# Momentous Sports Partners · Transfer Portal 2027

A shareable site for coaches, GMs and other interested parties to browse Momentous clients in the NCAA Transfer Portal.

- `index.html`: roster of every player, with position filters and search.
- `player.html?id=<player-id>`: player page with overview, career history, comparison ledger, film, resources and contact.

## Adding or editing players

Everything is driven by **`data/players.js`**. Copy a player block, change the fields, and save. The comments at the top of that file explain every field. The current players are sample data that show the format.

- Headshots: put an image in the repo (for example `img/marcus-hale.jpg`) and set `photo` to its path. With no photo, the player's initials show in the circle.
- Film: set `youtube` to a YouTube link or video id. Empty shows a placeholder frame.
- Comparison ledger: the better number in each row turns gold automatically. Set `lowerIsBetter: true` for stats like turnovers. Ties stay plain.
- Text fields accept `**bold**` for bold white emphasis.

## Running it

It is a static site with no build step. Open `index.html` in a browser, or host the folder on GitHub Pages, Netlify or Vercel.

## Brand rules (keep these)

Near-black and grayscale only. Gold `#a8961c` is reserved for the winning stat cell in comparisons. Orbitron for titles and big numbers, IBM Plex Mono for everything else. No cards or boxes (use 1px `#353535` rules), no italics in body text, no em dashes in copy, players in the third person.
