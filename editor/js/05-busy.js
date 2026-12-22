// ---- Working indicator (the user 6 Dec 2026): while the server works (reading a layout or a program, arranging the
// seats) a small card shows the logo, its wings beating and its stars twinkling, with what is being done.
// window.__busy(label) shows it and returns end().
window.__busy = (function () {
  var jobs = [], el = null, timer = null;
  function make() {
    el = document.createElement('div'); el.className = 'busy'; el.hidden = true; el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite');
    el.innerHTML = '<div class="busy-logo" aria-hidden="true">'
      + ['base', 'wing-l', 'wing-r', 'star-0', 'star-1', 'star-2', 'star-3', 'star-4'].map(function (k) { return '<img class="' + k + '" src="loader/' + k + '.png" alt="">'; }).join('')
      + '</div><div class="busy-text"></div>';
    document.body.appendChild(el);
  }
  // centred on the layout panel's visible part (the user 6 Dec 2026), not on the whole window
  function place() {
    var p = document.getElementById('plan'), box = document.getElementById('wrap') || p;
    var r = box ? box.getBoundingClientRect() : null;
    if (!r || !r.width || !r.height) { el.style.left = ''; el.style.top = ''; return; }
    var x0 = Math.max(r.left, 0), x1 = Math.min(r.right, innerWidth), y0 = Math.max(r.top, 0), y1 = Math.min(r.bottom, innerHeight);
    if (x1 <= x0 || y1 <= y0) { el.style.left = ''; el.style.top = ''; return; }
    el.style.left = (x0 + x1) / 2 + 'px'; el.style.top = (y0 + y1) / 2 + 'px';
  }
  function paint() {
    // shown at once and kept until the last job ends (the user 6 Dec 2026): a short wait before hiding joins jobs that
    // follow each other (reading the program, then arranging the seats) into one showing, with no gap
    clearTimeout(timer); timer = null;
    if (!jobs.length) { timer = setTimeout(function () { timer = null; if (!jobs.length && el) el.hidden = true; }, 400); return; }
    if (!el) make();
    el.querySelector('.busy-text').textContent = jobs[jobs.length - 1];
    if (el.hidden !== false) { place(); el.hidden = false; }
  }
  return function (label) {
    var job = label || 'Working…', done = false; jobs.push(job); paint();
    return function () { if (done) return; done = true; jobs.splice(jobs.indexOf(job), 1); paint(); };
  };
})();
// the label for a call to the server
function busyLabel(op) { return op === 'suggest' || op === 'pairs' ? 'Arranging seats…' : op === 'program' ? 'Reading the program…' : 'Reading the layout…'; }
// a promise that shows the indicator until it settles
function busyWhile(label, p) { var end = window.__busy(label); return p.then(function (v) { end(); return v; }, function (e) { end(); throw e; }); }
