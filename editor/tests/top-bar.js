// Check (update 70, 23 Dec 2026): the editor's top bar: the logo's menu, every page it opens exists, the parts of the
// moving logo exist, My layouts at the right end after AI.
'use strict';
var fs = require('fs'), path = require('path'), R = path.join(__dirname, '..', '..'), bad = 0;
function ok(c, what) { if (!c) { bad++; console.log('FAIL ' + what); } }
var s = fs.readFileSync(path.join(R, 'js/eden-shim.js'), 'utf8'), g = fs.readFileSync(path.join(R, 'js/logo-menu.js'), 'utf8'), i = g.indexOf('var MENU = ['), m = g.slice(i, g.indexOf('];', i));
// update 76: the same menu on every page, in the page's font
['about', 'account', 'billing', 'help', 'news', 'privacy', 'terms', 'index', 'plan', 'ai/index'].forEach(function (f) { ok(fs.readFileSync(path.join(R, f + '.html'), 'utf8').indexOf('src="/js/logo-menu.js"') > 0, f + ' has the logo menu'); });
ok(/edenLogoMenu\(logo/.test(s), 'the layout page uses the shared menu'); ok(/eden-share/.test(g) && /clipboard/.test(g) && /invite = copyRow\(/.test(g) && /contact = copyRow\(/.test(g), 'Invite a colleague and Contact: a copy icon, no email'); ok(g.indexOf('mailto:') < 0 && /functions\/v1\/feedback/.test(g), 'Send feedback: a box, sent by the server'); ['about', 'account', 'billing', 'help', 'privacy', 'terms', 'ai/index'].forEach(function (f) { ok(fs.readFileSync(path.join(R, f + '.html'), 'utf8').indexOf('mailto:') < 0, f + ': the email address is plain text'); });
ok(g.indexOf('Mono') < 0, 'the menu is in the page\'s font');
ok(['My account', 'Help', 'What’s new', 'Invite a colleague', 'Send feedback', 'Contact', 'About', 'Privacy Policy', 'Terms of Service', 'For AI assistants'].every(function (t) { return m.indexOf("['" + t + "'") > 0; }), 'the menu lines');
(m.match(/'\/[^']+'/g) || []).forEach(function (h) { h = h.slice(2, -1); ok(fs.existsSync(path.join(R, h === 'ai' ? 'ai/index.html' : h)), 'page ' + h); });
['about', 'account', 'billing', 'help', 'news', 'privacy', 'terms'].forEach(function (f) {
  var h = fs.readFileSync(path.join(R, f + '.html'), 'utf8'); ok(h.indexOf('href="/page.css"') > 0, f + ' has the site look'); ok(/IBM\+Plex\+Sans\+Condensed/.test(h), f + ' loads the site font'); ok(!/@gmail/.test(h), f + ' names no Gmail address');
  (h.match(/src="\/[^"]+/g) || []).forEach(function (x) { ok(fs.existsSync(path.join(R, x.slice(6))), f + ': ' + x); });
});
['still', 'still-nova', 'wing-l', 'wing-r'].forEach(function (k) { ok(fs.existsSync(path.join(R, 'loader/logo-' + k + '.png')), 'loader/logo-' + k); });
ok(/\.eden-ai\{[^}]*order:8/.test(s) && /\.eden-mine\{order:9/.test(s), 'AI, then My layouts');
// update 89: the Nova logo on every page of an account that has it: the small pages, My layouts, a layout
ok(/edenLogoMenu\(img\);\s*window\.edenNovaCheck\(\)/.test(g), 'small pages ask for the Nova logo'); ok(/edenNovaCheck\(\(\) => sb\)/.test(fs.readFileSync(path.join(R, 'index.html'), 'utf8')), 'My layouts asks for the Nova logo'); ok(/edenNovaLogo\(on\)/.test(s), 'a layout shows the Nova logo');
if (bad) process.exit(1); console.log('top bar check: ok');
