// "What's the Plan?": one trail stop per event this guest is invited to.
(function () {
  var stops = document.getElementById('stops');
  if (!stops || !window.Guest) return;

  var PINES = '<svg class="deco deco-pines" viewBox="0 0 70 60" aria-hidden="true" focusable="false"><g fill="#3F7A4F">' +
    '<path d="M8 56 L20 30 L16 30 L25 12 L34 30 L30 30 L42 56 Z"/><path d="M36 58 L45 40 L42 40 L50 26 L58 40 L55 40 L64 58 Z" opacity=".75"/></g></svg>';
  var BIKE = '<svg class="deco deco-bike" viewBox="0 0 80 50" aria-hidden="true" focusable="false"><g fill="none" stroke="#E8705A" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">' +
    '<circle cx="17" cy="32" r="13"/><circle cx="63" cy="32" r="13"/><path d="M17 32 L34 32 L28 14 M34 32 L54 14 L28 14 M54 14 L63 32 M23 12 H33 M50 8 L54 14 L59 13 Q63 13 62 18"/></g></svg>';

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function safeLink(u) { return /^https:\/\//i.test(u || '') ? u : ''; }

  function card(ev, i) {
    var right = i % 2 === 1;
    var link = safeLink(ev.placeLink);
    var place = link ? '<a href="' + esc(link) + '" target="_blank" rel="noopener">' + esc(ev.place) + '</a>' : esc(ev.place);
    return '<div class="trail-row"><article class="date-card ' + (right ? 'alt right' : 'left') + '">' +
      '<span class="pin" data-a="p' + i + '">' + (i + 1) + '</span>' +
      (ev.day ? '<p class="day">' + esc(ev.day) + '</p>' : '') +
      '<h2>' + esc(ev.shortDate || ev.date) + '</h2>' +
      '<p class="ev-title">' + esc(ev.title) + '</p>' +
      '<p>' + place + (ev.area ? '<br>' + esc(ev.area) : '') + '</p>' +
      (ev.time ? '<p class="ev-meta">' + esc(ev.time) + '</p>' : '') +
      (ev.attire ? '<p class="ev-meta attire"><a href="attire.html">' + esc(ev.attire) + '</a></p>' : '') +
      (ev.details ? '<p class="ev-details">' + esc(ev.details) + '</p>' : '') +
      '<span class="anchor bottom" data-a="b' + i + '"></span>' +
      '</article>' + (i % 2 ? BIKE : PINES) + '</div>';
  }

  var last = '';
  Guest.onChange(function () {
    var evs = Guest.events();
    var html = evs.map(card).join('');
    if (html === last) return;
    last = html;
    stops.innerHTML = html;
    if (window.drawTrail) window.drawTrail();
  });
})();
