// Check (updates 57, 59, 61, 22 Dec 2026): the AI commands exist, only for the test field; the instant refresh is a
// trigger (broadcast after a save), never a timer or a page reload; every command in the AI page's button table exists.
'use strict';
var fs = require('fs'), path = require('path');
var R = path.join(__dirname, '..', '..'), rd = function (f) { return fs.readFileSync(path.join(R, f), 'utf8'); };
var bad = 0, ok = function (c, what) { if (!c) { bad++; console.log('FAIL ' + what); } };
var ai = rd('editor/js/19z-main-ai.js'), shim = rd('js/eden-shim.js'), md = rd('src/ai.md');
ok(/if \(on\) window\.eden = eden/.test(ai), 'commands only for the test field');
['report', 'teams', 'moveTeam', 'moveTeamTo', 'swapTeams', 'setTeamSize', 'generate', 'undo', 'help', 'rooms', 'clearRoom', 'addBench', 'moveFurniture', 'turnFurniture', 'deleteFurniture', 'library', 'addFurniture', 'linkPeople'].forEach(function (c) {
  ok(new RegExp('\\b' + c + ':').test(ai), 'command ' + c + ' exists');
});
(md.match(/eden\.(\w+)\(/g) || []).forEach(function (m) { var c = m.slice(5, -1); ok(new RegExp('\\b' + c + ':').test(ai), 'AI page names eden.' + c + ', and it exists'); });
ok(/hasOverlap\(\)\) return generate\(\)/.test(ai), 'Generate runs by itself after an overlap');
ok((shim.match(/TEST_FIELD = \[/g) || []).length === 1 && !/@/.test(shim.split('TEST_FIELD = [')[1].split(']')[0]), 'test field holds fingerprints, no emails');
ok(/announce\(j\.ws\.map/.test(shim), 'a saved action announces what changed');
ok(/sb\.channel\('plan:' \+ planId/.test(shim), 'only pages showing the same plan hear it');
ok(!/location\.reload\(\)/.test(shim) && !/setInterval\(check/.test(shim), 'no page reload, no timer');
if (bad) process.exit(1); console.log('AI commands check: ok');
