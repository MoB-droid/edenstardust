  // ---- Careers page link (update 98, 30 Dec 2026; Nova, the plan's owner): the button left of Upload layout. The server
  // (function "careers") reads the linked page every 24 hours and says which team each open job belongs to. When the list
  // changed, this makes a new scenario here (the page knows the desks): a seat "Open: <job>" in the right team; a job that is
  // gone stays as "Maybe hired: <job>". The person's own arrangement never changes. What Eden cannot place, it asks.
  (function () {
    var WHY = { url: 'Only a public web address (https) can be linked.', read: 'The page did not open. Check the link.', unreadable: 'No list of jobs could be read on that page. Try the page that lists the open jobs itself.', limit: 'That is enough readings for today. Try again tomorrow.',
      nova: 'The careers link is part of the Nova subscription.', plan: 'Only the owner of the plan can link a careers page.', busy: 'Eden is busy. Try again in a minute.', off: 'This is not switched on yet.', nolink: 'No careers page is linked yet.', team: 'No such team on this plan.', job: 'No such open job on the careers page.', signin: 'Sign in again, then try once more.' };
    var st = null, busy = false, shown = false, news = '', err = '', box = null, btn = document.getElementById('careers'), last = 0;
    function call(op, q) { return (window.__edenCareers ? window.__edenCareers(op, q) : Promise.reject({ error: 'off' })).catch(function (e) { throw new Error(WHY[e && e.error] || 'The careers page could not be checked. Try again.'); }); }
    function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
    function teams() { return window.eden.teams(); }
    function scen(id) { return MS.list.filter(function (m) { return m.id === id; })[0]; }
    function go(id) { return MS.active === id ? Promise.resolve() : (window.__edenFlush ? window.__edenFlush() : Promise.resolve()).then(function () { return new Promise(function (ok) { msShow(id, ok); }); }).then(msSave); }
    function asks(s) { return s.jobs.filter(function (j) { return j.team === ''; }); }
    function many(n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); }
    function told(r) {
      return [r.added.length && many(r.added.length, 'open job') + ' added', r.hired.length && many(r.hired.length, 'job') + ' marked maybe hired', r.noseat.length && many(r.noseat.length, 'job') + ' without a free seat'].filter(Boolean).join(', ') || 'Nothing to change';
    }
    // the new scenario, from the arrangement shown; stay: open it, else the person's own comes back
    function make(s, stay, again) {
      if (s.jobs.some(function (j) { return j.team === null; })) return Promise.reject(new Error(WHY.busy));
      var dry = window.__edenJobs(s, true), at = MS.active;
      if (!dry.added.length && !dry.hired.length) {
        if (asks(s).length && !dry.noseat.length) return Promise.resolve(null);      // only questions: the scenario comes with the answers
        return call('made', { sig: s.sig, scenario: s.scenario }).then(function () { s.pending = false; news = told(dry); return Object.assign({ scenario: '' }, dry); });
      }
      return call('take').then(function (t) {
        if (!t.ok && !again) return null;                                             // another open page is making it
        var name = 'Careers ' + msToday(), n = 2, base = name; while (MS.list.some(function (m) { return m.label === name; })) name = base + ' (' + n++ + ')';
        return window.eden.newScenario(name).then(function () { return window.__edenJobs(s); }).then(function (r) {
          var id = MS.active; return call('made', { sig: s.sig, scenario: id }).then(function () { s.pending = false; s.scenario = id; news = told(r) + ' in the scenario "' + name + '".'; r.scenario = name; return stay ? null : go(at); }).then(function () { return r; });
        }).catch(function (e) { call('made', {}).catch(function () {}); throw e; });
      });
    }
    function run(fn) {
      if (busy) return Promise.reject(new Error('The careers page is being checked. Try again in a moment.'));
      busy = true; err = ''; paint();
      return Promise.resolve().then(fn).then(function (r) { busy = false; paint(); return r; }, function (e) { busy = false; err = String(e && e.message || e); paint(); throw e; });
    }
    function answer(s, r) {
      var o = { page: s.url, city: s.city || undefined, open_jobs: s.jobs.map(function (j) { return { job: j.title, place: j.loc || undefined, team: j.team === '-' ? 'no seat' : j.team || 'not known' }; }), last_checked: s.checked };
      if (r) { o.did = told(r); if (r.scenario) o.new_scenario = r.scenario; o.added = r.added; o.maybe_hired = r.hired; if (r.noseat.length) o.without_a_free_seat = r.noseat; }
      if (asks(s).length) o.ask_the_person_which_team = asks(s).map(function (j) { return j.title; });
      return o;
    }
    var DO = {
      state: function () { return teams().then(function (T) { return call('state', { teams: T }); }).then(function (s) { st = s; paint(); return s; }); },
      link: function (url, city) {
        return run(function () { return teams().then(function (T) {
          if (!T.length) throw new Error('Add the teams first (Upload program), so Eden knows where the open jobs belong.');
          return call('set', { url: String(url || '').trim(), city: String(city || '').trim(), teams: T });
        }).then(function (s) { st = s; news = ''; return make(s, true).then(function (r) { return answer(s, r); }); }); });
      },
      // again: a new scenario from the arrangement shown, also when the page did not change
      check: function (again) {
        return run(function () { return teams().then(function (T) { return call('check', { teams: T }); }).then(function (s) {
          st = s; news = ''; if (!s.pending && !again) { news = 'The page has not changed since the last scenario.'; return Object.assign({ did: news }, answer(s)); }
          return make(s, true, again).then(function (r) { return answer(s, r); });
        }); });
      },
      team: function (job, team) {
        var t = /^(-|none|no seat|nothing)$/i.test(String(team || '').trim()) ? '-' : window.__edenTeam(team).name;
        return run(function () { return teams().then(function (T) { return call('teach', { job: job, team: t, teams: T }); }).then(function (s) {
          st = s; news = ''; if (s.pending || !scen(s.scenario)) return make(s, true, true).then(function (r) { return answer(s, r); });
          return go(s.scenario).then(function () { return window.__edenJobs(s); }).then(function (r) { news = told(r); return Object.assign(answer(s, r), { scenario: MS.list.filter(function (m) { return m.id === s.scenario; })[0].label }); });
        }); });
      },
      off: function () { return run(function () { return call('off').then(function () { st = { url: '' }; news = ''; return { did: 'The careers page is no longer linked. The scenarios stay.' }; }); }); },
      show: function (s) { return answer(s); }
    };
    window.__edenCareersDo = DO;

    function button(text, cls, fn) { var b = el('button', cls, text); b.type = 'button'; b.disabled = busy; b.addEventListener('click', fn); return b; }
    function quiet(p) { p.catch(function () {}); }
    function paint() {
      if (!btn || btn.hidden) return;
      var on = st && st.url, q = on ? asks(st) : [], keepUrl = box && box.querySelector('[name=url]'), url = keepUrl ? keepUrl.value : on ? st.url : '', keepCity = box && box.querySelector('[name=city]'), city = keepCity ? keepCity.value : on ? st.city : '';
      var was = document.activeElement, at = box && box.contains(was) && was.name ? [was.name, was.selectionStart, was.selectionEnd] : null;
      btn.setAttribute('aria-expanded', shown ? 'true' : 'false'); if (box) { box.remove(); box = null; }
      if (!shown) return;
      box = el('section', 'offer careers'); box.setAttribute('aria-label', 'Careers page');
      var top = el('div', 'offer-top'), h = el('div'); h.appendChild(el('h2', '', 'Careers page'));
      h.appendChild(el('p', '', on ? many(st.jobs.length, 'open job') + ' · checked every 24 hours' + (st.checked ? ', last ' + new Date(st.checked).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '') : 'Eden reads the page every 24 hours and gives each open job a seat, in a new scenario.'));
      top.appendChild(h); var x = button('×', 'cr-x', function () { shown = false; news = ''; paint(); }); x.setAttribute('aria-label', 'Close'); top.appendChild(x); box.appendChild(top);
      var f = el('form', 'cr-form'); [['url', 'Link to the page with the open jobs', 'https://', url], ['city', 'Only jobs in (city, optional)', 'Tel Aviv', city]].forEach(function (d) {
        var l = el('label', '', d[1]), i = el('input'); i.name = d[0]; i.type = 'text'; i.placeholder = d[2]; i.value = d[3]; i.disabled = busy; i.dir = 'auto'; if (d[0] === 'url') { i.inputMode = 'url'; i.autocomplete = 'off'; i.spellcheck = false; } l.appendChild(i); f.appendChild(l);
      });
      f.addEventListener('submit', function (e) { e.preventDefault(); if (!busy) quiet(DO.link(f.elements.url.value, f.elements.city.value)); });
      f.addEventListener('keydown', function (e) { e.stopPropagation(); if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); f.requestSubmit(); } }); box.appendChild(f);
      var note = busy ? 'Reading the page…' : err || news || (on && st.error ? WHY[st.error] || '' : ''); if (note) { var p = el('p', 'offer-sum' + (err && !busy ? ' cr-err' : ''), note); p.setAttribute('role', 'status'); box.appendChild(p); }
      if (q.length) {
        box.appendChild(el('p', 'cr-ask', 'Which team are these for?'));
        q.slice(0, 20).forEach(function (j) {
          var l = el('label', 'cr-q'), s = el('select'); l.appendChild(el('span', '', j.title + (j.dept ? ' (' + j.dept + ')' : ''))); s.disabled = busy; s.appendChild(new Option('Choose a team', ''));
          (st.names || []).forEach(function (t) { s.appendChild(new Option(t, t)); }); s.appendChild(new Option('No seat', '-'));
          s.addEventListener('change', function () { if (s.value) quiet(DO.team(j.title, s.value)); }); l.appendChild(s); box.appendChild(l);
        });
        teams().then(function (T) { if (st && JSON.stringify(st.names) !== JSON.stringify(T)) { st.names = T; paint(); } });
      }
      var bs = el('div', 'offer-acts'), mine = on && scen(st.scenario);
      bs.appendChild(button(on ? 'Save link' : 'Link', on ? '' : 'go', function () { f.requestSubmit(); }));
      if (on) { bs.appendChild(button('Check now', 'go', function () { quiet(DO.check()); })); if (mine && MS.active !== st.scenario) bs.appendChild(button('Open the scenario', '', function () { quiet(run(function () { return go(st.scenario); })); })); bs.appendChild(button('Remove link', '', function () { quiet(DO.off()); })); }
      box.appendChild(bs); var sit = document.getElementById('sitbox'); sit.parentNode.insertBefore(box, sit);
      if (at && !busy) { var i = f.elements[at[0]]; i.focus(); try { i.setSelectionRange(at[1], at[2]); } catch (e) {} }   // painted again while typing
    }
    function free() { return LAYOUT && LAYOUT.desks && LAYOUT.desks.length && !busy && !tabsBusy && !edenWriting && !suggesting && !(scen(MS.active) || {}).offer && !document.querySelector('.cb-send[aria-label="Stop"]'); }
    // looked at when the plan opens, and again when the person comes back after an hour: what changed meanwhile becomes a scenario
    function look() {
      if (!free() || Date.now() - last < 36e5) return; last = Date.now();
      teams().then(function (T) { return T.length ? DO.state() : null; }).then(function (s) {
        if (!s || !s.url) return; if (!s.pending) { if (asks(s).length) { shown = true; paint(); } return; }
        if (!free()) { last = 0; return; }
        return run(function () { return make(s, false); }).then(function (r) { if (r || asks(s).length) { shown = true; paint(); } });
      }).catch(function () {});
    }
    if (!btn || !window.__edenNova) return;
    btn.addEventListener('click', function () { shown = !shown; if (!shown) news = ''; paint(); if (shown && !st) DO.state().catch(function (e) { err = e.message; paint(); }); if (shown) { var i = box && box.querySelector('[name=url]'); if (i && !i.value) i.focus(); } });
    Promise.resolve(window.__edenNova).then(function (yes) {
      if (!yes) return;
      (function wait(n) {
        if (!window.__edenRole) { if (n < 100) setTimeout(function () { wait(n + 1); }, 300); return; }
        if (window.__edenRole !== 'owner') return; btn.hidden = false;
        setTimeout(look, 6000); setInterval(look, 6e5); document.addEventListener('visibilitychange', function () { if (!document.hidden) look(); });
      })(0);
    }, function () {});
  })();
