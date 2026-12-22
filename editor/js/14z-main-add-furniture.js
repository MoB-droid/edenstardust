  // ---- Add furniture (update 66, 22 Dec 2026, the user): "Add furniture", beside "Lock furniture" and only while Edit
  // furniture is on, opens the library. The chosen piece lands outside the floor plan, top left, in the white area,
  // already picked: drag it to its place, R turns it. Desks get the next free seat numbers and count as seats once they
  // stand inside the plan. One Undo step per piece. Kept with the scenario. (Update 64 "+ Add desks" is part of it.)
  var CM = 72 / 2.54 / 50;   // plan units per cm (the plan is kept at 1:50)
  var BENCHES = [['1', 'Single desk'], ['2', 'Bench for 2'], ['3', 'Bench for 3'], ['2t', '2 + turned desk'], ['4', 'Bench for 4'], ['5', 'Bench for 5'], ['6', 'Bench for 6'], ['8', 'Bench for 8']];
  // the desks of a bench round its middle, plan units: [cx, cy, w, h, chair side]; len × dep = one desk
  function benchDesks(kind, len, dep, turn) {
    var D = [], n = parseInt(kind, 10), i;
    if (kind === '2t') D = [[-dep / 2, -dep / 2, len, dep, 0], [-dep / 2, dep / 2, len, dep, 2], [len / 2, 0, dep, len, 1]];
    else if (n === 1) D = [[0, 0, len, dep, 0]];
    else { var top = Math.ceil(n / 2); for (i = 0; i < n; i++) { var up = i < top, k = up ? i : i - top; D.push([(k - (top - 1) / 2) * len, (up ? -1 : 1) * dep / 2, len, dep, up ? 0 : 2]); } }
    for (i = 0; i < (turn || 0) % 4; i++) D = D.map(function (d) { return [-d[1], d[0], d[3], d[2], (d[4] + 1) % 4]; });
    return D;
  }
  // the desk size most desks of this plan have, in cm (to 5 cm)
  function planDeskSize() {
    var c = {}, best = null;
    ((LAYOUT && LAYOUT.desks) || []).forEach(function (d) {
      var a = Math.abs(d[2] - d[0]) / CM, b = Math.abs(d[3] - d[1]) / CM, k = Math.round(Math.max(a, b) / 5) * 5 + '×' + Math.round(Math.min(a, b) / 5) * 5;
      c[k] = (c[k] || 0) + 1; if (!best || c[k] > c[best]) best = k;
    });
    return best || '160×70';
  }
  // the places a piece on the plan takes now, as boxes (a desk: its top and its chair); turned pieces included
  function pieceRects(g) {
    var cx = +g.dataset.cx, cy = +g.dataset.cy, dx = +g.dataset.dx || 0, dy = +g.dataset.dy || 0, L = [];
    if (g.closest('#desks')) {
      var w0 = +(g.dataset.ow || g.dataset.w), h0 = +(g.dataset.oh || g.dataset.h), c = g.querySelector('circle.ch');
      L.push([cx - w0 / 2, cy - h0 / 2, w0, h0]); if (c) L.push([+c.getAttribute('cx') - 13, +c.getAttribute('cy') - 13, 26, 26]);
    } else { var b = g.getBBox(); L.push([b.x, b.y, b.width, b.height]); }
    return L.map(function (r) {
      var x = r[0] + r[2] / 2 - cx, y = r[1] + r[3] / 2 - cy, w = r[2] / 2, h = r[3] / 2, q = ((+g.dataset.ro || 0) / 90) % 4, t;
      for (; q > 0; q--) { t = x; x = -y; y = t; t = w; w = h; h = t; }
      return [cx + dx + x - w, cy + dy + y - h, cx + dx + x + w, cy + dy + y + h];
    });
  }
  // what a desk may not stand on: other desks and furniture where they are now (not the pieces in skip), walls, columns, the core
  // (a wall box wide both ways is a slanted wall's outer box, mostly free floor: left out)
  function standing(skip) {
    var B = [];
    skip = skip || {};
    document.querySelectorAll('#desks .dk:not(.ddel)').forEach(function (d) { if (!skip[d.dataset.fi]) B.push([+d.dataset.x, +d.dataset.y, +d.dataset.x + +d.dataset.w, +d.dataset.y + +d.dataset.h, 'a desk']); });
    document.querySelectorAll('#bgwrap .fm').forEach(function (g) { if (!skip[g.dataset.fi]) pieceRects(g).forEach(function (r) { B.push(r.concat('furniture')); }); });
    document.querySelectorAll('#bgwrap .furn > rect').forEach(function (r) { var b = r.getBBox(); B.push([b.x, b.y, b.x + b.width, b.y + b.height, 'furniture']); });
    (LAYOUT.elements && Array.isArray(LAYOUT.elements.rows) ? LAYOUT.elements.rows : []).forEach(function (r) {
      if (/^(gypsum walls|interior glass walls|cement core|columns)/i.test(r.name || '') && Array.isArray(r.boxes)) r.boxes.forEach(function (b) { if (Array.isArray(b) && b.length === 4 && b.every(isFinite) && !(/walls$/i.test(r.name) && Math.min(b[2] - b[0], b[3] - b[1]) > 60 * CM)) B.push([b[0], b[1], b[2], b[3], /^col/i.test(r.name) ? 'a column' : 'a wall']); });
    });
    return B;
  }
  function deskRects(D) {
    var R = [];
    D.forEach(function (d) { var c = chairAt(d[0], d[1], d[2], d[3], d[4]); R.push([d[0] - d[2] / 2, d[1] - d[3] / 2, d[0] + d[2] / 2, d[1] + d[3] / 2], [c[0] - 13, c[1] - 13, c[0] + 13, c[1] + 13]); });
    return R;
  }
  function crossing(r, b) { return r[0] < b[2] - 1 && r[2] > b[0] + 1 && r[1] < b[3] - 1 && r[3] > b[1] + 1; }
  function boxIn(r, P) { return inPolyXY(r[0], r[1], P) && inPolyXY(r[2], r[1], P) && inPolyXY(r[0], r[3], P) && inPolyXY(r[2], r[3], P); }
  // what is in the way of boxes R shifted by (x, y); '' = free
  function hitBy(R, x, y, B, SP) {
    for (var i = 0; i < R.length; i++) {
      var r = [R[i][0] + x, R[i][1] + y, R[i][2] + x, R[i][3] + y];
      if (SP && !boxIn(r, SP)) return 'outside the building';
      for (var j = 0; j < B.length; j++) if (crossing(r, B[j])) return B[j][4];
    }
    return '';
  }
  // the nearest free place to (x, y) for boxes R, at most `far` units away; else the place itself with what is in the way
  function freeSpot(R, x, y, B, SP, far) {
    var why = hitBy(R, x, y, B, SP); if (!why) return { x: x, y: y, why: '' };
    for (var r = 5; r <= far; r += 5) for (var a = 0; a < 16; a++) {
      var u = x + r * Math.cos(a * Math.PI / 8), v = y + r * Math.sin(a * Math.PI / 8);
      if (!hitBy(R, u, v, B, SP)) return { x: u, y: v, why: '' };
    }
    return { x: x, y: y, why: why };
  }
  function saveFurn() { if (db) db.collection('fmove').doc('current').set({ m: FMOVE }).then(function () { showErr(''); }, function () { showErr('Not saved. You may not have edit access to this page.'); }); }
  // puts the desks on the plan (D round x, y) and saves; returns their seat numbers
  function addDesks(D, x, y) {
    var s = (LAYOUT.desks || []).length, out = [];
    newDeskNos().forEach(function (n) { s = Math.max(s, n); });
    D.forEach(function (d) { s++; out.push(s); });
    pushStep(out.map(function (n) { return ['fmove', 'n' + n, null]; }));
    D.forEach(function (d, i) { FMOVE['n' + out[i]] = [+f1(x + d[0]), +f1(y + d[1]), +f1(d[2]), +f1(d[3]), d[4], LAYOUT.v || 0, out[0]]; delete FMOVE['d' + out[i]]; });
    syncNewDesks(); refreshDesks(); relayout(); saveFurn();
    return out;
  }
  // puts pieces of furniture (O, round 0, 0) on the plan round (x, y) and saves; returns their keys (e1, e2 …)
  function addPieces(O, x, y) {
    var n = 0, out = [];
    Object.keys(FMOVE).forEach(function (k) { if (k.charAt(0) === 'a' && isFinite(k.slice(1))) n = Math.max(n, +k.slice(1)); });
    var keys = O.map(function () { return ++n; });
    pushStep(keys.map(function (k) { return ['fmove', 'a' + k, null]; }));
    O.forEach(function (o, i) {
      var q = JSON.parse(JSON.stringify(o));
      if (q.b) q.b = [q.b[0] + x, q.b[1] + y, q.b[2] + x, q.b[3] + y].map(function (v) { return +f1(v); });
      if (q.c) q.c = [+f1(q.c[0] + x), +f1(q.c[1] + y)];
      FMOVE['a' + keys[i]] = { o: q, v: LAYOUT.v || 0 }; delete FMOVE['e' + keys[i]]; out.push('e' + keys[i]);
    });
    furnRedrawAll(); saveFurn();
    return out;
  }
  // ---- the library. Sizes in cm; a chair stands 26 cm from the edge (its middle), as the desks' chairs do
  function libTable(w, h, sides) {   // sides: chairs on [top, right, bottom, left]
    var O = [{ k: 't', b: [-w / 2 * CM, -h / 2 * CM, w / 2 * CM, h / 2 * CM] }];
    sides.forEach(function (n, s) { for (var i = 0; i < n; i++) { var t = ((i + 0.5) / n - 0.5) * (s % 2 ? h : w) * CM, e = ((s % 2 ? w : h) / 2 + 26) * CM; O.push({ k: 'c', q: 'm', c: s === 0 ? [t, -e] : s === 1 ? [e, t] : s === 2 ? [t, e] : [-e, t] }); } });
    return O;
  }
  function libRound(d, n) { var O = [{ k: 'o', c: [0, 0], r: d / 2 * CM }]; for (var i = 0; i < n; i++) { var a = (i + 0.5) / n * 2 * Math.PI, e = (d / 2 + 26) * CM; O.push({ k: 'c', q: 'm', c: [e * Math.sin(a), -e * Math.cos(a)] }); } return O; }
  function libSofa(w, n) { return [{ k: 's', b: [-w / 2 * CM, -40 * CM, w / 2 * CM, 40 * CM], n: n, a: 0 }]; }
  var LIBRARY = [
    ['Desks', BENCHES.map(function (b) { return { id: b[0] === '1' ? 'single desk' : b[0] === '2t' ? 'bench 2 + turned' : 'bench ' + b[0], name: b[1], desk: b[0] }; })],
    ['Meeting tables', [{ id: 'meeting table 4', name: 'Round, 4 chairs', size: 'ø 110', o: libRound(110, 4) }].concat([[6, 180, 90], [8, 240, 100], [10, 300, 110], [12, 360, 120], [14, 420, 120]].map(function (t) { return { id: 'meeting table ' + t[0], name: t[0] + ' chairs', size: t[1] + '×' + t[2], o: libTable(t[1], t[2], [t[0] / 2, 0, t[0] / 2, 0]) }; }))],
    ['Dining tables', [{ id: 'dining table 2', name: 'Square, 2 chairs', size: '70×70', o: libTable(70, 70, [1, 0, 1, 0]) }, { id: 'dining table 4', name: 'Square, 4 chairs', size: '90×90', o: libTable(90, 90, [1, 1, 1, 1]) }, { id: 'round dining table 4', name: 'Round, 4 chairs', size: 'ø 90', o: libRound(90, 4) }]],
    ['Seating', [{ id: 'chair', name: 'Chair', size: '', o: [{ k: 'c', q: 'm', c: [0, 0] }] }, { id: 'armchair', name: 'Armchair', size: '75×75', o: [{ k: 'a', c: [0, 0], s: 75 * CM, a: 0 }] }, { id: 'sofa 2', name: 'Sofa, 2 seats', size: '160×80', o: libSofa(160, 2) }, { id: 'sofa 3', name: 'Sofa, 3 seats', size: '220×80', o: libSofa(220, 3) }]],
    ['Side tables', [{ id: 'round side table', name: 'Round', size: 'ø 50', o: [{ k: 'o', c: [0, 0], r: 25 * CM }] }, { id: 'square side table', name: 'Square', size: '50×50', o: libTable(50, 50, [0, 0, 0, 0]) }]]
  ];
  function libItem(id) { var hit = null, w = String(id || '').trim().toLowerCase().replace(/\s+/g, ' '); LIBRARY.forEach(function (s) { s[1].forEach(function (x) { if (x.id === w) hit = x; }); }); return hit; }
  // the boxes a set of pieces takes, round 0, 0
  function objRects(O) { return O.map(function (o) { if (o.b) return o.b.slice(); var r = o.k === 'c' ? 13 : o.k === 'a' ? o.s / 2 : o.r; return [o.c[0] - r, o.c[1] - r, o.c[0] + r, o.c[1] + r]; }); }
  function hullOf(R) { return R.reduce(function (h, r) { return [Math.min(h[0], r[0]), Math.min(h[1], r[1]), Math.max(h[2], r[2]), Math.max(h[3], r[3])]; }, [Infinity, Infinity, -Infinity, -Infinity]); }
  // the free white place nearest the top left corner of the drawing, outside the floor plan; clear of markers, room
  // numbers, flags and pieces already waiting there. None free: above the drawing (the view grows, fitView).
  function parkSpot(R) {
    var h = hullOf(R), w = h[2] - h[0], t = h[3] - h[1], V = plan.viewBox.baseVal, gap = 24, px = V.width / (plan.clientWidth || 900), side = Math.max(95, 30 * px), top = Math.max(95, 42 * px), st = 14, P = shellPoly(LAYOUT), E = LAYOUT.extent, B = [], pts = [], best = null;
    document.querySelectorAll('#teams .team, #flags .flag, #rooms .rnum').forEach(function (g) { var b = g.getBBox(); if (b.width) B.push([b.x, b.y, b.x + b.width, b.y + b.height]); });
    document.querySelectorAll('#desks .dk.dout:not(.ddel), #bgwrap .fm').forEach(function (g) { pieceRects(g).forEach(function (r) { B.push(r); }); });
    if (P) for (var i = 0, j = P.length - 2; i < P.length; j = i, i += 2) { var L = Math.hypot(P[i] - P[j], P[i + 1] - P[j + 1]), n = Math.max(1, Math.ceil(L / 10)); for (var k = 0; k < n; k++) pts.push([P[j] + (P[i] - P[j]) * k / n, P[j + 1] + (P[i + 1] - P[j + 1]) * k / n]); }
    else B.push(E);
    for (var y = V.y + top; y + t + gap <= V.y + V.height; y += st) for (var x = V.x + side; x + w + gap <= V.x + V.width; x += st) {
      var c = (x - V.x) + (y - V.y);   // top: room for the bin and turn icons over a picked piece
      if (best && c >= best.c) break;
      var r = [x - gap, y - gap, x + w + gap, y + t + gap];
      if (B.some(function (b) { return r[0] < b[2] && r[2] > b[0] && r[1] < b[3] && r[3] > b[1]; })) continue;
      if (P && (inPolyXY(x + w / 2, y + t / 2, P) || pts.some(function (q) { return q[0] > r[0] && q[0] < r[2] && q[1] > r[1] && q[1] < r[3]; }))) continue;
      best = { x: x, y: y, c: c };
    }
    if (!best) best = { x: V.x + side, y: V.y - t - gap };
    return { x: best.x - h[0], y: best.y - h[1] };
  }
  // adds a library piece, waiting outside the plan or round (at.x, at.y); returns the keys of its pieces (d121 …, e1 …)
  function libAdd(it, size, at, D) {
    if (it.desk) {
      var m = String(size || planDeskSize()).match(/(\d+)\D+(\d+)/); D = D || benchDesks(it.desk, m[1] * CM, m[2] * CM, 0);
      at = at || parkSpot(deskRects(D)); return addDesks(D, at.x, at.y).map(function (n) { return 'd' + n; });
    }
    at = at || parkSpot(objRects(it.o)); return addPieces(it.o, at.x, at.y);
  }
  function libClose() { var m = document.getElementById('library'); if (m) { m.remove(); var b = document.querySelector('#summ .addbtn-furn'); if (b && !b.hidden) b.focus(); } }
  function libOpen() {
    libClose();
    var own = planDeskSize(), sizes = [own, '160×70', '140×70'].filter(function (s, i, A) { return A.indexOf(s) === i; }), m = document.createElement('div');
    function pic(it, sec) {
      var O = it.o, R, inner;
      if (it.desk) { var D = benchDesks(it.desk, 160 * CM, 70 * CM, 0); R = deskRects(D); inner = D.map(function (d) { var c = chairAt(d[0], d[1], d[2], d[3], d[4]); return '<circle cx="' + f1(c[0]) + '" cy="' + f1(c[1]) + '" r="13"/><rect x="' + f1(d[0] - d[2] / 2) + '" y="' + f1(d[1] - d[3] / 2) + '" width="' + f1(d[2]) + '" height="' + f1(d[3]) + '"/>'; }).join(''); }
      else { R = objRects(O); inner = furnSvg({ elements: { furn: O } }, {}); }
      var h = hullOf(R), w = Math.max(h[2] - h[0] + 12, sec === 0 ? 240 : 150), t = Math.max(h[3] - h[1] + 12, 100);
      return '<svg viewBox="' + [(h[0] + h[2] - w) / 2, (h[1] + h[3] - t) / 2, w, t].map(f1).join(' ') + '" aria-hidden="true">' + inner + '</svg>';
    }
    m.id = 'library';
    m.innerHTML = '<div class="libwin" role="dialog" aria-modal="true" aria-labelledby="libt"><div class="libhead"><h2 id="libt">Add furniture</h2><button type="button" class="libx" aria-label="Close">×</button></div>'
      + '<p class="libnote">The piece lands at the top left, outside the floor plan. Drag it to its place; R turns it.</p><div class="libbody">'
      + LIBRARY.map(function (s, i) {
        return '<section><h3>' + s[0] + (i === 0 ? '<label>Desk size <select>' + sizes.map(function (z, k) { return '<option value="' + z + '">' + z + ' cm' + (k ? '' : ' (this plan)') + '</option>'; }).join('') + '</select></label>' : '') + '</h3><div class="libgrid">'
          + s[1].map(function (it) { return '<button type="button" data-id="' + it.id + '">' + pic(it, i) + '<b>' + it.name + '</b>' + (it.size ? '<small>' + it.size + ' cm</small>' : '') + '</button>'; }).join('') + '</div></section>';
      }).join('') + '</div></div>';
    document.body.appendChild(m);
    m.addEventListener('click', function (e) {
      if (e.target === m || e.target.closest('.libx')) { libClose(); return; }
      var b = e.target.closest('button[data-id]'); if (!b) return;
      var it = libItem(b.dataset.id), size = m.querySelector('select').value; libClose();
      var keys = libAdd(it, size);
      furnEdit(true); FSEL = {}; keys.forEach(function (k) { FSEL[k] = 1; }); furnPaintSel();   // picked: ready to drag or turn
      var g = document.querySelector('.fm[data-fi="' + keys[0] + '"]'); if (g && g.scrollIntoView) g.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    });
    m.querySelector('.libx').focus();
  }
  document.addEventListener('keydown', function (e) {
    var m = document.getElementById('library'); if (!m) return;
    if (e.key === 'Escape') { e.stopPropagation(); libClose(); return; }
    if (e.key === 'Tab') {   // the keyboard stays in the window
      var F = m.querySelectorAll('button, select'), a = F[0], z = F[F.length - 1];
      if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
    } else if (e.key === 'Delete' || e.key === 'Backspace' || /^r$/i.test(e.key)) e.stopPropagation();   // not the pieces behind it
  }, true);
