// Subscription and billing (update 85, the user 27 Dec 2026): Free or Nova. The server says which one the signed-in person
// has and whether Nova is open to them; everyone else sees the free subscription only. No payment yet.
(function () {
  function $(id) { return document.getElementById(id); }
  if (!window.supabase) return;
  var sb = window.supabase.createClient('https://ldvzztgzamahlftnbawr.supabase.co', 'sb_publishable_1BiE8kmut-C1AbXFck3QOA_11tONrHl');   // the public key, as in eden-shim.js
  function say(t, bad) { $('say').textContent = t; $('say').className = bad ? 'say bad' : 'say'; $('say').hidden = !t; }
  function paint(plan, open) {
    $('s-nova').hidden = !open && plan !== 'nova';
    ['free', 'nova'].forEach(function (k) {
      var s = $('s-' + k), on = plan === k;
      s.classList.toggle('on', on); s.querySelector('.mine').hidden = !on; s.querySelector('button').hidden = on || !open;
    });
    if (window.edenNovaLogo) window.edenNovaLogo(plan === 'nova');
  }
  sb.auth.getSession().then(function (r) {
    if (!(r && r.data && r.data.session)) return;
    return sb.rpc('my_subscription').then(function (x) {
      if (x.error || !x.data || !x.data[0]) throw x.error;
      paint(x.data[0].plan, x.data[0].can_nova);
    });
  }).catch(function () { say('Could not load your subscription. Refresh the page.', true); });
  ['free', 'nova'].forEach(function (k) {
    var b = $('s-' + k).querySelector('button');
    b.addEventListener('click', function () {
      b.disabled = true; say('');
      sb.rpc('choose_subscription', { p: k }).then(function (x) {
        if (x.error) throw x.error;
        paint(k, true); say(k === 'nova' ? 'You have the Nova subscription.' : 'You have the free subscription.');
      }).catch(function () { say('Not changed. Check your connection and try again.', true); }).then(function () { b.disabled = false; });
    });
  });
})();
