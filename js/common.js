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
      "<span>Stats from ESPN, updated live." + (c.email ? ' Contact <a href="mailto:' + esc(c.email) + '">' + esc(c.email) + "</a>" : "") + "</span></footer>";
  };
  window.TP = { esc: esc, rich: rich, initials: initials, portrait: portrait, youtubeId: youtubeId, players: players, footer: footer };
})();
