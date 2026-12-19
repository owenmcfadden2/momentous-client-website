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
    "acc":        { label: "ACC",            match: ["atlantic coast", "acc"], logo: "assets/conferences/acc.png" },
    "big-ten":    { label: "Big Ten",        match: ["big ten"], logo: "assets/conferences/big-ten.png" },
    "big-12":     { label: "Big 12",         match: ["big 12"], logo: "assets/conferences/big-12.png" },
    "sec":        { label: "SEC",            match: ["southeastern", "sec"], logo: "assets/conferences/sec.png" },
    "big-east":   { label: "Big East",       match: ["big east"], logo: "assets/conferences/big-east.png" },
    "pac-12":     { label: "Pac-12",         match: ["pac-12", "pac 12", "pacific 12"], logo: "assets/conferences/pac-12.png" },
    "a-10":       { label: "A-10",           match: ["atlantic 10", "a-10"], logo: "assets/conferences/a-10.png" },
    "wcc":        { label: "WCC",            match: ["west coast"], logo: "assets/conferences/wcc.png" },
    "mwc":        { label: "Mountain West",  match: ["mountain west"], logo: "assets/conferences/mwc.png" },
    "aac":        { label: "American",       match: ["american athletic", "american conference"], logo: "assets/conferences/aac.png" },
    "mvc":        { label: "MVC",            match: ["missouri valley"], logo: "assets/conferences/mvc.png" },
    "cusa":       { label: "CUSA",           match: ["conference usa", "c-usa"], logo: "assets/conferences/cusa.png" },
    "caa":        { label: "CAA",            match: ["coastal athletic", "colonial"], logo: "assets/conferences/caa.png" },
    "sun-belt":   { label: "Sun Belt",       match: ["sun belt"], logo: "assets/conferences/sun-belt.png" },
    "mac":        { label: "MAC",            match: ["mid-american conference", "mid-american", "mid american"], logo: "assets/conferences/mac.png" },
    "big-west":   { label: "Big West",       match: ["big west"], logo: "assets/conferences/big-west.png" },
    "wac":        { label: "WAC",            match: ["western athletic"], logo: "assets/conferences/wac.png" },
    "uac":        { label: "UAC",            match: ["united athletic"], logo: "assets/conferences/uac.png" },
    "horizon":    { label: "Horizon",        match: ["horizon"], logo: "assets/conferences/horizon.png" },
    "summit":     { label: "Summit",         match: ["summit"], logo: "assets/conferences/summit.png" },
    "patriot":    { label: "Patriot",        match: ["patriot"], logo: "assets/conferences/patriot.png" },
    "maac":       { label: "Metro",          match: ["metro atlantic", "metro conference", "metropolitan", "maac"], logo: "assets/conferences/maac.png" },
    "southland":  { label: "Southland",      match: ["southland"], logo: "assets/conferences/southland.png" },
    "america-east": { label: "America East", match: ["america east"], logo: "assets/conferences/america-east.png" },
    "ivy":        { label: "Ivy",            match: ["ivy"], logo: "assets/conferences/ivy.png" },
    "a-sun":      { label: "ASUN",           match: ["asun", "atlantic sun"], logo: "assets/conferences/a-sun.png" },
    "big-sky":    { label: "Big Sky",        match: ["big sky"], logo: "assets/conferences/big-sky.png" },
    "big-south":  { label: "Big South",      match: ["big south"], logo: "assets/conferences/big-south.png" },
    "socon":      { label: "SoCon",          match: ["southern conference", "socon"], logo: "assets/conferences/socon.png" },
    "ovc":        { label: "OVC",            match: ["ohio valley"], logo: "assets/conferences/ovc.png" },
    "nec":        { label: "NEC",            match: ["northeast"], logo: "assets/conferences/nec.png" },
    "meac":       { label: "MEAC",           match: ["mid-eastern", "meac"], logo: "assets/conferences/meac.png" },
    "swac":       { label: "SWAC",           match: ["southwestern athletic", "swac"], logo: "assets/conferences/swac.png" },
    "miaa":       { label: "MIAA",           match: ["mid-america intercollegiate", "miaa"], logo: "assets/conferences/miaa.png" }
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
