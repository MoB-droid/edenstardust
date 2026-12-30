// Check (updates 57, 59, 83): the AI commands exist, for every user, and a viewer cannot change; the instant refresh is a
// trigger (broadcast after a save), never a timer or a page reload; every command in the AI page's button table exists.
'use strict';
var fs = require('fs'), path = require('path');
var R = path.join(__dirname, '..', '..'), rd = function (f) { return fs.readFileSync(path.join(R, f), 'utf8'); };
var bad = 0, ok = function (c, what) { if (!c) { bad++; console.log('FAIL ' + what); } };
var ai = rd('editor/js/19z-main-ai.js'), shim = rd('js/eden-shim.js'), md = rd('src/ai.md');
ok(/\n    window\.eden = eden;/.test(ai) && !/__edenTester/.test(ai), 'commands for every user');
var guard = (ai.match(/\n    (\[[^\]]*\])\.forEach\(function \(k\) \{[^\n]*\n[\s\S]*?\n    \}\);/) || [])[0] || '';
['moveTeam', 'moveTeamTo', 'swapTeams', 'setTeamSize', 'generate', 'undo'].forEach(function (c) { ok(guard.indexOf("'" + c + "'") > 0, 'a viewer cannot use ' + c); });
(function () {   // the guard itself, run
  var ran = 0, eden = {}; ['moveTeam', 'moveTeamTo', 'swapTeams', 'setTeamSize', 'generate', 'undo'].forEach(function (c) { eden[c] = function () { ran++; return Promise.resolve(1); }; });
  var win = { __edenRole: 'viewer' }; new Function('eden', 'window', 'VIEW_ONLY', guard)(eden, win, 'view only');
  Object.keys(eden).forEach(function (c) { eden[c]().catch(function () {}); }); ok(ran === 0, 'viewer: nothing ran');
  win.__edenRole = 'editor'; eden.moveTeam(); ok(ran === 1, 'editor: the command ran');
})();
ok(/config: \{ private: true/.test(shim) && /if \(ROLE !== 'viewer'\) announce/.test(shim), 'the refresh channel is private, viewers only listen');
ok(!/ready, window\.__edenTester/.test(shim), 'instant refresh for every user');
['report', 'teams', 'placeTeam', 'moveTeam', 'moveTeamTo', 'swapTeams', 'setTeamSize', 'generate', 'undo', 'help', 'rooms', 'clearRoom', 'addBench', 'moveFurniture', 'turnFurniture', 'deleteFurniture', 'library', 'addFurniture', 'linkPeople', 'scenarios', 'newScenario', 'sheet', 'useSheet', 'floorPlanPdf', 'people', 'movePerson', 'addPerson', 'removePerson', 'addTeam', 'renameTeam', 'removeTeam'].forEach(function (c) {
  ok(new RegExp('\\b' + c + ':').test(ai), 'command ' + c + ' exists');
});
(md.match(/eden\.(\w+)\(/g) || []).forEach(function (m) { var c = m.slice(5, -1); ok(new RegExp('\\b' + c + ':').test(ai), 'AI page names eden.' + c + ', and it exists'); });
ok(/hasOverlap\(\)\) return generate\(\)/.test(ai), 'Generate runs by itself after an overlap');
ok((shim.match(/TEST_FIELD = \[/g) || []).length === 1 && !/@/.test(shim.split('TEST_FIELD = [')[1].split(']')[0]), 'test field holds fingerprints, no emails');
ok(/announce\(j\.ws\.map/.test(shim), 'a saved action announces what changed');
ok(/sb\.channel\('plan:' \+ planId/.test(shim), 'only pages showing the same plan hear it');
ok(!/location\.reload\(\)/.test(shim) && !/setInterval\(check/.test(shim), 'no page reload, no timer');
if (bad) process.exit(1); console.log('AI commands check: ok');
