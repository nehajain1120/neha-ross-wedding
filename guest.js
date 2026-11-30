// Who's visiting, and which events they're invited to.
// The guest list lives in a Google Sheet; NR.api (set in gate.js) is its web app.
// Each guest only ever receives the events THEY are invited to, so details of
// an event someone isn't invited to are never sent to their browser.
(function () {
  var STORE = 'nr-guest';
  var FRIDAY = {   // what everyone sees before we know who they are
    key: 'Friday', title: 'Sangeet & Wedding Ceremony', day: 'Friday', date: 'June 4, 2027',
    shortDate: 'June 4th', place: 'Cerritos, CA', time: '5:30 PM until late', placeLink: '', area: '', attire: '', details: ''
  };

  function read() {
    var s = null;
    try { s = JSON.parse(localStorage.getItem(STORE) || 'null'); } catch (e) {}
    if (!s) { try { s = JSON.parse(sessionStorage.getItem(STORE) || 'null'); } catch (e) {} }
    return s && s.code ? s : null;
  }
  function write(data) {
    if (data.content) saveContent(data.content);
    var s = JSON.stringify({ code: data.viewer.code, data: data, at: Date.now() });
    try { localStorage.setItem(STORE, s); } catch (e) {}
    try { sessionStorage.setItem(STORE, s); } catch (e) {}
  }
  function clear() {
    try { localStorage.removeItem(STORE); } catch (e) {}
    try { sessionStorage.removeItem(STORE); } catch (e) {}
  }

  // Website wording from the "Website text", "FAQ" and "Shopping" tabs of the sheet
  var CONTENT = 'nr-content';
  function saveContent(c) {
    try { localStorage.setItem(CONTENT, JSON.stringify(c)); } catch (e) {}
    window.NR_CONTENT = c;
  }
  function loadContent() {
    if (window.NR_CONTENT) return window.NR_CONTENT;
    try { return JSON.parse(localStorage.getItem(CONTENT) || 'null'); } catch (e) { return null; }
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  // **bold**, [text](page.html or https://...), and line breaks
  function fmt(s) {
    return esc(s)
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, function (m, text, url) {
        url = url.replace(/&amp;/g, '&');
        if (/^https:\/\//i.test(url)) return '<a href="' + esc(url) + '" target="_blank" rel="noopener">' + text + '</a>';
        if (/^[a-z0-9-]+\.html(#[\w-]*)?$/i.test(url)) return '<a href="' + esc(url) + '">' + text + '</a>';
        return text;
      })
      .replace(/\b(January|February|March|April|May|June|July|August|September|October|November|December) (\d{1,2})\b/g, '$1&nbsp;$2')
      .replace(/\n/g, '<br>');
  }
  function applyContent() {
    var c = loadContent();
    if (!c) return;
    var t = c.text || {};
    document.querySelectorAll('[data-text]').forEach(function (el) {
      var v = t[el.getAttribute('data-text')];
      if (v != null && String(v).trim()) { var h = fmt(v); if (el.innerHTML !== h) el.innerHTML = h; }
    });
    var faq = document.getElementById('faq-list');
    if (faq && c.faq && c.faq.length) {
      var open = {};
      faq.querySelectorAll('details[open] summary').forEach(function (s) { open[s.textContent] = 1; });
      var h = c.faq.map(function (f) {
        return '<details class="faq"' + (open[f.q] ? ' open' : '') + '><summary>' + esc(f.q) + '</summary><p>' + fmt(f.a) + '</p></details>';
      }).join('');
      if (faq.getAttribute('data-h') !== h) { faq.innerHTML = h; faq.setAttribute('data-h', h); }
    }
    var shop = document.getElementById('shop-list');
    if (shop && c.shop && c.shop.length) {
      shop.innerHTML = c.shop.filter(function (x) { return /^https:\/\//i.test(x.link); }).map(function (x) {
        return '<li><a href="' + esc(x.link) + '" target="_blank" rel="noopener">' + esc(x.name) + '</a></li>';
      }).join('');
    }
  }

  function get(params) {
    var q = Object.keys(params).map(function (k) { return k + '=' + encodeURIComponent(params[k]); }).join('&');
    return fetch(NR.api + '?key=' + encodeURIComponent(NR.key) + '&' + q, { redirect: 'follow' })
      .then(function (r) { return r.json(); });
  }
  function post(body) {
    body.key = NR.key;
    // text/plain keeps this a "simple" request, which Apps Script accepts from other sites
    return fetch(NR.api, { method: 'POST', redirect: 'follow', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json(); });
  }

  var listeners = [];
  var Guest = {
    enabled: function () { return !!(window.NR && NR.api); },
    session: read,
    data: function () { var s = read(); return s ? s.data : null; },
    events: function () {
      var d = Guest.data();
      return d && d.events && d.events.length ? d.events : [FRIDAY];
    },
    has: function (key) { return Guest.events().some(function (e) { return e.key === key; }); },
    lookup: function (name) {
      return get({ action: 'lookup', name: name }).then(function (res) {
        if (res.ok && res.match === 'one') write(res);
        return res;
      });
    },
    choose: function (code) {
      return get({ action: 'party', code: code }).then(function (res) {
        if (res.ok) write(res);
        return res;
      });
    },
    refresh: function () {
      var s = read();
      if (!s || !Guest.enabled()) return Promise.resolve(null);
      return get({ action: 'party', code: s.code }).then(function (res) {
        if (res.ok) { write(res); return res; }
        if (res.error === 'notfound') { clear(); location.replace('find.html'); }
        return null;
      });
    },
    save: function (body) {
      var s = read();
      body.code = s.code;
      return post(body).then(function (res) {
        if (!res.ok) return res;
        if (res.viewer) { write(res); return res; }   // the sheet sent back the updated invitation
        return Guest.refresh().then(function () { return res; });
      });
    },
    forget: function () {
      clear();
      var page = location.pathname.split('/').pop() || 'index.html';
      location.href = 'find.html?next=' + encodeURIComponent(page);
    },
    onChange: function (fn) { listeners.push(fn); fn(Guest.data()); },
    text: function (key, fallback) {
      var c = loadContent(), v = c && c.text && c.text[key];
      return v != null && String(v).trim() ? fmt(v) : fallback;
    },
    fmt: fmt,
    // pages people see before they've told us who they are (find.html)
    loadPublicContent: function () {
      if (!Guest.enabled()) return;
      get({ action: 'content' }).then(function (res) {
        if (res && res.ok && res.content) { saveContent(res.content); applyContent(); }
      }).catch(function () {});
    },
    // "Cerritos & Huntington Beach, CA" / "June 4–5, 2027"
    where: function () {
      var places = Guest.events().map(function (e) { return e.area || e.place; }).filter(String);
      var uniq = places.filter(function (p, i) { return places.indexOf(p) === i; });
      if (uniq.every(function (p) { return /, CA$/.test(p); })) {
        return uniq.map(function (p) { return p.replace(/, CA$/, ''); }).join(' & ') + ', CA';
      }
      return uniq.join(' & ');
    },
    when: function () {
      var ds = Guest.events().map(function (e) { return (e.date || '').match(/^(\w+) (\d+), (\d{4})$/); }).filter(Boolean);
      if (!ds.length) return '';
      var first = ds[0], last = ds[ds.length - 1];
      if (first[1] === last[1] && first[3] === last[3] && first[2] !== last[2]) return first[1] + ' ' + first[2] + '–' + last[2] + ', ' + first[3];
      return first[0];
    }
  };
  window.Guest = Guest;

  // Fill in the little personal touches that appear on several pages.
  function paint() {
    var d = Guest.data();
    document.querySelectorAll('[data-guest="first"]').forEach(function (el) { el.textContent = d ? d.viewer.first : ''; });
    document.querySelectorAll('[data-guest="where"]').forEach(function (el) { el.textContent = Guest.where(); });
    document.querySelectorAll('[data-guest="when"]').forEach(function (el) { el.textContent = Guest.when(); });
    document.querySelectorAll('[data-guest-show]').forEach(function (el) { el.hidden = !d; });
    applyContent();
    listeners.forEach(function (fn) { fn(d); });
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('[data-not-you]');
    if (a) { e.preventDefault(); Guest.forget(); }
  });
  Guest.repaint = paint;
  paint();
  if (Guest.enabled() && read() && !window.NR_MANUAL_REFRESH) {
    Guest.refresh().then(function (res) { if (res) paint(); }).catch(function () {});
  }
})();
