// ---- Working indicator (the user 6 Dec 2026): while the server works (reading a layout or a program, arranging the
// seats) a small card shows the logo, its wings beating and its stars twinkling, with what is being done.
// window.__busy(label) shows it and returns end(); it appears only after 300 ms, so quick answers do not flash.
window.__busy = (function () {
  var jobs = [], el = null, timer = null;
  function make() {
    el = document.createElement('div'); el.className = 'busy'; el.hidden = true; el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite');
    el.innerHTML = '<div class="busy-logo" aria-hidden="true">'
      + ['base', 'wing-l', 'wing-r', 'star-0', 'star-1', 'star-2', 'star-3', 'star-4'].map(function (k) { return '<img class="' + k + '" src="loader/' + k + '.png" alt="">'; }).join('')
      + '</div><div class="busy-text"></div>';
    document.body.appendChild(el);
  }
  function paint() {
    if (!jobs.length) { clearTimeout(timer); timer = null; if (el) el.hidden = true; return; }
    if (!el) make();
    el.querySelector('.busy-text').textContent = jobs[jobs.length - 1];
    if (el.hidden !== false && !timer) timer = setTimeout(function () { timer = null; if (jobs.length) el.hidden = false; }, 300);
  }
  return function (label) {
    var job = label || 'Working…', done = false; jobs.push(job); paint();
    return function () { if (done) return; done = true; jobs.splice(jobs.indexOf(job), 1); paint(); };
  };
})();
// the label for a call to the server
function busyLabel(op) { return op === 'suggest' ? 'Arranging seats…' : op === 'program' ? 'Reading the program…' : 'Reading the layout…'; }
// a promise that shows the indicator until it settles
function busyWhile(label, p) { var end = window.__busy(label); return p.then(function (v) { end(); return v; }, function (e) { end(); throw e; }); }
