  // ---- Google Sheet as the program: pick a sheet in Google's own picker; it stays linked and Update re-reads it.
  // Teams that came from the sheet follow it: changed seats and people are updated, new teams added, teams no longer
  // in the sheet removed. Teams added another way are left alone. Works on edenstardust.com (Google's scripts).
  var GSHEET = { clientId: '151556140307-gftpb2fjte8g4kgjbdg1teh29dcgpe1b.apps.googleusercontent.com', apiKey: 'AIzaSyDbeT3-qqQO86JVDy9EqHPS8zY9ezrGCoo', appId: '151556140307',
    scope: 'https://www.googleapis.com/auth/drive.file' };
  var sheetMeta = null, gToken = null, gTokenAt = 0, gClient = null;
  var sheetBtn = document.getElementById('sheet'), sheetUp = document.getElementById('sheet-up');
  function paintSheet() {
    var on = !!(sheetMeta && sheetMeta.id);
    sheetBtn.innerHTML = on ? 'Upload<br>G.sheet ✓' : 'Upload<br>G.sheet';
    sheetBtn.dataset.tip = on ? 'program from “' + sheetMeta.name + '” · change or unlink' : 'optional: read your own Google Sheet into the linked program';
    sheetBtn.title = on ? sheetMeta.name : '';
    sheetUp.hidden = true; sheetUp.disabled = !on;   // Update sheet is the first option of the Link sheet menu
  }
  function onSite() { return !!window.__edenSb; }
  function googleReady() {
    return Promise.all([
      window.google && window.google.accounts ? Promise.resolve() : loadScript('https://accounts.google.com/gsi/client'),
      window.gapi ? Promise.resolve() : loadScript('https://apis.google.com/js/api.js')
    ]).then(function () { return new Promise(function (ok) { window.gapi.load('picker', ok); }); });
  }
  // a Google access token for the files the user picks (asks only the first time)
  function googleToken() {
    if (gToken && Date.now() - gTokenAt < 50 * 60 * 1000) return Promise.resolve(gToken);
    return new Promise(function (ok, bad) {
      gClient = window.google.accounts.oauth2.initTokenClient({
        client_id: GSHEET.clientId, scope: GSHEET.scope,
        callback: function (r) { if (r && r.access_token) { gToken = r.access_token; gTokenAt = Date.now(); ok(gToken); } else bad({ code: 'denied' }); },
        error_callback: function (e) { bad({ code: (e && e.type) || 'denied' }); }
      });
      gClient.requestAccessToken({ prompt: '' });
    });
  }
  function gfetch(url) {
    return fetch(url, { headers: { Authorization: 'Bearer ' + gToken } }).then(function (r) {
      if (r.status === 401) { gToken = null; throw { code: 'expired' }; }
      if (!r.ok) throw { code: 'http', status: r.status };
      return r.json();
    });
  }
  // every tab of the sheet as rows (the same shape a dropped Excel file gives)
  function sheetTables(id) {
    var base = 'https://sheets.googleapis.com/v4/spreadsheets/' + encodeURIComponent(id);
    return gfetch(base + '?fields=properties.title,sheets.properties.title').then(function (meta) {
      var tabs = (meta.sheets || []).map(function (s) { return s.properties.title; });
      var q = tabs.map(function (tab) { return 'ranges=' + encodeURIComponent("'" + tab.replace(/'/g, "''") + "'"); }).join('&');
      return gfetch(base + '/values:batchGet?majorDimension=ROWS&' + q).then(function (v) {
        return { title: (meta.properties && meta.properties.title) || 'Google Sheet',
          sheets: (v.valueRanges || []).map(function (vr, i) { return { name: tabs[i], rows: vr.values || [] }; }) };
      });
    });
  }
  function sheetError(e) {
    var c = e && e.code;
    progNote('');
    showErr(c === 'denied' || c === 'popup_closed' ? 'Google sign-in was closed. Press the button again to continue.'
      : c === 'popup_failed_to_open' ? 'The Google window was blocked. Allow pop-ups for edenstardust.com and try again.'
      : c === 'http' && (e.status === 403 || e.status === 404) ? 'The sheet could not be opened. Pick it again with "Sheet: … → Change sheet".'
      : c === 'load' ? 'Google could not be reached. Check the connection and try again.'
      : 'Could not read the Google Sheet. Try again.');
  }
  function saveSheetMeta(v) {
    sheetMeta = v; paintSheet();
    if (db) { var ref = db.collection('meta').doc('sheet'); (v ? ref.set(v) : ref.delete()).then(function () {}, function () {}); }
  }
  // bring the program in line with the sheet
  // opt (a tab of a sheet with several tabs): { prev: the team ids that tab made last time }; returns the team ids now
  function syncProgram(res, fname, how, opt) {
    if (res.cols && window.__writePinfo) window.__writePinfo('_cols', res.cols);
    var prev = opt ? opt.prev || [] : (sheetMeta && sheetMeta.teams) || [], seen = {}, nSeats = 0, nPeople = 0, nNew = 0, nGone = 0;
    // Refresh from Eden’s table (opt.seats, the user 6 Dec 2026): the sheet's seat numbers are the seating. Each team
    // gets the seats written next to its people, each person their own seat; Generate is not run (it would re-seat all)
    var bySeats = !!(opt && opt.seats) && (!!opt.keep || res.teams.every(function (g) { return (g.seatNo || []).some(function (n) { return n && deskBy[n]; }) || (g.info || []).some(function (v) { return stGet(v, res.cols || store.pcols)[0]; }); }));   // keep (Nova): the seating is known, also when a team has no desk
    batch(function () {
      res.teams.forEach(function (g, gi) {
        var n = Math.max(g.people.length, g.seats), t = null;
        nSeats += n; nPeople += g.people.length;
        var key = (g.name || '').toLowerCase();
        prev.concat(addedIds()).forEach(function (x) { if (!t && !seen[x] && store.added[x] && !store.deleted[x] && (store.teams[x] || '').toLowerCase() === key) t = x; });
        if (!t) { t = 'a' + Date.now().toString(36) + gi; saveAdded(t, { order: Date.now() + gi }); if (g.name) save('teams', t, g.name); nNew++; }
        seen[t] = true;
        if (window.__setLink) window.__setLink(t, g.link);
        var oldN = +(store.need[t] || 0), wasL = plinkNames(t);
        save('need', t, String(n));
        for (var i = 0; i < Math.max(n, oldN); i++) {
          var id = t + '-' + (i + 1), nm = i < n ? (g.people[i] || '') : '', ty = i < n && g.types ? (g.types[i] || '') : '';
          if ((store.names[id] || '') !== cap(nm)) save('names', id, nm);
          if (window.__writePinfo) { var iv = i < n && g.info ? g.info[i] : null; window.__writePinfo(id, iv && iv.some(Boolean) ? iv : null); }
          if ((store.ptype[id] || '') !== ty) { pushStep([['ptype', id, store.ptype[id] || null]]); writePtype(id, ty || null); }
          var sn = bySeats && i < n && g.seatNo ? String(g.seatNo[i] || '') : '';
          if (bySeats && (store.pseat[id] || '') !== (sn && deskBy[sn] ? sn : '')) { pushStep([['pseat', id, store.pseat[id] || null]]); writePseat(id, sn && deskBy[sn] ? sn : null); }
        }
        var lst = plinkSync(t, g.people, g.plink || null, wasL); if (lst.length) pushStep(lst);
        if (bySeats) {
          var seats = (g.seatNo || []).filter(function (x) { return x && deskBy[x]; });
          if (JSON.stringify(store.assign[t] || null) !== JSON.stringify(seats)) { pushStep([['assign', t, clone(store.assign[t])]]); writeAssign(t, seats); }
          if (store.moves[t]) writeMove(t, null);
        }
        if ((store.flags[t] || '') !== (g.flag || '')) save('flags', t, g.flag || '');
      });
      prev.forEach(function (t) { if (!seen[t] && store.added[t] && !store.deleted[t]) { shade(t, false); saveDeleted(t, true); nGone++; } });
      syncAdded(); paint(); relayout();
      if (!bySeats) suggest();
    });
    if (!bySeats) { var endBusy = window.__busy('Arranging seats…'); suggestDone.then(endBusy, endBusy); }
    showErr('');
    if (opt) return Object.keys(seen);
    var at = new Date();
    saveSheetMeta({ id: sheetMeta.id, name: sheetMeta.name, url: sheetMeta.url || '', teams: Object.keys(seen), at: at.toISOString() });
    progNote('Linked to ' + fname + ' (Google Sheet) · updated ' + at.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ' · ' +
      res.teams.length + ' teams · ' + nSeats + ' seats' + (nPeople ? ' · ' + nPeople + ' people' : '') +
      (nNew ? ' · ' + nNew + ' new' : '') + (nGone ? ' · ' + nGone + ' removed' : '') + (how ? ' · ' + how : '') + '.');

    pushToProg();
  }
  window.__syncProgram = function (res, name) { sheetMeta = sheetMeta || { id: 'test', name: name, teams: [] }; syncProgram(res, name, ''); };   // for tests
  // ---- Sheet tabs = milestones (set by the user 24 Nov 2026): a Google Sheet or an Excel file with two or more tabs
  // that read as a program (e.g. 65%, 80%, 100%) puts each tab into its own milestone (msForTabs), one after the other:
  // that milestone is opened, its program is brought in line with the tab (sheet) or added (Excel upload) and Suggest
  // seats it, the others stay untouched; then the milestone shown before opens again. Empty or note tabs are skipped,
  // an HR seating file keeps its own rules, a single program tab works as before (the milestone shown).
  function programTabs(sheets) {
    if (!MS.db || !MS.wrapped || hrRead(sheets)) return null;
    var tabs = [];
    sheets.forEach(function (sh) {
      if (filled(sh.rows || []).length < 2) return;
      var res = columnRead([sh]);
      if (res && !isMessy(res, [sh])) tabs.push({ name: String(sh.name || '').trim() || 'Tab ' + (tabs.length + 1), res: res });
    });
    return tabs.length >= 2 ? tabs : null;
  }
  var tabsBusy = false;
  function loadTabs(tabs, fname, sheet, keep) {
    if (tabsBusy) return Promise.resolve();
    tabsBusy = true;
    var endBusy = window.__busy('Arranging seats…');   // one showing of the logo for every tab, until all are seated
    var back = MS.active, ids = msForTabs(tabs.map(function (t) { return t.name; })), map = {}, p = Promise.resolve();
    var sm = sheet ? sheetMeta : null, prevTabs = (sm && sm.tabs) || {};
    msSave().catch(function () {});
    progNote('Reading ' + tabs.length + ' tabs into milestones…');
    tabs.forEach(function (tab, i) {
      p = p.then(function () { return new Promise(function (ok) { msShow(ids[i], ok); }); }).then(function () {
        // a sheet linked before it was read by tabs (no tabs map yet): the teams it made are this tab's to update or remove
        if (keep) map[ids[i]] = syncProgram(tab.res, tab.name, '', { prev: keep.prev(ids[i]), seats: true });
        else if (sheet) map[ids[i]] = syncProgram(tab.res, tab.name, '', { prev: prevTabs[ids[i]] || (sm && !sm.tabs ? sm.teams || [] : []) });
        else addProgram(tab.res, fname, '');
        return suggestDone;   // the tab's teams are seated before the next milestone opens
      });
    });
    // every tab's whole program is saved before the load is called done (on the website the saves are queued)
    return p.then(function () { if (!window.__edenFlush) return; progNote('Saving ' + tabs.length + ' milestones…'); return window.__edenFlush(); })
      .then(function () { return new Promise(function (ok) { if (MS.active === back) ok(); else msShow(back, ok); }); }).then(function () {
      msSave().catch(function () {});
      if (sm) saveSheetMeta({ id: sm.id, name: sm.name, url: sm.url || '', teams: [], tabs: map, at: new Date().toISOString() });
      if (keep) keep.done(map);
      progNote(tabs.length + ' tabs → ' + tabs.length + ' milestones: ' + tabs.map(function (t) { return t.name; }).join(', ') + ' · from ' + fname + '.');
      tabsBusy = false; endBusy();
    }, function () { tabsBusy = false; endBusy(); showErr('Could not load every tab. Try again.'); });
  }
  window.__loadTabs = function (sheets, name, sheet) {   // for tests: the same as a linked sheet (sheet true) or an Excel upload
    if (sheet && !sheetMeta) saveSheetMeta({ id: 'test', name: name, teams: [] });
    var tabs = programTabs(sheets); return tabs ? loadTabs(tabs, name, sheet) : Promise.resolve('single');
  };
  function updateFromSheet() {
    if (!sheetMeta || !sheetMeta.id) return;
    progNote('Reading ' + sheetMeta.name + ' from Google…');
    return googleReady().then(googleToken).then(function () { return sheetTables(sheetMeta.id); }).then(function (tb) {
      sheetMeta.name = tb.title;
      var ask = brainProgram(tb.title, tb.sheets);
      if (ask) return ask.then(function (a) { if (!a) return; if (a.tabs) return loadTabs(a.tabs, tb.title, true); syncProgram(a.res, tb.title, a.res.how); });
      var tabs = programTabs(tb.sheets);
      if (tabs) return loadTabs(tabs, tb.title, true);
      return readProgram(tb.title, tb.sheets).then(function (res) { if (res) syncProgram(res, tb.title, res.how); });
    }).catch(sheetError);
  }
  function pickSheet() {
    if (!onSite()) { layNote('Linking a Google Sheet works on edenstardust.com.'); return; }
    if (!GSHEET.apiKey) { layNote('Google Sheets linking is not switched on yet.'); return; }
    googleReady().then(googleToken).then(function (token) {
      var view = new window.google.picker.DocsView(window.google.picker.ViewId.SPREADSHEETS).setMode(window.google.picker.DocsViewMode.LIST);
      new window.google.picker.PickerBuilder().addView(view).setOAuthToken(token).setDeveloperKey(GSHEET.apiKey).setAppId(GSHEET.appId)
        .setTitle('Choose the program sheet').setCallback(function (d) {
          if (d.action !== window.google.picker.Action.PICKED || !d.docs || !d.docs[0]) return;
          var doc = d.docs[0];
          var keep = sheetMeta && sheetMeta.teams ? sheetMeta.teams : [];
          saveSheetMeta({ id: doc.id, name: doc.name, url: doc.url || '', teams: keep, at: '' });
          updateFromSheet();
        }).build().setVisible(true);
    }).catch(sheetError);
  }
  function closeSheetMenu() { document.querySelectorAll('.sheetmenu').forEach(function (m) { m.remove(); }); }
  sheetBtn.addEventListener('click', function (e) {
    e.stopPropagation();
    if (document.querySelector('.sheetmenu')) return closeSheetMenu();
    if (!sheetMeta || !sheetMeta.id) return pickSheet();
    var m = document.createElement('div'); m.className = 'sheetmenu';
    m.innerHTML = '<div class="sm-name"></div><button type="button" data-a="update" class="sm-first">Update from the sheet</button><button type="button" data-a="open">Open the sheet</button><button type="button" data-a="change">Change sheet</button><button type="button" data-a="unlink">Unlink (keep the program)</button>';
    m.firstChild.textContent = sheetMeta.name;
    m.addEventListener('click', function (ev) {
      var a = ev.target.dataset && ev.target.dataset.a; if (!a) return;
      closeSheetMenu();
      if (a === 'update') updateFromSheet();   // Update sheet lives in this menu (the user 29 Nov 2026); its bar button is gone
      else if (a === 'open') window.open(sheetMeta.url || 'https://docs.google.com/spreadsheets/d/' + sheetMeta.id, '_blank', 'noopener');
      else if (a === 'change') pickSheet();
      else { saveSheetMeta(null); progNote('Unlinked from the Google Sheet. The program stays as it is.'); }
    });
    sheetBtn.parentNode.appendChild(m);
    m.querySelector('button').focus();
  });
  document.addEventListener('click', function (e) { if (!e.target.closest('.sheetmenu, #sheet')) closeSheetMenu(); });
  sheetUp.addEventListener('click', updateFromSheet);
  window.__setSheetMeta = function (v) { sheetMeta = v; paintSheet(); };
  // Upload G.sheet's bar button is gone (the user 6 Dec 2026): the Upload program menu links, updates and unlinks the sheet
  window.__sheetApi = {
    meta: function () { return sheetMeta && sheetMeta.id ? sheetMeta : null; },
    link: function (doc) { var keep = sheetMeta && sheetMeta.teams ? sheetMeta.teams : []; saveSheetMeta({ id: doc.id, name: doc.name, url: doc.url || '', teams: keep, at: '' }); updateFromSheet(); },
    update: function () { updateFromSheet(); },
    open: function () { window.open(sheetMeta.url || 'https://docs.google.com/spreadsheets/d/' + sheetMeta.id, '_blank', 'noopener'); },
    unlink: function () { saveSheetMeta(null); progNote('Unlinked from the Google Sheet. The program stays as it is.'); }
  };


  // ---- The layout's seating program sheet (the user 2 Dec 2026). Every new layout gets its own Google Sheet: a copy of
  // the template "SEATING PROGRAM FORMAT" in the site's Drive folder, one row per seat (locked seat number + seat type),
  // shared with the plan's owner. "Program table" opens it in a new window; Refresh reads it back into PROGRAM (people
  // keep the seat number written next to them). Upload G.sheet (optional) reads the user's own sheet into it.
  var progSheet = null, progMeta = false, progBusy = null, progTried = {};
  function sheetsCall(op, q) { return window.__edenSheets ? window.__edenSheets(op, q) : Promise.reject({ error: 'nosite' }); }
  function progWhy(e) {
    e = e || {};
    return e.error === 'noeden' ? 'The linked program is not switched on yet: the site\u2019s Google account is not connected.'
      : e.error === 'nosheet' ? 'No linked program for this layout yet.' : e.error === 'nosite' ? 'The linked program works on edenstardust.com.'
      : 'Could not reach the linked program. Try again.';
  }
  function seatList() { return ((LAYOUT && LAYOUT.desks) || []).map(function (_, i) { return i + 1; }).concat(newDeskNos().filter(function (s) { return deskBy[String(s)]; })).map(function (s) { var d = deskBy[String(s)]; return [s, d ? autoType(d) : 'OS']; }); }
  function saveProg() { if (db && progSheet) db.collection('meta').doc('progsheet').set(progSheet).then(function () {}, function () {}); }
  function makeProg() {
    if (progBusy) return progBusy;
    var lv = (LAYOUT && LAYOUT.v) || 0, seats = seatList();
    progBusy = sheetsCall('make', { seats: seats, title: titleVal || (LAYOUT && LAYOUT.heading) || 'Layout' }).then(function (r) {
      progSheet = { id: r.id, url: r.url, lv: lv, plan: window.__edenPlanId || '', teams: [], at: new Date().toISOString() }; saveProg();
      progNote('Linked program made: ' + seats.length + ' seats, numbered as on the layout · shared with you by email.');
      progBusy = null;
      // the server checks the sheet against the saved link: read it back only once that link is saved
      return (window.__edenFlush ? window.__edenFlush() : Promise.resolve()).then(function () { return edenWriting ? null : writeEden(true); });
    }, function (e) { progBusy = null; throw e; });
    return progBusy;
  }
  // ---- Eden’s table (the pipeline, set by the user 6 Dec 2026). Item 1 the uploaded layout; item 3 Eden’s generic format
  // (the template: Seat number, Seat Type, Name, Department, Sub Department, Team, Level, Link to other), made once the
  // layout's seats are known (makeProg); item 2 the company's program as uploaded; item 4 = item 2 converted and written
  // into the same sheet in item 3's format, one tab per scenario. The button only opens the sheet; Refresh brings the
  // user's edits (names, seat numbers…) into the seating. Never written over the user's edits (the server compares the
  // sheet with what was written last).
  function edenFloor() { var m = /(?:^|[^a-z0-9])(?:f|flr|floor|level|l)[ -]?(\d{1,3})(?![0-9])/i.exec(titleVal || (LAYOUT && LAYOUT.heading) || ''); return m ? +m[1] : ''; }
  // a milestone's program data: the one shown from the editor, the others read from the plan's saved collections
  function msData(id) {
    if (id === MS.active || !(MS.wrapped && MS.wrapped.__raw)) return Promise.resolve({ shown: true, names: store.names, teams: store.teams, need: store.need, added: store.added, deleted: store.deleted, gone: store.gone, pinfo: store.pinfo, pcols: store.pcols || [], ptype: store.ptype, plink: store.plink, assign: store.assign, pseat: store.pseat });
    var raw = MS.wrapped.__raw, D = { names: {}, teams: {}, need: {}, added: {}, deleted: {}, gone: {}, pinfo: {}, pcols: [], ptype: {}, plink: {}, assign: {}, pseat: {} };
    return Promise.all(Object.keys(D).filter(function (k) { return k !== 'pcols'; }).map(function (k) {
      return raw.collection(msCol(k, id)).get().then(function (snap) {
        snap.docs.forEach(function (doc) {
          var b = doc.data(); if (!b) return;
          if (k === 'names' || k === 'teams') { if (b.name) D[k][doc.id] = String(b.name); }
          else if (k === 'need') { if (isFinite(b.n)) D.need[doc.id] = String(Math.round(b.n)); }
          else if (k === 'added') { if (isFinite(b.order)) D.added[doc.id] = { order: +b.order, link: b.link ? String(b.link) : '' }; }
          else if (k === 'deleted' || k === 'gone') { if (b.on) D[k][doc.id] = true; }
          else if (k === 'ptype') { if (b.t) D.ptype[doc.id] = String(b.t); }
          else if (k === 'assign') { if (Array.isArray(b.s)) D.assign[doc.id] = b.s.map(String); }
          else if (k === 'pseat') { if (b.s) D.pseat[doc.id] = String(b.s); }
          else if (k === 'plink') { if (b.p) D.plink[doc.id] = String(b.p); }
          else if (k === 'pinfo') { if (doc.id === '_cols') D.pcols = Array.isArray(b.c) ? b.c : []; else if (Array.isArray(b.v)) D.pinfo[doc.id] = b.v; }
        });
      });
    })).then(function () { return D; });
  }
  // one tab: rows (under the header) and which of them are team rows
  // one tab: a row per seat of the layout [seat, type code, name, department, sub department, team, '', level, link],
  // then the people with no seat
  function edenTab(D) {
    var cols = D.pcols || [], ci = function (re) { for (var i = 0; i < cols.length; i++) if (re.test(String(cols[i]).trim())) return i; return -1; };
    var iDep = ci(/^department$/i), iSub = ci(/^sub ?department$/i), iTeam = ci(/^team$/i), iLvl = ci(/^(level|floor)$/i), floor = edenFloor(), iSt = stIdx(cols);
    var bySeat = {}, extra = [];
    var base = [].map.call(document.querySelectorAll('#srows tbody.grp:not([data-added])'), function (g) { return g.dataset.t; });
    var added = Object.keys(D.added).sort(function (a, b) { return D.added[a].order - D.added[b].order; });
    base.concat(added).forEach(function (t) {
      if (D.deleted[t]) return;
      var ids = [], grp = document.querySelector('#srows tbody.grp[data-t="' + t + '"]');
      if (D.added[t]) { for (var i = 1; i <= Math.min(500, +(D.need[t] || 0)); i++) ids.push(t + '-' + i); }
      else if (grp) {
        var own = [].map.call(grp.querySelectorAll('tr.m:not([data-extra])'), function (r) { return r.dataset.s; });
        var need = D.need[t] !== undefined && D.need[t] !== '' ? +D.need[t] : own.length;
        ids = own.slice(0, need); for (var x = own.length; x < need; x++) ids.push(t + '-x' + (x - own.length + 1));
      }
      ids = ids.filter(function (id) { return !D.gone[id]; });
      if (!ids.length) return;
      var tn = cap(D.teams[t] || (grp && grp.querySelector('.tn') ? grp.querySelector('.tn').textContent.trim() : '') || 'Team');
      var link = D.added[t] ? D.added[t].link || '' : '';
      // the seat: as on the plan for the scenario shown; for the others, a person's own seat (pseat) else the team's seats in order
      var seatOf = {};
      if (!D.shown) {
        var used = {}, mine = (D.assign[t] || []).slice(), off = function (id) { return !!(D.away || {})[JSON.stringify(stGet(D.pinfo[id], cols))]; };
        // who holds no seat in that scenario (update 110): as in relayout
        var L = mine.length >= ids.length ? ids : ids.filter(function (id) { return !off(id); });
        L.forEach(function (id) { var o = D.pseat[id]; if (o) { seatOf[id] = o; used[o] = 1; } });
        L.forEach(function (id, i) { if (seatOf[id]) return; var d = mine[i] && !used[mine[i]] ? mine[i] : mine.filter(function (x) { return !used[x]; })[0]; if (d) { seatOf[id] = d; used[d] = 1; } });
        L.forEach(function (id) { if (off(id)) delete seatOf[id]; });
      }
      ids.forEach(function (id) {
        var lp = D.plink[id];   // "Link to other": the team's link, then the person this one sits next to ("Sales; Omer")
        var v = D.pinfo[id] || [], at = function (k) { return k >= 0 ? String(v[k] || '') : ''; };
        if (D.shown) { var r = document.querySelector('#srows tr.m[data-s="' + id + '"]'), n = r && deskOfRow(r); if (n) seatOf[id] = n; }
        var row = [cap(D.names[id] || ''), at(iDep) || tn, at(iSub), at(iTeam), '', at(iLvl) || floor, [link, lp && D.plink[lp] === id && cap(D.names[lp] || '')].filter(Boolean).join('; ')].concat(iSt.map(at)), ty = D.ptype[id] || '', sn = seatOf[id];
        if (sn && deskBy[sn] && !bySeat[sn]) bySeat[sn] = { ty: ty, row: row }; else extra.push({ ty: ty, row: row });
      });
    });
    var rows = seatList().map(function (x) { var p = bySeat[String(x[0])]; return [x[0], (p && p.ty) || x[1]].concat(p ? p.row : ['', '', '', '', '', '', '', '', '', '']); });
    extra.forEach(function (p) { rows.push(['', p.ty || 'OS'].concat(p.row)); });
    return { rows: rows, people: Object.keys(bySeat).length + extra.length };
  }
  function edenTabs() {
    var list = (MS.list || []).filter(function (m) { return !m.offer; }); if (!list.length) list = [{ id: 'm0', label: '' }];   // Eden's offer is never written to the sheet
    return awayDone().then(function () { return Promise.all(list.map(function (m) { return msData(m.id); })); }).then(function (all) {
      // who holds no seat in the scenarios that are not shown; without the answer nothing is written (a wrong seat would be)
      var Q = all.map(function (D, i) { return { id: list[i].id, label: String(list[i].label || ''), keys: stKeys(D.pinfo, D.pcols) }; }).filter(function (q, i) { return q.keys.length && !all[i].shown; });
      return (Q.length ? stAsk(Q) : Promise.resolve({})).then(function (o) { all.forEach(function (D, i) { D.away = o[list[i].id]; }); return all; });
    }).then(function (all) {
      return all.map(function (D, i) { var t = edenTab(D); t.name = String(list[i].label || '').trim() || (list[i].id === 'm0' ? 'Start' : 'Scenario ' + (i + 1)); return t; });
    });
  }
  // write Eden’s table; force: over edits made in the sheet (a new upload, Push to sheet). Resolves { edited } when skipped.
  var edenWriting = null, edenAgain = false;
  function writeEden(force) {
    if (!progSheet || !progSheet.id) return Promise.resolve(null);
    if (edenWriting) { edenAgain = edenAgain || (force ? 'force' : true); return edenWriting; }
    var f = force || !progSheet.fmt;
    edenWriting = suggestDone.then(edenTabs).then(function (tabs) {
      // no program yet: the sheet made from the layout (item 3) stays as it is
      if (!progSheet.fmt && !tabs.some(function (t) { return t.people; })) return null;
      return sheetsCall('tabs', { id: progSheet.id, tabs: tabs, hash: progSheet.hash || '', force: !!f });
    }).then(function (r) {
      edenWriting = null;
      if (r && r.hash && progSheet) { progSheet.hash = r.hash; progSheet.fmt = 4; progSheet.filled = new Date().toISOString(); saveProg(); if (window.__novaLook) window.__novaLook(); }
      if (edenAgain) { var a = edenAgain; edenAgain = false; return writeEden(a === 'force'); }
      return r;
    }, function (e) { edenWriting = null; edenAgain = false; throw e; });
    return edenWriting;
  }
  var edenTimer = 0;
  // the program changed: Eden’s table follows a moment later (once every tab of an upload is in)
  function pushToProg(add) {
    clearTimeout(edenTimer);
    edenTimer = setTimeout(function () {
      if (tabsBusy) return pushToProg(add);
      writeEden(!!add).then(function (r) {
        if (!r) return;
        if (r.edited) { progNote('Linked program has edits of yours: press Refresh to bring them in.'); return; }
        var p = document.getElementById('prognote'), m = 'Linked program updated: ' + r.tabs + ' tab' + (r.tabs > 1 ? 's' : '') + ' · ' + r.rows + ' rows.';
        progNote(add && p && p.textContent && !/^Linked program/.test(p.textContent) ? p.textContent + ' ' + m : m);
      }, function (e) { showErr(progWhy(e)); });
    }, 1500);
    return Promise.resolve(null);
  }
  window.__edenTabs = edenTabs;   // for tests
  // Refresh: Eden’s table → the program, every tab into its scenario (a tab with a new name makes a new scenario)
  // a seat type word of the sheet (the template's chips, e.g. "Singel ", "Hidden open space") → the layout's code
  function edenType(w) {
    var v = String(w || '').trim().toLowerCase().replace(/\s+/g, ' ');
    return { 'hidden open space': 'OSH', 'hidden op': 'OSH', 'singel': 'S', 'c class': 'C' }[v] || normType(v) || '';
  }
  // one tab of Eden’s table (item 3 / item 4) → the program: a team per Department (else Team, else Sub Department),
  // each person with the seat number written next to them
  function edenRead(sheet) {
    var rows = sheet.rows || [], hi = -1;
    for (var i = 0; i < Math.min(rows.length, 15) && hi < 0; i++) if ((rows[i] || []).some(function (v) { return /^seat\s*number$/i.test(String(v || '').trim()); })) hi = i;
    if (hi < 0) return null;
    var h = rows[hi].map(function (v) { return String(v || '').trim().toLowerCase(); }), col = function (re) { for (var j = 0; j < h.length; j++) if (re.test(h[j])) return j; return -1; };
    var cP = col(/^seat\s*number$/), cY = col(/^(seat )?type$/), cN = col(/^name$/), cD = col(/^department$/), cS = col(/^sub ?department$/), cT = col(/^team$/), cL = col(/^link/), cC = col(/^count$/), cX = ['status', 'date', 'return date'].map(function (c) { return h.indexOf(c); }), st = cX[0] >= 0;
    if (cN < 0) return null;
    var at = function (r, j) { return j < 0 ? '' : String(r[j] == null ? '' : r[j]).trim(); }, by = {}, teams = [];
    rows.slice(hi + 1).forEach(function (r) {
      if (!r) return;
      if (cC >= 0 && /^\d+$/.test(at(r, cC)) && +at(r, cC) > 1) return;   // a team total row (older tables)
      var nm = at(r, cN), dep = at(r, cD), team = at(r, cT), sub = at(r, cS), key = dep || team || sub;
      if (!key) return;   // a free seat
      var k = key.toLowerCase(), g = by[k] || (by[k] = { name: key, people: [], types: [], info: [], seatNo: [], link: '', lk: [] });
      if (teams.indexOf(g) < 0) teams.push(g);
      g.people.push(nm); g.types.push(edenType(at(r, cY))); g.info.push([sub, team].concat(st ? cX.map(function (j) { return at(r, j); }) : [])); g.seatNo.push(/^\d+$/.test(at(r, cP)) ? at(r, cP) : '');
      g.lk.push(at(r, cL).split(/\s*;\s*/).filter(Boolean));
    });
    // each name under "Link to other": someone of the same team = a person link, anything else = the team's link
    teams.forEach(function (g) {
      if (cL >= 0) g.plink = g.lk.map(function (L, i) {
        var hit = null;
        L.forEach(function (n) {
          var j = -1; g.people.forEach(function (p, k) { if (j < 0 && k !== i && p && p.toLowerCase() === n.toLowerCase()) j = k; });
          if (j >= 0) hit = j; else if (!g.link) g.link = n;
        });
        return hit;
      });
      delete g.lk;
    });
    teams.forEach(function (g) { g.seats = g.people.length; g.flag = ''; });
    return teams.length ? { teams: teams, cols: ['Sub Department', 'Team'].concat(st ? ['Status', 'Date', 'Return date'] : []), item3: cY >= 0 && h[cY] !== 'type' } : null;
  }
  function refreshProg() {
    if (!progSheet || !progSheet.id) return makeProg();
    return sheetsCall('readtabs', { id: progSheet.id }).then(function (r) {
      var tabs = (r.sheets || []).map(function (sh) { return { name: sh.name, res: edenRead(sh) }; }).filter(function (t) { return t.res; });
      if (!tabs.length) { progNote('Linked program: no names or teams yet. Fill it in, then press Refresh.'); return; }
      var keep = progSheet.tabs || (sheetMeta && sheetMeta.tabs) || {}, done = function (map) { progSheet.tabs = map; progSheet.hash = r.hash; if (tabs.every(function (t) { return t.res.item3; })) progSheet.fmt = 4; progSheet.read = new Date().toISOString(); saveProg(); if (window.__novaLook) window.__novaLook(); };
      if (tabs.length === 1 && (MS.list || []).length <= 1) {
        var ids = syncProgram(tabs[0].res, 'Linked program', '', { prev: keep[MS.active] || [], seats: true }) || [], map = {}; map[MS.active] = ids; done(map);
        progNote('Linked program read: ' + tabs[0].res.teams.length + ' teams.');
        return;
      }
      return loadTabs(tabs, 'Linked program', false, { prev: function (id) { return keep[id] || []; }, done: done });
    });
  }
  function autoProg(tries) {
    if (!onSite() || !progMeta) return;
    if (!(LAYOUT && LAYOUT.desks && LAYOUT.desks.length && LAYOUT.v)) { if ((tries || 0) < 30) setTimeout(function () { autoProg((tries || 0) + 1); }, 1000); return; }
    var me = window.__edenPlanId || '';
    // a plan shared with this user carries the sender's sheet: make this plan its own copy of it, names included
    if (progSheet && progSheet.id && progSheet.plan && me && progSheet.plan !== me) {
      if (progTried['clone']) return; progTried['clone'] = 1;
      sheetsCall('clone', { id: progSheet.id, title: titleVal || (LAYOUT && LAYOUT.heading) || 'Layout' }).then(function (r) {
        progSheet = Object.assign({}, progSheet, { id: r.id, url: r.url, plan: me, at: new Date().toISOString() }); saveProg();
        progNote('Linked program: your own copy was made (from the shared plan) \u00b7 shared with you by email.');
      }, function () {});
      return;
    }
    if (progSheet && progSheet.id && !progSheet.plan && me) { progSheet.plan = me; saveProg(); }   // sheets made before 2 Dec 2026 (evening)
    if ((progSheet && progSheet.id && progSheet.lv === LAYOUT.v) || progTried[LAYOUT.v]) return;
    progTried[LAYOUT.v] = 1;
    makeProg().catch(function () {});
  }
  var edenState = null;   // { connected, secret, master } from the server
  function paintProgBtn() { var b = document.getElementById('progtab'); if (!b) return; var c = edenState && edenState.master && edenState.secret && !edenState.connected; b.textContent = c ? 'Connect eden@' : 'Linked program'; b.title = c ? 'Connect the site\u2019s Google account (eden@edenstardust.com) once' : ''; b.dataset.tip = c ? 'connect the site\u2019s Google account' : 'open the linked program (Google Sheet)'; }
  window.__progLabel = function () { return edenState && edenState.master && edenState.secret && !edenState.connected ? 'Connect eden@' : 'Linked program'; };
  function loadEdenState() {
    if (!onSite()) return;
    sheetsCall('status').then(function (st) { edenState = st; paintProgBtn(); if (st.master && st.secret && !st.connected) googleReady().catch(function () {}); }, function () {});
  }
  window.__setProgSheet = function (v) { progSheet = v; if (!progMeta) loadEdenState(); progMeta = true; autoProg(0); };
  // the Google sign-in window must open straight from the click (browsers block it after a wait): GIS is loaded ahead
  function connectNow(b) {
    if (!(window.google && window.google.accounts && window.google.accounts.oauth2)) { showErr('Google is still loading. Press again in a moment.'); googleReady().catch(function () {}); return; }
    busy(b, true);
    window.google.accounts.oauth2.initCodeClient({ client_id: GSHEET.clientId, scope: 'openid email https://www.googleapis.com/auth/drive', ux_mode: 'popup', hint: 'eden@edenstardust.com', select_account: true,
      callback: function (r) {
        if (!r || !r.code) { busy(b, false); showErr('Not connected: Google sign-in was closed.'); return; }
        sheetsCall('connect', { code: r.code }).then(function () {
          edenState.connected = true; paintProgBtn(); busy(b, false); progTried = {};
          progNote('eden@edenstardust.com connected. Making the linked program\u2026');
          return makeProg().then(function () { progNote('Linked program ready: press Linked program to open it.'); });
        }).catch(function (e) { busy(b, false); showErr('Not connected: ' + ((e && (e.why || e.error)) || 'try again') + (e && e.email ? ' (signed in as ' + e.email + ', use eden@edenstardust.com)' : '')); });
      },
      error_callback: function () { busy(b, false); showErr('Not connected: the Google window was blocked or closed. Allow pop-ups for edenstardust.com and press again.'); } }).requestCode();
  }
  // the master connects the site's Google account once (eden@edenstardust.com, Drive): Google's own sign-in window
  function connectEden() {
    return googleReady().then(function () { return new Promise(function (ok, bad) {
      window.google.accounts.oauth2.initCodeClient({ client_id: GSHEET.clientId, scope: 'openid email https://www.googleapis.com/auth/drive',
        ux_mode: 'popup', hint: 'eden@edenstardust.com', select_account: true,
        callback: function (r) { if (r && r.code) ok(r.code); else bad({ error: 'denied' }); },
        error_callback: function () { bad({ error: 'denied' }); } }).requestCode();
    }); }).then(function (code) { return sheetsCall('connect', { code: code }); });
  }
  function offerConnect(er) {
    if (!er || er.error !== 'noeden') { showErr(progWhy(er)); return; }
    sheetsCall('status').then(function (st) {
      if (!st.master) { showErr(progWhy(er)); return; }
      if (!st.secret) { showErr('Linked program: the Google client secret is not on the server yet (GOOGLE_CLIENT_SECRET).'); return; }
      if (!window.confirm('Connect the site\u2019s Google account now? Sign in as eden@edenstardust.com in the next window.')) return;
      connectEden().then(function () { progNote('eden@edenstardust.com connected. Making the linked program\u2026'); progTried = {}; return makeProg(); })
        .then(function () { if (progSheet && progSheet.url) window.open(progSheet.url, '_blank', 'noopener'); }, function (e) { showErr('Not connected: ' + ((e && (e.why || e.error)) || 'try again') + (e && e.email ? ' (signed in as ' + e.email + ')' : '')); });
    }, function () { showErr(progWhy(er)); });
  }
  function busy(b, on) { if (b) { b.setAttribute('aria-busy', on ? 'true' : 'false'); b.disabled = !!on; } }
  // Linked program and Refresh sit in the Upload bar (the user 8 Dec 2026)
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('#progtab, #progref'); if (!b) return;
    e.preventDefault();
    if (b.id === 'progtab') {
      if (edenState && edenState.master && edenState.secret && !edenState.connected) { connectNow(b); return; }
      // Eden’s table only opens the sheet (the user 6 Dec 2026): it is written when the layout is uploaded (made) and when
      // an outside program is uploaded and converted; changes made in the sheet come in with Refresh
      // safety net: a program is in but its upload never reached the sheet (the user 6 Dec 2026): it goes in first
      var hasProg = Object.keys(store.added).some(function (t) { return !store.deleted[t]; });
      // a table in an older format (fmt 2, 3) is written in Eden’s format, unless the user edited it since
      if (progSheet && progSheet.url && hasProg && progSheet.fmt !== 4) {
        var w0 = window.open('', '_blank'), go = function () { busy(b, false); if (w0) w0.location = progSheet.url; };
        busy(b, true); writeEden(!progSheet.fmt).then(function (r) { if (r && r.edited) progNote('Linked program has edits of yours: press Refresh to bring them in.'); go(); }, function (e) { go(); showErr(progWhy(e)); });
        return;
      }
      if (progSheet && progSheet.url) { window.open(progSheet.url, '_blank', 'noopener'); return; }
      var w = window.open('', '_blank'); busy(b, true);
      makeProg().then(function () { busy(b, false); if (progSheet && progSheet.url && w) w.location = progSheet.url; else if (w) w.close(); },
        function (er) { busy(b, false); if (w) w.close(); offerConnect(er); });
      return;
    }
    busy(b, true);
    refreshProg().then(function () { busy(b, false); }, function (er) { busy(b, false); offerConnect(er); });
  });

  // PROGRAM shows every seat of the layout (the user 2 Dec 2026): the seats nobody holds are listed at the end, "Free
  // seats", each with its seat number and its type from the layout. Their name and the other columns can be typed freely
  // (saved with the plan, collection seatinfo: { seat: { name, dep, sub, level, link } }); the sheet changes only on Push to sheet.
  var seatInfo = {};
  // (freeRows runs in the first relayout, before this part's lines have run: its names live inside functions)
  function fsKeys() { return [['name', /^name$/i], ['dep', /^department$/i], ['sub', /^sub\s*department$/i], ['level', /^level$/i], ['link', /^link\s*to\s*other$/i]]; }
  if (window.claude && window.claude.use) window.claude.use('db').then(function (d) {
    if (!d) return;
    d.collection('seatinfo').onSnapshot(function (snap) { var n = {}; snap.docs.forEach(function (doc) { n[doc.id] = doc.data() || {}; }); seatInfo = n; fillFree(); }, function () {});
  });
  function fillFree() { document.querySelectorAll('#freeseats input.fsin').forEach(function (i) { if (document.activeElement === i) return; var v = (seatInfo || {})[i.dataset.seat] || {}; i.value = v[i.dataset.k] || ''; }); }
  // a person is dragged by the dots only, so the names and the rest of the row can be marked and copied (update 106, 30 Dec 2026)
  function freeRows(claim) {
    document.querySelectorAll('#srows tbody.grp tr.m').forEach(function (r) { var c = r.children[0]; if (c && !c.querySelector('.grip')) c.insertAdjacentHTML('afterbegin', '<span class="grip" draggable="true" title="Drag to another team" aria-hidden="true">\u283f</span>'); });
    var tb = document.getElementById('freeseats'), tbl = document.getElementById('srows');
    if (!tbl) return;
    if (!tb) { tb = document.createElement('tbody'); tb.id = 'freeseats'; tb.className = 'freeseats'; tbl.appendChild(tb); }
    else tbl.appendChild(tb);   // always last
    var free = allDesks.filter(function (d) { return !(claim && claim[d.dataset.s]); }).sort(function (a, b) { return a.dataset.s - b.dataset.s; });
    if (!free.length || !(LAYOUT && LAYOUT.desks && LAYOUT.desks.length)) { tb.innerHTML = ''; return; }
    var ths = Array.prototype.slice.call(tbl.querySelectorAll('thead th')), nC = ths.length || 5, key = free.map(function (d) { return d.dataset.s + autoType(d); }).join(',') + '|' + nC;
    if (tb.dataset.key === key && tb.contains(document.activeElement)) return;   // typing: keep the rows as they are
    var iSeat = 2, iTy = ths.findIndex(function (h) { return /^\s*type\s*$/i.test(h.textContent); }); if (iTy < 0) iTy = 3;
    var kOf = ths.map(function (h, i) { if (i === 0 || i === iSeat || i === iTy) return null; var t = h.textContent.trim(), k = fsKeys().filter(function (p) { return p[1].test(t); })[0]; return k ? k[0] : null; });
    var h = '<tr class="fshead"><td></td><td colspan="' + (nC - 1) + '"><b>Free seats</b> \u00b7 ' + free.length + '</td></tr>';
    free.forEach(function (d) {
      var n = d.dataset.s, o = '';
      for (var i = 0; i < nC; i++) o += '<td' + (i === iSeat || i === iTy ? ' class="num"' : ths[i].classList.contains('px') ? ' class="px"' : '') + '>' + (i === iSeat ? n : i === iTy ? autoType(d) : kOf[i] ? '<input class="fsin" data-seat="' + n + '" data-k="' + kOf[i] + '" aria-label="' + kOf[i] + ' of seat ' + n + '">' : '') + '</td>';
      h += '<tr class="fs" data-seat="' + n + '">' + o.replace('<td>', '<td><span class="grip" draggable="true" title="Drag to a team" aria-hidden="true">\u283f</span>') + '</tr>';
    });
    tb.innerHTML = h; tb.dataset.key = key; fillFree();
  }
  document.getElementById('srows').addEventListener('change', function (e) {
    var i = e.target; if (!i.classList || !i.classList.contains('fsin')) return;
    var n = i.dataset.seat, v = Object.assign({}, seatInfo[n] || {}); v[i.dataset.k] = i.value.trim(); if (!v[i.dataset.k]) delete v[i.dataset.k];
    seatInfo[n] = v;
    if (db) { var ref = db.collection('seatinfo').doc(String(n)); (Object.keys(v).length ? ref.set(v) : ref.delete()).then(function () {}, function () { showErr('Not saved. You may not have edit access to this page.'); }); }
  });
  // Push to sheet (the user 2 Dec 2026): PROGRAM as it is now goes into Eden’s table (every scenario), after a yes
  // the red "Are you sure?" (the user 6 Dec 2026), with what it does, shown in full under the button
  document.getElementById('pushsheet').addEventListener('click', function (e) {
    e.stopPropagation();
    if (!progSheet || !progSheet.id) { showErr(progWhy({ error: onSite() ? 'nosheet' : 'nosite' })); return; }
    var btn = this, wrap = btn.parentNode, open = wrap.querySelector('.confirm');
    closeConfirm(); if (open) return;
    var c = document.createElement('button');
    c.type = 'button'; c.className = 'confirm confirm-note';
    c.innerHTML = '<b>Are you sure?</b><span>Info in the linked sheet will be changed.</span>';
    c.addEventListener('click', function (ev) {
      ev.stopPropagation(); closeConfirm();
      busy(btn, true);
      writeEden(true).then(function (r) { busy(btn, false); if (r) progNote('Linked program updated: ' + r.tabs + ' tab' + (r.tabs > 1 ? 's' : '') + ' · ' + r.rows + ' rows.'); }, function (er) { busy(btn, false); showErr(progWhy(er)); });
    });
    wrap.appendChild(c);
    // right edge on the button's right edge, just under it, kept inside the panel
    var op = c.offsetParent;
    if (op) {
      var b = btn.getBoundingClientRect(), o = op.getBoundingClientRect();
      c.style.left = Math.max(0, b.right - o.left - op.clientLeft - c.offsetWidth) + 'px';
      c.style.top = (b.bottom - o.top - op.clientTop + 6) + 'px';
    }
    c.focus();
  });

  // drag a person to another team (the user 2 Dec 2026): the person joins that team (department / sub department /
  // team) and keeps their seat; seats move only by dragging on the plan or in the program table
  var dragRow = null;
  var srowsEl = document.getElementById('srows');
  // the text that goes along is the name: dropped on the chat bar it is written there
  srowsEl.addEventListener('dragstart', function (e) {
    if (!e.target.closest || !e.target.closest('.grip')) return;   // marked text, dragged as text
    var r = e.target.closest && e.target.closest('tr.m, tr.fs'); if (!r || r.classList.contains('unused')) return;
    dragRow = r; try { e.dataTransfer.effectAllowed = 'copyMove'; e.dataTransfer.setData('text/plain', r.classList.contains('fs') ? 'seat ' + r.dataset.seat : cap(store.names[r.dataset.s] || '') || 'seat ' + deskOfRow(r)); if (e.dataTransfer.setDragImage) e.dataTransfer.setDragImage(r, 12, 12); } catch (x) {}
  });
  srowsEl.addEventListener('dragover', function (e) {
    if (!dragRow) return; var g = e.target.closest && e.target.closest('tbody.grp'); if (!g) return;
    e.preventDefault(); document.querySelectorAll('#srows tbody.dropto').forEach(function (x) { if (x !== g) x.classList.remove('dropto'); }); g.classList.add('dropto');
  });
  srowsEl.addEventListener('dragend', function () { dragRow = null; document.querySelectorAll('#srows tbody.dropto').forEach(function (x) { x.classList.remove('dropto'); }); });
  srowsEl.addEventListener('drop', function (e) {
    var r = dragRow; dragRow = null; document.querySelectorAll('#srows tbody.dropto').forEach(function (x) { x.classList.remove('dropto'); });
    var g = e.target.closest && e.target.closest('tbody.grp'), from = r && r.closest('tbody.grp'); if (!r || !g) return;
    if (r.classList.contains('fs')) { e.preventDefault(); freeToTeam(r.dataset.seat, g.dataset.t); return; }
    if (!from) return;
    e.preventDefault();
    var A = from.dataset.t, B = g.dataset.t; if (A === B) return;
    var rowsA = Array.prototype.slice.call(from.querySelectorAll('tr.m')).filter(function (x) { return !x.classList.contains('unused'); }), i = rowsA.indexOf(r);
    if (i < 0) return;
    var id = r.dataset.s, seat = deskOfRow(r) || store.pseat[id] || '', nB = +(store.need[B] || 0), nA = +(store.need[A] || 0), nid = B + '-' + (nB + 1);
    var carry = { name: store.names[id] || '', ty: store.ptype[id] || '', info: store.pinfo[id] || null };
    batch(function () {
      // Undo puts back everyone's seat, type and columns too, not only the names (22 Dec 2026)
      var old = []; rowsA.map(function (x) { return x.dataset.s; }).concat(nid).forEach(function (o) { old.push(['pseat', o, store.pseat[o] || null], ['ptype', o, store.ptype[o] || null], ['pinfo', o, store.pinfo[o] || null]); });
      pushStep(old);
      // the seat goes along: it leaves A's own list, else someone of A would be put on it as well
      if (seat && store.assign[A] && store.assign[A].map(String).indexOf(String(seat)) >= 0) { pushStep([['assign', A, clone(store.assign[A])]]); writeAssign(A, store.assign[A].filter(function (x) { return String(x) !== String(seat); })); }
      // into B: one more seat needed, the person's name, type, columns and seat
      save('need', B, String(nB + 1));
      save('names', nid, carry.name);
      if (carry.ty) writePtype(nid, carry.ty);
      placed(carry); if (carry.info) writePinfo(nid, carry.info);
      if (seat) writePseat(nid, seat);
      // out of A: the people after them move up one place, A needs one seat less; links follow (the one who left loses theirs)
      var pos = rowsA.map(function (x) { return x.dataset.s; }), nw = function (o) { var k = pos.indexOf(o); return k < 0 || k === i ? null : pos[k > i ? k - 1 : k]; }, moved = {}, want = {};
      pos.forEach(function (o) { var p = plinkOf(o); want[o] = null; if (p && o !== id && p !== id) moved[o] = nw(p); });
      pos.forEach(function (o, k) { if (k < i && moved[o]) want[o] = moved[o]; });
      for (var k = i; k < rowsA.length - 1; k++) {
        var a = rowsA[k].dataset.s, b = rowsA[k + 1].dataset.s;
        save('names', a, store.names[b] || '');
        writePtype(a, store.ptype[b] || null);
        writePinfo(a, store.pinfo[b] || null);
        writePseat(a, store.pseat[b] || null);
        if (moved[b]) want[a] = moved[b];
      }
      var last = rowsA[rowsA.length - 1].dataset.s;
      save('names', last, ''); writePtype(last, null); writePinfo(last, null); writePseat(last, null);
      save('need', A, String(Math.max(0, nA - 1)));
      pushStep(plinkSteps(want));
    });
    relayout();
    progNote(cap(carry.name || 'The person') + ' moved to ' + (cap(store.teams[B] || '') || 'the other team') + (seat ? ', still at seat ' + seat : '') + '. Press Update linked program to save it to the sheet.');
  });

  // a free seat dragged onto a team: what was typed there joins the team as a person, at that seat
  function freeToTeam(seat, B) {
    var v = seatInfo[seat] || {}, nB = +(store.need[B] || 0), nid = B + '-' + (nB + 1), cols = store.pcols || [], info = null;
    if (cols.length) { info = cols.map(function (c) { c = String(c).trim().toLowerCase(); return c === 'department' ? v.dep || '' : c === 'sub department' ? v.sub || '' : c === 'level' ? v.level || '' : ''; }); if (!info.some(Boolean)) info = null; }
    batch(function () {
      save('need', B, String(nB + 1)); save('names', nid, v.name || '');
      if (info) writePinfo(nid, info);
      writePseat(nid, seat);
    });
    delete seatInfo[seat]; if (db) db.collection('seatinfo').doc(String(seat)).delete().then(function () {}, function () {});
    relayout();
    progNote((cap(v.name || '') || 'Seat ' + seat) + ' joined ' + (cap(store.teams[B] || '') || 'the team') + ' at seat ' + seat + '. Press Update linked program to save it to the sheet.');
  }

  // the sideways slider of PROGRAM, pinned to the bottom of the window (the user 2 Dec 2026)
  function hbarSync() {
    var tw = srowsEl.parentNode, bar = document.getElementById('hbar');
    if (!tw) return;
    if (!bar) {
      bar = document.createElement('div'); bar.id = 'hbar'; bar.className = 'hbar'; bar.innerHTML = '<div></div>'; tw.insertAdjacentElement('afterend', bar);
      var lock = false;
      bar.addEventListener('scroll', function () { if (lock) { lock = false; return; } lock = true; tw.scrollLeft = bar.scrollLeft; });
      tw.addEventListener('scroll', function () { if (lock) { lock = false; return; } lock = true; bar.scrollLeft = tw.scrollLeft; });
    }
    bar.firstChild.style.width = tw.scrollWidth + 'px'; bar.style.width = tw.clientWidth + 'px';
    bar.hidden = tw.scrollWidth <= tw.clientWidth + 1;
  }
  window.addEventListener('resize', hbarSync);
  if (window.ResizeObserver) new ResizeObserver(hbarSync).observe(srowsEl);
