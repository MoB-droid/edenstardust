// ---- Reading an uploaded PDF. This page only reads what is drawn (lines, curves, fills, text) and draws the plan
// picture. What the drawing means (desks, seat types, elements) is worked out by the server ("the brain"): the page
// sends it the raw reading and gets the answer back. See pageRaw and brain below.
var PDFJS = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/';
function loadScript(src) { return new Promise(function (ok, bad) { var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = function () { bad({ code: 'load' }); }; document.head.appendChild(s); }); }
function loadPdf() {
  if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
  // the worker script first: pdf.js then runs it on this page (no separate worker needed)
  return loadScript(PDFJS + 'pdf.worker.min.js').then(function () { return loadScript(PDFJS + 'pdf.min.js'); }).then(function () {
    window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS + 'pdf.worker.min.js'; return window.pdfjsLib;
  });
}
// straight horizontal (H: [x0, y, x1]) and vertical (V: [y0, x, y1]) segments lo–hi pt long (default 20–110), in page points (top-left origin)
function pdfSegments(lib, page, vp, lo, hi) {
  lo = lo || 20; hi = hi || 110;
  return page.getOperatorList().then(function (ol) {
    var O = lib.OPS, U = lib.Util, fn = ol.fnArray, ar = ol.argsArray, ctm = [1, 0, 0, 1, 0, 0], st = [], H = [], V = [], A = [];
    function add(M, x0, y0, x1, y1) {
      var ax = M[0] * x0 + M[2] * y0 + M[4], ay = M[1] * x0 + M[3] * y0 + M[5], bx = M[0] * x1 + M[2] * y1 + M[4], by = M[1] * x1 + M[3] * y1 + M[5];
      var dx = Math.abs(bx - ax), dy = Math.abs(by - ay), len = Math.sqrt(dx * dx + dy * dy);
      if (len > lo && len < hi) A.push([ax, ay, bx, by]);   // every straight segment, at any angle
      if (dy < 0.3 && dx > lo && dx < hi) H.push([Math.min(ax, bx), (ay + by) / 2, Math.max(ax, bx)]);
      else if (dx < 0.3 && dy > lo && dy < hi) V.push([Math.min(ay, by), (ax + bx) / 2, Math.max(ay, by)]);
    }
    for (var i = 0; i < fn.length; i++) {
      var f = fn[i], a = ar[i];
      if (f === O.save) st.push(ctm.slice());
      else if (f === O.restore) { if (st.length) ctm = st.pop(); }
      else if (f === O.transform) ctm = U.transform(ctm, a);
      else if (f === O.paintFormXObjectBegin) { st.push(ctm.slice()); if (a && a[0]) ctm = U.transform(ctm, a[0]); }
      else if (f === O.paintFormXObjectEnd) { if (st.length) ctm = st.pop(); }
      else if (f === O.constructPath) {
        var M = U.transform(vp.transform, ctm), ops = a[0], c = a[1], j = 0, cx = 0, cy = 0, sx = 0, sy = 0;
        for (var k = 0; k < ops.length; k++) {
          var o = ops[k];
          if (o === O.moveTo) { cx = sx = c[j]; cy = sy = c[j + 1]; j += 2; }
          else if (o === O.lineTo) { add(M, cx, cy, c[j], c[j + 1]); cx = c[j]; cy = c[j + 1]; j += 2; }
          else if (o === O.curveTo) { cx = c[j + 4]; cy = c[j + 5]; j += 6; }
          else if (o === O.curveTo2 || o === O.curveTo3) { cx = c[j + 2]; cy = c[j + 3]; j += 4; }
          else if (o === O.closePath) { add(M, cx, cy, sx, sy); cx = sx; cy = sy; }
          else if (o === O.rectangle) { var x = c[j], y = c[j + 1], w = c[j + 2], h = c[j + 3]; add(M, x, y, x + w, y); add(M, x + w, y, x + w, y + h); add(M, x + w, y + h, x, y + h); add(M, x, y + h, x, y); cx = sx = x; cy = sy = y; j += 4; }
        }
      }
    }
    return { H: H, V: V, A: A };
  });
}
// every line and curve of the page (curves cut into 8 chords), in page points: [ax, ay, bx, by, curve, lineWidth, coloured, filled]
// coloured = drawn in a colour (red / blue annotations, dimensions): left out of the reading; 2 = green (the server keeps
// green lines only where they hatch a wall: a green-hatched wall is a wall, the user 1 Dec 2026)
function pdfInk(lib, page) {
  var vp = page.getViewport({ scale: 1 });
  return page.getOperatorList().then(function (ol) {
    var O = lib.OPS, U = lib.Util, fn = ol.fnArray, ar = ol.argsArray, ctm = [1, 0, 0, 1, 0, 0], st = [], lw = 1, sc = 0, fc = 0, out = [], cur = null;
    function colour(a) {
      var r, g, b;
      if (a && typeof a[0] === 'string' && /^#/.test(a[0])) { r = parseInt(a[0].substr(1, 2), 16); g = parseInt(a[0].substr(3, 2), 16); b = parseInt(a[0].substr(5, 2), 16); }
      else if (a && a.length >= 3) { r = +a[0]; g = +a[1]; b = +a[2]; if (r <= 1 && g <= 1 && b <= 1) { r *= 255; g *= 255; b *= 255; } }
      else return 0;
      if (Math.max(r, g, b) - Math.min(r, g, b) <= 60) return 0;
      return g > r + 40 && g > b + 40 ? 2 : 1;
    }
    var PAINT = {}; ['stroke', 'closeStroke', 'fill', 'eoFill', 'fillStroke', 'eoFillStroke', 'closeFillStroke', 'closeEOFillStroke'].forEach(function (k) { if (O[k] !== undefined) PAINT[O[k]] = k; });
    for (var i = 0; i < fn.length; i++) {
      var f = fn[i], a = ar[i];
      if (f === O.save) st.push([ctm.slice(), lw, sc, fc]);
      else if (f === O.restore) { if (st.length) { var s0 = st.pop(); ctm = s0[0]; lw = s0[1]; sc = s0[2]; fc = s0[3]; } }
      else if (f === O.transform) ctm = U.transform(ctm, a);
      else if (f === O.setLineWidth) lw = a[0];
      else if (f === O.setStrokeRGBColor) sc = colour(a);
      else if (f === O.setFillRGBColor) fc = colour(a);
      else if (f === O.paintFormXObjectBegin) { st.push([ctm.slice(), lw, sc, fc]); if (a && a[0]) ctm = U.transform(ctm, a[0]); }
      else if (f === O.paintFormXObjectEnd) { if (st.length) { var s1 = st.pop(); ctm = s1[0]; lw = s1[1]; sc = s1[2]; fc = s1[3]; } }
      else if (f === O.constructPath) {
        var M = U.transform(vp.transform, ctm), ops = a[0], c = a[1], j = 0, cx = 0, cy = 0, sx = 0, sy = 0, segs = [];
        var add = function (x0, y0, x1, y1, cv) { segs.push([M[0] * x0 + M[2] * y0 + M[4], M[1] * x0 + M[3] * y0 + M[5], M[0] * x1 + M[2] * y1 + M[4], M[1] * x1 + M[3] * y1 + M[5], cv]); };
        for (var k = 0; k < ops.length; k++) {
          var o = ops[k];
          if (o === O.moveTo) { cx = sx = c[j]; cy = sy = c[j + 1]; j += 2; }
          else if (o === O.lineTo) { add(cx, cy, c[j], c[j + 1], 0); cx = c[j]; cy = c[j + 1]; j += 2; }
          else if (o === O.curveTo || o === O.curveTo2 || o === O.curveTo3) {
            var p1, p2, p3;
            if (o === O.curveTo) { p1 = [c[j], c[j + 1]]; p2 = [c[j + 2], c[j + 3]]; p3 = [c[j + 4], c[j + 5]]; j += 6; }
            else if (o === O.curveTo2) { p1 = [cx, cy]; p2 = [c[j], c[j + 1]]; p3 = [c[j + 2], c[j + 3]]; j += 4; }
            else { p1 = [c[j], c[j + 1]]; p2 = [c[j + 2], c[j + 3]]; p3 = p2; j += 4; }
            var px = cx, py = cy;
            for (var t = 1; t <= 8; t++) {
              var u = t / 8, v = 1 - u, x = v * v * v * cx + 3 * v * v * u * p1[0] + 3 * v * u * u * p2[0] + u * u * u * p3[0], y = v * v * v * cy + 3 * v * v * u * p1[1] + 3 * v * u * u * p2[1] + u * u * u * p3[1];
              add(px, py, x, y, 1); px = x; py = y;
            }
            cx = p3[0]; cy = p3[1];
          }
          else if (o === O.closePath) { add(cx, cy, sx, sy, 0); cx = sx; cy = sy; }
          else if (o === O.rectangle) { var rx = c[j], ry = c[j + 1], rw = c[j + 2], rh = c[j + 3]; add(rx, ry, rx + rw, ry, 0); add(rx + rw, ry, rx + rw, ry + rh, 0); add(rx + rw, ry + rh, rx, ry + rh, 0); add(rx, ry + rh, rx, ry, 0); cx = sx = rx; cy = sy = ry; j += 4; }
        }
        cur = segs;
      }
      else if (cur && PAINT[f]) {
        var fill = /fill/i.test(PAINT[f]) && !/Stroke/.test(PAINT[f]), col = fill ? fc : sc;
        cur.forEach(function (q) { out.push([q[0], q[1], q[2], q[3], q[4], lw, col, fill ? 1 : 0]); });
        cur = null;
      }
      else if (f === O.endPath) cur = null;
    }
    return { segs: out, w: vp.width, h: vp.height };
  });
}
// one pass over the page: every path (polylines in page points, its fill / stroke colour, door-swing arcs) and every text item
function elRead(lib, page) {
  var vp = page.getViewport({ scale: 1 });
  return Promise.all([page.getOperatorList(), page.getTextContent()]).then(function (r) {
    var ol = r[0], tc = r[1], O = lib.OPS, U = lib.Util, fn = ol.fnArray, ar = ol.argsArray, ctm = [1, 0, 0, 1, 0, 0], st = [], sc = [0, 0, 0], fc = [0, 0, 0], lw = 1, P = [], cur = null;
    function rgb(a) {
      if (a && typeof a[0] === 'string' && /^#/.test(a[0])) return [parseInt(a[0].substr(1, 2), 16), parseInt(a[0].substr(3, 2), 16), parseInt(a[0].substr(5, 2), 16)];
      if (a && a.length >= 3) { var x = [+a[0], +a[1], +a[2]]; if (x[0] <= 1 && x[1] <= 1 && x[2] <= 1) x = x.map(function (v) { return v * 255; }); return x; }
      return [0, 0, 0];
    }
    var PAINT = {}; ['stroke', 'closeStroke', 'fill', 'eoFill', 'fillStroke', 'eoFillStroke', 'closeFillStroke', 'closeEOFillStroke'].forEach(function (k) { if (O[k] !== undefined) PAINT[O[k]] = k; });
    for (var i = 0; i < fn.length; i++) {
      var f = fn[i], a = ar[i];
      if (f === O.save) st.push([ctm.slice(), sc, fc, lw]);
      else if (f === O.restore) { if (st.length) { var s0 = st.pop(); ctm = s0[0]; sc = s0[1]; fc = s0[2]; lw = s0[3]; } }
      else if (f === O.setLineWidth) lw = a[0];
      else if (f === O.transform) ctm = U.transform(ctm, a);
      else if (f === O.setStrokeRGBColor) sc = rgb(a);
      else if (f === O.setFillRGBColor) fc = rgb(a);
      else if (f === O.paintFormXObjectBegin) { st.push([ctm.slice(), sc, fc, lw]); if (a && a[0]) ctm = U.transform(ctm, a[0]); }
      else if (f === O.paintFormXObjectEnd) { if (st.length) { var s1 = st.pop(); ctm = s1[0]; sc = s1[1]; fc = s1[2]; lw = s1[3]; } }
      else if (f === O.constructPath) {
        var M = U.transform(vp.transform, ctm), ops = a[0], c = a[1], j = 0, cx = 0, cy = 0, sx = 0, sy = 0, lines = [], ln = null, arcs = [], moved = false;
        var T = function (x, y) { return [M[0] * x + M[2] * y + M[4], M[1] * x + M[3] * y + M[5]]; };
        var to = function (x, y) { var p = T(x, y); if (!ln) { var q = T(cx, cy); ln = [q[0], q[1]]; lines.push(ln); } ln.push(p[0], p[1]); };
        for (var k = 0; k < ops.length; k++) {
          var o = ops[k];
          if (o === O.moveTo) { cx = sx = c[j]; cy = sy = c[j + 1]; j += 2; ln = null; moved = true; }
          else if (o === O.lineTo) { if (moved) to(c[j], c[j + 1]); cx = c[j]; cy = c[j + 1]; j += 2; }
          else if (o === O.curveTo || o === O.curveTo2 || o === O.curveTo3) {
            var p1, p2, p3;
            if (o === O.curveTo) { p1 = [c[j], c[j + 1]]; p2 = [c[j + 2], c[j + 3]]; p3 = [c[j + 4], c[j + 5]]; j += 6; }
            else if (o === O.curveTo2) { p1 = [cx, cy]; p2 = [c[j], c[j + 1]]; p3 = [c[j + 2], c[j + 3]]; j += 4; }
            else { p1 = [c[j], c[j + 1]]; p2 = [c[j + 2], c[j + 3]]; p3 = p2; j += 4; }
            if (moved) {
              var B = function (u) { var v = 1 - u; return T(v * v * v * cx + 3 * v * v * u * p1[0] + 3 * v * u * u * p2[0] + u * u * u * p3[0], v * v * v * cy + 3 * v * v * u * p1[1] + 3 * v * u * u * p2[1] + u * u * u * p3[1]); };
              for (var t = 1; t <= 8; t++) { var q2 = B(t / 8); if (!ln) { var q0 = T(cx, cy); ln = [q0[0], q0[1]]; lines.push(ln); } ln.push(q2[0], q2[1]); }
              var ac = elArc(B(0), B(0.5), B(1), B(0.25));
              if (ac) arcs.push(ac);
            }
            cx = p3[0]; cy = p3[1];
          }
          else if (o === O.closePath) { if (moved && ln) to(sx, sy); cx = sx; cy = sy; ln = null; }
          else if (o === O.rectangle) { var rx = c[j], ry = c[j + 1], rw = c[j + 2], rh = c[j + 3], A = T(rx, ry), Bq = T(rx + rw, ry), C = T(rx + rw, ry + rh), D = T(rx, ry + rh); lines.push([A[0], A[1], Bq[0], Bq[1], C[0], C[1], D[0], D[1], A[0], A[1]]); ln = null; cx = sx = rx; cy = sy = ry; j += 4; moved = true; }
        }
        cur = { lines: lines, arcs: arcs, w: Math.round(lw * Math.sqrt(Math.abs(M[0] * M[3] - M[1] * M[2])) * 100) / 100 };
      }
      else if (cur && PAINT[f]) {
        var nm = PAINT[f], fill = /fill/i.test(nm), stroke = /stroke/i.test(nm), b = [Infinity, Infinity, -Infinity, -Infinity];
        cur.lines.forEach(function (l) { for (var q = 0; q < l.length; q += 2) { b[0] = Math.min(b[0], l[q]); b[1] = Math.min(b[1], l[q + 1]); b[2] = Math.max(b[2], l[q]); b[3] = Math.max(b[3], l[q + 1]); } });
        if (isFinite(b[0])) P.push({ lines: cur.lines, arcs: cur.arcs, b: b, fill: fill ? fc : null, stroke: stroke ? sc : null, w: cur.w });   // w: line width, page points
        cur = null;
      }
      else if (f === O.endPath) cur = null;
    }
    var T2 = [], Rt = [];
    tc.items.forEach(function (it) {
      var s = String(it.str || '').trim(); if (!s) return;
      var m = U.transform(vp.transform, it.transform), fs = Math.hypot(m[2], m[3]);
      if (fs < 2) return;
      if (Math.abs(m[1]) > 0.2 * Math.abs(m[0])) {   // rotated text (dimensions): only its centre is kept
        var ux = m[0] / (Math.hypot(m[0], m[1]) || 1), uy = m[1] / (Math.hypot(m[0], m[1]) || 1), w = it.width || s.length * fs * 0.5;
        Rt.push({ s: s, c: [m[4] + ux * w / 2 + uy * fs / 2, m[5] + uy * w / 2 - ux * fs / 2], fs: fs }); return;
      }
      T2.push({ s: s, x0: m[4], x1: m[4] + (it.width || s.length * fs * 0.5), y: m[5], fs: fs });
    });
    return { paths: P, text: T2, rot: Rt, w: vp.width, h: vp.height };
  });
}
// a cubic piece that is a circular arc (door swing): centre, radius, start, end, span in degrees; null if not round
function elArc(a, m, b, q) {
  var ax = a[0], ay = a[1], bx = m[0], by = m[1], cx = b[0], cy = b[1], d = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by));
  if (Math.abs(d) < 1e-6) return null;
  var ux = ((ax * ax + ay * ay) * (by - cy) + (bx * bx + by * by) * (cy - ay) + (cx * cx + cy * cy) * (ay - by)) / d;
  var uy = ((ax * ax + ay * ay) * (cx - bx) + (bx * bx + by * by) * (ax - cx) + (cx * cx + cy * cy) * (bx - ax)) / d;
  var r = Math.hypot(ax - ux, ay - uy); if (!(r > 0) || Math.abs(Math.hypot(q[0] - ux, q[1] - uy) - r) > 0.03 * r) return null;
  var t0 = Math.atan2(ay - uy, ax - ux), t1 = Math.atan2(cy - uy, cx - ux), sp = Math.abs(t1 - t0); if (sp > Math.PI) sp = 2 * Math.PI - sp;
  return { c: [ux, uy], r: r, s: a, e: b, span: sp * 180 / Math.PI };
}
// the plan picture: the building area, grayscale, light greys to white, a few grey levels (small PNG)
// A clean picture (the user 8 Dec 2026): the uploaded drawing without its text and without the coloured marks drawn
// over it (red furniture tags and revision clouds, green dimension lines, blue / green services symbols): text is not
// drawn, coloured ink is drawn transparent; black and grey ink (walls, glass, doors, furniture) stays.
function isInk(v) {
  if (typeof v !== 'string') return false;
  var m = v.match(/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i), r, g, b;
  if (m) { r = parseInt(m[1], 16); g = parseInt(m[2], 16); b = parseInt(m[3], 16); }
  else { m = v.match(/^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/); if (!m) return false; r = +m[1]; g = +m[2]; b = +m[3]; }
  return Math.max(r, g, b) - Math.min(r, g, b) >= 60;   // coloured, not black / grey / white
}
// cement drawn as a solid grey fill (core walls, columns; e.g. 500TLV L19: core #787878, columns #808080) is painted in
// the locked cement colour (--plan-cement), so columns the brain did not read still look like cement (the user 10 Dec 2026)
function cementFill(v) {
  if (typeof v !== 'string') return null;
  var m = v.match(/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i), r, g, b;
  if (m) { r = parseInt(m[1], 16); g = parseInt(m[2], 16); b = parseInt(m[3], 16); }
  else { m = v.match(/^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/); if (!m) return null; r = +m[1]; g = +m[2]; b = +m[3]; }
  if (Math.max(r, g, b) - Math.min(r, g, b) > 12 || r < 80 || r > 175) return null;
  var c = typeof planRGB === 'function' ? planRGB('--plan-cement', '#303030') : [48, 48, 48];
  return 'rgb(' + c.join(',') + ')';
}
// skip = { s: { strokeNo: true }, f: { fillNo: true } }: strokes / fills not to draw (dimension lines, see dimStrokes);
// both are counted in drawing order, the same in the recording pass and the real one
function cleanCtx(ctx, skip) {
  if (typeof Proxy !== 'function') return ctx;
  var ns = 0, nf = 0, S = (skip && skip.s) || {}, F = (skip && skip.f) || {};
  return new Proxy(ctx, {
    get: function (t, k) {
      if (k === 'fillText' || k === 'strokeText') return function () {};
      if (k === 'stroke') return function () { if (!S[ns++]) return t.stroke.apply(t, arguments); };
      if (k === 'fill') return function () { if (!F[nf++]) return t.fill.apply(t, arguments); };
      var v = t[k]; return typeof v === 'function' ? v.bind(t) : v;
    },
    set: function (t, k, v) {
      if ((k === 'fillStyle' || k === 'strokeStyle') && isInk(v)) v = 'rgba(0,0,0,0)';
      else if (k === 'fillStyle' && cementFill(v)) v = cementFill(v);
      t[k] = v; return true;
    }
  });
}
// a recording pass: every stroke's and fill's straight pieces in canvas pixels, in drawing order
// strokes: { s: [[x0, y0, x1, y1], …], c: has curves }   fills: { s, c, b: [x0, y0, x1, y1] box of all its points }
function recCtx(ctx, strokes, fills) {
  var segs = [], curve = false, cur = null, start = null, box = null;
  function pt(t, x, y) { var m = t.getTransform(), q = [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f]; grow(q); return q; }
  function grow(q) { if (!box) box = [q[0], q[1], q[0], q[1]]; else { box[0] = Math.min(box[0], q[0]); box[1] = Math.min(box[1], q[1]); box[2] = Math.max(box[2], q[0]); box[3] = Math.max(box[3], q[1]); } }
  function curvePts(t, xs) { for (var i = 0; i + 1 < xs.length; i += 2) pt(t, xs[i], xs[i + 1]); }
  return new Proxy(ctx, {
    get: function (t, k) {
      if (k === 'fillText' || k === 'strokeText') return function () {};
      if (k === 'beginPath') return function () { segs = []; curve = false; cur = start = box = null; t.beginPath(); };
      if (k === 'moveTo') return function (x, y) { cur = start = pt(t, x, y); t.moveTo(x, y); };
      if (k === 'lineTo') return function (x, y) { var q = pt(t, x, y); if (cur) segs.push([cur[0], cur[1], q[0], q[1]]); cur = q; t.lineTo(x, y); };
      if (k === 'closePath') return function () { if (cur && start && (cur[0] !== start[0] || cur[1] !== start[1])) segs.push([cur[0], cur[1], start[0], start[1]]); cur = start; t.closePath(); };
      if (k === 'bezierCurveTo' || k === 'quadraticCurveTo') return function () { curve = true; var a = [].slice.call(arguments); curvePts(t, a); cur = pt(t, a[a.length - 2], a[a.length - 1]); return t[k].apply(t, arguments); };
      if (k === 'rect') return function (x, y, w, h) { curve = true; pt(t, x, y); pt(t, x + w, y + h); return t.rect(x, y, w, h); };
      if (k === 'arc' || k === 'arcTo' || k === 'ellipse') return function () { curve = true; return t[k].apply(t, arguments); };
      if (k === 'stroke') return function () { var m = t.getTransform(); strokes.push({ s: segs.slice(), c: curve, w: t.lineWidth * Math.sqrt(Math.abs(m.a * m.d - m.b * m.c)) }); };
      if (k === 'fill') return function () { fills.push({ s: segs.slice(), c: curve, b: box ? box.slice() : null }); };
      var v = t[k]; return typeof v === 'function' ? v.bind(t) : v;
    },
    set: function (t, k, v) { t[k] = v; return true; }
  });
}
// Dimension lines are never part of the plan picture (the user 10 Dec 2026: "erased all the time"), whatever their
// colour. A dimension = a straight line (any angle, 3 pt or more) with a dimension mark on BOTH ends:
//   tick   a short slash (1.5-9 pt in all) at 30-60° to the line that crosses the end: one stroke with the end near
//          its middle, or two strokes of the same slant going out from the end to opposite sides (500TLV L19)
//   arrow  two short strokes (1.5-9 pt) from the end at 8-35° to the line, one on each side, pointing back along it
// or a mark on one end and the measure (a number) beside its middle. Also left out: the marks and the short cross
// stubs (up to 4 pt) at a marked end. Drawings made of many short pieces (circles, chairs) never pass: a mark must
// cross the end or come in a mirrored pair. k = canvas pixels per PDF point; nums = numbers [{ x, y }] (canvas pixels).
// Returns { s: { strokeNo: true }, f: {} }.
function dimStrokes(strokes, k, fills, nums) {
  nums = nums || [];
  var tol = 0.6 * k, cell = 5 * k, grid = {};
  function add(x, y, v) { var kk = Math.floor(x / cell) + ',' + Math.floor(y / cell); (grid[kk] = grid[kk] || []).push(v); }
  function near(x, y) { var o = [], cx = Math.floor(x / cell), cy = Math.floor(y / cell); for (var a = -1; a <= 1; a++) for (var b = -1; b <= 1; b++) { var g = grid[(cx + a) + ',' + (cy + b)]; if (g) o = o.concat(g); } return o; }
  var one = strokes.map(function (o, i) {
    if (o.c || o.s.length !== 1) return null;
    var g = o.s[0], dx = g[2] - g[0], dy = g[3] - g[1], L = Math.hypot(dx, dy); if (L < 0.3 * k) return null;
    return { i: i, g: g, L: L, a: Math.atan2(dy, dx) };
  });
  one.forEach(function (o) { if (o && o.L <= 9 * k) { add(o.g[0], o.g[1], o); add(o.g[2], o.g[3], o); add((o.g[0] + o.g[2]) / 2, (o.g[1] + o.g[3]) / 2, o); } });
  function rel(a, b) { var d = Math.abs(a - b) % Math.PI; return Math.min(d, Math.PI - d) * 180 / Math.PI; }
  // q's direction going out from the point (x, y) (its far end), or null when q does not start there
  function outDir(q, x, y) {
    if (Math.hypot(q.g[0] - x, q.g[1] - y) < tol) return [q.g[2] - q.g[0], q.g[3] - q.g[1]];
    if (Math.hypot(q.g[2] - x, q.g[3] - y) < tol) return [q.g[0] - q.g[2], q.g[1] - q.g[3]];
    return null;
  }
  function crossesMid(q, x, y) {
    var dx = q.g[2] - q.g[0], dy = q.g[3] - q.g[1], t = ((x - q.g[0]) * dx + (y - q.g[1]) * dy) / (q.L * q.L);
    return t > 0.25 && t < 0.75 && Math.abs((x - q.g[0]) * dy - (y - q.g[1]) * dx) / q.L < tol;
  }
  function mark(o, e, inward) {   // the stroke numbers of a dimension mark at end e, or null
    var ux = inward[0] / o.L, uy = inward[1] / o.L, out = [], slashes = [], arrows = [];
    near(e[0], e[1]).forEach(function (q) {
      if (q === o || out.indexOf(q.i) >= 0) return;
      var r = rel(q.a, o.a);
      if (r >= 30 && r <= 60 && q.L >= 1.5 * k && crossesMid(q, e[0], e[1])) { slashes.push([q]); return; }
      var d = outDir(q, e[0], e[1]); if (!d) return;
      var side = ux * d[1] - uy * d[0], along = (ux * d[0] + uy * d[1]) / q.L;
      if (r >= 30 && r <= 60 && q.L <= 6 * k) arrows.push({ q: q, half: true, side: side, d: d });
      else if (r >= 8 && r <= 35 && q.L >= 1.5 * k && along > 0) arrows.push({ q: q, side: side });
      else if (r >= 80 && q.L <= 4 * k) out.push(q.i);
    });
    if (slashes.length) return out.concat(slashes[0][0].i);
    for (var i = 0; i < arrows.length; i++) for (var j = i + 1; j < arrows.length; j++) {
      var A = arrows[i], B = arrows[j];
      if (!!A.half !== !!B.half || A.side * B.side >= 0) continue;
      if (A.half ? (rel(A.q.a, B.q.a) < 12 && A.d[0] * B.d[0] + A.d[1] * B.d[1] < 0) : Math.abs(rel(A.q.a, o.a) - rel(B.q.a, o.a)) < 6)
        return out.concat(A.q.i, B.q.i);
    }
    return null;
  }
  var res = { s: {}, f: {} };
  one.forEach(function (o) {
    if (!o || o.L < 3 * k) return;
    var d = [o.g[2] - o.g[0], o.g[3] - o.g[1]];
    var m0 = mark(o, [o.g[0], o.g[1]], d), m1 = mark(o, [o.g[2], o.g[3]], [-d[0], -d[1]]);
    var ok = m0 && m1;
    if (!ok && (m0 || m1)) {
      var mx = (o.g[0] + o.g[2]) / 2, my = (o.g[1] + o.g[3]) / 2;
      ok = nums.some(function (p) { var t = ((p.x - o.g[0]) * d[0] + (p.y - o.g[1]) * d[1]) / (o.L * o.L); return t > 0.2 && t < 0.8 && Math.abs((p.x - o.g[0]) * d[1] - (p.y - o.g[1]) * d[0]) / o.L < 8 * k && Math.hypot(p.x - mx, p.y - my) < Math.max(12 * k, o.L * 0.35); });
    }
    if (ok) { res.s[o.i] = true; (m0 || []).concat(m1 || []).forEach(function (i) { res.s[i] = true; }); }
  });
  return res;
}
// The dimension lines of a page in page points (the same space as the raw reading), found as for the picture
// (dimStrokes): [[x0, y0, x1, y1], …]. The raw reading leaves them out, so the brain never reads a dimension or its
// extension lines as a wall, a counter or a desk (the user 10 Dec 2026: "clean dimension lines first thing").
function pageDims(page) {
  if (page.__dims) return page.__dims;
  var U = window.pdfjsLib && window.pdfjsLib.Util, vp = page.getViewport({ scale: 1 }), list = [], fl = [], nums = [];
  var c0 = document.createElement('canvas'); c0.width = Math.ceil(vp.width); c0.height = Math.ceil(vp.height);
  return page.__dims = page.getTextContent().then(function (tc) { nums = textNums(tc, vp, U); }, function () {})
    .then(function () { return page.render({ canvasContext: recCtx(c0.getContext('2d'), list, fl), viewport: vp }).promise; })
    .then(function () {
      c0.width = c0.height = 1;
      var r = dimStrokes(list, 1, fl, nums), out = [];
      Object.keys(r.s).forEach(function (i) { (list[i].s || []).forEach(function (g) { out.push(g); }); });
      return out;
    }, function () { return []; });
}
// the numbers of a page (text that is only a number), their middles in viewport space: [{ x, y }]
function textNums(tc, vp, U) {
  var nums = [];
  if (!U) return nums;
  tc.items.forEach(function (it) {
    if (!/^\s*\d+([.,]\d+)?\s*$/.test(it.str || '')) return;
    var m = U.transform(vp.transform, it.transform), w = (it.width || 0) * vp.scale, h = (it.height || 0) * vp.scale;
    var ux = m[0], uy = m[1], n = Math.hypot(ux, uy) || 1, h2 = Math.hypot(m[2], m[3]) || 1;   // the text's own direction (rotated text too)
    nums.push({ x: m[4] + ux / n * w / 2 + m[2] / h2 * h / 2, y: m[5] + uy / n * w / 2 + m[3] / h2 * h / 2 });   // the text's middle
  });
  return nums;
}
// a test for "this segment is one of these" (either direction, within 0.2 pt)
function segSet(list) {
  var G = {}, cell = 2;
  function key(x, y) { return Math.floor(x / cell) + ',' + Math.floor(y / cell); }
  list.forEach(function (g) { var kk = key((g[0] + g[2]) / 2, (g[1] + g[3]) / 2); (G[kk] = G[kk] || []).push(g); });
  return function (ax, ay, bx, by) {
    var mx = (ax + bx) / 2, my = (ay + by) / 2, cx = Math.floor(mx / cell), cy = Math.floor(my / cell);
    for (var a = -1; a <= 1; a++) for (var b = -1; b <= 1; b++) {
      var L = G[(cx + a) + ',' + (cy + b)]; if (!L) continue;
      for (var i = 0; i < L.length; i++) {
        var g = L[i];
        if ((Math.abs(g[0] - ax) < 0.2 && Math.abs(g[1] - ay) < 0.2 && Math.abs(g[2] - bx) < 0.2 && Math.abs(g[3] - by) < 0.2) ||
            (Math.abs(g[0] - bx) < 0.2 && Math.abs(g[1] - by) < 0.2 && Math.abs(g[2] - ax) < 0.2 && Math.abs(g[3] - ay) < 0.2)) return true;
      }
    }
    return false;
  };
}
// the raw reading without the dimension lines: ink.segs and el.paths lose every piece that is one
function dropDims(out, dims) {
  if (!dims || !dims.length) return out;
  var has = segSet(dims);
  // A (the desk reading) is left as it is: on 500TLV L19 a dimension line taken out let door-swing lines close a false desk
  if (out.ink && out.ink.segs) out.ink.segs = out.ink.segs.filter(function (g) { return g[4] || !has(g[0], g[1], g[2], g[3]); });
  if (out.el && out.el.paths) out.el.paths = out.el.paths.filter(function (P) {
    var keep = [];
    P.lines.forEach(function (l) {
      var cur = [l[0], l[1]];
      for (var q = 2; q + 1 < l.length; q += 2) {
        if (has(l[q - 2], l[q - 1], l[q], l[q + 1])) { if (cur.length >= 4) keep.push(cur); cur = [l[q], l[q + 1]]; }
        else cur.push(l[q], l[q + 1]);
      }
      if (cur.length >= 4) keep.push(cur);
    });
    P.lines = keep;
    return keep.length || (P.arcs && P.arcs.length);
  });
  return out;
}
function planPicture(page, E, pf, asIs, clean) {
  var W = E[2] - E[0], H = E[3] - E[1], S = Math.min(1.5, Math.sqrt(14e6 / (W * H)));
  var vp = page.getViewport({ scale: S * (pf || 1), offsetX: -E[0] * S, offsetY: -E[1] * S });
  var c = document.createElement('canvas'); c.width = Math.round(W * S); c.height = Math.round(H * S);
  var ctx = c.getContext('2d'); ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, c.width, c.height);
  // clean: a first pass records the strokes, so dimension lines can be left out of the real drawing
  var first = !clean ? Promise.resolve(null) : (function () {
    var list = [], fl = [], nums = [], c0 = document.createElement('canvas'); c0.width = c.width; c0.height = c.height;
    var U = window.pdfjsLib && window.pdfjsLib.Util;
    return page.getTextContent().then(function (tc) { nums = textNums(tc, vp, U); 
    }, function () {}).then(function () { return page.render({ canvasContext: recCtx(c0.getContext('2d'), list, fl), viewport: vp }).promise; })
      .then(function () { c0.width = c0.height = 1; return dimStrokes(list, vp.scale, fl, nums); }, function () { return null; });
  })();
  return first.then(function (skip) { return page.render({ canvasContext: clean ? cleanCtx(ctx, skip) : ctx, viewport: vp }).promise; }).then(function () {
    if (asIs) return new Promise(function (ok, bad) { c.toBlob(function (b) { if (b) ok(b); else bad({ code: 'png' }); }, 'image/png'); });
    var im = ctx.getImageData(0, 0, c.width, c.height), d = im.data;
    for (var i = 0; i < d.length; i += 4) { var v = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; v = v > 235 ? 255 : Math.round(v / 51) * 51; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; }
    ctx.putImageData(im, 0, 0);
    return new Promise(function (ok, bad) { c.toBlob(function (b) { if (b) ok(b); else bad({ code: 'png' }); }, 'image/png'); });
  });
}
// The raw reading of a page, as the brain wants it. want = { A, texts, ink, el } (truthy = include):
//   A     straight segments 5-400 pt [ax, ay, bx, by]      texts  the page's text strings that hold digits
//   ink   { segs, w, h } (pdfInk)                           el     { paths, text, rot, w, h } (elRead)
function pageRaw(lib, page, want) {
  var vp = page.getViewport({ scale: 1 }), out = {}, jobs = [];
  if (want.A) jobs.push(pdfSegments(lib, page, vp, 5, 400).then(function (r) { out.A = r.A; }));
  if (want.texts) jobs.push(page.getTextContent().then(function (tc) { out.texts = tc.items.map(function (it) { return it.str || ''; }).filter(function (t) { return /\d/.test(t); }); }, function () { out.texts = []; }));
  if (want.ink) jobs.push(pdfInk(lib, page).then(function (r) { out.ink = r; }));
  if (want.el) jobs.push(elRead(lib, page).then(function (r) { out.el = r; }, function () {}));
  jobs.push(pageDims(page).then(function (d) { out.__d = d; }, function () {}));
  return Promise.all(jobs).then(function () { var d = out.__d; delete out.__d; return dropDims(out, d); });
}
// Ask the brain: op = 'layout' | 'desks' | 'osh' | 'elements' | …; raw = a raw reading (its numbers are sent rounded
// to 0.01 pt), more = small exact values (desks, scale, names). Resolves with the answer; rejects with { code: 'nobrain' }
// where there is no server (the preview artifact) or { code: 'brain', status } when the server fails.
function brain(op, raw, more) {
  if (!window.__edenBrain) return Promise.reject({ code: 'nobrain' });
  var body = '{"raw":' + JSON.stringify(raw || {}, function (k, v) { return typeof v === 'number' ? Math.round(v * 100) / 100 : v; }) + ',"more":' + JSON.stringify(more || {}) + '}';
  return busyWhile(busyLabel(op), window.__edenBrain(op, body));
}
// a new layout from a raw reading: one trip, or three smaller ones when the drawing is too heavy for one
function readLayout(raw, name) {
  return brain('layout', raw, { name: name }).catch(function (e) {
    if (!e || e.code !== 'brain' || (e.status && e.status < 500)) throw e;   // 0 = no answer at all (the server gave up)
    var L;
    return brain('desks', { A: raw.A, texts: raw.texts, ink: raw.ink, el: raw.el ? { text: raw.el.text } : undefined }, { name: name }).then(function (r) {
      if (r.error) return r;
      L = r.L;
      return brain('osh', { ink: raw.ink }, { f: L.pscale, desks: L.desks, ang: L.ang, chairs: L.chairs }).then(function (o) { L.osh = o.osh; L.oshv = o.oshv; L.ask = o.ask; }, function () { L.osh = []; })
        .then(function () { return brain('elements', { el: raw.el, ink: raw.ink }, { L: { desks: L.desks, ang: L.ang, chairs: L.chairs, osh: L.osh }, f: L.pscale }).then(function (E) { L.elements = E; L.elv = EL_V; }, function () {}); })
        .then(function () { return { L: L }; });
    });
  });
}
