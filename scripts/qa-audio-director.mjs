// AUDIO WI-8 DIRECTOR GATE (AUDIO-SPEC H row 8) — real HEADFUL Chrome on the real audio device against a running dev server, `?audiodebug=1`.
// Every click is a TRUSTED page.mouse click (never el.click()). Exit 0 all pass, 1 any FAIL, 2 cannot measure (never a pass).
//
// THE INSTRUMENT. The bed tap (src/audio/debug/bedTap.ts) hangs at the masterTap point, AFTER master -> limiter, and reports the context
// frame of every click of the placeholder music (a 3 kHz click on each beat, louder on beat one, PLACEHOLDER_CLICK.offsetS after the beat
// line). From those clicks ALONE the gate rebuilds, per scene change, the OUTGOING loop's bar and beat grid (the clicks before the request)
// and the INCOMING loop's bar grid (its clicks after the crossfade is over), and so where the incoming bar 0 really landed. The director's
// own log is used only for the request time it was handed; the landing time is the audio's. It measures graph render time, NOT sound at
// the ear (no microphone): this is stated in every report.
//
//   B0  BOOT       before the first gesture the page has fetched 0 audio bytes (no /assets/audio/ resource); after it, exactly the
//                  mode screen's preload set (the menu loop).
//   B1  BAR        every scene change (menu -> map, map -> menu, menu -> select, select -> arena, arena -> menu) lands on the outgoing loop's
//                  next BAR line when that is within min(bar, 2 s) of the request, else on its next BEAT: |error| <= 5 ms. T3 is clicked 20-150
//                  ms after a bar line on purpose (its next bar is then > 2 s away), so the BEAT branch is exercised live in every run.
//   B2  WAIT       the incoming bar 0 lands <= 2 s after the trusted click (read from the context clock just BEFORE the click).
//   B3  LENGTH     every decoded bed loop has decoded length == the table's `samples` (at the context's rate: samples x rate / 48000). At
//                  48 kHz (no resampling) exact; off 48 kHz Chrome's resampling decode may come out ONE frame short (WI-8-R2: menu
//                  855539 / 855540 at 44.1 kHz, measured by the verifier), so exactly that one frame is tolerated there and no more.
//   B5  MEMORY     (WI-8-R2) a fresh page walks all 10 arenas through the campaign path (map, select, stake, vsIntro, matchEnd), each step
//                  held 3.6 s (past the longest bar wait + crossfade) and sampled every ~100 ms: at EVERY sample at most 2 MUSIC buffers are
//                  decoded and stats().decodedBytes <= 96 MB (spec C eviction, G3), the bytes equal the sum of the decoded list, and every
//                  arena's music really started (the walk was live). The peak is reported.
//   B4  NO-OPS     charSelect -> stake (select -> select) and every round of the match add NO music start (no restart between rounds); the
//                  arena music and ambience each start exactly once per match of >= 2 rounds (counted from a page-side phase log);
//                  ambience fades in over 1.5 s at vsIntro, out over 2 s at matchEnd (the log's fade lengths).
//   M   SILENCE    on the map (music + ambience): the beds are audible (positive control, > -45 dBFS on the masterTap); MUTED (trusted click)
//                  the tap reads < -90 dBFS with the beds still running; unmuted, music = 0 leaves the ambience audible (the ambience bus
//                  is live) and music = 0 + ambience = 0 reads < -90 dBFS; restoring the levels brings the beds back.
//   V   VISIBILITY a hidden page suspends the context (state 'suspended', the clock frozen: the liveness of the hide); back to visible the
//                  context runs, the beds are audible again, the director added no transition and no start (no backlog, no replay) and
//                  the map's beat grid continues on the same phase (+-5 ms).
//   G2  HEADROOM   (WI-7-R1) with the map's music AND ambience running, the win stack (playVictory + playPayout) x24 through the real
//                  facade: masterTap peak <= -1 dBFS (and audible, and the beds running throughout).
//   C   CONTROLS   the judges run on synthetic grids: an incoming bar 0 4 ms off the bar (accept) / 6 ms off (reject), a wait of 1.99 s
//                  (accept) / 2.01 s (reject), a decoded length one sample short (reject); and LIVE: a second fresh context with
//                  `&bedbias=20` (every music change lands 20 ms late, debug only) must MEASURE 20 +- 3 ms and be REJECTED by B1.
//                  C4 also: one frame short off 48 kHz ACCEPTED, two frames short REJECTED. C6 judge: 2 music / 96 MB accepted, 3 music or
//                  96 MB + 1 B rejected. C7 LIVE: a fresh page with `&bedevict=0` (the eviction off, debug only) walks the same arenas and
//                  B5 must REJECT it.
//
// Usage: node scripts/qa-audio-director.mjs [--port 5351] [--json out.json] [--no-control]
import fs from 'node:fs';
import { boostPriority, launchBrowser, sleep, trustedClick } from './lib/syncDriver.mjs';

const argv = process.argv.slice(2);
const opt = (n, d) => { const i = argv.indexOf('--' + n); return i === -1 ? d : argv[i + 1]; };
const PORT = opt('port', '5351');
const JSON_OUT = opt('json', null);
const NO_CONTROL = argv.includes('--no-control');
const BAR_TOL_MS = 5;
const MAX_WAIT_S = 2;
const BIAS_MS = 20;
const BIAS_TOL_MS = 3;
const results = [];
const numbers = { transitions: [], control: [] };
const rec = (n, p, d) => { results.push({ n, p, d }); console.log(`${p ? '[ PASS ]' : '[ FAIL ]'} ${n} :: ${d}`); };
const info = (s) => console.log(`[ INFO ] ${s}`);
const dbOf = (lin) => (typeof lin === 'number' && lin > 0 ? 20 * Math.log10(lin) : -Infinity);
const dbStr = (x) => (Number.isFinite(x) ? `${x.toFixed(1)} dBFS` : 'silent (-inf)');

// ---- the judges (node side: the controls run the SAME functions) ---------------------------------------------------------------------------
const wrap = (x, p) => ((x % p) + p) % p;
/** Robust grid phase of `times` on period `p`: the phase most clicks agree with (+-tol), refined by their mean. Null with < minN inliers. */
export function gridPhase(times, p, { tol = 0.003, minN = 3 } = {}) {
  let best = null;
  for (const t of times) {
    const c = wrap(t, p);
    const inl = times.filter((u) => { const d = wrap(u - c + p / 2, p) - p / 2; return Math.abs(d) <= tol; });
    if (!best || inl.length > best.inl.length) best = { c, inl };
  }
  if (!best || best.inl.length < minN) return null;
  const mean = best.inl.reduce((a, u) => a + (wrap(u - best.c + p / 2, p) - p / 2), 0) / best.inl.length;
  return { phase: wrap(best.c + mean, p), n: best.inl.length, of: times.length };
}
/** The first grid line (phase + k * p) at or after t. */
const lineAtOrAfter = (phase, p, t) => phase + Math.ceil((t - phase) / p - 1e-9) * p;
/**
 * One scene change, from the tap's clicks. `out` / `inn`: { clicks: [{ctxS, peak}], beatS, beatsPerBar }. Bar clicks are the loud ones
 * (>= 0.6 x the loudest inlier). The incoming bar 0 is the incoming bar grid line in [requestCtx, requestCtx + bar). The expected landing
 * is the outgoing's first bar line >= request + 50 ms if that is within min(bar, 2 s), else its first beat line >= request + 50 ms.
 */
export function judgeTransition({ out, inn, requestCtx, clickCtx, offsetS = 0 }) {
  const beatOut = gridPhase(out.clicks.map((c) => c.ctxS - offsetS), out.beatS);
  const barS = out.beatS * out.beatsPerBar;
  const barInS = inn.beatS * inn.beatsPerBar;
  const loud = (clicks, beat, p) => {
    if (!beat) return [];
    const inl = clicks.filter((c) => Math.abs(wrap(c.ctxS - offsetS - beat.phase + p / 2, p) - p / 2) <= 0.003);
    const max = Math.max(0, ...inl.map((c) => c.peak));
    return inl.filter((c) => c.peak >= 0.6 * max).map((c) => c.ctxS - offsetS);
  };
  const barOut = gridPhase(loud(out.clicks, beatOut, out.beatS), barS, { minN: 1 });
  const beatIn = gridPhase(inn.clicks.map((c) => c.ctxS - offsetS), inn.beatS);
  const barIn = gridPhase(loud(inn.clicks, beatIn, inn.beatS), barInS, { minN: 1 });
  if (!beatOut || !barOut || !beatIn || !barIn) return { measurable: false, why: `grid not found (out beat ${!!beatOut}, out bar ${!!barOut}, in beat ${!!beatIn}, in bar ${!!barIn})` };
  const landed = lineAtOrAfter(barIn.phase, barInS, requestCtx);
  const nextBar = lineAtOrAfter(barOut.phase, barS, requestCtx + 0.05);
  const nextBeat = lineAtOrAfter(beatOut.phase, out.beatS, requestCtx + 0.05);
  const capS = Math.min(barS, MAX_WAIT_S);
  const barDue = nextBar - requestCtx;
  // within 30 ms of the cap either answer is the rule (the request time is read, not known to the sample)
  const ambiguous = Math.abs(barDue - capS) < 0.03;
  const errBar = (landed - nextBar) * 1000;
  const errBeat = (landed - nextBeat) * 1000;
  const expect = ambiguous ? (Math.abs(errBar) <= Math.abs(errBeat) ? 'bar' : 'beat') : barDue <= capS ? 'bar' : 'beat';
  const errMs = expect === 'bar' ? errBar : errBeat;
  const waitS = landed - clickCtx;
  return { measurable: true, expect, ambiguous, errMs, waitS, landed, nextBar, nextBeat, barOk: Math.abs(errMs) <= BAR_TOL_MS, waitOk: waitS <= MAX_WAIT_S, nOut: beatOut.n, nIn: beatIn.n };
}
// WI-8-R2: at 48 kHz exact; off 48 kHz the resampling decode may be ONE frame short (Chrome, 44.1 kHz), never more, never long.
export const judgeLength = (l) => (l.sampleRate === 48000 ? l.decodedLength === l.samples : l.decodedLength === l.expectedAtRate || l.decodedLength === l.expectedAtRate - 1);
// WI-8-R2 (B5): spec C eviction + G3.
export const MUSIC_DECODED_MAX = 2;
export const DECODED_BYTES_MAX = 96 * 1024 * 1024;
export const judgeMemory = (m) => m.music <= MUSIC_DECODED_MAX && m.bytes <= DECODED_BYTES_MAX;
const WALK_ARENAS = ['docks', 'torii', 'bamboo', 'snowfang', 'kawa', 'shrine', 'pagoda', 'gorge', 'moat', 'sanctum'];
const WALK_PHASES = ['campaignMap', 'charSelect', 'stake', 'vsIntro', 'matchEnd'];
const STEP_MS = 3600;

// ---- the in-gate judge controls (synthetic grids, the same functions) -----------------------------------------------------------------------
function synthClicks(start, beatS, n, bpb = 4, off = 0.04) {
  return Array.from({ length: n }, (_, i) => ({ ctxS: start + i * beatS + off, peak: i % bpb === 0 ? 0.13 : 0.05 }));
}
function controls() {
  const outBeat = 0.6; // 100 BPM
  const inBeat = 0.625; // 96 BPM
  const anchor = 10;
  const req = 12.0; // next bar of the outgoing (10 + 2.4 = 12.4) is 0.4 s away: a BAR change
  const out = { clicks: synthClicks(anchor, outBeat, 4 * 4), beatS: outBeat, beatsPerBar: 4 };
  const mk = (shiftS) => {
    const s = 12.4 + shiftS; // the outgoing's next bar line (12.4) plus the planted error; the incoming clicks from its 3rd bar on
    const inn = { clicks: Array.from({ length: 8 }, (_, i) => ({ ctxS: s + (8 + i) * inBeat + 0.04, peak: (8 + i) % 4 === 0 ? 0.13 : 0.05 })), beatS: inBeat, beatsPerBar: 4 };
    return judgeTransition({ out: { ...out, clicks: out.clicks.filter((c) => c.ctxS < req) }, inn, requestCtx: req, clickCtx: req - 0.02, offsetS: 0.04 });
  };
  const ok4 = mk(0.004);
  const bad6 = mk(0.006);
  rec('C1 judge control: an incoming bar 0 4 ms off the bar line is ACCEPTED, 6 ms off is REJECTED (inside the +-5 ms band, 1 ms either side)',
    ok4.measurable && ok4.barOk && Math.abs(ok4.errMs - 4) < 0.1 && bad6.measurable && !bad6.barOk && Math.abs(bad6.errMs - 6) < 0.1,
    `4 ms -> err ${ok4.errMs?.toFixed(2)} ms ${ok4.barOk ? 'accepted' : 'REJECTED'}; 6 ms -> err ${bad6.errMs?.toFixed(2)} ms ${bad6.barOk ? 'ACCEPTED' : 'rejected'}`);
  // the beat branch: request 0.3 s after a bar line, the next bar 2.1 s away > 2 s
  const req2 = 12.7;
  const out2 = { clicks: synthClicks(anchor, outBeat, 5 * 4).filter((c) => c.ctxS < req2), beatS: outBeat, beatsPerBar: 4 };
  const inn2 = (s) => ({ clicks: Array.from({ length: 8 }, (_, i) => ({ ctxS: s + (8 + i) * inBeat + 0.04, peak: (8 + i) % 4 === 0 ? 0.13 : 0.05 })), beatS: inBeat, beatsPerBar: 4 });
  const beatOk = judgeTransition({ out: out2, inn: inn2(13.0), requestCtx: req2, clickCtx: req2, offsetS: 0.04 });
  const barWrong = judgeTransition({ out: out2, inn: inn2(14.8), requestCtx: req2, clickCtx: req2, offsetS: 0.04 });
  rec('C2 judge control: past the 2 s cap the change must take the next BEAT (accepted); taking the far bar instead is REJECTED (wait 2.1 s, and it is not the beat)',
    beatOk.expect === 'beat' && beatOk.barOk && beatOk.waitOk && !(barWrong.barOk && barWrong.waitOk),
    `beat landing: expect ${beatOk.expect}, err ${beatOk.errMs?.toFixed(2)} ms, wait ${beatOk.waitS?.toFixed(3)} s; bar landing: err ${barWrong.errMs?.toFixed(1)} ms, wait ${barWrong.waitS?.toFixed(3)} s -> ${barWrong.barOk && barWrong.waitOk ? 'ACCEPTED' : 'rejected'}`);
  const w = (s) => s <= MAX_WAIT_S;
  rec('C3 judge control: a wait of 1.99 s is ACCEPTED and 2.01 s REJECTED', w(1.99) && !w(2.01), `1.99 -> ${w(1.99)}, 2.01 -> ${w(2.01)}`);
  const l = { url: 'x', decodedLength: 931200, samples: 931200, sampleRate: 48000, expectedAtRate: 931200 };
  const l44 = { ...l, sampleRate: 44100, decodedLength: 855540, expectedAtRate: 855540 };
  rec('C4 judge control: at 48 kHz equal ACCEPTED and one sample short REJECTED; at 44.1 kHz equal and ONE frame short ACCEPTED, TWO frames short, one long, or the 48 kHz length REJECTED',
    judgeLength(l) && !judgeLength({ ...l, decodedLength: 931199 }) && judgeLength(l44) && judgeLength({ ...l44, decodedLength: 855539 }) && !judgeLength({ ...l44, decodedLength: 855538 }) && !judgeLength({ ...l44, decodedLength: 855541 }) && !judgeLength({ ...l44, decodedLength: 931200 }),
    '48k: 931200 accepted, 931199 rejected; 44.1k: 855540 + 855539 accepted, 855538 / 855541 / 931200 rejected');
  const MB = 1024 * 1024;
  rec('C6 judge control: 2 music buffers / 96 MB decoded ACCEPTED; 3 music buffers, or 96 MB + 1 byte, REJECTED',
    judgeMemory({ music: 2, bytes: 96 * MB }) && !judgeMemory({ music: 3, bytes: 10 * MB }) && !judgeMemory({ music: 1, bytes: 96 * MB + 1 }),
    `limits ${MUSIC_DECODED_MAX} music / ${DECODED_BYTES_MAX} B`);
}

// ---- B5 / C7 the memory walk (WI-8-R2) --------------------------------------------------------------------------------------------------------
// The walk drives the APP's own engine instance (the import URL the app used, so an HMR stamp cannot hand it a second instance) through the
// director's one entry point, beds.update(), exactly as the glue does; the trusted click unlocks the context first.
async function memoryWalk(browser, { evictOff = false, stopAtFirstFail = false } = {}) {
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e.message || e)));
  await page.goto(`http://127.0.0.1:${PORT}/?audiodebug=1${evictOff ? '&bedevict=0' : ''}`, { waitUntil: 'networkidle2', timeout: 180000 });
  await sleep(800);
  const id = await page.evaluate(() => ({ marker: !!window.__standoffAudio, decodedFn: typeof window.__standoffAudio?.bedDecoded === 'function', evict: window.__standoffAudio?.bedEviction ?? null }));
  if (!id.marker || !id.decodedFn) return { context, abort: `:${PORT} is not serving the WI-8-R2 build (no bedDecoded) ${JSON.stringify(id)}` };
  if (id.evict !== !evictOff) return { context, abort: `bedevict not applied (want eviction ${!evictOff}, page says ${id.evict})` };
  await trustedClick(page, 'PRESS TO BEGIN', { wait: 1500 });
  const musicUrls = await page.evaluate(async () => { const m = await import('/src/audio/loops.ts'); return Object.values(m.MUSIC_LOOPS).map((r) => r.url); });
  const sample = () => page.evaluate((mu) => {
    const a = window.__standoffAudio;
    const d = a.bedDecoded();
    return { music: d.filter((x) => mu.includes(x.url)).length, loops: d.length, bytes: a.stats().decodedBytes, sum: d.reduce((n, x) => n + x.bytes, 0), scene: a.beds()?.music?.scene ?? null, urls: d.map((x) => x.url.split('/').slice(-2).join('/')) };
  }, musicUrls);
  const update = (phase, arenaId) => page.evaluate(async (ph, ar) => {
    const url = performance.getEntriesByType('resource').map((e) => e.name).find((n) => /\/src\/audio\/engine\.ts(\?|$)/.test(n)) ?? '/src/audio/engine.ts';
    const m = await import(url);
    m.getAudioEngine().beds.update({ phase: ph, arenaId: ar, p1Id: 'gargoyle-spear', p2Id: 'sora-yari', selectableIds: ['gargoyle-spear'] });
  }, phase, arenaId);
  const out = { context, abort: null, steps: 0, samples: 0, peakMusic: 0, peakBytes: 0, peakAt: null, firstFail: null, accountingOk: true, arenasStarted: 0, rows: [], errors };
  walk: for (const a of WALK_ARENAS) {
    for (const ph of WALK_PHASES) {
      await update(ph, a);
      out.steps += 1;
      const t0 = Date.now();
      let row = { arena: a, phase: ph, maxMusic: 0, maxBytes: 0, n: 0, last: null };
      while (Date.now() - t0 < STEP_MS) {
        const m = await sample();
        out.samples += 1;
        row.n += 1;
        row.last = m;
        row.maxMusic = Math.max(row.maxMusic, m.music);
        row.maxBytes = Math.max(row.maxBytes, m.bytes);
        if (m.bytes !== m.sum) out.accountingOk = false;
        if (m.music > out.peakMusic || m.bytes > out.peakBytes) out.peakAt = `${a}/${ph}`;
        out.peakMusic = Math.max(out.peakMusic, m.music);
        out.peakBytes = Math.max(out.peakBytes, m.bytes);
        if (!judgeMemory(m) && !out.firstFail) out.firstFail = { arena: a, phase: ph, ...m };
        if (out.firstFail && stopAtFirstFail) {
          out.rows.push(row);
          break walk;
        }
        await sleep(100);
      }
      out.rows.push({ ...row, last: { music: row.last?.music, bytes: row.last?.bytes, scene: row.last?.scene, urls: row.last?.urls } });
    }
  }
  const b = await page.evaluate(() => window.__standoffAudio.beds());
  out.arenasStarted = WALK_ARENAS.filter((a) => (b?.starts?.[`music:arena:${a}`] ?? 0) >= 1).length;
  return out;
}

// ---- one session ------------------------------------------------------------------------------------------------------------------------------
async function session(browser, { biasMs = 0, full = true }) {
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e.message || e)));
  const url = `http://127.0.0.1:${PORT}/?audiodebug=1${biasMs ? `&bedbias=${biasMs}` : ''}`;
  await page.goto(url, { waitUntil: 'networkidle2', timeout: 180000 });
  await sleep(800);
  const cdp = await page.createCDPSession();
  const cdpEval = async (expression) => (await cdp.send('Runtime.evaluate', { expression, userGesture: false, awaitPromise: true, returnByValue: true })).result?.value;
  const id = JSON.parse(await cdpEval(`(async () => {
    const d = await fetch('/src/audio/director.ts').then((r) => (r.ok ? r.text() : '')).catch(() => '');
    const api = window.__standoffAudio;
    return JSON.stringify({ director: d.includes('sceneTransition') && d.includes('preloadSetFrom'), marker: !!api, debug: !!api?.debug, beds: typeof api?.beds === 'function', tap: typeof api?.bedTap === 'function', bias: api?.bedBiasMs ?? null });
  })()`));
  if (!id.director || !id.marker || !id.debug || !id.beds || !id.tap) return { abort: `:${PORT} is not serving the WI-8 director build ${JSON.stringify(id)}` };
  if ((id.bias ?? 0) !== biasMs) return { abort: `bedbias not applied (want ${biasMs}, page says ${id.bias})` };
  const loops = JSON.parse(await cdpEval(`(async () => { const m = await import('/src/audio/loops.ts'); return JSON.stringify({ music: m.MUSIC_LOOPS, ambience: m.AMBIENCE_LOOPS, click: m.PLACEHOLDER_CLICK }); })()`));
  const audioResources = () => cdpEval(`JSON.stringify(performance.getEntriesByType('resource').map((e) => e.name).filter((n) => n.includes('/assets/audio/')))`).then((s) => JSON.parse(s).map((u) => u.replace(/^https?:\/\/[^/]+\//, '')));
  const phase = () => page.evaluate(() => document.querySelector('.fr-viewport')?.getAttribute('data-phase') ?? null);
  const beds = () => page.evaluate(() => window.__standoffAudio.beds());
  const ctxNow = () => page.evaluate(() => window.__standoffAudio.ctxTime());
  const tap = () => page.evaluate(() => window.__standoffAudio.bedTap() ?? []);
  const peak = () => page.evaluate(() => window.__standoffAudio.masterPeak());
  const resetPeak = () => page.evaluate(() => window.__standoffAudio.resetMasterPeak());
  // the APP's own prefsStore instance (after an HMR update the app imports it with ?t=<stamp>; a bare import is a second, unseen instance)
  const prefs = (patch) => page.evaluate(async (p) => { const m = await import(performance.getEntriesByType('resource').map((e) => e.name).find((n) => /\/src\/audio\/prefsStore\.ts(\?|$)/.test(n)) ?? '/src/audio/prefsStore.ts'); m.updateAudioPrefs(p); }, patch);
  const sceneRef = (scene) => loops.music[scene === 'map' && !loops.music.map ? 'menu' : scene];
  const out = { transitions: [], abort: null, page, context, errors };

  // B0: boot fetched nothing
  const beforeGesture = await audioResources();
  const titleOk = await page.evaluate(() => /PRESS TO BEGIN/.test(document.body.innerText));
  if (full) rec('B0 boot: 0 audio bytes before the first gesture (title on screen, no /assets/audio/ resource)', titleOk && beforeGesture.length === 0, `title ${titleOk}, audio resources ${JSON.stringify(beforeGesture)}`);

  /** Click, then wait for the director to log the change of `bus` to `to`, then wait `settleS` so the incoming grid is long enough. */
  async function trigger(label, click, wantScene, { settleS = 8.5, clickless = false, afterBar = false } = {}) {
    const wants = typeof wantScene === 'function' ? wantScene : (sc) => sc === wantScene;
    const b0 = await beds();
    const prev = b0?.music;
    const n0 = b0?.transitions?.length ?? 0;
    if (afterBar && prev?.bpm) {
      // click 20-150 ms after one of the outgoing loop's bar lines, so its next bar is > 2 s away and the change must take the BEAT
      const barS = (240 / prev.bpm) * (prev.beatsPerBar / 4);
      for (let k = 0; k < 400; k += 1) {
        const ph = (((await ctxNow()) - prev.anchorCtx) % barS + barS) % barS;
        if (ph >= 0.02 && ph <= 0.15) break;
        await sleep(ph > barS - 0.3 ? 5 : 60);
      }
    }
    const clickCtx = await ctxNow();
    if (!(await click())) return { label, error: `could not click for ${label}` };
    let row = null;
    for (let k = 0; k < 60 && !row; k += 1) {
      await sleep(100);
      const b = await beds();
      const rows = (b?.transitions ?? []).slice(clickless ? 0 : n0).filter((t) => t.bus === 'music' && typeof t.to === 'string' && wants(t.to) && t.on !== 'superseded');
      row = (clickless ? rows[rows.length - 1] : rows[0]) ?? null; // clickless: the phase change may have been logged before this call
    }
    if (!row) return { label, error: `no music change to ${String(wantScene)} was logged` };
    const scene = row.to;
    await sleep(settleS * 1000);
    const clicks = await tap();
    const outRef = row.from ? sceneRef(row.from) : null;
    const outAnchor = prev?.scene === row.from ? prev.anchorCtx : 0;
    const inRef = sceneRef(scene);
    const t = {
      label, from: row.from ?? null, to: scene, on: row.on, requestCtx: row.requestCtx, clickCtx: clickless ? row.requestCtx : clickCtx, loggedAt: row.atCtx,
      out: outRef ? { clicks: clicks.filter((c) => c.ctxS < row.requestCtx && c.ctxS > Math.max(row.requestCtx - 4, outAnchor + 1.7)), beatS: 60 / outRef.bpm, beatsPerBar: outRef.beatsPerBar } : null,
      inn: { clicks: clicks.filter((c) => c.ctxS > row.requestCtx + 3.7 && c.ctxS < row.requestCtx + 3.7 + 4.4), beatS: 60 / inRef.bpm, beatsPerBar: inRef.beatsPerBar },
    };
    if (t.out) Object.assign(t, judgeTransition({ out: t.out, inn: t.inn, requestCtx: t.requestCtx, clickCtx: t.clickCtx, offsetS: loops.click.offsetS }));
    out.transitions.push(t);
    return t;
  }
  const report = (t) => {
    if (t.error) return rec(`B1/B2 ${t.label}`, false, t.error);
    if (!t.measurable) return rec(`B1/B2 ${t.label}`, false, `cannot measure: ${t.why} (out clicks ${t.out?.clicks.length}, in clicks ${t.inn.clicks.length})`);
    info(`${t.label}: ${t.from} -> ${t.to}: expected on the outgoing ${t.expect}${t.ambiguous ? ' (at the cap)' : ''}, director logged '${t.on}'; tap-measured landing ${t.landed.toFixed(4)} s, error ${t.errMs.toFixed(2)} ms, wait from the click ${t.waitS.toFixed(3)} s (grid from ${t.nOut} outgoing / ${t.nIn} incoming clicks; the director's own landing ${(t.loggedAt).toFixed(4)} s)`);
  };

  // ---- title -> mode: the menu cue starts --------------------------------------------------------------------------------------------
  if (!(await trustedClick(page, 'PRESS TO BEGIN', { wait: 900 }))) return { ...out, abort: 'no PRESS TO BEGIN' };
  for (let k = 0; k < 50; k += 1) { if ((await beds())?.music?.scene === 'menu' && (await page.evaluate(() => window.__standoffAudio.bedTapReady()))) break; await sleep(100); }
  // a page-side phase log (a MutationObserver on the viewport's data-phase), so no short phase is missed between two polls
  await page.evaluate(() => {
    window.__wi8Phases = [];
    const root = document.querySelector('.fr-viewport');
    const note = () => window.__wi8Phases.push(root?.getAttribute('data-phase') ?? null);
    note();
    if (root) new MutationObserver(note).observe(root, { attributes: true, attributeFilter: ['data-phase'] });
  });
  const b1 = await beds();
  if (b1?.music?.scene !== 'menu') return { ...out, abort: `the menu cue never started (${JSON.stringify(b1?.music)})` };
  if (full) {
    await sleep(600);
    const afterGesture = await audioResources();
    rec('B0 the first gesture fetches exactly the mode screen\'s preload set (the menu loop; the fighter / UI / voice manifests are status synth)', JSON.stringify([...new Set(afterGesture)].sort()) === JSON.stringify([loops.music.menu.url]), JSON.stringify([...new Set(afterGesture)]));
  }
  await sleep(4200);

  // ---- menu -> map -------------------------------------------------------------------------------------------------------------------
  report(await trigger('T1 menu -> map (CONQUEST MAP)', () => trustedClick(page, 'CONQUEST MAP', { wait: 0 }), 'map'));
  if (!full) return out;

  // ---- on the map: M (silence through the bus), G2 (headroom with both beds), V (visibility) ----------------------------------------
  const bm = await beds();
  const window_ = async (ms) => { await resetPeak(); await sleep(ms); return peak(); };
  const audible = await window_(1500);
  rec('M0 positive control: on the map the beds are audible on the masterTap (music + ambience playing)', dbOf(audible.peak) > -45 && bm?.music?.scene === 'map' && bm?.ambience?.bed === 'map', `peak ${dbStr(dbOf(audible.peak))}, music ${bm?.music?.scene}, ambience ${bm?.ambience?.bed}, polls ${audible.polls}`);
  numbers.mapPeakDb = dbOf(audible.peak);
  const startsBefore = JSON.stringify(bm?.starts);
  await page.evaluate(() => document.querySelector('.fr-audio-mute')?.scrollIntoView());
  const muteBox = await page.evaluate(() => { const r = document.querySelector('.fr-audio-mute')?.getBoundingClientRect(); return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null; });
  if (!muteBox) return { ...out, abort: 'no mute button' };
  await page.mouse.click(muteBox.x, muteBox.y);
  await sleep(300);
  const muted = await window_(1500);
  const bmMuted = await beds();
  rec('M1 MUTED (trusted click): the masterTap reads < -90 dBFS while the beds keep running (the mute is the master gain, downstream)', dbOf(muted.peak) < -90 && muted.polls > 20 && bmMuted?.music?.scene === 'map' && JSON.stringify(bmMuted?.starts) === startsBefore,
    `peak ${dbStr(dbOf(muted.peak))} over ${muted.polls} polls, master gain ${muted.gains?.master}, music ${bmMuted?.music?.scene}, starts unchanged ${JSON.stringify(bmMuted?.starts) === startsBefore}`);
  await page.mouse.click(muteBox.x, muteBox.y);
  await sleep(300);
  const back = await window_(1500);
  await prefs({ music: 0 });
  await sleep(200);
  const ambOnly = await window_(1500);
  await prefs({ ambience: 0 });
  await sleep(200);
  const none = await window_(1500);
  await prefs({ music: 1, ambience: 1 });
  await sleep(200);
  const restored = await window_(1500);
  rec('M2 unmuted the beds return; music = 0 leaves the ambience audible (its bus is live) and below the full bed; music = 0 + ambience = 0 reads < -90 dBFS; restored they return',
    dbOf(back.peak) > -45 && dbOf(ambOnly.peak) > -80 && dbOf(ambOnly.peak) < dbOf(back.peak) && dbOf(none.peak) < -90 && none.polls > 20 && dbOf(restored.peak) > -45,
    `unmuted ${dbStr(dbOf(back.peak))}; music 0: ${dbStr(dbOf(ambOnly.peak))} (music bus ${ambOnly.gains?.music}, ambience bus ${ambOnly.gains?.ambience}); both 0: ${dbStr(dbOf(none.peak))} over ${none.polls} polls; restored ${dbStr(dbOf(restored.peak))}`);

  // G2 with the beds (WI-7-R1): the win stack x24 through the real facade, music and ambience playing
  await resetPeak();
  const G2_FIRES = 24;
  for (let k = 0; k < G2_FIRES; k += 1) {
    await page.evaluate(async () => { const fa = await import('/src/audio/fightAudio.ts'); fa.playVictory(); fa.playPayout(); });
    await sleep(900);
  }
  await sleep(600);
  const g2 = await peak();
  const bg = await beds();
  numbers.g2WithBeds = { peakDb: dbOf(g2.peak), limiterReductionDb: g2.limiterReductionDb, polls: g2.polls, fires: G2_FIRES };
  rec(`G2 (WI-7-R1) headroom WITH THE BEDS: the win stack x${G2_FIRES} over the map's music + ambience, masterTap peak <= -1 dBFS (and audible)`,
    dbOf(g2.peak) <= -1 && dbOf(g2.peak) > -30 && bg?.music?.scene === 'map' && bg?.ambience?.bed === 'map',
    `peak ${dbStr(dbOf(g2.peak))}, limiter reduction ${g2.limiterReductionDb?.toFixed(2)} dB, ${g2.polls} polls, beds ${bg?.music?.scene}/${bg?.ambience?.bed}`);

  // V: visibility
  const vb = await beds();
  const ctxA = await ctxNow();
  const other = await context.newPage();
  await other.bringToFront();
  await sleep(1500);
  const hidden = await page.evaluate(() => ({ vis: document.visibilityState, state: window.__standoffAudio.stats()?.state, t1: window.__standoffAudio.ctxTime() }));
  await sleep(600);
  const t2 = await ctxNow();
  await page.bringToFront();
  await sleep(1500);
  const shown = await page.evaluate(() => ({ vis: document.visibilityState, state: window.__standoffAudio.stats()?.state }));
  const resumed = await window_(1500);
  await sleep(2500);
  const va = await beds();
  const clicksV = await tap();
  const beatS = 60 / sceneRef('map').bpm;
  const pre = gridPhase(clicksV.filter((c) => c.ctxS < ctxA && c.ctxS > ctxA - 4).map((c) => c.ctxS), beatS);
  const post = gridPhase(clicksV.filter((c) => c.ctxS > hidden.t1 + 0.5).map((c) => c.ctxS), beatS);
  const drift = pre && post ? (wrap(post.phase - pre.phase + beatS / 2, beatS) - beatS / 2) * 1000 : NaN;
  await other.close();
  rec('V hidden: the context suspends and its clock freezes (the hide happened); visible: it runs, the beds are audible, the director added no transition / start, the beat grid continues (+-5 ms)',
    hidden.vis === 'hidden' && hidden.state === 'suspended' && Math.abs(t2 - hidden.t1) < 1e-6 && shown.vis === 'visible' && shown.state === 'running' && dbOf(resumed.peak) > -45 &&
      va?.transitions?.length === vb?.transitions?.length && JSON.stringify(va?.starts) === JSON.stringify(vb?.starts) && va?.music?.anchorCtx === vb?.music?.anchorCtx && Math.abs(drift) <= 5,
    `hidden: ${hidden.vis}/${hidden.state}, clock ${hidden.t1?.toFixed(4)} -> ${t2?.toFixed(4)}; visible: ${shown.vis}/${shown.state}, peak ${dbStr(dbOf(resumed.peak))}; transitions ${vb?.transitions?.length} -> ${va?.transitions?.length}, starts same ${JSON.stringify(va?.starts) === JSON.stringify(vb?.starts)}; grid drift ${Number.isFinite(drift) ? drift.toFixed(2) : 'n/a'} ms (${pre?.n}/${post?.n} clicks)`);
  await sleep(3000); // the map grid needs history again before the next change

  // ---- map -> menu, menu -> select, select (no-op) -> arena -------------------------------------------------------------------------
  report(await trigger('T2 map -> menu (BACK)', () => trustedClick(page, 'BACK', { wait: 0 }), 'menu'));
  report(await trigger('T3 menu -> select (WARDEN), clicked just after a bar line: the BEAT branch', () => trustedClick(page, 'WARDEN', { wait: 0 }), 'select', { afterBar: true }));
  const nSel = (await beds())?.transitions?.length;
  await trustedClick(page, 'CONFIRM', { wait: 1500 });
  const afterConfirm = await beds();
  const phStake = await phase();
  rec('B4a charSelect -> stake is select -> select: NO music change at all (a repeated scene is a no-op)', phStake === 'stake' && afterConfirm?.transitions?.length === nSel && afterConfirm?.music?.scene === 'select', `phase ${phStake}, transitions ${nSel} -> ${afterConfirm?.transitions?.length}`);
  await sleep(3000);
  const t4 = await trigger('T4 select -> arena (STAKE)', () => trustedClick(page, 'STAKE', { wait: 0 }), (sc) => sc.startsWith('arena:'));
  report(t4);
  const arenaScene = t4.to;

  // ---- play the match out (trusted STRIKE clicks); every round of it must keep the ONE arena scene ------------------------------------
  const t0 = Date.now();
  while (Date.now() - t0 < 240000) {
    const ph = await phase();
    if (ph === 'matchEnd') break;
    if (ph === 'picking') await trustedClick(page, 'STRIKE', { wait: 300, within: '.fr-pickbar' });
    else await sleep(150);
  }
  if ((await phase()) !== 'matchEnd') return { ...out, abort: 'the match never reached matchEnd' };
  const plog = await page.evaluate(() => window.__wi8Phases.slice());
  const fromStake = plog.slice(plog.lastIndexOf('vsIntro'));
  const rounds = fromStake.filter((p) => p === 'roundIntro').length;
  const t5 = await trigger('T5 arena -> menu (matchEnd)', async () => true, 'menu', { clickless: true });
  report(t5);
  const bEnd = await beds();
  const ambRows = (bEnd?.transitions ?? []).filter((t) => t.bus === 'ambience');
  const ambStart = ambRows.find((t) => t.to === arenaScene && t.on === 'start');
  const ambEnd = ambRows.find((t) => t.from === arenaScene && t.on === 'fade');
  rec(`B4b one match of ${rounds} round(s): the arena music started ONCE and its ambience ONCE (no restart between rounds); the ambience faded in over 1.5 s at vsIntro and out over 2 s at matchEnd`,
    rounds >= 2 && bEnd?.starts?.[`music:${arenaScene}`] === 1 && bEnd?.starts?.[`ambience:${arenaScene}`] === 1 && ambStart?.fadeInS === 1.5 && ambEnd?.fadeOutS === 2,
    `starts ${JSON.stringify(bEnd?.starts)}; ambience in ${ambStart?.fadeInS} s, out ${ambEnd?.fadeOutS} s; phases ${fromStake.join(' > ')}`);
  return out;
}

// ---- main --------------------------------------------------------------------------------------------------------------------------------
controls();
const browser = await launchBrowser();
info(`browser ${boostPriority(browser)}`);
let code = 0;
try {
  const s = await session(browser, { biasMs: 0, full: true });
  if (s.abort) throw new Error(s.abort);
  const ts = s.transitions.filter((t) => t.measurable);
  numbers.transitions = s.transitions.map((t) => ({ label: t.label, from: t.from, to: t.to, on: t.on, expect: t.expect, errMs: t.errMs, waitS: t.waitS, error: t.error ?? t.why ?? null }));
  const want = ['T1', 'T2', 'T3', 'T4', 'T5'];
  const got = want.filter((w) => ts.some((t) => t.label.startsWith(w)));
  rec(`B1 every scene change lands on the outgoing loop's bar line (beat past the cap), tap-measured |error| <= ${BAR_TOL_MS} ms: ${ts.length} of ${want.length} measured, both branches exercised`,
    got.length === want.length && ts.every((t) => t.barOk) && ts.some((t) => t.expect === 'bar') && ts.some((t) => t.expect === 'beat'),
    ts.map((t) => `${t.label.split(' ')[0]} ${t.expect} ${t.errMs.toFixed(2)} ms`).join(' | ') + (got.length < want.length ? ` | MISSING ${want.filter((w) => !got.includes(w)).join(',')}` : ''));
  rec(`B2 the maximum wait (trusted click, or for T5 the director's request, to the tap-measured bar 0) is <= ${MAX_WAIT_S} s`, ts.length === want.length && ts.every((t) => t.waitOk),
    `max ${Math.max(...ts.map((t) => t.waitS)).toFixed(3)} s; ${ts.map((t) => `${t.label.split(' ')[0]} ${t.waitS.toFixed(3)}`).join(' | ')}`);
  const lds = await s.page.evaluate(() => window.__standoffAudio.bedLoads());
  numbers.loads = lds;
  rec('B3 every decoded bed loop: decoded length == the table\'s samples (at the context rate)', lds.length >= 5 && lds.every(judgeLength),
    `${lds.length} loops decoded at ${lds[0]?.sampleRate} Hz: ${lds.map((l) => `${l.url.split('/').pop()} ${l.decodedLength}/${l.sampleRate === 48000 ? l.samples : l.expectedAtRate}`).join(', ')}`);
  rec('E no page error during the session', s.errors.length === 0, s.errors.slice(0, 3).join(' | ') || 'none');
  await s.context.close();

  // B5: the memory walk (WI-8-R2)
  const mw = await memoryWalk(browser, {});
  if (mw.abort) throw new Error(`memory walk: ${mw.abort}`);
  numbers.memory = { steps: mw.steps, samples: mw.samples, peakMusic: mw.peakMusic, peakBytes: mw.peakBytes, peakMB: +(mw.peakBytes / 1048576).toFixed(2), peakAt: mw.peakAt, firstFail: mw.firstFail, accountingOk: mw.accountingOk, arenasStarted: mw.arenasStarted, rows: mw.rows };
  for (const r of mw.rows) info(`B5 ${r.arena}/${r.phase}: ${r.n} samples, max ${r.maxMusic} music, max ${(r.maxBytes / 1048576).toFixed(1)} MB; settled on ${r.last?.scene} holding ${JSON.stringify(r.last?.urls)}`);
  rec(`B5 MEMORY: the 10-arena walk (${WALK_ARENAS.length} x ${WALK_PHASES.length} steps, ${STEP_MS} ms each) never holds more than ${MUSIC_DECODED_MAX} music buffers or ${DECODED_BYTES_MAX / 1048576} MB decoded, at any sample`,
    mw.steps === WALK_ARENAS.length * WALK_PHASES.length && mw.samples >= mw.steps * 10 && !mw.firstFail && mw.accountingOk && mw.arenasStarted === WALK_ARENAS.length && mw.errors.length === 0,
    `peak ${mw.peakMusic} music buffers, ${(mw.peakBytes / 1048576).toFixed(2)} MB (at ${mw.peakAt}); ${mw.samples} samples over ${mw.steps} steps; arenas whose music started ${mw.arenasStarted}/10; bytes == sum of the list ${mw.accountingOk}; first violation ${JSON.stringify(mw.firstFail)}; page errors ${mw.errors.length}`);
  await mw.context.close();

  if (!NO_CONTROL) {
    // the LIVE positive control: every music change 20 ms late must be measured as such and rejected by the same judge
    const c = await session(browser, { biasMs: BIAS_MS, full: false });
    if (c.abort) throw new Error(`control session: ${c.abort}`);
    const ct = c.transitions[0];
    numbers.control = c.transitions.map((t) => ({ label: t.label, errMs: t.errMs, barOk: t.barOk }));
    rec(`C5 LIVE control (&bedbias=${BIAS_MS}): the tap measures the menu -> map change ${BIAS_MS} +- ${BIAS_TOL_MS} ms late and B1 REJECTS it`,
      !!ct?.measurable && Math.abs(ct.errMs - BIAS_MS) <= BIAS_TOL_MS && ct.barOk === false, ct?.measurable ? `measured ${ct.errMs.toFixed(2)} ms, judged ${ct.barOk ? 'ACCEPTED' : 'rejected'}` : `not measurable: ${ct?.why ?? ct?.error}`);
    await c.context.close();
    // C7: the LIVE memory control - the same walk with the eviction off must be REJECTED by B5's judge
    const mc = await memoryWalk(browser, { evictOff: true, stopAtFirstFail: true });
    if (mc.abort) throw new Error(`memory control: ${mc.abort}`);
    numbers.memoryControl = { steps: mc.steps, samples: mc.samples, firstFail: mc.firstFail, peakMusic: mc.peakMusic, peakMB: +(mc.peakBytes / 1048576).toFixed(2) };
    rec('C7 LIVE control (&bedevict=0): with the eviction off the same walk is REJECTED by the B5 judge',
      !!mc.firstFail && !judgeMemory(mc.firstFail), mc.firstFail ? `rejected at ${mc.firstFail.arena}/${mc.firstFail.phase}: ${mc.firstFail.music} music buffers, ${(mc.firstFail.bytes / 1048576).toFixed(1)} MB (${JSON.stringify(mc.firstFail.urls)})` : `NOT rejected over ${mc.steps} steps (peak ${mc.peakMusic} music, ${(mc.peakBytes / 1048576).toFixed(1)} MB)`);
    await mc.context.close();
  }
} catch (e) {
  console.log(`[ ABORT ] ${String(e.message || e)}. Exit 2: this is NOT a pass.`);
  code = 2;
}
await browser.close();
const failed = results.filter((r) => !r.p);
if (JSON_OUT) fs.writeFileSync(JSON_OUT, JSON.stringify({ results, numbers }, null, 2));
console.log(`\n${results.length - failed.length} of ${results.length} PASS${failed.length ? `; FAIL: ${failed.map((f) => f.n.split(' ')[0]).join(', ')}` : ''}. (Measured at graph render time after master -> limiter, not at the ear.)`);
process.exit(code || (failed.length ? 1 : 0));
