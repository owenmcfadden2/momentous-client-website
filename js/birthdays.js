(function () {
  var T = window.TP;
  var list = window.BIRTHDAYS || [];
  var players = {}; ((window.PORTAL && window.PORTAL.players) || []).forEach(function (p) { players[p.id] = p; });
  var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  var SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  // "Today" in Eastern time, to match the rest of the site.
  var parts = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date()).split("-");
  var today = new Date(Date.UTC(+parts[0], +parts[1] - 1, +parts[2]));
  function daysUntil(b) {
    var d = new Date(Date.UTC(today.getUTCFullYear(), b.month - 1, b.day));
    if (d < today) d = new Date(Date.UTC(today.getUTCFullYear() + 1, b.month - 1, b.day));
    return Math.round((d - today) / 86400000);
  }
  function when(n) { return n === 0 ? "Today" : n === 1 ? "Tomorrow" : "In " + n + " days"; }
  function who(b, size) {
    var p = b.id && players[b.id];
    var img = T.portrait(p ? p.photo : "", b.name, size);
    var name = p && !p.hidden ? '<a href="player.html?id=' + encodeURIComponent(p.id) + '">' + T.esc(b.name) + "</a>" : T.esc(b.name);
    return { img: img, name: name, school: (p && p.school) || b.school };
  }

  list.forEach(function (b) { b.until = daysUntil(b); });
  T.footer();
  document.getElementById("count").textContent = list.length + " birthdays";
  document.getElementById("todayLabel").textContent = "Today is " + SHORT[today.getUTCMonth()] + " " + today.getUTCDate();

  // Next 30 days
  var soon = list.filter(function (b) { return b.until <= 30; }).sort(function (a, b) { return a.until - b.until || a.name.localeCompare(b.name); });
  document.getElementById("soon").innerHTML = soon.length ? '<div class="bday-rail">' + soon.map(function (b) {
    var w = who(b, "md");
    return '<div class="tile bday' + (b.until === 0 ? " today" : "") + '"><small>' + T.esc(when(b.until)) + "</small>" + w.img +
      '<span class="nm">' + w.name + '</span><span class="sub">' + T.esc(w.school) + '</span><b>' + SHORT[b.month - 1] + " " + b.day + "</b></div>";
  }).join("") + "</div>" : '<p class="empty">No birthdays in the next 30 days.</p>';

  // Full year, starting with the current month
  var start = today.getUTCMonth(), html = "";
  for (var i = 0; i < 12; i++) {
    var m = (start + i) % 12;
    var inMonth = list.filter(function (b) { return b.month === m + 1; }).sort(function (a, b) { return a.day - b.day || a.name.localeCompare(b.name); });
    if (!inMonth.length) continue;
    html += '<div class="dirheading">' + MONTHS[m] + " · " + inMonth.length + '</div><div class="rows bdays">' + inMonth.map(function (b) {
      var w = who(b);
      return '<div class="row' + (b.until === 0 ? " focus" : "") + '"><span class="date">' + SHORT[b.month - 1] + " " + b.day + "</span>" + w.img +
        '<span class="name">' + w.name + '</span><span class="school">' + T.esc(w.school) + '</span><span class="until">' + T.esc(when(b.until)) + "</span></div>";
    }).join("") + "</div>";
  }
  document.getElementById("year").innerHTML = html;
})();
