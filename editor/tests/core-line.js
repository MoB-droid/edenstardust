// Screen check (update 50, 14 Dec 2026): the plan's core line is the one adjusted to the core doors when the layout has it,
// else the plain core contour. Run by build.sh.
'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm');
var src = fs.readFileSync(path.join(__dirname, '..', 'js', '01-layout-data.js'), 'utf8');
var pick = function (name) { var m = src.match(new RegExp('function ' + name + '\\([\\s\\S]*?\\n\\}')); if (!m) throw new Error('missing ' + name); return m[0]; };
var box = {}; vm.createContext(box); vm.runInContext(pick('polyOf') + '\n' + pick('corePoly'), box);
var rect = [0, 0, 10, 0, 10, 10, 0, 10], step = [0, 0, 10, 0, 10, 4, 8, 4, 8, 6, 10, 6, 10, 10, 0, 10];
var L = function (rows) { return { elements: { rows: rows } }; };
var bad = 0, eq = function (a, b, what) { if (JSON.stringify(a) !== JSON.stringify(b)) { bad++; console.log('FAIL ' + what); } };
eq(box.corePoly(L([{ name: 'Cement core contour', poly: rect }, { name: 'Core line adjusted to the doors', poly: step }])), step, 'adjusted line wins');
eq(box.corePoly(L([{ name: 'Cement core contour', poly: rect }])), rect, 'plain contour when no adjusted line');
eq(box.corePoly(L([])), null, 'no core');
if (bad) process.exit(1); console.log('core line check: ok');
