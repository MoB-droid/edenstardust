  // ---- Add desks (update 64, 22 Dec 2026): "+ Add desks" in the LAY OUT box opens the bench types of the user's own
  // list; the picked one follows the pointer and a click puts it on the plan. It gets the next free seat numbers, counts
  // in the totals at once, and is moved, turned and deleted like every desk. One Undo step. Kept with the scenario.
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
    allDesks.forEach(function (d) { if (!skip[d.dataset.fi]) B.push([+d.dataset.x, +d.dataset.y, +d.dataset.x + +d.dataset.w, +d.dataset.y + +d.dataset.h, 'a desk']); });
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
  // the nearest free place to (x, y), at most 60 cm away; else the place itself with what is in the way
  function freePlace(D, x, y, B, SP) { return freeSpot(deskRects(D), x, y, B, SP, 34); }
  function freeSpot(R, x, y, B, SP, far) {
    var why = hitBy(R, x, y, B, SP); if (!why) return { x: x, y: y, why: '' };
    for (var r = 5; r <= far; r += 5) for (var a = 0; a < 16; a++) {
      var u = x + r * Math.cos(a * Math.PI / 8), v = y + r * Math.sin(a * Math.PI / 8);
      if (!hitBy(R, u, v, B, SP)) return { x: u, y: v, why: '' };
    }
    return { x: x, y: y, why: why };
  }
  // puts the desks on the plan (D round x, y) and saves; returns their seat numbers
  function addDesks(D, x, y, quiet) {
    var s = (LAYOUT.desks || []).length, out = [];
    newDeskNos().forEach(function (n) { s = Math.max(s, n); });
    D.forEach(function (d) { s++; out.push(s); });
    pushStep(out.map(function (n) { return ['fmove', 'n' + n, null]; }));
    D.forEach(function (d, i) { FMOVE['n' + out[i]] = [+f1(x + d[0]), +f1(y + d[1]), +f1(d[2]), +f1(d[3]), d[4], LAYOUT.v || 0]; delete FMOVE['d' + out[i]]; });
    syncNewDesks(); refreshDesks(); relayout();
    if (!quiet) { FSEL = {}; out.forEach(function (n) { FSEL['d' + n] = 1; }); }
    if (!quiet) furnEdit(true);   // the new bench is picked: drag it, turn it (R) or delete it right away
    if (db) db.collection('fmove').doc('current').set({ m: FMOVE }).then(function () { showErr(''); }, function () { showErr('Not saved. You may not have edit access to this page.'); });
    return out;
  }
  var adding = null;   // { kind, len, dep, turn, B, SP, g, bar, at }
  function addStop() { if (!adding) return; adding.g.remove(); adding.bar.remove(); plan.classList.remove('adding'); adding = null; }
  function addShow(p) {
    if (p) adding.at = p; if (!adding.at) return;
    var D = benchDesks(adding.kind, adding.len, adding.dep, adding.turn), q = freePlace(D, adding.at.x, adding.at.y, adding.B, adding.SP);
    adding.D = D; adding.q = q;
    adding.g.setAttribute('class', q.why ? 'no' : '');
    adding.g.innerHTML = D.map(function (d) { var c = chairAt(q.x + d[0], q.y + d[1], d[2], d[3], d[4]); return '<circle cx="' + f1(c[0]) + '" cy="' + f1(c[1]) + '" r="13"/><rect x="' + f1(q.x + d[0] - d[2] / 2) + '" y="' + f1(q.y + d[1] - d[3] / 2) + '" width="' + f1(d[2]) + '" height="' + f1(d[3]) + '"/>'; }).join('');
    adding.bar.querySelector('span').textContent = q.why ? (q.why === 'outside the building' ? 'No room here: outside the building.' : 'No room here: ' + q.why + ' is in the way.') : 'Click on the plan to place it.';
  }
  function addStart(kind, size) {
    addStop();
    var m = size.split('×').map(Number), g = document.createElementNS('http://www.w3.org/2000/svg', 'g'), bar = document.createElement('div');
    g.setAttribute('id', 'addghost'); plan.appendChild(g);
    bar.id = 'addbar'; bar.innerHTML = '<span role="status">Click on the plan to place it.</span><button type="button" data-a="turn">Turn (R)</button><button type="button" data-a="stop">Cancel (Esc)</button>';
    document.body.appendChild(bar);
    var w = document.getElementById('wrap').getBoundingClientRect(); bar.style.left = (w.left + w.width / 2) + 'px'; bar.style.top = Math.max(8, w.top + 12) + 'px';
    bar.addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; if (b.dataset.a === 'stop') addStop(); else { adding.turn++; addShow(); } });
    adding = { kind: kind, len: m[0] * CM, dep: m[1] * CM, turn: 0, B: standing(), SP: shellPoly(LAYOUT), g: g, bar: bar };
    plan.classList.add('adding');
  }
  function menuClose() { var m = document.getElementById('addmenu'); if (m) m.remove(); }
  function addDeskMenu(btn) {
    if (document.getElementById('addmenu')) { menuClose(); return; }
    addStop();
    var own = planDeskSize(), sizes = [own, '160×70', '140×70'].filter(function (s, i, A) { return A.indexOf(s) === i; });
    var m = document.createElement('div'); m.id = 'addmenu'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-label', 'Add desks');
    m.innerHTML = '<label>Desk size <select>' + sizes.map(function (s, i) { return '<option value="' + s + '">' + s + ' cm' + (i ? '' : ' (this plan)') + '</option>'; }).join('') + '</select></label><div class="addgrid">'
      + BENCHES.map(function (b) {
        var D = benchDesks(b[0], 32, 14, 0);
        return '<button type="button" data-k="' + b[0] + '"><svg viewBox="-68 -32 136 64" aria-hidden="true">' + D.map(function (d) { var x = d[0], y = d[1], c = d[4] === 0 ? [x, y - d[3] / 2 - 5] : d[4] === 2 ? [x, y + d[3] / 2 + 5] : [x + d[2] / 2 + 5, y]; return '<circle cx="' + c[0] + '" cy="' + c[1] + '" r="4.5"/><rect x="' + (x - d[2] / 2) + '" y="' + (y - d[3] / 2) + '" width="' + d[2] + '" height="' + d[3] + '"/>'; }).join('') + '</svg>' + b[1] + '</button>';
      }).join('') + '</div>';
    document.body.appendChild(m);
    var r = btn.getBoundingClientRect(); m.style.top = Math.max(8, Math.min(r.bottom + 6, innerHeight - m.offsetHeight - 8)) + 'px'; m.style.left = Math.max(8, Math.min(r.right - m.offsetWidth, innerWidth - m.offsetWidth - 8)) + 'px';
    m.addEventListener('click', function (e) { var b = e.target.closest('button[data-k]'); if (!b) return; var s = m.querySelector('select').value; menuClose(); addStart(b.dataset.k, s); });
    m.querySelector('button[data-k]').focus();
  }
  document.addEventListener('pointerdown', function (e) {
    if (document.getElementById('addmenu') && !e.target.closest('#addmenu, .addbtn-desk')) menuClose();
    if (!adding || e.button > 0 || !plan.contains(e.target)) return;
    e.stopPropagation(); e.preventDefault(); addShow(svgPt(e));
    if (adding.q.why) return;   // no room: the bar says why, the bench stays on the pointer
    var D = adding.D, q = adding.q; addStop();
    justDragged = true; setTimeout(function () { justDragged = false; }, 300);
    addDesks(D, q.x, q.y);
  }, true);
  document.addEventListener('pointermove', function (e) { if (adding && plan.contains(e.target)) addShow(svgPt(e)); }, true);
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { menuClose(); addStop(); return; }
    if (adding && (e.key === 'r' || e.key === 'R') && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); e.stopPropagation(); adding.turn++; addShow(); }
  }, true);
