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
  function plainSignOut() { window.edenNovaLogo(false); client().then(function (sb) { return sb.auth.signOut(); }).catch(function () {}).then(home); }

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
    + '.eden-sub{position:absolute;z-index:71;box-sizing:border-box;width:264px;padding:14px;background:#ffffff;border:1px solid #E6C489;border-radius:12px;box-shadow:0 10px 34px rgba(0,0,0,.16);color:#000000;font:400 18px/1.4 "IBM Plex Sans Condensed","Arial Narrow",system-ui,sans-serif;text-align:left}.eden-sub[hidden],.eden-sub [hidden]{display:none!important}'
    + '.eden-sub b{display:block;font-weight:400;font-size:15px;color:#6E6E6E}.eden-sub .v{margin:0 0 10px;padding:0;overflow:hidden;text-overflow:ellipsis;color:#000000;font:inherit;letter-spacing:normal;text-transform:none}.eden-sub .nova{color:#7A5700;font-weight:600}.eden-sub .soon{margin-top:-8px;color:#6E6E6E}.eden-sub hr{height:0;margin:12px 0 4px;border:0;border-top:1px solid #E6C489}'
    + '.eden-sub>a,.eden-sub>button{display:block;box-sizing:border-box;width:calc(100% + 16px);height:auto;min-height:0;margin:0 -8px;padding:7px 8px;border:0;border-radius:8px;background:none;color:#000000;font:400 18px/1.4 "IBM Plex Sans Condensed","Arial Narrow",system-ui,sans-serif;letter-spacing:normal;text-transform:none;text-align:left;text-decoration:none;cursor:pointer}.eden-sub>a:hover,.eden-sub>button:hover{background:#F6EAD3}.eden-sub>a.bad{color:#B42318}'
    + '.eden-sub>button.big{width:100%;margin:0;padding:9px 12px;border:1px solid #E6C489;font-weight:600;font-size:17px;text-align:center}.eden-sub>button.up{background:#C9920A;border-color:#C9920A}.eden-sub>button:disabled{opacity:.55;cursor:wait}.eden-sub>a:focus-visible,.eden-sub>button:focus-visible{outline:2px solid #000000;outline-offset:2px}'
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
    // My account (update 87, the user 27 Dec 2026): one line for the account and the subscription, a small pop-up to the right
    // of the menu, no new window: email, subscription (Free or Nova; Upgrade only for an account the server opened Nova for),
    // password (accounts made with an email only), Sign out, Delete account last. The last two pages: account.html
    var sub = document.createElement('div'); sub.className = 'eden-sub'; sub.hidden = true; sub.setAttribute('role', 'group'); sub.setAttribute('aria-label', 'My account');
    function sb_() { return opt.client ? Promise.resolve(opt.client()) : client(); }
    function put(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; e.textContent = text || ''; if (tag === 'button') e.type = 'button'; sub.appendChild(e); return e; }
    function page(text, href, cls) { var a = put('a', cls, text); a.href = href; if (opt.newTab) { a.target = '_blank'; a.rel = 'noopener'; } a.addEventListener('click', function () { open(false); }); return a; }
    function account(line) {
      if (!sub.hidden) { sub.hidden = true; return; }
      open(true); sub.hidden = false; sub.textContent = '';
      if (!sub.parentNode) wrap.appendChild(sub);
      var L = line.getBoundingClientRect(), W = wrap.getBoundingClientRect(), M = menu.getBoundingClientRect(), right = M.right + 8;
      var fits = right + 272 <= window.innerWidth;   // a phone: under the line instead
      sub.style.left = (fits ? right - W.left : Math.max(8, L.left) - W.left) + 'px'; sub.style.top = ((fits ? L.top - 6 : L.bottom + 4) - W.top) + 'px';
      put('b', '', 'Email'); var em = put('div', 'v', '…');
      put('b', '', 'Subscription'); var now = put('div', 'v', '…'), up = put('button', 'big'); now.setAttribute('role', 'status'); up.hidden = true;
      put('hr'); var pw = page('Change password', '/account.html'); pw.hidden = true;
      put('button', '', 'Sign out').addEventListener('click', function () { open(false); (opt.signOut || plainSignOut)(); });
      page('Delete account', '/account.html#delete', 'bad');
      sb_().then(function (sb) {
        sb.auth.getSession().then(function (r) {
          var u = r.data.session.user, a = u.app_metadata || {}; em.textContent = u.email; em.title = u.email;
          pw.hidden = (a.providers || [a.provider]).indexOf('email') < 0;
        }).catch(function () { em.textContent = 'Could not load. Try again.'; });
        return sb.rpc('my_subscription').then(function (x) { if (x.error || !x.data || !x.data[0]) throw x.error; draw(sb, now, up, x.data[0].plan, x.data[0].can_nova); });
      }).catch(function () { now.textContent = 'Could not load. Try again.'; });
    }
    function draw(sb, now, up, plan, can) {
      var nova = plan === 'nova', next = nova ? 'free' : 'nova';
      now.textContent = nova ? 'Nova' : 'Free'; now.className = nova ? 'v nova' : 'v';
      if (!can) { now.insertAdjacentHTML('afterend', '<div class="v soon">Nova: not available yet</div>'); return; }
      up.hidden = up.disabled = false; up.className = nova ? 'big' : 'big up'; up.textContent = nova ? 'Back to Free' : 'Upgrade to Nova';
      up.onclick = function () {
        up.disabled = true;
        sb.rpc('choose_subscription', { p: next }).then(function (x) {
          if (x.error) throw x.error;
          window.edenNovaLogo(!nova); draw(sb, now, up, next, can); up.focus();
          // the open plan starts or stops its offers: loaded again once everything is saved
          if (window.__edenPlanId) return (window.__edenFlush ? window.__edenFlush() : Promise.resolve()).then(function () { setTimeout(function () { location.reload(); }, 1200); });
        }).catch(function () { up.disabled = false; now.textContent = 'Not changed. Try again.'; });
      };
    }
    var invite = copyRow('edenstardust.com', 'https://edenstardust.com', 'Copy link');
    var contact = copyRow('eden@edenstardust.com', 'eden@edenstardust.com', 'Copy email address');
    var MENU = [
      ['My account', null, account, true],
      null,
      ['Help', '/help.html'],
      ['What’s new', '/news.html'],
      ['Invite a colleague', null, invite],
      ['Send feedback', null, feedback, true],
      ['Contact', null, contact],
      null,
      ['Subscriptions', '/subscriptions.html'],
      ['About', '/about.html'],
      ['Privacy Policy', '/privacy.html'],
      ['Terms of Service', '/terms.html'],
      ['For AI assistants', '/ai']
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
      if (!m) { var hr = document.createElement('hr'); menu.appendChild(hr); if (i === 1) mine.push(hr); return; }
      var x = document.createElement(m[1] ? 'a' : 'button');
      x.textContent = m[0];
      if (m[1]) { x.href = m[1]; if (opt.newTab) { x.target = '_blank'; x.rel = 'noopener'; } } else x.type = 'button';
      if (m[3]) mine.push(x);
      x.addEventListener('click', function () { if (m[2] === account) return account(x); open(false); if (m[2]) m[2](); });
      menu.appendChild(x); if (m[2] && m[2].row) menu.appendChild(m[2].row);
    });
    btn.addEventListener('click', function () { open(menu.hidden); });
    document.addEventListener('pointerdown', function (e) { if (!menu.hidden && !wrap.contains(e.target)) open(false); }, true);
    wrap.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !menu.hidden) { e.stopPropagation(); open(false); btn.focus(); } });
    wrap.appendChild(btn); wrap.appendChild(menu);
    if (logo) logo.parentNode.replaceChild(wrap, logo);
    return wrap;
  };

  // Nova (update 84): the logo with the gold dress for an account that has it. On every page since update 89: a signed-in
  // person's subscription is asked from the server; the last answer is remembered, so the logo does not blink.
  var NOVA = 'eden-nova', asked = 0;
  window.edenNovaLogo = function (on) {
    asked++;   // an older question still on its way no longer counts
    try { if (on) localStorage.setItem(NOVA, '1'); else localStorage.removeItem(NOVA); } catch (e) {}
    paintLogo(on);
  };
  function paintLogo(on) {
    document.querySelectorAll('.eden-logo .still').forEach(function (i) { i.src = '/loader/logo-still' + (on ? '-nova' : '') + '.png'; });
  }
  window.edenNovaCheck = function (get) {
    if (!signedIn()) return window.edenNovaLogo(false);
    try { if (localStorage.getItem(NOVA)) paintLogo(true); } catch (e) {}
    var n = ++asked;
    (get ? Promise.resolve(get()) : client()).then(function (sb) { return sb.rpc('my_subscription'); }).then(function (x) {
      if (n === asked && !x.error && x.data && x.data[0]) window.edenNovaLogo(x.data[0].plan === 'nova');
    }).catch(function () {});
  };

  // The small pages: the logo opens the menu; the name next to it still goes to the first page.
  function small() {
    var a = document.querySelector('a.home, main > a.top'), img = a && a.querySelector('img');
    if (!img) return;
    var row = document.createElement('div'); row.className = 'eden-top';
    a.parentNode.insertBefore(row, a); row.appendChild(img); row.appendChild(a);
    window.edenLogoMenu(img);
    window.edenNovaCheck();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', small); else small();
})();
