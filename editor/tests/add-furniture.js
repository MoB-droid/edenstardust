// Check (updates 64 and 66, 22 Dec 2026): Add furniture. The bench sizes are the ones of the user's list, turning keeps the bench whole,
// an added desk belongs to the layout it was added to, and it never takes a number the plan already has. Run by build.sh.
'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm');
var J = function (f) { return fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8'); };
var a = J('01-layout-data.js'), b = J('14z-main-add-furniture.js'), bad = 0;
var pick = function (src, name, ind) { var m = src.match(new RegExp('^' + ind + 'function ' + name + '\\([^\\n]*?(?:\\}$|\\n[\\s\\S]*?\\n' + ind + '\\}$)', 'm')); if (!m) throw new Error('missing ' + name); return m[0]; };
var box = { LAYOUT: { v: 7, desks: [[0, 0, 1, 1, 0], [0, 0, 1, 1, 0]] }, FMOVE: {} }; vm.createContext(box);
vm.runInContext([pick(a, 'newDesk', ''), pick(a, 'newDeskNos', ''), pick(a, 'chairAt', ''), pick(b, 'benchDesks', '  ')].join('\n'), box);
var eq = function (x, y, what) { if (JSON.stringify(x) !== JSON.stringify(y)) { bad++; console.log('FAIL ' + what + ': ' + JSON.stringify(x)); } };
var size = function (D) { var q = function (i, s) { return D.map(function (d) { return d[i] + s * d[i + 2] / 2; }); }; return [Math.max.apply(null, q(0, 1)) - Math.min.apply(null, q(0, -1)), Math.max.apply(null, q(1, 1)) - Math.min.apply(null, q(1, -1))]; };
var LIST = { 160: { 1: [160, 70], 2: [160, 140], 3: [320, 140], '2t': [230, 160], 4: [320, 140], 5: [480, 140], 6: [480, 140], 8: [640, 140] }, 140: { 1: [140, 70], 2: [140, 140], 3: [280, 140], '2t': [210, 140], 4: [280, 140], 5: [420, 140], 6: [420, 140], 8: [560, 140] } };
Object.keys(LIST).forEach(function (len) { Object.keys(LIST[len]).forEach(function (k) {
  var D = box.benchDesks(k, +len, 70, 0), T = box.benchDesks(k, +len, 70, 1), w = LIST[len][k];
  eq(D.length, k === '2t' ? 3 : +k, k + ' seats'); eq(size(D), w, len + ' bench ' + k); eq(size(T), [w[1], w[0]], len + ' bench ' + k + ' turned');
  // no chair stands on a desk of its own bench
  [D, T].forEach(function (B) { B.forEach(function (d) { var c = box.chairAt(d[0], d[1], d[2], d[3], d[4]); if (B.some(function (o) { return Math.abs(c[0] - o[0]) < o[2] / 2 && Math.abs(c[1] - o[1]) < o[3] / 2; })) { bad++; console.log('FAIL chair on a desk: ' + k); } }); });
}); });
box.FMOVE = { n2: [5, 5, 9, 4, 0, 7], n3: [5, 5, 9, 4, 0, 7], n4: [5, 5, 9, 4, 0, 6], n12: [5, 5, 9, 4, 0, 7], d3: [1, 1, 5, 5, 0] };
eq(box.newDeskNos(), [3, 12], 'only this layout\'s added desks, never a number of the plan');
if (bad) process.exit(1); console.log('add furniture check: ok');
