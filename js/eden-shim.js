// EdenStardust: runs the Seat Plan app (built as a claude.ai artifact) on edenstardust.com.
// It provides the same window.claude.use('db' | 'assets' | 'downloads' | 'sample') the app expects,
// backed by Supabase: plan data in table plan_docs, files in the private bucket plan-files.
(function () {
  if (window.claude && window.claude.use) return;   // inside claude.ai the real runtime is used

  var SUPABASE_URL = 'https://ldvzztgzamahlftnbawr.supabase.co';
  var SUPABASE_KEY = 'sb_publishable_1BiE8kmut-C1AbXFck3QOA_11tONrHl';
  var BUCKET = 'plan-files';
  var planId = new URLSearchParams(location.search).get('id') || '';
  var sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
  window.__edenSb = sb;
  // true only for accounts allowed to see ANALYSIS: the master + rayon (rpc sees_analysis; emails never in the page)
  window.__edenAnalysis = sb.auth.getSession().then(function (r) {
    if (!(r && r.data && r.data.session)) return false;
    return sb.rpc('sees_analysis').then(function (m) { return !m.error && m.data === true; });
  }).catch(function () { return false; });
  window.__edenPlanId = planId;
  window.__edenLS = 'edits:' + planId;

  // Test field (update 61, 22 Dec 2026): new upgrades switch on only for the 3 test accounts. The page holds only
  // salted fingerprints of their emails (never the emails). Everyone else keeps the site as it is.
  var TEST_FIELD = ['b332f33096d76ce8300c1677b55b3c6eaca86eed5cb127c30b7798440f6e82a2', '31d9bc5297dea48ef6d80594839a133e37586f7e45cd14f24757c11e33db3b04', 'ecb2a4de96c568d8e0eb740a5afad6429d675ab351b431d9b71d8cffcd47c22d'];
  window.__edenTester = sb.auth.getSession().then(function (r) {
    var e = r && r.data && r.data.session && r.data.session.user && r.data.session.user.email;
    if (!e || !window.crypto || !crypto.subtle) return false;
    return crypto.subtle.digest('SHA-256', new TextEncoder().encode('eden-test-field:' + String(e).trim().toLowerCase())).then(function (h) {
      var x = Array.prototype.map.call(new Uint8Array(h), function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
      return TEST_FIELD.indexOf(x) >= 0;
    });
  }).catch(function () { return false; });
  var announce = function () {};   // set by the instant refresh below (test field only)

  function home() { location.replace('/'); }
  if (!/^[0-9a-f-]{36}$/i.test(planId)) { home(); return; }

  var cache = {};          // col -> { docId: data }
  var colListeners = {};   // col -> [fn]
  var docListeners = {};   // col/id -> [fn]
  var signed = {};         // '/_blob/<path>' -> signed URL
  var uid = null, planRow = null, ROLE = 'owner';   // the user's rank on this plan: owner | editor | viewer (8 Dec 2026)

  function clone(v) { return v == null ? v : JSON.parse(JSON.stringify(v)); }
  function colOf(c) { return cache[c] || (cache[c] = {}); }
  function docSnap(c, id) {
    var has = Object.prototype.hasOwnProperty.call(colOf(c), id), d = colOf(c)[id];
    return { id: id, exists: has, data: function () { return has ? clone(d) : undefined; } };
  }
  function colSnap(c) {
    var docs = Object.keys(colOf(c)).map(function (id) { return docSnap(c, id); });
    return { docs: docs, empty: !docs.length, size: docs.length, forEach: function (f) { docs.forEach(f); } };
  }
  function notify(c, id) {
    setTimeout(function () {
      (colListeners[c] || []).forEach(function (f) { try { f(colSnap(c)); } catch (e) { console.error(e); } });
      (docListeners[c + '/' + id] || []).forEach(function (f) { try { f(docSnap(c, id)); } catch (e) { console.error(e); } });
    }, 0);
  }
  function fail(error) { return Promise.reject({ code: 'save_failed', message: error && error.message }); }

  // keep the dashboard row (title, picture, seat count, last change) in step with the plan
  var touchTimer = null, pendingRow = {};
  function touchPlan(extra) {
    if (ROLE === 'viewer') return;
    Object.assign(pendingRow, extra || {});
    clearTimeout(touchTimer);
    touchTimer = setTimeout(function () {
      var row = Object.assign({ updated_at: new Date().toISOString() }, pendingRow);
      pendingRow = {};
      sb.from('plans').update(row).eq('id', planId).then(function () {}, function () {});
    }, 600);
  }
  // what the dashboard should show, worked out from the plan's own data
  function rowFromCache() {
    var cur = colOf('plan').current || {}, t = colOf('meta').title;
    var title = (t && t.name) || cur.heading || 'New floor';
    return { title: String(title).replace(/^Layout\s*·\s*/, '').slice(0, 120) || 'New floor', seats: (cur.desks || []).length, thumb: cur.thumbAsset || cur.imgAsset || null };   // the coloured plan picture made by the editor, else the raw drawing
  }
  // layout and title changes update the dashboard row right away (the page may reload next); the rest just mark the time
  function afterWrite(c, id) {
    if (ROLE === 'viewer') return;
    if ((c === 'plan' && id === 'current') || (c === 'meta' && id === 'title')) {
      var row = Object.assign(rowFromCache(), { updated_at: new Date().toISOString() });
      return sb.from('plans').update(row).eq('id', planId).then(function () {}, function () {});
    }
    touchPlan();
  }

  // Writes go through one queue (24 Nov 2026): a sheet with several tabs makes over a thousand writes at once, and
  // sent one request each the browser dropped the last ones (a milestone got 4 of its 6 teams). Writes made in the same
  // moment are merged per document (the last one wins) and sent as a few bulk requests, one batch at a time, retried.
  var pend = new Map(), flushing = null, flushTimer = null;
  function queue(c, id, data) {
    if (ROLE === 'viewer') return Promise.resolve();   // a viewer's changes stay on their screen only
    var k = c + '\u0000' + id, old = pend.get(k), w = { c: c, id: id, data: data, waiters: old ? old.waiters : [] };
    pend.set(k, w);
    var p = new Promise(function (ok, bad) { w.waiters.push([ok, bad]); });
    if (!flushTimer) flushTimer = setTimeout(flush, 30);
    return p;
  }
  function send(fn, tries) {
    return fn().then(function (r) { if (r && r.error) throw r.error; return r; }).catch(function (e) {
      if (tries <= 1) throw e;
      return new Promise(function (ok) { setTimeout(ok, 800 * (5 - tries)); }).then(function () { return send(fn, tries - 1); });
    });
  }
  function flush() {
    flushTimer = null;
    if (flushing) { flushing.then(function () { if (pend.size && !flushTimer) flushTimer = setTimeout(flush, 0); }); return; }
    var batch = Array.from(pend.values()); pend.clear();
    if (!batch.length) return;
    var now = new Date().toISOString(), ups = batch.filter(function (w) { return w.data !== null; }), dels = batch.filter(function (w) { return w.data === null; });
    var jobs = [];
    for (var i = 0; i < ups.length; i += 400) (function (part) {
      jobs.push({ ws: part, fn: function () { return sb.from('plan_docs').upsert(part.map(function (w) { return { plan_id: planId, col: w.c, doc_id: w.id, data: w.data, updated_at: now }; })); } });
    })(ups.slice(i, i + 400));
    var byCol = {}; dels.forEach(function (w) { (byCol[w.c] = byCol[w.c] || []).push(w); });
    Object.keys(byCol).forEach(function (c) {
      for (var i = 0; i < byCol[c].length; i += 200) (function (part) {
        jobs.push({ ws: part, fn: function () { return sb.from('plan_docs').delete().eq('plan_id', planId).eq('col', c).in('doc_id', part.map(function (w) { return w.id; })); } });
      })(byCol[c].slice(i, i + 200));
    });
    flushing = jobs.reduce(function (p, j) {
      return p.then(function () {
        return send(j.fn, 4).then(function () {
          announce(j.ws.map(function (w) { return [w.c, w.id]; }));
          j.ws.forEach(function (w) { w.waiters.forEach(function (f) { f[0](); }); });
        }, function (e) {
          console.error('EdenStardust: save failed', e);
          j.ws.forEach(function (w) { w.waiters.forEach(function (f) { f[1]({ code: 'save_failed', message: e && e.message }); }); });
        });
      });
    }, Promise.resolve()).then(function () { flushing = null; if (pend.size && !flushTimer) flushTimer = setTimeout(flush, 0); });
  }
  // the editor waits for this before saying a long load is done; leaving the page while writes are pending asks first
  window.__edenFlush = function () {
    return new Promise(function (ok) { (function chk() { if (!pend.size && !flushing && !flushTimer) ok(); else setTimeout(chk, 100); })(); });
  };
  addEventListener('beforeunload', function (e) { if (pend.size || flushing) { e.preventDefault(); e.returnValue = ''; } });

  function docRef(c, id) {
    return {
      id: id,
      get: function () { return ready.then(function () { return docSnap(c, id); }); },
      set: function (data) {
        return ready.then(function () {
          colOf(c)[id] = clone(data) || {}; notify(c, id);
          return queue(c, id, clone(colOf(c)[id])).then(function () { return afterWrite(c, id); });
        });
      },
      update: function (part) {
        return ready.then(function () {
          colOf(c)[id] = Object.assign({}, colOf(c)[id] || {}, clone(part)); notify(c, id);
          return queue(c, id, clone(colOf(c)[id])).then(function () { return afterWrite(c, id); });
        });
      },
      delete: function () {
        return ready.then(function () {
          delete colOf(c)[id]; notify(c, id);
          return queue(c, id, null).then(function () { return afterWrite(c, id); });
        });
      },
      onSnapshot: function (fn, err) {
        var k = c + '/' + id;
        (docListeners[k] = docListeners[k] || []).push(fn);
        ready.then(function () { fn(docSnap(c, id)); }, function (e) { if (err) err(e); });
        return function () { docListeners[k] = (docListeners[k] || []).filter(function (f) { return f !== fn; }); };
      }
    };
  }
  function collection(c) {
    return {
      doc: function (id) { return docRef(c, String(id)); },
      get: function () { return ready.then(function () { return colSnap(c); }); },
      onSnapshot: function (fn, err) {
        (colListeners[c] = colListeners[c] || []).push(fn);
        ready.then(function () { fn(colSnap(c)); }, function (e) { if (err) err(e); });
        return function () { colListeners[c] = (colListeners[c] || []).filter(function (f) { return f !== fn; }); };
      }
    };
  }
  var dbApi = {
    collection: collection,
    doc: function (path) { var p = String(path).split('/'); return docRef(p[0], p.slice(1).join('/')); }
  };

  var assetsApi = {
    upload: function (blob, opts) {
      if (ROLE === 'viewer') return Promise.reject({ code: 'not_granted' });
      if (blob.size > 20 * 1024 * 1024) return Promise.reject({ code: 'too_large' });
      var ext = ((opts && opts.type) || blob.type || '').split('/')[1] || 'bin';
      var path = uid + '/' + planId + '/' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8) + '.' + ext.replace('jpeg', 'jpg');
      return sb.storage.from(BUCKET).upload(path, blob, { contentType: (opts && opts.type) || blob.type, upsert: false }).then(function (r) {
        if (r.error) return Promise.reject({ code: 'upload_failed', message: r.error.message });
        return { id: path, sizeBytes: blob.size };
      });
    }
  };

  var downloadsApi = {
    save: function (o) {
      try {
        var url = URL.createObjectURL(o.data), a = document.createElement('a');
        a.href = url; a.download = o.filename || 'download'; document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(url); }, 10000);
        return Promise.resolve();
      } catch (e) { return Promise.reject({ code: 'failed' }); }
    }
  };

  // the app shows uploaded pictures through '/_blob/<id>': map them to short-lived signed links
  window.__blobUrl = function (u) { return signed[u] || u; };

  var ready = sb.auth.getSession().then(function (r) {
    var s = r && r.data && r.data.session;
    if (!s) { home(); throw { code: 'signed_out' }; }
    uid = s.user.id;
    return sb.from('plans').select('id, title, seats, thumb').eq('id', planId).maybeSingle();
  }).then(function (r) {
    if (r.error || !r.data) { home(); throw { code: 'not_found' }; }
    planRow = r.data;
    return sb.rpc('plan_role', { p: planId }).then(function (x) {
      ROLE = (x && !x.error && x.data) || 'owner';
      window.__edenRole = ROLE;
      if (ROLE === 'viewer') document.documentElement.classList.add('eden-viewer');
    }, function () {});
  }).then(function () {
    // every document of the plan, 1000 at a time (the server returns at most 1000 rows per request; plans with
    // several milestones have more)
    var all = [];
    function page(from) {
      return sb.from('plan_docs').select('col, doc_id, data').eq('plan_id', planId).order('col').order('doc_id').range(from, from + 999).then(function (r) {
        if (r.error) throw { code: 'load_failed', message: r.error.message };
        all = all.concat(r.data || []);
        return (r.data || []).length === 1000 ? page(from + 1000) : { data: all };
      });
    }
    return page(0);
  }).then(function (r) {
    (r.data || []).forEach(function (row) { colOf(row.col)[row.doc_id] = row.data; });
    // repair the dashboard row if an earlier save was cut short
    var want = rowFromCache();
    if (ROLE !== 'viewer' && (want.title !== planRow.title || want.seats !== planRow.seats || want.thumb !== planRow.thumb)) {
      sb.from('plans').update(want).eq('id', planId).then(function () {}, function () {});
    }
    var cur = colOf('plan').current, paths = [];
    if (cur && typeof cur.img === 'string' && cur.img.indexOf('/_blob/') === 0) paths.push(cur.img.slice(7));
    // the newest uploaded PDF too (the editor may need to read it again)
    var recs = Object.keys(colOf('layouts')).map(function (k) { return colOf('layouts')[k]; })
      .filter(function (r) { return r && r.asset && /[.]pdf$/i.test(r.name || ''); })
      .sort(function (a, b) { return String(b.at || '').localeCompare(String(a.at || '')); });
    if (recs.length) paths.push(recs[0].asset);
    if (!paths.length) return;
    return sb.storage.from(BUCKET).createSignedUrls(paths, 60 * 60 * 12).then(function (sr) {
      (sr.data || []).forEach(function (x) { if (x.signedUrl) signed['/_blob/' + x.path] = x.signedUrl; });
    });
  });
  ready.catch(function (e) { console.error('EdenStardust: could not load the plan', e); });
  // The brain: the server works out what a drawing means (desks, seat types, elements), seats teams and reads program
  // tables. The page sends what it read and gets the answer; the rules never reach the browser. Signed-in users only.
  // The master can try the next rules first: localStorage 'eden:brain' = 'dev' asks the brain-dev copy.
  var CLOUD_RUN = { 'brain': 'https://brain-151556140307.europe-west3.run.app', 'brain-dev': 'https://brain-dev-151556140307.europe-west3.run.app' };
  var PLAN_OPS = { layout: 1, desks: 1, osh: 1, elements: 1, pairs: 1 };   // pairs: people links (light, but deployed with these)
  window.__edenBrain = function (op, body) {
    var slug = 'brain';
    try { if (localStorage.getItem('eden:brain') === 'dev') slug = 'brain-dev'; } catch (e) {}
    return sb.auth.getSession().then(function (r) {
      var tok = r && r.data && r.data.session && r.data.session.access_token;
      if (!tok) throw { code: 'brain', status: 401 };
      var head = { Authorization: 'Bearer ' + tok, apikey: SUPABASE_KEY, 'x-op': op, 'Content-Type': 'application/octet-stream' };
      var zip = typeof CompressionStream === 'function' && body.length > 20000
        ? new Response(new Blob([body]).stream().pipeThrough(new CompressionStream('gzip'))).blob().then(function (b) { head['x-enc'] = 'gzip'; return b; })
        : Promise.resolve(body);
      // Reading a plan (layout, desks, osh, elements) is heavy: it runs on Google Cloud Run (no 2-second limit).
      var url = PLAN_OPS[op] ? CLOUD_RUN[slug] : SUPABASE_URL + '/functions/v1/' + slug;
      return zip.then(function (data) { return fetch(url, { method: 'POST', headers: head, body: data }); });
    }).then(function (res) {
      if (!res.ok) throw { code: 'brain', status: res.status };
      return res.json();
    }, function (e) { throw (e && e.code) ? e : { code: 'brain', status: 0 }; });
  };

  // The seating program sheet (the user 2 Dec 2026): the "sheets" function makes, reads and fills the layout's own Google
  // Sheet (a copy of the template in the site's Drive folder). op = 'status' | 'make' | 'read' | 'fill'.
  window.__edenSheets = function (op, q) {
    return sb.auth.getSession().then(function (r) {
      var tok = r && r.data && r.data.session && r.data.session.access_token;
      if (!tok) throw { code: 'signin' };
      return fetch(SUPABASE_URL + '/functions/v1/sheets', { method: 'POST', headers: { Authorization: 'Bearer ' + tok, apikey: SUPABASE_KEY, 'x-op': op, 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ plan: planId }, q || {})) });
    }).then(function (res) { return res.json().then(function (j) { if (!res.ok) throw j || { error: 'failed' }; return j; }); });
  };

  window.claude = {
    use: function (name) {
      if (name === 'db') return ready.then(function () { return dbApi; });
      if (name === 'assets') return ready.then(function () { return assetsApi; });
      if (name === 'downloads') return Promise.resolve(downloadsApi);
      return Promise.resolve(null);   // 'sample' (Claude reading files) is not offered on the website yet
    }
  };

  // The top bar (update 70, the user 23 Dec 2026). Left: the logo (press = menu, mouse on it = its wings beat as while
  // Generate runs), the signed-in person's name, the plan's title. Right: AI (white, thin border), then My layouts.
  // A new line in the menu = one more entry in MENU: [text, address] or [text, null, what to do]; null = a dividing line.
  document.addEventListener('DOMContentLoaded', function () {
    var bar = document.querySelector('.bar.brand');
    if (!bar) return;
    var MENU = [
      ['My account', '/account.html'],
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
      ['Sign out', null, signOut]
    ];
    // these open a new email; on a computer with no mail program nothing opens, so the menu also says what to do instead
    function mail(to, subject, body) { location.href = 'mailto:' + to + '?subject=' + encodeURIComponent(subject) + (body ? '&body=' + encodeURIComponent(body) : ''); }
    function plan() { var t = document.getElementById('ltitle'); return t ? t.textContent.trim() : ''; }
    function contact() { mail('eden@edenstardust.com', 'EdenStardust'); tell('No email window? Write to eden@edenstardust.com'); }
    function feedback() { mail('eden@edenstardust.com', 'EdenStardust feedback', 'Plan: ' + plan() + '\n\n'); tell('No email window? Write to eden@edenstardust.com'); }
    function invite() {
      mail('', 'EdenStardust', 'I use EdenStardust for our seat plans. Take a look: https://edenstardust.com');
      tell('No email window? Send this link: https://edenstardust.com');
    }
    function signOut() {
      // what was just changed is saved first
      Promise.resolve(window.__edenFlush ? window.__edenFlush() : null).catch(function () {})
        .then(function () { return sb.auth.signOut(); }).catch(function () {}).then(function () { location.href = '/'; });
    }
    var wrap = document.createElement('div'), btn = document.createElement('button'), menu = document.createElement('div');
    wrap.className = 'eden-home'; menu.className = 'eden-menu'; menu.id = 'eden-menu'; menu.hidden = true;
    btn.type = 'button'; btn.className = 'eden-logo'; btn.setAttribute('aria-label', 'EdenStardust menu');
    btn.setAttribute('aria-expanded', 'false'); btn.setAttribute('aria-controls', 'eden-menu');
    btn.innerHTML = ['still', 'wing-l', 'wing-r'].map(function (k) { return '<img class="' + k + '" src="loader/logo-' + k + '.png" alt="">'; }).join('');
    function tell(t) { note.textContent = t; note.hidden = false; open(true); }
    function open(on) { if (!on) note.hidden = true; menu.hidden = !on; btn.setAttribute('aria-expanded', on ? 'true' : 'false'); }
    var note = document.createElement('p'); note.className = 'eden-note'; note.setAttribute('role', 'status'); note.hidden = true;
    MENU.forEach(function (m) {
      if (!m) { menu.appendChild(document.createElement('hr')); return; }
      var x = document.createElement(m[1] ? 'a' : 'button');
      x.textContent = m[0];
      if (m[1]) { x.href = m[1]; x.target = '_blank'; x.rel = 'noopener'; } else x.type = 'button';
      x.addEventListener('click', function () { open(false); if (m[2]) m[2](); });
      menu.appendChild(x);
    });
    menu.appendChild(note);
    btn.addEventListener('click', function () { open(menu.hidden); });
    document.addEventListener('pointerdown', function (e) { if (!menu.hidden && !wrap.contains(e.target)) open(false); }, true);
    wrap.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !menu.hidden) { e.stopPropagation(); open(false); btn.focus(); } });
    wrap.appendChild(btn); wrap.appendChild(menu);
    var logo = bar.querySelector('.logo');
    if (logo) bar.replaceChild(wrap, logo); else bar.insertBefore(wrap, bar.firstChild);
    // the name of the Google account; an account made with an email has none: the part before the @
    sb.auth.getSession().then(function (r) {
      var u = r && r.data && r.data.session && r.data.session.user, m = (u && u.user_metadata) || {};
      var nm = String(m.full_name || m.name || (u && u.email ? u.email.split('@')[0] : '')).trim();
      if (!nm) return;
      var n = document.createElement('span'); n.className = 'eden-user'; n.textContent = nm; n.title = nm;
      wrap.insertAdjacentElement('afterend', n);
    }).catch(function () {});
    var ai = document.createElement('a');
    ai.href = '/ai'; ai.target = '_blank'; ai.rel = 'noopener'; ai.className = 'eden-back eden-ai'; ai.textContent = 'AI';
    ai.setAttribute('aria-label', 'AI: for AI assistants'); ai.title = 'For AI assistants';
    bar.appendChild(ai);
    var a = document.createElement('a');
    a.href = '/'; a.className = 'eden-back eden-mine'; a.textContent = 'My layouts';
    a.setAttribute('aria-label', 'Back to my layouts');
    bar.appendChild(a);
    var st = document.createElement('style');
    st.textContent = '.eden-back{display:inline-flex;align-items:center;flex:none;box-sizing:border-box;height:44px;font:600 15px "IBM Plex Mono",ui-monospace,monospace;color:#ffffff;background:#000000;border-radius:8px;padding:0 16px;text-decoration:none;white-space:nowrap}.eden-back:hover{background:#333333}.eden-back:focus-visible,.eden-logo:focus-visible,.eden-menu>*:focus-visible{outline:2px solid #E6C489;outline-offset:2px}'
      + '.eden-ai{margin-left:auto;order:8;color:#000000;background:#ffffff;border:1px solid #E6C489}.eden-ai:hover{background:#FBF5EA}.eden-mine{order:9}'
      + '.eden-home{position:relative;flex:none;height:44px}'
      + '.eden-logo{position:relative;display:block;width:44px;height:44px;padding:0;border:0;background:#fff;border-radius:12px;cursor:pointer}'
      + '.eden-logo img{position:absolute;left:3px;top:3px;width:38px;height:38px}'
      + '.eden-logo .wing-l{transform-origin:31% 31%}.eden-logo .wing-r{transform-origin:69% 31%}'
      + '.eden-logo:hover .wing-l{animation:busy-wl .7s ease-in-out infinite}.eden-logo:hover .wing-r{animation:busy-wr .7s ease-in-out infinite}'
      + '@media (prefers-reduced-motion: reduce){.eden-logo:hover img{animation:none!important}}'
      + '.eden-user{font-weight:600;font-size:16px;line-height:1.2;max-width:180px;flex:0 1 auto;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'
      + '@media (max-width:560px){.eden-user{max-width:90px}}'
      + '.eden-menu{position:absolute;left:0;top:52px;z-index:70;min-width:200px;max-height:calc(100vh - 96px);overflow-y:auto;padding:6px;background:#ffffff;border:1px solid #E6C489;border-radius:12px;box-shadow:0 10px 34px rgba(0,0,0,.16)}.eden-menu[hidden]{display:none}'
      + '.eden-menu>a,.eden-menu>button{display:block;box-sizing:border-box;width:100%;padding:8px 12px;border:0;border-radius:8px;background:none;color:#000000;font:600 15px "IBM Plex Mono",ui-monospace,monospace;text-align:left;text-decoration:none;white-space:nowrap;cursor:pointer}.eden-menu>a:hover,.eden-menu>button:hover{background:#F6EAD3}'
      + '.eden-menu hr{height:0;margin:4px 6px;border:0;border-top:1px solid #E6C489}.eden-note{margin:6px;padding:8px;max-width:215px;background:#F6EAD3;border-radius:8px;font-size:14px;line-height:1.35;overflow-wrap:anywhere}';
    document.head.appendChild(st);
  });

  // ---- View only (the user 8 Dec 2026): a viewer sees the owner's live plan; editing controls are hidden and nothing
  // they do is saved.
  document.addEventListener('DOMContentLoaded', function () {
    var st = document.createElement('style');
    st.textContent = '.eden-viewer #topbar,.eden-viewer #suggest,.eden-viewer #undo,.eden-viewer #addteam,.eden-viewer #delprog,.eden-viewer #pushsheet,.eden-viewer .delbtn,.eden-viewer .addbtn,.eden-viewer .tl-add,.eden-viewer .eden-share{display:none!important}'
      + '.eden-viewer .ed,.eden-viewer #ltitle,.eden-viewer #teams,.eden-viewer #desks{pointer-events:none}'
      + '.eden-viewonly{display:inline-flex;align-items:center;height:44px;box-sizing:border-box;padding:0 14px;border:1px solid #E6C489;border-radius:8px;font:600 14px "IBM Plex Mono",ui-monospace,monospace;color:#000;background:#FFF;white-space:nowrap}';
    document.head.appendChild(st);
    ready.then(function () {
      if (ROLE !== 'viewer') return;
      var bar = document.querySelector('.bar.brand'), b = document.createElement('span');
      b.className = 'eden-viewonly'; b.textContent = 'View only';
      if (bar) bar.appendChild(b);
    }, function () {});
  });

  // ---- Share this plan (the user 8 Dec 2026): the person gets the same live plan in My layouts, as an editor (can
  // change it) or a viewer (can only look). Owner and editors can share. Database side: rpc share_add, share_list.
  function sharePlan(email, role) {
    return ready.then(function () { return sb.rpc('share_add', { p: planId, p_email: email, p_role: role }); })
      .then(function (r) { if (r.error) throw r.error; return r.data; })
      // email them a link from eden@edenstardust.com (function share-mail); the share is done even if the email fails
      .then(function (e) { return sb.auth.getSession().then(function (r) {
        var tok = r && r.data && r.data.session && r.data.session.access_token;
        return fetch(SUPABASE_URL + '/functions/v1/share-mail', { method: 'POST', headers: { Authorization: 'Bearer ' + tok, apikey: SUPABASE_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ plan: planId, email: e }) })
          .then(function (x) { return { mailed: x.ok }; }, function () { return { mailed: false }; });
      }); });
  }
  function sharePeople() {
    return ready.then(function () { return sb.rpc('share_list', { p: planId }); }).then(function (r) { if (r.error) throw r.error; return r.data || []; });
  }
  document.addEventListener('DOMContentLoaded', function () {
    var wrap = document.getElementById('wrap'), sec = wrap && wrap.parentNode;
    if (!sec) return;
    var st = document.createElement('style');
    st.textContent = '.eden-share{position:absolute;z-index:8;width:44px;height:44px;display:grid;place-items:center;background:#FFFFFF;color:#000000;border:1px solid #E6C489;border-radius:8px;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,.08)}'
      + '.eden-share:hover,.eden-share[aria-expanded="true"]{background:#F7F7F7}.eden-share:focus-visible{outline:2px solid #E6C489;outline-offset:2px}.eden-share svg{width:22px;height:22px}'
      + '.eden-sharebox{position:absolute;z-index:9;width:min(340px,calc(100% - 24px));box-sizing:border-box;display:grid;gap:10px;padding:16px;background:#FFFFFF;border:1px solid #E5E5E5;border-radius:10px;box-shadow:0 10px 30px rgba(0,0,0,.18);font:400 15px "IBM Plex Sans Condensed","Arial Narrow",system-ui,sans-serif;color:#000000}'
      + '.eden-sharebox h3{margin:0;font-weight:600;font-size:18px}.eden-sharebox p{margin:0;color:#6E6E6E;font-size:14px;line-height:1.35}'
      + '.eden-sharebox input{font:inherit;font-size:16px;padding:9px 11px;border:1px solid #E5E5E5;border-radius:8px;background:#FFFFFF;color:#000000}.eden-sharebox input:focus{outline:2px solid #E6C489;outline-offset:1px}'
      + '.eden-sharebox .row{display:flex;gap:8px;justify-content:flex-end}.eden-sharebox button{font:600 15px "IBM Plex Sans Condensed","Arial Narrow",system-ui,sans-serif;border-radius:8px;padding:8px 16px;cursor:pointer}'
      + '.eden-sharebox .go{background:#000000;color:#FFFFFF;border:0}.eden-sharebox .go:hover{background:#333333}.eden-sharebox .go:disabled{opacity:.6;cursor:wait}'
      + '.eden-sharebox .ranks{display:flex;gap:18px}.eden-sharebox .ranks label{display:inline-flex;gap:6px;align-items:center;cursor:pointer}.eden-sharebox .ranks input{accent-color:#000}'
      + '.eden-sharebox .people{list-style:none;margin:0;padding:0;display:grid;gap:4px;max-height:180px;overflow:auto;font-size:14px}.eden-sharebox .people li{display:flex;justify-content:space-between;gap:8px;border-top:1px solid #E5E5E5;padding-top:4px}.eden-sharebox .people li span:last-child{color:#6E6E6E;text-transform:capitalize}'
      + '.eden-sharebox .no{background:#FFFFFF;color:#000000;border:1px solid #E6C489}.eden-sharebox .msg{min-height:1.2em;color:#000000}.eden-sharebox .msg.err{color:#d92d20}';
    document.head.appendChild(st);
    var btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'eden-share'; btn.title = 'Share this plan'; btn.setAttribute('aria-label', 'Share this plan with another user');
    btn.setAttribute('aria-expanded', 'false');
    btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/></svg>';
    var box = document.createElement('form');
    box.className = 'eden-sharebox'; box.hidden = true; box.noValidate = true;
    box.innerHTML = '<h3>Share this plan</h3><p>They see this same plan in My layouts. Editor: can change it. Viewer: can only look.</p>'
      + '<input type="email" autocomplete="off" list="eden-sharelist" placeholder="Their email" aria-label="Email of the person to share with" required><datalist id="eden-sharelist"></datalist>'
      + '<div class="ranks" role="radiogroup" aria-label="Rank"><label><input type="radio" name="eden-rank" value="editor" checked> Editor</label><label><input type="radio" name="eden-rank" value="viewer"> Viewer</label></div>'
      + '<ul class="people" aria-label="People on this plan"></ul>'
      + '<p class="msg" role="status"></p><div class="row"><button type="button" class="no">Cancel</button><button type="submit" class="go">Share</button></div>';
    var slot = document.getElementById('sharehere');   // the Resend row of the right panel (29 Nov 2026); else the plan's corner
    if (slot) {
      btn.classList.add('inrow'); slot.appendChild(btn); document.body.appendChild(box); box.style.position = 'fixed';
      st.textContent += '.eden-share.inrow{position:static;width:54px;height:54px;background:#000000;color:#FFFFFF;border:0;box-shadow:none}.eden-share.inrow:hover,.eden-share.inrow[aria-expanded="true"]{background:#333333}.eden-share.inrow svg{width:24px;height:24px}';
    } else { sec.appendChild(btn); sec.appendChild(box); }
    var input = box.querySelector('input[type=email]'), msg = box.querySelector('.msg'), go = box.querySelector('.go'), no = box.querySelector('.no');
    // top-right corner of the plan frame
    function place() {
      if (slot) {   // under the button, right edges lined up, kept on screen
        var r = btn.getBoundingClientRect(), bh = box.offsetHeight || 220;
        var t = r.bottom + 8; if (t + bh > innerHeight - 8) t = Math.max(8, r.top - 8 - bh);
        box.style.top = t + 'px'; box.style.right = Math.max(8, innerWidth - r.right) + 'px'; box.style.left = 'auto';
        return;
      }
      var top = wrap.offsetTop + 12, right = sec.clientWidth - (wrap.offsetLeft + wrap.offsetWidth) + 12;
      btn.style.top = top + 'px'; btn.style.right = right + 'px';
      box.style.top = (top + 52) + 'px'; box.style.right = right + 'px';
    }
    place(); addEventListener('resize', place);
    if (window.ResizeObserver) new ResizeObserver(place).observe(wrap);
    function say(t, err) { msg.textContent = t || ''; msg.classList.toggle('err', !!err); }
    function open(on) {
      box.hidden = !on; btn.setAttribute('aria-expanded', on ? 'true' : 'false');
      if (on) { say(''); go.disabled = false; input.value = ''; no.textContent = 'Cancel'; place(); input.focus(); fillPeople(); listPeople(); }
    }
    // everyone on this plan with their rank, owner first
    function listPeople() {
      var ul = box.querySelector('.people');
      sharePeople().then(function (rows) {
        ul.innerHTML = rows.map(function (x) { return '<li><span>' + String(x.email).replace(/[&<>"]/g, '') + (x.me ? ' (you)' : '') + '</span><span>' + x.role + '</span></li>'; }).join('');
      }, function () { ul.innerHTML = ''; });
    }
    // typing shows the people this user shared with before, newest first (the user 6 Dec 2026)
    function fillPeople() {
      ready.then(function () { return sb.from('plan_members').select('email, created_at').eq('added_by', uid).order('created_at', { ascending: false }).limit(200); })
        .then(function (r) {
          var dl = box.querySelector('#eden-sharelist'), seen = {}, h = '';
          ((r && r.data) || []).forEach(function (x) { var e = String(x.email || '').toLowerCase(); if (e && !seen[e]) { seen[e] = 1; h += '<option value="' + e.replace(/[&<>"]/g, '') + '">'; } });
          if (dl) dl.innerHTML = h;
        }, function () {});
    }
    btn.addEventListener('click', function () { open(box.hidden); });
    box.querySelector('.no').addEventListener('click', function () { open(false); });
    box.addEventListener('keydown', function (e) { if (e.key === 'Escape') { open(false); btn.focus(); } });
    document.addEventListener('click', function (e) { if (!box.hidden && !box.contains(e.target) && !btn.contains(e.target)) open(false); });
    box.addEventListener('submit', function (e) {
      e.preventDefault();
      var email = input.value.trim();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { say('Enter a valid email address.', true); return; }
      var role = (box.querySelector('input[name=eden-rank]:checked') || {}).value || 'editor';
      go.disabled = true; say('Sharing…');
      sharePlan(email, role).then(function (res) {
        go.disabled = false; input.value = ''; no.textContent = 'Done';   // after a share the box closes with Done
        say('Shared with ' + email + ' as ' + role + '. ' + (res && res.mailed ? 'We emailed them a link to My layouts.' : 'It appears in their My layouts (the email could not be sent).'));
        listPeople();
      }, function (err) {
        go.disabled = false;
        var m = String(err && err.message || '');
        say(/owner/.test(m) ? 'That is the owner of this plan.' : /bad email/.test(m) ? 'Enter a valid email address.' : /not allowed/.test(m) ? 'Only the owner and editors can share.' : 'Could not share: ' + (m || 'unknown error') + '. Try again.', true);
      });
    });
  });

  // Instant refresh (update 59, 22 Dec 2026; test field only): a trigger, not a timer. Each action, once saved, tells
  // the EdenStardust pages showing this same plan which documents changed (a Supabase Realtime broadcast on channel
  // "plan:<plan id>", names only, never the data). Each such page reads those documents again from the database (its
  // own access rules apply) and the plan redraws in place: no page reload. Nothing else is refreshed.
  Promise.all([ready, window.__edenTester]).then(function (v) {
    if (!v[1] || !planId || !sb.channel) return;
    var me = Math.random().toString(36).slice(2), ch = sb.channel('plan:' + planId, { config: { broadcast: { self: false } } });
    announce = function (keys) { if (keys.length) ch.send({ type: 'broadcast', event: 'changed', payload: { from: me, keys: keys } }); };
    ch.on('broadcast', { event: 'changed' }, function (msg) {
      var p = msg && msg.payload; if (!p || p.from === me || !Array.isArray(p.keys)) return;
      var byCol = {};
      p.keys.forEach(function (k) {
        if (!Array.isArray(k) || pend.has(k[0] + '\u0000' + k[1])) return;   // our own newer change of it is on its way
        (byCol[k[0]] = byCol[k[0]] || []).push(String(k[1]));
      });
      Object.keys(byCol).forEach(function (c) {
        var ids = byCol[c];
        sb.from('plan_docs').select('doc_id, data').eq('plan_id', planId).eq('col', c).in('doc_id', ids).then(function (r) {
          if (r.error) return;
          var got = {}; (r.data || []).forEach(function (row) { got[row.doc_id] = row.data; });
          ids.forEach(function (id) {
            if (pend.has(c + '\u0000' + id)) return;
            var col = colOf(c), was = JSON.stringify(col[id]);
            if (id in got) col[id] = got[id]; else delete col[id];
            if (JSON.stringify(col[id]) !== was) notify(c, id);
          });
        });
      });
    }).subscribe();
  }, function () {});
})();
