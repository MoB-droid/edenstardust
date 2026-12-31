  // ---- AI commands (update 57, 22 Dec 2026): exact commands for the user's own AI (with a browser tool), instead of
  // dragging by screenshots. In the browser console / a page script: `await eden.help()`. Every command does the step,
  // waits until it is saved, presses Generate when the step left an overlap ("seated with"), and answers with a report.
  // For every user since update 83 (was the test field only). A viewer can ask (report, teams, help), never change.
  (function () {
    function cleanName(s) { return String(s || '').replace(/\s+\d+\s*$/, '').trim(); }
    function nameOf(t) {
      var n = cap(store.teams[t] || '').trim(); if (n) return n;
      var g = document.querySelector('#teams .team[data-t="' + t + '"]'), tx = g && g.querySelector('text:not(.short):not(.tname)');
      return cleanName(tx ? tx.textContent : 'T' + t);
    }
    function liveTeams() { return teamIds.filter(function (t) { return !store.deleted[t]; }); }
    function typos(a, b) {   // letters to change, add or leave out to get from a to b
      var p = [], i, j; for (j = 0; j <= b.length; j++) p[j] = j;
      for (i = 1; i <= a.length; i++) { var d = p[0]; p[0] = i; for (j = 1; j <= b.length; j++) { var t = p[j]; p[j] = Math.min(p[j] + 1, p[j - 1] + 1, d + (a[i - 1] === b[j - 1] ? 0 : 1)); d = t; } }
      return p[b.length];
    }
    function findTeam(q) {
      var w = String(q || '').trim().toLowerCase(); if (!w) throw new Error('Name a team.');
      var all = liveTeams(), hit = all.filter(function (t) { return nameOf(t).toLowerCase() === w; });
      if (!hit.length) hit = all.filter(function (t) { return nameOf(t).toLowerCase().indexOf(w) === 0; });
      if (!hit.length) hit = all.filter(function (t) { return nameOf(t).toLowerCase().indexOf(w) >= 0; });
      if (!hit.length) { var near = all.map(function (t) { return [t, typos(nameOf(t).toLowerCase(), w)]; }).sort(function (a, b) { return a[1] - b[1]; }); if (near.length && near[0][1] <= (w.length > 4 ? 2 : 1) && (near.length < 2 || near[1][1] > near[0][1])) hit = [near[0][0]]; }   // "finace"
      if (hit.length !== 1) throw new Error(hit.length ? 'More than one team matches "' + q + '": ' + hit.map(nameOf).join(', ') : 'No team "' + q + '". Teams: ' + all.map(nameOf).join(', '));
      return hit[0];
    }
    function findPeople(q) {
      var w = String(q || '').trim().toLowerCase(), all = [].filter.call(document.querySelectorAll('#srows tbody.grp:not(.gone) tr.m'), function (r) { return !r.classList.contains('unused') && !r.classList.contains('pgone') && personName(r.dataset.s).toLowerCase() === w; });
      if (!w || !all.length) throw new Error('No person "' + q + '" in the program.'); return all;
    }
    function desksOf(t) { return (CUR[t] || []).map(function (s) { return deskBy[s]; }).filter(Boolean); }
    function centre(ds) {
      if (!ds.length) return null;
      var c = ds.map(ctr); return { x: c.reduce(function (s, p) { return s + p.x; }, 0) / c.length, y: c.reduce(function (s, p) { return s + p.y; }, 0) / c.length };
    }
    function noteOf(t) { var sh = document.querySelector('#teams .team[data-t="' + t + '"] .short'); return sh ? sh.textContent.trim() : ''; }
    function report() {
      var txt = function (id) { var e = document.getElementById(id); return e ? +e.textContent || 0 : 0; };
      var teams = liveTeams().map(function (t) { var off = awayRows(t).map(function (r) { return (personName(r.dataset.s) || 'no name') + ': ' + awaySay(awayOf(r.dataset.s)); }); return { team: nameOf(t), need: +((document.querySelector('.cnt[data-k="need"][data-id="' + t + '"]') || {}).textContent || 0) - off.length, no_seat_in_this_scenario: off.length ? off.slice(0, 30) : undefined, seated: (CUR[t] || []).length, note: noteOf(t), seats: seatText(CUR[t] || []), at: spotOf(desksOf(t)) }; });
      return { seats: { total: txt('tottot'), used: txt('totused'), available: txt('totfree') }, teams: teams, problems: teams.filter(function (x) { return x.note; }).map(function (x) { return x.team + ': ' + x.note; }).concat(PL.apart.length ? [document.getElementById('linkmsg').textContent] : []) };
    }
    function seatText(L) {   // 5, 6, 11-13
      var n = L.map(Number).sort(function (a, b) { return a - b; }), out = []; for (var i = 0; i < n.length; i++) { var j = i; while (n[j + 1] === n[j] + 1) j++; out.push(j > i + 1 ? n[i] + '-' + n[j] : n[i]); if (j > i + 1) i = j; } return out.join(', ');
    }
    // where on the plan as it is drawn: "bottom left", with the rooms the desks stand in
    function floorBox() { var C = allDesks.filter(function (d) { return !store.gone[d.dataset.s]; }).map(ctr), x = C.map(function (c) { return c.x; }), y = C.map(function (c) { return c.y; }), m = Math; return { x0: m.min.apply(m, x), x1: m.max.apply(m, x), y0: m.min.apply(m, y), y1: m.max.apply(m, y) }; }
    function partOf(c) { var F = floorBox(), h = (c.x - F.x0) / Math.max(1, F.x1 - F.x0), v = (c.y - F.y0) / Math.max(1, F.y1 - F.y0); return [v < .36 ? 'top' : v > .64 ? 'bottom' : '', h < .36 ? 'left' : h > .64 ? 'right' : ''].filter(Boolean).join(' ') || 'middle'; }
    function spotOf(ds) { if (!ds.length) return ''; var L = roomList(), H = {}; ds.forEach(function (d) { var n = roomOfPiece(L, d); if (n) H[n] = 1; }); var R = L.map(function (o) { return o.n; }).filter(function (n) { return H[n]; }); return partOf(centre(ds)) + (R.length ? ' (' + R.join(', ') + ')' : ''); }
    function hasOverlap() { return liveTeams().some(function (t) { return /seated with/.test(noteOf(t)); }); }
    function saved() { return awayDone().then(pairsDone).then(function () { return window.__edenFlush ? window.__edenFlush() : null; }).then(askRooms); }
    function settle(done, auto) {
      var before = done.before;
      return saved().then(function () {
        if (auto !== false && hasOverlap()) return generate().then(function (r) { r.did.unshift(done.did); r.generated = true; r.before = before; return r; });
        var r = report(); r.did = [done.did]; r.before = before; return r;
      });
    }
    // the same steps as dragging a marker by hand (endDrag), one undo step
    function dropAt(t, p) {
      var prev = moveOf(t), stp = [['moves', t, clone(prev)]].concat(captureKinds([t]));
      store.moves[t] = { x: p.x, y: p.y };
      if (store.assign[t]) { stp.push(['assign', t, clone(store.assign[t])]); delete store.assign[t]; writeAssign(t, null); }
      document.querySelectorAll('#srows tbody.grp[data-t="' + t + '"] tr.m').forEach(function (r) { if (store.pseat[r.dataset.s]) { stp.push(['pseat', r.dataset.s, store.pseat[r.dataset.s]]); writePseat(r.dataset.s, null); } });
      pushStep(stp);
      saveMove(t);
    }
    // the drop point next to a team: the middle of the free desks nearest to it, as many as the moving team needs
    function spotNear(t, by) {
      var theirs = desksOf(by); if (!theirs.length) throw new Error(nameOf(by) + ' has no desks yet.');
      // a team split over the floor: aim at its main group (the bench holding most of its desks), not a stray desk
      var cnt = {}; theirs.forEach(function (d) { var b = d.dataset.bench; cnt[b] = (cnt[b] || 0) + 1; });
      var main = Object.keys(cnt).sort(function (a, b) { return cnt[b] - cnt[a]; })[0], mc = centre(theirs.filter(function (d) { return d.dataset.bench === main; }));
      theirs = theirs.filter(function (d) { var p = ctr(d); return Math.hypot(p.x - mc.x, p.y - mc.y) <= 900; });   // about 9 m round it
      var mine = {}; (CUR[t] || []).forEach(function (s) { mine[s] = 1; });
      var held = {}; liveTeams().forEach(function (x) { if (x !== t) (CUR[x] || []).forEach(function (s) { held[s] = 1; }); });
      var pts = theirs.map(ctr), need = Math.max(1, (CUR[t] || []).length || +((document.querySelector('.cnt[data-k="need"][data-id="' + t + '"]') || {}).textContent || 1));
      var free = allDesks.filter(function (d) { return !held[d.dataset.s] && !store.gone[d.dataset.s]; }).map(function (d) {
        var c = ctr(d); return { d: d, dist: Math.min.apply(null, pts.map(function (p) { return Math.hypot(p.x - c.x, p.y - c.y); })) };
      }).sort(function (a, b) { return a.dist - b.dist; }).slice(0, need).map(function (o) { return o.d; });
      return centre(free.length ? free : theirs);
    }
    function before() { return report().seats; }
    function generate() {
      var b = before();
      return Promise.resolve(suggest()).then(saved).then(function () { var r = report(); r.did = ['Generate']; r.before = b; return r; });
    }
    // ---- rooms and furniture (update 65, 22 Dec 2026): the same steps as Edit furniture and Add desks by hand, one Undo each (with its Generate).
    // Rooms by their number on the plan (R1…), desks by seat number, furniture by the id rooms() gives (f12).
    var KIND = { table: 'table', chair: 'chair', sofa: 'sofa', arm: 'armchair', bench: 'bench seat', desk: 'desk' };
    var VIEW_ONLY = 'This account can only view the plan.';
    function canEdit() { if (window.__edenRole === 'viewer') throw new Error(VIEW_ONLY); if (!LAYOUT || !LAYOUT.img) throw new Error('No layout on this page.'); }
    function allPieces() { return [].slice.call(document.querySelectorAll('#bgwrap .fm, #desks .fm:not(.ddel)')); }
    function kindOfPiece(g) { return g.closest('#desks') ? 'desk' : ['table', 'chair', 'sofa', 'arm', 'bench'].filter(function (k) { return g.classList.contains(k); })[0] || 'table'; }
    function idOf(g) { return g.closest('#desks') ? 'desk ' + g.dataset.s : /^e/.test(g.dataset.fi) ? g.dataset.fi : 'f' + g.dataset.fi; }
    function midOf(g) { return [+g.dataset.cx + (+g.dataset.dx || 0), +g.dataset.cy + (+g.dataset.dy || 0)]; }
    function hull(R) { return R.reduce(function (h, r) { return [Math.min(h[0], r[0]), Math.min(h[1], r[1]), Math.max(h[2], r[2]), Math.max(h[3], r[3])]; }, [Infinity, Infinity, -Infinity, -Infinity]); }
    function roomList() { return roomNumbers(LAYOUT).slice().sort(function (a, b) { return a.n.slice(1) - b.n.slice(1); }); }
    function findRoom(q) {
      var n = 'R' + String(q).replace(/^\s*(room\s*)?r?\s*/i, '').trim(), L = roomList(), hit = L.filter(function (o) { return o.n === n; })[0];
      if (!hit) throw new Error('No room "' + q + '". Rooms: ' + (L.map(function (o) { return o.n; }).join(', ') || 'none on this plan'));
      return hit;
    }
    // Which room a desk or a piece of furniture stands in is worked out by the server (the brain, op "rooms"). The page keeps the answers by
    // the place of the piece and asks only about new places; with no answer in time the drawn outline alone decides
    var ROOMS = { of: null, el: null, at: {} };
    function placeOf(g) { var c = midOf(g), b = hull(pieceRects(g)); return { c: c, box: b, k: c.concat(b).map(Math.round).join() }; }
    function askRooms() {
      if (!LAYOUT || !window.__edenBrain) return Promise.resolve();
      if (ROOMS.of !== LAYOUT || ROOMS.el !== LAYOUT.elements) ROOMS = { of: LAYOUT, el: LAYOUT.elements, at: {} };
      var R = ROOMS, L = roomList(), P = {}; if (!L.length) return Promise.resolve();
      allPieces().forEach(function (g) { var o = placeOf(g); if (R.at[o.k] === undefined) P[o.k] = { k: o.k, c: o.c, box: o.box }; });
      var ask = Object.keys(P).map(function (k) { return P[k]; }); if (!ask.length) return Promise.resolve();
      return Promise.race([window.__edenBrain('rooms', JSON.stringify({ raw: {}, more: { cm: CM, rooms: L.map(function (o) { return { n: o.n, poly: o.poly }; }), pieces: ask } })).then(function (a) {
        ask.forEach(function (o) { R.at[o.k] = (a && a.at && a.at[o.k]) || ''; });
      }), new Promise(function (ok) { setTimeout(ok, 8000); })]).catch(function () {});
    }
    function roomOfPiece(L, g) {
      var o = placeOf(g), n = ROOMS.of === LAYOUT && ROOMS.el === LAYOUT.elements ? ROOMS.at[o.k] : undefined; if (n !== undefined) return n;
      var hit = L.filter(function (r) { return inPolyXY(o.c[0], o.c[1], r.poly); })[0]; return hit ? hit.n : '';
    }
    function inRoom(o) { var L = roomList(); return allPieces().filter(function (g) { return roomOfPiece(L, g) === o.n; }); }
    function sizeOf(P) { var x = P.filter(function (_, i) { return i % 2 === 0; }), y = P.filter(function (_, i) { return i % 2; }), m = function (a) { return Math.round((Math.max.apply(null, a) - Math.min.apply(null, a)) / CM / 10) / 10; }; return m(x) + ' × ' + m(y) + ' m'; }
    function roomInfo(o) {
      var gs = inRoom(o);
      // furniture the reading did not find (sofas, armchairs on plans with no furniture tags) is only part of the picture
      var read = ((LAYOUT.elements && LAYOUT.elements.furn) || []).some(function (f) { var c = f && !f.d && (f.c || (f.b && [(f.b[0] + f.b[2]) / 2, (f.b[1] + f.b[3]) / 2])); return c && inPolyXY(c[0], c[1], o.poly); });
      var info = { room: o.n, at: partOf({ x: o.c[0], y: o.c[1] }), type: o.type, size: sizeOf(o.poly), desks: gs.filter(function (g) { return kindOfPiece(g) === 'desk'; }).map(function (g) { return +g.dataset.s; }),
        furniture: gs.filter(function (g) { return kindOfPiece(g) !== 'desk'; }).map(function (g) { return idOf(g) + ' ' + KIND[kindOfPiece(g)]; }) };
      if (!read) info.note = 'No furniture was read in this room: anything drawn there (sofas, armchairs) is part of the picture, cannot be cleared, and a new desk may land on it. Look at the plan first.';
      return info;
    }
    function deskEl(n) { var d = deskBy[n] || document.querySelector('#desks .dk.dout:not(.ddel)[data-s="' + n + '"]'); if (!d) throw new Error('No desk ' + n + ' on the plan.'); return d; }
    // "R1" (all in it) · "tables in R1" · 121 / "desk 121" · "bench 121" (the whole bench of that desk) · "f12" · a list of these
    function findPieces(q) {
      if (Array.isArray(q)) { var seen = {}, out = []; q.forEach(function (x) { findPieces(x).forEach(function (g) { if (!seen[g.dataset.fi]) { seen[g.dataset.fi] = 1; out.push(g); } }); }); if (!out.length) throw new Error('Nothing named.'); return out; }
      var w = String(q == null ? '' : q).trim(), m;
      if ((m = w.match(/^(?:desk|seat)?\s*#?(\d+)$/i))) return [deskEl(m[1])];
      if ((m = w.match(/^bench\s*(?:of\s*)?(?:desk\s*)?#?(\d+)$/i))) { var de = deskEl(m[1]); return deskBy[m[1]] ? BENCH[+de.dataset.bench].desks.slice() : mates(de); }
      if ((m = w.match(/^(f|e)(\d+)$/i))) { var one = document.querySelector('#bgwrap .fm[data-fi="' + (m[1].toLowerCase() === 'e' ? 'e' : '') + m[2] + '"]'); if (!one) throw new Error('No piece ' + w + '. eden.rooms() lists them.'); return [one]; }
      if ((m = w.match(/^(table|chair|sofa|armchair|desk)s?\s+in\s+(.+)$/i))) {
        var k = m[1].toLowerCase() === 'armchair' ? 'arm' : m[1].toLowerCase(), o = findRoom(m[2]), L = inRoom(o).filter(function (g) { return kindOfPiece(g) === k; });
        if (!L.length) throw new Error('No ' + m[1] + ' in ' + o.n + '.'); return L;
      }
      if (/^(room\s*)?r\s*\d+$/i.test(w)) { var r = findRoom(w), all = inRoom(r); if (!all.length) throw new Error(r.n + ' has no furniture to pick (it is empty, or its furniture is only part of the picture).'); return all; }
      throw new Error('Not understood: "' + w + '". Use "R1", "tables in R1", "desk 121", "bench 121" or "f12".');
    }
    // runs a step of Edit furniture on these pieces, and leaves the editing mode as the user had it
    function withPick(gs, fn) {
      var was = FURN_EDIT, sel = FSEL; FURN_EDIT = true; FSEL = {}; gs.forEach(function (g) { FSEL[g.dataset.fi] = 1; });
      try { fn(); } finally { FURN_EDIT = was; FSEL = was ? sel : {}; furnPaintSel(); }
    }
    function doorBoxes() { var B = []; ((LAYOUT.elements && LAYOUT.elements.rows) || []).forEach(function (r) { if (/^doors/i.test(r.name || '') && Array.isArray(r.boxes)) r.boxes.forEach(function (b) { if (Array.isArray(b) && b.length === 4 && b.every(isFinite)) B.push([b[0], b[1], b[2], b[3], 'a door']); }); }); return B; }
    // the place in a room with the most free floor round the boxes R (R round 0, 0); null = does not fit
    function roomSpot(o, R, B) {
      var b = hull([[Infinity, Infinity, -Infinity, -Infinity]].concat(o.poly.reduce(function (a, v, i) { if (i % 2) a.push([o.poly[i - 1], v, o.poly[i - 1], v]); return a; }, []))), h = hull(R), st = 10 * CM, best = null;
      var N = B.filter(function (q) { return q[0] < b[2] + 20 && q[2] > b[0] - 20 && q[1] < b[3] + 20 && q[3] > b[1] - 20; });
      for (var x = b[0] - h[0]; x <= b[2] - h[2]; x += st) for (var y = b[1] - h[1]; y <= b[3] - h[3]; y += st) {
        if (hitBy(R, x, y, N, o.poly)) continue;
        var gap = Math.min(nearOn(o.poly, x + h[0], y + h[1])[2], nearOn(o.poly, x + h[2], y + h[1])[2], nearOn(o.poly, x + h[0], y + h[3])[2], nearOn(o.poly, x + h[2], y + h[3])[2]);
        for (var i = 0; i < R.length && (!best || gap > best.gap - 1); i++) for (var j = 0; j < N.length; j++) {
          var dx = Math.max(0, N[j][0] - R[i][2] - x, R[i][0] + x - N[j][2]), dy = Math.max(0, N[j][1] - R[i][3] - y, R[i][1] + y - N[j][3]), d = Math.hypot(dx, dy); if (d < gap) gap = d;
        }
        var off = Math.hypot(x + (h[0] + h[2]) / 2 - o.c[0], y + (h[1] + h[3]) / 2 - o.c[1]);
        if (!best || gap > best.gap + 1 || (gap > best.gap - 1 && off < best.off)) best = { x: x, y: y, gap: gap, off: off };
      }
      return best;
    }
    // how many seats are short / shared with another team now
    function badness() { var o = { short: 0, shared: 0 }; liveTeams().forEach(function (t) { var n = noteOf(t), k = parseInt(n, 10) || 0; if (/short/.test(n)) o.short += k; else if (/seated with/.test(n)) o.shared += k; }); return o; }
    var was0 = null;   // the state before the running command
    // after a change of desks Generate runs by itself only when it helps: a team is short while seats are free, or the change
    // made more overlaps. A bench that only moves keeps its people. The change and its Generate are one Undo step.
    function settleFurn(done, desks) {
      var was = was0;
      return settle(done, false).then(function (r) {
        var now = badness();
        if (!desks || !((now.short && r.seats.available > 0) || now.shared > was.shared)) return r;
        return generate().then(function (g) {
          if (hist.length === was.hist + 2) { var b = hist.pop(); hist.push(hist.pop().concat(b)); keepHist(); }
          g.did.unshift(done.did); g.generated = true; g.before = done.before; return g;
        });
      }).then(function (r) { (done.more || function () {})(r); return r; });
    }
    function names(gs) {
      var c = {}, d = []; gs.forEach(function (g) { var k = kindOfPiece(g); if (k === 'desk') d.push(g.dataset.s); else c[KIND[k]] = (c[KIND[k]] || 0) + 1; });
      return Object.keys(c).map(function (k) { return c[k] + ' ' + k + (c[k] > 1 ? 's' : ''); }).concat(d.length ? [(d.length > 1 ? 'desks ' : 'desk ') + d.join(', ')] : []).join(', ');
    }
    function hasDesk(gs) { return gs.some(function (g) { return kindOfPiece(g) === 'desk'; }); }
    function command(fn) { try { canEdit(); } catch (e) { return Promise.reject(e); } return askRooms().then(function () { was0 = badness(); was0.hist = hist.length; return fn(); }); }
    function removePieces(gs, did) { var b = before(), ds = hasDesk(gs); gs = withChairs(gs); did = did + names(gs); withPick(gs, furnDelete); return settleFurn({ did: did, before: b }, ds); }
    // obstacles for pieces that move: what they already stand on (a table against its wall) does not hold them
    function wayOf(gs, R) {
      var skip = {}; gs.forEach(function (g) { skip[g.dataset.fi] = 1; });
      var SP = shellPoly(LAYOUT); if (SP && !R.every(function (r) { return boxIn(r, SP); })) SP = null;
      return { B: standing(skip).concat(doorBoxes()).filter(function (b) { return !R.some(function (r) { return crossing(r, b); }); }), SP: SP };
    }
    function shift(gs, x, y) { gs.forEach(function (g) { g.dataset.dx = f1((+g.dataset.dx || 0) + x); g.dataset.dy = f1((+g.dataset.dy || 0) + y); mvSet(g); }); furnSave(gs); }
    function rectsOf(gs) { return gs.reduce(function (a, g) { return a.concat(pieceRects(g)); }, []); }
    function round0(R) { var h = hull(R), x = (h[0] + h[2]) / 2, y = (h[1] + h[3]) / 2; return { x: x, y: y, R: R.map(function (r) { return [r[0] - x, r[1] - y, r[2] - x, r[3] - y]; }) }; }
    function blocked(why, what) { return new Error('No room for ' + what + ' there: ' + (why === 'outside the building' ? why : why + ' is in the way') + '. Nothing was changed.'); }
    var eden = {
      help: function () {
        return {
          commands: {
            'eden.report()': 'seats (total, used, available), every team (need, seated, note) and the problems',
            'eden.teams()': 'team names, as the commands take them',
            'eden.placeTeam(team, where)': 'a whole team to a place: "R6, R5, R4", "rooms bottom", "top left", "seats 5, 6, 11-13"; whoever sits there gets the desks it leaves, nobody else moves',
            'eden.moveTeam(team, nextTo)': 'move a team next to another team; whoever sits there gets the desks it leaves',
            'eden.moveTeamTo(team, x, y)': 'move a team to a point of the plan (plan units, as the desks)',
            'eden.swapTeams(a, b)': 'swap the places of two teams; nobody else moves',
            'eden.setTeamSize(team, n)': 'seats a team needs; Generate runs by itself when seats are short or overlap',
            'eden.linkPeople(a, b)': 'two people of one team sit next to each other; without b the link of a is removed',
            'eden.rooms()': 'every room (R1…): type, size, its desks and furniture with ids; eden.rooms("R1") for one',
            'eden.clearRoom(room)': 'delete all furniture and desks in a room',
            'eden.addBench(seats, where, { size, turn, turnedDesk })': 'a new desk or bench (1, 2, 3, 4, 5, 6 or 8 seats) in a room "R1", near "desk 45" or at { x, y }; desk size as the plan unless size: "160x70"; finds the roomiest place',
            'eden.library()': 'the furniture that can be added',
            'eden.addFurniture(type, where)': 'a piece of the library in a room "R2" or at { x, y }; without where it waits outside the plan, top left',
            'eden.moveFurniture(what, to)': 'what: "R1", "tables in R1", "desk 121", "bench 121", "f12", "e3" or a list; to: "R2", { x, y } or cm { right: 50 }',
            'eden.turnFurniture(what)': 'turn by 90°',
            'eden.deleteFurniture(what)': 'delete those pieces or desks',
            'eden.seat(n)': 'one seat: who sits there, team, room, its bench',
            'eden.picture(around)': 'a JPEG (base64) of the plan around "seat 73" or "R4"; without it, the whole plan',
            'eden.removeSeat(n, why)': 'a seat that is not real (on a column, no chair): whoever sits there gets the nearest free seat, the desk goes',
            'eden.scenarios()': 'the scenarios, and which one is shown',
            'eden.newScenario(name)': 'a copy of the scenario shown, opened under that name; the one before it stays as it was',
            'eden.people(team)': 'everyone with team and seat; without team, the whole program',
            'eden.movePerson(name, to)': 'name: a person, or "seat 44" for whoever sits there; to: "seat 14" (whoever sits there changes places with them) or a team name (the free seat nearest to it)',
            'eden.setStatus(who, status, date, returnDate)': 'who: a person, "seat 44" or a team; status: On leave, Long vacation, Retiring, Moving, Team shift or "none"; written in every scenario and in the linked program. A scenario with a later date in its name ("Mar 2027", "Q2 2027") leaves their seat empty',
            'eden.addPerson(name, team, seat)': 'a new person in a team; without seat, the free seat nearest to the team',
            'eden.removePerson(name)': 'take a person out; their seat becomes free',
            'eden.addTeam(name, seats, nextTo)': 'a new team on free seats, next to another team if named',
            'eden.renameTeam(team, name)': 'a new name for a team',
            'eden.removeTeam(team)': 'take a team out; its seats become free',
            'eden.sheet(tab)': 'the linked program (Google Sheet) as it is now, also what is not in the plan yet; without tab, the one of this scenario (Nova)',
            'eden.useSheet(tab)': 'bring the linked program into the scenario shown; as few people as possible change desk (Nova)',
            'eden.generate()': 'press Generate (a new seating of every team)',
            'eden.undo()': 'undo the last change'
          },
          note: 'Every command waits until the change is saved and answers with eden.report() plus "did" and "before" (seats before). Pages showing the same plan update at once.'
        };
      },
      report: function () { return askRooms().then(report); },
      teams: function () { return Promise.resolve(liveTeams().map(nameOf)); },
      moveTeam: function (team, nextTo) {
        try {
          var t = findTeam(team), by = findTeam(nextTo), b = before();
          if (t === by) throw new Error('Pick two different teams.');
          dropAt(t, spotNear(t, by));
          return settle({ did: 'Moved ' + nameOf(t) + ' next to ' + nameOf(by), before: b });
        } catch (e) { return Promise.reject(e); }
      },
      moveTeamTo: function (team, x, y) {
        try { var t = findTeam(team), b = before(); dropAt(t, { x: +x, y: +y }); return settle({ did: 'Moved ' + nameOf(t) + ' to ' + Math.round(x) + ', ' + Math.round(y), before: b }); }
        catch (e) { return Promise.reject(e); }
      },
      swapTeams: function (a, c) {
        try {
          var ta = findTeam(a), tc = findTeam(c), b = before();
          var pa = centre(desksOf(ta)), pc = centre(desksOf(tc));
          if (!pa || !pc) throw new Error('Both teams need desks to swap.');
          dropAt(ta, pc); dropAt(tc, pa);
          return settle({ did: 'Swapped ' + nameOf(ta) + ' and ' + nameOf(tc), before: b });
        } catch (e) { return Promise.reject(e); }
      },
      setTeamSize: function (team, n) {
        try {
          var t = findTeam(team), b = before(), v = String(Math.round(+n));
          if (!/^[0-9]{1,3}$/.test(v)) throw new Error('The size must be a whole number.');
          save('need', t, v); paint(); relayout();
          return saved().then(function () {
            var short = /seats short/.test(noteOf(t));
            return settle({ did: 'Set ' + nameOf(t) + ' to ' + v, before: b }, true).then(function (r) {
              if (short && !r.generated) return generate().then(function (g) { g.did.unshift('Set ' + nameOf(t) + ' to ' + v); g.generated = true; g.before = b; return g; });
              return r;
            });
          });
        } catch (e) { return Promise.reject(e); }
      },
      // two people of one team next to each other; without b the link is removed
      linkPeople: function (a, b) {
        return command(function () {
          var A = findPeople(a), B = b == null || b === '' ? null : findPeople(b), was = before(), hit = [];
          if (!B) { if (A.length !== 1) throw new Error('More than one person is called "' + a + '".'); setPlink(A[0].dataset.s, null); return settle({ did: 'Removed the link of ' + personName(A[0].dataset.s), before: was }, false); }
          A.forEach(function (x) { B.forEach(function (y) { if (x !== y && x.parentNode === y.parentNode) hit.push([x.dataset.s, y.dataset.s]); }); });
          if (hit.length !== 1) throw new Error(hit.length ? 'More than one pair has these names.' : a + ' and ' + b + ' are not in the same team: only people of one team can be linked.');
          setPlink(hit[0][0], hit[0][1]);
          return settle({ did: 'Linked ' + personName(hit[0][0]) + ' and ' + personName(hit[0][1]), before: was }, false).then(function (r) {
            r.seats_of = hit[0].map(function (id) { return personName(id) + ': seat ' + deskOfRow(document.querySelector('#srows tr.m[data-s="' + id + '"]')); }); return r;
          });
        });
      },
      rooms: function (room) { return command(function () { return Promise.resolve(room == null ? roomList().map(roomInfo) : roomInfo(findRoom(room))); }); },
      clearRoom: function (room) { return command(function () { var o = findRoom(room); return removePieces(findPieces(o.n), 'Cleared ' + o.n + ': '); }); },
      deleteFurniture: function (what) { return command(function () { return removePieces(findPieces(what), 'Deleted '); }); },
      // where: a room ("R1"), a desk to stand near ("desk 45") or a point { x, y }; opt: { size: '160x70', turn: 0 or 90, turnedDesk: true }
      addBench: function (seats, where, opt) {
        return command(function () {
          opt = opt || {};
          var n = +seats, kind = n === 3 && opt.turnedDesk ? '2t' : String(n), KS = BENCHES.map(function (b) { return b[0]; });
          if (KS.indexOf(kind) < 0) throw new Error('Benches have 1, 2, 3, 4, 5, 6 or 8 seats. For ' + seats + ', add two benches.');
          var m = String(opt.size || planDeskSize()).match(/^\s*(\d{2,3})\D+(\d{2,3})/); if (!m) throw new Error('Desk size as "160x70" (cm).');
          var len = Math.max(m[1], m[2]) * CM, dep = Math.min(m[1], m[2]) * CM, B = standing().concat(doorBoxes()), SP = shellPoly(LAYOUT), b = before(), D, at, o = null;
          var turns = opt.turn == null ? [0, 1, 2, 3] : [Math.round(+opt.turn / 90) & 3];
          if (where && typeof where === 'object' && isFinite(where.x) && isFinite(where.y)) {
            D = benchDesks(kind, len, dep, opt.turn == null ? 0 : turns[0]); at = freeSpot(deskRects(D), +where.x, +where.y, B, SP, 34);
            if (at.why) throw blocked(at.why, 'a bench for ' + n);
          } else if (/^\s*(room\s*)?r\s*\d+\s*$/i.test(where)) {
            o = findRoom(where);
            var fit = function (k) { var bst = null; turns.forEach(function (t) { var q = benchDesks(k, len, dep, t), s = roomSpot(o, deskRects(q), B); if (s && (!bst || s.gap > bst.gap + 1)) { bst = s; bst.D = q; } }); return bst; };
            at = fit(kind);
            if (!at) { var less = KS.filter(function (k) { return k !== '2t' && +k < n; }).reverse().filter(fit)[0]; throw new Error('A bench for ' + n + ' does not fit in ' + o.n + ' (' + sizeOf(o.poly) + ', desks ' + m[1] + '×' + m[2] + ')' + (inRoom(o).length ? ' with what stands there now; eden.clearRoom("' + o.n + '") empties it' : '') + '. ' + (less ? 'What fits: ' + (less === '1' ? 'a single desk' : 'a bench for ' + less) : 'No desk fits') + '. Nothing was changed.'); }
            D = at.D;
          } else {
            var near = findPieces(where), c = round0(rectsOf(near));
            turns.forEach(function (t) { var q = benchDesks(kind, len, dep, t), s = freeSpot(deskRects(q), c.x, c.y, B, SP, 500 * CM); if (!s.why && (!at || Math.hypot(s.x - c.x, s.y - c.y) < Math.hypot(at.x - c.x, at.y - c.y) - 1)) { at = s; D = q; } });
            if (!at) throw new Error('No free place for a bench for ' + n + ' within 5 m of ' + where + '. Nothing was changed.');
          }
          var out = addDesks(D, at.x, at.y);
          return settleFurn({ did: 'Added ' + (n === 1 ? 'a desk' : 'a bench for ' + n) + (o ? ' in ' + o.n : '') + ': desks ' + out.join(', '), before: b, more: function (r) { r.desks = out; r.at = { x: Math.round(at.x), y: Math.round(at.y) }; if (at.gap != null) r.freeRoundIt = Math.round(at.gap / CM) + ' cm at the narrowest'; if (o) r.room = roomInfo(o); } }, true);
        });
      },
      library: function () { var o = {}; LIBRARY.forEach(function (s) { o[s[0]] = s[1].map(function (x) { return x.id; }); }); return Promise.resolve(o); },
      // a piece of the library in a room ("R2"), at { x, y }, or (no where) waiting outside the plan, top left
      addFurniture: function (type, where) {
        return command(function () {
          var it = libItem(type), at = null, o = null, b = before(); if (!it) throw new Error('No "' + type + '" in the library. It has: ' + LIBRARY.map(function (s) { return s[1].map(function (x) { return x.id; }).join(', '); }).join(', '));
          if (it.desk && where != null) return eden.addBench(it.desk === '2t' ? 3 : +it.desk, where, { turnedDesk: it.desk === '2t' });
          if (where && isFinite(where.x) && isFinite(where.y)) { at = freeSpot(objRects(it.o), +where.x, +where.y, standing().concat(doorBoxes()), shellPoly(LAYOUT), 34); if (at.why) throw blocked(at.why, it.id); }
          else if (where != null) { o = findRoom(where); at = roomSpot(o, objRects(it.o), standing().concat(doorBoxes())); if (!at) throw new Error('A ' + it.id + ' does not fit in ' + o.n + ' (' + sizeOf(o.poly) + '). Nothing was changed.'); }
          var keys = libAdd(it, null, at);
          return settleFurn({ did: 'Added ' + it.id + (o ? ' in ' + o.n : at ? '' : ' outside the plan, top left; move it to its place'), before: b, more: function (r) { r.pieces = keys.map(function (k) { return k.charAt(0) === 'd' ? 'desk ' + k.slice(1) : k; }); if (o) r.room = roomInfo(o); } }, !!it.desk);
        });
      },
      // to: a room ("R2"), a point { x, y } for the middle, or a step in cm { right: 50 }, { left }, { up }, { down }
      moveFurniture: function (what, to) {
        return command(function () {
          var gs = withChairs(findPieces(what)), R = rectsOf(gs), W = wayOf(gs, R), z = round0(R), b = before(), x, y, s, say;
          if (/^\s*(room\s*)?r\s*\d+\s*$/i.test(typeof to === 'string' ? to : '')) {
            var o = findRoom(to), sk = {}; gs.forEach(function (g) { sk[g.dataset.fi] = 1; }); s = roomSpot(o, z.R, standing(sk).concat(doorBoxes())); if (!s) throw new Error('It does not fit in ' + o.n + ' (' + sizeOf(o.poly) + '). Nothing was changed.');
            x = s.x - z.x; y = s.y - z.y; say = ' to ' + o.n;
          } else if (to && isFinite(to.x) && isFinite(to.y)) {
            s = freeSpot(z.R, +to.x, +to.y, W.B, W.SP, 34); if (s.why) throw blocked(s.why, names(gs)); x = s.x - z.x; y = s.y - z.y; say = ' to ' + Math.round(s.x) + ', ' + Math.round(s.y);
          } else {
            var v = function (k) { return to && isFinite(to[k]) ? +to[k] : 0; }; x = (v('right') - v('left')) * CM; y = (v('down') - v('up')) * CM;
            if (!x && !y) throw new Error('Say where: "R2", { x, y } or { right: 50 } in cm.');
            var why = hitBy(R, x, y, W.B, W.SP); if (why) throw blocked(why, names(gs)); say = ' by ' + Math.round(Math.hypot(x, y) / CM) + ' cm';
          }
          shift(gs, x, y);
          return settleFurn({ did: 'Moved ' + names(gs) + say, before: b }, hasDesk(gs));
        });
      },
      turnFurniture: function (what) {
        return command(function () {
          var gs = withChairs(findPieces(what)), W = wayOf(gs, rectsOf(gs)), b = before(), was = gs.map(function (g) { return [g.dataset.dx, g.dataset.dy, g.dataset.ro]; }), R, why, s;
          // turned on trial (as furnTurn does, round the middle of the pieces), then checked
          var P = gs.map(midOf), mx = P.reduce(function (a, p) { return a + p[0]; }, 0) / P.length, my = P.reduce(function (a, p) { return a + p[1]; }, 0) / P.length;
          gs.forEach(function (g, i) { g.dataset.dx = f1(mx - (P[i][1] - my) - g.dataset.cx); g.dataset.dy = f1(my + (P[i][0] - mx) - g.dataset.cy); g.dataset.ro = ((+g.dataset.ro || 0) + 90) % 360; });
          R = rectsOf(gs); s = freeSpot(R, 0, 0, W.B, W.SP, 57); why = s.why;
          if (why) { gs.forEach(function (g, i) { g.dataset.dx = was[i][0]; g.dataset.dy = was[i][1]; g.dataset.ro = was[i][2]; }); throw blocked(why, 'turning ' + names(gs)); }
          shift(gs, s.x, s.y);
          return settleFurn({ did: 'Turned ' + names(gs) + ' by 90°', before: b }, hasDesk(gs));
        });
      },
      generate: generate,
      undo: function () {
        var u = document.getElementById('undo'), b = before();
        if (!u || u.disabled) return Promise.reject(new Error('Nothing to undo.'));
        u.click();
        return saved().then(function () { var r = report(); r.did = ['Undo']; r.before = b; return r; });
      }
    };
    ['moveTeam', 'moveTeamTo', 'swapTeams', 'setTeamSize', 'generate', 'undo'].forEach(function (k) {   // the others go through command()
      var run = eden[k];
      eden[k] = function () { return window.__edenRole === 'viewer' ? Promise.reject(new Error(VIEW_ONLY)) : run.apply(eden, arguments); };
    });
    // ---- scenarios, people and teams (update 90, 28 Dec 2026): the same steps as + on the scenario line and dragging people.
    // Only the teams named in the request change; everybody else keeps their desk. One Undo step each.
    function rowsOf(t) { return [].slice.call(document.querySelectorAll('#srows tbody.grp[data-t="' + t + '"] tr.m')).filter(function (r) { return !r.classList.contains('unused') && !r.classList.contains('pgone'); }); }
    function squad(t) {
      return { id: t, name: store.teams[t] || '', link: (store.added[t] || {}).link || '', flag: store.flags[t] || '',
        people: rowsOf(t).map(function (r) { var id = r.dataset.s; return { id: id, name: personName(id), seat: String(deskOfRow(r) || ''), ty: store.ptype[id] || '', info: store.pinfo[id] || null }; }) };
    }
    function squads() { return liveTeams().filter(function (t) { return store.added[t]; }).map(squad); }
    function findPerson(q, S) {
      var w = String(q || '').trim().toLowerCase(), sn = seatNoOf(q); if (!w) throw new Error('Name a person.');
      if (sn) { var at = null; S.forEach(function (t) { t.people.forEach(function (p, i) { if (p.seat === sn) at = { t: t, p: p, i: i }; }); }); if (!at) throw new Error('Nobody holds seat ' + sn + '.'); return at; }   // whoever sits there, also a seat with no name
      var all = []; S.forEach(function (t) { t.people.forEach(function (p, i) { if (p.name) all.push({ t: t, p: p, i: i, n: p.name.toLowerCase() }); }); });
      var hit = all.filter(function (x) { return x.n === w; });
      if (!hit.length) hit = all.filter(function (x) { return x.n.split(/\s+/).indexOf(w) >= 0 || x.n.indexOf(w) === 0; });
      if (!hit.length) throw new Error('No person "' + q + '" in the program.');
      if (hit.length > 1) throw new Error('More than one person matches "' + q + '": ' + hit.map(function (x) { return x.p.name + ' (' + (x.t.name || 'no team') + ')'; }).join(', '));
      return hit[0];
    }
    function squadOf(q, S) { var t = findTeam(q), hit = S.filter(function (x) { return x.id === t; })[0]; if (!hit) throw new Error('The team "' + q + '" is not in the program.'); return hit; }
    function seatNoOf(v) { var m = String(v == null ? '' : v).trim().match(/^(?:seat|desk)?\s*#?(\d+)$/i); return m ? m[1] : ''; }
    function seatOk(n) { if (!deskBy[n] || store.gone[n]) throw new Error('No seat ' + n + ' on the plan.'); return n; }
    function freeDesks(S) {
      var held = {}; liveTeams().forEach(function (t) { (CUR[t] || []).forEach(function (s) { held[s] = 1; }); });
      S.forEach(function (t) { t.people.forEach(function (p) { if (p.seat) held[p.seat] = 1; }); });
      return allDesks.filter(function (d) { return !held[d.dataset.s] && !store.gone[d.dataset.s]; });
    }
    function kindOfDesk(d) { return isSingleDesk(d) ? 'S' : autoType(d); }
    function farFrom(d, c) { var p = ctr(d); return Math.hypot(p.x - c.x, p.y - c.y); }
    // the free desk nearest to the team, of the kind most of the team has
    function seatFor(team, S) {
      var ds = team.people.map(function (p) { return deskBy[p.seat]; }).filter(Boolean), free = freeDesks(S), c = centre(ds), n = {};
      if (!free.length) throw new Error('No free seat on the plan. Nothing was changed.');
      if (!c) return free[0].dataset.s;
      ds.forEach(function (d) { var k = kindOfDesk(d); n[k] = (n[k] || 0) + 1; });
      var k = Object.keys(n).sort(function (a, b) { return n[b] - n[a]; })[0], same = free.filter(function (d) { return kindOfDesk(d) === k; });
      return (same.length ? same : free).slice().sort(function (a, b) { return farFrom(a, c) - farFrom(b, c); })[0].dataset.s;
    }
    // n free desks close together: next to a team, else the tightest group on the plan
    function seatsFor(n, by, S) {
      var free = freeDesks(S); if (free.length < n) throw new Error('Only ' + free.length + ' free seats on the plan. Nothing was changed.');
      var near = function (c) { return free.slice().sort(function (a, b) { return farFrom(a, c) - farFrom(b, c); }).slice(0, n); };
      var c = by && centre(by.people.map(function (p) { return deskBy[p.seat]; }).filter(Boolean)), best = null;
      if (c) return near(c).map(function (d) { return d.dataset.s; });
      free.forEach(function (d) { var g = near(ctr(d)), w = farFrom(g[g.length - 1], ctr(d)); if (!best || w < best.w) best = { w: w, g: g }; });
      return best.g.map(function (d) { return d.dataset.s; });
    }
    function writeSquads(list) {
      syncProgram({ teams: list.map(function (t) { var k = function (f) { return t.people.map(function (p) { return p[f]; }); };
        return { name: t.name, seats: t.people.length, people: k('name'), seatNo: k('seat'), types: k('ty'), info: k('info'), link: t.link, flag: t.flag }; }) },
        'AI', '', { prev: list.map(function (t) { return t.id; }).filter(Boolean), seats: true, keep: true });
    }
    // fn changes the copy of the teams and returns { did, teams: the ones it touched }
    function withSquads(fn) {
      return command(function () {
        var b = before(), S = squads(), o = fn(S); writeSquads(o.teams);
        return settle({ did: o.did, before: b }, false).then(function (r) { if (o.seat) r.seat = +o.seat; return r; });
      });
    }
    function novaSheet() { return Promise.resolve(window.__edenNova).then(function (yes) { if (!yes || !window.__novaSheet) throw new Error('Reading the linked program here is part of the Nova subscription.'); return window.__novaSheet; }); }
    function whom(x) { return x.p.name || 'the person of ' + x.t.name + ' with no name'; }
    // ---- a whole team to a place (update 105, 30 Dec 2026: "move all finance to rooms R6 R5 R4", "put team finace in the rooms on
    // the bottom . move lookies to the uper part of the plane"). Whoever sits on those desks gets the desks the team leaves, so it works on
    // a full floor too; nobody else moves. Names are not needed.
    var LATELY = {};   // teams placed a moment ago in this scenario: the next team does not push them out again
    function lately() { var L = LATELY[MS.active] || {}, o = {}; Object.keys(L).forEach(function (t) { if (Date.now() - L[t] < 6e5) o[t] = 1; }); return o; }
    function tight(P, n, score) {   // the n desks of P that stand closest together, with the best score
      var best = null; P.forEach(function (d) { var c = ctr(d), g = P.slice().sort(function (a, b) { return farFrom(a, c) - farFrom(b, c); }).slice(0, n), w = farFrom(g[g.length - 1], c) + g.reduce(function (s, x) { return s + farFrom(x, c); }, 0) / g.length + (score ? g.reduce(function (s, x) { return s + score(ctr(x)); }, 0) / g.length : 0); if (!best || w < best.w) best = { w: w, g: g }; });
      return best ? best.g : [];
    }
    // the desks meant by where, best first: "R6, R5, R4" · "rooms bottom" · "top left" · "seats 5, 6, 11-13"
    function place(where, n, T, S) {
      var w = (Array.isArray(where) ? where.join(', ') : String(where == null ? '' : where)).toLowerCase(), live = allDesks.filter(function (d) { return !store.gone[d.dataset.s]; }), m, out = { say: '', desks: [] }, F = floorBox();
      var kept = lately(), hold = {}; S.forEach(function (t) { if (t !== T && kept[t.id]) t.people.forEach(function (p) { hold[p.seat] = 1; }); });
      if ((m = w.match(/^\s*(?:seats?|desks?)\s+([\d\s,and-]+)$/))) {
        m[1].split(/[\s,]+|and/).forEach(function (x) { var r = x.match(/^(\d+)(?:-(\d+))?$/); if (r) for (var i = +r[1]; i <= +(r[2] || r[1]) && i - r[1] < 500; i++) out.desks.push(deskBy[seatOk(String(i))]); }); out.say = 'seats ' + seatText(out.desks.map(function (d) { return d.dataset.s; })); return out;
      }
      var up = /\b(top|upp?er|up|north|above)\b/.test(w), dn = /\b(bottom|low|lower|down|south|below)\b/.test(w), lt = /\b(left|west)\b/.test(w), rt = /\b(right|east)\b/.test(w), mid = /\b(middle|centre|center)\b/.test(w), ids = w.match(/\br\s*\d+\b/g), rooms = /\brooms?\b/.test(w) || !!ids;
      var sx = Math.max(1, F.x1 - F.x0), sy = Math.max(1, F.y1 - F.y0), size = Math.max(sx, sy), off = function (c) { var h = (c.x - F.x0) / sx, v = (c.y - F.y0) / sy; return (up ? v : dn ? 1 - v : 0) + (lt ? h : rt ? 1 - h : 0) + (mid ? Math.abs(h - .5) + Math.abs(v - .5) : 0); }, any = up || dn || lt || rt || mid;
      if (!rooms && !any) throw new Error('Say where: "R6, R5, R4", "rooms bottom", "top", "bottom left" or "seats 5, 6, 11-13".');
      var AL = roomList(), RM = {}; live.forEach(function (d) { RM[d.dataset.s] = roomOfPiece(AL, d); }); var inside = function (o) { return live.filter(function (d) { return RM[d.dataset.s] === o.n; }); };
      if (!rooms) { var F2 = live.filter(function (d) { return !hold[d.dataset.s]; }); out.desks = tight(F2, n, function (c) { return off(c) * size * 1.5; }); out.say = 'the ' + [up ? 'top' : dn ? 'bottom' : '', lt ? 'left' : rt ? 'right' : '', mid ? 'middle' : ''].filter(Boolean).join(' '); return out; }
      var L = ids ? ids.map(function (x) { return findRoom(x); }) : roomList().filter(function (o) { return inside(o).length && (!any || off({ x: o.c[0], y: o.c[1] }) <= (up || dn ? .45 : 0) + (lt || rt ? .45 : 0) + (mid ? .5 : 0)); }).sort(function (a, b) { return any ? off({ x: a.c[0], y: a.c[1] }) - off({ x: b.c[0], y: b.c[1] }) : 0; });
      if (!ids && !L.length) throw new Error('No room with desks there. Rooms: ' + roomList().map(function (o) { return o.n + ' (' + partOf({ x: o.c[0], y: o.c[1] }) + ', ' + inside(o).length + ' desks)'; }).join(', '));
      out.empty = L.filter(function (o) { return !inside(o).length; }).map(function (o) { return o.n; });
      if (!ids && L.length > 1) {   // as few rooms as possible, side by side, so the team stays together
        var bestR = null; L.forEach(function (seed) {
          var set = [], k = 0, far = 0; L.slice().sort(function (a, b) { return Math.hypot(a.c[0] - seed.c[0], a.c[1] - seed.c[1]) - Math.hypot(b.c[0] - seed.c[0], b.c[1] - seed.c[1]); }).forEach(function (o) { if (k >= n) return; var m1 = inside(o).filter(function (d) { return !hold[d.dataset.s]; }).length; if (!m1) return; set.push(o); k += m1; far = Math.hypot(o.c[0] - seed.c[0], o.c[1] - seed.c[1]); });
          var w = Math.max(0, n - k) * 1e5 + set.length * 1e4 + far; if (set.length && (!bestR || w < bestR.w)) bestR = { w: w, L: set };
        }); if (bestR) L = bestR.L;
      }
      L.forEach(function (o) { inside(o).forEach(function (d) { if (out.desks.indexOf(d) < 0 && (ids || !hold[d.dataset.s])) out.desks.push(d); }); });
      if (!ids) L = L.filter(function (o) { var i = Math.min.apply(null, inside(o).map(function (d) { var k = out.desks.indexOf(d); return k < 0 ? 1e9 : k; })); return i < n; });
      out.rooms = L.map(function (o) { return o.n; }); out.say = out.rooms.join(', '); out.c = L.length && { x: L.reduce(function (s, o) { return s + o.c[0]; }, 0) / L.length, y: L.reduce(function (s, o) { return s + o.c[1]; }, 0) / L.length }; out.hold = hold; return out;
    }
    // team T gets these desks; the others on them get what T leaves, each the one nearest to their own team
    function takeDesks(T, seats, S) {
      var want = {}, mine = {}, away = [], left = []; seats.forEach(function (s) { want[s] = 1; }); T.people.forEach(function (p) { if (want[p.seat]) mine[p.seat] = 1; });
      var open = seats.filter(function (s) { return !mine[s]; }), go = T.people.filter(function (p) { return !mine[p.seat]; }).slice(0, open.length), touched = [T];
      S.forEach(function (t) { if (t !== T) t.people.forEach(function (p) { if (want[p.seat] && open.indexOf(p.seat) >= 0) away.push({ t: t, p: p }); }); });
      go.forEach(function (p, i) { if (p.seat) left.push(p.seat); p.seat = open[i]; });
      var used = {}; go.forEach(function (p) { used[p.seat] = 1; }); away = away.filter(function (a) { return used[a.p.seat]; });
      var moved = {}; away.forEach(function (a) { a.p.seat = ''; });
      away.forEach(function (a) {
        var c = centre(a.t.people.map(function (p) { return deskBy[p.seat]; }).filter(Boolean)); if (!left.length) left = freeDesks(S).map(function (d) { return d.dataset.s; });
        if (c) left.sort(function (x, y) { return farFrom(deskBy[x], c) - farFrom(deskBy[y], c); }); a.p.seat = left.shift() || '';
        if (touched.indexOf(a.t) < 0) touched.push(a.t); (moved[a.t.name] = moved[a.t.name] || []).push(a.p.seat);
      });
      return { teams: touched, say: Object.keys(moved).map(function (k) { return moved[k].length + ' of ' + k + ' now at ' + seatText(moved[k].filter(Boolean)); }) };
    }
    function here(T) { (LATELY[MS.active] = LATELY[MS.active] || {})[T.id] = Date.now(); }
    var MORE = {
      placeTeam: function (team, where) {
        return command(function () {
          var b = before(), S = squads(), T = squadOf(team, S), n = T.people.length, P, seats, rest; if (!n) throw new Error(T.name + ' has no seats yet: setTeamSize first.');
          P = place(where, n, T, S); if (!P.desks.length && !P.c) throw new Error('No desks there. Nothing was changed.');
          var own = {}; T.people.forEach(function (p) { own[p.seat] = 1; }); seats = P.desks.slice(0, n).map(function (d) { return d.dataset.s; }); rest = n - seats.length;
          if (rest > 0) {   // the place is too small: the others of the team sit as near to it as possible
            var c = P.c || centre(P.desks); allDesks.filter(function (d) { return !store.gone[d.dataset.s] && seats.indexOf(d.dataset.s) < 0 && !(P.hold || {})[d.dataset.s]; }).sort(function (x, y) { return farFrom(x, c) - farFrom(y, c); }).slice(0, rest).forEach(function (d) { seats.push(d.dataset.s); });
          }
          var o = takeDesks(T, seats, S); writeSquads(o.teams); here(T);
          return settle({ did: 'Moved ' + T.name + ' to ' + P.say + ': seats ' + seatText(seats), before: b }, false).then(function (r) {
            r.others_who_moved = o.say; if (rest > 0) r.did_not_fit = rest + ' of ' + n + ': there are only ' + (n - rest) + ' desks in ' + P.say + '; they sit right beside it, at ' + seatText(seats.slice(n - rest)); if (P.empty && P.empty.length) r.rooms_without_desks = P.empty.join(', ') + ' (addBench can put desks there)'; return r;
          });
        });
      },
      // the two teams change places; nobody else moves. The smaller team takes the part of the other's desks that stands together
      swapTeams: function (a, c) {
        return command(function () {
          var b = before(), S = squads(), A = squadOf(a, S), C = squadOf(c, S), sm = A.people.length <= C.people.length ? A : C, bg = sm === A ? C : A; if (A === C) throw new Error('Pick two different teams.');
          var ds = bg.people.map(function (p) { return deskBy[p.seat]; }).filter(Boolean); if (!ds.length || !desksOf(sm.id).length) throw new Error('Both teams need desks to swap.');
          var was = centre(desksOf(sm.id)), seats = tight(ds, Math.min(sm.people.length, ds.length), function (q) { return -Math.hypot(q.x - was.x, q.y - was.y); }).map(function (d) { return d.dataset.s; }), o = takeDesks(sm, seats, S);
          writeSquads(o.teams); here(A); here(C);
          return settle({ did: 'Swapped ' + A.name + ' (now at ' + seatText(A.people.map(function (p) { return p.seat; })) + ') and ' + C.name + ' (now at ' + seatText(C.people.map(function (p) { return p.seat; })) + ')', before: b }, false);
        });
      },
      // next to another team: the desks nearest to it that are not its own
      moveTeam: function (team, nextTo) {
        return command(function () {
          var b = before(), S = squads(), T = squadOf(team, S), N = squadOf(nextTo, S), c = centre(desksOf(N.id)), hold = {}, kept = lately(); if (T === N) throw new Error('Pick two different teams.'); if (!c) throw new Error(N.name + ' has no desks yet.');
          S.forEach(function (t) { if (t === N || (t !== T && kept[t.id])) t.people.forEach(function (p) { hold[p.seat] = 1; }); });
          var pts = desksOf(N.id).map(ctr), seats = tight(allDesks.filter(function (d) { return !store.gone[d.dataset.s] && !hold[d.dataset.s]; }), T.people.length, function (q) { return 2 * Math.min.apply(null, pts.map(function (p) { return Math.hypot(p.x - q.x, p.y - q.y); })); }).map(function (d) { return d.dataset.s; }), o = takeDesks(T, seats, S);
          writeSquads(o.teams); here(T);
          return settle({ did: 'Moved ' + T.name + ' next to ' + N.name + ': seats ' + seatText(seats), before: b }, false).then(function (r) { r.others_who_moved = o.say; return r; });
        });
      },
      scenarios: function () { return Promise.resolve(MS.list.map(function (m) { return { name: m.label || (m.id === 'm0' ? 'Start' : ''), shown: m.id === MS.active }; })); },
      // a copy of the scenario shown, opened; the one before it stays as it was
      newScenario: function (name) {
        return command(function () {
          if (!MS.db) throw new Error('No scenarios on this page.');
          var from = MS.active, id = 'm' + Date.now().toString(36), label = String(name || '').replace(/\s+/g, ' ').trim().slice(0, 60) || msToday();
          return saved().then(function () { return msCopy(from, id); }).then(function () {
            MS.list.push({ id: id, label: label }); (window.__msFrom = window.__msFrom || {})[id] = from;
            return new Promise(function (ok) { msShow(id, ok); });
          }).then(function () { return msSave(); }).then(saved).then(function () { var r = report(); r.did = ['New scenario: ' + label]; r.before = r.seats; return r; });
        });
      },
      sheet: function (tab) {
        return novaSheet().then(function (N) { return N.read(tab); }).then(function (t) {
          var K = [['seat', /^seat\s*number$/i], ['type', /^(seat )?type$/i], ['name', /^name$/i], ['department', /^department$/i], ['sub', /^sub ?department$/i], ['team', /^team$/i], ['level', /^level$/i], ['link', /^link/i], ['status', /^status$/i], ['date', /^date$/i], ['return_date', /^return ?date$/i]], hi = -1, rows = t.rows;
          for (var i = 0; i < Math.min(rows.length, 15) && hi < 0; i++) if ((rows[i] || []).some(function (v) { return K[0][1].test(String(v || '').trim()); })) hi = i;
          var H = (rows[hi] || []).map(function (v) { return String(v || '').trim(); }), used = [];
          K = K.map(function (k) { return [k[0], H.map(function (h) { return k[1].test(h); }).indexOf(true)]; });
          rows.slice(hi + 1).forEach(function (r) {
            var o = {}; K.forEach(function (k) { var v = k[1] < 0 || !r ? '' : String(r[k[1]] == null ? '' : r[k[1]]).trim(); if (v) o[k[0]] = v; });
            if (o.name || o.department || o.team || o.sub) used.push(o);
          });
          return { tab: t.tab, tabs: t.tabs, edited_since_last_read: t.edited, rows: used, free_seats: Math.max(0, rows.length - hi - 1 - used.length) };
        });
      },
      // the uploaded floor plan (PDF) in the person's own Eden folder on Google Drive; only made there when asked for
      floorPlanPdf: function (email) {
        return command(function () {
          return sheetsCall('pdf', Object.assign({ title: titleVal || (LAYOUT && LAYOUT.heading) || '' }, email ? { email: email } : {})).then(function (r) {
            return { did: 'The floor plan (PDF) is in the Eden folder on Google Drive' + (email ? ', and shared with ' + email : ''), link: r.url, emailed: !!(r.isNew || email) };
          }, function (e) {
            var k = e && e.error; throw new Error(k === 'nopdf' ? 'This plan has no floor plan PDF.' : k === 'plan' ? 'Only the owner of the plan can send its floor plan.' : k === 'nova' ? 'The Eden folder is part of the Nova subscription.' : k === 'email' ? 'A full email address is needed.' : k === 'nosite' ? 'This works on edenstardust.com.' : 'Google Drive did not answer. Try again.');
          });
        });
      },
      useSheet: function (tab) {
        return command(function () {
          var b = before(), N, t;
          return novaSheet().then(function (n) { N = n; return N.read(tab); }).then(function (x) { t = x; return eden.sheet(t.tab); }).then(function (s) {
            if (!s.rows.length) throw new Error('The linked program has no names or teams in the tab "' + t.tab + '". Nothing was changed.');
            return N.use(t);
          }).then(function (o) {
            return settle({ did: o.changes.length ? 'Brought in the linked program, tab "' + t.tab + '"' : 'The plan already matches the linked program, tab "' + t.tab + '"', before: b }, false).then(function (r) { r.changes = o.changes; r.people_who_changed_desk = o.moved; if (o.short) r.without_a_desk = o.short; return r; });
          });
        });
      },
      people: function (team) {
        return Promise.resolve().then(function () { var S = squads(); if (team) S = [squadOf(team, S)];
          return S.reduce(function (a, t) { return a.concat(t.people.filter(function (p) { return p.name; }).map(function (p) { var s = stGet(p.info, store.pcols), o = { name: p.name, team: t.name, seat: p.seat ? +p.seat : null }; if (s[0]) { o.status = s[0]; o.date = s[1]; if (s[2]) o.return_date = s[2]; } return o; }))
            .concat(t.people.some(function (p) { return !p.name; }) ? [{ name: null, note: 'seats of the team with no name written on them; they are people too', team: t.name, count: t.people.filter(function (p) { return !p.name; }).length, seats: seatText(t.people.filter(function (p) { return !p.name && p.seat; }).map(function (p) { return p.seat; })) }] : []); }, []); });
      },
      // to: "seat 14" (whoever sits there changes places with them) or a team (they get the free seat nearest to it)
      movePerson: function (who, to) {
        return withSquads(function (S) {
          var x = findPerson(who, S), n = seatNoOf(to), out = [x.t], old = x.p.seat, aw = awayOf(x.p.id);
          if (aw && aw.k === 'away') throw new Error(whom(x) + ' holds no seat in this scenario (' + awaySay(aw) + '). setStatus with "none" takes that away.');
          if (n) {
            seatOk(n); if (aw) placed(x.p); if (n === old) throw new Error(whom(x) + ' already sits at seat ' + n + '.');
            var y = null; S.forEach(function (t) { t.people.forEach(function (p) { if (p.seat === n) y = { t: t, p: p }; }); });
            if (y) { y.p.seat = old; if (y.t !== x.t) out.push(y.t); }
            x.p.seat = n; return { did: 'Moved ' + whom(x) + ' to seat ' + n + (y && y.p.name ? '; ' + y.p.name + ' moved to seat ' + (old || '(none)') : ''), teams: out, seat: n };
          }
          var T = squadOf(to, S); if (T === x.t) throw new Error(whom(x) + ' is already in ' + T.name + '.');
          x.t.people.splice(x.i, 1); placed(x.p); x.p.seat = seatFor(T, S); T.people.push(x.p);
          return { did: 'Moved ' + whom(x) + ' from ' + x.t.name + ' to ' + T.name + ', seat ' + x.p.seat, teams: [x.t, T], seat: x.p.seat };
        });
      },
      addPerson: function (name, team, seat) {
        return withSquads(function (S) {
          var nm = String(name || '').trim(), T = squadOf(team, S), n = seat == null || seat === '' ? '' : seatNoOf(seat); if (!nm) throw new Error('Name the person.');
          if (seat != null && seat !== '' && !n) throw new Error('Seat as a number, for example 14.');
          if (T.people.some(function (p) { return p.name.toLowerCase() === nm.toLowerCase(); })) throw new Error(nm + ' is already in ' + T.name + '.');
          if (n && !freeDesks(S).some(function (d) { return d.dataset.s === seatOk(n); })) throw new Error('Seat ' + n + ' is taken. Nothing was changed.');
          var open = !n && T.people.filter(function (p) { return !p.name && p.seat; })[0];   // a seat the team already holds with no name on it
          if (open) { open.name = nm; n = open.seat; } else { n = n || seatFor(T, S); T.people.push({ name: nm, seat: n, ty: '', info: null }); }
          return { did: 'Added ' + nm + ' to ' + T.name + ', seat ' + n, teams: [T], seat: n };
        });
      },
      // on leave, retiring, moving…: written, not a change of seats here; the scenarios work with it by their date (update 110)
      setStatus: function (q, status, date, back) {
        return command(function () {
          var S = squads(), w = String(q || '').trim().toLowerCase(), st = String(status || '').trim(), who, b = before(), T = S.filter(function (t) { return nameOf(t.id).toLowerCase() === w; })[0];
          var none = !st || /^(none|no|clear|-)$/i.test(st), hit = ST_WORDS.filter(function (x) { return x.toLowerCase() === st.toLowerCase(); })[0];
          if (!none && !hit) throw new Error('Status is one of: ' + ST_WORDS.join(', ') + ', or none.');
          if (!none && !String(date || '').trim()) throw new Error('From which date? Give it as 2027-03-01.');
          if (T) who = { all: true, team: T.name, ids: T.people.map(function (p) { return p.id; }), say: 'the team ' + T.name };
          else { var x = findPerson(q, S); who = { name: x.p.name, team: x.t.name, seat: x.p.seat, ids: [x.p.id], say: whom(x) }; }
          return (none ? Promise.resolve({ dates: ['', ''] }) : window.__edenBrain('status', JSON.stringify({ raw: {}, more: { dates: [date, back || ''] } }))).then(function (a) {
            var d = a.dates; if (!none && !d[0]) throw new Error('"' + date + '" is not a date. Give it as 2027-03-01.'); if (!none && back && !d[1]) throw new Error('"' + back + '" is not a date. Give it as 2027-06-01.');
            if (d[1] && d[1] <= d[0]) throw new Error('The return date must be after ' + d[0] + '.');
            var v = none ? ['', '', ''] : [hit, d[0], d[1]];
            return writeStatus(who, v).then(function (L) { return markSheet(who, v).then(function (sheet) {
              return settle({ did: who.say + ': ' + (none ? 'no status any more' : hit + ' from ' + d[0] + (d[1] ? ', back ' + d[1] : '')), before: b }, false).then(function (r) { r.written_in = MS.list.filter(function (m) { return L.indexOf(m.id) >= 0; }).map(function (m) { return m.label || 'Start'; }); if (sheet) r.linked_program = sheet; return r; });
            }); });
          });
        });
      },
      removePerson: function (who) {
        return withSquads(function (S) { var x = findPerson(who, S); x.t.people.splice(x.i, 1); return { did: 'Removed ' + whom(x) + ' from ' + x.t.name + (x.p.seat ? '; seat ' + x.p.seat + ' is free' : ''), teams: [x.t] }; });
      },
      addTeam: function (name, n, nextTo) {
        return withSquads(function (S) {
          var nm = String(name || '').trim(), k = Math.round(+n); if (!nm) throw new Error('Name the team.'); if (!(k >= 1 && k <= 500)) throw new Error('The size must be a whole number.');
          if (S.some(function (t) { return t.name.toLowerCase() === nm.toLowerCase(); })) throw new Error('There is already a team "' + nm + '".');
          var seats = seatsFor(k, nextTo ? squadOf(nextTo, S) : null, S);
          return { did: 'Added the team ' + nm + ' with ' + k + ' seats: ' + seats.join(', '), teams: [{ name: nm, link: '', flag: '', people: seats.map(function (s) { return { name: '', seat: s, ty: '', info: null }; }) }] };
        });
      },
      renameTeam: function (team, name) {
        return command(function () {
          var t = findTeam(team), old = store.teams[t] || '', nm = String(name || '').trim(), b = before(); if (!nm) throw new Error('Give the new name.');
          if (liveTeams().some(function (x) { return x !== t && nameOf(x).toLowerCase() === nm.toLowerCase(); })) throw new Error('There is already a team "' + nm + '".');
          batch(function () { save('teams', t, nm); liveTeams().forEach(function (x) { if (old && (store.added[x] || {}).link === old && window.__setLink) window.__setLink(x, cap(nm)); }); });
          return settle({ did: 'Renamed ' + (old || 'the team') + ' to ' + cap(nm), before: b }, false);
        });
      },
      removeTeam: function (team) {
        return command(function () { var t = findTeam(team), n = nameOf(t), b = before(); shade(t, false); saveDeleted(t, true); syncAdded(); paint(); relayout(); return settle({ did: 'Removed the team ' + n, before: b }, false); });
      }
    };
    // ---- a seat by its number, a look at the plan, and a seat that is not real (update 99, 30 Dec 2026: "seat number 73 is on a
    // column . it doesnt exist"). A desk in no room is in no room's list: seat() finds every one.
    function whoSits(n, S) { var o = null; S.forEach(function (t) { t.people.forEach(function (p) { if (p.seat === String(n)) o = { t: t, p: p }; }); }); return o; }
    // an open job of the careers page keeps its seat by its name: "Open: <job>", then "Maybe hired: <job>"
    function placeJobs(s, S) {
      var O = 'Open: ', M = 'Maybe hired: ', low = function (v) { return String(v || '').trim().toLowerCase(); }, out = { added: [], hired: [], noseat: [], teams: [] }, all = {}, want = {}, n = {}, titles = {};
      function touch(t) { if (out.teams.indexOf(t) < 0) out.teams.push(t); }
      S.forEach(function (t) { t.people.forEach(function (p) { if (p.name) all[low(p.name)] = { t: t, p: p }; }); });
      function put(name, team, list) {
        var T = S.filter(function (t) { return low(nameOf(t.id)) === low(team); })[0], o, seat; if (!T) return;
        o = T.people.filter(function (p) { return !p.name && p.seat; })[0];
        if (o) o.name = name; else { try { seat = seatFor(T, S); } catch (e) { out.noseat.push(name); return; } o = { name: name, seat: seat, ty: '', info: null }; T.people.push(o); }
        all[low(name)] = { t: T, p: o }; touch(T); list.push(name + ' · ' + nameOf(T.id) + ', seat ' + o.seat);
      }
      s.jobs.forEach(function (j) { var k = low(j.title); titles[k] = 1; n[k] = (n[k] || 0) + 1; var label = j.title + (n[k] > 1 ? ' ' + n[k] : ''); want[low(O + label)] = 1; j.label = label; });
      (s.gone || []).forEach(function (g) { titles[low(g.title)] = 1; });
      Object.keys(all).forEach(function (k) {   // no longer on the page
        if (k.indexOf(low(O)) !== 0 || want[k]) return; var x = all[k], t = x.p.name.slice(O.length).trim(); if (!titles[low(t)] && !titles[low(t.replace(/ \d+$/, ''))]) return;
        x.p.name = M + t; delete all[k]; all[low(M + t)] = x; touch(x.t); out.hired.push(x.p.name + ' · ' + nameOf(x.t.id) + ', seat ' + x.p.seat);
      });
      s.jobs.forEach(function (j) {
        if (!j.team || j.team === '-' || all[low(O + j.label)]) return; var x = all[low(M + j.label)];
        if (x) { x.p.name = O + j.label; delete all[low(M + j.label)]; all[low(O + j.label)] = x; touch(x.t); out.added.push(x.p.name + ' · ' + nameOf(x.t.id) + ', seat ' + x.p.seat); return; }   // back on the page
        put(O + j.label, j.team, out.added);
      });
      (s.gone || []).forEach(function (g) { if (g.fresh && g.team && g.team !== '-' && !all[low(M + g.title)]) put(M + g.title, g.team, out.hired); });
      return out;
    }
    window.__edenJobs = function (s, dry) {
      if (dry) return placeJobs(s, squads()); var o;
      return withSquads(function (S) { o = placeJobs(s, S); if (!o.teams.length) o.teams = S.slice(0, 1); return { did: 'Careers page', teams: o.teams }; }).then(function () { return { added: o.added, hired: o.hired, noseat: o.noseat }; });
    };
    MORE.seat = function (q) {
      return Promise.resolve().then(function () {
        var n = seatNoOf(q), d; if (!n) throw new Error('Seat as a number, for example 73.'); d = deskEl(n);
        var x = whoSits(n, squads()), c = midOf(d), RL = roomList(), RN = roomOfPiece(RL, d), R = RL.filter(function (o) { return o.n === RN; })[0], b = deskBy[n] ? BENCH[+d.dataset.bench].desks : [d];
        return { seat: +n, on_the_plan: true, person: x && x.p.name || null, team: x ? x.t.name : null, room: R ? R.n : 'none (open space)', bench: b.map(function (g) { return +g.dataset.s; }) };
      });
    };
    // around: "seat 73", "R4" or nothing for the whole plan
    MORE.picture = function (around) {
      return Promise.resolve().then(function () {
        var svg = document.getElementById('plan'), A = svg.getBoundingClientRect(), w = String(around == null ? '' : around).trim(), gs = !w || /^(all|plan|the plan|whole plan)$/i.test(w) ? [] : findPieces(w), B = null;
        gs.forEach(function (g) { var r = g.getBoundingClientRect(); B = B ? [Math.min(B[0], r.left), Math.min(B[1], r.top), Math.max(B[2], r.right), Math.max(B[3], r.bottom)] : [r.left, r.top, r.right, r.bottom]; });
        if (gs.length && !(B[2] > B[0])) throw new Error('That is not shown on the plan.');
        return planImage().then(function (P) {
          var k = P.W / A.width, x = 0, y = 0, W = P.W, H = P.H;
          if (B) { var m = Math.max(B[2] - B[0], B[3] - B[1]) * (gs.length > 1 ? .4 : 2.2); x = Math.max(0, (B[0] - m - A.left) * k); y = Math.max(0, (B[1] - m - A.top) * k); W = Math.min(P.W, (B[2] + m - A.left) * k) - x; H = Math.min(P.H, (B[3] + m - A.top) * k) - y; }
          var z = Math.min(B ? 3 : 1, (B ? 900 : 1500) / Math.max(W, H)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(W * z)); c.height = Math.max(1, Math.round(H * z));
          var ctx = c.getContext('2d'); ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, c.width, c.height); ctx.drawImage(P.img, x, y, W, H, 0, 0, c.width, c.height); URL.revokeObjectURL(P.url);
          return { picture_of: B ? 'the plan around ' + w : 'the whole plan', jpeg: c.toDataURL('image/jpeg', .85).split(',')[1] };
        });
      });
    };
    // a seat that is not real (on a column, no chair, a cupboard): whoever sits there gets the nearest free seat, the desk goes.
    // Nobody else moves and the other seats keep their numbers. The mistake is kept, so the reading of plans can learn from it.
    MORE.removeSeat = function (q, why) {
      return command(function () {
        var n = seatNoOf(q); if (!n) throw new Error('Seat as a number, for example 73.'); var d = deskEl(n), S = squads(), x = whoSits(n, S), b = before(), to = '', p = Promise.resolve();
        if (x) { try { to = seatFor(x.t, S); } catch (e) { to = ''; } p = withSquads(function (S2) { var y = whoSits(n, S2); if (to) y.p.seat = to; else y.t.people.splice(y.t.people.indexOf(y.p), 1); return { did: '', teams: [y.t] }; }); }
        return p.then(function () { return command(function () { return removePieces([d], 'Removed the seat: '); }); }).then(function (r) {
          noted('Seat ' + n + ': ' + (why || 'not a real seat'), n); r.did[0] = 'Removed seat ' + n + ' from the plan'; r.before = b;
          if (x) r.did.push(to ? (x.p.name || 'The empty seat of ' + x.t.name) + ' moved to seat ' + to : (x.p.name || 'An empty seat of ' + x.t.name) + ' had to leave ' + x.t.name + ': no free seat');
          return r;
        });
      });
    };
    // what the person says the plan has wrong, for the people who teach Eden to read plans
    function noted(text, n) {
      if (!window.__edenMistake) return Promise.resolve(false); var i = n ? +n - 1 : -1;
      return window.__edenMistake(String(text).replace(/\s+/g, ' ').trim().slice(0, 500), { seat: n ? +n : null, box: (LAYOUT && LAYOUT.desks && LAYOUT.desks[i]) || null, v: LAYOUT && LAYOUT.v, elv: LAYOUT && LAYOUT.elv }).then(function () { return true; }, function () { return false; });
    }
    window.__edenNoted = noted;
    Object.keys(MORE).forEach(function (k) { eden[k] = MORE[k]; });
    window.eden = eden; window.__edenTeam = function (q) { var t = findTeam(q); return { id: t, name: nameOf(t) }; };
  })();
