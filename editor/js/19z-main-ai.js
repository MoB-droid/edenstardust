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
    function findTeam(q) {
      var w = String(q || '').trim().toLowerCase(); if (!w) throw new Error('Name a team.');
      var all = liveTeams(), hit = all.filter(function (t) { return nameOf(t).toLowerCase() === w; });
      if (!hit.length) hit = all.filter(function (t) { return nameOf(t).toLowerCase().indexOf(w) === 0; });
      if (!hit.length) hit = all.filter(function (t) { return nameOf(t).toLowerCase().indexOf(w) >= 0; });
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
      var teams = liveTeams().map(function (t) { return { team: nameOf(t), need: +((document.querySelector('.cnt[data-k="need"][data-id="' + t + '"]') || {}).textContent || 0), seated: (CUR[t] || []).length, note: noteOf(t) }; });
      return { seats: { total: txt('tottot'), used: txt('totused'), available: txt('totfree') }, teams: teams, problems: teams.filter(function (x) { return x.note; }).map(function (x) { return x.team + ': ' + x.note; }).concat(PL.apart.length ? [document.getElementById('linkmsg').textContent] : []) };
    }
    function hasOverlap() { return liveTeams().some(function (t) { return /seated with/.test(noteOf(t)); }); }
    function saved() { return pairsDone().then(function () { return window.__edenFlush ? window.__edenFlush() : null; }); }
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
    function inRoom(o) { return allPieces().filter(function (g) { var c = midOf(g); return inPolyXY(c[0], c[1], o.poly); }); }
    function sizeOf(P) { var x = P.filter(function (_, i) { return i % 2 === 0; }), y = P.filter(function (_, i) { return i % 2; }), m = function (a) { return Math.round((Math.max.apply(null, a) - Math.min.apply(null, a)) / CM / 10) / 10; }; return m(x) + ' × ' + m(y) + ' m'; }
    function roomInfo(o) {
      var gs = inRoom(o);
      // furniture the reading did not find (sofas, armchairs on plans with no furniture tags) is only part of the picture
      var read = ((LAYOUT.elements && LAYOUT.elements.furn) || []).some(function (f) { var c = f && !f.d && (f.c || (f.b && [(f.b[0] + f.b[2]) / 2, (f.b[1] + f.b[3]) / 2])); return c && inPolyXY(c[0], c[1], o.poly); });
      var info = { room: o.n, type: o.type, size: sizeOf(o.poly), desks: gs.filter(function (g) { return kindOfPiece(g) === 'desk'; }).map(function (g) { return +g.dataset.s; }),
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
    function command(fn) { try { canEdit(); was0 = badness(); was0.hist = hist.length; return fn(); } catch (e) { return Promise.reject(e); } }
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
            'eden.moveTeam(team, nextTo)': 'move a team next to another team; Generate runs by itself when it overlaps',
            'eden.moveTeamTo(team, x, y)': 'move a team to a point of the plan (plan units, as the desks)',
            'eden.swapTeams(a, b)': 'swap the places of two teams; Generate runs by itself when it overlaps',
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
            'eden.generate()': 'press Generate (a new seating of every team)',
            'eden.undo()': 'undo the last change'
          },
          note: 'Every command waits until the change is saved and answers with eden.report() plus "did" and "before" (seats before). Pages showing the same plan update at once.'
        };
      },
      report: function () { return Promise.resolve(report()); },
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
    window.eden = eden;
  })();
