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
  // the small pages have no Supabase of their own: it is loaded only when Sign out is pressed
  function plainSignOut() {
    new Promise(function (ok, no) {
      if (window.supabase) return ok();
      var s = document.createElement('script'); s.src = LIB; s.onload = ok; s.onerror = no; document.head.appendChild(s);
    }).then(function () {
      return window.supabase.createClient('https://ldvzztgzamahlftnbawr.supabase.co', 'sb_publishable_1BiE8kmut-C1AbXFck3QOA_11tONrHl').auth.signOut();   // the public key, as in eden-shim.js
    }).catch(function () {}).then(home);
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
    + '.eden-menu .eden-note{margin:6px;padding:8px;max-width:215px;background:#F6EAD3;border:0;border-radius:8px;color:#000000;font:400 15px/1.35 "IBM Plex Sans Condensed","Arial Narrow",system-ui,sans-serif;letter-spacing:normal;text-transform:none;overflow-wrap:anywhere}'
    + '.eden-share{display:flex;align-items:center;gap:8px;margin:2px 6px 4px;padding:4px 4px 4px 8px;background:#F6EAD3;border-radius:8px;color:#000000;font:400 16px/1.35 "IBM Plex Sans Condensed","Arial Narrow",system-ui,sans-serif;white-space:nowrap}.eden-share[hidden]{display:none}'
    + '.eden-share button{display:flex;align-items:center;justify-content:center;flex:none;width:32px;height:32px;min-height:0;margin:0 0 0 auto;padding:0;border:0;border-radius:6px;background:none;color:#000000;cursor:pointer}.eden-share button:hover{background:#ffffff}.eden-share button:focus-visible{outline:2px solid #000000;outline-offset:-2px}'
    + '.eden-said{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}'
    + '.eden-top{display:flex;align-items:center;gap:14px}.eden-top>a{display:inline-flex;align-items:center;margin:0}';

  window.edenLogoMenu = function (logo, opt) {
    opt = opt || {};
    // these open a new email; on a computer with no mail program nothing opens, so the menu also says what to do instead
    function mail(to, subject, body) { location.href = 'mailto:' + to + '?subject=' + encodeURIComponent(subject) + (body ? '&body=' + encodeURIComponent(body) : ''); }
    function feedback() { mail('eden@edenstardust.com', 'EdenStardust feedback', opt.plan ? 'Plan: ' + opt.plan() + '\n\n' : ''); tell('No email window? Write to eden@edenstardust.com'); }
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
    var invite = copyRow('edenstardust.com', 'https://edenstardust.com', 'Copy link');
    var contact = copyRow('eden@edenstardust.com', 'eden@edenstardust.com', 'Copy email address');
    var MENU = [
      ['My account', '/account.html', null, true],
      ['Plan and billing', '/billing.html'],
      null,
      ['Help', '/help.html'],
      ['What’s new', '/news.html'],
      ['Invite a colleague', null, invite],
      ['Send feedback', null, feedback],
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
    function tell(t) { note.textContent = t; note.hidden = false; open(true); }
    function open(on) {
      note.hidden = note.hidden || !on; shares.forEach(function (x) { x.hidden = true; });
      if (on) { var s = signedIn(); mine.forEach(function (x) { x.hidden = !s; x.style.display = s ? '' : 'none'; }); }
      menu.hidden = !on; btn.setAttribute('aria-expanded', on ? 'true' : 'false');
    }
    var note = document.createElement('p'); note.className = 'eden-note'; note.setAttribute('role', 'status'); note.hidden = true;
    MENU.forEach(function (m, i) {
      if (!m) { var hr = document.createElement('hr'); menu.appendChild(hr); if (MENU[i + 1][3]) mine.push(hr); return; }
      var x = document.createElement(m[1] ? 'a' : 'button');
      x.textContent = m[0];
      if (m[1]) { x.href = m[1]; if (opt.newTab) { x.target = '_blank'; x.rel = 'noopener'; } } else x.type = 'button';
      if (m[3]) mine.push(x);
      x.addEventListener('click', function () { open(false); if (m[2]) m[2](); });
      menu.appendChild(x); if (m[2] && m[2].row) menu.appendChild(m[2].row);
    });
    menu.appendChild(note);
    btn.addEventListener('click', function () { open(menu.hidden); });
    document.addEventListener('pointerdown', function (e) { if (!menu.hidden && !wrap.contains(e.target)) open(false); }, true);
    wrap.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !menu.hidden) { e.stopPropagation(); open(false); btn.focus(); } });
    wrap.appendChild(btn); wrap.appendChild(menu);
    if (logo) logo.parentNode.replaceChild(wrap, logo);
    return wrap;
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
