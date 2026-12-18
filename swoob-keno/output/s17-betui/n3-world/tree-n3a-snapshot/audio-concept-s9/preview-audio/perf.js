/* SWOOB KENO S8 preview r9: the phone performance meter (docs/TELEFOONTEST-S9.md part B, HIT-RULES-D14 S8.45 / V64).
 * Presentation only, OFF by default: it exists only after ?perf=1 or the PERF button. While a step records, the block is
 * a pill over the HUD (never over tiles), and the per-frame work is one typed-array write: no DOM write per frame.
 * Per step: taps (tap -> first frame p50/p95), long tasks (count, max), frame time p50/p95, dropped frames (> 1.5 x the
 * normal frame time), refresh rate, duration; step 5 also the shot spacing. Every value names its method:
 *   tap  = EventTiming (Chrome: event start -> next paint) where the browser has it, else 'beeld' (first rAF after the tap)
 *   long = LongTasks (Chrome) where the browser has it, else 'beeldpauze' (a gap between frames > 50 ms)
 * Taps on the meter itself never count. The copy block is plain text (format from TELEFOONTEST-S9). */
(function () {
  'use strict';
  var PF = Object.freeze({ MAX_FRAMES: 20000, MAX_TAPS: 400, LONG_MS: 50, DROP_K: 1.5, ET_MIN: 16, VERSION: 'perf v1',
    STEPS: Object.freeze(['selecteren', 'tien boten', 'QUICK', 'CLEAR', 'trekking']) });
  var types = (window.PerformanceObserver && PerformanceObserver.supportedEntryTypes) || [];
  var HAS_LT = types.indexOf('longtask') >= 0, HAS_ET = types.indexOf('event') >= 0;
  var frames = new Float64Array(PF.MAX_FRAMES), nF = 0;
  var tapAt = new Float64Array(PF.MAX_TAPS), tapLat = new Float64Array(PF.MAX_TAPS), nT = 0, tapPend = 0;
  var longs = [], et = [], shots = [], rec = null, raf = 0, results = { 1: {}, 2: {} }, box = null, $ = function (id) { return document.getElementById(id); };

  // ---- recording (no DOM writes in here) ----
  function loop() {
    if (!rec) return;
    var t = performance.now();
    if (nF < PF.MAX_FRAMES) frames[nF++] = t;
    while (tapPend < nT) { tapLat[tapPend] = t - tapAt[tapPend]; tapPend++; }   // first frame after each tap ('beeld')
    raf = requestAnimationFrame(loop);
  }
  function onTap(e) {
    if (!rec || nT >= PF.MAX_TAPS || (box && box.contains(e.target))) return;
    tapAt[nT++] = e.timeStamp;
  }
  // r11: the observers and the capture-phase pointerdown listener exist only while the meter is open (install on open,
  // uninstall on close), so a closed meter costs nothing
  var obsLT = null, obsET = null;
  function install() {
    if (HAS_LT && !obsLT) { obsLT = new PerformanceObserver(function (l) { if (rec) l.getEntries().forEach(function (e) { longs.push(e.duration); }); }); obsLT.observe({ type: 'longtask', buffered: false }); }
    if (HAS_ET && !obsET) {
      obsET = new PerformanceObserver(function (l) {
        if (!rec) return;
        l.getEntries().forEach(function (e) { if (e.name === 'pointerdown' && !(box && e.target && box.contains(e.target))) et.push({ t: e.startTime, d: e.duration }); });
      });
      obsET.observe({ type: 'event', durationThreshold: PF.ET_MIN, buffered: false });
    }
    document.addEventListener('pointerdown', onTap, { capture: true, passive: true });
  }
  function uninstall() {
    if (obsLT) { obsLT.disconnect(); obsLT = null; }
    if (obsET) { obsET.disconnect(); obsET = null; }
    document.removeEventListener('pointerdown', onTap, { capture: true });
  }
  var prevHook = window.__s8Perf;
  window.__s8Perf = function (kind, data) { if (rec && kind === 'shot') shots.push(data.start); if (prevHook) prevHook(kind, data); };

  function start(step) {
    nF = 0; nT = 0; tapPend = 0; longs = []; et = []; shots = [];
    rec = { step: step, run: +$('pf-run').value, t0: performance.now() };
    box.classList.add('rec'); $('pf-pill').textContent = 'OPNAME RUN ' + rec.run + ' · STAP ' + (step + 1) + ' ' + PF.STEPS[step];
    raf = requestAnimationFrame(loop);
  }
  function stop() {
    if (!rec) return;
    cancelAnimationFrame(raf);
    var r = rec; rec = null; r.t1 = performance.now();
    results[r.run][r.step] = summarise(r);
    box.classList.remove('rec');
    render();
  }

  // ---- summary ----
  function pct(a, p) { if (!a.length) return null; var s = a.slice().sort(function (x, y) { return x - y; }); return s[Math.min(s.length - 1, Math.max(0, Math.ceil(p / 100 * s.length) - 1))]; }
  function r1(x) { return x == null ? '-' : (Math.round(x * 10) / 10).toString(); }
  function summarise(r) {
    var d = []; for (var i = 1; i < nF; i++) d.push(frames[i] - frames[i - 1]);
    var med = pct(d, 50), drop = med ? d.filter(function (x) { return x > PF.DROP_K * med; }).length : 0;
    var hz = med ? Math.round(1000 / med) : null;
    var lt = HAS_LT ? longs.slice() : d.filter(function (x) { return x > PF.LONG_MS; });
    var beeld = Array.prototype.slice.call(tapLat, 0, tapPend), tapsET = [], etHits = 0;
    for (var k = 0; k < nT; k++) {                          // per tap: its EventTiming entry if one exists (>= 16 ms), else the 'beeld' value
      var m = et.filter(function (e) { return Math.abs(e.t - tapAt[k]) < 1; })[0];
      if (m) { tapsET.push(m.d); etHits++; } else if (k < tapPend) tapsET.push(beeld[k]);
    }
    var tap = HAS_ET ? tapsET : beeld, gaps = [];
    for (var s = 1; s < shots.length; s++) gaps.push(shots[s] - shots[s - 1]);
    return {
      step: r.step, dur: (r.t1 - r.t0) / 1000, taps: nT, tapP50: pct(tap, 50), tapP95: pct(tap, 95), tapMethod: HAS_ET ? 'EventTiming ' + etHits + '/' + nT + (etHits < nT ? ' (rest beeld, < 16 ms)' : '') : 'beeld',
      longN: lt.length, longMax: lt.length ? Math.max.apply(null, lt) : 0, longMethod: HAS_LT ? 'LongTasks' : 'beeldpauze',
      ftP50: pct(d, 50), ftP95: pct(d, 95), dropN: drop, dropPct: d.length ? drop / d.length * 100 : 0, hz: hz, frames: nF,
      shots: shots.length, shotMin: gaps.length ? Math.min.apply(null, gaps) : null, shotMed: pct(gaps, 50), full: nF >= PF.MAX_FRAMES
    };
  }
  function device() {
    return { dev: $('pf-dev').value.trim() || '…', br: $('pf-br').value.trim() || '…', save: $('pf-save').value, bat: $('pf-bat').value.trim() || '…' };
  }
  function text(run) {
    var R = results[run], v = device(), hz = null, S8 = window.S8 || {};
    Object.keys(R).forEach(function (k) { if (R[k].hz) hz = Math.max(hz || 0, R[k].hz); });
    var out = ['TELEFOONTEST-S9 ' + PF.VERSION + ' · run ' + run,
      'toestel: ' + v.dev + ' | browser: ' + v.br + ' | besparing uit: ' + v.save + ' | lading: ' + v.bat + '% | scherm ' + innerWidth + 'x' + innerHeight + ' @' + (+devicePixelRatio.toFixed(3)) + 'x ' + (hz ? hz + 'Hz' : '?Hz') +
      ' | tegels ' + (S8.tiles ? S8.tiles() : '?') + ' | turbo uit (preview heeft geen turbo) | RM ' + (S8.reduced ? 'aan' : 'uit')];
    PF.STEPS.forEach(function (name, i) {
      var s = R[i];
      if (!s) { out.push('stap' + (i + 1) + ' ' + name + ': niet gemeten'); return; }
      var line = 'stap' + (i + 1) + ' ' + name + ': tik n' + s.taps + ' p50 ' + r1(s.tapP50) + ' p95 ' + r1(s.tapP95) + ' | lang n' + s.longN + ' max ' + r1(s.longMax) +
        ' | beeld p50 ' + r1(s.ftP50) + ' p95 ' + r1(s.ftP95) + ' | gemist ' + s.dropN + ' (' + r1(s.dropPct) + '%) | ' + r1(s.dur) + 's' + (s.hz ? ' ' + s.hz + 'Hz' : '') + (s.full ? ' | BUFFER VOL' : '');
      if (i === 4) line += ' | schoten ' + s.shots + ' afstand min ' + r1(s.shotMin) + ' med ' + r1(s.shotMed);
      out.push(line);
    });
    var any = R[0] || R[1] || R[2] || R[3] || R[4];
    out.push('methode: tik=' + (any ? any.tapMethod : (HAS_ET ? 'EventTiming' : 'beeld')) + ' · lang=' + (HAS_LT ? 'LongTasks' : 'beeldpauze') + ' · gemist = beeldtijd > 1.5 x mediaan');
    out.push('ua: ' + navigator.userAgent);
    return out.join('\n');
  }
  function render() { $('pf-out').textContent = [text(1), '', text(2)].join('\n'); }
  function copy() {
    var t = [text(1), '', text(2)].join('\n'), msg = $('pf-msg');
    var fallback = function () {
      var ta = document.createElement('textarea'); ta.value = t; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select();
      var ok = false; try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      ta.remove();
      if (ok) msg.textContent = 'gekopieerd';
      else { var rg = document.createRange(); rg.selectNodeContents($('pf-out')); var sel = getSelection(); sel.removeAllRanges(); sel.addRange(rg); msg.textContent = 'kopiëren lukt niet: tekst is geselecteerd, of maak een schermafbeelding'; }
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(function () { msg.textContent = 'gekopieerd'; }, fallback); else fallback();
  }
  function browserGuess() {
    var ua = navigator.userAgent, m;
    if ((m = ua.match(/(EdgA?|Edg)\/([\d.]+)/))) return 'Edge ' + m[2];
    if ((m = ua.match(/SamsungBrowser\/([\d.]+)/))) return 'Samsung Internet ' + m[1];
    if ((m = ua.match(/(?:Chrome|CriOS)\/([\d.]+)/))) return 'Chrome ' + m[1];
    if ((m = ua.match(/(?:Firefox|FxiOS)\/([\d.]+)/))) return 'Firefox ' + m[1];
    if ((m = ua.match(/Version\/([\d.]+).*Safari/))) return 'Safari ' + m[1];
    return '';
  }

  // ---- UI ----
  function build() {
    box = document.createElement('div'); box.id = 'perf'; box.className = 'perf'; box.hidden = true; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Perf-meter');
    var steps = PF.STEPS.map(function (n, i) { return '<button class="pbtn go" type="button" data-step="' + i + '">START STAP ' + (i + 1) + '</button>'; }).join('');
    box.innerHTML = '<div class="pill"><span class="dot"></span><b id="pf-pill"></b><button class="pbtn go" type="button" id="pf-stop">STOP</button></div>' +
      '<div class="full"><h3>PERF · TELEFOONTEST-S9 deel B</h3>' +
      '<div class="row"><input type="text" id="pf-dev" class="wide" placeholder="toestel (model)"><input type="text" id="pf-br" class="wide" placeholder="browser + versie (controleer)"></div>' +
      '<div class="row"><label>besparing uit <select id="pf-save"><option>?</option><option>ja</option><option>nee</option></select></label>' +
      '<label>lading <input type="text" id="pf-bat" size="3" inputmode="numeric">%</label><label>run <select id="pf-run"><option>1</option><option>2</option></select></label></div>' +
      '<div class="row">' + steps + '</div>' +
      '<div class="row"><button class="pbtn" type="button" id="pf-copy">KOPIEER RESULTAAT</button><button class="pbtn" type="button" id="pf-close">SLUIT</button><span id="pf-msg"></span></div>' +
      '<pre id="pf-out"></pre></div>';
    document.body.appendChild(box);
    $('pf-br').value = browserGuess();
    box.querySelectorAll('[data-step]').forEach(function (b) { b.addEventListener('click', function () { $('pf-close').blur(); start(+b.dataset.step); }); });
    $('pf-stop').addEventListener('click', stop);
    $('pf-copy').addEventListener('click', copy);
    $('pf-close').addEventListener('click', close);
    ['pf-dev', 'pf-br', 'pf-save', 'pf-bat'].forEach(function (id) { $(id).addEventListener('change', render); });
    render();
  }
  function open() { if (!box) build(); install(); box.hidden = false; render(); }
  function close() { stop(); uninstall(); if (box) box.hidden = true; }
  var btn = $('perfbtn'); if (btn) btn.addEventListener('click', function () { if (box && !box.hidden) close(); else open(); });
  if (new URLSearchParams(location.search).get('perf') === '1') open();
  window.S8perf = { open: open, close: close, installed: function () { return { longtask: !!obsLT, eventTiming: !!obsET }; }, start: start, stop: stop, text: text, results: function () { return results; }, support: { longtask: HAS_LT, eventTiming: HAS_ET }, PF: PF };
})();
