// Runs first on every page.
// 1. Sends visitors to the password page (welcome.html) until they've entered
//    the password once on this device. (Keeps out casual visitors; not strong security.)
// 2. Then sends them to find.html to look up their invitation by name, so the
//    site only shows the events they're invited to (see guest.js).
window.NR = {
  // Google Apps Script web app URL for RSVPs (from the "Neha & Ross RSVPs" sheet).
  // Leave empty to turn the name lookup and RSVP page off.
  api: 'https://script.google.com/macros/s/AKfycbyPU4e8VD30Nxcb2y93loGjiIYrJ-ebrt5RkjcJDHN0rfDoeaxW0UrD3zcmcPZDqImw/exec',
  key: 'camino-27'
};
(function () {
  var KEY = 'nr-welcome', TOKEN = 'ok-27560a33075a';
  var page = location.pathname.split('/').pop() || 'index.html';
  var next = encodeURIComponent(page + location.search + location.hash);
  var ok = false;
  try { ok = localStorage.getItem(KEY) === TOKEN; } catch (e) {}
  if (!ok) { try { ok = sessionStorage.getItem(KEY) === TOKEN; } catch (e) {} }
  if (!ok) {
    document.documentElement.style.visibility = 'hidden';
    location.replace('welcome.html?next=' + next);
    return;
  }
  if (window.NR_SKIP_GUEST || !window.NR.api) return;
  var guest = null;
  try { guest = JSON.parse(localStorage.getItem('nr-guest') || 'null'); } catch (e) {}
  if (!guest) { try { guest = JSON.parse(sessionStorage.getItem('nr-guest') || 'null'); } catch (e) {} }
  if (guest && guest.code) return;
  document.documentElement.style.visibility = 'hidden';
  location.replace('find.html?next=' + next);
})();
