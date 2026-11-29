// Where to Stay + What to Wear: one card per event this guest is invited to.
// Hotel and attire text come from the Events tab of the RSVP sheet.
(function () {
  if (!window.Guest) return;
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function safe(u) { return /^https:\/\//i.test(u || '') ? u : ''; }
  function label(ev) {
    var t = ev.time ? ev.time.replace(/\s*\(.*?\)/, '').split(/ to | until /)[0] : '';
    return esc(ev.title) + ' · ' + esc(ev.day || ev.shortDate) + (t ? ' ' + esc(t) : '');
  }

  var hotels = document.getElementById('hotels');
  var attire = document.getElementById('attire-cards');
  var lastH = '', lastA = '';

  Guest.onChange(function () {
    var evs = Guest.events();
    if (hotels) {
      var seen = {};
      var h = evs.filter(function (ev) {
        if (!ev.hotel || seen[ev.hotel]) return false;
        seen[ev.hotel] = 1; return true;
      }).map(function (ev, i) {
        var link = safe(ev.hotelLink);
        return '<article class="info-card' + (i % 2 ? ' alt' : '') + '">' +
          '<p class="info-label">Near the ' + esc(ev.title) + ' · ' + esc(ev.area || ev.place) + '</p>' +
          '<h2>' + esc(ev.hotel) + '</h2>' +
          (ev.hotelDetails ? '<p>' + esc(ev.hotelDetails) + '</p>' : '') +
          (link ? '<p class="info-link"><a href="' + esc(link) + '" target="_blank" rel="noopener">See it on a map ↗</a></p>' : '') +
          '</article>';
      }).join('');
      if (h && h !== lastH) { hotels.innerHTML = h; lastH = h; }
    }
    if (attire) {
      var a = evs.filter(function (ev) { return ev.attire || ev.attireDetails; }).map(function (ev, i) {
        return '<article class="info-card' + (i % 2 ? ' alt' : '') + '">' +
          '<p class="info-label">' + label(ev) + '</p>' +
          (ev.attire ? '<h2>' + esc(ev.attire) + '</h2>' : '') +
          (ev.attireDetails ? '<p>' + esc(ev.attireDetails) + '</p>' : '') +
          '</article>';
      }).join('');
      if (a && a !== lastA) { attire.innerHTML = a; lastA = a; }
    }
  });
})();
