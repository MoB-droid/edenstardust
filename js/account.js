// My account (update 72, the user 23 Dec 2026): who is signed in, a new password (accounts made with an email only).
(function () {
  function $(id) { return document.getElementById(id); }
  if (!window.supabase) { $('wait').textContent = 'Could not load your account. Refresh the page.'; return; }
  var sb = window.supabase.createClient('https://ldvzztgzamahlftnbawr.supabase.co', 'sb_publishable_1BiE8kmut-C1AbXFck3QOA_11tONrHl');   // the public key, as in eden-shim.js
  sb.auth.getSession().then(function (r) {
    var u = r && r.data && r.data.session && r.data.session.user;
    if (!u) { location.replace('/'); return; }
    var m = u.user_metadata || {}, a = u.app_metadata || {}, how = a.providers || [a.provider], email = u.email || '';
    var name = String(m.full_name || m.name || email.split('@')[0]);
    $('nm').textContent = name; $('em').textContent = email; $('face').textContent = name.charAt(0).toUpperCase();
    var pic = String(m.avatar_url || m.picture || '');
    if (/^https:/.test(pic)) {
      var i = new Image(); i.alt = ''; i.referrerPolicy = 'no-referrer';
      i.onload = function () { $('face').textContent = ''; $('face').appendChild(i); };
      i.src = pic;
    }
    $('pw').hidden = how.indexOf('email') < 0; $('google').hidden = !$('pw').hidden;
    $('del').href = 'mailto:eden@edenstardust.com?subject=' + encodeURIComponent('Delete my account') + '&body=' + encodeURIComponent('Please delete my EdenStardust account: ' + email);
    $('wait').hidden = true; $('acc').hidden = false;
  }).catch(function () { $('wait').textContent = 'Could not load your account. Refresh the page.'; });
  function say(t, bad) { $('say').textContent = t; $('say').className = bad ? 'say bad' : 'say'; $('say').hidden = false; }
  $('pw').addEventListener('submit', function (e) {
    e.preventDefault();
    if ($('np').value.length < 6) return say('Use at least 6 characters.', true);
    $('pb').disabled = true;
    sb.auth.updateUser({ password: $('np').value }).then(function (r) {
      if (r.error) throw r.error;
      $('np').value = ''; say('Password changed.');
    }).catch(function (x) {
      say(/reauth|recent/i.test(x && x.message) ? 'Sign out, sign in again, then change the password.' : 'Not changed: ' + ((x && x.message) || 'no connection') + '.', true);
    }).then(function () { $('pb').disabled = false; });
  });
})();
