// The one-time permission for Eden's own mailbox (update 90). The server decides who may use this page.
(function () {
  function $(id) { return document.getElementById(id); }
  var URL_ = 'https://ldvzztgzamahlftnbawr.supabase.co', KEY = 'sb_publishable_1BiE8kmut-C1AbXFck3QOA_11tONrHl';   // the public key, as in eden-shim.js
  var CLIENT = '151556140307-gftpb2fjte8g4kgjbdg1teh29dcgpe1b.apps.googleusercontent.com', EDEN = 'eden@edenstardust.com';
  if (!window.supabase) { $('state').textContent = 'The page did not load. Refresh it.'; return; }
  var sb = window.supabase.createClient(URL_, KEY);
  function say(t, bad) { $('say').textContent = t; $('say').className = bad ? 'say bad' : 'say'; $('say').hidden = !t; }
  function call(op, q) {
    return sb.auth.getSession().then(function (r) {
      var s = r && r.data && r.data.session; if (!s) throw { error: 'signin' };
      return fetch(URL_ + '/functions/v1/sheets', { method: 'POST', headers: { Authorization: 'Bearer ' + s.access_token, apikey: KEY, 'x-op': op, 'Content-Type': 'application/json' }, body: JSON.stringify(q || {}) });
    }).then(function (res) { return res.json().then(function (j) { if (!res.ok) throw j; return j; }); });
  }
  function paint(on) { $('state').textContent = on ? 'Connected: Eden can read and answer the emails sent to ' + EDEN + '.' : 'Not connected.'; $('how').hidden = on; $('on').hidden = on; $('off').hidden = !on; }
  function why(e) {
    e = e || {};
    return e.error === 'account' ? 'That was ' + e.email + '. Choose ' + EDEN + '.' : e.error === 'scope' ? 'The Gmail box was not ticked. Press Connect again and tick it.' : 'Not connected' + (e.why ? ' (' + e.why + ')' : '') + '. Try again.';
  }
  call('mailbox').then(function (r) { paint(r.connected); }, function (e) {
    $('state').textContent = e && e.error === 'signin' ? 'Sign in to EdenStardust first, then open this page again.' : e && e.error === 'master' ? 'This page is only for the EdenStardust account.' : 'Could not check. Refresh the page.';
  });
  $('on').addEventListener('click', function () {   // Google's window must open straight from the press
    if (!(window.google && window.google.accounts && window.google.accounts.oauth2)) { say('Google is still loading. Press again in a moment.', true); return; }
    say(''); $('on').disabled = true;
    function end(t, bad) { $('on').disabled = false; say(t, bad); }
    window.google.accounts.oauth2.initCodeClient({ client_id: CLIENT, scope: 'openid email https://www.googleapis.com/auth/gmail.modify', include_granted_scopes: false, ux_mode: 'popup', login_hint: EDEN, select_account: true,
      callback: function (r) {
        if (!r || !r.code) return end('Google was closed before Allow. Press Connect again.', true);
        call('mailconnect', { code: r.code }).then(function (x) { paint(true); end(x.gmail ? 'Done.' : 'Connected. One thing is left: Gmail is still switched off in the Google project.', !x.gmail); }, function (e) { end(why(e), true); });
      },
      error_callback: function () { end('The Google window was blocked or closed. Allow pop-ups for edenstardust.com and press again.', true); } }).requestCode();
  });
  $('off').addEventListener('click', function () { $('off').disabled = true; call('mailoff').then(function () { paint(false); say('Disconnected. Eden no longer reads emails.'); }, function () { say('Not changed. Try again.', true); }).then(function () { $('off').disabled = false; }); });
})();
