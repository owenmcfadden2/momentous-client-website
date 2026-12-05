/*
 * PLAYER DATA
 * ------------------------------------------------------------------
 * This is the only file you need to edit to add, remove or update
 * players. Every page on the site is built from it.
 *
 * Everything below is SAMPLE data to show the format. Replace it with
 * real players before sharing the link.
 *
 * Fields (all optional except id and name):
 *   id            unique url slug, used in player.html?id=...
 *   name          full name
 *   photo         path or URL to a headshot (square works best). Leave
 *                 empty to show the player's initials instead.
 *   position, height, weight, class, eligibility, hometown
 *   from          { school, conference }   school they are leaving
 *   status        e.g. "In Portal", "Committed"
 *   archetypes    first entry is the primary archetype (white pill)
 *   blurb         one or two sentences for the roster page
 *   keyStats      up to 3 { label, value } shown on the roster row
 *   heroStats     big numbers on the player page { label, value, rank }
 *   summary       short paragraph (third person, no em dashes)
 *   highlights    bullet list of selling points. Wrap words in **double
 *                 stars** to make them bold white.
 *   history       { columns: [...], rows: [{ season, school, values: [...] }] }
 *                 add focus: true to a row to highlight it
 *   comp          side-by-side ledger against a comparable player.
 *                 { name, sub, photo, rows: [{ label, player, comp, lowerIsBetter }] }
 *                 The better number in each row is highlighted gold.
 *   film          [{ title, note, youtube }]  youtube = video id or full URL.
 *                 Leave youtube empty for a placeholder frame.
 *   resources     [{ label, note, url }]
 */
window.PORTAL = {
  season: "2027",
  updated: "Thursday 12/3",
  contact: {
    name: "Momentous Sports Partners",
    email: "info@momentous-partners.com", // PLACEHOLDER: confirm the real contact address
    site: "https://www.momentous-partners.com/"
  },
  players: [
    {
      id: "marcus-hale",
      name: "Marcus Hale",
      photo: "",
      position: "Guard",
      height: "6'4\"",
      weight: "195 lbs",
      class: "Junior",
      eligibility: "2 years",
      hometown: "Atlanta, GA",
      from: { school: "Northern State", conference: "Mountain Coast" },
      status: "In Portal",
      archetypes: ["Shot Creator", "Pick and Roll Lead", "Two-Way Guard"],
      blurb: "Three-level scorer who led his conference in usage while posting a top-3 assist rate. Defends both guard spots.",
      keyStats: [
        { label: "PPG", value: "18.4" },
        { label: "AST", value: "5.1" },
        { label: "3P%", value: "38.9" }
      ],
      heroStats: [
        { label: "Points per game", value: "18.4", rank: "**2nd** of 14 in conf." },
        { label: "Assists per game", value: "5.1", rank: "**3rd** of 14 in conf." },
        { label: "True shooting", value: "59.7%", rank: "**4th** among conf. guards" }
      ],
      summary: "Marcus Hale is a primary ball handler who carried the **highest usage on his team** for two straight seasons and improved his efficiency each year. He is comfortable creating out of the pick and roll and has the size to guard multiple positions.",
      highlights: [
        "**All-Conference First Team** in 2026/27",
        "Scored 20 or more in **14 games** this season",
        "Assist to turnover ratio of **2.4**, up from 1.6 as a freshman",
        "Has **two years of eligibility** remaining"
      ],
      history: {
        columns: ["GP", "MIN", "PTS", "REB", "AST", "FG%", "3P%"],
        rows: [
          { season: "2024/25", school: "Northern State", values: [29, 22.1, 9.8, 3.0, 2.9, 42.1, 33.0] },
          { season: "2025/26", school: "Northern State", values: [32, 30.4, 14.6, 3.8, 4.2, 44.8, 36.2] },
          { season: "2026/27", school: "Northern State", values: [31, 33.7, 18.4, 4.3, 5.1, 46.3, 38.9], focus: true }
        ]
      },
      comp: {
        name: "Comparable Guard",
        sub: "Power conference starter · 2026/27",
        rows: [
          { label: "PTS", player: 18.4, comp: 16.2 },
          { label: "AST", player: 5.1, comp: 5.1 },
          { label: "REB", player: 4.3, comp: 3.6 },
          { label: "TS%", player: 59.7, comp: 57.4 },
          { label: "TOV", player: 2.1, comp: 2.6, lowerIsBetter: true },
          { label: "STL", player: 1.3, comp: 1.6 }
        ]
      },
      film: [
        { title: "2026/27 Season Highlights", note: "4:12 · All games", youtube: "" },
        { title: "Pick and Roll Package", note: "2:48 · Half-court offense", youtube: "" },
        { title: "Full Game vs. Western Tech", note: "28 PTS · 7 AST", youtube: "" }
      ],
      resources: [
        { label: "Full Game Film (Hudl)", note: "Request access from Momentous", url: "#" },
        { label: "Advanced Stats Report", note: "PDF · Updated weekly", url: "#" },
        { label: "Academic Transcript Summary", note: "Available on request", url: "#" }
      ]
    },
    {
      id: "dante-okafor",
      name: "Dante Okafor",
      photo: "",
      position: "Forward",
      height: "6'9\"",
      weight: "230 lbs",
      class: "Sophomore",
      eligibility: "3 years",
      hometown: "Houston, TX",
      from: { school: "Coastal University", conference: "Southern Atlantic" },
      status: "In Portal",
      archetypes: ["Stretch Four", "Rim Protector"],
      blurb: "Floor-spacing forward with elite shot blocking numbers. Shot 37% from three on high volume for his size.",
      keyStats: [
        { label: "PPG", value: "13.2" },
        { label: "REB", value: "8.7" },
        { label: "BLK", value: "2.3" }
      ],
      heroStats: [
        { label: "Rebounds per game", value: "8.7", rank: "**1st** of 12 in conf." },
        { label: "Blocks per game", value: "2.3", rank: "**2nd** of 12 in conf." },
        { label: "Three point %", value: "37.1%", rank: "on **4.2** attempts per game" }
      ],
      summary: "Dante Okafor anchors a defense at the rim and stretches the floor on offense. He started every game as a sophomore and **did not miss a game** in two seasons.",
      highlights: [
        "**Conference Defensive Player of the Year** finalist",
        "Double-doubles in **11 games**",
        "Three years of eligibility remaining"
      ],
      history: {
        columns: ["GP", "MIN", "PTS", "REB", "BLK", "FG%", "3P%"],
        rows: [
          { season: "2025/26", school: "Coastal University", values: [30, 18.5, 7.1, 5.4, 1.4, 49.2, 31.8] },
          { season: "2026/27", school: "Coastal University", values: [33, 29.0, 13.2, 8.7, 2.3, 51.6, 37.1], focus: true }
        ]
      },
      comp: {
        name: "Comparable Forward",
        sub: "Power conference starter · 2026/27",
        rows: [
          { label: "PTS", player: 13.2, comp: 14.0 },
          { label: "REB", player: 8.7, comp: 7.2 },
          { label: "BLK", player: 2.3, comp: 1.1 },
          { label: "3P%", player: 37.1, comp: 34.5 },
          { label: "FOULS", player: 2.8, comp: 2.8, lowerIsBetter: true }
        ]
      },
      film: [
        { title: "2026/27 Season Highlights", note: "3:35", youtube: "" },
        { title: "Defensive Reel", note: "2:10 · Blocks and contests", youtube: "" }
      ],
      resources: [
        { label: "Full Game Film (Hudl)", note: "Request access from Momentous", url: "#" },
        { label: "Advanced Stats Report", note: "PDF", url: "#" }
      ]
    },
    {
      id: "eli-brooks",
      name: "Eli Brooks",
      photo: "",
      position: "Wing",
      height: "6'6\"",
      weight: "205 lbs",
      class: "Senior",
      eligibility: "1 year",
      hometown: "Chicago, IL",
      from: { school: "Lakeshore College", conference: "Great Lakes" },
      status: "In Portal",
      archetypes: ["3 and D Wing", "Connector"],
      blurb: "Veteran wing who shot over 40% from three and guarded the opponent's best scorer most nights.",
      keyStats: [
        { label: "PPG", value: "12.9" },
        { label: "3P%", value: "41.3" },
        { label: "STL", value: "1.7" }
      ],
      heroStats: [
        { label: "Three point %", value: "41.3%", rank: "**1st** of 10 in conf." },
        { label: "Steals per game", value: "1.7", rank: "**3rd** of 10 in conf." },
        { label: "Career games", value: "118", rank: "**96** starts" }
      ],
      summary: "Eli Brooks is a proven four-year contributor who brings shooting and perimeter defense to a contender. Coaches describe him as a **low-maintenance, high-IQ** starter.",
      highlights: [
        "**All-Defensive Team** two years running",
        "Shot **41.3% from three** on 5.6 attempts per game",
        "One year of eligibility remaining"
      ],
      history: {
        columns: ["GP", "MIN", "PTS", "REB", "STL", "FG%", "3P%"],
        rows: [
          { season: "2023/24", school: "Lakeshore College", values: [28, 15.2, 5.0, 2.4, 0.8, 41.0, 35.1] },
          { season: "2024/25", school: "Lakeshore College", values: [30, 26.8, 9.7, 4.1, 1.3, 43.5, 38.2] },
          { season: "2025/26", school: "Lakeshore College", values: [29, 29.9, 11.4, 4.6, 1.5, 44.2, 39.0] },
          { season: "2026/27", school: "Lakeshore College", values: [31, 31.2, 12.9, 5.0, 1.7, 45.8, 41.3], focus: true }
        ]
      },
      comp: {
        name: "Comparable Wing",
        sub: "Power conference starter · 2026/27",
        rows: [
          { label: "PTS", player: 12.9, comp: 11.8 },
          { label: "3P%", player: 41.3, comp: 39.0 },
          { label: "STL", player: 1.7, comp: 1.2 },
          { label: "REB", player: 5.0, comp: 5.4 }
        ]
      },
      film: [
        { title: "2026/27 Season Highlights", note: "3:02", youtube: "" }
      ],
      resources: [
        { label: "Full Game Film (Hudl)", note: "Request access from Momentous", url: "#" }
      ]
    },
    {
      id: "jalen-price",
      name: "Jalen Price",
      photo: "",
      position: "Guard",
      height: "6'1\"",
      weight: "180 lbs",
      class: "Sophomore",
      eligibility: "3 years",
      hometown: "Philadelphia, PA",
      from: { school: "Bayview State", conference: "Northeast Metro" },
      status: "In Portal",
      archetypes: ["Floor General", "Pressure Defender"],
      blurb: "Pass-first point guard with a 3.1 assist to turnover ratio. Pressures the ball for all 94 feet.",
      keyStats: [
        { label: "PPG", value: "10.6" },
        { label: "AST", value: "6.4" },
        { label: "A/TO", value: "3.1" }
      ],
      heroStats: [
        { label: "Assists per game", value: "6.4", rank: "**1st** of 11 in conf." },
        { label: "Assist to turnover", value: "3.1", rank: "**1st** of 11 in conf." }
      ],
      summary: "Jalen Price runs an offense with poise and rarely turns it over. He took over as the starting point guard midway through his freshman year.",
      highlights: [
        "Led conference in **assists and assist to turnover ratio**",
        "Three years of eligibility remaining"
      ],
      history: {
        columns: ["GP", "MIN", "PTS", "AST", "TOV", "FG%", "3P%"],
        rows: [
          { season: "2025/26", school: "Bayview State", values: [31, 24.0, 7.2, 4.5, 1.8, 40.9, 32.4] },
          { season: "2026/27", school: "Bayview State", values: [32, 32.3, 10.6, 6.4, 2.1, 43.0, 35.6], focus: true }
        ]
      },
      comp: null,
      film: [
        { title: "2026/27 Season Highlights", note: "3:20", youtube: "" }
      ],
      resources: []
    },
    {
      id: "andre-castillo",
      name: "Andre Castillo",
      photo: "",
      position: "Center",
      height: "7'0\"",
      weight: "250 lbs",
      class: "Junior",
      eligibility: "2 years",
      hometown: "San Diego, CA",
      from: { school: "Desert Valley", conference: "Pacific West" },
      status: "Committed",
      archetypes: ["Post Scorer", "Rebounder"],
      blurb: "Physical seven footer who finished 64% at the rim and ranked top 20 nationally in offensive rebound rate.",
      keyStats: [
        { label: "PPG", value: "15.0" },
        { label: "REB", value: "10.2" },
        { label: "FG%", value: "61.8" }
      ],
      heroStats: [
        { label: "Rebounds per game", value: "10.2", rank: "**1st** of 12 in conf." },
        { label: "Field goal %", value: "61.8%", rank: "**2nd** of 12 in conf." }
      ],
      summary: "Andre Castillo is a true back to the basket center who controls the glass on both ends.",
      highlights: [
        "**16 double-doubles** this season",
        "Top 20 nationally in **offensive rebound rate**"
      ],
      history: {
        columns: ["GP", "MIN", "PTS", "REB", "BLK", "FG%", "FT%"],
        rows: [
          { season: "2024/25", school: "Desert Valley", values: [25, 12.4, 5.3, 4.8, 0.9, 56.0, 58.2] },
          { season: "2025/26", school: "Desert Valley", values: [32, 23.6, 11.1, 8.0, 1.4, 59.1, 63.5] },
          { season: "2026/27", school: "Desert Valley", values: [30, 27.5, 15.0, 10.2, 1.6, 61.8, 66.0], focus: true }
        ]
      },
      comp: null,
      film: [],
      resources: []
    },
    {
      id: "tyler-whitfield",
      name: "Tyler Whitfield",
      photo: "",
      position: "Forward",
      height: "6'7\"",
      weight: "215 lbs",
      class: "Freshman",
      eligibility: "4 years",
      hometown: "Charlotte, NC",
      from: { school: "Piedmont University", conference: "Southern Atlantic" },
      status: "In Portal",
      archetypes: ["Slasher", "Transition Finisher"],
      blurb: "Explosive athlete who made the conference All-Freshman team. Four years of eligibility remaining.",
      keyStats: [
        { label: "PPG", value: "9.8" },
        { label: "REB", value: "5.2" },
        { label: "FG%", value: "52.4" }
      ],
      heroStats: [
        { label: "Points per game", value: "9.8", rank: "**3rd** among conf. freshmen" },
        { label: "Field goal %", value: "52.4%" }
      ],
      summary: "Tyler Whitfield is one of the most athletic forwards in the portal and still has **four years of eligibility**.",
      highlights: [
        "**All-Freshman Team**",
        "Four years of eligibility remaining"
      ],
      history: {
        columns: ["GP", "MIN", "PTS", "REB", "AST", "FG%", "3P%"],
        rows: [
          { season: "2026/27", school: "Piedmont University", values: [30, 21.7, 9.8, 5.2, 1.3, 52.4, 29.6], focus: true }
        ]
      },
      comp: null,
      film: [
        { title: "Freshman Season Highlights", note: "2:41", youtube: "" }
      ],
      resources: []
    }
  ]
};
