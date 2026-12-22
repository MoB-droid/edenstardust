var EMBED = {"v": 1794390941597, "extent": [0, 0, 2400, 1700], "margin": 250, "heading": "Layout · New floor", "desc": "No floor plan yet", "lskey": "edits:Seat Plan", "img": null, "desks": [], "sides": {}};
// ---- Layout data. The plan is drawn from EMBED (built by Claude) or, when newer, from the automatic
// analysis of an uploaded PDF saved in the database (doc plan/current). Upload layout runs that analysis here.
var LAYOUT = null, ANALYZING = false;
// the furniture moves of the plan shown (item 10): a private copy of LAYOUT.fmove. A plan read from the database can come
// back read-only, so changes are made here and saved from here (the user 10 Dec 2026: Undo went back to the start)
var FMOVE = {};
// Team colours: the Stardust family (sand, cream, peach, stone…), spread wider in lightness and warmth so teams are
// easy to tell apart (the user 29 Nov 2026: "keep the old palette, just expand it"): from cream #F3EBDD to dark stone
// #A99F8E, light and dark alternating; black text on all (contrast 8:1 or more).
// 6 Dec 2026 (the user: "more contrast between them, same ball park"): wider hues (sage, olive, dusty rose, grey-blue
// joined the sands and creams) and a wider light-dark range; black text 7:1 or more on every colour.
var TEAM_COLORS = ['#E6B070', '#F4ECDD', '#C28F62', '#D2D9C4', '#A6927A', '#F2CDA8', '#9DA48A', '#ECD994', '#CBA196', '#BCC2BE', '#EFBB84', '#B2A596', '#DEBE8E', '#E6DAD6', '#A79A6E', '#D9AE9E'];
var TEAM_INK = TEAM_COLORS.map(function () { return '#000000'; });
function teamColor(no) { var i = (no - 1) % TEAM_COLORS.length; return { c: TEAM_COLORS[i], ink: TEAM_INK[i] }; }
function paintColor(el, col) { if (!el) return; if (col) { el.style.setProperty('--tc', col.c); el.style.setProperty('--tci', col.ink); } else { el.style.removeProperty('--tc'); el.style.removeProperty('--tci'); } }
// Team markers: the pill (T1, T2…) is drawn 3.2× around its own center, big enough to grab and drag;
// the team name and "seats short" under it are drawn 1.6×.
var MK_SCALE = 3.2, LB_SCALE = 1.6;
function scaleMarkers() {
  document.querySelectorAll('#teams .team').forEach(function (g) {
    if (g.querySelector(':scope > g.mkr')) return;
    var r = g.querySelector('rect'); if (!r) return;
    var cx = +r.getAttribute('x') + +r.getAttribute('width') / 2, cy = +r.getAttribute('y') + +r.getAttribute('height') / 2;
    function grp(cls, k) {
      var w = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      w.setAttribute('class', cls);
      w.setAttribute('transform', 'translate(' + cx + ' ' + cy + ') scale(' + k + ') translate(' + (-cx) + ' ' + (-cy) + ')');
      return w;
    }
    var w = grp('mkr', MK_SCALE), lb = grp('mkl', LB_SCALE);
    Array.prototype.slice.call(g.childNodes).forEach(function (n) {
      (n.classList && (n.classList.contains('tname') || n.classList.contains('short')) ? lb : w).appendChild(n);
    });
    g.appendChild(w); g.appendChild(lb);
  });
}
window.__scaleMarkers = scaleMarkers;
function lnote(t, ok) { var m = document.getElementById('laymsg'); if (!m) return; m.textContent = t || ''; m.hidden = !t; m.classList.toggle('ok', !!ok); }
function xesc(v) { return String(v).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
function f1(v) { return (Math.round(v * 10) / 10).toFixed(1); }
function sideOf(E, b, outside) {
  var cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2;
  var dN = cy - E[1], dS = E[3] - cy, dW = cx - E[0], dE = E[2] - cx, m = Math.min(dN, dS, dW, dE);
  return m > 400 && !outside ? 'I' : m === dN ? 'N' : m === dS ? 'S' : m === dW ? 'W' : 'E';
}
// Chairs (set by the user 23 Nov 2026): one per desk, at the middle of a long edge, 22 units out. A desk touching
// another back to back (long side, gap under 6 units: benches are often drawn with a panel between the rows) has its
// chair on the other long side; touching on both long sides = no chair; a desk of a two-row bench with no desk right
// behind it sits away from the other row; otherwise the long side with more free room (no desk within 140 units counts
// as free), ties below / right. ang (optional, L.ang) = each desk's angle in degrees: desks are read in their own frame.
function chairsFor(desks, ang) {
  ang = ang || [];
  // every desk in the frame of its own angle (desks at the same angle share a frame)
  function fr(d, t) { var co = Math.cos(t), sn = Math.sin(t), cx = (d[0] + d[2]) / 2, cy = (d[1] + d[3]) / 2, x = co * cx + sn * cy, y = -sn * cx + co * cy, w = (d[2] - d[0]) / 2, h = (d[3] - d[1]) / 2; return [x - w, y - h, x + w, y + h]; }
  return desks.map(function (a0, i) {
    var t = (ang[i] || 0) * Math.PI / 180, co = Math.cos(t), sn = Math.sin(t), a = fr(a0, t);
    var hz = a[2] - a[0] >= a[3] - a[1], u0 = hz ? a[0] : a[1], u1 = hz ? a[2] : a[3], e0 = hz ? a[1] : a[0], e1 = hz ? a[3] : a[2];
    var L = u1 - u0, lo = 140, hi = 140, tlo = false, thi = false, F = [];
    desks.forEach(function (b0, j) { if (Math.abs((ang[j] || 0) - (ang[i] || 0)) <= 1) F.push([j, fr(b0, t)]); });
    F.forEach(function (q) {
      var j = q[0], b = q[1]; if (i === j) return;
      var ov = Math.min(u1, hz ? b[2] : b[3]) - Math.max(u0, hz ? b[0] : b[1]); if (ov <= 2) return;
      var dLo = e0 - (hz ? b[3] : b[2]), dHi = (hz ? b[1] : b[0]) - e1;
      if (dLo > -3) { lo = Math.min(lo, Math.max(0, dLo)); if (dLo < 6 && ov > 0.5 * L) tlo = true; }
      if (dHi > -3) { hi = Math.min(hi, Math.max(0, dHi)); if (dHi < 6 && ov > 0.5 * L) thi = true; }
    });
    if (tlo && thi) return null;
    var dir = tlo ? 1 : thi ? -1 : 0;
    if (!dir) {
      // no desk back to back: a desk of a bench with two rows sits away from the other row
      var par = {}, seen = [i], k = 0;
      par[i] = 1;
      while (k < seen.length) {
        var c = F.filter(function (q) { return q[0] === seen[k]; })[0][1]; k++;
        F.forEach(function (q) {
          if (par[q[0]]) return; var b = q[1];
          if (b[0] < c[2] + 6 && c[0] < b[2] + 6 && b[1] < c[3] + 6 && c[1] < b[3] + 6) { par[q[0]] = 1; seen.push(q[0]); }
        });
      }
      var up = 0, dn = 0, m0 = (e0 + e1) / 2;
      F.forEach(function (q) { if (!par[q[0]] || q[0] === i) return; var b = q[1], m = hz ? (b[1] + b[3]) / 2 : (b[0] + b[2]) / 2; if (m < m0 - (e1 - e0) / 2) up++; else if (m > m0 + (e1 - e0) / 2) dn++; });
      dir = up && !dn ? 1 : dn && !up ? -1 : lo > hi ? -1 : 1;
    }
    var m = (u0 + u1) / 2, v = dir > 0 ? e1 + 22 : e0 - 22;
    var px = hz ? m : v, py = hz ? v : m;
    return [co * px - sn * py, sn * px + co * py];
  });
}
// The floor plate's outer line (ANALYSIS row "Facade / shell", its contour in plan units), or null
function shellPoly(L) {
  var R = L && L.elements && Array.isArray(L.elements.rows) ? L.elements.rows : [];
  for (var i = 0; i < R.length; i++) { var P = R[i].poly; if (/^facade/i.test(R[i].name || '') && Array.isArray(P) && P.length >= 8 && P.every(isFinite)) return P; }
  return null;
}
// Only the floor plate is shown (the user 8 Dec 2026): a sheet kept as uploaded is cut to the outer line of the floor
// plate; the title block, logos, legend, notes, detail drawings and frame outside it are hidden. The picture keeps its
// own box (imgBox) and the plan's area (extent) becomes the floor plate's box.
function cropToShell(L) {
  var P = L.asIs ? shellPoly(L) : null; if (!P || !Array.isArray(L.extent)) return;
  var E = L.extent, b = [Infinity, Infinity, -Infinity, -Infinity];
  for (var i = 0; i < P.length; i += 2) { b[0] = Math.min(b[0], P[i]); b[2] = Math.max(b[2], P[i]); b[1] = Math.min(b[1], P[i + 1]); b[3] = Math.max(b[3], P[i + 1]); }
  var pad = Math.max(b[2] - b[0], b[3] - b[1]) * 0.01;
  L.clipPad = pad;
  if (L.cropped) return;
  var C = [Math.max(E[0], b[0] - pad), Math.max(E[1], b[1] - pad), Math.min(E[2], b[2] + pad), Math.min(E[3], b[3] + pad)];
  if (!(C[2] - C[0] > 0 && C[3] - C[1] > 0)) return;
  L.imgBox = L.imgBox || E.slice(); L.extent = C; L.cropped = 1;
}
// ---- Room numbers (the user 8 Dec 2026): every room read from the layout gets R1, R2, … numbered clockwise from
// the north round the floor plate, in a circle outside the room: a room against the facade has its number just outside
// the floor plate's outer line, a room against the core just inside the core's contour, any other room at the nearer
// of the two. Room outlines come from the ANALYSIS rows (polys, plan units).
var ROOM_ROWS = ['3d', '3e', '3f', '3g', '3h', '3j', '5a', '5b', '5c', '5d'], ROOMS = [];
// the white core area (update 17): the core contour, but never past the core's own cement walls (the user 10 Dec 2026,
// 500TLV L19: the contour ran on down a corridor and left a white strip in the floor). Clipped to the box round the core's
// wall pieces (plus 20 cm); without wall pieces, the contour as it is.
function coreWhite(L) {
  var CP = corePoly(L); if (!CP) return null;
  var W = cementBoxes(L, /^cement core/i); if (!W.length) return CP;
  var pad = 0.2 * (+L.scale > 0 ? +L.scale : 50), B = [Infinity, Infinity, -Infinity, -Infinity];
  W.forEach(function (b) { B[0] = Math.min(B[0], b[0]); B[1] = Math.min(B[1], b[1]); B[2] = Math.max(B[2], b[2]); B[3] = Math.max(B[3], b[3]); });
  B = [B[0] - pad, B[1] - pad, B[2] + pad, B[3] + pad];
  var P = []; for (var i = 0; i < CP.length; i += 2) P.push([CP[i], CP[i + 1]]);
  // Sutherland-Hodgman: clip by each side of the box
  [[0, 1, B[0]], [0, -1, B[2]], [1, 1, B[1]], [1, -1, B[3]]].forEach(function (e) {
    var ax = e[0], sg = e[1], v = e[2], out = [];
    function ins(p) { return sg > 0 ? p[ax] >= v : p[ax] <= v; }
    for (var j = 0; j < P.length; j++) {
      var cu = P[j], pr = P[(j + P.length - 1) % P.length];
      if (ins(cu)) { if (!ins(pr)) out.push(cut(pr, cu)); out.push(cu); } else if (ins(pr)) out.push(cut(pr, cu));
    }
    function cut(p, q) { var t = (v - p[ax]) / (q[ax] - p[ax]); return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; }
    P = out;
  });
  if (P.length < 3) return null;
  var R = []; P.forEach(function (p) { R.push(p[0], p[1]); }); return R;
}
// a plan colour from the PLAN LOOK block in style.css (the one source); [r, g, b] 0-255
function planRGB(name, dflt) {
  var v = ''; try { v = getComputedStyle(document.documentElement).getPropertyValue(name).trim(); } catch (e) {}
  var m = /^#([0-9a-f]{6})$/i.exec(v || dflt) || /^#([0-9a-f]{6})$/i.exec(dflt), n = parseInt(m[1], 16);
  return [n >> 16 & 255, n >> 8 & 255, n & 255];
}
// the cement wall pieces of a layout (brain rows "Cement core" and "Columns"): [[x0, y0, x1, y1], …] plan units
function cementBoxes(L, re) {
  var R = L && L.elements && Array.isArray(L.elements.rows) ? L.elements.rows : [], out = [];
  R.forEach(function (r) { if ((re || /^(cement core|columns)/i).test(r.name || '') && Array.isArray(r.boxes)) r.boxes.forEach(function (b) { if (Array.isArray(b) && b.length === 4 && b.every(isFinite)) out.push(b); }); });
  return out;
}
function polyOf(L, re) {
  var R = L && L.elements && Array.isArray(L.elements.rows) ? L.elements.rows : [];
  for (var i = 0; i < R.length; i++) { var P = R[i].poly; if (re.test(R[i].name || '') && Array.isArray(P) && P.length >= 6 && P.every(isFinite)) return P; }
  return null;
}
// the core line: the one adjusted to the core doors (brain step 3, row "Core line adjusted to the doors"), else the plain
// contour (the user 14 Dec 2026, update 50: the plan follows the adjusted line)
function corePoly(L) { return polyOf(L, /^core line adjusted/i) || polyOf(L, /^cement core/i) || polyOf(L, /core/i); }
function polyCtr(P) { var x = 0, y = 0, n = P.length / 2; for (var i = 0; i < P.length; i += 2) { x += P[i]; y += P[i + 1]; } return [x / n, y / n]; }
function inPolyXY(x, y, P) { var ins = false; for (var i = 0, j = P.length - 2; i < P.length; j = i, i += 2) { if ((P[i + 1] > y) !== (P[j + 1] > y) && x < (P[j] - P[i]) * (y - P[i + 1]) / (P[j + 1] - P[i + 1]) + P[i]) ins = !ins; } return ins; }
// nearest point on a closed line to (x, y): [qx, qy, distance]
function nearOn(P, x, y) {
  var best = [P[0], P[1], Infinity];
  for (var i = 0, j = P.length - 2; i < P.length; j = i, i += 2) {
    var ax = P[j], ay = P[j + 1], dx = P[i] - ax, dy = P[i + 1] - ay, L2 = dx * dx + dy * dy;
    var t = L2 ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L2)) : 0, qx = ax + t * dx, qy = ay + t * dy, d = Math.hypot(x - qx, y - qy);
    if (d < best[2]) best = [qx, qy, d];
  }
  return best;
}
function polyGap(A, B) { var g = Infinity; for (var i = 0; i < A.length; i += 2) g = Math.min(g, nearOn(B, A[i], A[i + 1])[2]); return g; }
function roomNumbers(L) {
  var R = L && L.elements && Array.isArray(L.elements.rows) ? L.elements.rows : [], list = [];
  var m = +L.scale > 0 ? +L.scale : 50, rad = 0.9 * m, gap = 0.3 * m;   // room numbers 1.5× bigger (the user 10 Dec 2026; was 0.6)
  R.forEach(function (r) {
    if (ROOM_ROWS.indexOf(r.id) < 0 || !Array.isArray(r.polys)) return;
    r.polys.forEach(function (P) {
      if (!Array.isArray(P) || P.length < 6 || !P.every(isFinite)) return;
      var c = polyCtr(P);
      if (list.some(function (o) { return Math.hypot(o.c[0] - c[0], o.c[1] - c[1]) < 0.5 * m; })) return;   // the same room in two rows
      list.push({ id: r.id, type: r.name, poly: P, c: c });
    });
  });
  if (!list.length) return [];
  var SH = shellPoly(L), CO = corePoly(L), E = L.extent;
  var mid = SH ? polyCtr(SH) : CO ? polyCtr(CO) : [(E[0] + E[2]) / 2, (E[1] + E[3]) / 2];
  // clockwise from the north (the page's y runs down)
  list.forEach(function (o) { var a = Math.atan2(o.c[0] - mid[0], -(o.c[1] - mid[1])); o.a = a < 0 ? a + 2 * Math.PI : a; });
  list.sort(function (a, b) { return a.a - b.a; });
  list.forEach(function (o, i) {
    o.n = 'R' + (i + 1);
    var dS = SH ? polyGap(o.poly, SH) : Infinity, dC = CO ? polyGap(o.poly, CO) : Infinity, q, dir, k;
    if (dS <= dC && SH) {   // outside the floor plate's outer line
      q = nearOn(SH, o.c[0], o.c[1]); dir = [q[0] - o.c[0], q[1] - o.c[1]]; k = Math.hypot(dir[0], dir[1]) || 1;
      o.x = q[0] + dir[0] / k * (rad + gap); o.y = q[1] + dir[1] / k * (rad + gap); o.at = 'shell';
    } else if (CO) {        // inside the core's contour
      q = nearOn(CO, o.c[0], o.c[1]); dir = [q[0] - o.c[0], q[1] - o.c[1]]; k = Math.hypot(dir[0], dir[1]) || 1;
      o.x = q[0] + dir[0] / k * (rad + gap); o.y = q[1] + dir[1] / k * (rad + gap); o.at = 'core';
      if (!inPolyXY(o.x, o.y, CO)) { var cc = polyCtr(CO), t = (rad + gap) / (Math.hypot(cc[0] - q[0], cc[1] - q[1]) || 1); o.x = q[0] + (cc[0] - q[0]) * t; o.y = q[1] + (cc[1] - q[1]) * t; }
    } else { o.x = o.c[0]; o.y = o.c[1]; o.at = 'room'; }
  });
  // numbers never overlap: push apart pairs that are too close
  for (var it = 0; it < 40; it++) {
    var moved = false;
    for (var a = 0; a < list.length; a++) for (var b = a + 1; b < list.length; b++) {
      var A = list[a], B = list[b], dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy), need = 2 * rad + 0.15 * m;
      if (d >= need) continue;
      if (d < 1e-6) { dx = 1; dy = 0; d = 1; }
      var push = (need - d) / 2; A.x -= dx / d * push; A.y -= dy / d * push; B.x += dx / d * push; B.y += dy / d * push; moved = true;
    }
    if (!moved) break;
  }
  list.forEach(function (o) { o.r = rad; });
  return list;
}
function drawRooms(L) {
  var g = document.getElementById('rooms'); if (!g) return;
  ROOMS = roomNumbers(L);
  g.innerHTML = ROOMS.map(function (o) {
    return '<g class="rnum" data-room="' + o.n + '"><circle cx="' + f1(o.x) + '" cy="' + f1(o.y) + '" r="' + f1(o.r) + '"/><text x="' + f1(o.x) + '" y="' + f1(o.y) + '" style="font-size:' + f1(o.r * (o.n.length > 2 ? 0.8 : 0.95)) + 'px">' + o.n + '</text></g>';
  }).join('');
}
// one room lit (from its number in the Layout box), along its own outline
function roomHi(n) {
  var g = document.getElementById('roomhi'); if (!g) return;
  var o = n ? ROOMS.filter(function (x) { return x.n === n; })[0] : null;
  if (!o) { g.innerHTML = ''; return; }
  var q = []; for (var i = 0; i < o.poly.length; i += 2) q.push(f1(o.poly[i]) + ',' + f1(o.poly[i + 1]));
  g.innerHTML = '<polygon class="elh" points="' + q.join(' ') + '"/>';
}
// The furniture layer (the user 9 Dec 2026): the pieces the server read (L.elements.furn), drawn under the desks.
// Hard tops white with a black line; a chair is a grey circle; soft seats dark grey round a lighter seat.
function mvTransform(dx, dy, ro, cx, cy) { return 'translate(' + f1(dx) + ' ' + f1(dy) + ')' + (ro ? ' rotate(' + ro + ' ' + f1(cx) + ' ' + f1(cy) + ')' : ''); }
// the data and transform of a movable piece (key = furniture index, or "d" + seat number for a desk); null = deleted
function fmAttrs(FM, key, cx, cy) {
  var mv = FM[key], dx = 0, dy = 0, ro = 0;
  if (Array.isArray(mv) && Math.abs(mv[2] - cx) < 5 && Math.abs(mv[3] - cy) < 5) { if (mv[5]) return null; dx = +mv[0] || 0; dy = +mv[1] || 0; ro = +mv[4] || 0; }   // mv[5] = 1: deleted by the user
  return ' data-fi="' + key + '" data-cx="' + f1(cx) + '" data-cy="' + f1(cy) + '" data-dx="' + f1(dx) + '" data-dy="' + f1(dy) + '" data-ro="' + ro + '" transform="' + mvTransform(dx, dy, ro, cx, cy) + '"';
}
// ---- New desks (update 64, 22 Dec 2026): desks the user added to the scenario shown. Kept beside the furniture moves
// (FMOVE): key "n" + seat number = [cx, cy, w, h, side of its chair (0 up, 1 right, 2 down, 3 left), the layout it was
// added to (LAYOUT.v)]. On the plan it is a desk like any other, so everything that reads the desks works with it.
function newDesk(s) {
  var r = FMOVE['n' + s];
  return Array.isArray(r) && LAYOUT && r[5] === (LAYOUT.v || 0) && r.slice(0, 5).every(isFinite) && r[2] > 0 && r[3] > 0 && +s > (LAYOUT.desks || []).length ? r : null;
}
function newDeskNos() { return Object.keys(FMOVE).filter(function (k) { return k.charAt(0) === 'n' && newDesk(k.slice(1)); }).map(function (k) { return +k.slice(1); }).sort(function (a, b) { return a - b; }); }
// ---- Added furniture (update 66, 22 Dec 2026): pieces from the library, kept the same way: key "a" + number =
// { o: the piece, as the reading writes one (L.elements.furn), v: the layout it was added to }. On the plan its key is
// "e" + number, and its moves are kept under that key like any piece's.
function furnOf(fi) {
  fi = String(fi);
  if (fi.charAt(0) !== 'e') { var F = LAYOUT && LAYOUT.elements && LAYOUT.elements.furn; return (Array.isArray(F) && F[+fi]) || null; }
  var r = FMOVE['a' + fi.slice(1)]; return r && r.o && LAYOUT && r.v === (LAYOUT.v || 0) ? r.o : null;
}
function addedFurn() { return Object.keys(FMOVE).filter(function (k) { return k.charAt(0) === 'a' && furnOf('e' + k.slice(1)); }).map(function (k) { return +k.slice(1); }).sort(function (a, b) { return a - b; }); }
// outside the floor plan: where an added piece waits until it is moved in (an added desk there is no seat yet)
function offPlan(x, y) { var P = shellPoly(LAYOUT), E = LAYOUT && LAYOUT.extent; return P ? !inPolyXY(x, y, P) : !!E && (x < E[0] || x > E[2] || y < E[1] || y > E[3]); }
function chairAt(cx, cy, w, h, side) { var o = 15; return side === 0 ? [cx, cy - h / 2 - o] : side === 1 ? [cx + w / 2 + o, cy] : side === 2 ? [cx, cy + h / 2 + o] : [cx - w / 2 - o, cy]; }
// brings the added desks on the plan in line with FMOVE; true when something changed
function syncNewDesks() {
  var G = document.getElementById('desks'); if (!G || !LAYOUT) return false;
  var want = {}, changed = false;
  newDeskNos().forEach(function (s) { want[s] = JSON.stringify(FMOVE['n' + s]); });
  G.querySelectorAll('.dk.nd').forEach(function (g) { if (want[g.dataset.s] === g.dataset.rec) delete want[g.dataset.s]; else { g.remove(); changed = true; } });
  Object.keys(want).forEach(function (s) {
    var r = newDesk(s), tmp = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    tmp.innerHTML = deskSvg(+s, '0', r[0] - r[2] / 2, r[1] - r[3] / 2, r[0] + r[2] / 2, r[1] + r[3] / 2, chairAt(r[0], r[1], r[2], r[3], r[4]), '', ' nd');
    var g = tmp.firstChild; g.setAttribute('data-rec', want[s]); G.appendChild(g); changed = true;
  });
  return changed;
}
// one desk of the plan: its chair, top, seat number and name
function deskSvg(s, t, x0, y0, x1, y1, chr, rot, cls) {
  var w = x1 - x0, h = y1 - y0, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  var chs = chr && isFinite(chr[0]) && isFinite(chr[1]) ? '<circle class="ch" cx="' + f1(chr[0]) + '" cy="' + f1(chr[1]) + '" r="13"/>' : '';
  // work desks move in Edit furniture too (the user 10 Dec 2026), with their chair and numbers: key "d" + seat number
  var fa = fmAttrs(FMOVE, 'd' + s, cx, cy), gone = fa === null;   // null: deleted in Edit furniture
  if (gone) fa = fmAttrs({}, 'd' + s, cx, cy);
  return '<g class="dk fm desk' + cls + (gone ? ' ddel' : '') + '" data-s="' + s + '" data-t="' + t + '" data-x="' + x0 + '" data-y="' + y0 + '" data-w="' + f1(w) + '" data-h="' + f1(h) + '"' + fa + '>' + chs + '<rect x="' + x0 + '" y="' + y0 + '" width="' + f1(w) + '" height="' + f1(h) + '"' + rot + '/><text class="dn" x="' + f1(cx) + '" y="' + f1(cy) + '">' + s + '</text><text class="pn" x="' + f1(cx) + '" y="' + f1(cy) + '"></text></g>';
}
// Floor patches (item 15, the user 10 Dec 2026): the plan picture still shows a piece's drawing where it stood. Every
// piece (furniture or desk) moved, turned or deleted gets its own outline, a little bigger, painted in the floor colour on
// that first place. The patches lie under the interior and cement walls, which are painted again over them.
function paintPatches() {
  var P = document.getElementById('fpatch'); if (!P || !LAYOUT) return;
  var out = [], exact = [], tmp = null;
  Object.keys(FMOVE).forEach(function (k) {
    var m = FMOVE[k]; if (!Array.isArray(m) || !(+m[0] || +m[1] || +m[4] || m[5])) return;
    var src = null;
    if (k.charAt(0) === 'n' || k.charAt(0) === 'e' || (k.charAt(0) === 'd' && newDesk(k.slice(1)))) return;   // a new desk is not in the plan picture: nothing to cover
    if (k.charAt(0) === 'd') {
      var dg = document.querySelector('#desks .dk[data-fi="' + k + '"]');
      if (dg && Math.abs(+dg.dataset.cx - m[2]) < 5 && Math.abs(+dg.dataset.cy - m[3]) < 5) src = [].slice.call(dg.querySelectorAll(':scope > rect, :scope > circle.ch')).map(function (e) { return e.outerHTML; }).join('');
    } else {
      if (!tmp) { tmp = document.createElementNS('http://www.w3.org/2000/svg', 'g'); tmp.innerHTML = furnSvg(LAYOUT, {}); }
      var fg = tmp.querySelector('.fm[data-fi="' + k + '"]');
      if (fg && Math.abs(+fg.dataset.cx - m[2]) < 5 && Math.abs(+fg.dataset.cy - m[3]) < 5) src = fg.innerHTML;
    }
    if (src) out.push([src, m[2], m[3]]);
  });
  // a piece marked w stands over its own drawing in the plan picture: that drawing is covered also when it has not moved
  (LAYOUT.elements && Array.isArray(LAYOUT.elements.furn) ? LAYOUT.elements.furn : []).forEach(function (o, i) {
    if (!o || !o.w) return;
    if (!tmp) { tmp = document.createElementNS('http://www.w3.org/2000/svg', 'g'); tmp.innerHTML = furnSvg(LAYOUT, {}); }
    var fg = tmp.querySelector('.fm[data-fi="' + i + '"]');
    if (!fg) return;
    var x = +fg.dataset.cx, y = +fg.dataset.cy; out.push([fg.innerHTML, x, y]);
    // the piece's own drawing exactly (p = its outline): covered to the last line, also beside a door or the core
    exact.push([Array.isArray(o.p) && o.p.length >= 6 && o.p.every(isFinite) ? '<polygon points="' + o.p.map(function (v) { return f1(v); }).join(' ') + '"/>' : fg.innerHTML, x, y]);
  });
  // walls stay (the user 10 Dec 2026: a wide patch cut a thin room wall): a piece in a room is patched only inside that
  // room (its box less 4 units); a piece in the open space only outside the rooms (their boxes and 4 units more)
  var R = [];
  (LAYOUT.elements && Array.isArray(LAYOUT.elements.rows) ? LAYOUT.elements.rows : []).forEach(function (r) {
    if (/^[35]/.test(String(r.id || '')) && Array.isArray(r.boxes)) r.boxes.forEach(function (b) { if (Array.isArray(b) && b.length === 4 && b.every(isFinite)) R.push(b); });
  });
  var E = LAYOUT.extent, M = LAYOUT.margin || 250, defs = '', open = [], rooms = {};
  out.forEach(function (o) {
    var ri = -1; R.forEach(function (b, i) { if (ri < 0 && o[1] > b[0] && o[1] < b[2] && o[2] > b[1] && o[2] < b[3]) ri = i; });
    if (ri < 0) open.push(o[0]); else (rooms[ri] = rooms[ri] || []).push(o[0]);
  });
  var html = '', P4 = 4;
  Object.keys(rooms).forEach(function (i) {
    var b = R[i];
    defs += '<clipPath id="fpr' + i + '" clipPathUnits="userSpaceOnUse"><rect x="' + f1(b[0] + P4) + '" y="' + f1(b[1] + P4) + '" width="' + f1(b[2] - b[0] - 2 * P4) + '" height="' + f1(b[3] - b[1] - 2 * P4) + '"/></clipPath>';
    html += '<g clip-path="url(#fpr' + i + ')">' + rooms[i].join('') + '</g>';
  });
  if (open.length) {
    var x0 = E[0] - M, y0 = E[1] - M, w = E[2] - E[0] + 2 * M, h = E[3] - E[1] + 2 * M;
    defs += '<mask id="fpopen" maskUnits="userSpaceOnUse" x="' + x0 + '" y="' + y0 + '" width="' + w + '" height="' + h + '"><rect x="' + x0 + '" y="' + y0 + '" width="' + w + '" height="' + h + '" fill="#fff"/>'
      + R.map(function (b) { return '<rect x="' + f1(b[0] - P4) + '" y="' + f1(b[1] - P4) + '" width="' + f1(b[2] - b[0] + 2 * P4) + '" height="' + f1(b[3] - b[1] + 2 * P4) + '" fill="#000"/>'; }).join('') + '</mask>';
    html += '<g mask="url(#fpopen)">' + open.join('') + '</g>';
  }
  // item 16 (the user 10 Dec 2026): the building layer (core, shell, columns) and the architecture layer (walls, glass
  // walls, doors) are never touched; with them known, the patch is wide and cleans every leftover line round the piece
  // (a plan read before the walls were kept has no wall boxes: it keeps the narrow patch)
  var K = [], walls = 0, shell = '', lines = '';
  (LAYOUT.elements && Array.isArray(LAYOUT.elements.rows) ? LAYOUT.elements.rows : []).forEach(function (r) {
    // the outlines of the core and the shell (their boxes miss parts of the line): kept as a 14-unit band; the patch also
    // stays inside the shell's contour
    // by name, not number (the brain renumbered section 1 on 13 Dec 2026: core contour 1a, facade 1f, columns 1g)
    var nm = String(r.name || ''), isCore = /^cement core/i.test(nm), isShell = /^facade/i.test(nm);
    if (isCore) { var cp0 = corePoly(LAYOUT); if (cp0) r = { name: r.name, id: r.id, boxes: r.boxes, poly: cp0 }; }
    if ((isCore || isShell) && Array.isArray(r.poly) && r.poly.length >= 6 && r.poly.every(isFinite)) {
      var pts = r.poly.map(function (v) { return f1(v); }).join(' ');
      lines += '<polygon points="' + pts + '" fill="none" stroke="#000" stroke-width="14" stroke-linejoin="round"/>';
      if (isShell) shell = '<polygon points="' + pts + '" fill="#fff"/>';
    }
    if ((isCore || isShell || /^columns/i.test(nm) || /^2[abc]$/.test(String(r.id || ''))) && Array.isArray(r.boxes)) r.boxes.forEach(function (b) { if (Array.isArray(b) && b.length === 4 && b.every(isFinite)) { K.push(b); if (/^2[ab]$/.test(r.id)) walls++; } });
  });
  var wide = walls > 0;
  P.setAttribute('class', wide ? 'wide' : '');
  if (wide && html) {
    var x1 = E[0] - M, y1 = E[1] - M, w1 = E[2] - E[0] + 2 * M, h1 = E[3] - E[1] + 2 * M, P2 = 2;
    defs += '<mask id="fpkeep" maskUnits="userSpaceOnUse" x="' + x1 + '" y="' + y1 + '" width="' + w1 + '" height="' + h1 + '"><rect x="' + x1 + '" y="' + y1 + '" width="' + w1 + '" height="' + h1 + '" fill="' + (shell ? '#000' : '#fff') + '"/>' + shell
      + K.map(function (b) { return '<rect x="' + f1(b[0] - P2) + '" y="' + f1(b[1] - P2) + '" width="' + f1(b[2] - b[0] + 2 * P2) + '" height="' + f1(b[3] - b[1] + 2 * P2) + '" fill="#000"/>'; }).join('') + lines + '</mask>';
    html = '<g mask="url(#fpkeep)">' + html + '</g>';
  }
  if (exact.length) html += '<g class="exact">' + exact.map(function (o) {
    var ri = -1; R.forEach(function (b, i) { if (ri < 0 && o[1] > b[0] && o[1] < b[2] && o[2] > b[1] && o[2] < b[3]) ri = i; });
    return ri < 0 ? '' : '<g clip-path="url(#fpr' + ri + ')">' + o[0] + '</g>';
  }).join('') + '</g>';
  P.innerHTML = (defs ? '<defs>' + defs + '</defs>' : '') + html;
}
function furnSvg(L, FMo) {
  var F = L.elements && Array.isArray(L.elements.furn) ? L.elements.furn : [], X = L === LAYOUT ? addedFurn() : [];
  if (!F.length && !X.length) return '';
  // all furniture white with a black outline, like the tables (the user 10 Dec 2026): colours from --furn-* in style.css
  var top = ' class="ft"', lo = [], hi = [];
  function rect(b, extra) { return '<rect x="' + f1(b[0]) + '" y="' + f1(b[1]) + '" width="' + f1(b[2] - b[0]) + '" height="' + f1(b[3] - b[1]) + '"' + extra + '/>'; }
  // sofas the user moved (item 10, the user 10 Dec 2026): L.fmove[i] = [dx, dy, cx, cy] (cx, cy = where it was read, so a
  // new reading of the furniture never moves a different piece)
  var FM = FMo || (L === LAYOUT ? FMOVE : (L.fmove && typeof L.fmove === 'object' ? L.fmove : {}));
  // a piece that can be moved in Edit furniture (sofas, armchairs): wrapped in a group shifted by its stored move
  function movable(kind, fi, cx, cy, inner) {
    // mv[4] = turn in degrees (90° steps, the user 10 Dec 2026), round the piece's own centre
    var a = fmAttrs(FM, fi, cx, cy); if (a === null) return '';
    return '<g class="fm ' + kind + '"' + a + '>' + inner + '</g>';
  }
  F.map(function (o, i) { return [o, i]; }).concat(X.map(function (n) { return [furnOf('e' + n), 'e' + n]; })).forEach(function (q0) {
    var o = q0[0], fi = q0[1]; if (!o) return;
    if (o.k === 'c' && o.c) {
      if (o.d) return;   // a desk's own chair is drawn with the desk
      lo.push(movable('chair', fi, o.c[0], o.c[1], '<circle cx="' + f1(o.c[0]) + '" cy="' + f1(o.c[1]) + '" r="13" ' + top + '/>'));
    }
    // fixed furniture (k 'x': reception counter, kitchen, island) never moves; every other piece can (the user 10 Dec 2026)
    else if (o.k === 'x' && o.b) hi.push(rect(o.b, top));
    else if (o.k === 't' && o.b) hi.push(movable('table', fi, (o.b[0] + o.b[2]) / 2, (o.b[1] + o.b[3]) / 2, rect(o.b, (o.x ? ' rx="' + f1(o.x) + '"' : '') + (o.a ? ' transform="rotate(' + f1(o.a) + ' ' + f1((o.b[0] + o.b[2]) / 2) + ' ' + f1((o.b[1] + o.b[3]) / 2) + ')"' : '') + top)));
    else if (o.k === 'o' && o.c) hi.push(movable('table', fi, o.c[0], o.c[1], '<circle cx="' + f1(o.c[0]) + '" cy="' + f1(o.c[1]) + '" r="' + f1(o.r) + '"' + top + '/>'));
    else if (o.k === 'b' && o.b) {
      var b = o.b, w = b[2] - b[0], h = b[3] - b[1], v = h > w, n = Math.max(1, o.n | 0), r = Math.min(w, h) * 0.36, q = rect(b, top);
      for (var i = 0; i < n; i++) { var t = (i + 0.5) / n; q += '<circle cx="' + f1(v ? (b[0] + b[2]) / 2 : b[0] + w * t) + '" cy="' + f1(v ? b[1] + h * t : (b[1] + b[3]) / 2) + '" r="' + f1(r) + '" ' + top + '/>'; }
      hi.push(movable('bench', fi, (b[0] + b[2]) / 2, (b[1] + b[3]) / 2, q));
    }
    else if (o.k === 's' && o.b) {
      // drawn lying with its back up, then turned so the back is on its side (0 top, 1 right, 2 bottom, 3 left)
      var sb = o.b, cx = (sb[0] + sb[2]) / 2, cy = (sb[1] + sb[3]) / 2, sw = Math.max(sb[2] - sb[0], sb[3] - sb[1]), sh = Math.min(sb[2] - sb[0], sb[3] - sb[1]);
      var x0 = cx - sw / 2, y0 = cy - sh / 2, a = sh * 0.16, sn = Math.max(1, o.n | 0), cw = (sw - 2 * a) / sn;
      var g = '<rect x="' + f1(x0) + '" y="' + f1(y0) + '" width="' + f1(sw) + '" height="' + f1(sh) + '" rx="' + f1(sh * 0.2) + '" ' + top + '/>';
      for (var j = 0; j < sn; j++) g += '<rect x="' + f1(x0 + a + cw * j + 1) + '" y="' + f1(y0 + sh * 0.26) + '" width="' + f1(cw - 2) + '" height="' + f1(sh * 0.74) + '" rx="' + f1(sh * 0.1) + '" ' + top + '/>';
      hi.push(movable('sofa', fi, cx, cy, '<g transform="rotate(' + ([0, 90, 180, -90][o.a] || 0) + ' ' + f1(cx) + ' ' + f1(cy) + ')">' + g + '</g>'));
    }
    else if (o.k === 'a' && o.c) {
      var s = o.s || 45, ax = o.c[0] - s / 2, ay = o.c[1] - s / 2;
      hi.push(movable('arm', fi, o.c[0], o.c[1], '<g transform="rotate(' + f1(o.a || 0) + ' ' + f1(o.c[0]) + ' ' + f1(o.c[1]) + ')"><rect x="' + f1(ax) + '" y="' + f1(ay) + '" width="' + f1(s) + '" height="' + f1(s) + '" rx="' + f1(s * 0.22) + '" ' + top + '/><rect x="' + f1(ax + s * 0.18) + '" y="' + f1(ay + s * 0.24) + '" width="' + f1(s * 0.64) + '" height="' + f1(s * 0.76) + '" rx="' + f1(s * 0.12) + '" ' + top + '/></g>'));
    }
  });
  return '<g class="furn" pointer-events="none">' + lo.join('') + hi.join('') + '</g>';
}
function renderLayout(L) {
  LAYOUT = L;
  try { FMOVE = JSON.parse(JSON.stringify(L.fmove && typeof L.fmove === 'object' ? L.fmove : {})) || {}; } catch (e) { FMOVE = {}; }
  cropToShell(L);
  var E = L.extent, X0 = E[0], Y0 = E[1], X1 = E[2], Y1 = E[3], M = L.margin || 250;
  var plan = document.getElementById('plan');
  plan.setAttribute('data-ext', X0 + ' ' + Y0 + ' ' + X1 + ' ' + Y1);
  var VX = X0 - M, VY = Y0 - M, VW = X1 - X0 + 2 * M, VH = Y1 - Y0 + 2 * M;
  plan.setAttribute('viewBox', VX + ' ' + VY + ' ' + VW + ' ' + VH);
  var IB = L.imgBox || E;
  var bg = '<rect x="' + VX + '" y="' + VY + '" width="' + VW + '" height="' + VH + '" fill="var(--plan)"/>';
  var SP = L.img ? shellPoly(L) : null, mask = '';
  if (SP && L.asIs) {
    var pts = []; for (var i = 0; i < SP.length; i += 2) pts.push(f1(SP[i]) + ',' + f1(SP[i + 1]));
    bg += '<defs><mask id="shellmask" maskUnits="userSpaceOnUse" x="' + VX + '" y="' + VY + '" width="' + VW + '" height="' + VH + '"><polygon points="' + pts.join(' ') + '" fill="#fff" stroke="#fff" stroke-width="' + f1(2 * (L.clipPad || 0)) + '" stroke-linejoin="round"/></mask></defs>';
    mask = ' mask="url(#shellmask)"';
  }
  // the default wall shade (the user 10 Dec 2026): any light grey ink of the drawing (about #8C8C8C–#E6E6E6: walls the
  // brain did not read) shows mid grey (--plan-wall) like the interior walls; darker ink and the white paper stay as they are
  var MG = (planRGB('--plan-wall', '#828282')[0] / 255).toFixed(3), TV = '0 0.05 0.1 0.15 0.2 0.25 0.3 0.35 0.4 0.45 0.5 ' + Array(9).join(MG + ' ') + '0.8 1';
  if (L.img) bg += '<defs><filter id="midgrey" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feComponentTransfer>'
    + '<feFuncR type="table" tableValues="' + TV + '"/><feFuncG type="table" tableValues="' + TV + '"/><feFuncB type="table" tableValues="' + TV + '"/></feComponentTransfer></filter></defs>';
  if (L.img) bg += '<g class="bgimg' + (L.asIs ? ' asis' : '') + '"' + mask + '><g filter="url(#midgrey)"><image id="bgimage" href="' + xesc(L.img) + '" x="' + IB[0] + '" y="' + IB[1] + '" width="' + (IB[2] - IB[0]) + '" height="' + (IB[3] - IB[1]) + '"/></g></g>';
  // the warm plan look (the user 8 Dec 2026, as on the older Seat Plan): the picture faded, the floor plate filled warm
  // (multiplied over the picture) and a thin black line on its outer line
  if (SP && L.asIs) {
    var line = function (P) { var q = []; for (var k = 0; k < P.length; k += 2) q.push(f1(P[k]) + ',' + f1(P[k + 1])); return q.join(' '); };
    // no line on the core's contour (the user 8 Dec 2026, update 11)
    // inside the core's contour the background stays white, like outside the floor plate (update 17, the user 9 Dec 2026)
    var CP = coreWhite(L), dOf = function (P) { return 'M' + line(P).split(' ').join('L') + 'Z'; };
    // the warm tint goes only on the white paper of the drawing: cement walls, lines and furniture keep the PDF's own
    // grey (the user 10 Dec 2026: the core's cement walls showed two shades, warm outside the core contour, grey inside)
    var paper = '<filter id="paperonly" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feColorMatrix type="saturate" values="0"/>'
      + '<feComponentTransfer><feFuncR type="linear" slope="15" intercept="-14"/><feFuncG type="linear" slope="15" intercept="-14"/><feFuncB type="linear" slope="15" intercept="-14"/></feComponentTransfer></filter>'
      + '<mask id="papermask" maskUnits="userSpaceOnUse" x="' + VX + '" y="' + VY + '" width="' + VW + '" height="' + VH + '"><use href="#bgimage" filter="url(#paperonly)"/></mask>';
    bg += '<defs>' + paper + '</defs><path class="floorfill" mask="url(#papermask)" fill-rule="evenodd" d="' + dOf(SP) + (CP ? dOf(CP) : '') + '"/><polygon class="floorline" points="' + line(SP) + '"/>';
  }
  // floor patches (item 15): where a piece stood before it was moved, turned or deleted; under the walls, so walls stay
  if (L.img) bg += '<g id="fpatch"></g>';
  // cement walls (core walls and columns, as the brain read them) in one fixed grey on every plan (the user 10 Dec 2026:
  // each PDF draws its cement in its own grey; now always #303030): the drawing's ink inside those wall pieces is painted
  // in that grey, the paper between hatch lines stays as it is
  // interior walls (gypsum and glass, the brain's rows 2a / 2b) the same way in a mid grey #828282, half way between the
  // PDF's light grey and the cement (the user 10 Dec 2026: "make them mid way darker"); cement is painted over them
  var IW = L.img ? cementBoxes(L, /^(gypsum walls|interior glass walls)/i) : [], CW = L.img ? cementBoxes(L) : [];
  if (IW.length || CW.length) {
    var rectsOf = function (B) { return B.map(function (b) { return '<rect x="' + f1(b[0] - 2) + '" y="' + f1(b[1] - 2) + '" width="' + f1(b[2] - b[0] + 4) + '" height="' + f1(b[3] - b[1] + 4) + '"/>'; }).join(''); };
    bg += '<defs><clipPath id="wallclip" clipPathUnits="userSpaceOnUse">' + rectsOf(IW) + '</clipPath><clipPath id="cementclip" clipPathUnits="userSpaceOnUse">' + rectsOf(CW) + '</clipPath>'
      + '<filter id="inkonly" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feColorMatrix type="saturate" values="0"/>'
      + '<feComponentTransfer><feFuncR type="linear" slope="-15" intercept="14.5"/><feFuncG type="linear" slope="-15" intercept="14.5"/><feFuncB type="linear" slope="-15" intercept="14.5"/></feComponentTransfer></filter>'
      + '<mask id="cementmask" maskUnits="userSpaceOnUse" x="' + VX + '" y="' + VY + '" width="' + VW + '" height="' + VH + '"><use href="#bgimage" filter="url(#inkonly)"/></mask></defs>';
    if (IW.length) bg += '<g clip-path="url(#wallclip)"><rect class="iwall" mask="url(#cementmask)" x="' + VX + '" y="' + VY + '" width="' + VW + '" height="' + VH + '"/></g>';
    if (CW.length) bg += '<g clip-path="url(#cementclip)"><rect class="cement" mask="url(#cementmask)" x="' + VX + '" y="' + VY + '" width="' + VW + '" height="' + VH + '"/></g>';
  }
  if (!L.img) bg += '<g class="emptyplan"><rect x="' + X0 + '" y="' + Y0 + '" width="' + (X1 - X0) + '" height="' + (Y1 - Y0) + '" rx="24"/><text x="' + (X0 + X1) / 2 + '" y="' + ((Y0 + Y1) / 2 - 40) + '">No layout yet</text><text class="sub" x="' + (X0 + X1) / 2 + '" y="' + ((Y0 + Y1) / 2 + 50) + '">Press Upload layout to add the floor plan</text></g>';
  bg += furnSvg(L);
  document.getElementById('bgwrap').innerHTML = bg;
  var D = L.desks || [], teams = {}, order = [], dk = [];
  // chairs: stored with the layout (L.chairs, one [cx, cy] or null per desk), else worked out from the desks
  var CH = Array.isArray(L.chairs) ? L.chairs : chairsFor(D, L.ang);
  // where the server read the furniture, a desk's chair stands where it is drawn on the plan
  var FC = L.elements && Array.isArray(L.elements.furn) ? L.elements.furn : [];
  if (FC.length) { CH = CH.slice(); FC.forEach(function (o) { if (o && o.k === 'c' && o.d && o.c && o.d <= D.length) CH[o.d - 1] = o.c; }); }
  D.forEach(function (d, i) {
    var t = String(d[4]), s = i + 1, x0 = d[0], y0 = d[1], x1 = d[2], y1 = d[3], w = x1 - x0, h = y1 - y0;
    if (!teams[t]) { teams[t] = []; order.push(t); }
    teams[t].push({ s: s, r: d });
    // a desk at an angle (L.ang) is drawn turned around its centre
    var an = Array.isArray(L.ang) ? +L.ang[i] || 0 : 0, rot = Math.abs(an) >= 0.5 ? ' transform="rotate(' + an + ' ' + f1((x0 + x1) / 2) + ' ' + f1((y0 + y1) / 2) + ')"' : '';
    dk.push(deskSvg(s, t, x0, y0, x1, y1, CH[i], rot, ''));
  });
  document.getElementById('desks').innerHTML = dk.join('');
  syncNewDesks();
  drawRooms(L);
  paintPatches();
  // team markers: outside the building on the side given (or nearest), spread so markers on one side never overlap
  var mk = order.filter(function (t) { return t !== '0'; }).map(function (t) {
    var ds = teams[t], b = [Infinity, Infinity, -Infinity, -Infinity];
    ds.forEach(function (e) { b[0] = Math.min(b[0], e.r[0]); b[1] = Math.min(b[1], e.r[1]); b[2] = Math.max(b[2], e.r[2]); b[3] = Math.max(b[3], e.r[3]); });
    var side = (L.sides && L.sides[t]) || sideOf(E, b), cx, y;
    if (side === 'N') { cx = (b[0] + b[2]) / 2; y = Y0 - 120; }
    else if (side === 'S') { cx = (b[0] + b[2]) / 2; y = Y1 + 140; }
    else if (side === 'W') { cx = X0 - 200; y = (b[1] + b[3]) / 2; }
    else if (side === 'E') { cx = X1 + 200; y = (b[1] + b[3]) / 2; }
    else { cx = b[0] - 200; y = (b[1] + b[3]) / 2; }
    return { t: t, b: b, side: side, cx: cx, y: y };
  });
  ['N', 'S', 'W', 'E'].forEach(function (sd) {
    var horiz = sd === 'N' || sd === 'S', key = horiz ? 'cx' : 'y', gap = horiz ? 560 : 460;
    var list = mk.filter(function (m) { return m.side === sd; }).sort(function (a, b) { return a[key] - b[key]; });
    for (var i = 1; i < list.length; i++) if (list[i][key] - list[i - 1][key] < gap) list[i][key] = list[i - 1][key] + gap;
  });
  var tm = [];
  mk.forEach(function (m) {
    var b = m.b, cx = m.cx, y = m.y, side = m.side, lead, lab = 'T' + m.t, tw = lab.length * 25 + 44;
    var clx = Math.max(b[0], Math.min(b[2], cx)), cly = Math.max(b[1], Math.min(b[3], y));
    if (side === 'N') lead = [cx, y + 32, clx, b[1]];
    else if (side === 'S') lead = [cx, y - 32, clx, b[3]];
    else if (side === 'W') lead = [cx + 60, y, b[0], cly];
    else if (side === 'E') lead = [cx - 60, y, b[2], cly];
    else lead = [cx + 47, y, b[0], cly];
    tm.push('<line class="lead" data-t="' + m.t + '" x1="' + f1(lead[0]) + '" y1="' + f1(lead[1]) + '" x2="' + f1(lead[2]) + '" y2="' + f1(lead[3]) + '"/>');
    tm.push('<g class="team" data-t="' + m.t + '" role="button" tabindex="0" aria-pressed="false" aria-label="Shade team ' + lab + '"><rect x="' + f1(cx - tw / 2) + '" y="' + f1(y - 32) + '" width="' + f1(tw) + '" height="64" rx="32"/><text x="' + f1(cx) + '" y="' + f1(y) + '">' + lab + '</text><text class="tname" x="' + f1(cx) + '" y="' + f1(side === 'N' ? y - 100 : y + 100) + '"></text><text class="short" x="' + f1(cx) + '" y="' + f1(y + 80) + '"></text></g>');
  });
  document.getElementById('teams').innerHTML = tm.join('');
  scaleMarkers();
  drawFlags(L);
  var rows = order.filter(function (t) { return t !== '0'; }).map(function (t) {
    var ds = teams[t];
    return '<tbody class="grp" data-t="' + t + '"><tr class="gh"><td><button type="button" class="fold" aria-expanded="false"><span class="car" aria-hidden="true"></span>T' + t + '</button></td><td class="tn ed" data-k="teams" data-id="' + t + '" title="Double-click to edit"></td><td class="num cnt ed" data-k="need" data-id="' + t + '" data-def="' + ds.length + '" title="Double-click to edit">' + ds.length + '</td><td></td><td class="del"><span class="acts"><button type="button" class="addbtn tip" data-tip="add team member" data-t="' + t + '" aria-label="Add a person to team T' + t + '">+</button><button type="button" class="delbtn tip" data-tip="delete team" data-t="' + t + '" aria-label="Delete team T' + t + '"><svg class="trash" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/></svg></button></span></td></tr>' +
      ds.map(function (e, i) { return '<tr data-s="' + e.s + '" class="m" hidden><td class="num">' + (i + 1) + '</td><td class="nm ed" data-k="names" data-id="' + e.s + '" title="Double-click to edit"></td><td class="num">' + e.s + '</td><td class="num ty" title="Click to choose the type: OS, OSH, S, M, C or R2–R10"></td><td class="del"><button type="button" class="delbtn tip" data-tip="delete person" data-s="' + e.s + '" aria-label="Delete this person"><svg class="trash" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/></svg></button></td></tr>'; }).join('') + '</tbody>';
  }).join('');
  var tbl = document.getElementById('srows');
  tbl.querySelectorAll('tbody').forEach(function (b) { b.remove(); });
  tbl.insertAdjacentHTML('beforeend', rows);
  document.getElementById('tottot').textContent = D.length;
  document.getElementById('totused').textContent = D.length;
  document.getElementById('totfree').textContent = 0;
  document.getElementById('pd').textContent = (L.desc || 'Floor plan') + ' with all ' + D.length + ' workstation desks coloured by team, numbered 1 to ' + D.length + ', and grouped into ' + order.filter(function (t) { return t !== '0'; }).length + ' teams.';
  if (L.heading) { var lt = document.getElementById('ltitle'); lt.dataset.def = L.heading; lt.textContent = L.heading; }
  // an uploaded plan picture: swap in an inline copy so "Export → Layout as picture" includes it
  if (L.img && !/^data:/.test(L.img) && window.fetch) fetch(L.img).then(function (r) { return r.ok ? r.blob() : null; }).then(function (b) {
    if (!b) return; var fr = new FileReader(); fr.onload = function () { var im = document.getElementById('bgimage'); if (im) im.setAttribute('href', fr.result); }; fr.readAsDataURL(b);
  }).catch(function () {});
}
