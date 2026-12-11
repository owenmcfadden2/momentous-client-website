/*
 * CONFERENCES
 * ------------------------------------------------------------------
 * label   short name shown on the site
 * match   words that identify the conference in ESPN's conference names
 * logo    path to a logo file, e.g. "assets/conferences/big-ten.png".
 *         Leave "" to show the short name as a text badge instead.
 *
 * SCHOOLS maps each client school to its 2026-27 conference, so the
 * header never depends on ESPN. Opponents get their conference from ESPN.
 */
window.CONFERENCES = {
  list: {
    "acc":        { label: "ACC",            match: ["atlantic coast", "acc"], logo: "" },
    "big-ten":    { label: "Big Ten",        match: ["big ten"], logo: "" },
    "big-12":     { label: "Big 12",         match: ["big 12"], logo: "" },
    "sec":        { label: "SEC",            match: ["southeastern", "sec"], logo: "" },
    "big-east":   { label: "Big East",       match: ["big east"], logo: "" },
    "pac-12":     { label: "Pac-12",         match: ["pac-12", "pac 12", "pacific 12"], logo: "" },
    "a-10":       { label: "A-10",           match: ["atlantic 10", "a-10"], logo: "" },
    "wcc":        { label: "WCC",            match: ["west coast"], logo: "" },
    "mwc":        { label: "Mountain West",  match: ["mountain west"], logo: "" },
    "aac":        { label: "American",       match: ["american athletic", "american conference"], logo: "" },
    "mvc":        { label: "MVC",            match: ["missouri valley"], logo: "" },
    "cusa":       { label: "CUSA",           match: ["conference usa", "c-usa"], logo: "" },
    "caa":        { label: "CAA",            match: ["coastal athletic", "colonial"], logo: "" },
    "sun-belt":   { label: "Sun Belt",       match: ["sun belt"], logo: "" },
    "mac":        { label: "MAC",            match: ["mid-american", "mid american"], logo: "" },
    "big-west":   { label: "Big West",       match: ["big west"], logo: "" },
    "wac":        { label: "WAC",            match: ["western athletic"], logo: "" },
    "horizon":    { label: "Horizon",        match: ["horizon"], logo: "" },
    "summit":     { label: "Summit",         match: ["summit"], logo: "" },
    "patriot":    { label: "Patriot",        match: ["patriot"], logo: "" },
    "maac":       { label: "MAAC",           match: ["metro atlantic", "maac"], logo: "" },
    "southland":  { label: "Southland",      match: ["southland"], logo: "" },
    "america-east": { label: "America East", match: ["america east"], logo: "" },
    "ivy":        { label: "Ivy",            match: ["ivy"], logo: "" },
    "a-sun":      { label: "ASUN",           match: ["asun", "atlantic sun"], logo: "" },
    "big-sky":    { label: "Big Sky",        match: ["big sky"], logo: "" },
    "big-south":  { label: "Big South",      match: ["big south"], logo: "" },
    "socon":      { label: "SoCon",          match: ["southern conference", "socon"], logo: "" },
    "ovc":        { label: "OVC",            match: ["ohio valley"], logo: "" },
    "nec":        { label: "NEC",            match: ["northeast"], logo: "" },
    "meac":       { label: "MEAC",           match: ["mid-eastern", "meac"], logo: "" },
    "swac":       { label: "SWAC",           match: ["southwestern athletic", "swac"], logo: "" },
    "miaa":       { label: "MIAA",           match: ["mid-america intercollegiate", "miaa"], logo: "" }
  },
  schools: {
    "American": "patriot", "Belmont": "mvc", "Boise State": "pac-12", "Charleston": "caa", "Colorado": "big-12",
    "Dayton": "a-10", "Delaware": "cusa", "Denver": "summit", "George Mason": "a-10", "George Washington": "a-10",
    "Gonzaga": "pac-12", "Grand Canyon": "mwc", "Houston Christian": "southland", "James Madison": "sun-belt",
    "Kansas State": "big-12", "La Salle": "a-10", "Lafayette": "patriot", "Louisville": "acc", "Merrimack": "maac",
    "Miami": "acc", "Minnesota": "big-ten", "Mississippi State": "sec", "North Carolina": "acc",
    "Northern Kentucky": "horizon", "Pacific": "wcc", "Providence": "big-east", "Rhode Island": "a-10",
    "Rutgers": "big-ten", "Saint Mary's": "wcc", "San José State": "mwc", "St. Bonaventure": "a-10",
    "St. John's": "big-east", "Stanford": "acc", "Texas A&M": "sec", "Troy": "sun-belt", "UC San Diego": "big-west",
    "UCLA": "big-ten", "UConn": "big-east", "UMass Lowell": "america-east", "USC": "big-ten", "VCU": "a-10",
    "Wake Forest": "acc", "Washburn": "miaa", "Western Michigan": "mac"
  }
};
