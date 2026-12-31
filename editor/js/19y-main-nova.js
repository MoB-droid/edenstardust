
  // ---- Nova: Eden's offer (update 84, 27 Dec 2026; only for an account with the Nova subscription: window.__edenNova,
  // answered by the server). The linked program is looked at when the plan opens, when the user comes back to the page
  // and every 15 minutes. When it changed, the server (brain op "offer") says what changed and makes an arrangement in which
  // as few people as possible change desk. The user's own arrangement changes only on Accept.
  //   Look first = the offer as a gold scenario next to the user's; Accept = it goes into the user's scenario (one Undo);
  //   Decline = the same change is not offered again (Refresh still brings the sheet in).
  // Kept in meta/nova: { base: { tab: rows as last read or written }, no: { tab: mark of the declined rows }, noHash }.
  (function () {
    var EVERY = 15 * 60000, on = false, doc = null, offer = null, looking = false, last = 0, working = false, box = null, later = 0;
    function mark(rows) { var s = JSON.stringify(rows || []), h = 5381; for (var i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return h.toString(36) + s.length; }
    function ref() { return db.collection('meta').doc('nova'); }
    function keep() { return ref().set(doc).catch(function () {}); }
    function scenario(id) { return MS.list.filter(function (m) { return m.id === id; })[0]; }
    function gold() { return MS.list.filter(function (m) { return m.offer; })[0]; }
    function show(id) { return new Promise(function (ok) { if (MS.active === id) return ok(); msShow(id, ok); msSave().catch(function () {}); }); }
    // the tab of the scenario shown: by its name, as Eden's table names it; a sheet with one tab and one scenario need no name
    function tabOf(sheets, id) {
      var m = scenario(id) || {}, n = String(m.label || '').trim() || (id === 'm0' ? 'Start' : ''), clean = function (v) { return String(v || '').replace(/[\[\]*?:\/\\]/g, ' ').trim().toLowerCase(); };
      return sheets.filter(function (s) { return clean(s.name) === clean(n); })[0] || (sheets.length === 1 && MS.list.filter(function (x) { return !x.offer; }).length <= 1 ? sheets[0] : null);
    }
    function teamsNow() {
      return addedIds().filter(function (t) { return !store.deleted[t]; }).map(function (t) {
        var rows = [].slice.call(document.querySelectorAll('#srows tbody.grp[data-t="' + t + '"] tr.m')).filter(function (r) { return !r.classList.contains('unused') && !r.classList.contains('pgone'); });
        return { name: store.teams[t] || '', link: (store.added[t] || {}).link || '', flag: store.flags[t] || '', people: rows.map(function (r) { var id = r.dataset.s; return { name: store.names[id] || '', seat: deskOfRow(r), ty: store.ptype[id] || '', info: store.pinfo[id] || null }; }) };
      });
    }
    function ask(base, rows) {
      return window.__edenBrain('offer', JSON.stringify({ raw: {}, more: { base: base || null, sheet: rows, cols: store.pcols || [], plan: teamsNow(),
        desks: allDesks.filter(function (d) { return !store.gone[d.dataset.s]; }).map(function (d) { var c = ctr(d); return { s: d.dataset.s, x: Math.round(c.x), y: Math.round(c.y), ty: isSingleDesk(d) ? 'S' : autoType(d), b: d.dataset.bench }; }) } }));
    }
    function clear() { offer = null; paint(); var g = gold(); if (g && MS.active !== g.id) return msDrop(g.id); return Promise.resolve(); }
    function ready() {
      return on && doc && db && !working && !tabsBusy && !edenWriting && !suggesting && window.__edenRole === 'owner' && progSheet && progSheet.id && progSheet.hash && progSheet.plan === (window.__edenPlanId || '')
        && LAYOUT && LAYOUT.desks && LAYOUT.desks.length && addedIds().some(function (t) { return !store.deleted[t]; });
    }
    function look(force) {
      if (looking || !ready() || (!force && Date.now() - last < 60000)) return Promise.resolve();
      var g = gold(); if (g && MS.active === g.id) return Promise.resolve();   // the user is looking at the offer
      looking = true; last = Date.now(); var at = MS.active;
      return sheetsCall('readtabs', { id: progSheet.id }).then(function (r) {
        if (!ready() || MS.active !== at) return;
        var sheets = r.sheets || [];
        if (r.hash === progSheet.hash) {   // the sheet is as Eden left it
          var b = {}; sheets.forEach(function (s) { b[s.name] = s.rows; });
          if (mark([doc.base]) !== mark([b])) { doc = { base: b, no: {}, noHash: '' }; keep(); }
          return clear();
        }
        var tab = tabOf(sheets, at); if (!tab) return clear();
        var sig = mark(tab.rows), base = (doc.base || {})[tab.name];
        if ((base && mark(base) === sig) || (doc.no || {})[tab.name] === sig) return clear();
        if (offer && offer.sig === sig && offer.of === at) return;
        return ask(base, tab.rows).then(function (o) {
          if (!ready() || MS.active !== at) return;
          if (!o || o.error || !o.changes.length) return clear();
          var old = gold(), same = old && old.sig === sig && old.of === at;
          return (old && !same ? msDrop(old.id) : Promise.resolve()).then(function () { offer = { of: at, tab: tab.name, rows: tab.rows, sig: sig, hash: r.hash, sheets: sheets, o: o }; paint(); });
        });
      }).catch(function () {}).then(function () { looking = false; });
    }
    function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
    function paint() {
      if (box) { box.remove(); box = null; } if (!offer) return;
      var o = offer.o, g = gold(), seen = g && MS.active === g.id, free = allDesks.length;
      box = el('section', 'offer'); box.setAttribute('aria-label', 'Eden has an offer');
      var top = el('div', 'offer-top'), im = el('img'); im.src = 'logo-nova.png'; im.alt = ''; top.appendChild(im);
      var h = el('div'); h.appendChild(el('h2', '', 'Eden has an offer')); h.appendChild(el('p', '', seen ? 'This is the offer. Your arrangement stays as it is until you accept.' : 'Your linked program changed.')); top.appendChild(h); box.appendChild(top);
      var ol = el('ol'); o.changes.slice(0, 8).forEach(function (c) { ol.appendChild(el('li', '', c.say)); }); box.appendChild(ol);
      if (o.changes.length > 8) box.appendChild(el('p', 'offer-more', 'and ' + (o.changes.length - 8) + ' more'));
      box.appendChild(el('p', 'offer-sum', 'Used ' + o.used[0] + ' → ' + o.used[1] + ' · Available ' + (free - o.used[0]) + ' → ' + (free - o.used[1]) + ' · ' + (o.moved === 1 ? '1 person changes desk' : (o.moved || 'Nobody') + (o.moved ? ' people change desk' : ' changes desk')) + (o.short ? ' · ' + o.short + ' without a desk' : '')));
      var bs = el('div', 'offer-acts');
      [['Accept', 'go', accept], seen ? ['Back to mine', '', back] : ['Look first', '', lookFirst], ['Decline', '', decline]].forEach(function (b) {
        var x = el('button', b[1], b[0]); x.type = 'button'; x.disabled = working; x.addEventListener('click', b[2]); bs.appendChild(x);
      });
      box.appendChild(bs);
      var sit = document.getElementById('sitbox'); sit.parentNode.insertBefore(box, sit);
    }
    function run(fn) {
      if (working || !offer) return; working = true; paint();
      Promise.resolve().then(fn).catch(function () { showErr('The offer could not be used. Try again.'); }).then(function () { working = false; paint(); });
    }
    function apply(teams, cols) {
      batch(function () { teams.forEach(function (t) { if (!t.from || t.from === t.name) return; addedIds().forEach(function (id) { if (!store.deleted[id] && store.teams[id] === t.from) save('teams', id, t.name); }); });
        syncProgram({ cols: cols, teams: teams.map(function (t) { return Object.assign({ seats: t.people.length }, t); }) }, 'Linked program', '', { prev: addedIds(), seats: true, keep: true }); });
    }
    function back() { run(function () { return show(offer.of); }); }
    function lookFirst() {
      run(function () {
        var g = gold(); if (g) return show(g.id);
        var id = 'm' + Date.now().toString(36), q = offer;
        return (window.__edenFlush ? window.__edenFlush() : Promise.resolve()).then(function () { return msCopy(q.of, id); }).then(function () {
          MS.list.push({ id: id, label: 'Eden’s offer', offer: 1, of: q.of, sig: q.sig });
          return show(id);
        }).then(function () { apply(q.o.teams, q.o.cols); });
      });
    }
    function accept() {
      run(function () {
        var q = offer, g = gold(), seen = g && MS.active === g.id, take;
        // accepted while looking at it: as it is shown now, with what the user changed in it; else made again on the plan as it is now
        if (seen) { var T = teamsNow(), was = {}; q.o.teams.forEach(function (t) { was[t.name] = t.from; });
          take = T.map(function (t) { var k = function (f) { return t.people.map(function (p) { return p[f]; }); }; return { name: t.name, from: was[t.name] || '', link: t.link, flag: t.flag, people: k('name'), seatNo: k('seat'), types: k('ty'), info: k('info') }; }); }
        return show(q.of).then(function () { return take || ask((doc.base || {})[q.tab], q.rows).then(function (o) { if (!o || o.error) throw o; return o.teams; }); }).then(function (teams) {
          apply(teams, q.o.cols);
          doc.base = doc.base || {}; doc.base[q.tab] = q.rows; if (doc.no) delete doc.no[q.tab]; keep();
          offer = null; paint();
          var all = q.sheets.every(function (s) { return doc.base[s.name] && mark(doc.base[s.name]) === mark(s.rows); }), n = gold();
          progNote('Eden’s offer accepted: ' + q.o.changes.length + (q.o.changes.length === 1 ? ' change' : ' changes') + ' in your arrangement.');
          // the new seats go back into the sheet; not while another tab still holds changes of the user (they are offered in their scenario)
          if (all) { progSheet.hash = q.hash; saveProg(); pushToProg(); }
          return n ? msDrop(n.id) : null;
        });
      });
    }
    function decline() {
      run(function () {
        var q = offer; doc.no = doc.no || {}; doc.no[q.tab] = q.sig; doc.noHash = q.hash; keep();
        return show(q.of).then(function () { progNote('Offer declined. Your arrangement did not change; Refresh still brings the sheet in.'); return clear(); });
      });
    }
    // The chat bar and the connector (update 95): the linked program read as it is now, and brought into the scenario shown
    // the way an offer is (as few people as possible change desk). The tab: named, else the one of the scenario this one was
    // copied from. The sheet itself is never written here.
    window.__novaSheet = {
      read: function (name) {
        if (!progSheet || !progSheet.id || (progSheet.plan && progSheet.plan !== (window.__edenPlanId || ''))) return Promise.reject(new Error('This plan has no linked program yet. The button Linked program makes one.'));
        return sheetsCall('readtabs', { id: progSheet.id }).then(function (r) {
          var S = r.sheets || [], at = MS.active, w = String(name || '').trim().toLowerCase(), all = S.map(function (s) { return s.name; }).join(', '), t = null;
          if (w) t = S.filter(function (s) { return String(s.name).trim().toLowerCase() === w; })[0];
          else for (var i = 0; !t && at && i < 50; i++) { t = tabOf(S, at); at = (window.__msFrom || {})[at]; }
          if (!t && !w && S.length === 1) t = S[0];
          if (!t) throw new Error((w ? 'The linked program has no tab "' + name + '".' : 'No tab of the linked program belongs to this scenario. Name one.') + ' Tabs: ' + all);
          return { tab: t.name, rows: t.rows || [], tabs: S.map(function (s) { return s.name; }), edited: r.hash !== progSheet.hash };
        }, function (e) { throw new Error(progWhy(e)); });
      },
      use: function (t) {
        // asked for by name, so the sheet wins everywhere (as the button Update linked program), not only what is new in it
        return ask(null, t.rows).then(function (o) {
          if (!o || o.error) throw new Error('The linked program could not be read as a program. Nothing was changed.');
          if (o.changes.length) apply(o.teams, o.cols);
          return { changes: o.changes.map(function (c) { return c.say; }), moved: o.moved || 0, short: o.short || 0 };
        });
      }
    };
    window.__novaLook = function () { clearTimeout(later); later = setTimeout(function () { look(true); }, 2500); };
    window.__novaPaint = function () { if (offer && !working) { if (MS.active !== offer.of && !(gold() && gold().id === MS.active)) { offer = null; window.__novaLook(); } paint(); } else if (on && !offer) window.__novaLook(); };
    if (!window.__edenNova) return;
    Promise.resolve(window.__edenNova).then(function (yes) {
      if (!yes || !(window.claude && window.claude.use)) return;
      return window.claude.use('db').then(function (d) { return d.doc('meta/nova').get(); }).then(function (s) {
        doc = (s && s.exists && s.data()) || { base: {}, no: {}, noHash: '' }; on = true;
        var g = gold(); if (g && MS.active === g.id && scenario(g.of)) msShow(g.of);   // the page was closed while looking: the offer comes back by itself
        window.__novaLook();
        setInterval(function () { look(false); }, EVERY);
        document.addEventListener('visibilitychange', function () { if (!document.hidden) look(false); });
        window.addEventListener('focus', function () { look(false); });
      });
    }).catch(function () {});
  })();
