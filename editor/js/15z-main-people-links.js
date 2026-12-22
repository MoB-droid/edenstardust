  // ---- People links (update 69, 22 Dec 2026, the user): "Link to other" on a person's row holds the people of their own
  // team; two linked people get desks next to each other. Who changes places is worked out on the server (brain op
  // "pairs"); this page sends the team's people and desks and writes the answer as their own desks (pseat), in the same
  // Undo step as the change that parted them (the link itself, Generate, a team or a person dragged, furniture moved).
  // Collection plink, per scenario: { person row id: { p: the other's row id } }, kept on both.
  // Opening a plan, or a change made by someone else, only checks and shows the note: nobody is moved.
  var PL = { sig: '', anchor: null, apart: [], timer: 0, run: null, hold: false };
  function plinkOf(id) { var o = store.plink[id]; return o && store.plink[o] === id ? o : null; }
  function writePlink(id, val) {
    if (val) store.plink[id] = String(val); else delete store.plink[id];
    if (db) {
      var ref = db.collection('plink').doc(String(id));
      (val ? ref.set({ p: String(val) }) : ref.delete()).then(function () {}, function () { showErr('Not saved. You may not have edit access to this page.'); });
    } else { try { localStorage.setItem(LS, JSON.stringify(store)); } catch (e) {} }
  }
  // want: { person id: other id or null }, written with both sides kept in step; returns the Undo items
  function plinkSteps(want) {
    var st = [];
    function w(id, v) { if ((store.plink[id] || null) === (v || null)) return; st.push(['plink', id, store.plink[id] || null]); writePlink(id, v); }
    Object.keys(want).forEach(function (a) {
      var b = want[a], o = store.plink[a]; if (o && o !== b && store.plink[o] === a) w(o, null);
      if (b) { o = store.plink[b]; if (o && o !== a && store.plink[o] === b) w(o, null); w(b, a); }
      w(a, b);
    });
    return st;
  }
  function setPlink(a, b) { var q = {}; q[a] = b || null; var st = plinkSteps(q); if (st.length) { pushStep(st); relayout(); } }
  function personName(id) { return cap(store.names[id] || '').trim(); }
  // the list on a person's row; its names are filled in when it is opened (a big team would make a slow table)
  function personLink(r, rows) {
    var id = r.dataset.s, nm = personName(id); if (!nm || r.classList.contains('unused') || r.classList.contains('pgone')) return null;
    var sel = document.createElement('select'), cur = plinkOf(id), full = false;
    sel.className = 'lksel plk'; sel.setAttribute('aria-label', nm + ' sits next to'); sel.title = nm + ' sits next to…'; sel.disabled = window.__edenRole === 'viewer';
    function add(v, t) { var o = document.createElement('option'); o.value = v; o.textContent = t; if (v === (cur || '')) o.selected = true; sel.appendChild(o); }
    add('', '—'); if (cur) add(cur, personName(cur) || 'Seat ' + cur);
    function fill() {
      if (full) return; full = true; sel.textContent = ''; add('', '—');
      rows.filter(function (x) { return x !== r && !x.classList.contains('unused') && !x.classList.contains('pgone') && (personName(x.dataset.s) || x.dataset.s === cur); })
        .map(function (x) { return [x.dataset.s, personName(x.dataset.s) || 'Seat ' + deskOfRow(x)]; }).sort(function (a, b) { return a[1].localeCompare(b[1]); }).forEach(function (o) { add(o[0], o[1]); });
    }
    sel.addEventListener('focus', fill); sel.addEventListener('pointerdown', function (e) { fill(); e.stopPropagation(); });
    sel.addEventListener('click', function (e) { e.stopPropagation(); });
    sel.addEventListener('change', function () { setPlink(id, sel.value); });
    return sel;
  }
  // the teams that have links, as the server takes them: [{ t, people, pairs }]
  function pairTeams() {
    if (!Object.keys(store.plink).length) return [];
    return teamIds.filter(function (t) { return !store.deleted[t]; }).map(function (t) {
      var P = [], on = {}, pairs = [];
      document.querySelectorAll('#srows tbody.grp[data-t="' + t + '"] tr.m').forEach(function (r) {
        if (r.classList.contains('unused') || r.classList.contains('pgone') || !r._desk) return;
        var id = r.dataset.s; on[id] = 1; P.push({ id: id, d: r._desk.dataset.s, kind: rowSingle(id) ? 'S' : rowHidden(id) ? 'H' : '' });
      });
      P.forEach(function (p) { var o = plinkOf(p.id); if (o && on[o] && !pairs.some(function (x) { return x[1] === p.id; })) pairs.push([p.id, o]); });
      return { t: t, people: P, pairs: pairs };
    }).filter(function (x) { return x.pairs.length; });
  }
  function pairDesk(d) {
    var c = ctr(d), a = LAYOUT && Array.isArray(LAYOUT.ang) ? +LAYOUT.ang[d.dataset.s - 1] || 0 : 0;
    return { x: c.x, y: c.y, w: +d.dataset.w, h: +d.dataset.h, a: a, one: isSingleDesk(d) ? 1 : 0, osh: isOshDesk(d) ? 1 : 0 };
  }
  function pairSig(T) { return T.length ? MS.active + JSON.stringify(T) + T.map(function (x) { return x.people.map(function (p) { var d = deskBy[p.d]; return d ? d.dataset.x + ',' + d.dataset.y : ''; }).join(' '); }).join('|') : ''; }
  function pairNote() {
    var m = document.getElementById('linkmsg'); if (!m) return;
    m.textContent = PL.apart.map(function (x) {
      return (personName(x.a) || 'Someone') + ' and ' + (personName(x.b) || 'someone') + (x.why === 'kind' ? ' cannot sit next to each other: they need different kinds of seats.' : x.why === 'again' ? ' are linked but sit apart. Press Generate.' : ' cannot sit next to each other: no two free desks side by side.');
    }).join(' ');
    m.hidden = !PL.apart.length;
  }
  // after every redraw: when the seats of a team with links changed, ask the server who has to change places
  function pairsCheck() {
    if (!PL || PL.hold || dragT) return;
    var T = pairTeams(), sig = pairSig(T); if (sig === PL.sig) return;
    PL.sig = sig; clearTimeout(PL.timer); PL.timer = 0;
    if (!T.length) { PL.apart = []; pairNote(); return; }
    if (!window.__edenBrain) return;
    PL.timer = setTimeout(function () { PL.timer = 0; pairsAsk(T, sig); }, 120);
  }
  function pairsAsk(T, sig) {
    var mine = Date.now() - STEP_AT < 60000 && window.__edenRole !== 'viewer', used = {}, desk = {}, ms = MS.active;
    teamIds.forEach(function (t) { (CUR[t] || []).forEach(function (s) { used[s] = 1; }); });
    allDesks.forEach(function (d) { desk[d.dataset.s] = pairDesk(d); });
    if (PL.anchor) T.forEach(function (x) { if (x.people.some(function (p) { return p.id === PL.anchor; })) x.anchor = PL.anchor; });
    PL.anchor = null;
    var q = { desk: desk, free: Object.keys(desk).filter(function (s) { return !used[s]; }), teams: T };
    PL.run = (mine ? brain('pairs', null, q) : window.__edenBrain('pairs', '{"raw":{},"more":' + JSON.stringify(q) + '}')).then(function (a) {
      PL.run = null;
      if (MS.active !== ms || PL.sig !== sig) return;   // the seating changed meanwhile: a newer question is on its way
      var S = (a && a.seats) || {}, ids = Object.keys(S); PL.apart = ((a && a.apart) || []).slice();
      if (mine) STEP_AT = 0;   // this change is dealt with: what comes next from someone else is only checked
      if (ids.length && mine) {
        var st = ids.map(function (id) { return ['pseat', id, store.pseat[id] || null]; });
        if (hist.length) { hist.push(hist.pop().concat(st)); keepHist(); }
        PL.hold = true;
        try { ids.forEach(function (id) { writePseat(id, S[id]); }); relayout(); } finally { PL.hold = false; }
        PL.sig = pairSig(pairTeams());
      } else if (ids.length) T.forEach(function (x) { x.pairs.forEach(function (p) { if (S[p[0]] || S[p[1]]) PL.apart.push({ a: p[0], b: p[1], why: 'again' }); }); });
      pairNote(); alignProgram();
    }, function () {
      PL.run = null;
      if (mine) showErr('Linked people could not be seated: the server did not answer. Press Generate to try again.');
    });
  }
  // resolves when no question about links is open (the AI commands wait for it)
  function pairsDone() {
    return PL.timer ? new Promise(function (ok) { setTimeout(ok, 130); }).then(pairsDone) : PL.run ? PL.run.then(pairsDone) : Promise.resolve();
  }
  // a program read again (Refresh): names = the team's people in order, links = for each the place of the other one (from
  // the sheet), or null when the file has no such column: then the links follow the names. Returns the Undo items.
  function plinkSync(t, names, links, was) {
    var want = {}, at = function (n) { for (var i = 0; i < names.length; i++) if (n && String(names[i] || '').toLowerCase() === n.toLowerCase()) return i; return -1; };
    Object.keys(store.plink).forEach(function (id) { if (id.indexOf(t + '-') === 0) want[id] = null; });
    if (links) links.forEach(function (j, i) { if (j != null && !want[t + '-' + (i + 1)] && !want[t + '-' + (j + 1)]) { want[t + '-' + (i + 1)] = t + '-' + (j + 1); want[t + '-' + (j + 1)] = t + '-' + (i + 1); } });
    else was.forEach(function (p) { var i = at(p[0]), j = at(p[1]); if (i >= 0 && j >= 0 && i !== j) { want[t + '-' + (i + 1)] = t + '-' + (j + 1); want[t + '-' + (j + 1)] = t + '-' + (i + 1); } });
    return plinkSteps(want);
  }
  function plinkNames(t) { return Object.keys(store.plink).filter(function (id) { return id.indexOf(t + '-') === 0 && plinkOf(id); }).map(function (id) { return [personName(id), personName(plinkOf(id))]; }); }
