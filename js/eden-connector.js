// The Eden connector for Claude (update 93), the page's side: while this plan is open, it does what its owner asked Claude
// (their own Claude, signed in to this same account) with the page's commands (window.eden) and sends the answers back.
// Only for accounts with Nova. The server hands a call to one page only.
(function () {
  var sb = window.__edenSb, plan = window.__edenPlanId; if (!sb || !plan) return;
  var LOOK = ['report', 'teams', 'people', 'rooms', 'library', 'scenarios', 'sheet', 'seat'];
  var CHANGE = ['movePerson', 'addPerson', 'removePerson', 'removeSeat', 'linkPeople', 'placeTeam', 'moveTeam', 'swapTeams', 'setTeamSize', 'addTeam', 'renameTeam', 'removeTeam', 'useSheet', 'generate',
    'clearRoom', 'addBench', 'addFurniture', 'moveFurniture', 'turnFurniture', 'deleteFurniture', 'undo'];
  var busy = false, again = false;

  // A browser slows the timers of a tab in the background down to one a minute; the person is in Claude just then. While
  // a call runs in a hidden tab, short timers are kept by a worker, which is not slowed.
  var realSet = window.setTimeout, realClear = window.clearTimeout, clock = null, jobs = {}, next = 1e9;
  function tick(fn, ms) {
    if (!clock) {
      clock = new Worker(URL.createObjectURL(new Blob(['onmessage=function(e){setTimeout(function(){postMessage(e.data[0])},e.data[1])}'], { type: 'text/javascript' })));
      clock.onmessage = function (e) { var f = jobs[e.data]; delete jobs[e.data]; if (f) f(); };
    }
    var id = next++; jobs[id] = fn; clock.postMessage([id, ms]); return id;
  }
  function awake(on) {
    if (!on) { window.setTimeout = realSet; return; }
    window.setTimeout = function (fn, ms) {
      var a = [].slice.call(arguments, 2);
      if (!document.hidden || typeof fn !== 'function') return realSet.apply(window, arguments);
      try { return tick(function () { fn.apply(window, a); }, +ms || 0); } catch (e) { return realSet.apply(window, arguments); }
    };
  }
  window.clearTimeout = function (id) { if (jobs[id]) { delete jobs[id]; return; } realClear.call(window, id); };

  function rpc(name, q) { return sb.rpc(name, q).then(function (r) { if (r.error) throw r.error; return r.data; }); }
  function one(c) {   // a command that never ends must not block the ones after it
    return Promise.race([Promise.resolve().then(function () { return window.eden[c[0]].apply(null, c.slice(1)); }),
      new Promise(function (_, no) { window.setTimeout(function () { no(new Error(c[0] + ' took too long')); }, 45000); })]);
  }
  function work(call) {
    var cmds = call.cmds, allowed = call.request ? CHANGE : LOOK, out = [], p = Promise.resolve();
    if (!cmds.every(function (c) { return Array.isArray(c) && allowed.indexOf(c[0]) >= 0; })) return Promise.resolve([{ error: 'No such command.' }]);
    if (call.fresh) {
      if (cmds[0][0] === 'undo') return Promise.resolve([{ error: 'Nothing was changed yet for this request. The earlier arrangements are in the scenarios.' }]);
      p = one(['newScenario', call.request]).then(function () { out.push({ new_scenario: call.request }); return rpc('connect_made', { p_id: call.id }); });
    }
    cmds.forEach(function (c) { p = p.then(function () { return one(c); }).then(function (r) { out.push({ command: c[0], answer: r }); }); });
    return p.then(function () { return out; }, function (e) { out.push({ error: String(e && e.message || e).slice(0, 500), note: 'Stopped here; what is listed before this was done.' }); return out; });
  }
  function look() {
    if (busy) { again = true; return; }
    if (!window.eden || !window.__edenRole) return;
    busy = true; again = false; var had = false;
    rpc('connect_take', { p_plan: plan }).then(function (r) {
      var call = r && r[0]; if (!call) return; had = true; awake(true);
      return work(call).then(function (a) { return rpc('connect_done', { p_id: call.id, p_answer: a }); });
    }).catch(function (e) { console.error('EdenStardust connector', e); }).then(function () { awake(false); busy = false; if (had || again) look(); });
  }
  Promise.resolve(window.__edenNova).then(function (nova) {
    if (!nova) return;
    return sb.auth.getSession().then(function (r) {
      var s = r && r.data && r.data.session; if (!s) return;
      return sb.realtime.setAuth().then(function () {
        sb.channel('eden:' + s.user.id, { config: { private: true } }).on('broadcast', { event: 'call' }, function (m) { if (m && m.payload && m.payload.plan === plan) look(); })
          .subscribe(function (st) { if (st === 'SUBSCRIBED') look(); });   // also after a lost line: a call may be waiting
        (function start() { if (window.eden && window.__edenRole) look(); else realSet(start, 300); })();
        document.addEventListener('visibilitychange', function () { if (!document.hidden) look(); });
      });
    });
  }).catch(function () {});
})();
