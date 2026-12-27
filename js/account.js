// My account (update 72, the user 23 Dec 2026): who is signed in, a new password (accounts made with an email only),
// delete the account (update 80, the user 24 Dec 2026).
(function () {
  function $(id) { return document.getElementById(id); }
  if (!window.supabase) { $('wait').textContent = 'Could not load your account. Refresh the page.'; return; }
  var sb = window.supabase.createClient('https://ldvzztgzamahlftnbawr.supabase.co', 'sb_publishable_1BiE8kmut-C1AbXFck3QOA_11tONrHl');   // the public key, as in eden-shim.js
  sb.auth.getSession().then(function (r) {
    var u = r && r.data && r.data.session && r.data.session.user;
    if (!u) { location.replace('/'); return; }
    var m = u.user_metadata || {}, a = u.app_metadata || {}, how = a.providers || [a.provider], email = u.email || '';
    var name = String(m.full_name || m.name || email.split('@')[0]);
    $('em').textContent = email; $('face').textContent = name.charAt(0).toUpperCase();
    var pic = String(m.avatar_url || m.picture || '');
    if (/^https:/.test(pic)) {
      var i = new Image(); i.alt = ''; i.referrerPolicy = 'no-referrer';
      i.onload = function () { $('face').textContent = ''; $('face').appendChild(i); };
      i.src = pic;
    }
    $('pw').hidden = how.indexOf('email') < 0; $('google').hidden = !$('pw').hidden;
    $('wait').hidden = true; $('acc').hidden = false;
    if (location.hash === '#delete') $('del').click();   // from the menu, My account → Delete account (the email is still asked for)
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

  // The words come from the server: what is kept as the approval is what was read here.
  function dsay(t) { $('dsay').textContent = t; $('dsay').className = 'say bad'; $('dsay').hidden = !t; }
  $('del').addEventListener('click', function () {
    dsay(''); $('del').disabled = true;
    sb.rpc('account_state').then(function (r) {
      if (r.error) throw r.error;
      var s = r.data[0], n = s.shared;
      if (s.closed_at) { location.replace('/'); return; }
      $('dw').textContent = s.words;
      $('ds').textContent = n === 1 ? '1 plan you shared closes for the others too.' : n + ' plans you shared close for the others too.'; $('ds').hidden = !n;
      $('del').hidden = true; $('delbox').hidden = false; $('de').value = ''; $('dy').disabled = true; $('de').focus();
    }).catch(function () { dsay('Could not open this. Check your connection and try again.'); }).then(function () { $('del').disabled = false; });
  });
  $('de').addEventListener('input', function () { $('dy').disabled = this.value.trim().toLowerCase() !== $('em').textContent.toLowerCase(); });
  $('dn').addEventListener('click', function () { $('delbox').hidden = true; $('del').hidden = false; dsay(''); $('del').focus(); });
  $('delbox').addEventListener('submit', function (e) {
    e.preventDefault(); if ($('dy').disabled) return;
    $('dy').disabled = true; dsay('');
    sb.rpc('account_close', { p_email: $('de').value }).then(function (r) {
      if (r.error) throw r.error;
      return sb.auth.signOut({ scope: 'global' }).catch(function () {}).then(function () { location.replace('/?closed=1'); });   // signed out on every device
    }).catch(function (x) { dsay(/master/.test(x && x.message) ? 'This account runs the site, so it cannot be deleted here.' : 'Not deleted. Check your connection and try again.'); $('dy').disabled = false; });
  });
})();
