/* SWOOBAH MAN XL SOUND (r4b). Presentation only. RG-C5: zero-param play fns, all Hz/vol/ms module consts, reads
 * no stake/win/meter/balance/streak/session. Row = [osc|filter type, Hz from, Hz to, vol, attack ms, ms, delay ms, Q] */
(function (W) {
  'use strict';
  const LS = 'swoobah.sfx', MAX_DT = 250, WAKE_MS = 250, KNEE = .3, CEIL = .49, CURVE_N = 1025, CUT_MS = 6;
  const MS = 1e-3, TAIL = .02, FLOOR = 1e-4, NOISE_S = 2, NOISE_SEED = 22222, NOISE_RR = 7, NOISE_HOP = .13;
  const START = [['bandpass',1800,900,.04,2,45,0,1.2],['triangle',220,209,.11,4,300,0],['sine',330,327,.055,6,280,60]];
  const DOT = [[['sine',780,562,.055,2,50,0]],[['sine',804,579,.055,2,50,0]],
    [['sine',768,553,.055,2,50,0]],[['sine',792,570,.055,2,50,0]]];
  const POWER = [['triangle',110,165,.11,30,380,0],['bandpass',300,900,.08,60,360,0,2]];
  const DROP = [['bandpass',2600,700,.06,15,220,0,1.5],['triangle',165,120,.13,2,120,220],['lowpass',1200,400,.05,1,60,220,.7]];
  const LIVE = [['sine',587,587,.09,4,380,0],['sine',1620,1604,.025,3,220,0]];
  const CASH = [['bandpass',600,2000,.045,40,220,0,1.4],['triangle',147,147,.07,10,700,60],
    ['sine',294,294,.09,8,820,60],['sine',440,440,.07,8,780,85],['sine',587,587,.05,8,740,110]];
  const STRIKE = [['triangle',150,70,.13,2,160,0],['lowpass',1600,400,.12,1,60,0,.7]];
  const STEP = [[['triangle',96,66,.09,3,110,0],['bandpass',700,380,.08,2,60,0,1.2]],
    [['triangle',88,60,.09,3,110,0],['bandpass',620,340,.08,2,60,0,1.2]]];
  const SEARCH = [['triangle',123,117,.06,30,300,0],['bandpass',700,500,.035,40,300,0,6]];
  const LUNGE = [['bandpass',1400,350,.14,12,150,0,1.1],['sine',160,90,.05,10,140,0]];
  const CATCH = [['sine',68,40,.16,2,300,0],['lowpass',2200,300,.14,1,110,0,.7],['triangle',140,70,.09,2,240,0]], CATCH_HOLD = 260;
  const WITHDRAW = [['lowpass',700,250,.05,60,320,0,.7],['sine',147,131,.025,60,300,0]];
  const K = ['caught','commit','dot','power','rope','ropeLive','cashout','strike','step','search','lunge','withdraw'];
  const last = new Float64Array(K.length).fill(Infinity); /* first poll: baseline */
  let ctx = null, top = null, bus = null, out = null, noise = null, on = true, rd = 0, rs = 0, rn = 0, woke = -Infinity;
  try { on = W.localStorage.getItem(LS) !== '0'; } catch {}

  /* master: soft ceiling, linear to KNEE, never past CEIL (-6.2 dBFS) */
  function chain(c) {
    const cv = new Float32Array(CURVE_N), j = CEIL - KNEE, nb = c.createBuffer(1, c.sampleRate * NOISE_S, c.sampleRate), d = nb.getChannelData(0);
    for (let i = 0; i < CURVE_N; i++) { const x = i * 2 / (CURVE_N - 1) - 1, a = Math.abs(x); cv[i] = a <= KNEE ? x : Math.sign(x) * (KNEE + j * Math.tanh((a - KNEE) / j)); }
    for (let i = 0, s = NOISE_SEED; i < d.length; i++) { s = s * 16807 % 2147483647; d[i] = s / 1073741823.5 - 1; }
    ctx = c; top = c.createWaveShaper(); top.curve = cv; top.connect(c.destination); noise = nb; bus = out = fresh(); wake();
  }
  /* a context we just made or asked to resume may still read "suspended" for a moment; it gets WAKE_MS to start */
  function wake() { woke = performance.now(); }
  /* a context that is not running (interrupted, suspended) gets no voices: queued at a frozen clock they would all sound on resume */
  function live() { return ctx.state === 'running' || performance.now() - woke <= WAKE_MS; }
  function fresh() { const g = ctx.createGain(); g.connect(top); return g; }
  function cut(g, t) { g.gain.setValueAtTime(1, t); g.gain.linearRampToValueAtTime(0, t + CUT_MS * MS); }
  /* a row with a Q is filtered noise, else an oscillator */
  function voice(r) {
    const t = ctx.currentTime + r[6] * MS, e = t + r[5] * MS, g = ctx.createGain(), nz = r.length > 7;
    const s = nz ? ctx.createBufferSource() : ctx.createOscillator(), f = nz ? ctx.createBiquadFilter() : s;
    if (nz) { s.buffer = noise; f.Q.value = r[7]; s.connect(f); }
    f.type = r[0]; f.frequency.setValueAtTime(r[1], t); f.frequency.exponentialRampToValueAtTime(r[2], e);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(r[3], t + r[4] * MS); g.gain.exponentialRampToValueAtTime(FLOOR, e);
    f.connect(g).connect(out);
    if (nz) s.start(t, (rn++ % NOISE_RR) * NOISE_HOP); else s.start(t);
    s.stop(e + TAIL);
  }
  function run(v) { v.forEach(voice); }

  function playStart() { run(START); }
  function playDot() { run(DOT[rd++ % DOT.length]); }
  function playPower() { run(POWER); }
  function playRopeDrop() { run(DROP); }
  function playRopeLive() { run(LIVE); }
  function playCashout() { run(CASH); }
  function playStrike() { run(STRIKE); }
  function playStep() { run(STEP[rs++ % STEP.length]); }
  function playSearch() { run(SEARCH); }
  function playLunge() { run(LUNGE); }
  /* one impact, a hard stop, then silence (cuts every tail) */
  function playCatch() {
    const t = ctx.currentTime, b = fresh();
    cut(bus, t); out = b; run(CATCH); cut(b, t + CATCH_HOLD * MS); bus = out = fresh();
  }
  function playWithdraw() { run(WITHDRAW); }

  function hush(p) { if (p) p.catch(Boolean); }
  const X = {
    playCatch, playStart, playDot, playPower, playRopeDrop, playRopeLive, playCashout, playStrike, playStep, playSearch, playLunge, playWithdraw,
    on() { return on; },
    /* born on the first gesture, never before */
    unlock() {
      if (!on || document.hidden) return;
      if (!ctx && W.AudioContext) chain(new AudioContext());
      if (ctx && ctx.state !== 'running') { wake(); hush(ctx.resume()); }
    },
    /* off closes and drops the context; the next on, inside its gesture, builds a new one */
    toggle() {
      on = !on;
      try { W.localStorage.setItem(LS, on ? '1' : '0'); } catch {}
      if (on) X.unlock(); else if (ctx) { const c = ctx; ctx = top = bus = out = noise = null; hush(c.close()); }
      return on;
    },
    /* once a frame after the paint: one play per risen counter, no backlog */
    poll(dt) {
      const P = W.SwoobahXLPlay, c = P && P.cues && P.cues();
      if (!c) return;
      let go = on && ctx && live() && !document.hidden && !(dt > MAX_DT);
      for (let i = 0; i < K.length; i++) {
        const v = +c[K[i]] || 0;
        if (v > last[i] && go) { X[F[i]](); if (i === 0) go = false; }
        last[i] = v;
      }
    },
    __ctx(c) { chain(c); }   /* test seam for the QA harnesses (r4 fakereal probe); the game never calls it */
  };
  /* the SOUND switch (button or N) never unlocks here: when it turns sound off, no context may be born.
   * Only a real user's event counts: a script-dispatched one (isTrusted false) never unlocks */
  function gesture(e) {
    const t = e.target;
    if (!e.isTrusted) return;
    X.unlock();
  }
  for (const e of ['pointerup', 'mousedown', 'touchend', 'keydown']) W.addEventListener(e, gesture, true);
  document.addEventListener('visibilitychange', function () {
    if (ctx) hush(document.hidden ? ctx.suspend() : on ? (wake(), ctx.resume()) : null);
  });
  const F = Object.keys(X); /* play fns, K order */
  W.SwoobahXLSfx = X;
})(window);
