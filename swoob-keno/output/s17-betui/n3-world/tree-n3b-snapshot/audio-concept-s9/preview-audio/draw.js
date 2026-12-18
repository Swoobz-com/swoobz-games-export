/* SWOOB KENO S8 preview: ONE complete example draw (S8.29 queue, S8.5 hit, S8.6 drawn raft, S8.19 reset).
 * Receipt (data) and presentation are separate: receipt appends each result to the round record and pushes a frozen
 * COPY onto the presentation queue. Presentation never writes the record, never reorders, drops or invents an entry.
 * start_1 = max(commit + FIRST, receive_1); start_k = max(start_(k-1) + step, receive_k); step = max(cadence, 150),
 * frozen at commit. No catch-up. The round re-arms only after the queue has drained and the settle has played.
 * Presentation only: nothing here reads a wager, balance or payout (there is none in the preview).
 * Art: v4 boat_wreck_strip + chest_* (real Tripo chest; its gold heap is procedural = TEMPORARY), coin spray = TEMPORARY r3. */
(function () {
  'use strict';
  var S8 = window.S8;
  var TEMP_COINS = '../art/r3/deck/chest_coins.png';                         // TEMPORARY coin spray (no v4 coins yet)
  var D = Object.freeze({
    FIRST: 60, CADENCE: 340, FLOOR: 150, FLIGHT: 320, APEX: 0.22,       // §2 rows 2-4, S8.29 floor
    FLASH: 42, HIT_STOP: 60, WRECK_AT: 60, WRECK: 150, CHEST_AT: 110, CHEST_UP: 240, CHEST_SET: 330,   // S8.5 (normal)
    RING_IN: 120,                                                       // S8.6 drawn raft
    SETTLE_POINT: 330, SETTLE_GAP: 200,                                 // §2 row 7
    CEREMONY_STOP: 80, LID: 180, LID_STAGGER: 70, COINS_AT: 180, COIN_FLIGHT: 440,   // §2 row 8 (win settle)
    RESET_CHEST: 120, RESET_BOAT_AT: 40, RESET_BOAT: 120, RESET_FOAM_AT: 120, RESET_FOAM: 40,  // S8.19 RESET
    REARM_TAIL: 32,   // r12 (V62): re-arm = ceremony end (settle anchor when no win) + this tail in BOTH modes; normal mode also waits for any later effect (max). 32 = the normal effect drain (finish promises + rig idle poll) measured 25-39 ms at 60 Hz
    CHEST_DEPTH_S: 84, BOAT_FADE_IN: 60, SWAP_FADE: 33   // spec says +45 % S; the v4 chest is 81 % S tall, so 84 % S is the depth that is really below the WL clip
  });
  // r9 · REDUCED MOTION landing beat (HIT-RULES-D14 S8.42), module-const, t from the landing L = start + FLIGHT.
  // The SAME beat for a hit and for a drawn number that was not picked; only the swap row shows the outcome.
  // highlight 0 -> peak over HL_IN (ease-out), held, peak -> 0 from SWAP_AT + SWAP over HL_OUT; swap = opacity only.
  // Turbo column = the game's table; the preview has no turbo mode, so TURBO stays false (not exercised here).
  var RMT = Object.freeze({
    normal: Object.freeze({ HL_IN: 100, SWAP_AT: 60, SWAP: 120, HL_OUT: 120, MISS_BEAT: 300 }),   // --rm-hl-in-ms, --rm-swap-at-ms, --rm-swap-ms, --rm-hl-out-ms, --miss-beat-ms
    turbo: Object.freeze({ HL_IN: 60, SWAP_AT: 40, SWAP: 80, HL_OUT: 60, MISS_BEAT: 180 }),
    HL_PEAK: 0.24, HL2_PEAK: 0.18, RING: 0.7, SHADOW: 0.6, TURBO: false   // r12: ONE peak per glow for every tile (RG-C5); water glow on the water, object glow clipped to the tile's own art, max pixel dY <= 0.09 on all 40 tiles x 6 layouts (_s9-rm-check.mjs)
  });
  function rmt() { return RMT.TURBO ? RMT.turbo : RMT.normal; }
  // the real game draws DRAW_COUNT = 10 of BOARD_SIZE = 40 (js/math.js, read only). The preview's demo draw is a fixed seed
  // through a Fisher-Yates shuffle (NOT the game's provably-fair derivation): seed 43 -> 15,14,4,10,13,38,1,19,31,33,
  // which hits 14, 38 and 33 of the flow's picks (14, 20, 27, 33, 38).
  function demoDraw(seed, pool, count) {
    var a = seed | 0, r = function () { a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    var p = []; for (var i = 1; i <= pool; i++) p.push(i);
    for (var k = pool - 1; k > 0; k--) { var j = Math.floor(r() * (k + 1)), t = p[k]; p[k] = p[j]; p[j] = t; }
    return p.slice(0, count);
  }
  var DEMO = Object.freeze({
    SEED: 43, COUNT: 10,
    DRAW_24: [14, 5, 20, 9, 23, 3, 17, 11, 8, 24],   // the 24-tile motion preview: a fixed list (hits 14 and 20 of the flow)
    DRAW_40: demoDraw(43, 40, 10),                   // the real board: 10 of 40 like the game (DRAW_COUNT), fixed demo seed
    SETTLE_WIN: true                              // TEMPORARY: the preview has no paytable; the real gate is payout >= wager
  });
  var state = 'ARMED', record = [], log = [], heldFlag = false, hitCells = [];

  function rate() { return S8.rate(); }
  function now() { return performance.now(); }
  function waitUntil(t) { return new Promise(function (r) { setTimeout(r, Math.max(0, t - now())); }); }
  function event(kind, data) { if (window.__s8Event) window.__s8Event(kind, data); if (window.__s8Perf) window.__s8Perf(kind, data); }   // probes + the r9 perf meter
  // lock = a transparent veil over the board (blocks taps AND hover, I4 / S8.30). No class on an ancestor: toggling one
  // made every tile restyle (traced: 40 ms style pass at 4x CPU at commit and re-arm).
  function lock(on) { var v = document.getElementById('veil'); v.style.display = on ? 'block' : 'none'; S8.locked = on; S8.setButtons(on); }
  function visible() { return document.hidden ? new Promise(function (r) { document.addEventListener('visibilitychange', function f() { if (!document.hidden) { document.removeEventListener('visibilitychange', f); r(); } }); }) : Promise.resolve(); }

  // ---- shell: a compositor transform along the §2 parabola, launch = the live mouth bone ----
  function flyShell(from, to, dur) {
    if (S8.reduced) return;
    var el = document.createElement('div');
    el.className = 'shell';
    el.style.left = from.x + 'px'; el.style.top = from.y + 'px';
    document.getElementById('fx').appendChild(el);
    var dx = to.x - from.x, dy = to.y - from.y, apex = Math.hypot(dx, dy) * D.APEX, kf = [];
    for (var i = 0; i <= 12; i++) { var t = i / 12; kf.push({ transform: 'translate(' + (dx * t).toFixed(2) + 'px,' + (dy * t - 4 * apex * t * (1 - t)).toFixed(2) + 'px) rotate(' + (180 * t) + 'deg)', offset: t }); }
    var a = el.animate(kf, { duration: dur, easing: 'linear' });
    a.playbackRate = rate();
    a.finished.then(function () { el.remove(); }, function () { el.remove(); });
  }
  function centre(cell) { var r = cell.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }

  // ---- HIT (S8.5 normal column): flash, impact rig, hit-stop 60, wreck strip 60-210, chest rises 110-330, then floats ----
  function hit(c) {
    if (S8.reduced) { landRM(c, true); return; }
    window.S8rig && window.S8rig.impact(c, 'HIT');
    c.classList.add('hit');
    var fl = document.createElement('div'); fl.className = 'hitflash'; c.appendChild(fl);
    var fa = fl.animate([{ opacity: 1 }, { opacity: 1 }], { duration: D.FLASH }); fa.playbackRate = rate();
    fa.finished.then(function () { fl.remove(); }, function () { fl.remove(); });
    // hit-stop: the boat freezes in its CURRENT float pose. That pose is read once here and carried into the wreck: the hull
    // wrapper (which also holds the wreck strip) keeps it through the 60 ms hit-stop and eases it to rest over the wreck beat;
    // hull + rig cross-fade into wreck f0 (= boat_rig over boat_hull) over 60-93, which also hides the rig's <= ~1 deg lag
    var hf = c._q('.bB .hf'), rf = c._q('.bB .rf'), Mh = getComputedStyle(hf).transform, Mr = getComputedStyle(rf).transform;
    c._boat.forEach(function (a) { if (a.effect && (a.effect.target === hf || a.effect.target === rf)) a.cancel(); else a.pause(); });
    setTimeout(function () { S8.stopBoat(c); }, (D.WRECK_AT + D.WRECK) / rate());
    var W = D.WRECK_AT + D.WRECK, k60 = D.WRECK_AT / W, k93 = (D.WRECK_AT + D.SWAP_FADE) / W;
    if (Mh === 'none') Mh = 'matrix(1, 0, 0, 1, 0, 0)'; if (Mr === 'none') Mr = 'matrix(1, 0, 0, 1, 0, 0)';
    S8.run(c, hf, [{ transform: Mh }, { transform: Mh, offset: k60, easing: S8.EASE.ease }, { transform: 'matrix(1, 0, 0, 1, 0, 0)' }], { duration: W });
    S8.run(c, rf, [{ transform: Mr }, { transform: Mr }], { duration: W });
    S8.run(c, c._q('.bB'), [{ opacity: 1 }, { opacity: 1 }], { duration: W });
    [c._q('.hull'), rf].forEach(function (el) { S8.run(c, el, [{ opacity: 1 }, { opacity: 1, offset: k60 }, { opacity: 0, offset: k93 }, { opacity: 0 }], { duration: W, easing: 'linear' }); });
    S8.run(c, c._q('.wreck'), [{ opacity: 0 }, { opacity: 0, offset: k60 }, { opacity: 1, offset: k93 }, { opacity: 1 }], { duration: W, easing: 'linear' });
    S8.run(c, c._q('.wreck .strip'), [{ transform: 'translateX(0)', opacity: 1 }, { transform: 'translateX(-100%)', opacity: 1 }], { duration: D.WRECK, delay: D.WRECK_AT, easing: 'steps(5, end)' });
    S8.run(c, c._q('.bA'), [{ opacity: 1 }, { opacity: 0 }], { duration: D.WRECK, delay: D.WRECK_AT, easing: 'linear', fill: 'backwards' });
    S8.run(c, c._q('.bF'), [{ opacity: 1 }, { opacity: 0 }], { duration: D.WRECK, delay: D.WRECK_AT, easing: 'linear', fill: 'backwards' });
    var ch = showChest(c), up = D.CHEST_SET - D.CHEST_AT;
    S8.run(c, ch.B, [{ opacity: 0 }, { opacity: 0 }], { duration: D.CHEST_AT });               // nothing of the chest exists before 110
    var rise = [{ transform: S8.ty(D.CHEST_DEPTH_S), offset: 0, easing: S8.EASE.dip }, { transform: S8.ty(-4), offset: (D.CHEST_UP - D.CHEST_AT) / up, easing: S8.EASE.ease }, { transform: S8.ty(0), offset: 1 }];
    S8.run(c, ch.B.querySelector('.chd'), rise, { duration: up, delay: D.CHEST_AT, fill: 'backwards' });
    S8.run(c, ch.A, [{ opacity: 0 }, { opacity: 0.6 }], { duration: up, delay: D.CHEST_AT, easing: 'linear', fill: 'backwards' });   // water shadow 0 -> .6
    S8.run(c, ch.F.querySelector('.chfoam'), [{ opacity: 0 }, { opacity: 1 }], { duration: D.CHEST_SET - D.CHEST_UP, delay: D.CHEST_UP, easing: 'linear', fill: 'backwards' }); // thin foam once it breaks the surface
    S8.run(c, ch.F.querySelector('.sfoam .strip'), [{ transform: 'translateX(0)', opacity: 1 }, { transform: 'translateX(-100%)', opacity: 1 }], { duration: up, delay: D.CHEST_AT, easing: 'steps(6, end)' });
    if (!S8.reduced) c._chest = S8.startLoop([ch.A, ch.B, ch.F].map(function (el) { return { el: el.querySelector('.chf'), pose: S8.hullPose, key: 'hull' }; }),
      S8.T.BOAT_PERIOD, (c._i * S8.T.BOAT_PHASE) / S8.T.BOAT_PERIOD, D.CHEST_SET, S8.T.BOAT_RAMP, function (x) { return 1 - (1 - x) * (1 - x); });
    hitCells.push(c);
    event('hit', { n: +c.dataset.n });
  }
  // perf: chest stacks are built hidden (.off) for every PICKED tile one frame after commit (outcome-independent: all picks,
  // not the hits), so a hit only reveals one (building it at the hit cost a 37 ms style pass at 4x CPU); they are removed
  // at reset, so the picking board stays lean (72 prebuilt stacks at load cost 11-18 ms of hit-testing per tap).
  function showChest(c) {
    var els = c._chestSet || buildChest(c);
    els.forEach(function (e) { e.classList.remove('off'); });
    els[1].querySelector('.lid .strip').style.transform = '';
    c._chestEls = els;
    return { A: els[0], B: els[1], F: els[2] };
  }
  function buildChest(c) {                                                             // v4 layers on the 432 x 488 canvas, via the manifest
    var mk = function (cls, html) { var e = document.createElement('div'); e.className = 'can ' + cls; e.innerHTML = '<div class="chd"><div class="chf">' + html + '</div></div>'; return e; };
    var A = mk('chA', '<div class="fill chshadow"></div>');
    var B = mk('chB', '<div class="goldback temp"></div><div class="strip-box lid"><div class="strip"></div></div>' + (S8.reduced ? '' : '<div class="coins temp"></div>'));
    var F = mk('chF', '<div class="fill chfoam"></div><div class="strip-box sfoam"><div class="strip"></div></div>');
    S8.place(A.querySelector('.chshadow'), 'chest_water_shadow.png');
    S8.placeStrip(B.querySelector('.lid'), 'chest_lid_open_strip.png');
    S8.place(F.querySelector('.chfoam'), 'chest_foam.png');
    S8.placeStrip(F.querySelector('.sfoam'), 'chest_surface_foam_strip.png');
    if (B.querySelector('.coins')) B.querySelector('.coins').style.backgroundImage = 'url("' + TEMP_COINS + '")';
    var spl = c.querySelector('.spl');
    [A, B, F].forEach(function (e) { e.classList.add('off'); c.insertBefore(e, spl); });
    c._chestSet = [A, B, F];
    return c._chestSet;
  }
  function coinsLayer(B) {                                       // r11: the TEMPORARY coin spray, created on first use when missing
    var e = document.createElement('div'); e.className = 'coins temp'; e.style.backgroundImage = 'url("' + TEMP_COINS + '")';
    B.querySelector('.chf').appendChild(e);
    return e;
  }
  function lidLayer(B) {                                         // r9: the reduced-motion crossfade target (same strip image, no extra decode)
    var box = document.createElement('div'); box.className = 'strip-box lid2'; box.innerHTML = '<div class="strip"></div>';
    B.querySelector('.chf').appendChild(box); S8.placeStrip(box, 'chest_lid_open_strip.png');
    return box;
  }
  // ---- drawn raft, not picked (S8.6): splash impact on the raft, grey ring in 0-120, numeral stays ----
  function drawn(c) {
    if (S8.reduced) { landRM(c, false); return; }
    window.S8rig && window.S8rig.impact(c, 'SPLASH');
    c.classList.add('drawn');
    S8.run(c, c._q('.ring'), [{ opacity: 0 }, { opacity: 0.7 }], { duration: D.RING_IN, easing: 'linear' });
    event('drawn', { n: +c.dataset.n });
  }
  // ---- r9 · REDUCED-MOTION landing (S8.42): a calm local highlight on the water under the tile's object + an opacity-only
  // swap to the result. No shell, muzzle, recoil, flash, impact rig, wreck, rise, bob, foam strip or coins. The terminal
  // state is the CSS class (hit / drawn), so nothing needs fill: the animations only cover L .. L + 300.
  function highlight(c) {
    if (!c._hl) { c._hl = document.createElement('div'); c._hl.className = 'rmhl'; c._hl.setAttribute('aria-hidden', 'true'); c.insertBefore(c._hl, c.firstChild); }
    return c._hl;
  }
  // r11 (artotty b): the SAME ellipse again, above the raft / boat / chest (z 4) and below the numeral, ring and badge (z 5), so the
  // beat also reads on a drawn raft, where the water glow is covered by the raft
  function highlight2(c) {
    if (!c._hl2) { c._hl2 = document.createElement('div'); c._hl2.className = 'rmhl rmhl2'; c._hl2.setAttribute('aria-hidden', 'true'); c.insertBefore(c._hl2, c.querySelector('.lbl')); }
    return c._hl2;
  }
  // r12: the object glow is masked to the union of the tile's own object layers (rest pose); the water glow gets the inverse
  // (the full box minus that union), so the two never stack: not on open water, and not on a translucent object edge either
  var MASK_SUB = window.CSS && CSS.supports && CSS.supports('mask-composite', 'subtract');
  function maskGlow(el, c, isHit, invert) {
    var r = c.getBoundingClientRect(), k = r.height / 320, oy = 0.4 * r.height, L = isHit ? [['boat_hull.png'], ['boat_rig.png'], ['chest_lid_open_strip.png']] : [['raft_' + c.dataset.raft + '_idle.png']];
    var img = invert ? ['linear-gradient(#000, #000)'] : [], size = invert ? ['100% 100%'] : [], pos = invert ? ['0px 0px'] : [];
    L.forEach(function (l) { var a = S8.art(l[0]), b = a.box;
      img.push('url("' + a.url + '")'); size.push((b[2] * k * a.frames).toFixed(2) + 'px ' + (b[3] * k).toFixed(2) + 'px'); pos.push(((b[0] - 40) * k).toFixed(2) + 'px ' + ((b[1] - 168) * k - oy).toFixed(2) + 'px'); });
    var st = el.style;
    st.webkitMaskImage = st.maskImage = img.join(', '); st.webkitMaskSize = st.maskSize = size.join(', ');
    st.webkitMaskPosition = st.maskPosition = pos.join(', '); st.webkitMaskRepeat = st.maskRepeat = 'no-repeat';
    var ops = img.map(function (_, i) { return invert && i === 0 ? 'x' : 'add'; });
    if (MASK_SUB) st.maskComposite = ops.map(function (o) { return o === 'x' ? 'subtract' : 'add'; }).join(', ');
    else st.webkitMaskComposite = ops.map(function (o) { return o === 'x' ? 'source-out' : 'source-over'; }).join(', ');
  }
  function glowKF(R, peak) {                                   // one rise, hold, one fall; every offset from the RMT table
    return [{ opacity: 0, easing: 'ease-out' }, { opacity: peak, offset: R.HL_IN / R.MISS_BEAT }, { opacity: peak, offset: (R.MISS_BEAT - R.HL_OUT) / R.MISS_BEAT, easing: 'ease-in-out' }, { opacity: 0 }];
  }
  function landRM(c, isHit) {
    var R = rmt(), end = R.SWAP_AT + R.SWAP, k = R.SWAP_AT / end, P = RMT.HL_PEAK;
    var g1 = highlight(c); maskGlow(g1, c, isHit, true);
    S8.run(c, g1, glowKF(R, P), { duration: R.MISS_BEAT });
    var g2 = highlight2(c); maskGlow(g2, c, isHit);
    S8.run(c, g2, glowKF(R, RMT.HL2_PEAK), { duration: R.MISS_BEAT });
    if (isHit) {
      c.classList.add('hit');                                    // terminal: boat layers 0 (CSS); the swap below covers L .. L + 180
      var ch = showChest(c);
      [c._q('.bA'), c._q('.bB'), c._q('.bF')].forEach(function (el) { S8.run(c, el, [{ opacity: 1 }, { opacity: 1, offset: k }, { opacity: 0 }], { duration: end, easing: 'linear' }); });
      S8.run(c, ch.B, [{ opacity: 0 }, { opacity: 0, offset: k }, { opacity: 1 }], { duration: end, easing: 'linear' });                 // chest_closed at its rest pose (strip f0)
      S8.run(c, ch.A, [{ opacity: 0 }, { opacity: 0, offset: k }, { opacity: RMT.SHADOW }], { duration: end, easing: 'linear' });       // chest_water_shadow 0 -> .6
      S8.run(c, ch.F, [{ opacity: 0 }, { opacity: 0, offset: k }, { opacity: 1 }], { duration: end, easing: 'linear' });                 // static contact foam with the chest (no surface-foam strip)
      hitCells.push(c);
      event('hit', { n: +c.dataset.n, rm: true });
    } else {
      c.classList.add('drawn');                                  // terminal: ring .7 (CSS)
      S8.run(c, c._q('.ring'), [{ opacity: 0 }, { opacity: 0, offset: k }, { opacity: RMT.RING }], { duration: end, easing: 'linear' });
      event('drawn', { n: +c.dataset.n, rm: true });
    }
  }
  // ---- win settle (TEMPORARY gate): lid opens closed -> mid -> open, coins once ----
  function frameX(f) { return 'translateX(' + (-f / 6 * 100).toFixed(4) + '%)'; }
  function ceremony(t0, cap) {
    var last = t0, fr = (cap && cap.frames) || [0, 1, 2, 3, 4, 5], rest = cap ? cap.rest : 5, rm = S8.reduced;
    hitCells.forEach(function (c, i) {
      var els = c._chestEls; if (!els) return;
      var at = t0 + D.CEREMONY_STOP + i * D.LID_STAGGER, delay = (at - now()) * rate();
      if (rm) {                                                  // S8.42: the lid crossfades f0 -> the cap's rest frame over --rm-swap-ms; no coins
        var lid2 = els[1].querySelector('.lid2') || lidLayer(els[1]);
        lid2.querySelector('.strip').style.transform = frameX(rest);
        S8.run(c, lid2, [{ opacity: 0 }, { opacity: 1 }], { duration: rmt().SWAP, delay: delay, easing: 'linear', fill: 'forwards' });
        S8.run(c, els[1].querySelector('.lid'), [{ opacity: 1 }, { opacity: 1, offset: 0.6 }, { opacity: 0 }], { duration: rmt().SWAP, delay: delay, easing: 'linear', fill: 'forwards' });
      } else {
        // S8.41 ladder: 6 slots of 30 ms (180 ms), each showing the cap's frame for that slot; the last one is held
        var kf = fr.map(function (f, j) { return { transform: frameX(f), opacity: 1, offset: j / 6, easing: 'steps(1, end)' }; }).concat([{ transform: frameX(fr[5]), opacity: 1, offset: 1 }]);
        S8.run(c, els[1].querySelector('.lid .strip'), kf, { duration: D.LID, delay: delay, fill: 'forwards' });
      }
      var coins = els[1].querySelector('.coins');
      if (!rm && !coins && !window.__s8ProbeNoGuard) coins = coinsLayer(els[1]);   // r11: chest prebuilt under reduced motion, ceremony normal
      // PROBE-ONLY: strip before integration (both lines below). __s8ProbeNoGuard replays the r9 path (no coins layer, no null guard) for the toggle gate's control
      if (!rm && !coins && window.__s8ProbeNoGuard) coins.animate([], {});   // PROBE-ONLY: strip before integration
      if (!rm) S8.run(c, coins, [
        { opacity: 0, transform: 'translateY(0) scale(.9)' }, { opacity: 1, transform: 'translateY(-30%) scale(1)', offset: 0.4545 }, { opacity: 0, transform: 'translateY(-34%) scale(1)' }],
        { duration: D.COIN_FLIGHT, delay: delay + D.COINS_AT, easing: 'linear' });
      last = Math.max(last, at + (D.COINS_AT + D.COIN_FLIGHT) / rate());   // the same settle length with or without reduced motion
      event('lid', { n: +c.dataset.n, at: at, frames: rm ? [0, rest] : fr, rm: rm });
    });
    return last;
  }

  function effectsDone() {
    // round effects only: the board (beats, chests, rings, impacts) and the shells; ambient accents never hold a round (S8.32)
    var fin = document.getAnimations().filter(function (a) {
      var t = a.effect && a.effect.getComputedTiming(), el = a.effect && a.effect.target;
      return a.playState === 'running' && t && isFinite(t.endTime) && el && el.closest && el.closest('.board, #fx');
    });
    return Promise.all(fin.map(function (a) { return a.finished.catch(function () {}); })).then(function () {
      return new Promise(function (r) { (function poll() { if (!window.S8rig || !window.S8rig.busy()) r(); else requestAnimationFrame(poll); })(); });
    });
  }

  // ---- the round ----
  function run(opts) {
    opts = opts || {};
    if (state !== 'ARMED') return Promise.resolve();
    if (heldFlag) reset();
    state = 'COMMITTED'; lock(true);
    // PROBE-ONLY: strip before integration. window.__s8ProbeStep (the V62 must-fail control sets it); the preview never sets it
    var step = window.__s8ProbeStep || Math.max(D.CADENCE, D.FLOOR), tCommit = now(), queue = [], prevStart = null, lastLanding = 0, shown = 0, pumping = false;
    var DRAW = opts.draw || (S8.tiles() === 40 ? DEMO.DRAW_40 : DEMO.DRAW_24);   // opts.draw: the player's own round (preview RNG)
    record = []; log = []; hitCells = [];
    var lidCap = S8.lidCommit();                                  // r9 S8.41 L3: the lid cap in force is frozen at commit
    event('commit', { at: tCommit, step: step, rm: !!S8.reduced, lid: lidCap && { step: lidCap.step, frames: lidCap.frames, min: lidCap.min, layout: lidCap.layout } });
    requestAnimationFrame(function () { S8.cells.forEach(function (c) { if (c && S8.isPicked(c) && !c._chestSet) buildChest(c); }); });   // after the ack frame
    return new Promise(function (done) {
      function receive(k, n) {                                    // RECEIVE + ENQUEUE (data side)
        var r = Object.freeze({ k: k, n: n, hit: S8.isPicked(S8.cells[n]), at: now() });
        record.push(r);
        queue.push(Object.freeze({ k: r.k, n: r.n, hit: r.hit, at: r.at }));   // read-only copy for presentation
        if (state === 'COMMITTED') state = 'RECEIVE';
        pump();
      }
      async function pump() {                                     // DEQUEUE (presentation side)
        if (pumping) return;
        pumping = true;
        while (queue.length) {
          var item = queue.shift();
          var earliest = prevStart === null ? tCommit + D.FIRST / rate() : prevStart + step / rate();
          var start = Math.max(earliest, item.at);
          var lead = (window.S8rig ? window.S8rig.leadMs : 0) / rate();     // rig.fire is called 60 ms before FIRE
          await waitUntil(start - lead);
          if (document.hidden) { await visible(); start = Math.max(start, now() + lead); }   // tab hidden: the clock pauses
          var cell = S8.cells[item.n], gun = window.S8rig && window.S8rig.ready ? window.S8rig.gunFor(cell) : null;
          if (gun) window.S8rig.fire(gun, start);
          await waitUntil(start);
          prevStart = start; shown++;
          var from = gun ? window.S8rig.mouth(gun) : (window.S8rig ? window.S8rig.mouth(window.S8rig.gunFor(cell)) : { x: 0, y: innerHeight * 0.88 });   // r9: before the rig is ready, the same layout origin (phones: S8.43 P2)
          flyShell(from, centre(cell), D.FLIGHT);
          var landing = start + D.FLIGHT / rate();
          lastLanding = landing;
          log.push({ k: item.k, n: item.n, hit: item.hit, received: item.at, start: start, landing: landing });
          event('shot', { k: item.k, n: item.n, start: start, from: { x: from.x, y: from.y }, gun: gun || null });
          (function (it, c, at) { setTimeout(function () {
            event('land', { k: it.k, n: it.n, hit: it.hit, at: now(), landing: at, rm: !!S8.reduced });
            if (it.hit) hit(c); else if (!S8.isPicked(c)) drawn(c);
          }, Math.max(0, at - now())); })(item, cell, landing);
        }
        pumping = false;
        if (shown === DRAW.length && record.length === DRAW.length) drain();
      }
      async function drain() {                                    // DRAIN -> SETTLE -> RE-ARM
        state = 'DRAIN';
        var anchor = lastLanding + (D.SETTLE_POINT + D.SETTLE_GAP) / rate();
        await waitUntil(anchor);
        state = 'SETTLE';
        event('settle', { at: anchor, hits: hitCells.length });
        var end = anchor;
        if (DEMO.SETTLE_WIN && hitCells.length) end = ceremony(anchor, lidCap);   // sub-wager settle would be silent + unlit
        var rearmAt = end + D.REARM_TAIL / rate();                // r12: one mode-independent re-arm point
        await waitUntil(end);
        await Promise.all([effectsDone(), waitUntil(rearmAt)]);  // max(tail, every finite animation + the Spine rig idle)
        state = 'ARMED'; heldFlag = true; lock(false);
        event('rearm', {});
        done(log.slice());
      }
      // receipt stub, an ORDERED stream: all 10 within 1 ms (V49 burst), or from result lateIndex on the stream stalls
      // for lateMs and then delivers the rest (V50: that shot starts on receipt, later ones re-anchor, no catch-up)
      DRAW.forEach(function (n, k) {
        if (opts.lateIndex != null && k >= opts.lateIndex) setTimeout(function () { receive(k, n); }, opts.lateMs / rate());
        else receive(k, n);
      });
    });
  }

  // ---- RESET (S8.19): chests sink, boats resurface, rings clear; picks persist ----
  function reset() {
    hitCells.forEach(function (c) {
      S8.cancelBeat(c);
      (c._chest || []).forEach(function (a) { a.cancel(); }); c._chest = [];
      var els = c._chestEls || []; c._chestEls = null;
      c.classList.remove('hit');
      if (els.length && !S8.reduced) {                    // the chest goes under (clipped at the WL) 0 -> 120, then it is removed
        var sink = els[1].querySelector('.chd').animate([{ transform: S8.ty(0) }, { transform: S8.ty(D.CHEST_DEPTH_S) }], { duration: D.RESET_CHEST, easing: S8.EASE.gravity, fill: 'forwards' });
        var fa = els[0].animate([{ opacity: 0.6 }, { opacity: 0 }], { duration: D.RESET_CHEST, fill: 'forwards' });
        var fb = els[2].animate([{ opacity: 1 }, { opacity: 0 }], { duration: D.RESET_CHEST, fill: 'forwards' });
        [sink, fa, fb].forEach(function (x) { x.playbackRate = rate(); });
        var drop = function () { els.forEach(function (e) { e.remove(); }); };
        sink.finished.then(drop, drop);
      } else els.forEach(function (e) { e.remove(); });
      c._chestSet = null;
      if (!S8.reduced) {                                  // the boat resurfaces 40 -> 160 (no splash, no cue), then the idle ramp
        S8.run(c, c._q('.bB .bdrop'), [{ transform: S8.ty(45) }, { transform: S8.ty(0) }], { duration: D.RESET_BOAT, delay: D.RESET_BOAT_AT, easing: S8.EASE.dip, fill: 'backwards' });
        S8.run(c, c._q('.bB'), [{ opacity: 0 }, { opacity: 1 }], { duration: D.BOAT_FADE_IN, delay: D.RESET_BOAT_AT, easing: 'linear', fill: 'backwards' });   // safety net: the tall rig is not below the WL at +45 % S
        S8.run(c, c._q('.bA'), [{ opacity: 0 }, { opacity: 1 }], { duration: D.RESET_BOAT, delay: D.RESET_BOAT_AT, easing: 'linear', fill: 'backwards' });
        S8.run(c, c._q('.bF'), [{ opacity: 0 }, { opacity: 1 }], { duration: D.RESET_FOAM, delay: D.RESET_FOAM_AT, easing: 'linear', fill: 'backwards' });
        S8.startBoat(c, D.RESET_BOAT_AT + D.RESET_BOAT - S8.T.PICK_BEAT);
      } else S8.startBoat(c, 0);
    });
    S8.cells.forEach(function (c) {
      if (!c || !c.classList.contains('drawn')) return;
      c.classList.remove('drawn');
      if (!S8.reduced) S8.run(c, c._q('.ring'), [{ opacity: 0.7 }, { opacity: 0 }], { duration: S8.T.RING_OUT, easing: 'linear' });
    });
    S8.cells.forEach(function (c) { if (c && c._chestSet && hitCells.indexOf(c) < 0) { c._chestSet.forEach(function (e) { e.remove(); }); c._chestSet = null; } });
    hitCells = []; heldFlag = false;
  }

  // probe (V-lid): show a tile's chest at rest, lid closed or fully open (f5), without a draw
  function probeChest(n, open, frame) {                           // r9: open = the cap's rest frame (or an explicit strip frame)
    var c = S8.cells[n]; if (!c) return;
    var ch = showChest(c), cap = S8.lidCap();
    var f = frame != null ? frame : (open ? (cap ? cap.rest : 5) : 0);
    ch.B.querySelector('.lid .strip').style.transform = f ? frameX(f) : '';
    c.classList.add('hit'); if (hitCells.indexOf(c) < 0) hitCells.push(c); heldFlag = true;
  }
  // PROBE-ONLY: strip before integration. probe (frames): play the reduced-motion landing on tile n and hold it at t ms (every animation of that tile paused at t)
  function probeLanding(n, isHit, t) {                            // PROBE-ONLY: strip before integration
    var c = S8.cells[n]; if (!c) return;
    landRM(c, isHit);
    c._beat.forEach(function (a) { a.pause(); a.currentTime = t; });
    heldFlag = true;
  }
  window.S8draw = { probeChest: probeChest, probeLanding: probeLanding, RMT: RMT, run: run, reset: reset, held: function () { return heldFlag; }, state: function () { return state; },
    log: function () { return log.slice(); }, record: function () { return record.slice(); }, D: D, DEMO: DEMO };
  document.getElementById('draw').addEventListener('click', function () {
    S8.caption('Voorbeeldtrekking: 10 uitslagen tegelijk binnen, schoten om de 340 ms in ontvangen volgorde, niets overgeslagen. ' + S8.TEMP_NOTE);
    run().then(function (l) { S8.caption('Trekking klaar: ' + l.filter(function (x) { return x.hit; }).length + ' treffer(s). NIEUWE RONDE zet kisten terug naar boten.'); });
  });
})();
