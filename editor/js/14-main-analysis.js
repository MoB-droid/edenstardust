  // ---- ANALYSIS (C3 element inventory, set by the user 25 Nov 2026): a foldable table above PROGRAM, closed by default,
  // grouped by the six C3 sections. Tapping a row outlines that element on the plan (highlight colour, in #elhi under the
  // markers and the flags); tapping it again clears. The view and the zoom never change.
  var anWrap = document.getElementById('anwrap'), anTog = document.getElementById('antitle'), anBox = document.getElementById('antbl'), anSel = null;
  function anRows() { var E = LAYOUT && LAYOUT.elements; return E && Array.isArray(E.rows) ? E.rows : []; }
  function anDraw() {
    var g = document.getElementById('elhi'); if (!g) return;
    var r = anSel ? anRows().filter(function (x) { return x.id === anSel; })[0] : null;
    if (!r || !Array.isArray(r.boxes) || !r.boxes.length) { g.innerHTML = ''; return; }
    var h = [];
    // the core row shows the whole core reading at once (the user 14 Dec 2026, update 50): cement walls, core corridors,
    // usable elevators, core doors and the core line adjusted to the doors (falls back to the plain contour)
    if (/^cement core/i.test(r.name || '')) {
      var by = function (re) { return anRows().filter(function (x) { return re.test(x.name || ''); })[0]; };
      var rect = function (b, c) { return Array.isArray(b) && b.length >= 4 && b.every(isFinite) ? '<rect class="' + c + '" x="' + f1(Math.min(b[0], b[2])) + '" y="' + f1(Math.min(b[1], b[3])) + '" width="' + f1(Math.abs(b[2] - b[0])) + '" height="' + f1(Math.abs(b[3] - b[1])) + '"/>' : ''; };
      var layer = function (row, c) { if (row && Array.isArray(row.boxes)) row.boxes.forEach(function (b) { h.push(rect(b, c)); }); };
      layer(r, 'elf'); layer(by(/^core corridors/i), 'elk'); layer(by(/^usable elevators/i), 'ell'); layer(by(/^core doors/i), 'eld');
      var adj = by(/^core line adjusted/i), P = adj && Array.isArray(adj.poly) && adj.poly.length >= 8 && adj.poly.every(isFinite) ? adj.poly : r.poly;
      if (Array.isArray(P) && P.length >= 8 && P.every(isFinite)) { var q = []; for (var k = 0; k < P.length; k += 2) q.push(f1(P[k]) + ',' + f1(P[k + 1])); h.push('<polygon class="elc" points="' + q.join(' ') + '"/>'); }
      g.innerHTML = h.join(''); return;
    }
    // rooms, areas and corridors drawn along their own outline (polys: [[x, y, x, y, …], …] in plan units; the user 1 Dec 2026)
    if (Array.isArray(r.polys) && r.polys.length) {
      r.polys.forEach(function (P) {
        if (!Array.isArray(P) || P.length < 6 || !P.every(isFinite)) return;
        var q = []; for (var i = 0; i < P.length; i += 2) q.push(f1(P[i]) + ',' + f1(P[i + 1]));
        h.push('<polygon class="elh" points="' + q.join(' ') + '"/>');
      });
      g.innerHTML = h.join(''); return;
    }
    // a row of wall pieces (fill = 1, e.g. the core's walls): each piece painted solid, no frame
    if (r.fill) {
      r.boxes.forEach(function (b) {
        if (!Array.isArray(b) || b.length < 4 || !b.every(isFinite)) return;
        h.push('<rect class="' + (r.fill === 2 ? 'elh' : 'elf') + '" x="' + f1(Math.min(b[0], b[2])) + '" y="' + f1(Math.min(b[1], b[3])) + '" width="' + f1(Math.abs(b[2] - b[0])) + '" height="' + f1(Math.abs(b[3] - b[1])) + '"/>');
      });
      // the core's contour (poly: x, y, x, y, … in plan units)
      if (Array.isArray(r.poly) && r.poly.length >= 8 && r.poly.every(isFinite)) {
        var pts = []; for (var i = 0; i < r.poly.length; i += 2) pts.push(f1(r.poly[i]) + ',' + f1(r.poly[i + 1]));
        h.push('<polygon class="elc" points="' + pts.join(' ') + '"/>');
      }
      g.innerHTML = h.join(''); return;
    }
    r.boxes.forEach(function (b, bi) {
      if (!Array.isArray(b) || b.length < 4 || !b.every(isFinite)) return;
      // a shaped element (columns): highlighted along its own outline, round or square, not a framing box
      var shp = Array.isArray(r.shapes) ? r.shapes[bi] : null;
      if (shp === 'o') { h.push('<ellipse class="eli" cx="' + f1((b[0] + b[2]) / 2) + '" cy="' + f1((b[1] + b[3]) / 2) + '" rx="' + f1(Math.abs(b[2] - b[0]) / 2) + '" ry="' + f1(Math.abs(b[3] - b[1]) / 2) + '"/>'); return; }
      if (shp === 's') { h.push('<rect class="eli" x="' + f1(Math.min(b[0], b[2])) + '" y="' + f1(Math.min(b[1], b[3])) + '" width="' + f1(Math.abs(b[2] - b[0])) + '" height="' + f1(Math.abs(b[3] - b[1])) + '"/>'); return; }
      // the highlight sits on the item itself, no margin round it (the user 1 Dec 2026)
      var x = Math.min(b[0], b[2]), y = Math.min(b[1], b[3]), w = Math.abs(b[2] - b[0]), hh = Math.abs(b[3] - b[1]);
      var a = ' x="' + f1(x) + '" y="' + f1(y) + '" width="' + f1(w) + '" height="' + f1(hh) + '"';
      h.push('<rect class="elb"' + a + '/><rect class="eli"' + a + '/>');
    });
    // a row with a contour (e.g. the shell: the outer line of the floor plate)
    if (Array.isArray(r.poly) && r.poly.length >= 8 && r.poly.every(isFinite)) {
      var pp = []; for (var j = 0; j < r.poly.length; j += 2) pp.push(f1(r.poly[j]) + ',' + f1(r.poly[j + 1]));
      h.push('<polygon class="elc" points="' + pp.join(' ') + '"/>');
    }
    g.innerHTML = h.join('');
  }
  function anRender() {
    var rows = anRows();
    anWrap.hidden = !rows.length || !AN_OK; if (!rows.length || !AN_OK) { anBox.innerHTML = ''; anDraw(); return; }
    var h = '<table class="antab"><thead><tr><th class="num">#</th><th>Element</th><th>On layout</th><th>Location</th><th class="num">Count</th></tr></thead>', sec = 0;
    rows.forEach(function (r) {
      if (r.sec !== sec) { if (sec) h += '</tbody>'; sec = r.sec; h += '<tbody><tr class="sec"><td colspan="5">' + sec + ' · ' + esc(EL_SECTIONS[sec] || '') + '</td></tr>'; }
      var has = Array.isArray(r.boxes) && r.boxes.length > 0, yes = r.found === 'yes', fd = yes ? 'yes' : r.found === 'no' ? 'no' : 'not detected yet', on = anSel === r.id;
      h += '<tr class="el' + (has ? ' pick' : '') + (yes ? '' : ' nd') + (on ? ' on' : '') + '" data-id="' + esc(r.id) + '"' + (has ? ' tabindex="0" role="button" aria-pressed="' + on + '" aria-label="' + esc(r.id + ' ' + r.name + ': show on the plan') + '"' : '') + (r.note ? ' title="' + esc(r.note) + '"' : '') + '>'
        + '<td class="num">' + esc(r.id) + '</td><td class="en">' + esc(r.name) + '</td><td class="fd">' + fd + '</td>'
        + '<td class="lc" dir="auto">' + esc(r.loc || '') + (!yes && r.note ? '<small>' + esc(r.note) + '</small>' : '') + '</td>'
        + '<td class="num">' + (r.n === null || r.n === undefined ? '–' : esc(r.n)) + '</td></tr>';
    });
    anBox.innerHTML = h + '</tbody></table>';
    anDraw();
  }
  function anPick(tr) {
    if (!tr || !tr.classList.contains('pick')) return;
    elPick(tr.dataset.id);
  }
  // one element lit at a time, from ANALYSIS or from the meeting-room numbers in the Layout box
  function elPick(id) {
    anSel = anSel === id ? null : id;
    if (anSel && TYHI) TYHI = null;   // the rooms or the seat types, not both
    paintTyHi();
    anBox.querySelectorAll('tr.el').forEach(function (x) { var on = x.dataset.id === anSel; x.classList.toggle('on', on); if (x.classList.contains('pick')) x.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    anDraw();
  }
  anTog.addEventListener('click', function () {
    var open = anTog.getAttribute('aria-expanded') !== 'true';
    anTog.setAttribute('aria-expanded', open ? 'true' : 'false'); anBox.hidden = !open;
    alignProgram();
  });
  anBox.addEventListener('click', function (e) { anPick(e.target.closest('tr.el')); });
  anBox.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { var tr = e.target.closest('tr.el'); if (tr) { e.preventDefault(); anPick(tr); } } });
  window.__elReady = function () { anRender(); alignProgram(); };
  // ANALYSIS is shown only to the master and the rayon account (set by the user 29 Nov 2026); checked in Supabase (rpc sees_analysis).
  // The preview artifact has no Supabase: it shows the table.
  var AN_OK = !window.__edenAnalysis;
  if (window.__edenAnalysis) window.__edenAnalysis.then(function (m) { AN_OK = m === true; anRender(); alignProgram(); });
  anRender();
  window.__relayout = relayout;
  // PROGRAM folds open and closed like the Lay Out details (the user 8 Dec 2026); open or closed is remembered
  (function () {
    var pt = document.getElementById('progtog'), pb = document.getElementById('progbody'); if (!pt || !pb) return;
    var open = true; try { open = localStorage.getItem('eden:progfold') !== '0'; } catch (err) {}
    function set(v) { open = v; pt.setAttribute('aria-expanded', v ? 'true' : 'false'); pb.hidden = !v; }
    set(open);
    pt.addEventListener('click', function () { set(!open); try { localStorage.setItem('eden:progfold', open ? '1' : '0'); } catch (err) {} alignProgram(); });
  })();
  // tapping a team in the team list shades that team on the layout (tap again to clear)
  document.getElementById('summ').addEventListener('click', function (e) {
    var tb = e.target.closest('[data-ty]');
    var ab = e.target.closest('.addbtn-furn'); if (ab) { libOpen(); return; }
    var fb = e.target.closest('.furnbtn');
    if (fb) { furnEdit(!FURN_EDIT); return; }
    var lt = e.target.closest('.laydet-tog');
    if (lt) {
      LAYDET_OPEN = lt.getAttribute('aria-expanded') !== 'true';
      lt.setAttribute('aria-expanded', LAYDET_OPEN ? 'true' : 'false');
      var lb = document.getElementById('laydet-body'); if (lb) lb.hidden = !LAYDET_OPEN;
      try { localStorage.setItem('eden:laydet', LAYDET_OPEN ? '1' : '0'); } catch (err) {}
      alignProgram(); return;
    }
    var rf = e.target.closest('[data-rfold]');
    if (rf) {
      var id = rf.dataset.rfold; ROOM_OPEN[id] = !ROOM_OPEN[id];
      rf.setAttribute('aria-expanded', ROOM_OPEN[id] ? 'true' : 'false');
      var rl = document.querySelector('#summ [data-rlist="' + id + '"]'); if (rl) rl.hidden = !ROOM_OPEN[id];
      alignProgram(); return;
    }
    var rc = e.target.closest('.rchip');
    if (rc) {
      ROOM_SEL = ROOM_SEL === rc.dataset.room ? null : rc.dataset.room; roomHi(ROOM_SEL);
      document.querySelectorAll('#summ .rchip').forEach(function (x) { x.setAttribute('aria-pressed', x.dataset.room === ROOM_SEL ? 'true' : 'false'); });
      return;
    }
    var eb = e.target.closest('[data-el]');
    if (eb) { elPick(eb.dataset.el); return; }
    if (tb) { var same = TYHI && TYHI.t === tb.dataset.ty && TYHI.k === tb.dataset.k; TYHI = same ? null : { t: tb.dataset.ty, k: tb.dataset.k }; if (TYHI && anSel) elPick(anSel); paintTyHi(); return; }
    var b = e.target.closest('.tbtn'); if (!b) return;
    shade(b.dataset.t, b.getAttribute('aria-pressed') !== 'true');
  });
  function svgPt(e) {
    var p = plan.createSVGPoint(); p.x = e.clientX; p.y = e.clientY;
    return p.matrixTransform(plan.getScreenCTM().inverse());
  }
  // ---- Edit furniture (item 10, the user 10 Dec 2026): in edit mode the furniture (not the fixed pieces) can be dragged; Lock furniture ends it.
  // Several at once (the user 10 Dec 2026): drag a box on the empty plan round them, or Shift / Ctrl / Cmd + click to add or
  // remove one; dragging a selected piece moves them all. A move is kept with the layout (plan/current fmove).
  var FSEL = {}, FMQ = '#bgwrap .fm, #desks .fm:not(.ddel)';   // movable pieces: furniture and work desks
  function furnPaintSel() { document.querySelectorAll(FMQ).forEach(function (g) { g.classList.toggle('sel', FURN_EDIT && !!FSEL[g.dataset.fi]); }); furnRotIcon(); }
  // the turn icon (the user 10 Dec 2026): a small round button at the top right corner of the picked pieces, shown while
  // something is picked in edit mode; pressing it turns the pick 90°
  function furnRotIcon() {
    var old = document.getElementById('furnrot'); if (old) old.remove();
    if (!FURN_EDIT) return;
    var gs = [].slice.call(document.querySelectorAll(FMQ)).filter(function (x) { return FSEL[x.dataset.fi]; });
    if (!gs.length) return;
    var R = null;
    gs.forEach(function (g) { var r = g.getBoundingClientRect(); R = R ? { l: Math.min(R.l, r.left), t: Math.min(R.t, r.top), r: Math.max(R.r, r.right) } : { l: r.left, t: r.top, r: r.right }; });
    var M = plan.getScreenCTM(); if (!M) return;
    var I = M.inverse(), k = 1 / (M.a || 1), p = plan.createSVGPoint(); p.x = R.r; p.y = R.t; p = p.matrixTransform(I);
    var rr = 13 * k, cx = p.x + 6 * k, cy = p.y - 6 * k, a = 7 * k;
    var g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    g.setAttribute('id', 'furnrot'); g.setAttribute('role', 'button'); g.setAttribute('aria-label', 'Turn 90 degrees');
    g.innerHTML = '<title>Turn 90° (key R)</title><circle cx="' + f1(cx) + '" cy="' + f1(cy) + '" r="' + f1(rr) + '"/>'
      + '<path d="M' + f1(cx - a) + ' ' + f1(cy) + ' A' + f1(a) + ' ' + f1(a) + ' 0 1 1 ' + f1(cx) + ' ' + f1(cy + a) + '" stroke-width="' + f1(2 * k) + '"/>'
      + '<path class="hd" d="M' + f1(cx - 4 * k) + ' ' + f1(cy + a) + ' L' + f1(cx + 1.5 * k) + ' ' + f1(cy + a - 4 * k) + ' L' + f1(cx + 1.5 * k) + ' ' + f1(cy + a + 4 * k) + 'Z"/>';   // arrow head at the end: clockwise
    // the trash icon (the user 10 Dec 2026) at the top left corner of the pick: deletes the picked pieces
    var q = plan.createSVGPoint(); q.x = R.l; q.y = R.t; q = q.matrixTransform(I);
    var tx = q.x - 6 * k, b = 5 * k;
    g.innerHTML += '<g class="furndel" role="button" aria-label="Delete"><title>Delete (key Delete)</title><circle cx="' + f1(tx) + '" cy="' + f1(cy) + '" r="' + f1(rr) + '"/>'
      + '<path d="M' + f1(tx - b - 1.5 * k) + ' ' + f1(cy - b) + ' H' + f1(tx + b + 1.5 * k) + ' M' + f1(tx - 2 * k) + ' ' + f1(cy - b) + ' V' + f1(cy - b - 2 * k) + ' H' + f1(tx + 2 * k) + ' V' + f1(cy - b)
      + ' M' + f1(tx - b) + ' ' + f1(cy - b) + ' L' + f1(tx - b + 1 * k) + ' ' + f1(cy + b + 1.5 * k) + ' H' + f1(tx + b - 1 * k) + ' L' + f1(tx + b) + ' ' + f1(cy - b) + '" stroke-width="' + f1(1.8 * k) + '"/></g>';
    plan.appendChild(g);
  }
  // Undo of a furniture step: put the stored moves back, redraw the furniture layer and save
  function furnUndo(items) {
    if (!LAYOUT) return;
    var FM = FMOVE;
    items.forEach(function (it) { if (it[2]) FM[it[1]] = it[2]; else delete FM[it[1]]; });
    if (items.some(function (it) { return String(it[1]).charAt(0) === 'a'; })) furnRedrawAll();   // Undo of Add furniture
    // redraw only the pieces of this step, in place (the rest of the layer is untouched)
    var tmp = document.createElementNS('http://www.w3.org/2000/svg', 'g'); tmp.innerHTML = furnSvg(LAYOUT);
    var deskMoved = syncNewDesks();   // Undo of Add desks takes the new desks away again
    items.forEach(function (it) {
      if (String(it[1]).charAt(0) === 'd') {   // a desk: put its move back in place
        var dg = document.querySelector('#desks .fm[data-fi="' + it[1] + '"]'); if (!dg) return;
        var m = it[2] || [0, 0, 0, 0, 0]; dg.dataset.dx = f1(+m[0] || 0); dg.dataset.dy = f1(+m[1] || 0); dg.dataset.ro = +m[4] || 0; mvSet(dg);
        dg.classList.toggle('ddel', !!m[5]); deskMoved = true; return;
      }
      var now = document.querySelector('#bgwrap .fm[data-fi="' + it[1] + '"]'), fresh = tmp.querySelector('.fm[data-fi="' + it[1] + '"]');
      if (now && fresh) now.replaceWith(fresh);
      else if (now) now.remove();
      else if (fresh) {   // a deleted piece comes back in its own place in the drawing order
        var lay = document.querySelector('#bgwrap g.furn'), after = null;
        document.querySelectorAll('#bgwrap .fm').forEach(function (x) { if (!after && +x.dataset.fi > +it[1]) after = x; });
        if (after) after.parentNode.insertBefore(fresh, after); else if (lay) lay.appendChild(fresh);
      }
    });
    if (deskMoved) refreshDesks();   // relayout follows (the Undo button redraws)
    paintPatches();
    furnPaintSel();
    if (db) db.collection('fmove').doc('current').set({ m: FM }).then(function () { showErr(''); }, function () { showErr('Not saved. You may not have edit access to this page.'); });
  }
  // Furniture moves belong to the scenario shown (collection fmove, doc current: { m: moves }; the user 10 Dec 2026): a new
  // scenario starts as a copy of the one before it, and moving furniture in one never changes another. A scenario with no
  // moves of its own yet uses the moves the plan kept before (plan/current fmove).
  function furnLoad(snap) {
    var doc = snap && snap.docs ? snap.docs.filter(function (x) { return x.id === 'current'; })[0] : null, b = doc && doc.data();
    var src = b && b.m && typeof b.m === 'object' ? b.m : (LAYOUT && LAYOUT.fmove && typeof LAYOUT.fmove === 'object' ? LAYOUT.fmove : {});
    var next; try { next = JSON.parse(JSON.stringify(src)) || {}; } catch (e) { next = {}; }
    if (JSON.stringify(next) === JSON.stringify(FMOVE)) return;
    if (fd) return;   // never while a piece is being dragged
    FMOVE = next; furnRedrawAll();
  }
  function furnRedrawAll() {
    if (!LAYOUT) return;
    syncNewDesks();
    var old = document.querySelector('#bgwrap g.furn'), tmp = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    tmp.innerHTML = furnSvg(LAYOUT);
    var fresh = tmp.firstChild;
    if (old && fresh) old.parentNode.replaceChild(fresh, old); else if (fresh) document.getElementById('bgwrap').appendChild(fresh); else if (old) old.remove();
    document.querySelectorAll('#desks .fm').forEach(function (dg) {
      var m = FMOVE[dg.dataset.fi], ok = Array.isArray(m) && Math.abs(m[2] - dg.dataset.cx) < 5 && Math.abs(m[3] - dg.dataset.cy) < 5;
      dg.dataset.dx = f1(ok ? +m[0] || 0 : 0); dg.dataset.dy = f1(ok ? +m[1] || 0 : 0); dg.dataset.ro = ok ? +m[4] || 0 : 0; mvSet(dg);
      dg.classList.toggle('ddel', !!(ok && m[5]));
    });
    refreshDesks(); relayout(); paintPatches();
    furnPaintSel();
  }
  // A table or a desk and the chairs at it are one piece (the user 22 Dec 2026): picking it picks its chairs, so they move,
  // turn and are deleted together. A chair belongs to the table or desk nearest to it, where both stand now, within 60 cm.
  // A chair picked by itself stays by itself (one chair can still be moved or deleted).
  function tableGap(o, m, x, y) {   // distance from (x, y) to the edge of table o; m = its move { dx, dy, ro, cx, cy }
    if (o.k === 'o') return Math.max(0, Math.hypot(x - m.cx - m.dx, y - m.cy - m.dy) - o.r);
    var t = -((+m.ro || 0) + (+o.a || 0)) * Math.PI / 180, dx = x - m.cx - m.dx, dy = y - m.cy - m.dy;
    var u = dx * Math.cos(t) - dy * Math.sin(t), v = dx * Math.sin(t) + dy * Math.cos(t);
    return Math.hypot(Math.max(0, Math.abs(u) - (o.b[2] - o.b[0]) / 2), Math.max(0, Math.abs(v) - (o.b[3] - o.b[1]) / 2));
  }
  function withChairs(gs) {
    var has = {}, out = gs.slice(), T = [];
    gs.forEach(function (g) { has[g.dataset.fi] = 1; });
    function mv(g) { return { dx: +g.dataset.dx || 0, dy: +g.dataset.dy || 0, ro: +g.dataset.ro || 0, cx: +g.dataset.cx, cy: +g.dataset.cy }; }
    if (!gs.some(function (g) { return g.classList.contains('table') || g.classList.contains('dk'); })) return out;
    document.querySelectorAll('#bgwrap .fm.table').forEach(function (g) { var o = furnOf(g.dataset.fi); if (o) T.push({ fi: g.dataset.fi, o: o, m: mv(g) }); });
    allDesks.forEach(function (d) {
      var w = +(d.dataset.ow || d.dataset.w) / 2, h = +(d.dataset.oh || d.dataset.h) / 2, m = mv(d);
      T.push({ fi: d.dataset.fi, o: { k: 't', b: [m.cx - w, m.cy - h, m.cx + w, m.cy + h], a: Array.isArray(LAYOUT.ang) ? +LAYOUT.ang[d.dataset.s - 1] || 0 : 0 }, m: m });
    });
    document.querySelectorAll('#bgwrap .fm.chair').forEach(function (c) {
      if (has[c.dataset.fi]) return;
      var m = mv(c), best = 60 * CM, own = null;
      T.forEach(function (t) { var d = tableGap(t.o, t.m, m.cx + m.dx, m.cy + m.dy); if (d < best) { best = d; own = t.fi; } });
      if (own !== null && has[own]) out.push(c);
    });
    return out;
  }
  // an added bench still outside the plan is carried in as one piece (all the desks it came with)
  function mates(g) {
    if (!g.classList.contains('dout')) return [g];
    var r = newDesk(g.dataset.s);
    return [].slice.call(document.querySelectorAll('#desks .dk.dout:not(.ddel)')).filter(function (d) { var q = newDesk(d.dataset.s); return d === g || (r && q && r[6] && q[6] === r[6]); });
  }
  function pickMore(g) { withChairs(mates(g)).forEach(function (x) { FSEL[x.dataset.fi] = 1; }); }
  function furnDelete() {
    if (!FURN_EDIT) return;
    // furniture and work desks (the user 10 Dec 2026: desks can be deleted). A deleted desk is no seat: it is hidden and
    // marked gone (its person loses the desk); one Undo step brings it all back.
    var gs = [].slice.call(document.querySelectorAll(FMQ)).filter(function (x) { return FSEL[x.dataset.fi]; });
    if (!gs.length) return;
    gs = withChairs(gs);
    var FM = FMOVE, desks = gs.filter(function (g) { return g.closest('#desks'); });
    batch(function () {
      pushStep(gs.map(function (g) { return ['fmove', g.dataset.fi, clone(FM[g.dataset.fi]) || null]; }));
      gs.forEach(function (g) { FM[g.dataset.fi] = [+g.dataset.dx || 0, +g.dataset.dy || 0, +g.dataset.cx, +g.dataset.cy, +g.dataset.ro || 0, 1]; if (g.closest('#desks')) g.classList.add('ddel'); else g.remove(); });
      desks.forEach(function (g) { if (!store.gone[g.dataset.s]) saveGone(g.dataset.s, true); });
    });
    if (desks.length) { refreshDesks(); relayout(); }
    paintPatches();
    FSEL = {}; furnRotIcon();
    if (db) db.collection('fmove').doc('current').set({ m: FM }).then(function () { showErr(''); }, function () { showErr('Not saved. You may not have edit access to this page.'); });
  }
  function furnEdit(on) {
    FURN_EDIT = !!on && window.__edenRole !== 'viewer';
    if (!FURN_EDIT) FSEL = {};
    plan.classList.toggle('furnedit', FURN_EDIT);
    furnPaintSel();
    document.querySelectorAll('#summ .addbtn-furn').forEach(function (b) { b.hidden = !FURN_EDIT; });
    document.querySelectorAll('#summ .furnbtn:not(.addbtn-furn)').forEach(function (b) {
      b.textContent = FURN_EDIT ? 'Lock furniture' : 'Edit furniture';
      b.setAttribute('aria-pressed', FURN_EDIT ? 'true' : 'false');
      b.title = FURN_EDIT ? 'Lock the furniture: it can no longer be moved' : 'Move the furniture on the plan (fixed furniture stays) (drag a box round several to move them together)';
    });
  }
  var fd = null, fbox = null;
  plan.addEventListener('pointerdown', function (e) {
    if (!FURN_EDIT || e.button > 0) return;
    if (e.target.closest('#furnrot .furndel')) { e.stopPropagation(); e.preventDefault(); furnDelete(); return; }
    if (e.target.closest('#furnrot')) { e.stopPropagation(); e.preventDefault(); furnTurn(); return; }
    var g = e.target.closest(FMQ), add = e.shiftKey || e.ctrlKey || e.metaKey, p = svgPt(e);
    if (g) {
      e.stopPropagation(); e.preventDefault();
      var fi = g.dataset.fi;
      if (add) { if (FSEL[fi]) withChairs([g]).forEach(function (x) { delete FSEL[x.dataset.fi]; }); else pickMore(g); furnPaintSel(); return; }
      if (!FSEL[fi]) { FSEL = {}; pickMore(g); }
      furnPaintSel();
      var gs = [].slice.call(document.querySelectorAll(FMQ)).filter(function (x) { return FSEL[x.dataset.fi]; });
      fd = { gs: gs, x: p.x, y: p.y, sx: e.clientX, sy: e.clientY, d0: gs.map(function (x) { return [+x.dataset.dx || 0, +x.dataset.dy || 0]; }), moved: false };
      gs.forEach(function (x) { x.classList.add('drag'); });
      try { plan.setPointerCapture(e.pointerId); } catch (err) {}
      return;
    }
    // empty plan (not a desk, team or flag): drag a box to pick pieces; a plain click clears the pick
    if (e.target.closest('.team, #flags *, .rchip')) return;
    e.stopPropagation(); e.preventDefault();
    if (!add) { FSEL = {}; furnPaintSel(); }
    var r = document.createElementNS('http://www.w3.org/2000/svg', 'rect'); r.setAttribute('class', 'furnbox'); plan.appendChild(r);
    fbox = { x: p.x, y: p.y, r: r, base: Object.assign({}, FSEL) };
    try { plan.setPointerCapture(e.pointerId); } catch (err) {}
  }, true);   // capture: in edit mode a desk is picked, not opened or dragged as a seat
  plan.addEventListener('click', function (e) { if (FURN_EDIT && e.target.closest('#desks .dk')) { e.stopPropagation(); e.preventDefault(); } }, true);
  plan.addEventListener('pointermove', function (e) {
    if (fd) {
      e.preventDefault();
      // a click to pick a piece is not a move (no Undo step): it moves only after 5 px on screen
      if (!fd.moved && Math.abs(e.clientX - fd.sx) + Math.abs(e.clientY - fd.sy) < 5) return;
      fd.moved = true;
      var p = svgPt(e), mx = p.x - fd.x, my = p.y - fd.y;
      fd.gs.forEach(function (g, i) {
        var dx = fd.d0[i][0] + mx, dy = fd.d0[i][1] + my;
        g.dataset.dx = f1(dx); g.dataset.dy = f1(dy); mvSet(g);
      });
      furnRotIcon();
    } else if (fbox) {
      e.preventDefault();
      var q = svgPt(e), x0 = Math.min(fbox.x, q.x), y0 = Math.min(fbox.y, q.y), x1 = Math.max(fbox.x, q.x), y1 = Math.max(fbox.y, q.y);
      fbox.r.setAttribute('x', f1(x0)); fbox.r.setAttribute('y', f1(y0)); fbox.r.setAttribute('width', f1(x1 - x0)); fbox.r.setAttribute('height', f1(y1 - y0));
      FSEL = Object.assign({}, fbox.base);
      // a piece is picked when its centre is in the box
      document.querySelectorAll(FMQ).forEach(function (g) {
        var cx = +g.dataset.cx + (+g.dataset.dx || 0), cy = +g.dataset.cy + (+g.dataset.dy || 0);
        if (cx >= x0 && cx <= x1 && cy >= y0 && cy <= y1) FSEL[g.dataset.fi] = 1;
      });
      withChairs([].slice.call(document.querySelectorAll(FMQ)).filter(function (g) { return FSEL[g.dataset.fi]; })).forEach(function (g) { FSEL[g.dataset.fi] = 1; });
      furnPaintSel();
    }
  });
  function endFurn(e) {
    try { plan.releasePointerCapture(e.pointerId); } catch (err) {}
    if (fbox) { fbox.r.remove(); fbox = null; justDragged = true; setTimeout(function () { justDragged = false; }, 300); return; }
    if (!fd) return;
    var d = fd; fd = null;
    d.gs.forEach(function (g) { g.classList.remove('drag'); });
    if (!d.moved || !LAYOUT) return;
    justDragged = true; setTimeout(function () { justDragged = false; }, 300);
    furnSave(d.gs);
  }
  function mvSet(g) { g.setAttribute('transform', mvTransform(+g.dataset.dx || 0, +g.dataset.dy || 0, +g.dataset.ro || 0, +g.dataset.cx, +g.dataset.cy)); }
  function furnSave(gs) {
    if (!LAYOUT) return;
    var FM = FMOVE;
    // one Undo step (the Undo button by Generate, the user 10 Dec 2026): the pieces' moves before this change
    pushStep(gs.map(function (g) { return ['fmove', g.dataset.fi, clone(FM[g.dataset.fi]) || null]; }));
    gs.forEach(function (g) { FM[g.dataset.fi] = [+g.dataset.dx, +g.dataset.dy, +g.dataset.cx, +g.dataset.cy, +g.dataset.ro || 0]; });
    if (gs.some(function (g) { return g.closest('#desks'); })) { refreshDesks(); relayout(); }   // the layout changed: benches, markers, Generate follow
    paintPatches();
    if (db) db.collection('fmove').doc('current').set({ m: FM }).then(function () { showErr(''); }, function () { showErr('Not saved. You may not have edit access to this page.'); });
  }
  // turn the picked pieces 90° clockwise (the user 10 Dec 2026): one piece turns in place; several turn together round
  // the middle of the pick, keeping their places to each other. The turn icon on the pick or the R key.
  function furnTurn() {
    if (!FURN_EDIT) return;
    var gs = [].slice.call(document.querySelectorAll(FMQ)).filter(function (x) { return FSEL[x.dataset.fi]; });
    if (!gs.length) { showErr('Pick a sofa or armchair first, then turn it.'); return; }
    showErr('');
    var P = gs.map(function (g) { return [+g.dataset.cx + (+g.dataset.dx || 0), +g.dataset.cy + (+g.dataset.dy || 0)]; });
    var mx = 0, my = 0; P.forEach(function (c) { mx += c[0]; my += c[1]; }); mx /= P.length; my /= P.length;
    gs.forEach(function (g, i) {
      var nx = mx - (P[i][1] - my), ny = my + (P[i][0] - mx);   // 90° clockwise on screen (y points down)
      g.dataset.dx = f1(nx - g.dataset.cx); g.dataset.dy = f1(ny - g.dataset.cy);
      g.dataset.ro = ((+g.dataset.ro || 0) + 90) % 360; mvSet(g);
    });
    furnRotIcon();
    furnSave(gs);
  }
  document.addEventListener('keydown', function (e) {
    if (!FURN_EDIT || e.ctrlKey || e.metaKey || e.altKey) return;
    var del = e.key === 'Delete' || e.key === 'Backspace';
    if (!del && e.key !== 'r' && e.key !== 'R') return;
    if (e.target.closest && e.target.closest('input, textarea, select, [contenteditable]')) return;
    e.preventDefault(); if (del) furnDelete(); else furnTurn();
  });
  plan.addEventListener('pointerup', endFurn); plan.addEventListener('pointercancel', endFurn);
  function saveMove(t) {
    var mv = moveOf(t);
    relayout();
    if (db) {
      var ref = db.collection('moves').doc(String(t));
      (mv ? ref.set({ x: Math.round(mv.x * 10) / 10, y: Math.round(mv.y * 10) / 10 }) : ref.delete()).then(function () { showErr(''); }, function () {
        showErr('Move not saved. You may not have edit access to this page.');
      });
    } else {
      try { localStorage.setItem(LS, JSON.stringify(store)); } catch (e) {}
    }
  }
  var ds = null;
  teamsG.addEventListener('pointerdown', function (e) {
    var g = e.target.closest('.team'); if (!g || e.button > 0) return;
    ds = { g: g, t: g.dataset.t, sx: e.clientX, sy: e.clientY, prev: moveOf(g.dataset.t), moving: false };
    try { g.setPointerCapture(e.pointerId); } catch (err) {}
  });
  teamsG.addEventListener('pointermove', function (e) {
    if (!ds) return;
    if (!ds.moving) {
      if (Math.abs(e.clientX - ds.sx) + Math.abs(e.clientY - ds.sy) < 6) return;
      ds.moving = true; ds.kinds = captureKinds([ds.t]); dragT = ds.t; ds.g.classList.add('drag');
    }
    e.preventDefault();
    var p = svgPt(e);
    store.moves[ds.t] = { x: p.x, y: p.y };
    if (store.assign[ds.t]) { ds.prevAsg = store.assign[ds.t]; delete store.assign[ds.t]; }
    relayout();
  });
  function endDrag(e) {
    if (!ds) return;
    var d = ds; ds = null;
    try { d.g.releasePointerCapture(e.pointerId); } catch (err) {}
    if (!d.moving) return;
    justDragged = true; setTimeout(function () { justDragged = false; }, 300);
    d.g.classList.remove('drag');
    dragT = null;
    var stp = [['moves', d.t, clone(d.prev)]].concat(d.kinds || []);
    if (d.prevAsg) { stp.push(['assign', d.t, clone(d.prevAsg)]); writeAssign(d.t, null); }
    // moving a team takes its people along: their personal desks are cleared
    document.querySelectorAll('#srows tbody.grp[data-t="' + d.t + '"] tr.m').forEach(function (r) { if (store.pseat[r.dataset.s]) { stp.push(['pseat', r.dataset.s, store.pseat[r.dataset.s]]); writePseat(r.dataset.s, null); } });
    pushStep(stp);
    saveMove(d.t);
  }
  teamsG.addEventListener('pointerup', endDrag);
  teamsG.addEventListener('pointercancel', endDrag);
  relayout();
  function saveGone(seat, on) {
    pushStep([['gone', seat, clone(store.gone[seat])]]);
    if (on) store.gone[seat] = true; else delete store.gone[seat];
    relayout();
    if (db) {
      var ref = db.collection('gone').doc(String(seat));
      (on ? ref.set({ on: true }) : ref.delete()).then(function () { showErr(''); }, function () {
        showErr('Not saved. You may not have edit access to this page.');
      });
    } else {
      try { localStorage.setItem(LS, JSON.stringify(store)); } catch (e) {}
    }
  }
  function saveDeleted(t, on) {
    pushStep([['deleted', t, clone(store.deleted[t])]]);
    if (on) store.deleted[t] = true; else delete store.deleted[t];
    relayout();
    if (db) {
      var ref = db.collection('deleted').doc(String(t));
      (on ? ref.set({ on: true }) : ref.delete()).then(function () { showErr(''); }, function () {
        showErr('Not saved. You may not have edit access to this page.');
      });
    } else {
      try { localStorage.setItem(LS, JSON.stringify(store)); } catch (e) {}
    }
  }
  // centre the "Are you sure?" button on the Delete button that opened it
  function placeConfirm(c, btn) {
    var op = c.offsetParent; if (!op) return;
    var b = btn.getBoundingClientRect(), o = op.getBoundingClientRect();
    c.style.left = (b.left - o.left - op.clientLeft + b.width / 2) + 'px';
    c.style.top = (b.top - o.top - op.clientTop + b.height / 2) + 'px';
  }
  function closeConfirm() { document.querySelectorAll('.confirm').forEach(function (c) { c.remove(); }); }
  document.addEventListener('click', function (e) { if (!e.target.closest('.confirm, .delbtn')) closeConfirm(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeConfirm(); });
  // a person moved by drag sits at their own desk: collection pseat, doc = person row id, field s = desk number
  function writePseat(id, val) {
    if (val) store.pseat[id] = String(val); else delete store.pseat[id];
    if (db) {
      var ref = db.collection('pseat').doc(String(id));
      (val ? ref.set({ s: String(val) }) : ref.delete()).then(function () {}, function () { showErr('Not saved. You may not have edit access to this page.'); });
    } else { try { localStorage.setItem(LS, JSON.stringify(store)); } catch (e) {} }
  }
  function writePkind(id, on) {
    if (on) store.pkind[id] = true; else delete store.pkind[id];
    if (db) {
      var ref = db.collection('pkind').doc(String(id));
      (on ? ref.set({ on: true }) : ref.delete()).then(function () {}, function () { showErr('Not saved. You may not have edit access to this page.'); });
    } else { try { localStorage.setItem(LS, JSON.stringify(store)); } catch (e) {} }
  }
  function writePinfo(id, v) {
    var same = JSON.stringify(id === '_cols' ? store.pcols : store.pinfo[id] || null) === JSON.stringify(v || null);
    if (same) return;
    if (id === '_cols') store.pcols = v || []; else if (v) store.pinfo[id] = v; else delete store.pinfo[id];
    if (db) { var ref = db.collection('pinfo').doc(String(id)); (v ? ref.set(id === '_cols' ? { c: v } : { v: v }) : ref.delete()).then(function () {}, function () {}); }
  }
  window.__writePinfo = writePinfo;
  function writePtype(id, val) {
    if (val) store.ptype[id] = val; else delete store.ptype[id];
    if (db) {
      var ref = db.collection('ptype').doc(String(id));
      (val ? ref.set({ t: val }) : ref.delete()).then(function () {}, function () { showErr('Not saved. You may not have edit access to this page.'); });
    } else { try { localStorage.setItem(LS, JSON.stringify(store)); } catch (e) {} }
  }
  function writeAssign(t, val) {
    if (val) store.assign[t] = val; else delete store.assign[t];
    if (db) {
      var ref = db.collection('assign').doc(String(t));
      (val ? ref.set({ s: val }) : ref.delete()).then(function () {}, function () { showErr('Not saved. You may not have edit access to this page.'); });
    } else { try { localStorage.setItem(LS, JSON.stringify(store)); } catch (e) {} }
  }
  function writeMove(t, val) {
    if (val) store.moves[t] = val; else delete store.moves[t];
    if (db) {
      var ref = db.collection('moves').doc(String(t));
      (val ? ref.set({ x: val.x, y: val.y }) : ref.delete()).then(function () {}, function () { showErr('Not saved. You may not have edit access to this page.'); });
    } else { try { localStorage.setItem(LS, JSON.stringify(store)); } catch (e) {} }
  }
