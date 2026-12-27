/* Marks the leading score in live scoring so it can be shown with weight and an arrow, not color alone.
   Only adds classes (gp-lead, gp-trail, gp-final); all styling is in gp-<league>.css. */
(function () {
  function num(el) { var t = (el && el.textContent || '').replace(/[^0-9.\-]/g, ''); return t === '' ? NaN : parseFloat(t); }
  function set(el, name, on) { if (el.classList.contains(name) !== on) el.classList.toggle(name, on); }
  function pair(a, b, over) {
    if (!a || !b) return;
    var x = num(a), y = num(b), ok = !isNaN(x) && !isNaN(y) && x !== y;
    [[a, x > y], [b, y > x]].forEach(function (p) {
      set(p[0], 'gp-lead', ok && p[1]); set(p[0], 'gp-trail', ok && !p[1]); set(p[0], 'gp-final', ok && p[1] && over);
    });
  }
  function run() {
    document.querySelectorAll('.matchup-box-scroll').forEach(function (m) {
      var s = m.querySelectorAll('.franchise-score-scroll');
      if (s.length === 2 && !m.matches('.bye-matchup')) pair(s[0], s[1], m.classList.contains('matchupIsOver'));
    });
    document.querySelectorAll('#LSscoringBox .matchup-box.head-to-head').forEach(function (m) {
      var s = m.querySelectorAll('div.franchise-score');
      if (s.length === 2) pair(s[0], s[1], m.classList.contains('matchupIsOver'));
    });
    document.querySelectorAll('.MFLGameTable').forEach(function (m) {
      var s = m.querySelectorAll('.MFLLiveScore');
      if (s.length === 2) pair(s[0], s[1], /final/i.test(m.textContent));
    });
  }
  var queued = false;
  function queue() { if (queued) return; queued = true; setTimeout(function () { queued = false; run(); }, 150); }
  function start() { run(); new MutationObserver(queue).observe(document.body, { childList: true, subtree: true, characterData: true }); }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();
