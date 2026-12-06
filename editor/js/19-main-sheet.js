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
    sheetBtn.dataset.tip = on ? 'program from “' + sheetMeta.name + '” · change or unlink' : 'optional: read your own Google Sheet into Eden’s table';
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
    batch(function () {
      res.teams.forEach(function (g, gi) {
        var n = Math.max(g.people.length, g.seats), t = null;
        nSeats += n; nPeople += g.people.length;
        var key = (g.name || '').toLowerCase();
        prev.concat(addedIds()).forEach(function (x) { if (!t && !seen[x] && store.added[x] && !store.deleted[x] && (store.teams[x] || '').toLowerCase() === key) t = x; });
        if (!t) { t = 'a' + Date.now().toString(36) + gi; saveAdded(t, { order: Date.now() + gi }); if (g.name) save('teams', t, g.name); nNew++; }
        seen[t] = true;
        if (window.__setLink) window.__setLink(t, g.link);
        var oldN = +(store.need[t] || 0);
        save('need', t, String(n));
        for (var i = 0; i < Math.max(n, oldN); i++) {
          var id = t + '-' + (i + 1), nm = i < n ? (g.people[i] || '') : '', ty = i < n && g.types ? (g.types[i] || '') : '';
          if ((store.names[id] || '') !== cap(nm)) save('names', id, nm);
          if (window.__writePinfo) { var iv = i < n && g.info ? g.info[i] : null; window.__writePinfo(id, iv && iv.some(Boolean) ? iv : null); }
          if ((store.ptype[id] || '') !== ty) { pushStep([['ptype', id, store.ptype[id] || null]]); writePtype(id, ty || null); }
        }
        if ((store.flags[t] || '') !== (g.flag || '')) save('flags', t, g.flag || '');
      });
      prev.forEach(function (t) { if (!seen[t] && store.added[t] && !store.deleted[t]) { shade(t, false); saveDeleted(t, true); nGone++; } });
      syncAdded(); paint(); relayout();
      suggest();
    });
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
  function loadTabs(tabs, fname, sheet) {
    if (tabsBusy) return Promise.resolve();
    tabsBusy = true;
    var back = MS.active, ids = msForTabs(tabs.map(function (t) { return t.name; })), map = {}, p = Promise.resolve();
    var sm = sheet ? sheetMeta : null, prevTabs = (sm && sm.tabs) || {};
    msSave().catch(function () {});
    progNote('Reading ' + tabs.length + ' tabs into milestones…');
    tabs.forEach(function (tab, i) {
      p = p.then(function () { return new Promise(function (ok) { msShow(ids[i], ok); }); }).then(function () {
        // a sheet linked before it was read by tabs (no tabs map yet): the teams it made are this tab's to update or remove
        if (sheet) map[ids[i]] = syncProgram(tab.res, tab.name, '', { prev: prevTabs[ids[i]] || (sm && !sm.tabs ? sm.teams || [] : []) });
        else addProgram(tab.res, fname, '');
        return suggestDone;   // the tab's teams are seated before the next milestone opens
      });
    });
    // every tab's whole program is saved before the load is called done (on the website the saves are queued)
    return p.then(function () { if (!window.__edenFlush) return; progNote('Saving ' + tabs.length + ' milestones…'); return window.__edenFlush(); })
      .then(function () { return new Promise(function (ok) { if (MS.active === back) ok(); else msShow(back, ok); }); }).then(function () {
      msSave().catch(function () {});
      if (sm) saveSheetMeta({ id: sm.id, name: sm.name, url: sm.url || '', teams: [], tabs: map, at: new Date().toISOString() });
      progNote(tabs.length + ' tabs → ' + tabs.length + ' milestones: ' + tabs.map(function (t) { return t.name; }).join(', ') + ' · from ' + fname + '.');
      tabsBusy = false;
    }, function () { tabsBusy = false; showErr('Could not load every tab. Try again.'); });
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
    return e.error === 'noeden' ? 'The Eden’s table is not switched on yet: the site\u2019s Google account is not connected.'
      : e.error === 'nosheet' ? 'No Eden’s table for this layout yet.' : e.error === 'nosite' ? 'The Eden’s table works on edenstardust.com.'
      : 'Could not reach Eden’s table. Try again.';
  }
  function seatList() { return ((LAYOUT && LAYOUT.desks) || []).map(function (_, i) { var d = deskBy[String(i + 1)]; return [i + 1, d ? autoType(d) : 'OS']; }); }
  function saveProg() { if (db && progSheet) db.collection('meta').doc('progsheet').set(progSheet).then(function () {}, function () {}); }
  function makeProg() {
    if (progBusy) return progBusy;
    var lv = (LAYOUT && LAYOUT.v) || 0, seats = seatList();
    progBusy = sheetsCall('make', { seats: seats, title: titleVal || (LAYOUT && LAYOUT.heading) || 'Layout' }).then(function (r) {
      progSheet = { id: r.id, url: r.url, lv: lv, plan: window.__edenPlanId || '', teams: [], at: new Date().toISOString() }; saveProg();
      progNote('Eden’s table made: ' + seats.length + ' seats, numbered as on the layout · shared with you by email.');
      progBusy = null;
      // the server checks the sheet against the saved link: read it back only once that link is saved
      return (window.__edenFlush ? window.__edenFlush() : Promise.resolve()).then(refreshProg);
    }, function (e) { progBusy = null; throw e; });
    return progBusy;
  }
  function refreshProg() {
    if (!progSheet || !progSheet.id) return makeProg();
    return sheetsCall('read', { id: progSheet.id }).then(function (res) {
      if (!res.teams || !res.teams.length) { progNote('Eden’s table: ' + res.seats + ' seats · no names or teams yet. Fill it in, then press Refresh.'); return; }
      var ids = syncProgram(res, 'Eden’s table', '', { prev: progSheet.teams || [] }) || [];
      batch(function () { res.teams.forEach(function (g, gi) { var t = ids[gi]; if (!t) return; (g.seatNo || []).forEach(function (n, i) { var id = t + '-' + (i + 1); if ((store.pseat[id] || '') !== String(n)) writePseat(id, n); }); }); });
      progSheet.teams = ids; progSheet.read = progSheet.filled = new Date().toISOString(); saveProg();
      relayout(); suggest();
      progNote('Eden’s table read: ' + res.teams.length + ' teams · ' + res.people + ' people · ' + res.seats + ' seats.');
    });
  }
  // after the user's own sheet was read (Upload G.sheet): the seating goes into the program table, by seat number
  function pushToProg(add) {
    if (!progSheet || !progSheet.id) return Promise.resolve(null);
    return suggestDone.then(function () {
      var bySeat = {};
      document.querySelectorAll('#srows tbody.grp:not(.gone) tr.m').forEach(function (r) {
        if (r.classList.contains('unused') || r.classList.contains('pgone')) return;
        var n = deskOfRow(r), t = r.closest('tbody.grp') && r.closest('tbody.grp').dataset.t; if (!n) return;
        bySeat[n] = [cap(store.names[r.dataset.s] || ''), '', '', store.teams[t] || '', '', '', ''];
      });
      return sheetsCall('fill', { id: progSheet.id, bySeat: bySeat });
    }).then(function (r) { if (!r) return; progSheet.filled = new Date().toISOString(); saveProg(); var p = document.getElementById('prognote'), m = 'Eden’s table updated: ' + r.written + ' seats written.'; progNote(add && p && p.textContent ? p.textContent + ' ' + m : m); }, function (e) { showErr(progWhy(e)); });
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
        progNote('Eden’s table: your own copy was made (from the shared plan) \u00b7 shared with you by email.');
      }, function () {});
      return;
    }
    if (progSheet && progSheet.id && !progSheet.plan && me) { progSheet.plan = me; saveProg(); }   // sheets made before 2 Dec 2026 (evening)
    if ((progSheet && progSheet.id && progSheet.lv === LAYOUT.v) || progTried[LAYOUT.v]) return;
    progTried[LAYOUT.v] = 1;
    makeProg().catch(function () {});
  }
  var edenState = null;   // { connected, secret, master } from the server
  function paintProgBtn() { var b = document.getElementById('progtab'); if (!b) return; var c = edenState && edenState.master && edenState.secret && !edenState.connected; b.textContent = c ? 'Connect eden@' : 'Eden’s table'; b.title = c ? 'Connect the site\u2019s Google account (eden@edenstardust.com) once' : ''; }
  window.__progLabel = function () { return edenState && edenState.master && edenState.secret && !edenState.connected ? 'Connect eden@' : 'Eden’s table'; };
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
          progNote('eden@edenstardust.com connected. Making Eden’s table\u2026');
          return makeProg().then(function () { progNote('Eden’s table ready: press Eden’s table to open it.'); });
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
      if (!st.secret) { showErr('Eden’s table: the Google client secret is not on the server yet (GOOGLE_CLIENT_SECRET).'); return; }
      if (!window.confirm('Connect the site\u2019s Google account now? Sign in as eden@edenstardust.com in the next window.')) return;
      connectEden().then(function () { progNote('eden@edenstardust.com connected. Making Eden’s table\u2026'); progTried = {}; return makeProg(); })
        .then(function () { if (progSheet && progSheet.url) window.open(progSheet.url, '_blank', 'noopener'); }, function (e) { showErr('Not connected: ' + ((e && (e.why || e.error)) || 'try again') + (e && e.email ? ' (signed in as ' + e.email + ')' : '')); });
    }, function () { showErr(progWhy(er)); });
  }
  function busy(b, on) { if (b) { b.setAttribute('aria-busy', on ? 'true' : 'false'); b.disabled = !!on; } }
  document.getElementById('summ').addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('#progtab, #progref'); if (!b) return;
    e.preventDefault();
    if (b.id === 'progtab') {
      if (edenState && edenState.master && edenState.secret && !edenState.connected) { connectNow(b); return; }
      // Eden’s table shows the program the seating is made from (the user 6 Dec 2026): a program uploaded before the
      // table took uploads (never written into it) is written in first, then the table opens
      var hasProg = teamIds.some(function (t) { return !store.deleted[t]; });
      if (progSheet && progSheet.url && hasProg && !progSheet.filled) {
        var w0 = window.open('', '_blank'); busy(b, true);
        pushToProg().then(function () { busy(b, false); if (w0) w0.location = progSheet.url; }, function () { busy(b, false); if (w0) w0.location = progSheet.url; });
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
  function freeRows(claim) {
    document.querySelectorAll('#srows tbody.grp tr.m').forEach(function (r) { if (!r.draggable) r.draggable = true; var c = r.children[0]; if (c && !c.querySelector('.grip')) c.insertAdjacentHTML('afterbegin', '<span class="grip" title="Drag to another team" aria-hidden="true">\u283f</span>'); });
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
      for (var i = 0; i < nC; i++) o += '<td' + (i === iSeat || i === iTy ? ' class="num"' : '') + '>' + (i === iSeat ? n : i === iTy ? autoType(d) : kOf[i] ? '<input class="fsin" data-seat="' + n + '" data-k="' + kOf[i] + '" aria-label="' + kOf[i] + ' of seat ' + n + '">' : '') + '</td>';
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
  // Push to sheet (the user 2 Dec 2026): PROGRAM as it is now goes into the program table, by seat number, after a yes
  function pinfoOf(id, name) { var c = store.pcols || [], k = c.findIndex(function (x) { return String(x).trim().toLowerCase() === name; }), v = store.pinfo[id] || []; return k >= 0 ? (v[k] || '') : ''; }
  document.getElementById('pushsheet').addEventListener('click', function () {
    if (!progSheet || !progSheet.id) { showErr(progWhy({ error: onSite() ? 'nosheet' : 'nosite' })); return; }
    if (!window.confirm('Are you sure? It will change the values in the sheet.')) return;
    var b = this, bySeat = {};
    document.querySelectorAll('#srows tbody.grp:not(.gone) tr.m').forEach(function (r) {
      if (r.classList.contains('unused') || r.classList.contains('pgone')) return;
      var n = deskOfRow(r), g = r.closest('tbody.grp'), t = g && g.dataset.t, id = r.dataset.s; if (!n) return;
      bySeat[n] = [cap(store.names[id] || ''), pinfoOf(id, 'department'), pinfoOf(id, 'sub department'), cap(store.teams[t] || ''), '', pinfoOf(id, 'level'), (store.flags && '') || ''];
    });
    Object.keys(seatInfo).forEach(function (n) { if (bySeat[n]) return; var v = seatInfo[n]; bySeat[n] = [v.name || '', v.dep || '', v.sub || '', '', '', v.level || '', v.link || '']; });
    busy(b, true);
    sheetsCall('fill', { id: progSheet.id, bySeat: bySeat }).then(function (r) { busy(b, false); progSheet.filled = new Date().toISOString(); saveProg(); progNote('Pushed to Eden’s table: ' + r.written + ' seats written.'); }, function (e) { busy(b, false); showErr(progWhy(e)); });
  });

  // drag a person to another team (the user 2 Dec 2026): the person joins that team (department / sub department /
  // team) and keeps their seat; seats move only by dragging on the plan or in the program table
  var dragRow = null;
  var srowsEl = document.getElementById('srows');
  srowsEl.addEventListener('dragstart', function (e) {
    var r = e.target.closest && e.target.closest('tr.m, tr.fs'); if (!r || r.classList.contains('unused')) return;
    dragRow = r; try { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', r.dataset.s); } catch (x) {}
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
      // into B: one more seat needed, the person's name, type, columns and seat
      save('need', B, String(nB + 1));
      save('names', nid, carry.name);
      if (carry.ty) writePtype(nid, carry.ty);
      if (carry.info) writePinfo(nid, carry.info);
      if (seat) writePseat(nid, seat);
      // out of A: the people after them move up one place, A needs one seat less
      for (var k = i; k < rowsA.length - 1; k++) {
        var a = rowsA[k].dataset.s, b = rowsA[k + 1].dataset.s;
        save('names', a, store.names[b] || '');
        writePtype(a, store.ptype[b] || null);
        writePinfo(a, store.pinfo[b] || null);
        writePseat(a, store.pseat[b] || null);
      }
      var last = rowsA[rowsA.length - 1].dataset.s;
      save('names', last, ''); writePtype(last, null); writePinfo(last, null); writePseat(last, null);
      save('need', A, String(Math.max(0, nA - 1)));
    });
    relayout();
    progNote(cap(carry.name || 'The person') + ' moved to ' + (cap(store.teams[B] || '') || 'the other team') + (seat ? ', still at seat ' + seat : '') + '. Push to sheet to update Eden’s table.');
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
    progNote((cap(v.name || '') || 'Seat ' + seat) + ' joined ' + (cap(store.teams[B] || '') || 'the team') + ' at seat ' + seat + '. Push to sheet to update Eden’s table.');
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
