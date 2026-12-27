// The logo's menu (updates 70, 72; on every page since update 76, the user 24 Dec 2026: "it should pop whenever the logo
// is pressed on the top left"). One file for all pages: a new line in the menu = one more entry in MENU:
// [text, address] or [text, null, what to do, only when signed in]; null = a dividing line.
// Small pages (a.home, or a.top on /ai) get it by themselves; the layout page (eden-shim.js) and My layouts
// (src/index.html) call edenLogoMenu(the logo to replace, options): signOut, plan (its title), newTab.
(function () {
  'use strict';
  var KEY = 'sb-ldvzztgzamahlftnbawr-auth-token', LIB = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.118.0/dist/umd/supabase.min.js';
  function signedIn() { try { return !!localStorage.getItem(KEY); } catch (e) { return false; } }
  function home() { location.href = '/'; }
  // the small pages have no Supabase of their own: it is loaded only when Sign out or Send feedback needs it
  var URL_ = 'https://ldvzztgzamahlftnbawr.supabase.co', PUB = 'sb_publishable_1BiE8kmut-C1AbXFck3QOA_11tONrHl', own;   // the public key, as in eden-shim.js
  function client() {
    return own || (own = new Promise(function (ok, no) {
      if (window.supabase) return ok();
      var s = document.createElement('script'); s.src = LIB; s.onload = ok; s.onerror = function () { own = null; s.remove(); no(); }; document.head.appendChild(s);
    }).then(function () { return window.supabase.createClient(URL_, PUB); }));
  }
  function plainSignOut() { client().then(function (sb) { return sb.auth.signOut(); }).catch(function () {}).then(home); }

  // Send feedback (update 77): a box to type in; the server emails it to eden@ with who sent it (function feedback in the
  // private repo). 3 a week free, 20 with Nova: counted on the server. What was typed stays until it is sent.
  function feedbackBox(opt, back) {
    var d = document.createElement('dialog'), f = document.createElement('form'), h = document.createElement('h2'), t = document.createElement('textarea'), say = document.createElement('p'), row = document.createElement('div'), no = document.createElement('button'), go = document.createElement('button'), busy = false, sent = false;
    d.className = 'eden-fb'; h.textContent = 'Send feedback'; h.id = 'eden-fb-h'; d.setAttribute('aria-labelledby', h.id);
    t.maxLength = 2000; t.rows = 4; t.dir = 'auto'; t.placeholder = 'Type here'; t.setAttribute('aria-label', 'Your feedback');
    say.setAttribute('role', 'status'); no.type = 'button'; no.textContent = 'Close'; go.type = 'submit'; go.className = 'go'; go.textContent = 'Send';
    row.appendChild(no); row.appendChild(go); [h, t, say, row].forEach(function (x) { f.appendChild(x); }); d.appendChild(f); document.body.appendChild(d);
    function state() { go.disabled = busy || !t.value.trim(); }
    t.addEventListener('input', function () { say.textContent = ''; state(); });
    no.addEventListener('click', function () { d.close(); });
    d.addEventListener('close', function () { back.focus(); });
    ['keydown', 'keyup', 'keypress', 'paste'].forEach(function (k) { d.addEventListener(k, function (e) { e.stopPropagation(); }); });   // the layout page's own keys stay out
    f.addEventListener('submit', function (e) {
      e.preventDefault(); if (busy || !t.value.trim()) return;
      busy = true; state(); t.readOnly = true; say.textContent = 'Sending…';
      (opt.client ? Promise.resolve(opt.client()) : client()).then(function (sb) { return sb.auth.getSession(); }).then(function (r) {
        var s = r && r.data && r.data.session; if (!s) throw { error: 'signin' };
        return fetch(URL_ + '/functions/v1/feedback', { method: 'POST', headers: { Authorization: 'Bearer ' + s.access_token, apikey: PUB, 'Content-Type': 'application/json' }, body: JSON.stringify({ text: t.value, page: location.pathname, plan: opt.plan ? opt.plan() : '' }) });
      }).then(function (res) { return res.json().then(function (j) { if (!res.ok) throw j; return j; }); }).then(function (j) {
        sent = true; t.value = ''; t.hidden = true; go.hidden = true; say.textContent = 'Sent. Thank you.' + (j.left >= 0 ? ' You can send ' + (j.left || 'no') + ' more this week.' : '');
      }).catch(function (j) {
        var day = j && j.next && new Date(j.next);
        say.textContent = j && j.error === 'limit' ? 'You sent ' + j.most + ' this week. You can send again on ' + day.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }) + '.'
          : j && j.error === 'signin' ? 'Sign in first, then send.' : 'Not sent. Please try again.';
      }).then(function () { busy = false; t.readOnly = false; state(); if (sent) no.focus(); });
    });
    return function () { if (sent) { sent = false; t.hidden = go.hidden = false; } say.textContent = ''; state(); d.showModal(); t.focus(); };
  }
  var CSS = '.eden-home{position:relative;flex:none;width:44px;height:44px}'
    + '.eden-logo{position:relative;display:block;width:44px;height:44px;min-height:0;padding:0;border:0;background:#fff;border-radius:12px;cursor:pointer}.eden-logo:hover{background:#fff}'
    + '.eden-logo img{position:absolute;left:3px;top:3px;width:38px;height:38px;max-width:none;margin:0;padding:0;background:none;border-radius:0}'
    + '.eden-logo .wing-l{transform-origin:31% 31%}.eden-logo .wing-r{transform-origin:69% 31%}'
    + '.eden-logo:hover .wing-l{animation:eden-wl .7s ease-in-out infinite}.eden-logo:hover .wing-r{animation:eden-wr .7s ease-in-out infinite}'
    + '@keyframes eden-wl{0%,100%{transform:rotate(0)}50%{transform:rotate(-11deg) scaleY(.94)}}@keyframes eden-wr{0%,100%{transform:rotate(0)}50%{transform:rotate(11deg) scaleY(.94)}}'
    + '@media (prefers-reduced-motion: reduce){.eden-logo:hover img{animation:none!important}}'
    + '.eden-logo:focus-visible,.eden-menu>*:focus-visible{outline:2px solid #E6C489;outline-offset:2px}'
    + '.eden-menu{position:absolute;left:0;top:52px;z-index:70;box-sizing:border-box;min-width:200px;max-height:calc(100vh - 96px);overflow-y:auto;padding:6px;background:#ffffff;border:1px solid #E6C489;border-radius:12px;box-shadow:0 10px 34px rgba(0,0,0,.16)}.eden-menu[hidden]{display:none}'
    + '.eden-menu>a,.eden-menu>button{display:block;box-sizing:border-box;width:100%;height:auto;min-height:0;margin:0;padding:7px 12px;border:0;border-radius:8px;background:none;color:#000000;font:400 18px/1.4 "IBM Plex Sans Condensed","Arial Narrow",system-ui,sans-serif;letter-spacing:normal;text-transform:none;text-align:left;text-decoration:none;white-space:nowrap;cursor:pointer}.eden-menu>a:hover,.eden-menu>button:hover{background:#F6EAD3}'
    + '.eden-menu hr{height:0;margin:4px 6px;border:0;border-top:1px solid #E6C489}'
    + '.eden-share{display:flex;align-items:center;gap:8px;margin:2px 6px 4px;padding:4px 4px 4px 8px;background:#F6EAD3;border-radius:8px;color:#000000;font:400 16px/1.35 "IBM Plex Sans Condensed","Arial Narrow",system-ui,sans-serif;white-space:nowrap}.eden-share[hidden]{display:none}'
    + '.eden-share button{display:flex;align-items:center;justify-content:center;flex:none;width:32px;height:32px;min-height:0;margin:0 0 0 auto;padding:0;border:0;border-radius:6px;background:none;color:#000000;cursor:pointer}.eden-share button:hover{background:#ffffff}.eden-share button:focus-visible{outline:2px solid #000000;outline-offset:-2px}'
    + '.eden-sub{position:absolute;z-index:71;box-sizing:border-box;width:224px;padding:14px;background:#ffffff;border:1px solid #E6C489;border-radius:12px;box-shadow:0 10px 34px rgba(0,0,0,.16);color:#000000;font:400 18px/1.4 "IBM Plex Sans Condensed","Arial Narrow",system-ui,sans-serif;text-align:left}.eden-sub[hidden]{display:none}'
    + '.eden-sub b{display:block;font-weight:600}.eden-sub p{margin:2px 0 0;padding:0;color:#000000;font:inherit;letter-spacing:normal;text-transform:none}.eden-sub p.nova{color:#7A5700;font-weight:600}'
    + '.eden-sub button{display:block;box-sizing:border-box;width:100%;height:42px;min-height:0;margin:12px 0 0;padding:0 12px;border:1px solid #E6C489;border-radius:8px;background:#ffffff;color:#000000;font:600 17px/1 "IBM Plex Sans Condensed","Arial Narrow",system-ui,sans-serif;letter-spacing:normal;text-transform:none;cursor:pointer}.eden-sub button.up{background:#C9920A;border-color:#C9920A}.eden-sub button:disabled{opacity:.55;cursor:wait}.eden-sub button:focus-visible{outline:2px solid #000000;outline-offset:2px}'
    + '.eden-said{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}'
    + '.eden-fb{box-sizing:border-box;width:min(440px,calc(100vw - 32px));margin:auto;padding:20px;background:#ffffff;border:1px solid #E6C489;border-radius:12px;box-shadow:0 10px 34px rgba(0,0,0,.16);color:#000000;font:400 18px/1.4 "IBM Plex Sans Condensed","Arial Narrow",system-ui,sans-serif}.eden-fb::backdrop{background:rgba(0,0,0,.35)}.eden-fb [hidden]{display:none}'
    + '.eden-fb form{display:block;margin:0;padding:0}.eden-fb h2{margin:0 0 12px;padding:0;border:0;color:#000000;font:600 22px/1.3 "IBM Plex Sans Condensed","Arial Narrow",system-ui,sans-serif;letter-spacing:normal;text-transform:none}'
    + '.eden-fb textarea{display:block;box-sizing:border-box;width:100%;min-height:112px;margin:0;padding:10px 12px;border:1px solid #E6C489;border-radius:8px;background:#ffffff;color:#000000;font:inherit;resize:vertical}.eden-fb textarea::placeholder{color:#6E6E6E;opacity:1}'
    + '.eden-fb p{min-height:25px;letter-spacing:normal;text-transform:none;margin:10px 0;padding:0;color:#000000;font:inherit;font-size:16px}.eden-fb form>div{display:flex;justify-content:flex-end;gap:8px}'
    + '.eden-fb button{height:44px;min-height:0;margin:0;padding:0 18px;border:1px solid #E6C489;border-radius:8px;background:#ffffff;color:#000000;font:600 17px/1 "IBM Plex Sans Condensed","Arial Narrow",system-ui,sans-serif;cursor:pointer}.eden-fb button.go{border-color:#000000;background:#000000;color:#ffffff}.eden-fb button.go:disabled{border-color:#E5E5E5;background:#E5E5E5;color:#6E6E6E;cursor:default}'
    + '.eden-fb textarea:focus-visible,.eden-fb button:focus-visible{outline:2px solid #000000;outline-offset:2px}'
    + '.eden-top{display:flex;align-items:center;gap:14px}.eden-top>a{display:inline-flex;align-items:center;margin:0}';

  window.edenLogoMenu = function (logo, opt) {
    opt = opt || {};
    var box; function feedback() { (box = box || feedbackBox(opt, btn))(); }
    // Invite a colleague and Contact: the link or the address with a small copy icon, right under the line; no email (update 77)
    var COPY = '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"/>', DONE = '<path d="M4 12.5l5 5L20 6.5"/>', shares = [];
    function copyRow(shown, value, label) {
      var row = document.createElement('div'), txt = document.createElement('span'), cp = document.createElement('button'), said = document.createElement('span'), back;
      row.className = 'eden-share'; row.hidden = true; txt.textContent = shown; cp.type = 'button'; said.className = 'eden-said'; said.setAttribute('role', 'status');
      function icon(done) {
        cp.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (done ? DONE : COPY) + '</svg>';
        cp.title = done ? 'Copied' : label; cp.setAttribute('aria-label', label); said.textContent = done ? 'Copied' : '';
      }
      function oldCopy() {   // browsers that refuse the clipboard
        var t = document.createElement('textarea'), ok = false; t.value = value; t.style.cssText = 'position:fixed;opacity:0'; wrap.appendChild(t); t.select();
        try { ok = document.execCommand('copy'); } catch (e) {} t.remove(); cp.focus(); return ok;
      }
      cp.addEventListener('click', function () {
        (navigator.clipboard ? navigator.clipboard.writeText(value).then(function () { return true; }, oldCopy) : Promise.resolve(oldCopy())).then(function (ok) {
          clearTimeout(back);
          if (!ok) { getSelection().selectAllChildren(txt); return; }   // the text is selected, ready for Ctrl+C
          icon(true); back = setTimeout(function () { icon(false); }, 2000);
        });
      });
      icon(false); row.appendChild(txt); row.appendChild(cp); row.appendChild(said); shares.push(row);
      function show() { open(true); row.hidden = false; cp.focus(); }
      show.row = row; return show;
    }
    // Subscription and billing (update 86, the user 27 Dec 2026): a small pop-up to the right of the menu, no new window:
    // your plan, and under it Upgrade to Nova (only for an account the server opened Nova for)
    var sub = document.createElement('div'); sub.className = 'eden-sub'; sub.hidden = true; sub.setAttribute('role', 'group'); sub.setAttribute('aria-label', 'Your plan');
    function sb_() { return opt.client ? Promise.resolve(opt.client()) : client(); }
    function plan(line) {
      if (!sub.hidden) { sub.hidden = true; return; }
      open(true); sub.hidden = false; sub.innerHTML = '<b>Your plan</b><p role="status">…</p>';
      if (!sub.parentNode) wrap.appendChild(sub);
      var L = line.getBoundingClientRect(), W = wrap.getBoundingClientRect(), M = menu.getBoundingClientRect(), right = M.right + 8;
      var fits = right + 232 <= window.innerWidth;   // a phone: under the line instead
      sub.style.left = (fits ? right - W.left : Math.max(8, L.left) - W.left) + 'px'; sub.style.top = ((fits ? L.top - 6 : L.bottom + 4) - W.top) + 'px';
      sb_().then(function (sb) {
        return sb.rpc('my_subscription').then(function (x) { if (x.error || !x.data || !x.data[0]) throw x.error; draw(sb, x.data[0].plan, x.data[0].can_nova); });
      }).catch(function () { sub.querySelector('p').textContent = 'Could not load. Try again.'; });
    }
    function draw(sb, now, can) {
      var nova = now === 'nova', p = sub.querySelector('p'); p.textContent = nova ? 'Nova' : 'Free'; p.className = nova ? 'nova' : '';
      var old = sub.querySelector('button'); if (old) old.remove(); if (!can) return;
      var b = document.createElement('button'); b.type = 'button'; b.className = nova ? '' : 'up'; b.textContent = nova ? 'Back to Free' : 'Upgrade to Nova'; sub.appendChild(b);
      b.addEventListener('click', function () {
        b.disabled = true;
        sb.rpc('choose_subscription', { p: nova ? 'free' : 'nova' }).then(function (x) {
          if (x.error) throw x.error;
          window.edenNovaLogo(!nova); draw(sb, nova ? 'free' : 'nova', can); sub.querySelector('button').focus();
          // the open plan starts or stops its offers: loaded again once everything is saved
          if (window.__edenPlanId) return (window.__edenFlush ? window.__edenFlush() : Promise.resolve()).then(function () { setTimeout(function () { location.reload(); }, 1200); });
        }).catch(function () { b.disabled = false; p.textContent = 'Not changed. Try again.'; });
      });
    }
    var invite = copyRow('edenstardust.com', 'https://edenstardust.com', 'Copy link');
    var contact = copyRow('eden@edenstardust.com', 'eden@edenstardust.com', 'Copy email address');
    var MENU = [
      ['My account', '/account.html', null, true],
      ['Subscription and billing', null, plan, true],
      null,
      ['Help', '/help.html'],
      ['What’s new', '/news.html'],
      ['Invite a colleague', null, invite],
      ['Send feedback', null, feedback, true],
      ['Contact', null, contact],
      null,
      ['About', '/about.html'],
      ['Privacy Policy', '/privacy.html'],
      ['Terms of Service', '/terms.html'],
      ['For AI assistants', '/ai'],
      null,
      ['Sign out', null, opt.signOut || plainSignOut, true]
    ];
    var st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    var wrap = document.createElement('div'), btn = document.createElement('button'), menu = document.createElement('div'), mine = [];
    wrap.className = 'eden-home'; menu.className = 'eden-menu'; menu.id = 'eden-menu'; menu.hidden = true;
    btn.type = 'button'; btn.className = 'eden-logo'; btn.setAttribute('aria-label', 'EdenStardust menu');
    btn.setAttribute('aria-expanded', 'false'); btn.setAttribute('aria-controls', 'eden-menu');
    btn.innerHTML = ['still', 'wing-l', 'wing-r'].map(function (k) { return '<img class="' + k + '" src="/loader/logo-' + k + '.png" alt="">'; }).join('');
    function open(on) {
      shares.forEach(function (x) { x.hidden = true; }); sub.hidden = true;
      if (on) { var s = signedIn(); mine.forEach(function (x) { x.hidden = !s; x.style.display = s ? '' : 'none'; }); }
      menu.hidden = !on; btn.setAttribute('aria-expanded', on ? 'true' : 'false');
    }
    MENU.forEach(function (m, i) {
      if (!m) { var hr = document.createElement('hr'); menu.appendChild(hr); if (i === MENU.length - 2) mine.push(hr); return; }
      var x = document.createElement(m[1] ? 'a' : 'button');
      x.textContent = m[0];
      if (m[1]) { x.href = m[1]; if (opt.newTab) { x.target = '_blank'; x.rel = 'noopener'; } } else x.type = 'button';
      if (m[3]) mine.push(x);
      x.addEventListener('click', function () { if (m[2] === plan) return plan(x); open(false); if (m[2]) m[2](); });
      menu.appendChild(x); if (m[2] && m[2].row) menu.appendChild(m[2].row);
    });
    btn.addEventListener('click', function () { open(menu.hidden); });
    document.addEventListener('pointerdown', function (e) { if (!menu.hidden && !wrap.contains(e.target)) open(false); }, true);
    wrap.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !menu.hidden) { e.stopPropagation(); open(false); btn.focus(); } });
    wrap.appendChild(btn); wrap.appendChild(menu);
    if (logo) logo.parentNode.replaceChild(wrap, logo);
    return wrap;
  };

  // Nova (update 84): the logo with the gold dress for an account that has it
  window.edenNovaLogo = function (on) {
    document.querySelectorAll('.eden-logo .still').forEach(function (i) { i.src = '/loader/logo-still' + (on ? '-nova' : '') + '.png'; });
  };

  // The small pages: the logo opens the menu; the name next to it still goes to the first page.
  function small() {
    var a = document.querySelector('a.home, main > a.top'), img = a && a.querySelector('img');
    if (!img) return;
    var row = document.createElement('div'); row.className = 'eden-top';
    a.parentNode.insertBefore(row, a); row.appendChild(img); row.appendChild(a);
    window.edenLogoMenu(img);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', small); else small();
})();
