// Check (update 62, 22 Dec 2026): in a narrower window the plan gives up the space; the right panel keeps the width its
// contents need, and a wide PROGRAM table never widens its box.
'use strict';
var fs = require('fs'), path = require('path');
var css = fs.readFileSync(path.join(__dirname, '..', 'style.css'), 'utf8'), bad = 0;
function ok(c, what) { if (!c) { bad++; console.log('FAIL ' + what); } }
var m = css.match(/main \{ max-width: none; grid-template-columns: minmax\(0, 65vw\) minmax\((\d+)px, 1fr\)/);
ok(m && +m[1] >= 510, 'the right panel is never narrower than 510 px beside the plan');
ok(/#sitbox \{ grid-template-columns: minmax\(0, 1fr\)/.test(css), 'the PROGRAM box is not widened by its table');
ok(/\.msgbar \.messy\[hidden\] \{ display: none; \}/.test(css), 'the messy table note stays hidden when only seats are short');
if (bad) process.exit(1); console.log('narrow window check: ok');
