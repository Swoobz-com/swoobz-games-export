/* SWOOB KENO S9 · AUDIO CONCEPT hooks for the preview-audio COPY. The copied preview JS is byte-identical to preview-s8.
 * Nothing here writes to, awaits or delays the preview: it only observes (tap listeners, a MutationObserver on the board,
 * a wrapper around the public S8rig.fire, the existing __s8Event bus) and asks S9A to schedule. Timings: CUES.md. */
(function () {
  'use strict';
  var A = window.S9A; if (!A) return;
  var board = document.getElementById('board');
  function cellOf(el) { return el && el.closest ? el.closest('.cell') : null; }
  function animTagged(el, tag) { if (!el) return null; var l = el.getAnimations(); for (var i = 0; i < l.length; i++) if (l[i]._tag === tag) return l[i]; return null; }
  function lastBeat(c) { return c && c._beat && c._beat.length ? c._beat[c._beat.length - 1] : null; }
  function at(t, play) { try { A.anchor(t); play(); } catch (e) { (window.__s9AudioLog || []).push({ error: String(e) }); } }
  function onStart(anim, play) {                        // anchor on the animation's real timeline start (exact incl. QUICK late)
    anim.ready.then(function () { at(anim.startTime != null ? anim.startTime : performance.now(), play); }, function () {});
  }

  // C01 PRESS: a tap that really changed the tile (aria-pressed before vs after the cell's own listener, preview.js:396-402)
  var before = null;
  function cap(e) { var c = cellOf(e.target); before = c ? { c: c, p: c.getAttribute('aria-pressed') } : null; }
  function bub(e) { if (!before) return; var b = before; before = null; if (e.type === 'click' && e.detail !== 0) return;
    if (b.c.getAttribute('aria-pressed') !== b.p) at(performance.now(), A.playPress); }
  window.addEventListener('pointerdown', cap, true); window.addEventListener('pointerdown', bub, false);
  window.addEventListener('click', function (e) { if (e.detail === 0) cap(e); }, true); window.addEventListener('click', bub, false);

  // C02 / C03 / P-UNPICK: the 'picked' class change + the kit's tagged animation = a real beat (startPick / unpick)
  new MutationObserver(function (list) {
    list.forEach(function (m) {
      var c = m.target; if (!c.classList || !c.classList.contains('cell')) return;
      var was = / picked /.test(' ' + (m.oldValue || '') + ' '), is = c.classList.contains('picked');
      if (was === is) return;
      if (is) { var brk = animTagged(c.querySelector('.brk .strip'), 'brk');     // none: RM pick, placeBoat, RUSTIG conversion = silent
        if (brk) onStart(brk, function () { A.playRaftBreak(); }), onStart(brk, function () { A.playBoatLand(); }); }
      else { var sink = animTagged(c.querySelector('.bB .bdrop'), 'sink');       // none: RM unpick = silent (the tap still ticks)
        if (sink) at(performance.now(), A.playUnpick); }   // offset 0: anchor now (the beat starts on the next frame)
    });
  }).observe(board, { subtree: true, attributes: true, attributeFilter: ['class'], attributeOldValue: true });

  // C04 CANNON: rig.fire is called 60 ms before start (draw.js:273-277) -> exact look-ahead; also called in RM (the rig returns)
  var lastFire = -1e9;
  if (window.S8rig && window.S8rig.fire) {
    var fire0 = window.S8rig.fire;
    window.S8rig.fire = function (gun, fireAt) { lastFire = fireAt; at(fireAt, A.playCannon); return fire0.apply(this, arguments); };
  }
  // the draw's own event bus (draw.js:52); any earlier listener is kept
  var prev = window.__s8Event;
  window.__s8Event = function (kind, d) {
    try {
      if (kind === 'commit') A.commit();
      else if (kind === 'shot') {
        if (Math.abs(d.start - lastFire) > 1) at(d.start, A.playCannon);                                  // fallback: rig not ready
        // impact: pre-scheduled at the landing L = start + FLIGHT (draw.js:13, :282), so output latency is covered. Hit = the tile
        // is picked (the same read draw.js makes at receipt, draw.js:260; picks are locked during the draw, draw.js:250)
        var sc = window.S8.cells[d.n], L = d.start + window.S8draw.D.FLIGHT / window.S8.rate();
        at(L, window.S8.isPicked(sc) ? A.playBoatHit : A.playDrawnSplash);
      }
      else if (kind === 'hit') {
        var c = window.S8 && window.S8.cells[d.n], a = lastBeat(c);
        { if (a) { onStart(a, A.playChestSurface); onStart(a, A.playBoatSink); } else { at(performance.now(), A.playChestSurface); at(performance.now(), A.playBoatSink); } }
      }
      else if (kind === 'lid') {                        // anchor on the lid animation's real start (startTime + delay), not on draw.js 'at'
        var lc = window.S8 && window.S8.cells[d.n], el = lc && lc.querySelector(d.rm ? '.lid2' : '.lid .strip');
        var la = el ? el.getAnimations().slice(-1)[0] : null;
        var go2 = function (t) { at(t, A.playLidHinge); at(t, A.playCoinJingle); };        // jingle: once per round (engine)
        if (la) la.ready.then(function () { go2(la.startTime + la.effect.getTiming().delay / la.playbackRate); }, function () {}); else go2(d.at);
      }
      else if (kind === 'rearm') A.rearm();
    } catch (e) { (window.__s9AudioLog || []).push({ error: String(e) }); }
    if (prev) prev(kind, d);
  };

  // ---- sound panel (fixed, outside the layout; the preview measures .top / .bar only) ----
  var p = document.createElement('div'); p.className = 's9-panel'; p.setAttribute('aria-label', 'Geluid (AUDIO CONCEPT)');
  p.innerHTML = '<button class="s9-tog" type="button" aria-expanded="false">GELUID</button><div class="s9-body" hidden>' +
    '<div class="s9-tag">AUDIO CONCEPT · niet beluisterd</div>' +
    '<div class="s9-ab"><span>Muziek</span><button type="button" data-tr="A">A · haven</button><button type="button" data-tr="B">B · avontuur</button></div>' +
    ['music:Muziek', 'amb:Sfeer', 'sfx:Effecten'].map(function (s) { var k = s.split(':'); return '<label class="s9-row"><span>' + k[1] + '</span><input type="range" min="0" max="1" step="0.01" data-bus="' + k[0] + '"><button type="button" data-mute="' + k[0] + '">aan</button></label>'; }).join('') +
    '<label class="s9-row"><span>Alles</span><button type="button" data-mute="master">aan</button><em class="s9-st"></em></label></div>';
  var css = document.createElement('style');
  css.textContent = '.s9-panel{position:fixed;left:8px;top:64px;z-index:99;font:12px/1.3 system-ui,sans-serif;color:#fff}' +
    '.s9-tog,.s9-panel button{background:#2b1a0e;color:#fff;border:1px solid #c9a36a;border-radius:6px;padding:4px 8px;cursor:pointer}' +
    '.s9-body{margin-top:4px;background:rgba(30,18,8,.92);border:1px solid #c9a36a;border-radius:8px;padding:8px;width:230px}' +
    '.s9-tag{color:#ffd27a;font-weight:700;margin-bottom:6px}.s9-row{display:flex;gap:6px;align-items:center;margin:4px 0}.s9-row span{width:58px}' +
    '.s9-row input{flex:1}.s9-ab{display:flex;gap:4px;align-items:center}.s9-ab span{width:58px}.s9-panel button[aria-pressed=true]{background:#8a5a1c}.s9-st{opacity:.7}';
  document.head.appendChild(css); document.body.appendChild(p);
  var body = p.querySelector('.s9-body');
  p.querySelector('.s9-tog').addEventListener('click', function () { body.hidden = !body.hidden; this.setAttribute('aria-expanded', String(!body.hidden)); });
  p.querySelectorAll('input[data-bus]').forEach(function (i) { i.addEventListener('input', function () { A.setVol(i.dataset.bus, i.value); }); });
  p.querySelectorAll('button[data-mute]').forEach(function (b) { b.addEventListener('click', function () { var s = A.state().set[b.dataset.mute]; A.setMute(b.dataset.mute, !s.muted); }); });
  p.querySelectorAll('button[data-tr]').forEach(function (b) { b.addEventListener('click', function () { A.setTrack(b.dataset.tr); }); });
  A.onChange(function (st) {
    p.querySelectorAll('input[data-bus]').forEach(function (i) { i.value = st.set[i.dataset.bus].vol; });
    p.querySelectorAll('button[data-mute]').forEach(function (b) { var m = st.set[b.dataset.mute].muted; b.textContent = m ? 'uit' : 'aan'; b.setAttribute('aria-pressed', String(m)); });
    p.querySelectorAll('button[data-tr]').forEach(function (b) { b.setAttribute('aria-pressed', String(st.set.music.track === b.dataset.tr)); });
    p.querySelector('.s9-st').textContent = st.ctx === 'none' ? 'start na eerste tik' : st.ctx;
  });
})();
