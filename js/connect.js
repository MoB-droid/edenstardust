// The permission page of the Eden connector (update 93): Claude sends the person here with ?authorization_id=…
// Only Claude may be allowed: any other app that asks is refused, whatever name it gives itself.
(function () {
  function $(id) { return document.getElementById(id); }
  var sb = window.supabase && window.supabase.createClient('https://ldvzztgzamahlftnbawr.supabase.co', 'sb_publishable_1BiE8kmut-C1AbXFck3QOA_11tONrHl');   // the public key, as in eden-shim.js
  var id = new URLSearchParams(location.search).get('authorization_id'), going = false, checking = false;
  function show(text, allow, signin) { $('state').textContent = text; $('what').hidden = $('yes').hidden = $('no').hidden = !allow; $('signin').hidden = !signin; }
  if (!sb) return show('The page did not load. Refresh it.');
  if (!id) return show('Start in Claude: Settings, Connectors, EdenStardust, Connect.');
  function claude(u) { try { u = new URL(u); return u.protocol === 'https:' && (u.hostname === 'claude.ai' || u.hostname === 'claude.com') && u.pathname === '/api/mcp/auth_callback'; } catch (e) { return false; } }
  function go(r) { if (r.error || !r.data || !claude(r.data.redirect_url)) return show('It did not work. Press Connect in Claude again.'); going = true; location.assign(r.data.redirect_url); }
  function check() {
    if (going || checking) return; checking = true;
    sb.auth.getSession().then(function (r) {
      var s = r && r.data && r.data.session;
      if (!s) return show('Sign in first, then come back to this tab.', false, true);
      return sb.rpc('my_subscription').then(function (m) {
        if (m.error) return show('Could not check. Refresh the page.');
        if (!(m.data && m.data[0] && m.data[0].plan === 'nova')) return show(s.user.email + ' has no Nova subscription. The connector is part of Nova.');
        return sb.auth.oauth.getAuthorizationDetails(id).then(function (d) {
          if (d.error || !d.data) return show('This request is too old. Press Connect in Claude again.');
          if (!d.data.authorization_id) return go(d);   // allowed before
          if (!claude(d.data.redirect_uri || d.data.redirect_url)) return show('Refused: only Claude can be connected.');
          show('Let Claude work on the seat plans of ' + s.user.email + '?', true);
        });
      });
    }).catch(function () { show('Could not check. Refresh the page.'); }).then(function () { checking = false; });
  }
  function press(what) { $('yes').disabled = $('no').disabled = true; sb.auth.oauth[what](id, { skipBrowserRedirect: true }).then(go, function () { go({ error: true }); }).then(function () { $('yes').disabled = $('no').disabled = false; }); }
  $('yes').addEventListener('click', function () { press('approveAuthorization'); });
  $('no').addEventListener('click', function () { press('denyAuthorization'); });
  addEventListener('focus', function () { if ($('yes').hidden) check(); });   // back from signing in
  check();
})();
