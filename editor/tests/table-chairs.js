// Check (update 67, 22 Dec 2026): a table or desk and its chairs are one piece (picked, moved, turned, deleted together); the distance follows the table where it stands now
// (moved, turned, slanted, round). Run by build.sh.
'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm');
var src = fs.readFileSync(path.join(__dirname, '..', 'js', '14-main-analysis.js'), 'utf8'), bad = 0;
var m = src.match(/\n  function tableGap\([\s\S]*?\n  \}/), box = {}; vm.createContext(box); vm.runInContext(m[0], box);
var near = function (a, b, what) { if (Math.abs(a - b) > 0.01) { bad++; console.log('FAIL ' + what + ': ' + a); } };
var T = { k: 't', b: [0, 0, 200, 80] }, at = function (o) { return Object.assign({ dx: 0, dy: 0, ro: 0, cx: 100, cy: 40 }, o); };
near(box.tableGap(T, at({}), 100, -15), 15, 'straight table');
near(box.tableGap(T, at({ dx: 500 }), 600, 95), 15, 'moved table');
near(box.tableGap(T, at({ ro: 90 }), 100, -75), 15, 'turned table: its short end is up');
near(box.tableGap({ k: 't', b: [0, 0, 200, 80], a: 45 }, at({}), 100 + 115 * Math.SQRT1_2, 40 + 115 * Math.SQRT1_2), 15, 'slanted table');
near(box.tableGap({ k: 'o', c: [100, 40], r: 50 }, at({}), 165, 40), 15, 'round table');
if (!/gs = withChairs\(gs\);\n    var FM = FMOVE, desks/.test(src)) { bad++; console.log('FAIL delete does not take the chairs'); }
if (!/FSEL = \{\}; pickMore\(g\);/.test(src)) { bad++; console.log('FAIL picking a table does not pick its chairs'); }
var ai = fs.readFileSync(path.join(__dirname, '..', 'js', '19z-main-ai.js'), 'utf8');
if ((ai.match(/withChairs\(/g) || []).length !== 3) { bad++; console.log('FAIL an AI command forgets the chairs'); }
if (bad) process.exit(1); console.log('table chairs check: ok');
