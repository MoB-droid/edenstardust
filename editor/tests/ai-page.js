// Check (update 53, 21 Dec 2026): the AI page has one source, src/ai.md. build.py makes ai/index.html and llms.txt from it,
// and every way in (welcome footer, My seat plans button, editor button, <head> link) points to /ai or /llms.txt. Run by build.sh.
'use strict';
var fs = require('fs'), path = require('path');
var R = path.join(__dirname, '..', '..'), rd = function (f) { return fs.readFileSync(path.join(R, f), 'utf8'); };
var bad = 0, ok = function (c, what) { if (!c) { bad++; console.log('FAIL ' + what); } };
var md = rd('src/ai.md'), first = 'Eden Stardust can be used by AI chat.';
ok(md.indexOf('**' + first) >= 0, 'src/ai.md starts the page with the bold line for the user');
ok(rd('llms.txt') === md, 'llms.txt is src/ai.md (run build.py)');
ok(rd('ai/index.html').indexOf('<strong>' + first) >= 0, 'ai/index.html is built from src/ai.md');
ok(/Terms of Service<\/a> · <a href="https:\/\/edenstardust\.com\/ai">For AI assistants<\/a>/.test(rd('src/index.html')), 'welcome footer link');
ok(/class="aibtn"[^>]*href="\/ai"[^>]*>For AI assistants</.test(rd('src/index.html')), 'My seat plans button');
ok(/ai\.href = '\/ai'[\s\S]{0,160}textContent = 'AI'/.test(rd('js/eden-shim.js')), 'editor button');
['index.html', 'plan.html', 'ai/index.html'].forEach(function (f) { ok(rd(f).indexOf('href="/llms.txt"') >= 0, f + ' links llms.txt in <head>'); });
if (bad) process.exit(1); console.log('AI page check: ok');
