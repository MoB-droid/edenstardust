// Check (update 69, 22 Dec 2026): people links. The sheet's "Link to other" column holds the team's link and, on a
// person's row, the person of the same team they sit next to ("Sales; Omer"); edenRead tells the two apart.
'use strict';
var fs = require('fs'), path = require('path'), bad = 0;
function rd(f) { return fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8'); }
function ok(c, what) { if (!c) { bad++; console.log('FAIL ' + what); } }
var s = rd('19-main-sheet.js'), i = s.indexOf('  function edenRead(sheet)'), j = s.indexOf('  function refreshProg()');
var edenRead = new Function('function edenType(w) { return w || ""; }\n' + s.slice(i, j) + '\nreturn edenRead;')();
var H = ['Seat number', 'Seat Type', 'Name', 'Department', 'Sub Department', 'Team', '', 'Level', 'Link to other'];
function row(n, name, dep, link) { return [n, 'OS', name, dep, '', '', '', '3', link]; }
var r = edenRead({ rows: [H, row(1, 'Yael', 'Product', 'Sales; Omer'), row(2, 'Tamar', 'Product', 'Sales'), row(3, 'Omer', 'Product', 'Yael'), row(4, 'Omer', 'Sales', '')] });
ok(r.teams[0].link === 'Sales', 'the team link is Sales');
ok(JSON.stringify(r.teams[0].plink) === '[2,null,0]', 'Yael and Omer of Product are linked, Tamar is not');
ok(r.teams[1].link === '' && r.teams[1].plink[0] === null, 'the Omer of Sales has no link');
var L = rd('15z-main-people-links.js');
ok(/brain\('pairs'/.test(L) && !/side by side first|Kuhn/.test(L), 'who changes places is decided on the server');
ok(/rows\.filter\(function \(x\) \{ return x !== r/.test(L), 'the list holds the people of the same team only');
if (bad) process.exit(1); console.log('people links check: ok');
