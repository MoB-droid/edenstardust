  // ---- Status, Date and Return date (update 110, 31 Dec 2026, the user): on leave, long vacation, retiring, moving, team
  // shift. They are columns of the linked program and go with the person (store.pinfo / pcols), like Sub Department and Team.
  // Whether somebody holds no seat in the scenario shown is worked out on the server (brain op "status"), by the scenario's
  // name; the page keeps the answers by what is written (status, dates), so they stay right when rows change places.
  var ST_COLS = ['Status', 'Date', 'Return date'], ST_WORDS = ['On leave', 'Long vacation', 'Retiring', 'Moving', 'Team shift'];
  var AW = { sig: '', at: '', map: {}, run: null };
  function stIdx(cols) { if (!ST_COLS) return [-1, -1, -1]; return ST_COLS.map(function (c) { for (var i = 0; i < (cols || []).length; i++) if (String(cols[i]).trim().toLowerCase() === c.toLowerCase()) return i; return -1; }); }
  function stGet(v, cols) { return stIdx(cols).map(function (i) { return i >= 0 && v ? String(v[i] || '').trim() : ''; }); }
  // the same row with other status values; cols must have the three columns
  function stPut(v, cols, s) { var x = stIdx(cols), o = cols.map(function (_, i) { return v && v[i] || ''; }); x.forEach(function (i, k) { if (i >= 0) o[i] = s[k] || ''; }); return o.some(Boolean) ? o : null; }
  function stCols(cols) { return (cols || []).concat(ST_COLS.filter(function (c, k) { return stIdx(cols)[k] < 0; })); }
  function stKeys(pinfo, cols) { var K = {}; if (stIdx(cols)[0] >= 0) Object.keys(pinfo).forEach(function (id) { var s = stGet(pinfo[id], cols); if (s[0] && s[1]) K[JSON.stringify(s)] = 1; }); return Object.keys(K).sort(); }
  function isoToday() { var d = new Date(), t = function (n) { return (n < 10 ? '0' : '') + n; }; return d.getFullYear() + '-' + t(d.getMonth() + 1) + '-' + t(d.getDate()); }
  function msLabel(id) { var m = MS.list.filter(function (x) { return x.id === id; })[0]; if (m && m.offer) m = MS.list.filter(function (x) { return x.id === m.of; })[0] || m; return m ? String(m.label || '') : ''; }
  // L = [{ id, label, keys }] → { scenario id: { what is written: { k, status, from, back } } }
  function stAsk(L) {
    if (!window.__edenBrain) return Promise.reject({ code: 'nobrain' });
    return window.__edenBrain('status', JSON.stringify({ raw: {}, more: { today: isoToday(), scenarios: L.map(function (s) { return { id: s.id, label: s.label, people: s.keys.map(function (k) { var v = JSON.parse(k); return { id: k, status: v[0], from: v[1], back: v[2] }; }) }; }) } })).then(function (a) { return a.out; });
  }
  // null = the person holds a seat; else why not
  function awayOf(id) { if (!AW || AW.at !== MS.active || !store.pinfo[id]) return null; var s = stGet(store.pinfo[id], store.pcols); return s[0] ? AW.map[JSON.stringify(s)] || null : null; }
  function awayCheck() {
    if (!AW) return;
    var K = stKeys(store.pinfo, store.pcols), sig = K.length ? JSON.stringify([MS.active, msLabel(MS.active), isoToday(), K]) : ''; if (sig === AW.sig) return;
    AW.sig = sig;
    if (!K.length) { AW.run = null; AW.map = {}; AW.at = MS.active; awayNote(); return; }
    var at = MS.active, was = AW.at === at ? JSON.stringify(AW.map) : '';
    var run = AW.run = stAsk([{ id: at, label: msLabel(at), keys: K }]).then(function (o) {
      if (AW.sig !== sig) return; AW.run = null;   // changed meanwhile: a newer question is on its way
      AW.map = o[at] || {}; AW.at = at; if (JSON.stringify(AW.map) !== was) relayout(); else awayNote();
    }, function () { if (AW.run === run) { AW.run = null; if (window.__edenBrain) showErr('Status and dates could not be read: the server did not answer. Open the scenario again to retry.'); } });
  }
  window.__awayCheck = awayCheck;
  // resolves when it is known who holds a seat here (Generate, the commands and the sheet wait for it)
  function awayDone() { awayCheck(); return AW.run ? AW.run.then(awayDone) : Promise.resolve(); }
  function awayRows(t) { return [].slice.call(document.querySelectorAll('#srows tbody.grp[data-t="' + t + '"] tr.m.away')); }
  function stDay(d) { var p = String(d || '').split('-'); return p.length === 3 ? +p[2] + ' ' + ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][p[1] - 1] + ' ' + p[0] : ''; }
  function awaySay(a) { return a.status + (a.back ? ', back ' + stDay(a.back) : a.k === 'place' ? ', needs a new place' : ''); }
  // the line under the totals: who holds no seat in this scenario, and who needs a new place
  function awayNote() {
    var m = document.getElementById('awaymsg'), at = document.getElementById('linkmsg'); if (!at) return;
    if (!m) { m = document.createElement('p'); m.id = 'awaymsg'; m.hidden = true; at.insertAdjacentElement('afterend', m); }
    var G = { away: [], place: [] };
    document.querySelectorAll('#srows tbody.grp:not(.gone) tr.m.away').forEach(function (r) { var a = awayOf(r.dataset.s); if (a) G[a.k].push((personName(r.dataset.s) || 'Someone of ' + (cap(store.teams[r.parentNode.dataset.t] || '') || 'a team')) + ' (' + a.status + (a.back ? ', back ' + stDay(a.back) : '') + ')'); });
    var say = function (t, L) { return L.length ? t + L.slice(0, 6).join(', ') + (L.length > 6 ? ' and ' + (L.length - 6) + ' more' : '') + '.' : ''; };
    m.textContent = [say('No seat in this scenario: ', G.away), say('Need a new place: ', G.place)].filter(Boolean).join(' '); m.hidden = !m.textContent;
  }
  // a person who was to move got a new place (another team, or a seat by hand): Moving / Team shift is done in this scenario
  function placed(p) { var s = p.info ? stGet(p.info, store.pcols) : ['']; if (/^(moving|team shift)$/i.test(s[0])) p.info = stPut(p.info, store.pcols, ['', '', '']); return p; }

  // write a status: the person (or a whole team) in every scenario where they are, and in the linked program. No Undo step: "none" clears it.
  // who = { name, team, ids: rows of the scenario shown, all: the whole team }; s = [status, date, return date]
  function writeStatus(who, s) {
    var done = [], low = function (v) { return cap(String(v || '')).trim().toLowerCase(); }, stay = /^(moving|team shift)$/i.test(s[0]);
    if (stIdx(store.pcols).indexOf(-1) >= 0) writePinfo('_cols', stCols(store.pcols));
    who.ids.forEach(function (id) { writePinfo(id, stPut(store.pinfo[id], store.pcols, s)); }); done.push(MS.active);
    var others = MS.wrapped && MS.wrapped.__raw ? MS.list.filter(function (m) { return m.id !== MS.active && !m.offer; }) : [], raw = MS.wrapped && MS.wrapped.__raw;
    return others.reduce(function (p, m) {
      return p.then(function () { return msData(m.id); }).then(function (D) {
        var ids = [], byTeam = [];
        Object.keys(D.added).forEach(function (t) {
          if (D.deleted[t]) return; var same = low(D.teams[t]) === low(who.team);
          for (var i = 1; i <= +(D.need[t] || 0); i++) { var id = t + '-' + i; if (D.gone[id]) continue; if (who.all ? same : who.name && low(D.names[id]) === low(who.name)) (same ? byTeam : ids).push(id); }
        });
        // the same name in the same team; in another team only when it is the only one, and never for a move that is done there
        ids = byTeam.length ? (who.all ? byTeam : byTeam.slice(0, 1)) : ids.length === 1 && !stay ? ids : []; if (!ids.length) return;
        var cols = stCols(D.pcols), W = []; if (cols.length !== D.pcols.length) W.push(raw.collection(msCol('pinfo', m.id)).doc('_cols').set({ c: cols }));
        ids.forEach(function (id) { var v = stPut(D.pinfo[id], cols, s), ref = raw.collection(msCol('pinfo', m.id)).doc(id); W.push(v ? ref.set({ v: v }) : ref.delete()); });
        done.push(m.id); return Promise.all(W);
      });
    }, Promise.resolve()).then(function () { relayout(); return done; });
  }
  // the same in the linked program: only the cells of Status, Date and Return date, so edits made in the sheet stay
  function markSheet(who, s) {
    if (!progSheet || !progSheet.id) return Promise.resolve('');
    if (edenWriting) return edenWriting.then(function () { return markSheet(who, s); }, function () { return markSheet(who, s); });
    return sheetsCall('mark', { id: progSheet.id, name: who.name || '', team: who.team || '', all: !!who.all, seat: who.seat || '', tab: who.name || who.all ? '' : msLabel(MS.active) || 'Start', status: s }).then(function (r) {
      if (r.hash && r.was === progSheet.hash) { progSheet.hash = r.hash; saveProg(); }   // nothing else was edited there
      return r.rows ? 'marked in the linked program (' + r.rows + (r.rows > 1 ? ' rows)' : ' row)') : 'not found in the linked program: the plan has it, writeSheet puts it there';
    }, function () { return 'the linked program did not answer: the plan has it, writeSheet puts it there'; });
  }
