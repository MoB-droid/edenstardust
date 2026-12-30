// Check (updates 84, 85): Nova's offers only for an account the server says has Nova; the offer never goes to the sheet;
// the rules are asked from the server; Subscription and billing asks the server too.
'use strict';
var fs = require('fs'), path = require('path'), R = path.join(__dirname, '..', '..'), rd = function (f) { return fs.readFileSync(path.join(R, f), 'utf8'); }, bad = 0;
function ok(c, w) { if (!c) { bad++; console.log('FAIL ' + w); } }
var n = rd('editor/js/19y-main-nova.js'), s = rd('js/eden-shim.js'), b = rd('js/billing.js');
ok(/if \(!yes \|\|/.test(n) && /window\.__edenNova = [\s\S]{0,300}my_subscription/.test(s), 'offers only with Nova, answered by the server');
ok(/__edenBrain\('offer'/.test(n) && /offer: 1, rooms: 1 \}/.test(s), 'the offer is made on the server');
ok(/filter\(function \(m\) \{ return !m\.offer; \}\); if \(!list\.length\)/.test(rd('editor/js/19-main-sheet.js')), 'the offer is never written to the sheet');
ok(/choose_subscription/.test(b) && /id="s-nova" hidden/.test(rd('billing.html')), 'Nova is hidden until the server opens it');
['logo-nova.png', 'loader/logo-still-nova.png'].forEach(function (f) { ok(fs.existsSync(path.join(R, f)), f); });
var g = rd('js/logo-menu.js'); ok(/\['My account', null, account, true\]/.test(g) && /'Sign out'/.test(g) && /account\.html#delete/.test(g) && /Upgrade to Nova/.test(g) && /if \(!can\) \{[^}]*Nova: not available yet/.test(g), 'My account opens the small pop-up with Sign out and Delete account; Upgrade only where Nova is open');
if (bad) process.exit(1); console.log('Nova check: ok');
