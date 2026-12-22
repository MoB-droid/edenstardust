  // ---- AI commands (update 57, 22 Dec 2026): exact commands for the user's own AI (with a browser tool), instead of
  // dragging by screenshots. In the browser console / a page script: `await eden.help()`. Every command does the step,
  // waits until it is saved, presses Generate when the step left an overlap ("seated with"), and answers with a report.
  // Test field (update 61): switched on only for the test accounts (window.__edenTester, set by js/eden-shim.js).
  (function () {
    function cleanName(s) { return String(s || '').replace(/\s+\d+\s*$/, '').trim(); }
    function nameOf(t) {
      var n = cap(store.teams[t] || '').trim(); if (n) return n;
      var g = document.querySelector('#teams .team[data-t="' + t + '"]'), tx = g && g.querySelector('text:not(.short):not(.tname)');
      return cleanName(tx ? tx.textContent : 'T' + t);
    }
    function liveTeams() { return teamIds.filter(function (t) { return !store.deleted[t]; }); }
    function findTeam(q) {
      var w = String(q || '').trim().toLowerCase(); if (!w) throw new Error('Name a team.');
      var all = liveTeams(), hit = all.filter(function (t) { return nameOf(t).toLowerCase() === w; });
      if (!hit.length) hit = all.filter(function (t) { return nameOf(t).toLowerCase().indexOf(w) === 0; });
      if (!hit.length) hit = all.filter(function (t) { return nameOf(t).toLowerCase().indexOf(w) >= 0; });
      if (hit.length !== 1) throw new Error(hit.length ? 'More than one team matches "' + q + '": ' + hit.map(nameOf).join(', ') : 'No team "' + q + '". Teams: ' + all.map(nameOf).join(', '));
      return hit[0];
    }
    function desksOf(t) { return (CUR[t] || []).map(function (s) { return deskBy[s]; }).filter(Boolean); }
    function centre(ds) {
      if (!ds.length) return null;
      var c = ds.map(ctr); return { x: c.reduce(function (s, p) { return s + p.x; }, 0) / c.length, y: c.reduce(function (s, p) { return s + p.y; }, 0) / c.length };
    }
    function noteOf(t) { var sh = document.querySelector('#teams .team[data-t="' + t + '"] .short'); return sh ? sh.textContent.trim() : ''; }
    function report() {
      var txt = function (id) { var e = document.getElementById(id); return e ? +e.textContent || 0 : 0; };
      var teams = liveTeams().map(function (t) { return { team: nameOf(t), need: +((document.querySelector('.cnt[data-k="need"][data-id="' + t + '"]') || {}).textContent || 0), seated: (CUR[t] || []).length, note: noteOf(t) }; });
      return { seats: { total: txt('tottot'), used: txt('totused'), available: txt('totfree') }, teams: teams, problems: teams.filter(function (x) { return x.note; }).map(function (x) { return x.team + ': ' + x.note; }) };
    }
    function hasOverlap() { return liveTeams().some(function (t) { return /seated with/.test(noteOf(t)); }); }
    function saved() { return window.__edenFlush ? window.__edenFlush() : Promise.resolve(); }
    function settle(done, auto) {
      var before = done.before;
      return saved().then(function () {
        if (auto !== false && hasOverlap()) return generate().then(function (r) { r.did.unshift(done.did); r.generated = true; r.before = before; return r; });
        var r = report(); r.did = [done.did]; r.before = before; return r;
      });
    }
    // the same steps as dragging a marker by hand (endDrag), one undo step
    function dropAt(t, p) {
      var prev = moveOf(t), stp = [['moves', t, clone(prev)]].concat(captureKinds([t]));
      store.moves[t] = { x: p.x, y: p.y };
      if (store.assign[t]) { stp.push(['assign', t, clone(store.assign[t])]); delete store.assign[t]; writeAssign(t, null); }
      document.querySelectorAll('#srows tbody.grp[data-t="' + t + '"] tr.m').forEach(function (r) { if (store.pseat[r.dataset.s]) { stp.push(['pseat', r.dataset.s, store.pseat[r.dataset.s]]); writePseat(r.dataset.s, null); } });
      pushStep(stp);
      saveMove(t);
    }
    // the drop point next to a team: the middle of the free desks nearest to it, as many as the moving team needs
    function spotNear(t, by) {
      var theirs = desksOf(by); if (!theirs.length) throw new Error(nameOf(by) + ' has no desks yet.');
      // a team split over the floor: aim at its main group (the bench holding most of its desks), not a stray desk
      var cnt = {}; theirs.forEach(function (d) { var b = d.dataset.bench; cnt[b] = (cnt[b] || 0) + 1; });
      var main = Object.keys(cnt).sort(function (a, b) { return cnt[b] - cnt[a]; })[0], mc = centre(theirs.filter(function (d) { return d.dataset.bench === main; }));
      theirs = theirs.filter(function (d) { var p = ctr(d); return Math.hypot(p.x - mc.x, p.y - mc.y) <= 900; });   // about 9 m round it
      var mine = {}; (CUR[t] || []).forEach(function (s) { mine[s] = 1; });
      var held = {}; liveTeams().forEach(function (x) { if (x !== t) (CUR[x] || []).forEach(function (s) { held[s] = 1; }); });
      var pts = theirs.map(ctr), need = Math.max(1, (CUR[t] || []).length || +((document.querySelector('.cnt[data-k="need"][data-id="' + t + '"]') || {}).textContent || 1));
      var free = allDesks.filter(function (d) { return !held[d.dataset.s] && !store.gone[d.dataset.s]; }).map(function (d) {
        var c = ctr(d); return { d: d, dist: Math.min.apply(null, pts.map(function (p) { return Math.hypot(p.x - c.x, p.y - c.y); })) };
      }).sort(function (a, b) { return a.dist - b.dist; }).slice(0, need).map(function (o) { return o.d; });
      return centre(free.length ? free : theirs);
    }
    function before() { return report().seats; }
    function generate() {
      var b = before();
      return Promise.resolve(suggest()).then(saved).then(function () { var r = report(); r.did = ['Generate']; r.before = b; return r; });
    }
    var eden = {
      help: function () {
        return {
          commands: {
            'eden.report()': 'seats (total, used, available), every team (need, seated, note) and the problems',
            'eden.teams()': 'team names, as the commands take them',
            'eden.moveTeam(team, nextTo)': 'move a team next to another team; Generate runs by itself when it overlaps',
            'eden.moveTeamTo(team, x, y)': 'move a team to a point of the plan (plan units, as the desks)',
            'eden.swapTeams(a, b)': 'swap the places of two teams; Generate runs by itself when it overlaps',
            'eden.setTeamSize(team, n)': 'seats a team needs; Generate runs by itself when seats are short or overlap',
            'eden.generate()': 'press Generate (a new seating of every team)',
            'eden.undo()': 'undo the last change'
          },
          note: 'Every command waits until the change is saved and answers with eden.report() plus "did" and "before" (seats before). Pages showing the same plan update at once.'
        };
      },
      report: function () { return Promise.resolve(report()); },
      teams: function () { return Promise.resolve(liveTeams().map(nameOf)); },
      moveTeam: function (team, nextTo) {
        try {
          var t = findTeam(team), by = findTeam(nextTo), b = before();
          if (t === by) throw new Error('Pick two different teams.');
          dropAt(t, spotNear(t, by));
          return settle({ did: 'Moved ' + nameOf(t) + ' next to ' + nameOf(by), before: b });
        } catch (e) { return Promise.reject(e); }
      },
      moveTeamTo: function (team, x, y) {
        try { var t = findTeam(team), b = before(); dropAt(t, { x: +x, y: +y }); return settle({ did: 'Moved ' + nameOf(t) + ' to ' + Math.round(x) + ', ' + Math.round(y), before: b }); }
        catch (e) { return Promise.reject(e); }
      },
      swapTeams: function (a, c) {
        try {
          var ta = findTeam(a), tc = findTeam(c), b = before();
          var pa = centre(desksOf(ta)), pc = centre(desksOf(tc));
          if (!pa || !pc) throw new Error('Both teams need desks to swap.');
          dropAt(ta, pc); dropAt(tc, pa);
          return settle({ did: 'Swapped ' + nameOf(ta) + ' and ' + nameOf(tc), before: b });
        } catch (e) { return Promise.reject(e); }
      },
      setTeamSize: function (team, n) {
        try {
          var t = findTeam(team), b = before(), v = String(Math.round(+n));
          if (!/^[0-9]{1,3}$/.test(v)) throw new Error('The size must be a whole number.');
          save('need', t, v); paint(); relayout();
          return saved().then(function () {
            var short = /seats short/.test(noteOf(t));
            return settle({ did: 'Set ' + nameOf(t) + ' to ' + v, before: b }, true).then(function (r) {
              if (short && !r.generated) return generate().then(function (g) { g.did.unshift('Set ' + nameOf(t) + ' to ' + v); g.generated = true; g.before = b; return g; });
              return r;
            });
          });
        } catch (e) { return Promise.reject(e); }
      },
      generate: generate,
      undo: function () {
        var u = document.getElementById('undo'), b = before();
        if (!u || u.disabled) return Promise.reject(new Error('Nothing to undo.'));
        u.click();
        return saved().then(function () { var r = report(); r.did = ['Undo']; r.before = b; return r; });
      }
    };
    Promise.resolve(window.__edenTester).then(function (on) { if (on) window.eden = eden; }, function () {});
  })();
