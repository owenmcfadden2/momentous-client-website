(function () {
  var esc = function (s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  };
  // Escape, then turn **text** into bold white.
  var rich = function (s) {
    return esc(s).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
  };
  var initials = function (name) {
    return String(name || "").split(/\s+/).filter(Boolean).slice(0, 2)
      .map(function (w) { return w[0]; }).join("").toUpperCase();
  };
  var headshot = function (photo, name, size) {
    var cls = "headshot headshot--" + (size || "md");
    if (photo) return '<div class="' + cls + '"><img src="' + esc(photo) + '" alt="' + esc(name) + '" loading="lazy"></div>';
    return '<div class="' + cls + '" aria-hidden="true">' + esc(initials(name)) + "</div>";
  };
  var youtubeId = function (v) {
    if (!v) return "";
    var m = String(v).match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([\w-]{11})/);
    return m ? m[1] : (/^[\w-]{11}$/.test(v) ? v : "");
  };
  var footer = function (data) {
    var c = (data && data.contact) || {};
    return '<footer class="site-footer"><div class="wrap">' +
      '<p class="note">Stats updated as of ' + esc(data.updated || "") + ".</p>" +
      '<a class="lockup" href="' + esc(c.site || "#") + '" target="_blank" rel="noopener" style="text-decoration:none">' +
      '<span class="lockup__main">Momentous</span><span class="lockup__sub">Sports Partners</span></a>' +
      '<p class="muted" style="margin:0;font-size:14px">' + (c.email ? '<a href="mailto:' + esc(c.email) + '">' + esc(c.email) + "</a>" : "") + "</p>" +
      "</div></footer>";
  };
  window.TP = { esc: esc, rich: rich, initials: initials, headshot: headshot, youtubeId: youtubeId, footer: footer };
})();
