// AUDIO WI-7 MIX MEASUREMENT — offline, in a real Chrome page against a running dev server. No audio device, no gesture, no sound.
//
// Re-measures the post-chain levels the final bus table is set from (AUDIO-SPEC H row 7, N3 / errata (f)). Each synth voice is rendered
// through an OfflineAudioContext graph built from the SAME consts the engine uses (BUS_GAIN, MASTER_GAIN, LIMITER from
// webAudioBackend.ts; the bus and the cue level of each voice from cues.ts EVENT_PROFILE by the cue KIND the facade plays it as):
//     voice -> bus gain -> master gain -> DynamicsCompressor (the limiter) -> destination
// and, as the HEAD reference, straight into the destination (what the pre-WI-2 facade did). Per voice it prints the peak at the
// limiter INPUT (pre-chain), the peak after the limiter (post-chain, what the masterTap reads), and the HEAD peak, in dBFS, and the
// post-chain minus HEAD difference. It also prints the limiter's static curve (sine in -> peak out), which carries the limiter's
// automatic makeup gain, and a worst-case stack (every impact-family layer of a KO plus a victory sting at one instant).
// RMS is the loudness proxy (peaks differ by waveform); `rms post-HEAD` is the level change a listener hears against the pre-WI-2 facade.
// Noise voices use Math.random: each is rendered 5 times and the MAX peak is reported. Voices start OFF the sample grid (see T0 below), as they do in the engine.
//
// WI-7-R4 (mix headroom) adds two JUDGED sections (exit 1 on any FAIL): S1, a start-phase sweep (every voice at 48 exact render-quantum starts,
// the late-play start the off-grid T0 never exercises: no start may peak above S1_RATIO x the voice's median), and H, the same-instant stacks the
// game can make (win = victory + fighter victory foley + bank note; flawless win; KO + win; KO + defeat), each rendered off-grid AND at every
// quantum start, post-chain <= H_LIMIT_DB, plus the win stack's sum-of-voices bound under the limiter threshold (a bound no alignment can beat).
//
// WI-7-R5 (gate quality; ruling WI-7-R5). The gate is DETERMINISTIC: the page replaces Math.random with a seeded PRNG (mulberry32) before any
// render, so every noise burst is the same on every run; the sweep reseeds per (voice, start). And it carries its own POSITIVE CONTROLS (a
// threshold that cannot fail is not a pass, repo lesson gate-vacuous-pass): S1's judge is run on synthetic peak lists (a 13 dB outlier must be
// flagged, a benign list whose max is 3.9 dB above its median must not), and H's judge is run on stacks the gate CALIBRATES to a known
// post-chain level (win stack + a trim, bisected). The structural guard (every voice gain node starts at 0 for every SynthId) is
// src/audio/synthVoices.gain0.test.ts, which is deterministic and needs no audio render.
//
// WI-7-R6 (ruling WI-7-R6, the final round). Two things the R5 controls left open. (1) The H controls sit STRICTLY INSIDE the drift band, so a
// limit that moved by as little as +0.25 dB flips one: ACCEPT calibrated to -1.1 dBFS, REJECT calibrated to -0.9 dBFS (and -1.5 / +3 as the
// wide ends), each calibrated to <= H_CAL_TOL_DB (0.01 dB) or the gate fails, and H_LIMIT_DB === -1 is pinned in the gate itself. A limit of
// -0.75, -0.5 or 0 accepts the -0.9 control; a limit of -1.25 or -2 rejects the -1.1 control. (2) A REAL-RENDER S1 control: in the same run
// the SAME sweep (same per-start seeds, same starts, same peak read) is run for one voice with an in-page override that gives its gain nodes
// the Web Audio default of 1.0 back (the state before voiceGain() zero-init; the override exists only on this page, no product code
// changes). S1's judge must flag it. So a sweep that stops exercising the start phase (a constant seed per voice, a start that is not on a
// quantum boundary, a judge that never counts) fails here even when the product is clean and S1 has no spike to find.
//
// WI-8 (ruling WI-7-R1: MASTER .9 stands ON CONDITION that this gate and the G2 headroom are re-measured once the WI-8 beds feed master).
// HB re-renders every same-instant stack WITH THE BEDS underneath: the loudest music loop (music bus) and the loudest ambience loop (ambience
// bus) of src/audio/loops.ts, decoded from the shipped files, UNDUCKED (the duck stage at unity: a sting ducks the music -12 dB in the game,
// so unducked is the worst case), each bed placed so that its own loudest sample lands on the stack's own loudest limiter-input sample (the
// worst alignment; one channel, the one holding the bed's peak). Judged by the SAME hPass (<= -1 dBFS post-chain), plus a bound: the stack's
// sum-of-voices bound plus both beds' own peaks at their bus gains, at the limiter input. Liveness: the beds alone must read > -40 dBFS
// post-chain (they really are in the render) and every decoded loop must have its table length.
//
// WI-8-R1 (ruling WI-8-R1: the -1 dBFS limit stays; MASTER, the bus gains and the loop levels are not touched). The UNDUCKED HB figures above are
// INFORMATION now (printed, labelled "not gated"): the game never meets an unducked bed under these stacks, because the cues themselves duck it.
// The JUDGED HB is the stack AS THE GAME PLAYS IT: the same stacks over the same loudest beds, but through the REAL backend (createWebAudioBackend on
// an injected OfflineAudioContext: the real bus -> duck stage -> master -> limiter graph, the cues started with backend.startSynth and their cue KIND,
// the beds with backend.startLoop), so the ducks are the ones src/audio/duck.ts and the backend's duckFor / applyDuck lay. Nothing of the duck is
// re-implemented in this gate. Both start paths are judged: scheduled ahead of the clock, and late (fired AT the clock: ctx.suspend at a render
// quantum), with the beds' loudest samples landed 0, 3, ... 15 ms ahead of the stack's own peak (inside the late path's 15 ms attack a bed is less ducked): the worst counts. Two positive controls: (HB control) the SAME real-backend run with the cues started WITHOUT their kind (the page-only override, no duck)
// must FAIL the limit, so HB guards the duck itself; (DK) the duck stage's depth is read off the real backend per profile (sting -12, ko -9, clash
// -6 / -4, banner -3 dB, AUDIO-SPEC section D) mid-hold, and the same cue without its kind (reads 0 dB) must be REJECTED by the same judge.
//
// Usage: node scripts/qa-audio-mix.mjs [--port 5344] [--json out.json]
import fs from 'node:fs';
import puppeteer from 'puppeteer-core';
import { ARGS, CHROME, sleep } from './lib/syncDriver.mjs';

const argv = process.argv.slice(2);
const opt = (n, d) => { const i = argv.indexOf('--' + n); return i === -1 ? d : argv[i + 1]; };
const PORT = opt('port', '5344');
const JSON_OUT = opt('json', null);
// `--no-tone` renders the graph WITHOUT the 2026-10-12 tone stage: the before/after comparison for the headroom rows (the engine always has it).
const TONE_ON = !argv.includes('--no-tone');

// --- the judges (node side, so the positive controls below run the SAME functions as the real checks) ---
// S1: no exact-quantum start may peak above S1_RATIO x the voice's median. Why 2.5x (7.96 dB) and not 1.5x: with a different noise draw per
// start the benign peak spread of a noise voice is 2.0-3.9 dB (swingQuick the widest, measured in the WI-7-R4 verify round: 1.5x = 3.52 dB
// flaked on ~13% of unseeded runs), while the defect this check exists for is 13-20 dB (a gain node's intrinsic 1.0 leaking a full-scale
// noise sample). 2.5x sits in the middle of that gap. The sweep is also seeded, so the verdict is the same on every run.
const S1_RATIO = 2.5;
const spikesOf = (peaks) => { const s = [...peaks].sort((a, b) => a - b); const med = s[Math.floor(s.length / 2)]; return { med, max: s[s.length - 1], spikes: peaks.filter((p) => p > S1_RATIO * med).length }; };
// H: a same-instant stack's post-chain peak must stay at or below H_LIMIT_DB dBFS.
const H_LIMIT_DB = -1;
const hPass = (postDb) => postDb <= H_LIMIT_DB;
// WI-7-R6: the H positive controls. `target` is the post-chain level (dBFS) the win stack is calibrated to, `want` what the judge must say.
// -1.1 / -0.9 are 0.1 dB either side of the -1 limit, so the limit may drift by at most that before a control flips; -1.5 / +3 are wide ends.
const H_CONTROLS = [{ target: -1.5, want: 'ACCEPT' }, { target: -1.1, want: 'ACCEPT' }, { target: -0.9, want: 'REJECT' }, { target: 3, want: 'REJECT' }];
const H_CAL_TOL_DB = 0.01;
// WI-7-R6: the voice the real-render S1 control runs with the gain-1.0 default restored.
const LEAK_ID = 'fighterVictory';
const db = (x) => (x > 0 ? 20 * Math.log10(x) : -Infinity); // node-side dBFS (the page has its own)
// WI-8-R1: the duck table of AUDIO-SPEC section D, per profile a synth voice can trigger (id = the voice, kind = the cue kind the facade starts it as).
// The page reads the duck stage's gain nodes off the real backend mid-hold; duckPass is the judge (readout rounded to 0.01 dB by the backend).
const DUCK_SPEC = [
  { name: 'sting', id: 'victory', kind: 'fanfare', music: -12, amb: 0 },
  { name: 'ko', id: 'ko', kind: 'koSweet', music: -9, amb: 0 },
  { name: 'clash', id: 'clash', kind: 'clash', music: -6, amb: -4 },
  { name: 'banner', id: 'roundBanner', kind: 'ui', music: -3, amb: 0 },
];
const DUCK_TOL_DB = 0.05;
const duckPass = (m, spec) => Math.abs(m.music - spec.music) <= DUCK_TOL_DB && Math.abs(m.amb - spec.amb) <= DUCK_TOL_DB;
// WI-8-R1: the page-only override of the positive controls: true = the control runs start the cues WITHOUT their cue kind (no duck, duckProfileFor(undefined) = null).
const CONTROL_STRIPS_KINDS = true;

const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ARGS.filter((a) => !a.startsWith('--window-size')), defaultViewport: null });
const page = await browser.newPage();
page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'networkidle2', timeout: 120000 });
await sleep(500);

const report = await page.evaluate(async (hTargets, leakId, duckSpec, stripKinds, toneOn) => {
  const synth = await import('/src/audio/synthVoices.ts');
  const be = await import('/src/audio/webAudioBackend.ts');
  const cues = await import('/src/audio/cues.ts');
  // the cue KIND the facade plays each voice as (fightAudio.ts / fighterCues.ts / the exchange cue table)
  const KIND = {
    pickTick: 'ui', lockIn: 'ui', clash: 'clash', strike: 'contact', throw: 'contact', parry: 'parry', counter: 'counter', ko: 'koSweet', roundBanner: 'ui', fightBanner: 'ui',
    flawless: 'fanfare', victory: 'fanfare', defeat: 'fanfare', clockTick: 'ui', commitChime: 'ui', bankNote: 'fanfare', swing: 'swing', swingQuick: 'swing', shieldAbsorb: 'shieldAbsorb',
    fighterSelect: 'ui', fighterConfirm: 'ui', fighterVictory: 'fanfare',
  };
  const SR = 48000;
  // WI-7-R5: deterministic noise. Math.random is the synth's only noise source (noiseBuffer); a seeded stream makes every run identical.
  const mulberry32 = (a) => () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const seed = (n) => { Math.random = mulberry32(n); };
  seed(0xC0FFEE);
  // WI-7-R6: the gain-1.0 override for the real-render S1 control. A Proxy over the OfflineAudioContext whose createGain() returns a REAL GainNode
  // whose `gain.value` setter is a no-op (and getter reports the untouched default), so voiceGain()'s `gain.gain.value = 0` does nothing and the
  // node holds the Web Audio default of 1.0 until its first automation event: exactly the pre-fix state. Page-local; nothing in src/ changes.
  const withDefaultGain = (ctx) => new Proxy(ctx, { get(t, p) { if (p === 'createGain') return () => { const g = t.createGain(); Object.defineProperty(g.gain, 'value', { configurable: true, get: () => 1, set: () => {} }); return g; }; const v = t[p]; return typeof v === 'function' ? v.bind(t) : v; } });
  // The ENGINE-LIKE start is an arbitrary context time, off the frame grid, and that is what the level rows below use. A start exactly ON a
  // render-quantum boundary is ALSO live (the backend's late-play path starts a cue at ctx.currentTime, WI-7-R4 CORRECTION in AUDIO-SPEC), and
  // before voiceGain() it let a noise burst read the gain param's intrinsic 1.0 for its first sample, a one-sample full-scale spike. The
  // start-phase sweep and the stacks below exercise that start; the level rows use the off-grid T0.
  const T0 = 0.05 + 0.37 / SR;
  const db = (x) => (x > 0 ? 20 * Math.log10(x) : -Infinity);
  const peakOf = (buf) => { let m = 0; for (let c = 0; c < buf.numberOfChannels; c += 1) { const d = buf.getChannelData(c); for (let i = 0; i < d.length; i += 1) { const a = Math.abs(d[i]); if (a > m) m = a; } } return m; };
  const rmsOf = (buf) => { const d = buf.getChannelData(0); let s = 0; for (let i = 0; i < d.length; i += 1) s += d[i] * d[i]; return Math.sqrt(s / d.length); };

  // 2026-10-12 TONE STAGE (webAudioBackend.ts createToneStage): the sfx and ui buses reach master through the engine's own high-shelf + low-pass, so the
  // rows below measure the mix AS PLAYED. It only attenuates; it is wired here by the engine's own function, not re-implemented.
  const wireTone = (ctx, master, buses) => { if (!toneOn) return; const tone = be.createToneStage(ctx, master); for (const b of ['sfx', 'ui']) { buses[b].disconnect(); buses[b].connect(tone); } };
  /** Render `voices` (a list of {id, kind}) at t = `t0` (default T0, off the sample grid) through the chain, or straight to the destination
   *  (direct). `trimDb` is added to every voice's cue level (the H positive controls calibrate a stack to a known level with it).
   *  Returns the limiter-input and the output buffers. */
  async function render(voices, mode, t0 = T0, trimDb = 0, defaultGain = false) {
    const len = Math.ceil(SR * (1.6 + t0));
    const mk = () => new OfflineAudioContext(1, len, SR);
    const wire = (ctx) => {
      if (mode === 'direct') return { into: () => ctx.destination, tapIn: null };
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = be.LIMITER.thresholdDb; limiter.ratio.value = be.LIMITER.ratio; limiter.knee.value = be.LIMITER.kneeDb; limiter.attack.value = be.LIMITER.attackS; limiter.release.value = be.LIMITER.releaseS;
      limiter.connect(ctx.destination);
      const master = ctx.createGain(); master.gain.value = be.MASTER_GAIN; master.connect(limiter);
      const buses = {};
      for (const b of ['music', 'ambience', 'sfx', 'ui', 'voice']) { const g = ctx.createGain(); g.gain.value = be.BUS_GAIN[b]; g.connect(master); buses[b] = g; } wireTone(ctx, master, buses);
      return { into: (voice) => { const p = cues.EVENT_PROFILE[voice.kind]; const g = ctx.createGain(); g.gain.value = Math.pow(10, (p.gainDb + trimDb) / 20); g.connect(buses[p.bus]); return g; }, limiter, master };
    };
    // pre-limiter: the same graph with the limiter replaced by a pass-through
    const ctxPost = mk();
    const wPost = wire(ctxPost);
    for (const v of voices) synth.renderSynth(defaultGain ? withDefaultGain(ctxPost) : ctxPost, v.id, t0, wPost.into(v));
    const post = await ctxPost.startRendering();
    let pre = null;
    if (mode !== 'direct') {
      const ctx = mk();
      const master = ctx.createGain(); master.gain.value = be.MASTER_GAIN; master.connect(ctx.destination);
      const buses = {};
      for (const b of ['music', 'ambience', 'sfx', 'ui', 'voice']) { const g = ctx.createGain(); g.gain.value = be.BUS_GAIN[b]; g.connect(master); buses[b] = g; } wireTone(ctx, master, buses);
      for (const v of voices) { const p = cues.EVENT_PROFILE[v.kind]; const g = ctx.createGain(); g.gain.value = Math.pow(10, (p.gainDb + trimDb) / 20); g.connect(buses[p.bus]); synth.renderSynth(defaultGain ? withDefaultGain(ctx) : ctx, v.id, t0, g); }
      pre = await ctx.startRendering();
    }
    return { pre, post };
  }

  const rows = [];
  for (const id of synth.SYNTH_IDS) {
    let direct = 0, pre = 0, post = 0, rmsPost = 0, rmsDirect = 0;
    for (let k = 0; k < 5; k += 1) {
      const d = await render([{ id, kind: KIND[id] }], 'direct');
      const c = await render([{ id, kind: KIND[id] }], 'chain');
      direct = Math.max(direct, peakOf(d.post)); rmsDirect = Math.max(rmsDirect, rmsOf(d.post));
      pre = Math.max(pre, peakOf(c.pre)); post = Math.max(post, peakOf(c.post)); rmsPost = Math.max(rmsPost, rmsOf(c.post));
    }
    rows.push({ id, kind: KIND[id], bus: cues.EVENT_PROFILE[KIND[id]].bus, headDb: db(direct), preDb: db(pre), postDb: db(post), postMinusHeadDb: db(post) - db(direct), preMinusHeadDb: db(pre) - db(direct), rmsPostDb: db(rmsPost), rmsHeadDb: db(rmsDirect), rmsDiffDb: db(rmsPost) - db(rmsDirect) });
  }

  // the limiter's static curve: a 1 kHz sine of peak X dBFS straight into the limiter; the steady-state peak out
  const curve = [];
  for (const inDb of [-30, -20, -12, -9, -6, -4, -3, -2, 0, 3, 6]) {
    const ctx = new OfflineAudioContext(1, SR, SR);
    const lim = ctx.createDynamicsCompressor();
    lim.threshold.value = be.LIMITER.thresholdDb; lim.ratio.value = be.LIMITER.ratio; lim.knee.value = be.LIMITER.kneeDb; lim.attack.value = be.LIMITER.attackS; lim.release.value = be.LIMITER.releaseS;
    lim.connect(ctx.destination);
    const o = ctx.createOscillator(); o.frequency.value = 1000; const g = ctx.createGain(); g.gain.value = Math.pow(10, inDb / 20);
    o.connect(g); g.connect(lim); o.start(0);
    const out = await ctx.startRendering();
    const d = out.getChannelData(0);
    let m = 0; for (let i = Math.floor(SR * 0.5); i < d.length; i += 1) { const a = Math.abs(d[i]); if (a > m) m = a; }
    curve.push({ inDb, outDb: db(m), gainDb: db(m) - inDb });
  }

  // WI-7-R4 (mix headroom). The backend's LATE-PLAY path starts a cue at exactly ctx.currentTime (webAudioBackend `Math.max(startCtx,
  // ctx.currentTime)`), a render-quantum boundary; every phase-anchored sting the provider fires "now" can take it. So every voice and every
  // stack is ALSO rendered at QUANTUM_STARTS exact quantum boundaries (k * 128 / SR), the start the off-grid T0 above never exercises. That
  // is where the one-sample full-scale transient lived (a gain node's intrinsic 1.0 before its first event, fixed in synthVoices voiceGain).
  const QUANTUM_STARTS = 48;
  const quantumAt = (k) => ((3 + k * 7) * 128) / SR;
  // (1) START-PHASE SWEEP: each voice alone, at every quantum start (a different SEEDED noise draw per start): no start may peak above
  //     S1_RATIO x the voice's median (a start-dependent transient is a defect whatever its level). The page returns the peaks; the judge
  //     (spikesOf) runs node-side so its positive control runs the same function.
  //     The real-render CONTROL below runs this SAME function with the gain-1.0 override, so a change to the seeding / the starts / the peak read
  //     reaches the control too.
  const sweepPeaks = async (id, defaultGain) => {
    const peaks = [];
    for (let k = 0; k < QUANTUM_STARTS; k += 1) { seed(1000 * (synth.SYNTH_IDS.indexOf(id) + 1) + k); peaks.push(peakOf((await render([{ id, kind: KIND[id] }], 'chain', quantumAt(k), 0, defaultGain)).pre)); }
    return peaks;
  };
  const sweep = [];
  for (const id of synth.SYNTH_IDS) sweep.push({ id, peaks: await sweepPeaks(id, false) });
  const leakSweep = { id: leakId, peaks: await sweepPeaks(leakId, true) };
  seed(0xBEEF);
  // (2) THE SAME-INSTANT STACKS the game can make (every cue fired in one frame starts at one context time). Judged: post-chain <= -1 dBFS.
  //   win            the local player's win: victory sting + the local fighter's victory foley (inside playVictory) + the bank note (playPayout),
  //                  the three-way stack the WI-7 round-2 verifier caught at -0.90 dBFS in 1 of 20 matches;
  //   flawless win   the same plus the flawless sting;
  //   KO + win       the final contact's whole impact family (strike, throw, ko, clash, counter) + every win sting + the round banner;
  //   KO + defeat    the final contact's impact family + the defeat sting (the losing side's match end).
  const IMPACT = [{ id: 'strike', kind: 'contact' }, { id: 'throw', kind: 'contact' }, { id: 'ko', kind: 'koSweet' }, { id: 'clash', kind: 'clash' }, { id: 'counter', kind: 'counter' }];
  const WIN = [{ id: 'victory', kind: 'fanfare' }, { id: 'fighterVictory', kind: 'fanfare' }, { id: 'bankNote', kind: 'fanfare' }];
  const STACKS = [
    { name: 'win', voices: WIN },
    { name: 'flawless win', voices: [...WIN, { id: 'flawless', kind: 'fanfare' }] },
    { name: 'KO + win (worst case)', voices: [...IMPACT, ...WIN, { id: 'flawless', kind: 'fanfare' }, { id: 'roundBanner', kind: 'ui' }] },
    { name: 'KO + defeat', voices: [...IMPACT, { id: 'defeat', kind: 'fanfare' }] },
  ];
  const stacks = [];
  for (const st of STACKS) {
    let pre = 0, post = 0, qPre = 0, qPost = 0;
    for (let k = 0; k < 5; k += 1) { const c = await render(st.voices, 'chain'); pre = Math.max(pre, peakOf(c.pre)); post = Math.max(post, peakOf(c.post)); }
    for (let k = 0; k < QUANTUM_STARTS; k += 1) { const c = await render(st.voices, 'chain', quantumAt(k)); qPre = Math.max(qPre, peakOf(c.pre)); qPost = Math.max(qPost, peakOf(c.post)); }
    // triangle-inequality bound: the stack's limiter-input peak can never exceed the SUM of its voices' own maxima over the sweep
    const bound = st.voices.reduce((a, v) => a + Math.max(...sweep.find((s) => s.id === v.id).peaks), 0);
    stacks.push({ name: st.name, voices: st.voices.map((v) => v.id), offGridPreDb: db(pre), offGridPostDb: db(post), quantumPreDb: db(qPre), quantumPostDb: db(qPost), sumBoundPreDb: db(bound), renders: 5 + QUANTUM_STARTS });
  }
  // (3) H POSITIVE CONTROLS' calibration: the real win stack plus a trim (dB, on every voice's cue level), bisected so that its post-chain
  //     peak lands on a known level. Each probe reseeds, so the peak is a pure function of the trim and the final render reproduces it.
  const winVoices = STACKS[0].voices;
  const postAt = async (trimDb) => { seed(0xA11CE); return db(peakOf((await render(winVoices, 'chain', T0, trimDb)).post)); };
  const controls = [];
  for (const target of hTargets) {
    let lo = -10, hi = 40;
    for (let i = 0; i < 30; i += 1) { const mid = (lo + hi) / 2; if ((await postAt(mid)) < target) lo = mid; else hi = mid; }
    const trimDb = (lo + hi) / 2;
    controls.push({ target, trimDb, postDb: await postAt(trimDb) });
  }
  // (4) WI-8 HB: the stacks WITH THE BEDS (see the header). Every music and ambience loop of the shipped table is decoded at 48 kHz; the
  //     loudest of each (sample peak of its loop region) is the bed. Mono render, so each bed is the ONE channel that holds its peak.
  const loopsMod = await import('/src/audio/loops.ts');
  const decodeLoop = async (ref) => {
    const bytes = await fetch(`/${ref.url}`).then((r) => r.arrayBuffer());
    const buf = await new OfflineAudioContext(2, 1, SR).decodeAudioData(bytes);
    const a = Math.round(ref.loopStartS * SR);
    const b = Math.round(ref.loopEndS * SR);
    let best = { peak: 0, ch: 0, at: a };
    for (let c = 0; c < buf.numberOfChannels; c += 1) { const d = buf.getChannelData(c); for (let i = a; i < b; i += 1) { const v = Math.abs(d[i]); if (v > best.peak) best = { peak: v, ch: c, at: i }; } }
    return { url: ref.url, ref, buf, decodedLength: buf.length, lengthOk: buf.length === ref.samples, ...best };
  };
  const pickLoudest = async (table) => { const all = []; for (const r of Object.values(table)) all.push(await decodeLoop(r)); return { all, loudest: all.reduce((x, y) => (y.peak > x.peak ? y : x)) }; };
  const music = await pickLoudest(loopsMod.MUSIC_LOOPS);
  const amb = await pickLoudest(loopsMod.AMBIENCE_LOOPS);
  /** A mono bed buffer of `len` frames whose bed peak sample lands on frame `land`. */
  const bedSlice = (ctx, bed, len, land) => {
    const out = ctx.createBuffer(1, len, SR);
    const o = out.getChannelData(0);
    const d = bed.buf.getChannelData(bed.ch);
    const a = Math.round(bed.ref.loopStartS * SR);
    const L = Math.round(bed.ref.loopEndS * SR) - a;
    for (let i = 0; i < len; i += 1) { const k = bed.at - land + i; o[i] = d[a + ((((k - a) % L) + L) % L)]; } // the loop, wrapped
    return out;
  };
  /** The stack + both beds through the chain (post) and without the limiter (pre). `land` = the frame the beds' peaks land on. */
  async function renderBeds(voices, land, withStack = true) {
    const len = Math.ceil(SR * (1.6 + T0));
    const go = async (limited) => {
      const ctx = new OfflineAudioContext(1, len, SR);
      let head = ctx.destination;
      if (limited) { const l = ctx.createDynamicsCompressor(); l.threshold.value = be.LIMITER.thresholdDb; l.ratio.value = be.LIMITER.ratio; l.knee.value = be.LIMITER.kneeDb; l.attack.value = be.LIMITER.attackS; l.release.value = be.LIMITER.releaseS; l.connect(ctx.destination); head = l; }
      const master = ctx.createGain(); master.gain.value = be.MASTER_GAIN; master.connect(head);
      const buses = {};
      for (const b of ['music', 'ambience', 'sfx', 'ui', 'voice']) { const g = ctx.createGain(); g.gain.value = be.BUS_GAIN[b]; g.connect(master); buses[b] = g; } wireTone(ctx, master, buses);
      if (withStack) for (const v of voices) { const p = cues.EVENT_PROFILE[v.kind]; const g = ctx.createGain(); g.gain.value = Math.pow(10, p.gainDb / 20); g.connect(buses[p.bus]); synth.renderSynth(ctx, v.id, T0, g); }
      for (const [bed, bus] of [[music.loudest, 'music'], [amb.loudest, 'ambience']]) {
        const src = ctx.createBufferSource();
        src.buffer = bedSlice(ctx, bed, len, land);
        src.connect(buses[bus]);
        src.start(0);
      }
      return ctx.startRendering();
    };
    return { post: await go(true), pre: await go(false) };
  }
  const argmax = (buf) => { const d = buf.getChannelData(0); let m = 0, at = 0; for (let i = 0; i < d.length; i += 1) { const a = Math.abs(d[i]); if (a > m) { m = a; at = i; } } return at; };
  const bedStacks = [];
  for (const st of STACKS) {
    seed(0xB0D5);
    const alone = await render(st.voices, 'chain');
    const land = argmax(alone.pre); // the stack's own loudest limiter-input sample
    seed(0xB0D5);
    const r = await renderBeds(st.voices, land);
    const bound = stacks.find((x) => x.name === st.name).sumBoundPreDb;
    const boundLin = Math.pow(10, bound / 20) + be.MASTER_GAIN * (be.BUS_GAIN.music * music.loudest.peak + be.BUS_GAIN.ambience * amb.loudest.peak);
    bedStacks.push({ name: st.name, preDb: db(peakOf(r.pre)), postDb: db(peakOf(r.post)), alonePostDb: db(peakOf(alone.post)), landFrame: land, boundPreDb: db(boundLin) });
  }
  const bedsAlone = await renderBeds([], Math.round(0.5 * SR), false);
  // (5) WI-8-R1 (ruling WI-8-R1): HB AS THE GAME PLAYS IT. The stack and the two beds run through the REAL backend (createWebAudioBackend, the real
  //     bus -> DUCK stage -> master -> limiter graph) on an OfflineAudioContext injected through BackendEnv.AudioContextCtor; the cues are started with
  //     backend.startSynth(id, startCtx, bus, gainDb, pan, KIND) exactly as the facade starts them, so the duck each cue triggers is the one duck.ts
  //     (duckProfileFor / duckEnvelope / combineDuck) and the backend's own duckFor / applyDuck compute; the beds are started with backend.startLoop.
  //     Nothing of the duck is re-implemented here. The beds are the loudest music and ambience loops (as in HB above), each bed's loudest sample
  //     landed on the stack's own loudest limiter-input sample (mono: the one channel holding the bed's peak, re-wrapped as a mono WAV and served
  //     through BackendEnv.fetchBytes, so the real decodeLoop / startLoop run on it). Two start paths, the two the backend has:
  //       scheduled  the cues are placed AHEAD of the context clock (startCtx > currentTime), off the sample grid (T0's 0.37-sample phase): the duck is full at the onset;
  //       late       the cues are fired AT the clock (ctx.suspend at a render-quantum boundary, startCtx <= currentTime): duck.ts lays the 15 ms attack from "now".
  const wavOf = (data) => {
    const n = data.length;
    const out = new ArrayBuffer(44 + n * 4);
    const v = new DataView(out);
    const tag = (o, t) => { for (let i = 0; i < t.length; i += 1) v.setUint8(o + i, t.charCodeAt(i)); };
    tag(0, 'RIFF'); v.setUint32(4, 36 + n * 4, true); tag(8, 'WAVE'); tag(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 3, true); v.setUint16(22, 1, true);
    v.setUint32(24, SR, true); v.setUint32(28, SR * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 32, true); tag(36, 'data'); v.setUint32(40, n * 4, true);
    new Float32Array(out, 44, n).set(data);
    return out;
  };
  const wavs = new Map([music.loudest, amb.loudest].map((bed) => [bed.url, wavOf(bed.buf.getChannelData(bed.ch))]));
  const pmOf = (bed) => bed.at - Math.round(bed.ref.loopStartS * SR); // frames from the loop start (where the runtime starts it) to the bed's loudest sample
  const peakFrom = (buf, f0) => { const d = buf.getChannelData(0); let m = 0; for (let i = f0; i < d.length; i += 1) { const a = Math.abs(d[i]); if (a > m) m = a; } return m; };
  /** One render of the real backend. `kinds` false = the cues are started WITHOUT their cue kind (duckProfileFor(undefined) = null: no duck, the page-only override). */
  async function realRun({ voices, beds, onsetS, land, kinds, late, lenFrames, probes = [] }) {
    const ctx = new OfflineAudioContext(1, lenFrames, SR);
    const handlers = [];
    const env = { win: { addEventListener: (t, fn) => handlers.push(fn), removeEventListener: () => undefined }, doc: null, AudioContextCtor: function Ctor() { return ctx; }, nav: null, now: () => 0, storage: null, setInterval: () => 0, fetchBytes: async (url) => wavs.get(url).slice(0) };
    const backend = be.createWebAudioBackend({ debug: false, env });
    backend.install();
    handlers[0]({ isTrusted: true }); // the first-gesture handler builds the graph on the injected context
    if (beds) {
      backend.loadLoop(music.loudest.url, music.loudest.ref);
      backend.loadLoop(amb.loudest.url, amb.loudest.ref);
      for (let i = 0; i < 1000 && !(backend.hasLoop(music.loudest.url) && backend.hasLoop(amb.loudest.url)); i += 1) await new Promise((r) => setTimeout(r, 10));
      if (!(backend.hasLoop(music.loudest.url) && backend.hasLoop(amb.loudest.url))) throw new Error('the bed loops did not decode');
      if (!backend.startLoop('music', music.loudest.url, music.loudest.ref, (land - pmOf(music.loudest)) / SR, 0.001)) throw new Error('music startLoop null');
      if (!backend.startLoop('ambience', amb.loudest.url, amb.loudest.ref, (land - pmOf(amb.loudest)) / SR, 0.001)) throw new Error('ambience startLoop null');
    }
    let firedAt = null;
    const fire = () => {
      firedAt = ctx.currentTime;
      seed(0xB0D5);
      for (const v of voices) { const p = cues.EVENT_PROFILE[v.kind]; backend.startSynth(v.id, onsetS, p.bus, p.gainDb, 0, kinds ? v.kind : undefined); }
    };
    const readings = [];
    const hooks = probes.map((t) => ({ t, fn: () => { const s = backend.backendStats(); readings.push({ t, music: s.musicDuckDb, amb: s.ambienceDuckDb }); } }));
    if (late) hooks.push({ t: onsetS, fn: fire }); else fire();
    hooks.sort((x, y) => x.t - y.t);
    for (const h of hooks) ctx.suspend(h.t).then(() => { h.fn(); ctx.resume(); });
    const out = await ctx.startRendering();
    return { out, firedAt, readings };
  }
  // the stack's own loudest limiter-input frame at a given onset (one draw of the seeded noise, the same draw the real run takes)
  const stackPreFrame = async (voices, onsetS, lenFrames) => {
    seed(0xB0D5);
    const ctx = new OfflineAudioContext(1, lenFrames, SR);
    const master = ctx.createGain(); master.gain.value = be.MASTER_GAIN; master.connect(ctx.destination);
    const buses = {};
    for (const b of ['music', 'ambience', 'sfx', 'ui', 'voice']) { const g = ctx.createGain(); g.gain.value = be.BUS_GAIN[b]; g.connect(master); buses[b] = g; } wireTone(ctx, master, buses);
    for (const v of voices) { const p = cues.EVENT_PROFILE[v.kind]; const g = ctx.createGain(); g.gain.value = Math.pow(10, p.gainDb / 20); g.connect(buses[p.bus]); synth.renderSynth(ctx, v.id, onsetS, g); }
    return argmax(await ctx.startRendering());
  };
  // the stack's onset: a render-quantum boundary far enough in that both beds can START (at their bar 0) and reach their loudest sample on the stack's peak
  const F = 128 * Math.ceil((Math.max(pmOf(music.loudest), pmOf(amb.loudest)) + 24000) / 128);
  const onsetOf = (late) => (late ? F / SR : (F + 0.37) / SR);
  const lenFrames = Math.ceil(SR * (onsetOf(false) + 1.6)) + 128;
  const PATHS = [{ path: 'scheduled', late: false }, { path: 'late', late: true }];
  const SWEEP_MS = [0, 3, 6, 9, 12, 15];
  const played = [];
  const control = [];
  for (const st of STACKS) {
    for (const { path, late } of PATHS) {
      const onsetS = onsetOf(late);
      const land = await stackPreFrame(st.voices, onsetS, lenFrames);
      const common = { voices: st.voices, beds: true, onsetS, land, late, lenFrames };
      // the alignment sweep: the beds' loudest samples land 0, 3, ..., 15 ms BEFORE the stack's own peak (the late path's duck is still ramping inside
      // the first 15 ms, so an earlier landing meets a bed that is less ducked); the judged level is the WORST of them
      const sweepDb = [];
      let firedAt = null;
      for (const ms of SWEEP_MS) {
        const real = await realRun({ ...common, land: land - Math.round((ms * SR) / 1000), kinds: true });
        if (ms === 0) firedAt = real.firedAt;
        sweepDb.push(db(peakFrom(real.out, Math.floor(onsetS * SR))));
      }
      const worstDb = Math.max(...sweepDb);
      played.push({ stack: st.name, path, onsetFrame: Math.floor(onsetS * SR), land, post0Db: sweepDb[0], postDb: worstDb, worstMs: SWEEP_MS[sweepDb.indexOf(worstDb)], sweepDb, firedAt, onsetS });
      if (st.name.startsWith('KO + win')) {
        // the positive control: the SAME real-backend run, the cues started WITHOUT their kind (no duck): the unducked stack over the loudest beds
        const off = await realRun({ ...common, kinds: !stripKinds });
        control.push({ stack: st.name, path, postDb: db(peakFrom(off.out, Math.floor(onsetS * SR))), land });
      }
    }
  }
  // (6) WI-8-R1 DK: the duck stage's depth, read off the real backend (backendStats().musicDuckDb / ambienceDuckDb, the duck stages' own gain nodes)
  //     before the attack starts and mid-hold, for each duck profile a synth voice can trigger, plus the same run WITHOUT the cue kind (the control).
  const dk = [];
  for (const sp of duckSpec) {
    const onsetS = (SR / 2 + 0.37) / SR;
    const runIt = async (kinds) => (await realRun({ voices: [{ id: sp.id, kind: sp.kind }], beds: false, onsetS, land: 0, kinds, late: false, lenFrames: SR * 2, probes: [onsetS - 0.05, onsetS + 0.1] })).readings;
    dk.push({ name: sp.name, real: await runIt(true), off: await runIt(!stripKinds) });
  }
  const beds = {
    music: { url: music.loudest.url, peakDb: db(music.loudest.peak) }, ambience: { url: amb.loudest.url, peakDb: db(amb.loudest.peak) },
    alonePostDb: db(peakOf(bedsAlone.post)), lengths: [...music.all, ...amb.all].map((x) => ({ url: x.url, decodedLength: x.decodedLength, samples: x.ref.samples, ok: x.lengthOk })),
  };
  return { rows, curve, sweep, leakSweep, stacks, controls, bedStacks, beds, played, control, dk, quantumStarts: QUANTUM_STARTS, consts: { BUS_GAIN: be.BUS_GAIN, MASTER_GAIN: be.MASTER_GAIN, LIMITER: be.LIMITER } };
}, H_CONTROLS.map((c) => c.target), LEAK_ID, DUCK_SPEC, CONTROL_STRIPS_KINDS, TONE_ON);
await browser.close();

const f = (x) => (Number.isFinite(x) ? x.toFixed(1).padStart(6) : '  -inf');
console.log(`consts ${JSON.stringify(report.consts)}`);
console.log('voice            kind          bus    HEAD    pre   post   post-HEAD  pre-HEAD   rms(post)  rms post-HEAD');
for (const r of report.rows) console.log(`${r.id.padEnd(16)} ${r.kind.padEnd(13)} ${r.bus.padEnd(6)} ${f(r.headDb)} ${f(r.preDb)} ${f(r.postDb)}   ${f(r.postMinusHeadDb)}    ${f(r.preMinusHeadDb)}    ${f(r.rmsPostDb)}     ${f(r.rmsDiffDb)}`);
console.log('\nlimiter static curve (1 kHz sine, steady state): in dBFS -> out dBFS (net gain)');
for (const c of report.curve) console.log(`  ${String(c.inDb).padStart(4)} -> ${f(c.outDb)}  (${c.gainDb >= 0 ? '+' : ''}${c.gainDb.toFixed(2)} dB)`);
const results = [];
const rec = (n, p, d) => { results.push({ n, p }); console.log(`[ ${p ? 'PASS' : 'FAIL'} ] ${n} :: ${d}`); };
console.log(`\nstart-phase sweep: every voice at ${report.quantumStarts} exact render-quantum starts (the late-play start), limiter-input peak`);
for (const s of report.sweep) { const j = spikesOf(s.peaks); s.medDb = db(j.med); s.maxDb = db(j.max); s.spikes = j.spikes; console.log(`  ${s.id.padEnd(16)} median ${f(s.medDb)}  max ${f(s.maxDb)}  spread ${(s.maxDb - s.medDb).toFixed(1).padStart(5)} dB  spikes ${s.spikes}/${report.quantumStarts}`); }
const spiky = report.sweep.filter((s) => s.spikes > 0);
rec(`S1 no voice carries a start-phase transient: at every exact render-quantum start each voice peaks within ${S1_RATIO}x (${db(S1_RATIO).toFixed(1)} dB) of its own median (seeded noise, deterministic)`,
  spiky.length === 0 && report.sweep.length > 0, spiky.length ? spiky.map((s) => `${s.id} ${s.spikes} spike(s), max ${s.maxDb.toFixed(1)} vs median ${s.medDb.toFixed(1)} dBFS`).join(' | ') : `${report.sweep.length} voices x ${report.quantumStarts} starts clean`);
// S1 positive control 1 (the JUDGE on synthetic linear peak lists). The benign list is built so its max really is 3.9 dB ABOVE ITS MEDIAN (the
// widest benign spread measured, swingQuick); the outlier is the same list with one start 13 dB above the median (the defect, 12.7-20 dB measured).
{
  const med = 0.1;
  const above = (dbAbove) => med * Math.pow(10, dbAbove / 20);
  const benign = Array.from({ length: 48 }, (_, i) => (i < 24 ? above(-(((23 - i) / 23) * 2.2)) : above(((i - 24) / 23) * 3.9)));
  const outlier = benign.map((p, i) => (i === 17 ? above(13) : p));
  const jb = spikesOf(benign), jo = spikesOf(outlier);
  rec('S1 control (judge): ACCEPTS a benign list whose max is 3.9 dB above its median (no flake) and FLAGS one start 13 dB above the median (the defect)', jb.spikes === 0 && jo.spikes === 1 && Math.abs(db(jb.max / jb.med) - 3.9) < 0.01, `benign max ${db(jb.max / jb.med).toFixed(2)} dB over median, spikes ${jb.spikes} (want 0); outlier spikes ${jo.spikes} (want 1); ratio ${S1_RATIO}x = ${db(S1_RATIO).toFixed(2)} dB`);
}
// S1 positive control 2 (REAL RENDER, WI-7-R6): the same sweep for one voice with the gain-1.0 default restored in-page (the pre-voiceGain state).
// It is PAIRED with the real sweep of that voice, which ran through the same function and differs only by the override: the override run must be
// FLAGGED by S1's judge and the real run must be CLEAN. A product that has lost voiceGain() (SPK) therefore fails here too, not only on S1.
{
  const j = spikesOf(report.leakSweep.peaks);
  const clean = spikesOf(report.sweep.find((s) => s.id === report.leakSweep.id).peaks);
  const spreadDb = db(j.max) - db(j.med);
  rec(`S1 control (real render): ${report.leakSweep.id} swept with the gain-1.0 default restored (in-page override) is FLAGGED by the S1 judge at a quantum-boundary start, while its un-overridden sweep is clean`, j.spikes > 0 && clean.spikes === 0, `override: ${j.spikes} spike(s) of ${report.quantumStarts} starts, max ${spreadDb.toFixed(1)} dB over its median (limit ${db(S1_RATIO).toFixed(2)} dB; want >= 1); real sweep: ${clean.spikes} spike(s) (want 0)`);
}
// S1 sweep liveness: the seeding is per START (a different noise draw at each start). A constant seed makes every start of a noise voice identical
// (0.0 dB spread, measured), which would let a first-sample leak hide behind a quiet draw; the per-start draws of swing / swingQuick span 4.1 / 5.1 dB (quietest vs loudest start).
{
  const spans = ['swing', 'swingQuick'].map((id) => { const p = report.sweep.find((s) => s.id === id).peaks; return { id, span: db(Math.max(...p)) - db(Math.min(...p)) }; });
  rec('S1 sweep liveness: the noise draw differs per start (swing and swingQuick each span >= 1 dB between their quietest and loudest start)', spans.every((x) => x.span >= 1), spans.map((x) => `${x.id} ${x.span.toFixed(2)} dB`).join(' | '));
}
console.log('\nsame-instant stacks (5 off-grid renders + the quantum-start renders each; peaks in dBFS):');
console.log('stack                      off-grid pre  post   quantum pre  post   sum-of-voices bound (pre)');
for (const s of report.stacks) console.log(`  ${s.name.padEnd(24)} ${f(s.offGridPreDb)} ${f(s.offGridPostDb)}       ${f(s.quantumPreDb)} ${f(s.quantumPostDb)}     ${f(s.sumBoundPreDb)}    [${s.voices.join(' + ')}]`);
for (const s of report.stacks) {
  const post = Math.max(s.offGridPostDb, s.quantumPostDb);
  rec(`H ${s.name}: post-chain peak <= ${H_LIMIT_DB} dBFS at every start (off-grid and every quantum start), ${s.renders} renders`, hPass(post), `max post-chain ${post.toFixed(2)} dBFS, max limiter input ${Math.max(s.offGridPreDb, s.quantumPreDb).toFixed(2)} dBFS, sum-of-voices bound ${s.sumBoundPreDb.toFixed(2)} dBFS`);
}
const win = report.stacks.find((s) => s.name === 'win');
rec('H win (deterministic bound): the sum of the three win voices\' own maxima stays under the limiter threshold, so no phase alignment of the three can reach -1 dBFS',
  !!win && win.sumBoundPreDb < report.consts.LIMITER.thresholdDb, win ? `bound ${win.sumBoundPreDb.toFixed(2)} dBFS < threshold ${report.consts.LIMITER.thresholdDb} dBFS (below the threshold the limiter's gain is its fixed +1.71 dB makeup, so post <= ${(win.sumBoundPreDb + 1.71).toFixed(2)} dBFS)` : 'win stack missing');
// H positive controls: the SAME judge (hPass) on the win stack calibrated to a known post-chain level, each asserted calibrated to <= H_CAL_TOL_DB.
// -0.9 / -1.1 sit 0.1 dB either side of the limit: a limit drifted to -0.75, -0.5 or 0 accepts the -0.9 control, one drifted to -1.25 or -2
// rejects the -1.1 control, and either fails this gate. The pin below catches a drifted constant directly.
rec('H pin: H_LIMIT_DB is exactly -1 (the headroom the ruling set; a drifted constant fails here and on the controls)', H_LIMIT_DB === -1, `H_LIMIT_DB = ${H_LIMIT_DB}`);
for (const c of report.controls) {
  const want = H_CONTROLS.find((x) => x.target === c.target).want;
  const err = Math.abs(c.postDb - c.target);
  const calibrated = err <= H_CAL_TOL_DB;
  const got = hPass(c.postDb) ? 'ACCEPT' : 'REJECT';
  rec(`H control: the judge must ${want} the win stack calibrated to ${c.target > 0 ? '+' : ''}${c.target} dBFS post-chain (calibration tolerance ${H_CAL_TOL_DB} dB; limit ${H_LIMIT_DB})`, calibrated && got === want, `trim ${c.trimDb.toFixed(3)} dB -> measured ${c.postDb.toFixed(4)} dBFS (error ${err.toFixed(4)} dB, calibrated ${calibrated}), judge says ${got}`);
}
// ---- WI-8 HB: the stacks WITH THE BEDS (ruling WI-7-R1's re-measure) ----
console.log(`\nWI-8 beds under the stacks (INFO, unducked, worst alignment, not gated): music ${report.beds.music.url} sample peak ${f(report.beds.music.peakDb)} dBFS, ambience ${report.beds.ambience.url} ${f(report.beds.ambience.peakDb)} dBFS; the beds alone post-chain ${f(report.beds.alonePostDb)} dBFS`);
console.log('INFO ONLY, NOT GATED (the game never plays a stack over an unducked bed; see HB AS PLAYED below):');
console.log('stack                      alone post   with beds pre  post   bound (pre, stack + beds)');
for (const s of report.bedStacks) console.log(`  ${s.name.padEnd(24)} ${f(s.alonePostDb)}       ${f(s.preDb)} ${f(s.postDb)}   ${f(s.boundPreDb)}`);
rec('HB liveness: the beds are really in the render (alone > -40 dBFS post-chain) and every decoded loop has its table length', report.beds.alonePostDb > -40 && report.beds.lengths.length === 24 && report.beds.lengths.every((x) => x.ok),
  `beds alone ${report.beds.alonePostDb.toFixed(2)} dBFS; ${report.beds.lengths.filter((x) => x.ok).length}/${report.beds.lengths.length} loops decode to their table length`);
for (const s of report.bedStacks) {
  console.log(`[ INFO ] HB ${s.name} WITH THE BEDS, UNDUCKED, peaks aligned (worst case, NOT GATED): post-chain ${s.postDb.toFixed(2)} dBFS (the stack alone ${s.alonePostDb.toFixed(2)}); limiter input ${s.preDb.toFixed(2)} dBFS; bound ${s.boundPreDb.toFixed(2)} dBFS; ${hPass(s.postDb) ? 'within' : 'OVER'} the ${H_LIMIT_DB} dBFS limit`);
}

// ---- WI-8-R1 HB AS PLAYED: the judged row (real backend, the duck each cue triggers, both start paths) ----
console.log('\nWI-8-R1 HB AS PLAYED (real backend: duck.ts + the duck stage; loudest music + ambience beds, peaks aligned on the stack\'s own peak; post-chain peak from the stack onset on):');
console.log('stack                      path        onset frame   stack peak after onset   post-chain: aligned   worst of the sweep (bed peaks 0..15 ms earlier)');
for (const p of report.played) console.log(`  ${p.stack.padEnd(24)} ${p.path.padEnd(10)} ${String(p.onsetFrame).padStart(11)}   ${((p.land - p.onsetFrame) / 48).toFixed(1).padStart(14)} ms   ${f(p.post0Db)}                 ${f(p.postDb)} (at ${p.worstMs} ms)   [${p.sweepDb.map((x) => x.toFixed(2)).join(' ')}]`);
const lateRows = report.played.filter((p) => p.path === 'late');
const schedRows = report.played.filter((p) => p.path === 'scheduled');
rec('HB path liveness: the late-path cues really fired AT the context clock (ctx.currentTime == the quantum-aligned onset inside ctx.suspend) and the scheduled ones were placed AHEAD of it (currentTime 0)',
  lateRows.length === report.bedStacks.length && schedRows.length === report.bedStacks.length && lateRows.every((p) => Math.abs(p.firedAt - p.onsetS) < 1e-9) && schedRows.every((p) => p.firedAt === 0 && p.onsetS > 0),
  `late: ${lateRows.map((p) => p.firedAt.toFixed(6)).join(' / ')} s (onset ${lateRows[0] ? lateRows[0].onsetS.toFixed(6) : '?'} s); scheduled: fired at ${schedRows.map((p) => p.firedAt).join(' / ')}`);
for (const p of report.played) {
  rec(`HB ${p.stack} AS PLAYED, ${p.path} path: post-chain peak <= ${H_LIMIT_DB} dBFS (cues ducked by duck.ts, loudest music + ambience beds, bed peaks 0-15 ms ahead of the stack's peak, the worst counts)`, hPass(p.postDb), `worst post-chain ${p.postDb.toFixed(2)} dBFS (bed peaks ${p.worstMs} ms ahead; aligned ${p.post0Db.toFixed(2)})`);
}
for (const c of report.control) {
  const real = report.played.find((p) => p.stack === c.stack && p.path === c.path);
  rec(`HB control (duck disabled), ${c.path} path: ${c.stack} over the same beds with the cues started WITHOUT their kind (no duck) must FAIL the ${H_LIMIT_DB} dBFS limit, so HB guards the duck`, !hPass(c.postDb) && real.postDb < c.postDb,
    `no duck ${c.postDb.toFixed(2)} dBFS (want > ${H_LIMIT_DB}); as played ${real.postDb.toFixed(2)} dBFS; the duck is worth ${(c.postDb - real.postDb).toFixed(2)} dB`);
}
rec('HB control liveness: both start paths ran a control', report.control.length === 2 && report.control.map((c) => c.path).sort().join() === 'late,scheduled', `${report.control.length} control run(s): ${report.control.map((c) => c.path).join(', ')}`);

// ---- WI-8-R1 DK: the duck stage depth, read off the real backend ----
console.log('\nWI-8-R1 DK duck stage depth (backendStats().musicDuckDb / ambienceDuckDb of the real backend, before the attack and 100 ms into the hold; dB):');
for (const d of report.dk) {
  const spec = DUCK_SPEC.find((x) => x.name === d.name);
  const [pre, mid] = d.real;
  const [preOff, midOff] = d.off;
  console.log(`  ${d.name.padEnd(7)} spec ${String(spec.music).padStart(4)} / ${String(spec.amb).padStart(2)}   before ${f(pre.music)} / ${f(pre.amb)}   mid-hold ${f(mid.music)} / ${f(mid.amb)}   without kind: before ${f(preOff.music)} / ${f(preOff.amb)}  mid-hold ${f(midOff.music)} / ${f(midOff.amb)}`);
  rec(`DK ${d.name}: the duck stage sits at ${spec.music} dB (music) / ${spec.amb} dB (ambience) mid-hold (+-${DUCK_TOL_DB} dB) and at 0 dB before the attack`, d.real.length === 2 && pre.music === 0 && pre.amb === 0 && duckPass(mid, spec), `before ${pre.music} / ${pre.amb}; mid-hold ${mid.music} / ${mid.amb}`);
  rec(`DK control ${d.name}: the same cue started without its kind leaves the stage at 0 dB and the SAME judge REJECTS it`, d.off.length === 2 && midOff.music === 0 && midOff.amb === 0 && !duckPass(midOff, spec), `without kind: mid-hold ${midOff.music} / ${midOff.amb}; judge says ${duckPass(midOff, spec) ? 'ACCEPT' : 'REJECT'}`);
}
{
  const sting = DUCK_SPEC[0];
  const acc = duckPass({ music: sting.music - 0.04, amb: sting.amb + 0.03 }, sting);
  const rejNear = !duckPass({ music: sting.music + 0.1, amb: 0 }, sting);
  const rejFar = !duckPass({ music: -3, amb: 0 }, sting);
  rec(`DK control (judge): accepts the sting reading -12.04 / 0.03 (inside +-${DUCK_TOL_DB} dB), rejects -11.90 / 0 (0.1 dB off) and -3 / 0 (the depth defect)`, acc && rejNear && rejFar, `accept inside ${acc}, reject 0.1 dB off ${rejNear}, reject -3 ${rejFar}`);
}
if (JSON_OUT) fs.writeFileSync(JSON_OUT, JSON.stringify(report, null, 2));
const failed = results.filter((r) => !r.p);
console.log(`\n=== ${results.length - failed.length}/${results.length} PASS ===`);
process.exit(failed.length ? 1 : 0);
