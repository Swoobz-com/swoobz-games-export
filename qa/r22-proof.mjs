/* R22 proof — BIWA TWANG AUDIO (§B.11). Own serve on :8326 (spawned + killed here; adds .wav MIME).
 *
 * Asserts the seven acceptance items:
 *  (a) the six wavs LOAD + DECODE on the first sound-unlock gesture (request spy + in-page decodeAudioData).
 *  (b) a SAFE pioneer reveal fires exactly one twang with index == min(section.index, 5) (spied MazeAudio,
 *      correlated to the live section via a bombCountFor spy) — clamp at 5 exercised.
 *  (c) NO twang on a trap/death reveal.
 *  (d) smoke stays SILENT + EXITS (spawns node smoke.mjs, asserts both NONE + exit 0).
 *  (e) sound-toggle OFF = no twang (createBufferSource delta around a synchronous biwaTwang call).
 *  (f) the boss pluck-bloom fires once per safe open (1 bloom : 1 twang) and NOT on death.
 *  (g) reduced-motion: NO bloom (pluck() is a guarded no-op; brightness stays flat, state never 'pluck').
 *
 * DETERMINISM: window.MazeMath.bombCountFor is overridden from the page (test-only; math.js file is
 * untouched, sha256 frozen) — return 0 → every reveal safe; return n → every fresh tile a bomb → death.
 * Its first arg is the live section index, so each twang is correlated to its exact depth.
 * Frames -> qa/frames-r22/. Whitelisted console noise: ONLY the benign intro.mp4 unload abort.
 */
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const qaDir = dirname(fileURLToPath(import.meta.url));
const repoRoot = dirname(qaDir);
const outDir = join(qaDir, 'frames-r22');
mkdirSync(outDir, { recursive: true });

const server = spawn(process.execPath, [join(qaDir, 'serve-8326.mjs')], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 900));

const fails = [];
const wavReqs = [];        // every request to a biwa wav
const wavResp = {};        // url -> status
const sleep = ms => new Promise(r => setTimeout(r, ms));

const browser = await puppeteer.launch({ executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', headless: 'new', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'], defaultViewport: { width: 1180, height: 780, deviceScaleFactor: 1.5 } });
try {
  const page = await browser.newPage();
  page.on('console', m => { const t = m.text(); if (m.type() === 'error' && !/intro\.mp4(\?v=\d+)? :: net::ERR_ABORTED/.test(t) && !/ERR_ABORTED/.test(t)) fails.push('console: ' + t.slice(0, 160)); });
  page.on('requestfailed', r => { if (!/intro\.mp4/.test(r.url())) fails.push('REQFAIL: ' + r.url() + ' :: ' + (r.failure() || {}).errorText); });
  page.on('request', r => { if (/assets\/audio\/biwa-twang-\d\.wav/.test(r.url())) wavReqs.push(r.url()); });
  page.on('response', r => { if (/assets\/audio\/biwa-twang-\d\.wav/.test(r.url())) wavResp[r.url()] = r.status(); });

  await page.goto('http://127.0.0.1:8326/', { waitUntil: 'networkidle2', timeout: 30000 });
  await sleep(700); await page.keyboard.press('Escape'); await sleep(900);   // doors/entry/modal → idle stage

  // ---------- (a·decode) every wav decodes with a real AudioContext ----------
  const decode = await page.evaluate(async () => {
    const out = [];
    const Ctx = window.AudioContext || window.webkitAudioContext;
    const ctx = new Ctx();
    for (let i = 1; i <= 6; i++) {
      try {
        const ab = await (await fetch('assets/audio/biwa-twang-' + i + '.wav')).arrayBuffer();
        const buf = await new Promise((res, rej) => { const p = ctx.decodeAudioData(ab, res, rej); if (p && p.then) p.then(res, rej); });
        out.push({ i, dur: +buf.duration.toFixed(3), ch: buf.numberOfChannels, ok: buf.duration > 0 });
      } catch (e) { out.push({ i, err: String(e).slice(0, 80) }); }
    }
    return out;
  });
  for (const d of decode) if (!d.ok) fails.push('(a) decode failed for biwa-twang-' + d.i + ': ' + (d.err || 'duration 0'));

  // ---------- instrument (test-only steer + spies) ----------
  await page.evaluate(() => {
    window.__twangs = []; window.__blooms = 0; window.__pluckSeen = false; window.__cbs = 0; window.__mode = 'safe'; window.__curSec = 0;
    const M = window.MazeMath; window.__origBCF = M.bombCountFor;
    M.bombCountFor = function (sec, shove, n, diff) { window.__curSec = sec; if (window.__mode === 'safe') return 0; if (window.__mode === 'death') return n; return window.__origBCF(sec, shove, n, diff); };
    const A = window.MazeAudio; window.__origTwang = A.biwaTwang.slice();
    for (let k = 0; k < A.biwaTwang.length; k++) (function (idx) { const o = window.__origTwang[idx]; A.biwaTwang[idx] = function () { window.__twangs.push({ i: idx, sec: window.__curSec, t: performance.now() }); return o.apply(this, arguments); }; })(k);
    const B = window.MazeBoss; window.__origPluck = B.pluck; B.pluck = function () { window.__blooms++; return window.__origPluck.apply(this, arguments); };
    try { const P = (window.AudioContext || window.webkitAudioContext).prototype; window.__origCBS = P.createBufferSource; P.createBufferSource = function () { window.__cbs++; return window.__origCBS.apply(this, arguments); }; } catch (e) {}
  });

  const btnText = () => page.evaluate(() => (document.getElementById('btn-action')?.textContent || '').trim());
  async function clickSel(sel) { const el = await page.$(sel); const b = el && await el.boundingBox(); if (b) await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); }
  // The active-row Y band moves with depth; sweep Y fractions (centre column) until the pick registers
  // (phase leaves 'turn'). Every tile is SAFE here, so any landed pick descends.
  async function tapActive() {
    const el = await page.$('#maze'); const b = await el.boundingBox();
    for (let yf = 0.24; yf <= 0.86; yf += 0.05) {   // dense sweep of the whole board height — the active row moves with depth
      await page.mouse.click(b.x + b.width * 0.5, b.y + b.height * yf);
      const ph = await page.evaluate(() => (typeof window.MazeState === 'function' ? window.MazeState().phase : ''));
      if (ph !== 'turn') return true;
      await sleep(30);
    }
    return false;
  }

  // ---------- (a·gesture) first gesture (START) primes loadBiwa → 6 fetches ----------
  const preStart = wavReqs.length;
  await clickSel('#btn-action');   // START DESCENT — the sound-unlock gesture
  await sleep(1500);
  const gestureFetches = wavReqs.length - preStart;
  if (gestureFetches < 6) fails.push('(a) gesture START fetched ' + gestureFetches + ' biwa wavs (expected ≥6 from loadBiwa)');
  const distinctWavs = new Set(wavReqs.map(u => u.replace(/^.*\/(biwa-twang-\d\.wav).*$/, '$1')));
  if (distinctWavs.size !== 6) fails.push('(a) distinct biwa wavs requested = ' + distinctWavs.size + ' (expected 6): ' + [...distinctWavs].join(','));
  for (const u of Object.keys(wavResp)) if (wavResp[u] !== 200) fails.push('(a) biwa wav non-200: ' + u + ' -> ' + wavResp[u]);

  // ---------- (b)+(f safe) drive an all-SAFE descent, collect twangs + blooms + boss 'pluck' sightings ----------
  let bloomShot = false;
  for (let i = 0; i < 900; i++) {
    await sleep(100);
    const s = await page.evaluate(() => { const st = window.MazeBoss.state().state; if (st === 'pluck') window.__pluckSeen = true; const m = (typeof window.MazeState === 'function') ? window.MazeState() : {}; return { st: st, phase: m.phase, youActive: m.youActive }; });
    if (s.st === 'pluck' && !bloomShot) { await page.screenshot({ path: join(outDir, '00-safe-pluck-bloom.png') }); bloomShot = true; }
    if (s.youActive) await tapActive();
    const prog = await page.evaluate(() => ({ n: window.__twangs.length, maxSec: window.__twangs.reduce((a, e) => Math.max(a, e.sec), -1) }));
    if (prog.maxSec >= 6 && prog.n >= 6) break;                       // clamp band reached with plenty of samples
    const t = await btnText();
    if (/PLAY AGAIN|START RUN/i.test(t)) { if (prog.n >= 6 && prog.maxSec >= 6) break; else await clickSel('#btn-action'); }   // ended before deep → re-start and keep descending
  }
  const safe = await page.evaluate(() => ({ twangs: window.__twangs.slice(), blooms: window.__blooms, pluckSeen: window.__pluckSeen }));
  // (b) index == min(sec,5) for EVERY twang
  for (const e of safe.twangs) { const want = Math.min(e.sec, 5); if (e.i !== want) fails.push('(b) twang index ' + e.i + ' at section ' + e.sec + ' — expected ' + want); }
  if (!safe.twangs.length) fails.push('(b) no twangs fired on the safe descent (driver reached no pioneer reveal)');
  const maxSec = safe.twangs.reduce((a, e) => Math.max(a, e.sec), -1);
  const clampHit = safe.twangs.some(e => e.sec >= 6 && e.i === 5);
  if (maxSec < 6) fails.push('(b) descent only reached section ' + maxSec + ' — clamp band (sec≥6→idx5) not exercised');
  else if (!clampHit) fails.push('(b) clamp not proven: a section≥6 twang did not map to index 5');
  // (f safe) 1 bloom : 1 twang, and the boss visibly entered the pluck bloom
  if (safe.blooms !== safe.twangs.length) fails.push('(f) bloom count ' + safe.blooms + ' != twang count ' + safe.twangs.length + ' (not 1:1 per safe open)');
  if (!safe.pluckSeen) fails.push('(f) boss never entered the pluck-bloom state on a safe open');

  // ---------- (c)+(f death) an all-BOMB reveal fires NO twang and NO bloom ----------
  // First CLEANLY end the in-flight safe round (cash out) so no straggler safe reveal leaks into the
  // death counters, THEN switch to death mode and START a fresh round that arms all-bomb from section 0.
  for (let i = 0; i < 60; i++) {
    const s = await page.evaluate(() => { const m = (typeof window.MazeState === 'function') ? window.MazeState() : {}; return { phase: m.phase, youActive: m.youActive }; });
    if (['idle', 'ended', 'lobby'].includes(s.phase)) break;
    const t = await btnText(); if (/PLAY AGAIN|START RUN/i.test(t)) break;
    if (s.youActive) await clickSel('#btn-action');   // CASH OUT on your turn → ends the round
    await sleep(200);
  }
  await page.evaluate(() => { window.__mode = 'death'; window.__twangs = []; window.__blooms = 0; window.__pluckSeen = false; });
  let bt = await btnText();
  if (/PLAY AGAIN|START RUN/i.test(bt)) { await clickSel('#btn-action'); await sleep(700); }   // fresh all-bomb round
  let died = false;
  for (let i = 0; i < 160; i++) {
    await sleep(120);
    const s = await page.evaluate(() => { const st = window.MazeBoss.state().state; if (st === 'pluck') window.__pluckSeen = true; const m = (typeof window.MazeState === 'function') ? window.MazeState() : {}; return { phase: m.phase, youActive: m.youActive }; });
    if (s.youActive) await tapActive();
    const isDead = await page.evaluate(() => { const s = (typeof window.MazeState === 'function') ? window.MazeState() : {}; return s.phase === 'crash' || /PLAY AGAIN/i.test(document.getElementById('btn-action')?.textContent || ''); });
    if (isDead) { died = true; break; }
  }
  await page.screenshot({ path: join(outDir, '01-death-reveal.png') });
  const death = await page.evaluate(() => ({ twangs: window.__twangs.length, blooms: window.__blooms, pluckSeen: window.__pluckSeen }));
  if (!died) fails.push('(c) driver never reached a death reveal in the all-bomb run');
  if (death.twangs !== 0) fails.push('(c) ' + death.twangs + ' twang(s) fired on a death reveal (expected 0)');
  if (death.blooms !== 0 || death.pluckSeen) fails.push('(f) boss bloom fired on death (blooms=' + death.blooms + ' pluckSeen=' + death.pluckSeen + ') — expected none');

  // ---------- (e) sound-toggle OFF = no twang (synchronous createBufferSource delta) ----------
  const toggle = await page.evaluate(() => {
    const A = window.MazeAudio;
    A.setEnabled(true);
    const b1 = window.__cbs; A.biwaTwang[0](); const onDelta = window.__cbs - b1;   // buffers are decoded by now
    A.setEnabled(false);
    const b2 = window.__cbs; A.biwaTwang[0](); const offDelta = window.__cbs - b2;
    A.setEnabled(true);
    return { onDelta, offDelta, enabledNow: A.isEnabled() };
  });
  if (toggle.onDelta < 1) fails.push('(e) sound ON: biwaTwang created no buffer source (buffers not decoded?) onDelta=' + toggle.onDelta);
  if (toggle.offDelta !== 0) fails.push('(e) sound OFF: biwaTwang STILL created a buffer source (not muted) offDelta=' + toggle.offDelta);

  // ---------- (g) reduced-motion: pluck() is a no-op, no bloom ----------
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await sleep(400);   // let the matchMedia listener flip `reduced` + settle to the static frame
  const rm = await page.evaluate(async () => {
    const fig = document.getElementById('boss-fig');
    const before = window.MazeBoss.state();
    const samples = []; const t0 = performance.now();
    window.MazeBoss.pluck();   // must NO-OP under reduced motion
    await new Promise(res => { (function loop() { const m = /brightness\(([\d.]+)\)/.exec(fig.style.filter); samples.push(m ? +m[1] : 1); if (performance.now() - t0 < 450) requestAnimationFrame(loop); else res(); })(); });
    const s = window.MazeBoss.state();
    return { reduced: s.reduced, stateAfter: s.state, amp: +(Math.max(...samples) - Math.min(...samples)).toFixed(4), n: samples.length };
  });
  if (!rm.reduced) fails.push('(g) reduced-motion not active on the boss (matchMedia not honoured)');
  if (rm.stateAfter === 'pluck') fails.push('(g) reduced-motion: pluck() still entered the bloom state');
  if (rm.amp > 0.03) fails.push('(g) reduced-motion: brightness bloomed (amp ' + rm.amp + ' > 0.03)');
  await page.screenshot({ path: join(outDir, '02-reduced-no-bloom.png') });
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'no-preference' }]);

  console.log(JSON.stringify({ decode, gestureFetches, distinctWavs: [...distinctWavs].sort(), safe: { twangs: safe.twangs.map(e => e.i + '@' + e.sec), blooms: safe.blooms, pluckSeen: safe.pluckSeen, maxSec, clampHit }, death, toggle, rm }, null, 1));
} finally {
  await browser.close();
  server.kill();
}

// ---------- (d) smoke stays silent + exits ----------
const smoke = spawnSync(process.execPath, ['smoke.mjs'], { cwd: repoRoot, encoding: 'utf8', timeout: 60000 });
const noneCount = (smoke.stdout.match(/NONE —/g) || []).length;
if (smoke.status !== 0) fails.push('(d) smoke exit code ' + smoke.status + ' (expected 0 — must terminate)');
if (noneCount < 2) fails.push('(d) smoke printed ' + noneCount + ' "NONE —" line(s) (expected 2 — both modes clean)');

if (fails.length) { console.log('FAILS (' + fails.length + '):\n' + fails.join('\n')); process.exit(1); }
console.log('R22 BIWA TWANG PROOF: all items (a)-(g) PASS  |  smoke NONE x' + noneCount + ' exit ' + smoke.status);
