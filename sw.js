/*
 * Service worker for the installable app.
 * - Pages, scripts and styles: network first, so updates show right away; the saved copy is
 *   only used when offline.
 * - Stats (ESPN, Google Sheets) are never cached here: they always come fresh from the network.
 * - Headshots and logos: served from the cache and refreshed in the background.
 * Bump VERSION to clear old caches.
 */
var VERSION = "momentous-v7";
var SHELL = ["./", "index.html", "tonight.html", "profiles.html", "gamelogs.html", "hsgames.html", "milestones.html", "player.html", "career.html", "watchlist.html",
  "css/site.css", "js/common.js", "js/espn.js", "js/sheet.js", "js/gameboard.js", "js/roster.js", "js/player.js", "js/gamelogs.js",
  "js/hsgames.js", "js/watchlist.js", "js/milestones.js", "js/milestones-lib.js", "js/milestones-config.js",
  "data/players.js", "data/watchlist.js", "data/conferences.js", "data/teams.js", "data/manual-schedules.js", "data/birthdays.js", "data/game-logs.js", "data/gameboard-archive.js",
  "assets/logo.png", "assets/icon.png", "assets/app/icon-192.png"];

self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(VERSION).then(function (c) { return Promise.all(SHELL.map(function (u) { return c.add(u).catch(function () {}); })); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== VERSION; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

var IMAGE_HOSTS = ["a.espncdn.com"];
self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url), same = url.origin === location.origin;
  // Pictures drawn into share images ask with permission (mode "cors"): those go straight to the network
  var isImage = req.destination === "image" && req.mode !== "cors" && (same || IMAGE_HOSTS.indexOf(url.hostname) !== -1);
  if (isImage) {
    // Cache first, refresh in the background
    e.respondWith(caches.open(VERSION).then(function (c) {
      return c.match(req).then(function (hit) {
        var net = fetch(req).then(function (r) { if (r && (r.ok || r.type === "opaque")) c.put(req, r.clone()); return r; }).catch(function () { return hit; });
        return hit || net;
      });
    }));
    return;
  }
  if (!same) return; // ESPN, Google Sheets, fonts: straight to the network, never cached here
  // Site files: network first, saved copy when offline
  e.respondWith(fetch(req).then(function (r) {
    if (r && r.ok) { var copy = r.clone(); caches.open(VERSION).then(function (c) { c.put(req, copy); }); }
    return r;
  }).catch(function () {
    return caches.match(req).then(function (hit) { return hit || caches.match(req, { ignoreSearch: true }); })
      .then(function (hit) { return hit || (req.mode === "navigate" ? caches.match("index.html") : undefined); });
  }));
});

// ---- Phone alerts (Web Push). The payload is JSON: { title, body, url, tag, image }.
self.addEventListener("push", function (e) {
  var d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = { title: "Momentous", body: e.data ? e.data.text() : "" }; }
  e.waitUntil(self.registration.showNotification(d.title || "Momentous", {
    body: d.body || "", tag: d.tag || undefined, renotify: !!d.tag,
    icon: "assets/app/icon-192.png", badge: "assets/app/favicon-32.png", image: d.image || undefined,
    data: { url: d.url || "index.html" }
  }));
});
self.addEventListener("notificationclick", function (e) {
  e.notification.close();
  var url = new URL((e.notification.data && e.notification.data.url) || "index.html", self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (list) {
    for (var i = 0; i < list.length; i++) { if ("focus" in list[i]) { list[i].navigate(url); return list[i].focus(); } }
    return self.clients.openWindow(url);
  }));
});
