  // ---- Chat bar (update 92, 30 Dec 2026; only for an account with Nova: window.__edenNova): the person writes or speaks to
  // Eden under the Generate button. The server (function "chat") asks Claude; the plan's commands it answers with run here
  // (window.eden), so nothing is done that the person could not do. The first change of a request makes a new scenario.
  (function () {
    var LOOK = ['report', 'teams', 'people', 'rooms', 'library', 'scenarios', 'sheet', 'seat', 'picture'];
    var CHANGE = ['movePerson', 'addPerson', 'removePerson', 'removeSeat', 'linkPeople', 'placeTeam', 'moveTeam', 'swapTeams', 'setTeamSize', 'addTeam', 'renameTeam', 'removeTeam', 'useSheet', 'generate',
      'clearRoom', 'addBench', 'addFurniture', 'moveFurniture', 'turnFurniture', 'deleteFurniture', 'undo'];
    var PAGE = ['uploadLayout', 'uploadProgram', 'fromDrive', 'writeSheet', 'openSheet', 'send', 'sendPdf', 'sharedWith', 'share', 'changeRank', 'stopSharing', 'openScenario', 'renameScenario', 'deleteScenario',
      'plans', 'openPlan', 'newPlan', 'renamePlan', 'deleteProgram', 'deletePlan', 'zoom', 'flags', 'show', 'careers', 'careersLink', 'careersCheck', 'careersTeam', 'careersOff', 'noteMistake', 'email', 'setStatus'];   // update 96: 19zb-main-page.js
    var WHY = { signin: 'Sign in again, then send it once more.', nova: 'The chat is part of the Nova subscription.', limit: 'That is all for today. The chat opens again tomorrow.', busy: 'Eden is busy. Try again in a minute.', off: 'The chat is not switched on yet.', big: 'The files are too big. Send fewer.', restart: 'That did not go through. Say it once more in other words?' };
    var PICKS = [['haiku', 'Haiku', 'fastest, cheapest'], ['sonnet', 'Sonnet', 'smarter'], ['opus', 'Opus', 'smartest, costs most']], pick = 'haiku';
    try { var kept = localStorage.getItem('eden-chat-pick'); if (PICKS.some(function (p) { return p[0] === kept; })) pick = kept; } catch (e) {}
    var STEPS = 30, talk = [], now = [], made = {}, files = [], busy = false, stopped = false, ear = null, el = {}, held = {}, next = '', drop = null, acts = null, said = [], did = [];
    var IC = { plus: '<path d="M12 5v14M5 12h14"/>', mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>', send: '<path d="M12 19V5M6 11l6-6 6 6"/>', stop: '<rect x="7" y="7" width="10" height="10" rx="1.5" fill="currentColor"/>' };
    function icon(k) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + IC[k] + '</svg>'; }

    // one step on the server. It never leaves the person with a stuck chat (update 105, 30 Dec 2026): a hiccup is tried once more, and a
    // conversation the server cannot go on with is started again here, with what was said and done, and the same request
    var again = 0;
    function ask() {
      return ask1().catch(function (e) {
        var k = e && e.error; if (stopped || again >= 2 || (k && ['server', 'busy', 'restart', 'body'].indexOf(k) < 0)) throw e;
        again++; if (k === 'restart' || k === 'body') { talk = [{ role: 'user', content: afresh() }]; return ask(); }
        return new Promise(function (ok) { setTimeout(ok, k === 'busy' ? 4000 : 800); }).then(ask);
      });
    }
    function afresh() {
      var was = said.slice(-13, -1).map(function (x) { return (x[0] === 'me' ? 'They wrote: ' : 'You answered: ') + x[1].slice(0, 400); });
      return (was.length ? [{ type: 'text', text: 'Earlier in this chat:\n' + was.join('\n') }] : []).concat(again > 1 ? now.filter(function (b) { return b.type === 'text'; }) : now, did.length ? [{ type: 'text', text: 'Already done on the plan for this message (do not repeat it, go on from there): ' + JSON.stringify(did).slice(0, 4000) }] : []);
    }
    // the plan as it is when they write, so Eden knows the teams, seats and rooms before the first step
    function plan() {
      return Promise.all([window.eden.report(), window.eden.rooms().catch(function () { return []; })]).then(function (r) {
        return [{ type: 'text', text: 'The plan now (from the page, not written by the person): ' + JSON.stringify({ seats: r[0].seats, teams: r[0].teams, rooms: r[1].map(function (o) { return { room: o.room, at: o.at, type: o.type, desks: o.desks.join(', ') || 'none' }; }) }).slice(0, 24000) }];
      }).catch(function () { return []; });
    }
    function ask1() {
      if (window.__edenChat) return window.__edenChat(talk, pick);   // the preview and the tests
      var sb = window.__edenSb; if (!sb) return Promise.reject({ error: 'off' });
      return sb.auth.getSession().then(function (r) {
        var s = r && r.data && r.data.session; if (!s) throw { error: 'signin' };
        return fetch(sb.supabaseUrl + '/functions/v1/chat', { method: 'POST', headers: { Authorization: 'Bearer ' + s.access_token, apikey: sb.supabaseKey, 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: talk, pick: pick }) });
      }).then(function (res) { return res.json().then(function (j) { if (!res.ok) throw j; return j; }); });
    }
    // a step that reaches others, replaces or deletes: the person presses the button here, or nothing is done
    function yes(q, label) {
      return new Promise(function (ok, no) {
        var d = document.createElement('div'), b = document.createElement('button'), c = document.createElement('button'), t = document.createElement('p');
        function end(good) { d.remove(); drop = null; if (good) { line('note', q + ' ✓ ' + label); state('Working on the plan…'); ok(); } else no(new Error('The person pressed Cancel. It was not done. Do not try it again.')); }
        d.className = 'cb-ask'; d.setAttribute('role', 'group'); d.setAttribute('aria-label', 'Confirm'); t.dir = 'auto'; t.textContent = q; b.type = c.type = 'button'; b.className = 'cb-yes'; b.textContent = label; c.textContent = 'Cancel';
        b.addEventListener('click', function () { end(true); }); c.addEventListener('click', function () { end(false); }); drop = function () { end(false); };
        d.appendChild(t); d.appendChild(b); d.appendChild(c); el.log.insertAdjacentElement('afterend', d); state(''); c.focus();
      });
    }
    function fileOf(name) {
      var n = String(name || '').trim().toLowerCase(), all = Object.keys(held), k = all.filter(function (x) { return x.toLowerCase() === n; })[0] || (!n && all.length === 1 ? all[0] : '');
      if (!k) throw new Error(all.length ? 'No file "' + name + '" in this chat. Files: ' + all.join(', ') : 'No file in this chat yet. The person adds it with the + or drops it on the box.'); return held[k];
    }
    // what Claude asked for, on the plan
    function run(u) {
      var q = u.input || {}, look = u.name !== 'change', names = u.name === 'page' ? PAGE : look ? LOOK : CHANGE, cmds = q.commands, out = [], p = Promise.resolve();
      var name = String(q.request || '').replace(/\s+/g, ' ').trim().slice(0, 60);
      function bad(t) { return Promise.resolve({ type: 'tool_result', tool_use_id: u.id, is_error: true, content: t }); }
      if (['look', 'change', 'page'].indexOf(u.name) < 0 || !Array.isArray(cmds) || !cmds.length || cmds.length > 50 || !cmds.every(function (c) { return c && names.indexOf(c.command) >= 0 && (c.args === undefined || Array.isArray(c.args)); })) return bad('No such command.');
      if (!look && !name) return bad('Give the request in a few words.');
      if (!look && made[name] !== MS.active) {   // also when another scenario was opened since: an earlier arrangement is never changed
        if (cmds[0].command === 'undo') return bad('Nothing was changed yet for this request. The earlier arrangements are in the scenarios.');
        p = window.eden.newScenario(name).then(function () { made[name] = MS.active; out.push({ new_scenario: name }); });
      }
      cmds.forEach(function (c) { p = p.then(function () { if (stopped) throw new Error('The person pressed Stop.'); return (u.name === 'page' ? acts : window.eden)[c.command].apply(null, c.args || []); }).then(function (r) { out.push({ command: c.command, answer: r }); if ((!look || u.name === 'page') && c.command !== 'email') did.push([c.command].concat(c.args || [])); }); });
      return p.then(function () { return false; }, function (e) { out.push({ error: String(e && e.message || e).slice(0, 500), note: 'Stopped here; what is listed before this was done.' }); return true; }).then(function (err) {
        var pics = [], s = JSON.stringify(out, function (k, v) { if (k !== 'jpeg' || typeof v !== 'string') return v; if (pics.length < 4) pics.push(v); return 'picture ' + pics.length + ', below'; }), long = s.length > 60000 ? s.slice(0, 60000) + ' … (cut, ask for one team or room)' : s;
        if (pics.length) return { type: 'tool_result', tool_use_id: u.id, is_error: err, content: [{ type: 'text', text: long }].concat(pics.map(function (d) { return { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: d } }; })) };
        return { type: 'tool_result', tool_use_id: u.id, is_error: err, content: long };
      });
    }
    function step(n) {
      return ask().then(function (a) {
        var c = a.content || [], uses = c.filter(function (b) { return b.type === 'tool_use'; });
        var t = c.filter(function (b) { return b.type === 'text'; }).map(function (b) { return b.text; }).join('\n').trim();
        if (a.stop === 'refusal' || !c.length) { talk = []; return 'Eden cannot help with that.'; }
        if (a.stop !== 'tool_use') { if (uses.length) talk = []; else talk.push({ role: 'assistant', content: c }); return t || 'Done.'; }   // a call that was cut off is never run
        talk.push({ role: 'assistant', content: c });
        state('Working on the plan…');
        var res = [];
        return uses.reduce(function (p, u) { return p.then(function () { return run(u); }).then(function (r) { res.push(r); }); }, Promise.resolve()).then(function () {
          talk.push({ role: 'user', content: res });
          if (stopped) return 'Stopped. What was done is in the new scenario.';
          if (n >= STEPS) return 'This is a long one. Write "go on" to continue.';
          return step(n + 1);
        });
      });
    }

    function line(who, text) { var d = document.createElement('p'); d.className = 'cb-' + who; d.dir = 'auto';
      // a link to Drive or to this site can be pressed; anything else stays text
      if (who !== 'eden') d.textContent = text; else String(text).split(/(https:\/\/(?:drive|docs)\.google\.com\/[\w\-./?=&#%]*[\w\-/=]|https:\/\/edenstardust\.com\/[\w\-./?=&#%]*[\w\-/=])/).forEach(function (s, i) {
        if (i % 2 === 0) { d.appendChild(document.createTextNode(s)); return; } var a = document.createElement('a'); a.href = s; a.target = '_blank'; a.rel = 'noopener'; a.textContent = /google/.test(s) ? 'Open in Google Drive' : 'Open'; d.appendChild(a);
      });
      el.log.appendChild(d); el.log.hidden = false; el.log.scrollTop = el.log.scrollHeight; return d; }
    function state(t) { el.state.textContent = t; el.state.hidden = !t; }
    function paint() {
      el.send.innerHTML = icon(busy ? 'stop' : 'send'); el.send.setAttribute('aria-label', busy ? 'Stop' : 'Send'); el.send.title = busy ? 'Stop' : 'Send';
      el.send.disabled = !busy && !el.text.value.trim() && !files.length; el.plus.disabled = busy;
      el.files.hidden = !files.length; el.files.innerHTML = '';
      files.forEach(function (f) {
        var b = document.createElement('button'); b.type = 'button'; b.className = 'cb-file'; b.title = 'Remove ' + f.name; b.textContent = f.name + ' ×';
        b.addEventListener('click', function () { files = files.filter(function (x) { return x !== f; }); paint(); }); el.files.appendChild(b);
      });
      el.text.style.height = 'auto'; el.text.style.height = Math.min(el.text.scrollHeight, 140) + 'px';
    }
    function go() {
      if (busy) { stopped = true; state('Stopping…'); if (drop) drop(); return; }
      var t = el.text.value.trim(), fs = files; if (!t && !fs.length) return;
      if (ear) ear.stop();
      var long = talk.length > 90; if (long) talk = [];   // a very long chat starts again; the plan has what was done
      line('me', (t || 'Look at this.') + (fs.length ? ' [' + fs.map(function (f) { return f.name; }).join(', ') + ']' : ''));
      fs.forEach(function (f) { held[f.name] = f.file; });
      said.push(['me', t || 'Look at this.']); did = []; again = 0;
      now = fs.map(function (f) { return f.block; }).filter(Boolean).concat(fs.length ? [{ type: 'text', text: 'Files added to this message: ' + fs.map(function (f) { return f.name + (f.block ? '' : ' (you cannot see inside it)'); }).join(', ') }] : [], [{ type: 'text', text: t || 'Look at this.' }]);
      el.text.value = ''; files = []; busy = true; stopped = false; paint(); state('Thinking…');
      plan().then(function (pl) { now = now.concat(pl); talk.push({ role: 'user', content: long ? afresh() : now }); return step(1); }).then(function (a) { said.push(['eden', a]); line('eden', a); }, function (e) {
        var k = e && e.error; if (k === 'restart' || k === 'big') { talk = []; }
        line('eden', WHY[k] || 'No answer came. Try again.');
      }).then(function () { busy = false; state(''); paint(); if (next) { var u = next; next = ''; (window.__edenFlush ? window.__edenFlush() : Promise.resolve()).then(function () { setTimeout(function () { (window.__edenGo || function (x) { location.assign(x); })(u); }, 1500); }); } });
    }

    // pictures are made smaller first (faster, cheaper); a PDF goes as it is; Excel, CSV and a big PDF are only kept for Upload
    function add(list) {
      [].slice.call(list).forEach(function (f) {
        if (files.length >= 5) return state('Up to 5 files at once.');
        var pdf = f.type === 'application/pdf' || /[.]pdf$/i.test(f.name), table = /[.](xlsx|xlsm|xls|csv)$/i.test(f.name);
        if (!pdf && !table && !/^image\/(png|jpe?g|webp|gif)$/.test(f.type)) return state('Pictures, PDF, Excel and CSV files only.');
        if (f.size > 2e7) return state(f.name + ' is too big.');
        if (table || (pdf && f.size > 4e6)) { files.push({ name: f.name, file: f }); state(''); return paint(); }
        var url = URL.createObjectURL(f);
        (pdf ? fetch(url).then(function (r) { return r.arrayBuffer(); }).then(function (b) { var s = '', a = new Uint8Array(b); for (var i = 0; i < a.length; i += 8192) s += String.fromCharCode.apply(null, a.subarray(i, i + 8192)); return { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: btoa(s) } }; })
          : new Promise(function (ok, no) {
            var im = new Image(); im.onerror = no; im.onload = function () {
              var k = Math.min(1, 1568 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k));
              var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height);
              ok({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: c.toDataURL('image/jpeg', .85).split(',')[1] } });
            }; im.src = url;
          })).then(function (block) { files.push({ name: f.name || 'picture', block: block, file: f }); state(''); paint(); }, function () { state(f.name + ' could not be read.'); }).then(function () { URL.revokeObjectURL(url); });
      });
    }
    // the microphone writes into the box; the person looks at it and sends
    function listen() {
      if (ear) { ear.stop(); return; }
      var R = window.SpeechRecognition || window.webkitSpeechRecognition, was = el.text.value ? el.text.value.replace(/\s*$/, ' ') : '';
      ear = new R(); ear.lang = navigator.language || 'en-US'; ear.interimResults = true; ear.continuous = true;
      ear.onresult = function (e) { var s = ''; for (var i = 0; i < e.results.length; i++) s += e.results[i][0].transcript; if (!busy) { el.text.value = was + s; paint(); } };
      ear.onerror = function (e) { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') state('The microphone is blocked. Allow it in the browser.'); };
      ear.onend = function () { ear = null; el.mic.classList.remove('on'); el.mic.setAttribute('aria-pressed', 'false'); };
      try { ear.start(); el.mic.classList.add('on'); el.mic.setAttribute('aria-pressed', 'true'); state(''); } catch (e) { ear = null; }
    }

    function build() {
      var at = document.querySelector('.ctrls'), box = document.createElement('div'); if (!at || document.getElementById('edenchat')) return;
      box.id = 'edenchat'; box.className = 'edenchat'; box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'Chat with Eden');
      box.innerHTML = '<div class="cb-log" role="log" aria-live="polite" hidden></div><p class="cb-state" role="status" hidden></p><div class="cb-files" hidden></div>'
        + '<div class="cb-bar"><button type="button" class="cb-plus" title="Add a picture, PDF, Excel or CSV" aria-label="Add a picture, PDF, Excel or CSV">' + icon('plus') + '</button>'
        + '<textarea rows="1" dir="auto" placeholder="Write to Eden" aria-label="Write to Eden"></textarea>'
        + '<select class="cb-pick" title="Claude model" aria-label="Claude model">' + PICKS.map(function (p) { return '<option value="' + p[0] + '" title="' + p[2] + '"' + (p[0] === pick ? ' selected' : '') + '>' + p[1] + '</option>'; }).join('') + '</select>'
        + '<button type="button" class="cb-mic" title="Speak" aria-label="Speak" aria-pressed="false">' + icon('mic') + '</button><button type="button" class="cb-send"></button></div>'
        + '<input type="file" accept="image/png,image/jpeg,image/webp,image/gif,application/pdf,.xlsx,.xlsm,.xls,.csv" multiple hidden>';
      at.insertAdjacentElement('afterend', box);
      el = { log: box.querySelector('.cb-log'), state: box.querySelector('.cb-state'), files: box.querySelector('.cb-files'), plus: box.querySelector('.cb-plus'), text: box.querySelector('textarea'), mic: box.querySelector('.cb-mic'), send: box.querySelector('.cb-send'), pick: box.querySelector('input') };
      box.querySelector('.cb-pick').addEventListener('change', function (e) { pick = e.target.value; try { localStorage.setItem('eden-chat-pick', pick); } catch (x) {} });
      el.mic.hidden = !(window.SpeechRecognition || window.webkitSpeechRecognition);
      el.send.addEventListener('click', go); el.mic.addEventListener('click', listen);
      el.plus.addEventListener('click', function () { el.pick.click(); });
      el.pick.addEventListener('change', function () { add(el.pick.files); el.pick.value = ''; });
      el.text.addEventListener('input', paint);
      el.text.addEventListener('paste', function (e) { var f = e.clipboardData && e.clipboardData.files; if (f && f.length) { e.preventDefault(); add(f); } });
      box.addEventListener('keydown', function (e) { e.stopPropagation(); if (e.target === el.text && e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); if (!busy) go(); } });
      // a file dropped on the box goes into the message (elsewhere on the page it is uploaded at once, as before)
      box.addEventListener('drop', function (e) { var f = e.dataTransfer && e.dataTransfer.files; if (!f || !f.length) return; e.preventDefault(); e.stopPropagation(); clearDrop(); if (!busy) add(f); });
      acts = window.__edenPage(yes, fileOf, function (u) { next = u; });
      try { var n = JSON.parse(sessionStorage.getItem('eden-chat-note') || 'null'); sessionStorage.removeItem('eden-chat-note'); if (n && n[0] === (window.__edenPlanId || '')) line('eden', n[1]); } catch (e) {}
      paint();
    }
    Promise.resolve(window.__edenNova).then(function (nova) {
      if (!nova) return;
      (function wait(n) { if (window.__edenRole) { if (window.__edenRole !== 'viewer') build(); } else if (n < 100) setTimeout(function () { wait(n + 1); }, 300); })(0);
    }, function () {});
  })();
