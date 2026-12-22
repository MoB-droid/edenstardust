// Check (updates 62 and 68, 22 Dec 2026): in a narrower window the plan gives up the space; the right panel keeps the width its
// contents need, and a wide PROGRAM table never widens its box.
'use strict';
var fs = require('fs'), path = require('path');
var css = fs.readFileSync(path.join(__dirname, '..', 'style.css'), 'utf8'), bad = 0;
function ok(c, what) { if (!c) { bad++; console.log('FAIL ' + what); } }
ok(/main \{ max-width: none; grid-template-columns: minmax\(0, 1fr\) max\(400px, 25vw\)/.test(css), 'the right side is 400 px beside the plan (update 68), the plan gets the rest');
ok(/\.progwide main \{ grid-template-columns: minmax\(0, 1fr\) max\(570px, 36vw\)/.test(css), 'More makes the right side wider');
var js = fs.readFileSync(path.join(__dirname, '..', 'js', '13-main-parked-relayout.js'), 'utf8');
ok(/'Link to other'\), hty\.nextSibling\); cols\.forEach/.test(js), 'Sub Department and Team come last, after Link to other');
ok(/#sitbox \{ grid-template-columns: minmax\(0, 1fr\)/.test(css), 'the PROGRAM box is not widened by its table');
ok(/\.msgbar \.messy\[hidden\] \{ display: none; \}/.test(css), 'the messy table note stays hidden when only seats are short');
if (bad) process.exit(1); console.log('narrow window check: ok');
