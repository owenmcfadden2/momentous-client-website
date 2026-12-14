/*
 * PLAYER DATA
 * ------------------------------------------------------------------
 * Every page is built from this file. The roster, headshots and ESPN
 * ids come from the Momentous Gameboard.
 *
 * Stats, height, weight, position, hometown and career history load
 * live from ESPN using espnId, the same feed the Gameboard uses. You
 * only need to type the things ESPN does not have.
 *
 * Fields:
 *   id           url slug, used in player.html?id=...   (required)
 *   name         full name                              (required)
 *   school       current school
 *   year         year in college (1 to 5)
 *   espnId       ESPN athlete id. Leave "" if ESPN has no page.
 *   photo        path to headshot. "" shows initials.
 *   hidden       true to leave the player off the site
 *   status       short tag such as "In Portal" or "Committed"
 *   position, height, weight, hometown
 *                optional overrides. Use these when ESPN is missing or wrong.
 *   teamLogo     path to a school logo, for schools ESPN doesn't carry.
 *   level        "High School" for high school clients (shown on Client Profiles only)
 *   committed    college a high school client has committed to
 *   statsSheet   "Publish to web" CSV link of a Google Sheet with the player's games and
 *                box score lines (see js/sheet.js). Used when ESPN has no stats.
 *   archetypes   ["Primary", "Other", ...] first one is the white pill
 *   blurb        one or two sentences (third person, no em dashes).
 *                Wrap words in **double stars** for bold.
 *   highlights   ["bullet", ...]
 *   comp         { name, sub, photo, rows: [{ label, player, comp, lowerIsBetter }] }
 *                The better number in each row turns gold. Ties stay plain.
 *   film         [{ title, note, youtube }]   youtube link or video id
 *   resources    [{ label, note, url }]
 */
window.PORTAL = {
  season: "2027",
  contact: {
    name: "Momentous Sports Partners",
    email: "info@momentous-partners.com", // PLACEHOLDER: confirm the real contact address
    site: "https://www.momentous-partners.com/"
  },
  players: [
    {"id": "dylan-williamson", "name": "Dylan Williamson", "school": "Rhode Island", "year": 5, "espnId": "5106727", "photo": "assets/headshots/dylan-williamson.webp"},
    {"id": "tanner-hayhurst", "name": "Tanner Hayhurst", "school": "Western Michigan", "year": 5, "espnId": "5105463", "photo": "assets/headshots/tanner-hayhurst.webp"},
    {"id": "devin-dinkins", "name": "Devin Dinkins", "school": "Delaware", "year": 5, "espnId": "5105895", "photo": "assets/headshots/devin-dinkins.webp"},
    {"id": "isaiah-shaw", "name": "Isaiah Shaw", "school": "UConn", "year": 5, "espnId": "4896885", "photo": "assets/headshots/isaiah-shaw.webp"},
    {"id": "aj-lesburt", "name": "AJ Lesburt", "school": "Merrimack", "year": 5, "espnId": "5106208", "photo": "assets/headshots/aj-lesburt.webp"},
    {"id": "caleb-shaw", "name": "Caleb Shaw", "school": "Grand Canyon", "year": 5, "espnId": "5107860", "photo": "assets/headshots/caleb-shaw.webp"},
    {"id": "seth-trimble", "name": "Seth Trimble", "school": "Louisville", "year": 5, "espnId": "4712836", "photo": "assets/headshots/seth-trimble.webp"},
    {"id": "jordan-pope", "name": "Jordan Pope", "school": "Texas A&M", "year": 5, "espnId": "5105624", "photo": "assets/headshots/jordan-pope.webp"},
    {"id": "rodney-rice", "name": "Rodney Rice", "school": "USC", "year": 4, "espnId": "4684634", "photo": "assets/headshots/rodney-rice.webp"},
    {"id": "jackson-shelstad", "name": "Jackson Shelstad", "school": "Louisville", "year": 4, "espnId": "4845361", "photo": "assets/headshots/jackson-shelstad.webp"},
    {"id": "malik-mack", "name": "Malik Mack", "school": "Providence", "year": 4, "espnId": "5175952", "photo": "assets/headshots/malik-mack.webp"},
    {"id": "cade-phillips", "name": "Cade Phillips", "school": "Texas A&M", "year": 4, "espnId": "4848640", "photo": "assets/headshots/cade-phillips.webp"},
    {"id": "jacob-bannarbie", "name": "Jacob Bannarbie", "school": "Providence", "year": 4, "espnId": "5176263", "photo": "assets/headshots/jacob-bannarbie.webp"},
    {"id": "kayden-fish", "name": "Kayden Fish", "school": "Belmont", "year": 4, "espnId": "5103584", "photo": "assets/headshots/kayden-fish.webp"},
    {"id": "jacoi-hutchinson", "name": "Jacoi Hutchinson", "school": "Troy", "year": 4, "espnId": "4845378", "photo": "assets/headshots/jacoi-hutchinson.webp"},
    {"id": "jaden-winston", "name": "Jaden Winston", "school": "Pacific", "year": 4, "espnId": "5177116", "photo": "assets/headshots/jaden-winston.webp"},
    {"id": "esyah-pippa-white", "name": "Esyah Pippa-White", "school": "Houston Christian", "year": 4, "espnId": "5241668", "photo": "assets/headshots/esyah-pippa-white.webp"},
    {"id": "jack-bachelor", "name": "Jack Bachelor", "school": "Washburn", "year": 4, "espnId": "", "photo": "assets/headshots/jack-bachelor.webp", "position": "Guard", "height": "6' 3\"", "weight": "180 lbs", "hometown": "Topeka, KS", "teamLogo": "assets/teams/washburn.png", "statsSheet": "https://docs.google.com/spreadsheets/d/e/2PACX-1vR3Xyk_9zgvDbWfA4QJ_lzVaOzQTDsfh1IQ7OPTInu7QRig8Op3D10akG4Dh5IvaIdBf-wT8Ynfv2YB/pub?gid=0&single=true&output=csv"},
    {"id": "zain-majeed", "name": "Zain Majeed", "school": "Mater Dei", "level": "High School", "committed": "Princeton", "espnId": "", "photo": "assets/headshots/zain-majeed.webp", "position": "Forward", "height": "6' 8\"", "statsSheet": "https://docs.google.com/spreadsheets/d/e/2PACX-1vR3Xyk_9zgvDbWfA4QJ_lzVaOzQTDsfh1IQ7OPTInu7QRig8Op3D10akG4Dh5IvaIdBf-wT8Ynfv2YB/pub?gid=1750764933&single=true&output=csv", "teamLogo": "assets/teams/mater-dei.png"},
    {"id": "richie-ramirez", "name": "Richie Ramirez", "school": "Mater Dei", "level": "High School", "committed": "Utah Tech", "espnId": "", "photo": "assets/headshots/richie-ramirez.webp", "position": "Guard", "height": "6' 3\"", "statsSheet": "https://docs.google.com/spreadsheets/d/e/2PACX-1vR3Xyk_9zgvDbWfA4QJ_lzVaOzQTDsfh1IQ7OPTInu7QRig8Op3D10akG4Dh5IvaIdBf-wT8Ynfv2YB/pub?gid=2527181&single=true&output=csv", "teamLogo": "assets/teams/mater-dei.png"},
    {"id": "trevor-dickson", "name": "Trevor Dickson", "school": "Modesto Christian", "level": "High School", "committed": "Saint Louis", "espnId": "", "photo": "assets/headshots/trevor-dickson.webp", "position": "Guard", "height": "6' 4\"", "statsSheet": "https://docs.google.com/spreadsheets/d/e/2PACX-1vR3Xyk_9zgvDbWfA4QJ_lzVaOzQTDsfh1IQ7OPTInu7QRig8Op3D10akG4Dh5IvaIdBf-wT8Ynfv2YB/pub?gid=2114722340&single=true&output=csv", "teamLogo": "assets/teams/modesto-christian.png"},
    {"id": "pasha-goodarzi", "name": "Pasha Goodarzi", "school": "San José State", "year": 4, "espnId": "5176252", "photo": "assets/headshots/pasha-goodarzi.webp"},
    {"id": "trent-perry", "name": "Trent Perry", "school": "UCLA", "year": 3, "espnId": "5060706", "photo": "assets/headshots/trent-perry.webp"},
    {"id": "flory-bidunga", "name": "Flory Bidunga", "school": "Louisville", "year": 3, "espnId": "5044426", "photo": "assets/headshots/flory-bidunga.webp"},
    {"id": "brandon-jennings", "name": "Brandon Jennings", "school": "VCU", "year": 3, "espnId": "5239713", "photo": "assets/headshots/brandon-jennings.webp"},
    {"id": "julian-bowie", "name": "Julian Bowie", "school": "Boise State", "year": 3, "espnId": "5241229", "photo": "assets/headshots/julian-bowie.webp"},
    {"id": "alex-chaikin", "name": "Alex Chaikin", "school": "UC San Diego", "year": 3, "espnId": "5243038", "photo": "assets/headshots/alex-chaikin.webp"},
    {"id": "austin-maurer", "name": "Austin Maurer", "school": "Stanford", "year": 3, "espnId": "5241338", "photo": "assets/headshots/austin-maurer.webp"},
    {"id": "isaiah-abraham", "name": "Isaiah Abraham", "school": "Kansas State", "year": 3, "espnId": "5093403", "photo": "assets/headshots/isaiah-abraham.webp"},
    {"id": "jaden-johnson", "name": "Jaden Johnson", "school": "La Salle", "year": 3, "espnId": "5240616", "photo": "assets/headshots/jaden-johnson.webp"},
    {"id": "pearson-carmichael", "name": "Pearson Carmichael", "school": "Boise State", "year": 3, "espnId": "5117627", "photo": "assets/headshots/pearson-carmichael.webp"},
    {"id": "ben-bradford", "name": "Ben Bradford", "school": "Charleston", "year": 3, "espnId": "5239828", "photo": "assets/headshots/ben-bradford.webp"},
    {"id": "malcolm-thomas", "name": "Malcolm Thomas", "school": "Dayton", "year": 3, "espnId": "5101681", "photo": "assets/headshots/malcolm-thomas.webp"},
    {"id": "vangelis-zougris", "name": "Vangelis Zougris", "school": "Saint Mary's", "year": 3, "espnId": "5311969", "photo": "assets/headshots/vangelis-zougris.webp"},
    {"id": "acaden-lewis", "name": "Acaden Lewis", "school": "Miami", "year": 2, "espnId": "5144105", "photo": "assets/headshots/acaden-lewis.webp"},
    {"id": "nyk-lewis", "name": "Nyk Lewis", "school": "VCU", "year": 2, "espnId": "5311890", "photo": "assets/headshots/nyk-lewis.webp"},
    {"id": "winters-grady", "name": "Winters Grady", "school": "Minnesota", "year": 2, "espnId": "5174808", "photo": "assets/headshots/winters-grady.webp"},
    {"id": "isaiah-denis", "name": "Isaiah Denis", "school": "North Carolina", "year": 2, "espnId": "5217193", "photo": "assets/headshots/isaiah-denis.webp"},
    {"id": "christian-gurdak", "name": "Christian Gurdak", "school": "Rutgers", "year": 2, "espnId": "5101850", "photo": "assets/headshots/christian-gurdak.webp"},
    {"id": "omari-witherspoon", "name": "Omari Witherspoon", "school": "George Washington", "year": 2, "espnId": "5237300", "photo": "assets/headshots/omari-witherspoon.webp"},
    {"id": "akbar-waheed", "name": "Akbar Waheed", "school": "St. Bonaventure", "year": 2, "espnId": "5210830", "photo": "assets/headshots/akbar-waheed.webp"},
    {"id": "beckett-currie", "name": "Beckett Currie", "school": "Lafayette", "year": 2, "espnId": "5323980", "photo": "assets/headshots/beckett-currie.webp"},
    {"id": "luke-shaw", "name": "Luke Shaw", "school": "Grand Canyon", "year": 2, "espnId": "5313908", "photo": "assets/headshots/luke-shaw.webp"},
    {"id": "bj-davis-ray", "name": "BJ Davis-Ray", "school": "Northern Kentucky", "year": 2, "espnId": "5041938", "photo": "assets/headshots/bj-davis-ray.webp"},
    {"id": "isaac-carr", "name": "Isaac Carr", "school": "Wake Forest", "year": 2, "espnId": "5237435", "photo": "assets/headshots/isaac-carr.webp"},
    {"id": "dean-hogans", "name": "Dean Hogans", "school": "American", "year": 2, "espnId": "5314445", "photo": "assets/headshots/dean-hogans.webp"},
    {"id": "trey-cady", "name": "Trey Cady", "school": "Denver", "year": 2, "espnId": "5314454", "photo": "assets/headshots/trey-cady.webp"},
    {"id": "darius-bivins", "name": "Darius Bivins", "school": "Saint Mary's", "year": 1, "espnId": "5210403", "photo": "assets/headshots/darius-bivins.webp"},
    {"id": "jordan-sigmon", "name": "Jordan Sigmon", "school": "Western Michigan", "year": 1, "espnId": "5331043", "photo": "assets/headshots/jordan-sigmon.webp"},
    {"id": "jasiah-cannady", "name": "Jasiah Cannady", "school": "UMass Lowell", "year": 1, "espnId": "5144471", "photo": "assets/headshots/jasiah-cannady.webp"},
    {"id": "amir-jones", "name": "Amir Jones", "school": "Colorado", "year": 1, "espnId": "5310624", "photo": "assets/headshots/amir-jones.webp"},
    {"id": "ashton-meeks", "name": "Ashton Meeks", "aka": ["Ace Meeks"], "school": "James Madison", "year": 1, "espnId": "5460913", "photo": "assets/headshots/ashton-meeks.webp"},
    {"id": "shane-pendergrass", "name": "Shane Pendergrass", "school": "George Mason", "year": 1, "espnId": "5308445", "photo": "assets/headshots/shane-pendergrass.webp"},
    {"id": "tristan-reed", "name": "Tristan Reed", "school": "Mississippi State", "year": 1, "espnId": "5210911", "photo": "assets/headshots/tristan-reed.webp"},
    {"id": "lefteris-liotopoulos", "name": "Lefteris Liotopoulos", "school": "St. John's", "year": 3, "espnId": "5145712", "photo": "assets/headshots/lefteris-liotopoulos.webp"},
    {"id": "eric-reibe", "name": "Eric Reibe", "school": "USC", "year": 2, "espnId": "5152763", "photo": "assets/headshots/eric-reibe.webp"},
    {"id": "xaivian-lee", "name": "Xaivian Lee", "school": "Gonzaga", "year": 5, "espnId": "5107169", "photo": "assets/headshots/xaivian-lee.webp"}
  ]
};
// ESPN ids the Gameboard learned from box scores (for clients with no espnId above).
(function () {
  try {
    var learned = JSON.parse(localStorage.getItem("espn:learnedIds") || "{}");
    window.PORTAL.players.forEach(function (p) { if (!p.espnId && learned[p.id]) p.espnId = learned[p.id]; });
  } catch (e) {}
})();
