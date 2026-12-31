  // ---- The page's other buttons, for the chat bar (update 96, 30 Dec 2026): files, sending, sharing, scenarios, plans, view.
  // Same steps as the buttons. What reaches other people, replaces or deletes waits for the person's own press on Confirm
  // (yes(question, button)), so nothing written in a file or a sheet can do it. Not in window.eden: only the chat bar has them.
  // file(name): a file the person added to the chat. leave(url): opened after the answer.
  // delete a scenario (its x on the line, or the chat bar): any but the last one; the one shown gives way to its neighbour
  window.__msDelete = function (id) {
    var L = MS.list.filter(function (m) { return !m.offer; }), i = L.map(function (m) { return m.id; }).indexOf(id), save = function () { return window.__edenFlush ? window.__edenFlush() : Promise.resolve(); };
    if (window.__edenRole === 'viewer') return Promise.reject(new Error('Viewers cannot change the plan.'));
    if (i < 0) return Promise.resolve(); if (L.length < 2) return Promise.reject(new Error('The last scenario cannot be deleted.'));
    if (tabsBusy || edenWriting || suggesting) return Promise.reject(new Error('The plan is still being worked on. Try again in a moment.'));
    var to = (L[i - 1] || L[i + 1]).id;
    return save().then(function () { return id === MS.active ? new Promise(function (ok) { msShow(to, ok); }) : null; }).then(function () { return msDrop(id); }).then(msSave).then(save).then(function () { if (progSheet && progSheet.id && progSheet.fmt) pushToProg(); });
  };
  window.__edenPage = function (yes, file, leave) {
    function no(t) { throw new Error(t); }
    function plans() { return window.__edenPlans || no('This works on edenstardust.com.'); }
    function careers() { return window.__edenCareersDo || no('This works on edenstardust.com.'); }
    function low(v) { return String(v == null ? '' : v).trim().toLowerCase(); }
    function named(m) { return m.label || (m.id === 'm0' ? 'Start' : ''); }
    function saved() { return window.__edenFlush ? window.__edenFlush() : Promise.resolve(); }
    function scenario(q) {
      if (tabsBusy) no('The program is still loading. Try again in a moment.');
      var hit = MS.list.filter(function (m) { return low(named(m)) === low(q); }), all = MS.list.map(named).join(', ');
      if (hit.length !== 1) no((hit.length ? 'More than one scenario is called "' : 'No scenario "') + q + '". Scenarios: ' + all);
      return hit[0];
    }
    function show(id) { return id === MS.active ? Promise.resolve() : saved().then(function () { return new Promise(function (ok) { msShow(id, ok); }); }).then(msSave); }
    function plan(q) {
      return plans().list().then(function (L) {
        var hit = L.filter(function (p) { return low(p.title) === low(q); }); if (!hit.length) hit = L.filter(function (p) { return low(q) && low(p.title).indexOf(low(q)) >= 0; });
        if (hit.length !== 1) no((hit.length ? 'More than one plan matches "' : 'No plan "') + q + '". Plans: ' + (hit.length ? hit : L).map(function (p) { return p.title; }).join(', '));
        return hit[0];
      });
    }
    function mail(v) { v = String(v || '').trim(); if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) no('A full email address is needed.'); return v; }
    function rank(v) { v = low(v) || 'editor'; if (v !== 'editor' && v !== 'viewer') no('The rank is editor or viewer.'); return v; }
    function sharing(e) { var m = String(e && e.message || e); no(/owner/.test(m) ? 'That is the owner of this plan.' : /not allowed/.test(m) ? 'This account may not do that on this plan. Only the owner changes or removes people.' : 'It did not work: ' + m); }
    function linked() { if (!progSheet || !progSheet.id) no('This plan has no linked program yet. The button Linked program makes one.'); }
    function files(what) {
      var pic = function () { return makeLayoutPicture().then(function (b) { return { name: fileBase() + ' - layout.jpg', blob: b }; }); }, xls = function () { return makeProgramXlsx().then(function (b) { return { name: fileBase() + ' - program.xlsx', blob: b }; }); };
      return Promise.all(what === 'picture' ? [pic()] : what === 'program' ? [xls()] : [pic(), xls()]);
    }
    function small(p) {   // a picture of an email, made smaller for Claude
      return new Promise(function (ok) {
        var im = new Image(); im.onerror = function () { ok(''); }; im.onload = function () {
          var k = Math.min(1, 1568 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k));
          var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height); ok(c.toDataURL('image/jpeg', .85).split(',')[1]);
        }; im.src = 'data:' + p.type + ';base64,' + String(p.data || '').replace(/-/g, '+').replace(/_/g, '/');
      });
    }
    var C = {
      // files
      uploadLayout: function (name) {
        var f = file(name); if (!/[.]pdf$/i.test(f.name)) no('A floor plan is read from a PDF. A picture or another file cannot be read as a floor plan.');
        return (LAYOUT && LAYOUT.img ? yes('Replace the floor plan with ' + f.name + '? The seating in every scenario starts again.', 'Replace') : Promise.resolve()).then(function () { return upLayout(f); }).then(function (r) {
          if (!r || r.error) no((r && r.error) || 'The layout could not be read.');
          try { sessionStorage.setItem('eden-chat-note', JSON.stringify([window.__edenPlanId || '', 'The new floor plan is in: ' + r.seats + ' seats.'])); } catch (e) {}
          return { did: 'The floor plan ' + f.name + ' is in, the page opens again now', seats: r.seats };
        });
      },
      uploadProgram: function (name) {
        var f = file(name); if (!/[.](xlsx|xlsm|xls|csv|txt)$/i.test(f.name)) no('A program is an Excel or CSV file.');
        var full = teamIds.some(function (t) { return !store.deleted[t]; });
        return (full ? yes('Add the teams of ' + f.name + ' to this plan? Everyone is seated again. A file with several tabs fills a scenario for each tab.', 'Add') : Promise.resolve()).then(function () {
          showErr(''); progNote(''); return upProgram(f);
        }).then(function () { return suggestDone; }).then(saved).then(function () {
          var t = document.getElementById('prognote').textContent, m = document.getElementById('messymsg'), e = document.getElementById('saveerr');
          if (m && !m.hidden) no(m.textContent.trim().slice(0, 300)); if (e && !e.hidden && e.textContent.trim()) no(e.textContent.trim().slice(0, 300));
          return window.eden.report().then(function (r) { r.did = [t || 'The file was read']; return r; });
        });
      },
      fromDrive: function (what) {
        var k = low(what) === 'layout' ? 'layout' : 'program'; if (!onSite()) no('Google Drive works on edenstardust.com.');
        return yes('Choose the ' + (k === 'layout' ? 'floor plan' : 'program') + ' from Google Drive.' + (k === 'layout' && LAYOUT && LAYOUT.img ? ' It replaces the floor plan, and the seating starts again.' : ''), 'Choose').then(function () { pickFromDrive(k, false); return { did: 'The Google Drive window is open. The person chooses the file there; the page then reads it by itself.' }; });
      },
      // the linked program
      writeSheet: function () {
        linked(); return yes('Write this plan into the linked program? What is in the sheet will be changed.', 'Write').then(function () { return writeEden(true); }).then(function (r) { if (!r) no('There is no program to write yet.'); return { did: 'The linked program is updated', tabs: r.tabs, rows: r.rows }; }, function (e) { throw e instanceof Error ? e : new Error(progWhy(e)); });
      },
      openSheet: function () { linked(); return yes('The linked program opens in a new tab.', 'Open').then(function () { document.getElementById('progtab').click(); return { did: 'Opened the linked program' }; }); },
      // sending
      send: function (what, where) {
        what = low(what) || 'both'; where = low(where) || 'computer';
        if (['picture', 'program', 'both'].indexOf(what) < 0) no('Send "picture", "program" (Excel) or "both".');
        if (!LAYOUT || !LAYOUT.img) no('There is no floor plan yet.');
        var kind = what === 'picture' ? 'layout' : 'program', words = { picture: 'the layout picture', program: 'the program (Excel)', both: 'the layout picture and the program (Excel)' }[what];
        if (where === 'computer') return files(what).then(function (L) { return L.reduce(function (p, f) { return p.then(function () { return downloadFile(f.name, f.blob); }); }, Promise.resolve()).then(function () { return { did: 'Downloaded to this computer', files: L.map(function (f) { return f.name; }) }; }); });
        // Google Drive = the person's own Eden folder: known, so nothing is asked (update 108). Another folder only when they say so
        if (where === 'drive') return files(what).then(function (L) {
          return L.reduce(function (p, f) {
            return p.then(function (out) { return new Promise(function (ok, bad) { var fr = new FileReader(); fr.onerror = bad; fr.onload = function () { ok(String(fr.result).split(',')[1]); }; fr.readAsDataURL(f.blob); }).then(function (d) { return sheetsCall('keep', { name: f.name, data: d }); }).then(function (r) { out.push({ file: f.name, link: r.url, replaced: !!r.replaced }); out.folder = r.folder; return out; }); });
          }, Promise.resolve([]));
        }).then(function (out) { return { did: 'Saved in the person\u2019s Eden folder on Google Drive', files: out, folder: out.folder }; }, function (e) {
          var k = e && e.error; if (!k && e instanceof Error) throw e; no(k === 'plan' ? 'Only the owner of the plan has it in the Eden folder. send(what, "other folder") lets them choose a folder.' : k === 'nova' ? 'The Eden folder is part of the Nova subscription.' : k === 'nosite' ? 'This works on edenstardust.com.' : 'Google Drive did not answer. Try again.');
        });
        if (where !== 'other folder' && where !== 'apps') no('Send to "computer", "drive", "other folder" or "apps".');
        if (!onSite()) no('This works on edenstardust.com.');
        if (where === 'apps') {
          if (what === 'program') no('Apps take "picture" or "both".');
          return yes('Send ' + words + ' with WhatsApp, Mail or another app?', 'Send').then(function () { saveDest(kind, { to: 'app', folder: destOf(kind).folder || null }); sendNow(kind); return { did: 'The share menu opens. The person picks the app and who gets it there.' }; });
        }
        var to = destOf(kind).folder || lastFolder();
        if (!to) return yes('Choose the Google Drive folder for ' + words + '.', 'Choose').then(function () { pickFolder(kind, what !== 'program'); return { did: 'The Google Drive window is open. ' + (what === 'program' ? 'Once a folder is chosen, ask again.' : 'The files are saved in the folder the person chooses there.') }; });
        return yes('Save ' + words + ' in the Google Drive folder "' + to.name + '"?', 'Save').then(function () {
          saveDest(kind, { to: 'drive', folder: to }); window.__driveWarm(kind); return files(what);
        }).then(function (L) { L.forEach(function (f) { window.__driveSave(f.name, f.blob, kind); }); return { did: 'Saving to Google Drive has started. The page says when it is done.', folder: to.name, files: L.map(function (f) { return f.name; }) }; });
      },
      sendPdf: function (email) {
        var to = email == null || email === '' ? '' : mail(email);
        return (to ? yes('Share the floor plan (PDF) with ' + to + '? Google emails them a link.', 'Share') : Promise.resolve()).then(function () { return window.eden.floorPlanPdf(to); });
      },
      // sharing
      sharedWith: function () { return plans().people().catch(sharing); },
      share: function (email, role) { email = mail(email); role = rank(role); plans(); return yes('Share this plan with ' + email + ' as ' + role + (role === 'editor' ? ' (can change it)' : ' (can only look)') + '? They get an email with a link.', 'Share').then(function () { return plans().share(email, role).catch(sharing); }).then(function (r) {
        return plans().people().then(function (L) { var x = L.filter(function (y) { return low(y.email) === low(email); })[0]; return { did: 'Shared with ' + email, rank: x ? x.role : role, emailed: !!(r && r.mailed) }; }, function () { return { did: 'Shared with ' + email, emailed: !!(r && r.mailed) }; }); }); },
      changeRank: function (email, role) { return member(email).then(function (e) { role = rank(role); return yes('Make ' + e + ' ' + (role === 'editor' ? 'an editor (can change the plan)?' : 'a viewer (can only look)?'), 'Change').then(function () { return plans().role(e, role).catch(sharing); }).then(function () { return { did: e + ' is now ' + role }; }); }); },
      stopSharing: function (email) { return member(email).then(function (e) { return yes('Stop sharing this plan with ' + e + '?', 'Stop sharing').then(function () { return plans().unshare(e).catch(sharing); }).then(function () { return { did: 'No longer shared with ' + e }; }); }); },
      // scenarios
      openScenario: function (name) { var m = scenario(name); return show(m.id).then(function () { return window.eden.report(); }).then(function (r) { r.did = ['Opened ' + named(m)]; return r; }); },
      renameScenario: function (name, to) { var m = scenario(name), v = String(to || '').replace(/\s+/g, ' ').trim().slice(0, 60), old = named(m); if (!v) no('Give the new name.'); if (MS.list.some(function (x) { return x !== m && low(named(x)) === low(v); })) no('There is already a scenario "' + v + '".'); m.label = v; msRender(); return msSave().then(function () { return { did: 'Renamed ' + old + ' to ' + v }; }); },
      deleteScenario: function (name) {
        var m = scenario(name), n = named(m); if (MS.list.filter(function (x) { return !x.offer; }).length < 2) no('The last scenario cannot be deleted.');
        return yes('Delete the scenario "' + n + '"? This cannot be undone.', 'Delete').then(function () { return window.__msDelete(m.id); }).then(function () { return { did: 'Deleted the scenario ' + n, shown: named(MS.list.filter(function (x) { return x.id === MS.active; })[0] || {}) }; });
      },
      // plans
      plans: function () { return plans().list().then(function (L) { return L.map(function (p) { return { title: p.title, seats: p.seats, changed: p.updated_at, open: p.id === window.__edenPlanId }; }); }); },
      openPlan: function (title) { return plan(title).then(function (p) { if (p.id === window.__edenPlanId) return { did: 'This plan is already open' }; leave('plan.html?id=' + encodeURIComponent(p.id)); return { did: p.title + ' opens after your answer' }; }); },
      newPlan: function () { return plans().create().then(function (id) { leave('plan.html?id=' + encodeURIComponent(id)); return { did: 'A new, empty plan is made. It opens after your answer; the floor plan (PDF) is added there.' }; }); },
      renamePlan: function (title) { var v = String(title || '').replace(/\s+/g, ' ').trim().slice(0, 120); if (!v) no('Give the new title.'); saveTitle(v); return saved().then(function () { return { did: 'The plan is now called ' + v }; }); },
      deleteProgram: function () { return yes('Delete the whole program (every team) of this scenario?', 'Delete').then(function () { wipeProgram(); syncAdded(); paint(); relayout(); return saved(); }).then(function () { return window.eden.report(); }).then(function (r) { r.did = ['Deleted the whole program. The curved arrow (Undo) brings it back.']; return r; }); },
      deletePlan: function () {
        var P = plans(), mine = window.__edenRole === 'owner', t = titleVal || ltitle.dataset.def;
        return yes(mine ? 'Delete the plan "' + t + '" for you and everyone it is shared with? This cannot be undone.' : 'Remove the plan "' + t + '" from your list? Everyone else keeps it.', mine ? 'Delete' : 'Remove').then(saved).then(function () { return P.remove(); }).then(function () { leave('/'); return { did: mine ? 'The plan is deleted' : 'The plan is off the list' }; });
      },
      // the careers page (19zc-main-careers.js)
      careers: function () { return careers().state().then(function (s) { return s.url ? careers().show(s) : { page: 'none linked yet' }; }); },
      careersLink: function (url, city) { return careers().link(url, city); },
      careersCheck: function (again) { return careers().check(again === true || low(again) === 'again'); },
      careersTeam: function (job, team) { return careers().team(job, team); },
      careersOff: function () { return yes('Stop checking the careers page? The scenarios stay.', 'Stop').then(careers().off); },
      // the emails the person sent to Eden from their own address (update 107); the server proves who sent them
      email: function () {
        var sb = window.__edenSb; if (!sb) no('This works on edenstardust.com.');
        return saved().then(function () { return sb.auth.getSession(); }).then(function (r) {
          var s = r && r.data && r.data.session; if (!s) no('Sign in again first.');
          return fetch(sb.supabaseUrl + '/functions/v1/post', { method: 'POST', headers: { Authorization: 'Bearer ' + s.access_token, apikey: sb.supabaseKey, 'Content-Type': 'application/json' }, body: '{}' });
        }).then(function (r) { return r.json().then(function (j) { if (!r.ok) no(j.error === 'signin' ? 'Sign in again first.' : j.error === 'nova' ? 'Email to Eden is part of the Nova subscription.' : 'The mailbox did not answer. Try again in a minute.'); return j; }); }).then(function (j) {
          return Promise.all(j.emails.map(function (m) {
            return Promise.all((m.pics || []).map(small)).then(function (P) { m.pics = P.filter(Boolean).map(function (d) { return { jpeg: d }; }); if (!m.pics.length) delete m.pics; return m; });
          })).then(function () { return j.emails.length ? j : { from: j.from, emails: [], note: 'No email from ' + j.from + ' to eden@edenstardust.com in the last 14 days. Only emails sent from that address are read here.' }; });
        });
      },
      setStatus: function (who, status, date, back) { return window.eden.setStatus(who, status, date, back); },   // no new scenario: it is true in all of them
      noteMistake: function (what) { if (!String(what || '').trim()) no('Say what is wrong.'); return window.__edenNoted(what).then(function (ok) { if (!ok) no('It could not be passed on.'); return { did: 'Passed on to the people who teach Eden to read floor plans' }; }); },
      // the view: nothing is changed
      zoom: function (n) { var b = document.getElementById(low(n) === 'fit' || +n === 1 ? 'z1' : +n === 2 ? 'z2' : +n === 3 ? 'z3' : '') || no('Zoom is "fit", 2 or 3.'); b.click(); return Promise.resolve({ did: 'Zoom ' + b.textContent }); },
      flags: function (on) { on = on !== false && low(on) !== 'off' && low(on) !== 'hide'; var b = document.getElementById('flagtog'); if (b.disabled) no('This plan has no flags.'); if (flagsShown() !== on) b.click(); return Promise.resolve({ did: 'Flags are ' + (on ? 'shown' : 'hidden') }); },
      show: function (what) {
        var w = low(what), s = { 'free seats': 'free', 'available seats': 'free', 'used seats': 'used', 'all seats': 'total' }[w], r = w.match(/^(?:room\s*)?r\s*(\d+)$/), T = null;
        if (r && !ROOMS.some(function (o) { return o.n === 'R' + r[1]; })) no('No room R' + r[1] + '.');
        if (w && w !== 'nothing' && !s && !r) T = window.__edenTeam(what);
        Object.keys(SHADED).forEach(function (t) { shade(t, false); });
        ROOM_SEL = r ? 'R' + r[1] : null; roomHi(ROOM_SEL); document.querySelectorAll('#summ .rchip').forEach(function (x) { x.setAttribute('aria-pressed', x.dataset.room === ROOM_SEL ? 'true' : 'false'); });
        TYHI = s ? { t: 'all', k: s } : null; paintTyHi(); if (T) shade(T.id, true);
        return Promise.resolve({ did: T || r || s ? 'Marked on the plan: ' + (T ? T.name : r ? ROOM_SEL : w) : 'Nothing is marked now' });
      }
    };
    function member(email) { email = mail(email); return plans().people().catch(sharing).then(function (L) { var x = L.filter(function (y) { return low(y.email) === low(email); })[0]; if (!x) no('The plan is not shared with ' + email + '.'); if (x.role === 'owner') no('That is the owner of this plan.'); return x.email; }); }
    return C;
  };
