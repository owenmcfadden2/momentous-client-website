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
      "<span></span></footer>";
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
  window.addEventListener("load", set);
  // The bar grows once its search row and back arrow are added, so follow its real size
  if (window.ResizeObserver) { var go = function () { var h = document.querySelector("header.site"); if (h) new ResizeObserver(set).observe(h); }; if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", go); else go(); }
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

// Phone alerts: a bell in the top bar to turn Web Push alerts on or off, and send a test
(function () {
  var VAPID = "BO6TlkbeVb4jSIzoz3MFQWv7MF3EiLE9MpTX7bdQW4Tu7Ijnhd9Svze8ZdUEUb2u_6nKBgVXKny5PJzBIK4eviU";
  var supported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window && location.protocol !== "file:";
  var standalone = (window.matchMedia && matchMedia("(display-mode: standalone)").matches) || navigator.standalone;
  var iOS = /iPhone|iPad|iPod/.test(navigator.userAgent);
  function key() { var s = VAPID.replace(/-/g, "+").replace(/_/g, "/"), b = atob(s + "===".slice((s.length + 3) % 4)), a = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; }
  function api(path, method, body) {
    return fetch("api/alerts/" + path, { method: method, credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw new Error(j.error || "The site didn't answer (" + r.status + ")."); return j; }); });
  }
  function reg() { return navigator.serviceWorker.register("sw.js").then(function () { return navigator.serviceWorker.ready; }); }
  function current() { return supported ? reg().then(function (r) { return r.pushManager.getSubscription(); }) : Promise.resolve(null); }
  // Alert types each device can pick. Keep in step with lib/alerts-shared.mjs.
  var TYPES = [
    ["gameday", "Game-day lineup", "One alert at 9 AM with every client playing today and tip times"],
    ["tipoff", "Tip-off", "When a client's game starts"],
    ["halftime", "Half-time updates", "His line and the score at the half"],
    ["bighalf", "Big first half", "At the half, only when he has 15+ PTS or is on double-double pace"],
    ["close", "Close games", "Within 5 points in the last 4 minutes"],
    ["clutch", "Clutch shots", "His basket ties it or takes the lead in the last 2 minutes or overtime"],
    ["final", "Full-game updates", "His line and the result when the game ends"],
    ["standout", "Standout games", "Only the big nights, once the game is final"],
    ["milestone", "Milestones", "Career marks, live during the game"],
    ["birthday", "Birthdays", "The morning of"]
  ];
  var DEFAULT = ["standout", "milestone", "birthday"];
  function chosen() { try { var v = JSON.parse(localStorage.getItem("alertTypes")); if (Array.isArray(v)) return v; } catch (e) {} return DEFAULT.slice(); }
  function remember(v) { try { localStorage.setItem("alertTypes", JSON.stringify(v)); } catch (e) {} }
  // Players this device follows closely: tip-off, half-time and full-game alerts for just them
  function following() { try { var v = JSON.parse(localStorage.getItem("alertFollow")); if (Array.isArray(v)) return v; } catch (e) {} return []; }
  function saveFollowing(v) { try { localStorage.setItem("alertFollow", JSON.stringify(v)); } catch (e) {} }
  function save(sub) { return api("subscribe", "POST", { subscription: sub.toJSON(), types: chosen(), follow: following(), device: navigator.userAgent, tz: localTz() }); }
  function localTz() { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (e) { return ""; } }
  function signUp() {
    return Notification.requestPermission().then(function (perm) {
      if (perm !== "granted") throw new Error("Notifications weren't allowed.");
      return reg().then(function (r) { return r.pushManager.getSubscription().then(function (s) { return s || r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key() }); }); });
    });
  }
  function why() {
    if (!supported) return iOS && !standalone ? "On iPhone, alerts work in the app. Tap Share, then Add to Home Screen, then open Momentous from your home screen." : "This browser can't get alerts. Try the installed app on your phone.";
    if (Notification.permission === "denied") return "Alerts are blocked for this site. Allow notifications for Momentous in your phone's settings.";
    return "";
  }
  // Used by player pages: follow or unfollow one player on this device
  window.MSP_ALERTS = {
    isFollowing: function (id) { return following().indexOf(id) !== -1; },
    blocked: why,
    follow: function (id, on) {
      var f = following().filter(function (x) { return x !== id; }); if (on) f.push(id);
      var w = why(); if (w) return Promise.reject(new Error(w));
      return current().then(function (sub) {
        if (sub || !on) { saveFollowing(f); return sub ? save(sub) : null; }
        return signUp().then(function (s) { saveFollowing(f); return save(s); });
      }).then(function () { document.dispatchEvent(new CustomEvent("msp-alerts")); });
    }
  };
  var BELL = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>';

  function add() {
    var h = document.querySelector("header.site"); if (!h || h.querySelector(".alerts")) return;
    var wrap = document.createElement("div"); wrap.className = "alerts";
    wrap.innerHTML = '<button type="button" class="alerts-btn" aria-label="Phone alerts" aria-expanded="false">' + BELL + '<i class="alerts-dot" hidden></i></button><div class="alerts-menu" hidden></div>';
    var qs = h.querySelector(".qs"); if (qs) h.insertBefore(wrap, qs); else h.appendChild(wrap);
    var btn = wrap.querySelector(".alerts-btn"), menu = wrap.querySelector(".alerts-menu"), dot = wrap.querySelector(".alerts-dot");
    var msg = "";
    function paint(sub) {
      dot.hidden = !sub;
      var html = '<b>Phone alerts</b>';
      if (!supported) {
        html += iOS && !standalone ? "<p>On iPhone, alerts work in the app. Tap Share, then Add to Home Screen, then open Momentous from your home screen and tap the bell there.</p>"
          : "<p>This browser can't get alerts. Try the installed app on your phone, or Chrome or Edge.</p>";
      } else if (Notification.permission === "denied") {
        html += "<p>Alerts are blocked for this site. Allow notifications for Momentous in your phone's settings, then try again.</p>";
      } else {
        var c = chosen();
        html += "<p>" + (sub ? "Alerts are on for this device. Pick what you get:" : "Pick what you'd like alerts for on this device:") + "</p>" +
          '<div class="alerts-opts">' + TYPES.map(function (t) {
            return '<label class="alerts-opt"><input type="checkbox" value="' + t[0] + '"' + (c.indexOf(t[0]) !== -1 ? " checked" : "") + "><span><b>" + t[1] + "</b><small>" + t[2] + "</small></span></label>";
          }).join("") + "</div>" +
          (sub ? '<button type="button" class="btn" data-a="test">Send a test alert</button><button type="button" class="btn ghost" data-a="off">Turn off alerts</button>'
               : '<button type="button" class="btn" data-a="on">Turn on alerts</button>');
      }
      var anyHS = false;
      var fl = following().map(function (id) { var x = (window.TP && TP.players ? TP.players() : []).filter(function (q) { return q.id === id; })[0]; if (x && x.level === "High School") anyHS = true; return x ? '<a href="player.html?id=' + encodeURIComponent(id) + '">' + x.name.replace(/</g, "&lt;") + "</a>" : ""; }).filter(Boolean);
      if (sub && fl.length) html += '<p class="alerts-follow">Following closely (every tip-off, half and final): ' + fl.join(", ") + ". Use the bell on a player's page to change this." +
        (anyHS ? " For high school players you get game-day and tip-off alerts only: their stats and scores won't come in until they're updated by hand." : "") + "</p>";
      if (msg) html += '<p class="alerts-msg">' + msg + "</p>";
      menu.innerHTML = html;
    }
    function refresh() { return current().then(paint, function () { paint(null); }); }
    function say(m) { msg = m; return refresh(); }
    btn.addEventListener("click", function (e) {
      e.stopPropagation();
      var open = menu.hidden; menu.hidden = !open; btn.setAttribute("aria-expanded", open);
      if (open) { msg = ""; refresh(); }
    });
    document.addEventListener("click", function (e) { if (!wrap.contains(e.target) && !menu.contains(e.target)) { menu.hidden = true; btn.setAttribute("aria-expanded", "false"); } });
    // On phones the menu opens from the bottom tab bar, so it lives outside the (blurred) top bar
    if (window.matchMedia && matchMedia("(max-width: 760px)").matches) document.body.appendChild(menu);
    // Ticking a box saves right away (for a device that's already signed up)
    var saveTimer = null;
    menu.addEventListener("change", function (e) {
      if (!e.target.matches('.alerts-opt input')) return;
      var v = [].slice.call(menu.querySelectorAll(".alerts-opt input:checked")).map(function (i) { return i.value; });
      remember(v);
      clearTimeout(saveTimer);
      saveTimer = setTimeout(function () {
        current().then(function (sub) {
          if (!sub) return;
          return save(sub).then(function () {
            var m = menu.querySelector(".alerts-msg") || menu.appendChild(document.createElement("p")); m.className = "alerts-msg"; m.textContent = v.length ? "Saved." : "Saved. Nothing is ticked, so no alerts will come.";
          });
        }).catch(function (err) { var m = menu.querySelector(".alerts-msg") || menu.appendChild(document.createElement("p")); m.className = "alerts-msg"; m.textContent = err.message; });
      }, 400);
    });
    menu.addEventListener("click", function (e) {
      var a = e.target.closest("[data-a]"); if (!a) return;
      a.disabled = true;
      var act = a.getAttribute("data-a");
      if (act === "on") {
        Notification.requestPermission().then(function (perm) {
          if (perm !== "granted") throw new Error("Notifications weren't allowed.");
          return reg().then(function (r) { return r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key() }); });
        }).then(function (sub) {
          return save(sub).then(function () { return api("test", "POST", { endpoint: sub.endpoint }); });
        }).then(function () { return say("You're set. A test alert is on its way."); }, function (err) { return say(err.message); });
      } else if (act === "test") {
        current().then(function (sub) { return api("test", "POST", { endpoint: sub.endpoint }); })
          .then(function () { return say("Test alert sent. It should arrive in a few seconds."); }, function (err) { return say(err.message); });
      } else if (act === "off") {
        current().then(function (sub) {
          if (!sub) return;
          return api("subscribe", "DELETE", { endpoint: sub.endpoint }).catch(function () {}).then(function () { return sub.unsubscribe(); });
        }).then(function () { return say("Alerts are off for this device."); }, function (err) { return say(err.message); });
      }
    });
    current().then(function (s) { dot.hidden = !s; }, function () {});
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", add); else add();
})();

// Bottom tab bar on phones: thumb-reach tabs like an app (the top menu is hidden there)
(function () {
  var I = {
    board: '<path d="M3 3h7v9H3zM14 3h7v5h-7zM14 12h7v9h-7zM3 16h7v5H3z"/>',
    people: '<circle cx="9" cy="8" r="4"/><path d="M2 21c0-4 3-6 7-6s7 2 7 6"/><path d="M16 4a4 4 0 0 1 0 8M22 21c0-3-2-5-4-5.6"/>',
    log: '<path d="M4 4h16v16H4z"/><path d="M8 9h8M8 13h8M8 17h5"/>',
    bell: '<path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
    more: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>'
  };
  function svg(k) { return '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + I[k] + "</svg>"; }
  function add() {
    if (document.querySelector(".tabbar") || !document.querySelector("header.site") || document.documentElement.classList.contains("embed")) return;
    // The live site drops ".html" from addresses (/player, /profiles), so add it back before matching
    var path = location.pathname.split("/").pop() || "index.html", log = /view=log/.test(location.search);
    if (path.indexOf(".") === -1) path += ".html";
    var here = log || path === "gamelogs.html" ? "log" : path === "index.html" || path === "" || path === "tonight.html" ? "board" : path === "profiles.html" || path === "player.html" ? "people" : path === "hsgames.html" || path === "milestones.html" ? "more" : "";
    var bar = document.createElement("nav"); bar.className = "tabbar"; bar.setAttribute("aria-label", "Tabs");
    bar.innerHTML =
      '<a href="index.html" data-t="board">' + svg("board") + "<span>Gameboard</span></a>" +
      '<a href="profiles.html" data-t="people">' + svg("people") + "<span>Profiles</span></a>" +
      '<a href="gamelogs.html" data-t="log">' + svg("log") + "<span>Game Logs</span></a>" +
      '<button type="button" data-t="alerts">' + svg("bell") + "<span>Alerts</span></button>" +
      '<button type="button" data-t="more">' + svg("more") + "<span>More</span></button>" +
      '<div class="tabbar-more" hidden><a href="hsgames.html">HS Games</a><a href="milestones.html">Career Totals and Milestones</a></div>';
    var cur = bar.querySelector('[data-t="' + here + '"]'); if (cur) cur.classList.add("on");
    document.body.appendChild(bar);
    var more = bar.querySelector(".tabbar-more");
    bar.addEventListener("click", function (e) {
      var b = e.target.closest("button[data-t]"); if (!b) return;
      e.stopPropagation();
      if (b.getAttribute("data-t") === "more") { more.hidden = !more.hidden; return; }
      more.hidden = true;
      var bell = document.querySelector(".alerts-btn"); if (bell) bell.click();
    });
    document.addEventListener("click", function (e) { if (!bar.contains(e.target)) more.hidden = true; });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", add); else add();
})();

// Offline note: a small pill while the phone has no signal (pages show their saved data)
(function () {
  function set() {
    var el = document.querySelector(".offline-pill");
    if (navigator.onLine === false) {
      if (!el) { el = document.createElement("div"); el.className = "offline-pill"; el.setAttribute("role", "status"); el.textContent = "Offline · showing saved data"; document.body.appendChild(el); }
    } else if (el) el.remove();
  }
  window.addEventListener("online", set); window.addEventListener("offline", set);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", set); else set();
})();

// Keep your place: coming back to a list (back button, or from a player page) lands where you left it.
// Pages build their lists after loading data, so the saved spot is restored once the page is tall enough.
(function () {
  if (!window.sessionStorage) return;
  var key = "scroll:" + location.pathname + location.search;
  try { if ("scrollRestoration" in history) history.scrollRestoration = "manual"; } catch (e) {}
  function save() { try { sessionStorage.setItem(key, String(Math.round(window.scrollY))); } catch (e) {} }
  window.addEventListener("pagehide", save);
  document.addEventListener("visibilitychange", function () { if (document.hidden) save(); });
  document.addEventListener("click", function (e) { if (e.target.closest && e.target.closest("a[href]")) save(); }, true);

  var nav = performance.getEntriesByType && performance.getEntriesByType("navigation")[0];
  var back = nav ? nav.type === "back_forward" : performance.navigation && performance.navigation.type === 2;
  var fromPlayer = /\/player\.html/.test(document.referrer || "") && document.referrer.indexOf(location.origin) === 0;
  var y = Number(sessionStorage.getItem(key) || 0);
  if (!y || !(back || fromPlayer) || location.hash) return;
  var stop = false, tries = 0;
  ["touchstart", "wheel", "keydown"].forEach(function (ev) { window.addEventListener(ev, function () { stop = true; }, { once: true, passive: true }); });
  (function tryIt() {
    if (stop) return;
    if (document.documentElement.scrollHeight >= y + window.innerHeight - 4 || tries > 60) { window.scrollTo(0, y); if (tries > 60 || Math.abs(window.scrollY - y) < 4) return; }
    tries++; setTimeout(tryIt, 100);
  })();
})();
