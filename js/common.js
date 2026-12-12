(function () {
  var esc = function (v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  };
  var rich = function (s) { return esc(s).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>"); };
  var initials = function (n) {
    return String(n || "").split(/\s+/).filter(Boolean).slice(0, 2).map(function (w) { return w[0]; }).join("").toUpperCase();
  };
  var portrait = function (photo, name, size) {
    var cls = "portrait" + (size ? " portrait--" + size : "");
    return photo
      ? '<img class="' + cls + '" src="' + esc(photo) + '" alt="' + esc(name) + '">'
      : '<span class="' + cls + ' initial" aria-hidden="true">' + esc(initials(name)) + "</span>";
  };
  var youtubeId = function (v) {
    if (!v) return "";
    var m = String(v).match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([\w-]{11})/);
    return m ? m[1] : (/^[\w-]{11}$/.test(v) ? v : "");
  };
  var players = function () {
    return ((window.PORTAL && window.PORTAL.players) || []).filter(function (p) { return !p.hidden; });
  };
  var footer = function () {
    var c = (window.PORTAL && window.PORTAL.contact) || {};
    var el = document.getElementById("footer");
    if (!el) return;
    el.outerHTML = '<footer class="site"><img src="assets/logo.png" alt="Momentous Sports Partners">' +
      "<span>Stats from ESPN.</span></footer>";
  };

  // Conference label and logo for a player ("HS Players" for high school clients)
  var confOf = function (p) {
    if (p.level === "High School") return { label: "HS Players", filter: "High School" };
    var C = window.CONFERENCES; var c = C && C.list[(C.schools || {})[p.school]];
    return c ? { label: c.label, filter: c.label, logo: c.logo } : null;
  };
  // Team color and logo from the saved ESPN team list
  var teamOf = function (p) {
    var TT = window.ESPN_TEAMS, k = String(p.school || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
    if (TT && k) for (var id in TT) {
      if (TT[id].names.some(function (n) { return n.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "") === k; })) return { logo: p.teamLogo || TT[id].logo, color: TT[id].color };
    }
    return { logo: p.teamLogo || "", color: "" };
  };
  // "Client Profiles / Big East / Name" (extra = a further page, e.g. Career)
  var crumbs = function (p, extra) {
    var c = confOf(p), sep = '<span class="sep">/</span>';
    return '<nav class="crumbs" aria-label="Breadcrumb"><a href="profiles.html">Client Profiles</a>' +
      (c ? sep + '<a href="profiles.html?conf=' + encodeURIComponent(c.filter) + '">' + esc(c.label) + "</a>" : "") +
      sep + (extra ? '<a href="player.html?id=' + encodeURIComponent(p.id) + '">' + esc(p.name) + "</a>" + sep + '<span aria-current="page">' + esc(extra) + "</span>"
        : '<span aria-current="page">' + esc(p.name) + "</span>") + "</nav>";
  };
  // Season averages from a player's Google Sheet (Jack Bachelor, HS clients)
  var sheetAvg = function (p) {
    var g = (window.SHEET && window.SHEET.games[p.id] || []).filter(function (x) { return x.played; });
    if (!g.length) return null;
    var sum = function (k, i) { return g.reduce(function (a, x) { var v = String(x.stats[k] || "").split("-"); return a + (parseFloat(v[i || 0]) || 0); }, 0); };
    var per = function (k) { return (sum(k) / g.length).toFixed(1); };
    var pct = function (k) { var a = sum(k, 1); return a ? (100 * sum(k) / a).toFixed(1) : "0.0"; };
    return { season: "2026-27", stats: { GP: String(g.length), MIN: per("MIN"), PTS: per("PTS"), REB: per("REB"), AST: per("AST"), STL: per("STL"), BLK: per("BLK"), "FG%": pct("FG"), "3P%": pct("3PT") } };
  };

  // Player quick switcher in the top bar: type a name or school, Enter or click to jump
  function switcher() {
    var h = document.querySelector("header.site"), list = players();
    if (!h || !list.length || h.querySelector(".qs")) return;
    var box = document.createElement("div");
    box.className = "qs";
    box.innerHTML = '<input type="search" placeholder="Jump to a player" aria-label="Jump to a player" autocomplete="off" spellcheck="false"><div class="qs-menu" role="listbox" hidden></div>';
    h.insertBefore(box, h.querySelector("nav"));
    var input = box.firstChild, menu = box.lastChild, hits = [], on = 0;
    var norm = function (v) { return String(v || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(); };
    function draw() {
      var q = norm(input.value.trim());
      hits = !q ? [] : list.filter(function (p) { return norm(p.name + " " + (p.school || "")).indexOf(q) !== -1; })
        .sort(function (a, b) { return (norm(b.name).indexOf(q) === 0) - (norm(a.name).indexOf(q) === 0) || a.name.localeCompare(b.name); }).slice(0, 8);
      on = Math.min(on, Math.max(0, hits.length - 1));
      menu.hidden = !q;
      menu.innerHTML = hits.length ? hits.map(function (p, i) {
        return '<a role="option" class="qs-item' + (i === on ? " on" : "") + '" aria-selected="' + (i === on) + '" href="player.html?id=' + encodeURIComponent(p.id) + '">' + portrait(p.photo, p.name) +
          "<span><b>" + esc(p.name) + "</b><small>" + esc(p.school || "") + (p.level === "High School" ? " · HS" : "") + "</small></span></a>";
      }).join("") : '<p class="qs-none">No players match.</p>';
    }
    input.addEventListener("input", function () { on = 0; draw(); });
    input.addEventListener("focus", draw);
    input.addEventListener("keydown", function (e) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); if (hits.length) { on = (on + (e.key === "ArrowDown" ? 1 : -1) + hits.length) % hits.length; draw(); } }
      else if (e.key === "Enter" && hits[on]) { e.preventDefault(); location.href = "player.html?id=" + encodeURIComponent(hits[on].id); }
      else if (e.key === "Escape") { input.value = ""; draw(); input.blur(); }
    });
    document.addEventListener("click", function (e) { if (!box.contains(e.target)) menu.hidden = true; });
    // "/" jumps to the box from anywhere on the page
    document.addEventListener("keydown", function (e) {
      if (e.key === "/" && !(e.target.closest && e.target.closest("input, select, textarea"))) { e.preventDefault(); input.focus(); }
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", switcher); else switcher();

  // Label each cell with its column heading, so tables can stack into cards on phones
  function labelRows(root) {
    [].forEach.call((root || document).querySelectorAll(".rows.stack"), function (rows) {
      var head = rows.querySelector(":scope > .row.head"); if (!head) return;
      var labels = [].map.call(head.children, function (c) { return c.textContent.replace(/[↑↓]/g, "").trim(); });
      [].forEach.call(rows.querySelectorAll(":scope > .row:not(.head)"), function (row) {
        [].forEach.call(row.children, function (c, i) { if (labels[i] && !c.hasAttribute("data-l")) c.setAttribute("data-l", labels[i]); });
      });
    });
  }
  if (window.MutationObserver) {
    var pend = null;
    new MutationObserver(function () { if (!pend) pend = requestAnimationFrame(function () { pend = null; labelRows(); }); })
      .observe(document.documentElement, { childList: true, subtree: true });
  }
  window.TP = { esc: esc, rich: rich, initials: initials, portrait: portrait, youtubeId: youtubeId, players: players, footer: footer, confOf: confOf, teamOf: teamOf, crumbs: crumbs, sheetAvg: sheetAvg };
})();

// Installable app: register the service worker (see sw.js)
if ("serviceWorker" in navigator && location.protocol !== "file:") {
  window.addEventListener("load", function () { navigator.serviceWorker.register("sw.js").catch(function () {}); });
}

// Height of the sticky top bar, so sticky table headers can sit right under it
(function () {
  function set() { var h = document.querySelector("header.site"); if (h) document.documentElement.style.setProperty("--hdr", h.offsetHeight + "px"); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", set); else set();
  window.addEventListener("resize", set);
})();

// Back arrow in the top bar (shown on phones and in the installed app, where there's no browser back button)
(function () {
  function add() {
    var h = document.querySelector("header.site"); if (!h || h.querySelector(".back-btn")) return;
    var fromSite = false;
    try { fromSite = !!document.referrer && new URL(document.referrer).origin === location.origin; } catch (e) {}
    var home = /(^|\/)(index\.html)?$/.test(location.pathname);
    if (home && !fromSite) return; // nothing to go back to
    var b = document.createElement("button");
    b.type = "button"; b.className = "back-btn"; b.setAttribute("aria-label", "Back");
    b.innerHTML = '<svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12.5 4 6.5 10l6 6"/></svg>';
    b.addEventListener("click", function () { if (fromSite && history.length > 1) history.back(); else location.href = "index.html"; });
    h.insertBefore(b, h.firstChild);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", add); else add();
})();
