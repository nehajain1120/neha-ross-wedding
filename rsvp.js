// RSVP form: one card per person in the party, with a yes/no for each event
// that person is invited to (and that the person filling it out can see).
(function () {
  var app = document.getElementById('rsvp-app');
  if (!app) return;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function shortDay(ev) {
    var m = (ev.date || '').match(/^(\w+) (\d+)/);
    return (ev.day ? ev.day.slice(0, 3) + ', ' : '') + (m ? m[1] + ' ' + m[2] : '');
  }
  function message(html) { app.innerHTML = '<div class="rsvp-card rsvp-note">' + html + '</div>'; }

  if (!Guest.enabled()) {
    message('<h2>RSVPs open soon!</h2><p>Check back here in a few days.</p>');
    return;
  }

  var data = null;

  // Show the invitation we already have right away, then quietly check the sheet
  // for anything newer. If something changed (and they haven't started typing),
  // redraw with the latest.
  var touched = false, shown = '';
  app.addEventListener('input', function () { touched = true; });
  app.addEventListener('change', function () { touched = true; });

  function show(d) {
    data = d;
    shown = JSON.stringify(d);
    Guest.repaint();
    render();
  }

  function load() {
    var cached = Guest.data();
    if (cached) show(cached);
    Guest.refresh().then(function (res) {
      if (res) {
        if (!cached || (!touched && JSON.stringify(res) !== shown)) show(res);
        else data = res;
      } else if (!cached) {
        message('<h2>Hmm, something went wrong.</h2><p>Please refresh the page and try again.</p>');
      }
    }, function () {
      if (!cached) message('<h2>Hmm, something went wrong.</h2><p>Please check your connection and refresh the page.</p>');
    });
  }

  function relatedNote() {
    var r = (data.related || []).filter(String);
    if (!r.length) return '';
    var names = r.length === 1 ? r[0] : r.slice(0, -1).join(', ') + ' and ' + r[r.length - 1];
    var tpl = Guest.text('rsvp_related', '{names} have their own invitation, so they’ll RSVP separately on the site.');
    if (r.length === 1) tpl = tpl.replace(/\bhave their own\b/, 'has their own');
    return '<p class="rsvp-related"><span aria-hidden="true">💌</span> ' + tpl.replace('{names}', '<strong>' + esc(names) + '</strong>') + '</p>';
  }

  function render(justSaved) {
    var evById = {};
    data.events.forEach(function (e) { evById[e.key] = e; });
    var html = '';
    if (justSaved) {
      html += '<div class="rsvp-card rsvp-thanks"><h2>Thank you, ' + esc(data.viewer.first) + '! 💌</h2>' +
        '<p>' + Guest.text('rsvp_thanks', 'We got your RSVP. Here’s what we have:') + '</p><ul>' +
        data.people.map(function (p) {
          var n = p.unknown ? (p.given || p.name) : p.name;
          return '<li><strong>' + esc(n) + '</strong>: ' + p.events.map(function (k) {
            var v = p.rsvp[k];
            return esc(evById[k].title) + ' ' + (v === 'Yes' ? '✔︎ yes' : v === 'No' ? '✘ no' : '(no answer yet)');
          }).join(' · ') + '</li>';
        }).join('') +
        '</ul>' + relatedNote() + '<p class="small">' + Guest.text('rsvp_thanks_note', 'Need to change something? Come back here anytime before January 22.') + '</p>' +
        '<button type="button" class="btn ghost" id="edit">Edit our RSVP</button> ' +
        '<a class="btn" href="schedule.html">See the plan</a></div>';
      app.innerHTML = html;
      document.getElementById('edit').addEventListener('click', function () { render(); window.scrollTo({ top: 0, behavior: 'smooth' }); });
      app.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }

    // "You're invited to": a little ticket for each event this guest can see
    html += '<div class="invite-strip" aria-label="Your invitation">' + data.events.map(function (ev, i) {
      return '<div class="ticket' + (i % 2 ? ' alt' : '') + '">' +
        '<p class="ticket-day">' + esc(ev.day ? ev.day + ', ' : '') + esc((ev.date || '').replace(/, \d{4}$/, '')) + '</p>' +
        '<p class="ticket-title">' + esc(ev.title) + '</p>' +
        '<p class="ticket-meta">' + esc([ev.time, ev.area || ev.place].filter(String).join(' · ')) + '</p></div>';
    }).join('') + '</div>';
    if (data.responded) {
      html += '<p class="rsvp-banner"><span aria-hidden="true">✓</span> ' + Guest.text('rsvp_already', 'We already have your RSVP! Make any changes below and hit save.') + '</p>';
    } else if (data.people.length > 1) {
      html += '<p class="rsvp-intro">' + Guest.text('rsvp_intro', 'You can RSVP for everyone in your party below.') + '</p>';
    }
    html += relatedNote();
    html += '<form id="rsvp-form" novalidate>';
    data.people.forEach(function (p, i) {
      var id = 'p' + i;
      html += '<fieldset class="rsvp-card person" data-code="' + esc(p.code) + '">';
      if (p.unknown) {
        html += '<legend class="person-name">' + esc(p.name) + '</legend>' +
          '<label class="field"><span>Their name</span><input type="text" name="' + id + '-given" value="' + esc(p.given) + '" autocomplete="off" placeholder="First and last name"></label>';
      } else {
        html += '<legend class="person-name">' + esc(p.name) + (p.you ? ' <span class="you">(you)</span>' : '') + '</legend>';
      }
      p.events.forEach(function (k) {
        var ev = evById[k], v = p.rsvp[k];
        html += '<div class="q" role="radiogroup" aria-label="' + esc(p.name + ': ' + ev.title) + '">' +
          '<p class="q-title">' + esc(ev.title) + ' <span>' + esc(shortDay(ev)) + '</span></p>' +
          '<div class="choices">' +
          '<label class="choice yes"><input type="radio" name="' + id + '-' + esc(k) + '" value="Yes"' + (v === 'Yes' ? ' checked' : '') + '><span>Yes, can’t wait!</span></label>' +
          '<label class="choice no"><input type="radio" name="' + id + '-' + esc(k) + '" value="No"' + (v === 'No' ? ' checked' : '') + '><span>Can’t make it</span></label>' +
          '</div></div>';
      });
      html += '<div class="extras">' +
        '<label class="field diet"><span>Dietary needs or allergies <em>(optional)</em></span><input type="text" name="' + id + '-diet" value="' + esc(p.dietary) + '" placeholder="e.g. vegetarian, nut allergy"></label>' +
        '<label class="field"><span>Email for wedding updates' + (p.you ? '' : ' <em>(optional)</em>') + '</span><input type="email" name="' + id + '-email" value="' + esc(p.email) + '" autocomplete="' + (p.you ? 'email' : 'off') + '" inputmode="email"' + (p.you ? ' required' : '') + '></label>' +
        '</div></fieldset>';
    });
    html += '<fieldset class="rsvp-card party"><legend class="person-name">A few more details</legend>' +
      '<label class="field"><span>Phone number</span><input type="tel" name="phone" value="' + esc(data.party.phone) + '" autocomplete="tel" placeholder="(555) 123-4567"></label>' +
      '<label class="field"><span>Mailing address <em>(optional)</em></span><textarea name="address" rows="3" autocomplete="street-address" placeholder="Street, apartment, city, state and ZIP">' + esc(data.party.address) + '</textarea></label>' +
      '<label class="field"><span>Anything else we should know? <em>(optional)</em></span><textarea name="message" rows="3" placeholder="Questions for us, or anything else on your mind">' + esc(data.party.message) + '</textarea></label>' +
      '</fieldset>' +
      '<p class="rsvp-error" id="rsvp-error" role="alert" hidden></p>' +
      '<div class="rsvp-submit"><button class="btn" type="submit">' + (data.responded ? 'Save changes' : 'Send RSVP') + '</button></div>' +
      '</form>';
    app.innerHTML = html;

    var form = document.getElementById('rsvp-form');
    function syncDiet() {
      form.querySelectorAll('fieldset.person').forEach(function (fs) {
        var anyYes = !!fs.querySelector('input[value="Yes"]:checked');
        fs.querySelector('.diet').hidden = !anyYes;
      });
    }
    form.addEventListener('change', syncDiet);
    syncDiet();
    form.addEventListener('submit', submit);
  }

  function submit(e) {
    e.preventDefault();
    var form = e.target, err = document.getElementById('rsvp-error');
    var problems = [], firstBad = null;
    function bad(el, text) { problems.push(text); el.classList.add('invalid'); if (!firstBad) firstBad = el; }
    form.querySelectorAll('.invalid').forEach(function (el) { el.classList.remove('invalid'); });

    var people = [], emails = 0;
    data.people.forEach(function (p, i) {
      var id = 'p' + i, fs = form.querySelector('fieldset[data-code="' + p.code + '"]');
      var rsvp = {}, anyYes = false;
      p.events.forEach(function (k) {
        var c = form.querySelector('input[name="' + id + '-' + k + '"]:checked');
        if (!c) bad(fs.querySelector('input[name="' + id + '-' + k + '"]').closest('.q'), 'Please answer yes or no for everyone.');
        else { rsvp[k] = c.value; if (c.value === 'Yes') anyYes = true; }
      });
      var entry = { code: p.code, rsvp: rsvp,
        dietary: anyYes ? form.elements[id + '-diet'].value.trim() : '',
        email: form.elements[id + '-email'].value.trim() };
      if (entry.email) {
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(entry.email)) bad(form.elements[id + '-email'], 'One of the emails doesn’t look quite right.');
        emails++;
      }
      if (p.unknown) {
        entry.given = form.elements[id + '-given'].value.trim();
        if (anyYes && entry.given.split(/\s+/).length < 2) bad(form.elements[id + '-given'], 'Please add the first and last name for your guest.');
      }
      people.push(entry);
    });
    var phone = form.elements.phone.value.trim(), address = form.elements.address.value.trim();
    if ((phone.match(/\d/g) || []).length < 7) bad(form.elements.phone, 'Please add a phone number.');
    var mine = form.querySelector('fieldset.person input[type=email][required]');
    if (mine && !mine.value.trim()) bad(mine, 'Please add your email so we can send you updates.');
    else if (!emails) bad(form.querySelector('fieldset.person input[type=email]'), 'Please add at least one email so we can send updates.');

    if (problems.length) {
      err.hidden = false;
      err.textContent = problems.filter(function (t, i) { return problems.indexOf(t) === i; }).join(' ');
      firstBad.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    err.hidden = true;
    var btn = form.querySelector('button[type=submit]');
    btn.disabled = true; btn.textContent = 'Sending…';
    Guest.save({ people: people, phone: phone, address: address, message: form.elements.message.value.trim() })
      .then(function (res) {
        if (!res.ok) throw new Error(res.error || 'failed');
        data = Guest.data();
        render(true);
      })
      .catch(function () {
        btn.disabled = false; btn.textContent = data.responded ? 'Save changes' : 'Send RSVP';
        err.hidden = false;
        err.textContent = 'Sorry, that didn’t go through. Please try again, or text Neha or Ross if it keeps happening.';
      });
  }

  load();
})();
