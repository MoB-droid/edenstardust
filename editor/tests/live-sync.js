// Check (update 56, 21 Dec 2026): every open window of a plan refreshes itself after a change made elsewhere
// (another tab, another device, another user). Run by build.sh.
'use strict';
var fs = require('fs'), path = require('path');
var s = fs.readFileSync(path.join(__dirname, '..', '..', 'js', 'eden-shim.js'), 'utf8');
var bad = 0, ok = function (c, what) { if (!c) { bad++; console.log('FAIL ' + what); } };
ok(/select\('id, title, seats, thumb, updated_at'\)/.test(s), 'the plan load keeps its last-change time');
ok((s.match(/updated_at: stamp\(\)/g) || []).length === 2, 'every last-change time this window writes is remembered as its own');
ok(/setInterval\(check, 4000\)/.test(s), 'checks every 4 s');
ok(/visibilitychange[\s\S]{0,80}check\(\)/.test(s), 'checks when the window is shown again');
ok(/new BroadcastChannel\('eden-plan-' \+ planId\)/.test(s), 'tabs of the same browser tell each other at once');
ok(/if \(isMine\(t\)\)/.test(s), 'own changes never reload the page');
ok(/pend\.size \|\| flushing \|\| flushTimer \|\| down/.test(s), 'never reloads with unsaved writes or mid-drag');
if (bad) process.exit(1); console.log('live sync check: ok');
