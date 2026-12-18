// S9 gate V60 + V62 (HIT-RULES-D14 S8.47) on the standalone preview, headless Chrome, emulated prefers-reduced-motion.
//  V60 · no motion effects under reduced motion (full 10-shot round): 0 shells, 0 fire/muzzle clips, 0 impact rigs (HIT/SPLASH),
//        0 hitflash nodes, 0 wreck/break/sink/return/surface-foam strip animations, 0 coin nodes, 0 transform animations on tiles
//        or the cannon. Also: no bright flash stand-in (highlight peak opacity <= .35, tile-mean dY <= .08, one rise + one fall).
//  V62 · order + timing parity: the same draw with RM on and off: landings/highlight starts within 16 ms, received order equal,
//        start-to-start >= step (V49 burst + V50 stall stubs), settle anchor + re-arm within 16 ms, record byte-equal on
//        {k,n,hit}; at the end of the draw every hit shows the CLOSED chest with its badge, every drawn-not-picked tile its ring.
// Must-fail controls (each must FAIL): V60 without RM · V60 with a forced white flash injected at landing · V62 with step 100.
// S10 · V61 = the WCAG 2.2 flash count (SC 2.3.1 / 2.3.2) on a FULL reduced-motion round: _s10-vclock.mjs plays the demo round
//   on a deterministic virtual clock (performance.now, Date.now, timers, rAF, every Web Animation paused + seeked), 60 fps, one
//   screenshot per frame, WHOLE viewport, every device pixel, from the frame before the commit through the re-arm + 200 ms (the
//   ceremony has ended by then). Counter: _wcag-flash.mjs (conventions in its header): WCAG relative luminance; general transitions
//   between adjacent peaks and valleys with 0.10 hysteresis, |dL| >= 0.10 and darker < 0.80; RED transitions from a SEPARATE u'v'
//   detector (independent of dL; > 0.2 in u'v' between adjacent opposing extrema, one state saturated red by the gamma-coded OR the
//   linear R/(R+G+B) >= 0.8). A transition occupies [first sample >= threshold away from the previous extremum, extremum] and counts
//   in a half-open window [t, t + 1000 ms) when any part overlaps it. FAIL when a window holds >= 7 general or >= 7 red transitions
//   (= more than three flashes); reported: max n and floor(n / 2) flashes. The verdict is strict per pixel; it also requires the
//   capture to be a complete round (10 shots, 10 landings, re-arm reached, 0 page / clock errors, reduced motion on at the end).
//   The strict count meets 2.3.2 for flashes that stay on the same pixels; a flash that moves across pixels is not seen per pixel.
//   Area (information only, only when strict fails): pixels over the count in the SAME window, their share inside a field = the
//   smaller of 341 x 256 CSS px and 1/3 x 1/3 of the viewport, max over window and field positions.
//   Controls: the synthetic counter controls run first; then the spec's in-page must-fail controls through the real screenshot ->
//   decode -> timestamp pipeline: (a) a white highlight pulsed 4 times in 1 s (general FAIL), (b) an isoluminant saturated red
//   (255,0,0) <-> grey 128 pulsed 4 times in 1 s (red FAIL), (c, r3) the same red pulse over a (200,70,70) rest, a colour between the
//   two flash states (red FAIL). Each must FAIL. r3 also adds an OS flip at +400 ms (after the second shot fired) next to the +100 line.
// V61_SUBSET=red (r3): only the synthetic controls, the layout loop (filter it with GLOW_LAYOUT), the in-page controls and the desktop
//   OS-flip lines (+100, +400); RESULT lists what ran.
// HOUSE-MARGIN V61h (diagnostic, not WCAG, non-blocking; Tim 2026-09-26): V61 (WCAG) is the formal flash check. V61h adds the
//   AMPLITUDE of one rise-and-fall per pixel inside 333 ms (<= 0.09, the r15 metric and threshold unchanged): an early warning for a
//   short bright pulse that WCAG only counts once such pulses come more than 3 times per second. Its lines print as DIAG and never
//   change RESULT or the exit code; RESULT adds a separate V61h diagnostic summary line. Its controls (r13 swap, lid at +100) must
//   still read FAIL there. The RM setup checks that used to share its line (glow masks set, prebuilt chests wrapped) stay formal.
// V61_REPLAY=r13 | lid100 (with GLOW_LAYOUT='desktop 40 @1.15'): the per-layout V61h series with that r15 defect injected: V61h must
//   read FAIL in the diagnostic summary while the formal verdict follows WCAG only (the full-round WCAG line runs with the r13 flag
//   for r13; lid100 is a probe-only seek with no full-round form).
// V61_ONLY=1: run only the V61 lines (the S10 re-run of record) + the controls.
// S10 r6 · INSTRUMENT FAULTS (Tim 2026-09-26) FAIL formally (a BAD 'INSTRUMENT FAULT' line, exit 1): a crash / thrown error; invalid
//   measurement data (NaN samples, NaN or non-monotonic timestamps, frames not on the 1000/60 ms grid, an empty or missing capture,
//   an invalid V61h series or null control); a control that does not fire (a must-fail control that passes,
//   including the V61h controls r13 / lid +100, or a synthetic control that misbehaves). A CORRECTLY measured V61h overrun of 0.09
//   stays a DIAG warning. r7: an incomplete round or reduced motion off at the end is GAME CHOREOGRAPHY, a CONTENT FAIL line
//   'RM choreography' (the capture's WCAG counts are still printed), not an instrument fault. A measurement that is skipped (V61_ONLY, V61_SUBSET, V61_REPLAY, GLOW_LAYOUT, GLOW_ONLY) or aborted by a
//   fault prints under NOT RUN / NIET UITGEVOERD and is never counted as PASS; V62 timing on a busy box is also listed there.
// V61_SUBSET=controls (r6): only the synthetic controls, the in-page controls (a)(b)(c) and the V61h controls (r13, lid +100).
// Turbo: the preview has no turbo mode, so only the normal column runs (reported). Timing only counts on a quiet box (CPU < 60 %).
// Run from swoob-keno/:  node _s9-rm-check.mjs
import { createRequire } from 'node:module';
const puppeteer = createRequire(new URL('../package.json', import.meta.url))('puppeteer-core');
import { mkdtemp, rm } from 'node:fs/promises'; import { tmpdir } from 'node:os'; import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
import { execSync } from 'node:child_process';
import { areaEscape, fieldFor, controls as wcagControls } from './_wcag-flash.mjs';
import { roundCapture } from './_s10-vclock.mjs';
// r15: the CPU guard = the mean of 5 samples ~200 ms apart (a single sample read 65-87 % when the 5-sample mean was 19-32 %)
const cpu = () => { try { return +(+execSync('powershell -NoProfile -Command "$s = 1..5 | ForEach-Object { (Get-CimInstance Win32_Processor | Measure-Object LoadPercentage -Average).Average; Start-Sleep -Milliseconds 200 }; ($s | Measure-Object -Average).Average"').toString().trim().replace(',', '.')).toFixed(1); } catch { return NaN; } };   /* replace(','): a Dutch Windows prints 37,2 */
const cpu0 = cpu();
const profile = await mkdtemp(join(tmpdir(), 'swoob-keno-rm-'));
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', userDataDir: profile, protocolTimeout: 180000, args: ['--no-sandbox'] });
const URL0 = pathToFileURL(process.cwd() + '/preview-s8/keno-s8-motions.html').href;
const PICKS = [14, 20, 27, 33, 38, 2, 7];            // the demo draw (seed 43) hits 14, 38, 33
const VIEWS = [['desktop', { width: 1440, height: 900 }], ['phone393', { width: 393, height: 852, deviceScaleFactor: 3, isMobile: true, hasTouch: true }]];
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0, faults = 0; const out = []; let HZ = NaN; const GLOW_ONLY_SKIP = !!process.env.V61_ONLY;   // S10: HZ = measured rAF rate; GLOW_ONLY_SKIP = V61_ONLY
// S10 r5: V61h diagnostic lines (DIAG); they never touch fails. The worst in-window pair is read from the line text.
const diags = [];
const diag = (ok, name, text, mustFail = false) => { const v = Math.max(0, ...[...text.matchAll(/pair (?:hit )?([0-9.]+)(?: drawn ([0-9.]+))?/g)].flatMap(m => [+m[1], m[2] ? +m[2] : 0]));
  if (mustFail && ok) fault('V61h control did not fire', name + ' read ' + v.toFixed(4) + ' (<= 0.09)');   // r6
  diags.push({ ok, name, v, mustFail }); out.push(`DIAG ${mustFail ? '[V61h control, expected FAIL: ' + (ok ? 'PASSED = UNEXPECTED' : 'FAILED = as expected') + '] ' : ''}${name} ${ok ? 'PASS' : 'FAIL'} ${text}`); };
const verdict = (ok, name, info, mustFail = false) => { const good = mustFail ? !ok : ok; if (!good) fails++; if (mustFail && ok) faults++; out.push(`${good ? 'OK  ' : 'BAD '} ${mustFail ? '[must-fail control ' + (ok ? 'PASSED = BAD · INSTRUMENT FAULT: the control did not fire' : 'FAILED = good') + '] ' : ''}${name} ${ok ? 'PASS' : 'FAIL'} ${info}`); };
// r7: verdict counts a must-fail control that passes (did not fire) as an instrument fault too
// S10 r6: instrument faults (formal FAIL) and the run plan (what was planned, what ran, what did NOT RUN)
const fault = (name, detail) => { fails++; faults++; out.push(`BAD  INSTRUMENT FAULT ${name}: ${detail}`); };
const E = process.env, SUB = E.V61_SUBSET || '', PLAN = [], DONE = new Set();
const plan = (g, will, why) => PLAN.push({ g, will, why }), mark = g => DONE.add(g), NOTRUN_X = [];   // r7: controls whose capture was invalid

// in-page instrumentation, installed before any preview script runs
const INSTR = () => {
  window.__g = { ev: [], shells: 0, flashes: 0, impacts: 0, coins: 0, tfAnims: 0, stripAnims: 0, seen: new WeakSet(), injectFlash: false };
  window.__s8Event = (k, d) => { window.__g.ev.push({ k, d, t: performance.now() });
    if (k === 'land' && window.__g.injectFlash) { const c = document.querySelector('.cell[data-n="' + d.n + '"]'); const f = document.createElement('div'); f.className = 'hitflash'; c.appendChild(f); } };
  new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType !== 1) return; const all = [n, ...n.querySelectorAll('*')];
    all.forEach(e => { if (e.classList.contains('shell')) window.__g.shells++; if (e.classList.contains('hitflash')) window.__g.flashes++;
      if (e.classList.contains('rig-impact') && e.closest('.cell')) window.__g.impacts++; if (e.classList.contains('coins')) window.__g.coins++; }); }))).observe(document, { childList: true, subtree: true });
  const scan = () => { for (const a of document.getAnimations()) { if (window.__g.seen.has(a)) continue; window.__g.seen.add(a);
      const el = a.effect && a.effect.target; if (!el || !el.closest) continue;
      const kf = a.effect.getKeyframes ? a.effect.getKeyframes() : [];
      const tf = kf.some(k => k.transform && k.transform !== 'none'), inBoard = !!el.closest('.board'), strip = !!el.closest('.wreck, .brk, .ret, .sfoam');
      if (tf && (inBoard || el.closest('.rig-gun'))) window.__g.tfAnims++;
      if (strip) window.__g.stripAnims++; }
    requestAnimationFrame(scan); };
  requestAnimationFrame(scan);
};

async function round(view, { rm, stall = false, step = null, flash = false }) {
  const page = await browser.newPage(); await page.setViewport(view);
  await page.evaluateOnNewDocument(INSTR);
  if (rm) await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  const errs = []; page.on('pageerror', e => errs.push(String(e)));
  await page.goto(URL0, { waitUntil: 'load' }); await sleep(1500);
  const res = await page.evaluate(async (PICKS, stall, step, flash) => {
    PICKS.forEach(n => window.__s8.placeBoat(n));
    await new Promise(r => setTimeout(r, 900));
    window.__g.shells = window.__g.flashes = window.__g.impacts = window.__g.coins = window.__g.tfAnims = window.__g.stripAnims = 0; window.__g.ev = [];
    window.__g.seen = new WeakSet(); document.getAnimations().forEach(a => window.__g.seen.add(a));   // pre-existing idle loops are not the round's
    if (window.S8rig.resetStats) window.S8rig.resetStats();
    if (step) window.__s8ProbeStep = step;
    window.__g.injectFlash = flash;
    // end-of-draw snapshot = at the settle event (after the last landing + 330 + 200, before the ceremony)
    let snap = null;
    const prev = window.__s8Event;
    window.__s8Event = (k, d) => { prev(k, d); if (k === 'settle') snap = window.__snap(); };
    window.__snap = () => {
      const S = window.S8draw, hits = [], rings = [];
      document.querySelectorAll('.cell.hit').forEach(c => { const B = c.querySelector('.chB'), lid = c.querySelector('.chB .lid .strip'), lid2 = c.querySelector('.chB .lid2');
        const bd = c.querySelector('.badge'), br = bd.getBoundingClientRect();
        hits.push({ n: +c.dataset.n, chestOp: +getComputedStyle(B).opacity, chestVis: getComputedStyle(B).visibility, lidTf: getComputedStyle(lid).transform, lid2: lid2 ? +getComputedStyle(lid2).opacity : 0,
          badgeOp: +getComputedStyle(bd).opacity, badgeOn: br.width > 0 && br.top >= 0 && br.bottom <= innerHeight }); });
      document.querySelectorAll('.cell.drawn').forEach(c => rings.push({ n: +c.dataset.n, ring: +getComputedStyle(c.querySelector('.ring')).opacity, picked: c.classList.contains('picked') }));
      return { hits, rings };
    };
    const log = await window.S8draw.run(stall ? { lateIndex: 4, lateMs: 2000 } : {});
    await new Promise(r => setTimeout(r, 400));
    const after = window.__snap();
    const ev = window.__g.ev, commit = ev.find(e => e.k === 'commit');
    const rel = e => +(e.t - commit.t).toFixed(1);
    return {
      counts: { shells: window.__g.shells, flashes: window.__g.flashes, impacts: window.__g.impacts, coins: window.__g.coins, tfAnims: window.__g.tfAnims, stripAnims: window.__g.stripAnims, rig: window.S8rig.stats ? window.S8rig.stats() : null },
      starts: log.map(l => +(l.start - commit.d.at).toFixed(1)), order: log.map(l => l.n), record: window.S8draw.record().map(r => ({ k: r.k, n: r.n, hit: r.hit })),
      lands: ev.filter(e => e.k === 'land').map(e => ({ n: e.d.n, t: rel(e) })), settle: rel(ev.find(e => e.k === 'settle')), rearm: rel(ev.find(e => e.k === 'rearm')),
      lid: commit.d.lid, snap, after, rm: window.S8.reduced, step: commit.d.step
    };
  }, PICKS, stall, step, flash);
  await page.close();
  return { ...res, errs };
}
const v60ok = r => { const c = r.counts, rg = c.rig || {}; const fire = (rg.fire || 0) + (rg.muzzle_a || 0) + (rg.muzzle_b || 0) + (rg.fire_reduced || 0), imp = (rg.hit || 0) + (rg.splash || 0);
  return { ok: c.shells === 0 && fire === 0 && imp === 0 && c.impacts === 0 && c.flashes === 0 && c.stripAnims === 0 && c.coins === 0 && c.tfAnims === 0,
    info: `shells ${c.shells} fire/muzzle ${fire} impactClips ${imp} impactCanvases ${c.impacts} hitflash ${c.flashes} stripAnims ${c.stripAnims} coins ${c.coins} transformAnims ${c.tfAnims}` }; };
const gaps = s => s.slice(1).map((x, i) => +(x - s[i]).toFixed(1));
// r13 · highlight luminance (S8.42; verotty r12 MAJOR): ALL tiles, both states, 6 layouts incl. Pixel 7 at DPR 2.625. Three comparisons:
//  A (the pass line) · landing held at t = L + 140 (both glows at peak) vs the SAME frame with the glow animations cancelled (no
//    animation object = glow never started; under RM the glow layers are permanent, so cancelling changes no compositing). Per tile
//    max pixel |dY| <= 0.09 and tile-mean <= 0.08, on hit AND drawn-unpicked tiles.
//  B · drawn-unpicked, the literal reference: the frame BEFORE the landing vs the landing at peak with its ring undone (<= 0.09).
//  C · raster stability on drawn-unpicked tiles: the frame before the landing vs the frame after the landing with everything undone
//    (glows cancelled, ring undone). Must be <= 0.02 (a composited layer appearing / vanishing re-rasterises neighbours: r12 read
//    0.114 -> 0.279 at DPR 2.625). On a hit tile the boat itself crossfades out (its layers animate), so its before/after raster is
//    content, not a glow side effect; reported, not gated.
//  The hit tile's literal before frame shows the BOAT and its landing frame the boat -> chest crossfade (content, not glow), so A is
//  the hit tile's measure. Null control: the before frame shot twice. Must-fail controls: glows forced opaque white; and (412) the
//  r12 path, where the glow layers only appear at the landing.
const GLOW_LAYOUTS_ALL = [['desktop 40 @1.00', { width: 1440, height: 900 }, '&scale=100'], ['desktop 40 @1.15', { width: 1440, height: 900 }, ''], ['desktop 24 @1.15', { width: 1440, height: 900 }, '&board=24'],
  ['phone 360', { width: 360, height: 780, deviceScaleFactor: 3, isMobile: true, hasTouch: true }, ''], ['phone 393', { width: 393, height: 852, deviceScaleFactor: 3, isMobile: true, hasTouch: true }, ''],
  ['pixel7 412 @2.625', { width: 412, height: 915, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true }, '']];
const GLOW_LAYOUTS = process.env.GLOW_LAYOUT ? GLOW_LAYOUTS_ALL.filter(l => l[0] === process.env.GLOW_LAYOUT) : GLOW_LAYOUTS_ALL;   // GLOW_LAYOUT: one layout (tuning)
async function glowScan(vp, q, hit, opt = {}) {   // opt.white / opt.noLive = the must-fail controls
  const page = await browser.newPage(); await page.setViewport(vp);
  await page.goto(URL0 + '?rm=1' + q, { waitUntil: 'load' }); await sleep(1500);
  const rects = await page.evaluate((hit, noLive) => {
    const out = [];
    if (noLive) window.S8draw.glowLayers(false);                // r12 path: no permanent layers; landRM creates them at the landing
    window.S8.cells.forEach(c => { if (!c) return; const n = +c.dataset.n;
      if (hit) {                                                  // as in a real round: the chest stack is prebuilt (hidden) at commit, before any landing
        window.__s8.placeBoat(n); window.S8draw.probeChest(n, false); c.classList.remove('hit'); (c._chestEls || []).forEach(e => e.classList.add('off'));
      }
      const r = c.getBoundingClientRect(); out.push({ n, l: r.left, t: r.top, r: r.right, b: r.bottom }); });
    return out;
  }, hit, !!opt.noLive);
  await sleep(300);
  const shot = () => page.screenshot({ encoding: 'base64' });
  const S0 = await shot(), S0b = await shot();
  await page.evaluate((hit, white, noLive) => window.S8.cells.forEach(c => { if (!c) return;
    window.S8draw.probeLanding(+c.dataset.n, hit, 140);
    if (noLive) c.querySelectorAll('.rmhl').forEach(e => e.classList.remove('live'));
    if (white) c.querySelectorAll('.rmhl').forEach(e => { e.getAnimations().forEach(a => a.cancel()); e.style.background = '#fff'; e.style.webkitMaskImage = e.style.maskImage = 'none'; e.style.clipPath = 'none'; e.style.opacity = 1; });
  }), hit, !!opt.white, !!opt.noLive);
  await sleep(300);
  const SL = await shot();
  let SLu = null;
  if (!hit) {
    await page.evaluate(() => window.S8.cells.forEach(c => { if (!c) return; c._beat.forEach(a => { const t = a.effect && a.effect.target; if (t && t.classList && t.classList.contains('ring')) a.cancel(); }); c.classList.remove('drawn'); }));
    await sleep(200); SLu = await shot();                   // drawn: from here on the ring stays undone, so A compares glow vs no glow only
  }
  await page.evaluate(() => window.S8.cells.forEach(c => { if (c) c.querySelectorAll('.rmhl').forEach(e => { e.getAnimations().forEach(a => a.cancel()); e.style.opacity = ''; }); }));   // r14: back to the CSS floor (0.002), the layer keeps drawing
  await sleep(200);
  const SR = await shot();
  const SA = hit ? SL : SLu;                                 // A = SA vs SR (the same frame with and without the glow)
  await page.evaluate(() => window.S8.cells.forEach(c => { if (!c) return; c._beat.forEach(a => a.cancel()); c.classList.remove('hit', 'drawn'); (c._chestEls || []).forEach(e => e.classList.add('off')); }));
  await sleep(200);
  const SU = await shot();
  const res = await page.evaluate(async (S, rects) => {
    const dec = async s => { if (!s) return null; const im = new Image(); im.src = 'data:image/png;base64,' + s; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d'); x.drawImage(im, 0, 0); return { w: im.width, d: x.getImageData(0, 0, c.width, c.height).data }; };
    const L = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }, Y = (d, i) => 0.2126 * L(d[i]) + 0.7152 * L(d[i + 1]) + 0.0722 * L(d[i + 2]);
    const I = {}; for (const key of Object.keys(S)) I[key] = await dec(S[key]);
    const k = I.S0.w / innerWidth;
    const cmp = (a, b, r) => { if (!a || !b) return null; let s = 0, n = 0, mx = 0, at = null, big = 0;
      for (let y = Math.ceil(r.t * k); y < Math.floor(r.b * k); y++) for (let x = Math.ceil(r.l * k); x < Math.floor(r.r * k); x++) { const i = (y * a.w + x) * 4, d = Y(a.d, i) - Y(b.d, i); s += d; n++; if (Math.abs(d) > 0.02) big++; if (Math.abs(d) > mx) { mx = Math.abs(d); at = { fx: +((x / k - r.l) / (r.r - r.l)).toFixed(2), fy: +((y / k - r.t) / (r.b - r.t)).toFixed(2) }; } }
      return { mean: s / n, max: mx, at, big, px: n }; };
    return rects.map(r => ({ n: r.n, A: cmp(I.SL, I.SR, r), B: cmp(I.SLu, I.S0, r), C: cmp(I.SU, I.S0, r), noise: cmp(I.S0b, I.S0, r).max }));
  }, { S0, S0b, SL: SA, SLu, SR, SU }, rects);
  await page.close();
  return res.map(t => ({ n: t.n, mean: t.A.mean, max: t.A.max, at: t.A.at, B: t.B || { max: 0, mean: 1 }, C: t.C.max, Cat: t.C.at, Cbig: t.C.big, noise: t.noise }));
}

// r15 · per-pixel TIME SERIES of the whole RM round, landing through ceremony. HOUSE-MARGIN V61h (diagnostic, not WCAG, non-blocking), S10 relabel: r15 ruled this
// metric to be WCAG 2.3.1; it is not (WCAG counts flashes per 1 s window; there is no per-pair 1/3 s limit). It stays a house bar: an
// opposing pair counts only when its rise AND its fall both lie inside one sliding 333 ms window. Frames per tile, on its own clock:
//   landing: before (t = -20), t = 0, 20 ... 300, rest (t = 320)
//   ceremony (hit tiles): the lid crossfade at t = G + 0, 20 ... 160, G = the landing -> ceremony gap. G = 610 ms is the SHORTEST gap
//   any round can have (the last shot hits and is the first chest: SETTLE_POINT 330 + SETTLE_GAP 200 + CEREMONY_STOP 80), so the
//   gate uses 610 for every hit tile (worst case) and reports the demo round's real gaps next to it.
// Per pixel: max over i < k with t_k - t_i <= 333 of max( min(max - Y_i, max - Y_k), min(Y_i - min, Y_k - min) ) over [i, k].
// Hit tiles are analysed up to 0.45 S above their frame (the row gap the open lid rises into). HOUSE-MARGIN PASS = every tile <= 0.09.
// S10 r2: house margin only; the WCAG verdict comes from the full-round capture (roundCapture), not from this sparse grid.
// All tiles land together (picks = hits); each tile's frames are its own local times. Options: cycle (RUSTIG on -> off -> on
// first), flipIn (load normal, commit, then the OS flips into RM before any landing), r13 (replay the r13 swap), lidAt (control: the
// lid crossfade starts lidAt ms after the landing, inside the landing beat).
const SERIES_T = [0, 20, 40, 60, 80, 100, 120, 140, 160, 180, 200, 220, 240, 260, 280, 300, 5000];
const CER_T = [0, 20, 40, 60, 80, 100, 120, 140, 160];
const SERIES_PICKS = [14, 20, 27, 33, 38], GAP_MIN = 610, WIN = 333;
async function seriesScan(vp, q, opt = {}) {
  const page = await browser.newPage(); await page.setViewport(vp);
  if (opt.r13) await page.evaluateOnNewDocument(() => { window.__s8ProbeR13Swap = true; });
  if (opt.flipIn) await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'no-preference' }]);
  await page.goto(URL0 + (opt.flipIn ? '?x=1' : '?rm=1') + q, { waitUntil: 'load' }); await sleep(1500);
  if (opt.cycle) { await page.evaluate(() => { document.getElementById('rustig').click(); }); await sleep(400); await page.evaluate(() => { document.getElementById('rustig').click(); }); await sleep(600); }
  const rects = await page.evaluate(P => window.S8.cells.filter(Boolean).map(c => { const n = +c.dataset.n, hit = P.includes(n);
    if (hit) { window.__s8.placeBoat(n); window.S8draw.probeChest(n, false); c.classList.remove('hit'); (c._chestEls || []).forEach(e => e.classList.add('off')); }   // the commit prebuild
    const r = c.getBoundingClientRect(); return { n, hit, l: r.left, t: r.top - (hit ? 0.45 * r.height : 0), r: r.right, b: r.bottom }; }), SERIES_PICKS);
  if (opt.flipIn) { await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]); await sleep(300); }   // mid-round, after the commit, before any landing
  await sleep(600);
  const setup = await page.evaluate(() => ({ rm: window.S8.reduced, wrapped: window.S8.cells.filter(c => c && c._chestSet).every(c => !!c._swp),
    masked: window.S8.cells.filter(Boolean).every(c => c._hl && c._hl2 && c._hl.style.maskImage && c._hl.style.maskImage !== 'none' && c._hl2.style.maskImage && c._hl2.style.maskImage !== 'none') }));
  const ap = await browser.newPage();
  await ap.evaluate(() => {
    window.__F = []; const L = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    window.__add = async (b64, rects, cssW) => { const im = new Image(); im.src = 'data:image/png;base64,' + b64; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
      const x = c.getContext('2d'); x.drawImage(im, 0, 0); const k = im.width / cssW; window.__k = k;
      window.__F.push(rects.map(r => { const x0 = Math.max(0, Math.ceil(r.l * k)), y0 = Math.max(0, Math.ceil(r.t * k)), w = Math.floor(r.r * k) - x0, h = Math.floor(r.b * k) - y0, d = x.getImageData(x0, y0, w, h).data, Y = new Float32Array(w * h);
        for (let i = 0; i < w * h; i++) Y[i] = 0.2126 * L(d[4 * i]) + 0.7152 * L(d[4 * i + 1]) + 0.0722 * L(d[4 * i + 2]); return Y; })); };
    // frames: 0 before, 1 null, 2.. landing (SERIES_T), then ceremony (CER_T); times per tile
    window.__scan = (rects, TL, TC, G, WIN) => rects.map((r, ti) => { const F = window.__F.map(f => f[ti]), N = F[0].length;
      const idx = [0].concat(TL.map((_, i) => 2 + i)).concat(r.hit ? TC.map((_, i) => 2 + TL.length + i) : []);
      const tt = [-20].concat(TL.map(t => t > 300 ? 320 : t)).concat(r.hit ? TC.map(t => G + t) : []);
      const n = idx.length; let pair = 0, n09 = 0, n10 = 0, nullMax = 0; const S = new Float32Array(n);
      for (let p = 0; p < N; p++) { for (let j = 0; j < n; j++) S[j] = F[idx[j]][p]; nullMax = Math.max(nullMax, Math.abs(F[1][p] - F[0][p]));
        let pp = 0;
        for (let i = 0; i < n; i++) { let mx = S[i], mn = S[i];
          for (let k = i + 1; k < n && tt[k] - tt[i] <= WIN; k++) { if (S[k] > mx) mx = S[k]; if (S[k] < mn) mn = S[k];
            const a = Math.min(mx - S[i], mx - S[k]), b = Math.min(S[i] - mn, S[k] - mn); if (a > pp) pp = a; if (b > pp) pp = b; } }
        if (pp > pair) pair = pp; if (pp > 0.09) n09++; if (pp >= 0.10) n10++; }
      return { n: r.n, hit: r.hit, pair, n09, n10, nullMax }; });
  });
  const add = async () => { await page.bringToFront(); await sleep(100); const b = await page.screenshot({ encoding: 'base64' }); await ap.evaluate((b, r, w) => window.__add(b, r, w), b, rects, vp.width); };
  await add(); await add();
  await page.evaluate((R, lidAt) => R.forEach(r => { window.S8draw.probeLanding(r.n, r.hit, 0); if (lidAt != null && r.hit) window.S8draw.probeCeremony(r.n, -lidAt); }), rects, opt.lidAt == null ? null : opt.lidAt);
  for (const t of SERIES_T) { await page.evaluate((t, lidAt) => window.S8.cells.filter(Boolean).forEach(c => { const B = c._beat, nl = lidAt != null && c.classList.contains('hit') ? 2 : 0;
      B.forEach((a, i) => { a.currentTime = (nl && i >= B.length - nl) ? t - lidAt : t; }); }), t, opt.lidAt == null ? null : opt.lidAt); await add(); }
  // ceremony: every landing at rest, then the lid crossfade started once and held at each CER_T
  await page.evaluate(() => window.S8.cells.filter(Boolean).forEach(c => { c._beat.forEach(a => { a.currentTime = 5000; }); if (c.classList.contains('hit')) window.S8draw.probeCeremony(+c.dataset.n, 0); }));
  for (const t of CER_T) { await page.evaluate(t => window.S8.cells.filter(Boolean).forEach(c => { if (c.classList.contains('hit')) c._beat.slice(-2).forEach(a => { a.currentTime = t; }); }), t); await add(); }
  const res = await ap.evaluate((r, TL, TC, G, W) => window.__scan(r, TL, TC, G, W), rects, SERIES_T, CER_T, opt.lidAt != null ? 5000 : GAP_MIN, WIN);
  await ap.close(); await page.close();
  { const bad = !Array.isArray(res) || !res.length ? 'empty series' : res.some(t => !Number.isFinite(t.pair) || !Number.isFinite(t.nullMax)) ? 'NaN in the series' : Math.max(...res.map(t => t.nullMax)) > 0.02 ? 'null control (two identical before-frames) differs by ' + Math.max(...res.map(t => t.nullMax)).toFixed(4) : null;
    if (bad) fault(`V61h series ${vp.width}x${vp.height}${q} ${JSON.stringify(opt)}`, bad); }   // r6
  return { res, setup };
}
// S10 r2 · the full-round WCAG line: counts, where, the clock check, and the area (information) only when strict fails
function wcagFull(R, vp, name = '') {
  // r6: validate the capture BEFORE any verdict reads it; an invalid capture is an instrument fault (formal FAIL)
  const why = [];
  if (!R || !R.counter || !R.frames) why.push('missing capture');
  else { const T = R.counter.times, st0 = R.counter.stats(), DTv = 1000 / 60;
    if (st0.px <= 0 || T.length < 60) why.push(`empty series (${st0.px} px, ${T.length} frames)`);
    if (st0.nanSamples) why.push(`${st0.nanSamples} NaN samples`);
    if (st0.badTimes) why.push(`${st0.badTimes} NaN / non-monotonic timestamps`);
    const off = T.slice(2).map((t, i) => t - T[i + 1]).filter(d => Math.abs(d - DTv) > 0.01).length;   // frame 0 = the before-frame (taken at the commit, stamped -DT)
    if (off) why.push(`${off} frame steps off the 1000/60 ms grid`);
  }
  if (why.length) { fault('capture ' + (name || `${vp.width}x${vp.height}`), why.join('; ')); return { s: { maxTrans: NaN, maxRedTrans: NaN }, ok: false, valid: false, line: 'INVALID CAPTURE: ' + why.join('; ') }; }
  const s = R.counter.stats(), W = R.W, k = R.dpr, at = i => i >= 0 ? `(${Math.round((i % W) / k)}, ${Math.round(Math.floor(i / W) / k)}) CSS` : '-';
  let area = null;
  if (!s.pass) { const f = fieldFor(vp.width, vp.height, k); area = { f, g: areaEscape(R.counter.failIv, R.counter.idx, R.W, R.H, f.dev), r: areaEscape(R.counter.rFailIv, R.counter.idx, R.W, R.H, f.dev) }; }
  const c = R.clock, choreo = [];   // r7: game choreography (content), judged on a valid capture
  if (!c.ok) choreo.push('incomplete round (' + JSON.stringify({ shots: c.shots, lands: c.lands, rearm: c.rearmAt, done: c.roundDone, errs: c.errs }) + ')');
  if (!c.reducedAtEnd) choreo.push('reduced motion no longer active at the end of the round');
  const F = { s, valid: true, choreo, ok: s.pass, line: `max general transitions per 1 s window ${s.maxTrans} (max flashes ${s.maxFlashes})${s.capped ? ' [ring capped]' : ''} at ${at(s.argPx)} · red ${s.maxRedTrans} (flashes ${s.maxRedFlashes})${s.redCapped ? ' [ring capped]' : ''} at ${at(s.argRedPx)} · ` +
    `px >= 7: ${s.pxFail} general, ${s.pxRedFail} red · px with >= 1 general transition ${s.pxWithGeneral}, any luminance transition ${s.pxWithAnyTransition}, red ${s.pxWithRed}, of ${s.px} · saturated-red px seen gamma ${s.pxSatRedGamma} / linear ${s.pxSatRedLinear} · ` +
    `frames ${R.frames} over ${R.roundMs} ms · clock ${c.ok ? 'OK' : 'NOT OK'} (${c.shots} shots gap ${c.shotGaps.join('/')} ms, ${c.lands} landings +${c.landAfterShot.join('/')} ms, ${c.lids} lids, re-arm ${c.rearmAt} ms, RM at end ${c.reducedAtEnd}${c.errs.length ? ', errs ' + c.errs.join(' | ') : ''})` +
    (area ? ` · AREA (information, the verdict stays FAIL): ${area.f.which} field ${area.f.css.join(' x ')} CSS, worst same-window share ${(100 * area.g.worst).toFixed(2)} % general, ${(100 * area.r.worst).toFixed(2)} % red (WCAG bound 25 %)` : '') };
  if (choreo.length) verdict(false, `RM choreography (content) ${name || `${vp.width}x${vp.height}`}`, choreo.join('; ') + ' · WCAG counts of this valid capture: ' + F.line);
  return F;
}
// the demo round's real landing -> ceremony gaps (DEMO draw, seed 43, picks 14 20 27 33 38): L_k = 60 + 340 k + 320; anchor = L_9 + 530;
// the lid of the i-th hit (landing order) starts at anchor + 80 + 70 i
function demoGaps() { const DRAW = [15, 14, 4, 10, 13, 38, 1, 19, 31, 33], L = k => 60 + 340 * k + 320, anchor = L(9) + 530; let i = 0; const g = {};
  DRAW.forEach((n, k) => { if (SERIES_PICKS.includes(n)) g[n] = anchor + 80 + 70 * (i++) - L(k); }); return g; }

// r6 · the run plan: every group of checks the full gate has; each block marks its group when it has completed
plan('V60 glow scans (all tiles x 6 layouts)', !E.V61_ONLY && GLOW_LAYOUTS.length === GLOW_LAYOUTS_ALL.length, E.V61_ONLY ? 'V61_ONLY' : 'GLOW_LAYOUT=' + E.GLOW_LAYOUT);
plan('WCAG synthetic controls', true);
for (const [gname] of GLOW_LAYOUTS_ALL) plan(`V61 WCAG + V61h ${gname}`, SUB !== 'controls' && GLOW_LAYOUTS.some(l => l[0] === gname), SUB === 'controls' ? 'V61_SUBSET=controls' : 'GLOW_LAYOUT=' + E.GLOW_LAYOUT);
plan('V61 in-page controls (a) (b) (c)', true);
if (SUB === 'red') plan('V61 OS flips desktop 24 +100 / +400 (V61_SUBSET=red)', true);
plan('V61 WCAG + RM setup + V61h after the RUSTIG cycle (desktop 40 @1.15, phone 393)', !E.V61_REPLAY && !SUB, E.V61_REPLAY ? 'V61_REPLAY' : 'V61_SUBSET=' + SUB);
plan('V61 WCAG + RM setup + V61h OS flips (desktop 24 +100 / +400, phone 360, phone 393)', !E.V61_REPLAY && !SUB, E.V61_REPLAY ? 'V61_REPLAY' : 'V61_SUBSET=' + SUB);
plan('V61h control r13 swap + V61 WCAG full round with the r13 swap', !E.V61_REPLAY && SUB !== 'red', E.V61_REPLAY ? 'V61_REPLAY' : 'V61_SUBSET=red');
plan('V61h control lid crossfade at +100', !E.V61_REPLAY && SUB !== 'red', E.V61_REPLAY ? 'V61_REPLAY' : 'V61_SUBSET=red');
plan('V60 controls (glows forced white, pixel7 without permanent layers)', !GLOW_ONLY_SKIP, 'V61_ONLY');
plan('V60 + V62 rounds (desktop, phone 393)', !E.GLOW_ONLY && !GLOW_ONLY_SKIP, E.GLOW_ONLY ? 'GLOW_ONLY' : 'V61_ONLY');
try {
  const f4 = x => x.toFixed(4);
  { const p = await browser.newPage(); await p.goto(URL0, { waitUntil: 'load' }); await sleep(800);   // S10: the refresh rate this run measured at
    HZ = await p.evaluate(() => new Promise(r => { let n = 0; const t0 = performance.now(); const f = () => { n++; const d = performance.now() - t0; if (d < 1000) requestAnimationFrame(f); else r(+(n / (d / 1000)).toFixed(1)); }; requestAnimationFrame(f); })); await p.close(); }
  for (const [gname, gvp, gq] of (process.env.V61_ONLY ? [] : GLOW_LAYOUTS)) {
    const h = await glowScan(gvp, gq, true), d = await glowScan(gvp, gq, false);
    const worst = a => a.reduce((m, t) => t.max > m.max ? t : m), hm = worst(h), dm = worst(d), meanMax = Math.max(...h.concat(d).map(t => t.mean)), dMin = d.reduce((m, t) => t.mean < m.mean ? t : m);
    const over = h.concat(d).filter(t => t.max > 0.09).length, overStrict = h.concat(d).filter(t => t.max >= 0.10).length, noise = Math.max(...h.concat(d).map(t => t.noise));
    const bMax = Math.max(...d.map(t => t.B.max)), bMin = Math.min(...d.map(t => t.B.mean)), cMax = Math.max(...d.map(t => t.C)), cW = d.reduce((m, t) => t.C > m.C ? t : m), cHit = Math.max(...h.map(t => t.C));
    if (gname === GLOW_LAYOUTS[GLOW_LAYOUTS.length - 1][0] && GLOW_LAYOUTS.length === GLOW_LAYOUTS_ALL.length) mark('V60 glow scans (all tiles x 6 layouts)');
    verdict(over === 0 && meanMax <= 0.08 && bMax <= 0.09 && cMax <= 0.02, `V60 ${gname} RM glow, all ${h.length} tiles x (hit, drawn)`, `[B drawn vs the frame before the landing: max ${f4(bMax)}, tile-mean min ${f4(bMin)} · C raster stability: max ${f4(cMax)} on drawn tiles (#${cW.n}); hit tiles ${f4(cHit)} = the boat's own crossfade re-rasterising the fading boat, content not glow, not gated] ` + `max pixel dY hit ${f4(hm.max)} (#${hm.n} at ${JSON.stringify(hm.at)}) drawn ${f4(dm.max)} (#${dm.n}) · tiles > .09: ${over}, >= .10: ${overStrict} · tile-mean max ${f4(meanMax)} · drawn-unpicked tile-mean min ${f4(dMin.mean)} (#${dMin.n}) median ${f4(d.map(t => t.mean).sort((p, q) => p - q)[d.length >> 1])} · hit tile-mean median ${f4(h.map(t => t.mean).sort((p, q) => p - q)[h.length >> 1])} · null-control noise ${f4(noise)}`);
  }
  const G = demoGaps();
  // S10 · the synthetic WCAG controls, on the same counter (expected FAIL rows are must-fail lines)
  { const cs = wcagControls(); if (!cs.length) fault('synthetic controls', 'none ran');
    cs.forEach(c => { if (!Number.isFinite(c.n)) fault('synthetic control ' + c.name, 'NaN count'); }); mark('WCAG synthetic controls'); }
  for (const c of wcagControls()) {
    if (c.expect === 'PASS' && c.got !== 'PASS') faults++;   // r7: a misbehaving synthetic control is an instrument fault (fails is counted by verdict)
    verdict(c.got === 'PASS', `WCAG control ${c.name}`, `(${c.kind}) max ${c.kind} transitions per window ${c.n} (flashes ${c.n >> 1}); general ${c.s.maxTrans}, red ${c.s.maxRedTrans}; expected ${c.expect}`, c.expect === 'FAIL'); }
  const full = (vp, q, o = {}) => roundCapture(browser, { url: URL0, vp, q, rm: true, picks: PICKS, ...o });
  const RP = process.env.V61_REPLAY === 'r13' ? { r13: true } : process.env.V61_REPLAY === 'lid100' ? { lidAt: 100 } : {};   // S10: house defect replay (see header)
  for (let [gname, gvp, gq] of (SUB === 'controls' ? [] : GLOW_LAYOUTS)) {
    const gname0 = gname;
    const tag = process.env.V61_REPLAY ? ' [REPLAY ' + process.env.V61_REPLAY + ']' : '';
    const F = wcagFull(await full(gvp, gq, process.env.V61_REPLAY === 'r13' ? { r13: true } : {}), gvp, 'V61 ' + gname);
    const wtag = process.env.V61_REPLAY === 'lid100' ? ' [REPLAY lid100: not injected in the full round (probe-only seek)]' : tag;
    verdict(F.ok, `V61 ${gname}${wtag} WCAG 2.2 flash count (SC 2.3.1 + 2.3.2), full RM round at 60 fps (virtual clock), whole viewport, per pixel, [t, t + 1000 ms), FAIL at >= 7`, F.line);
    const { res: z } = await seriesScan(gvp, gq, RP), H = z.filter(t => t.hit), Dn = z.filter(t => !t.hit), mx = (a, f) => a.length ? Math.max(...a.map(f)) : 0;
    const bad = z.filter(t => t.pair > 0.09).length, w = z.reduce((m, t) => t.pair > m.pair ? t : m);
    mark(`V61 WCAG + V61h ${gname0}`);
    diag(bad === 0, `HOUSE-MARGIN V61h (diagnostic, not WCAG, non-blocking) ${gname}${tag} RM round time series, landing -> ceremony, opposing pair inside a 333 ms window, bound 0.09`,
      `max in-window pair hit ${f4(mx(H, t => t.pair))} drawn ${f4(mx(Dn, t => t.pair))} (worst #${w.n}${w.hit ? 'h' : 'd'}) · tiles > .09: ${bad}, px >= .10: ${z.reduce((a, t) => a + t.n10, 0)} · landing -> ceremony gap used ${GAP_MIN} ms (the minimum of any round); demo round gaps ${JSON.stringify(G)} · null ${f4(mx(z, t => t.nullMax))}`);
  }
  // the spec's in-page must-fail controls (HIT-RULES-D14 :1723-1725), through the real screenshot -> timestamp pipeline
  { const F = wcagFull(await full(GLOW_LAYOUTS_ALL[1][1], GLOW_LAYOUTS_ALL[1][2], { inject: 'white' }), GLOW_LAYOUTS_ALL[1][1], 'in-page control white');
    if (!F.valid) NOTRUN_X.push('V61 in-page control (a) white (invalid capture: see its INSTRUMENT FAULT)');
    if (F.valid) verdict(F.s.maxTrans < 7, 'V61 in-page control (a) desktop 40 @1.15: white highlight pulsed 4 times in 1 s on tile 20, full RM round (must FAIL on the general count)', F.line, true); }
  { const F = wcagFull(await full(GLOW_LAYOUTS_ALL[1][1], GLOW_LAYOUTS_ALL[1][2], { inject: 'red' }), GLOW_LAYOUTS_ALL[1][1], 'in-page control red');
    if (!F.valid) NOTRUN_X.push('V61 in-page control (b) red (invalid capture: see its INSTRUMENT FAULT)');
    if (F.valid) verdict(F.s.maxRedTrans < 7, 'V61 in-page control (b) desktop 40 @1.15: isoluminant saturated red (255,0,0) <-> grey 128 pulsed 4 times in 1 s on tile 20, full RM round (must FAIL on the red count)', F.line, true); }
  { const F = wcagFull(await full(GLOW_LAYOUTS_ALL[1][1], GLOW_LAYOUTS_ALL[1][2], { inject: 'redmid' }), GLOW_LAYOUTS_ALL[1][1], 'in-page control redmid');
    if (!F.valid) NOTRUN_X.push('V61 in-page control (c) redmid (invalid capture: see its INSTRUMENT FAULT)');   // r3 (verotty r2 MAJOR)
    mark('V61 in-page controls (a) (b) (c)');
    if (F.valid) verdict(F.s.maxRedTrans < 7, 'V61 in-page control (c) desktop 40 @1.15: the (b) red pulse over a (200,70,70) rest (between the two flash states), 4 times in 1 s on tile 20, full RM round (must FAIL on the red count)', F.line, true); }
  if (process.env.V61_SUBSET === 'red') {   // r3: the red-affected lines only
    for (const at of [100, 400]) { const F = wcagFull(await full(GLOW_LAYOUTS_ALL[2][1], GLOW_LAYOUTS_ALL[2][2], { flipIn: true, flipAt: at }), GLOW_LAYOUTS_ALL[2][1]);
      verdict(F.ok, `V61 ${GLOW_LAYOUTS_ALL[2][0]} OS flip INTO RM at +${at} ms after commit${at > 100 ? ' (after the second shot fired)' : ', before the landings (verotty r14)'}, WCAG flash count, full round`, F.line); }
    mark('V61 OS flips desktop 24 +100 / +400 (V61_SUBSET=red)');
  }
  if (!process.env.V61_REPLAY && process.env.V61_SUBSET !== 'red') {
  if (!SUB) {
  { const F = wcagFull(await full(GLOW_LAYOUTS_ALL[1][1], GLOW_LAYOUTS_ALL[1][2], { cycle: true }), GLOW_LAYOUTS_ALL[1][1], 'V61 RUSTIG cycle desktop 40 @1.15'), { res: z, setup } = await seriesScan(GLOW_LAYOUTS_ALL[1][1], GLOW_LAYOUTS_ALL[1][2], { cycle: true });
    verdict(F.ok, 'V61 desktop 40 @1.15 after RUSTIG on -> off -> on (fable r14 MAJOR), WCAG flash count, full RM round', F.line);
    verdict(setup.masked && setup.rm, 'RM setup desktop 40 @1.15 after RUSTIG on -> off -> on (fable r14 MAJOR): reduced motion on, glow masks set', `glow masks set on every tile ${setup.masked} · RM ${setup.rm}`);
    diag(z.every(t => t.pair <= 0.09), 'HOUSE-MARGIN V61h (diagnostic, not WCAG, non-blocking) desktop 40 @1.15 after RUSTIG on -> off -> on (fable r14 MAJOR)', `glow masks set on every tile ${setup.masked} · max in-window pair ${f4(Math.max(...z.map(t => t.pair)))}`); }
  { const F = wcagFull(await full(GLOW_LAYOUTS_ALL[4][1], GLOW_LAYOUTS_ALL[4][2], { cycle: true }), GLOW_LAYOUTS_ALL[4][1], 'V61 RUSTIG cycle phone 393'), { res: z, setup } = await seriesScan(GLOW_LAYOUTS_ALL[4][1], GLOW_LAYOUTS_ALL[4][2], { cycle: true });
    verdict(F.ok, 'V61 phone 393 after RUSTIG on -> off -> on, WCAG flash count, full RM round', F.line);
    verdict(setup.masked && setup.rm, 'RM setup phone 393 after RUSTIG on -> off -> on: reduced motion on, glow masks set', `glow masks set on every tile ${setup.masked} · RM ${setup.rm}`);
    diag(z.every(t => t.pair <= 0.09), 'HOUSE-MARGIN V61h (diagnostic, not WCAG, non-blocking) phone 393 after RUSTIG on -> off -> on', `glow masks set on every tile ${setup.masked} · max in-window pair ${f4(Math.max(...z.map(t => t.pair)))}`); }
  mark('V61 WCAG + RM setup + V61h after the RUSTIG cycle (desktop 40 @1.15, phone 393)');
  for (const li of [2, 3, 4]) { const F = wcagFull(await full(GLOW_LAYOUTS_ALL[li][1], GLOW_LAYOUTS_ALL[li][2], { flipIn: true }), GLOW_LAYOUTS_ALL[li][1], 'V61 OS flip ' + GLOW_LAYOUTS_ALL[li][0]), { res: z, setup } = await seriesScan(GLOW_LAYOUTS_ALL[li][1], GLOW_LAYOUTS_ALL[li][2], { flipIn: true });
    verdict(F.ok, `V61 ${GLOW_LAYOUTS_ALL[li][0]} OS flip INTO RM at +100 ms after commit, before the landings (verotty r14), WCAG flash count, full round`, F.line);
    if (li === 2) { const F4 = wcagFull(await full(GLOW_LAYOUTS_ALL[li][1], GLOW_LAYOUTS_ALL[li][2], { flipIn: true, flipAt: 400 }), GLOW_LAYOUTS_ALL[li][1], 'V61 OS flip +400 ' + GLOW_LAYOUTS_ALL[li][0]);   // r3: after the second shot fired
      verdict(F4.ok, `V61 ${GLOW_LAYOUTS_ALL[li][0]} OS flip INTO RM at +400 ms after commit (after the second shot fired), WCAG flash count, full round`, F4.line); }
    verdict(setup.rm && setup.wrapped, `RM setup ${GLOW_LAYOUTS_ALL[li][0]} OS flip INTO RM after commit (verotty r14): reduced motion on, prebuilt chests wrapped`, `prebuilt chests wrapped ${setup.wrapped} · RM ${setup.rm}`);
    diag(z.every(t => t.pair <= 0.09), `HOUSE-MARGIN V61h (diagnostic, not WCAG, non-blocking) ${GLOW_LAYOUTS_ALL[li][0]} OS flip INTO RM after commit, before the landings (verotty r14)`, `prebuilt chests wrapped ${setup.wrapped} · max in-window pair hit ${f4(Math.max(...z.filter(t => t.hit).map(t => t.pair)))} drawn ${f4(Math.max(...z.filter(t => !t.hit).map(t => t.pair)))}`); }
  mark('V61 WCAG + RM setup + V61h OS flips (desktop 24 +100 / +400, phone 360, phone 393)');
  }
  // the r15 house-margin must-fail controls (unchanged) + the full-round WCAG count with the r13 swap (one flash = PASS)
  { const { res: z } = await seriesScan(GLOW_LAYOUTS_ALL[1][1], GLOW_LAYOUTS_ALL[1][2], { r13: true }), H = z.filter(t => t.hit);
    diag(z.every(t => t.pair <= 0.09), 'HOUSE-MARGIN V61h (diagnostic, not WCAG, non-blocking) desktop 40 @1.15 round series with the r13 swap replayed (__s8ProbeR13Swap)', `max in-window pair hit ${f4(Math.max(...H.map(t => t.pair)))} · tiles > .09: ${z.filter(t => t.pair > 0.09).length}`, true);
    const F = wcagFull(await full(GLOW_LAYOUTS_ALL[1][1], GLOW_LAYOUTS_ALL[1][2], { r13: true }), GLOW_LAYOUTS_ALL[1][1], 'V61 r13 full round');
    verdict(F.ok, 'V61 WCAG flash count, full RM round with the r13 swap (expected PASS: at most one flash per pixel)', F.line);
    mark('V61h control r13 swap + V61 WCAG full round with the r13 swap'); }
  { const { res: z } = await seriesScan(GLOW_LAYOUTS_ALL[1][1], GLOW_LAYOUTS_ALL[1][2], { lidAt: 100 }), H = z.filter(t => t.hit); mark('V61h control lid crossfade at +100');
    diag(z.every(t => t.pair <= 0.09), 'HOUSE-MARGIN V61h (diagnostic, not WCAG, non-blocking) desktop 40 @1.15 with the lid crossfade forced to start 100 ms after the landing', `max in-window pair hit ${f4(Math.max(...H.map(t => t.pair)))} · tiles > .09: ${z.filter(t => t.pair > 0.09).length}`, true); }
  }
  if (!GLOW_ONLY_SKIP) { const w = await glowScan(GLOW_LAYOUTS_ALL[1][1], GLOW_LAYOUTS_ALL[1][2], false, { white: true }), wm = w.reduce((m, t) => t.max > m.max ? t : m);
    verdict(w.every(t => t.max <= 0.09) && w.every(t => t.mean <= 0.08), 'V60 desktop 40 @1.15 glows forced opaque white (drawn state)', `max pixel ${f4(wm.max)} tile-mean max ${f4(Math.max(...w.map(t => t.mean)))}`, true); }
  if (!GLOW_ONLY_SKIP) { const z = await glowScan(GLOW_LAYOUTS_ALL[5][1], GLOW_LAYOUTS_ALL[5][2], false, { noLive: true }), zm = z.reduce((m, t) => t.max > m.max ? t : m); mark('V60 controls (glows forced white, pixel7 without permanent layers)');
    verdict(z.every(t => t.max <= 0.09 && t.B.max <= 0.09 && t.C <= 0.02), 'V60 pixel7 412 @2.625 without the permanent layers (r12 path: layers appear at the landing)', `A max ${f4(zm.max)} (#${zm.n}) · B max ${f4(Math.max(...z.map(t => t.B.max)))} · C max ${f4(Math.max(...z.map(t => t.C)))} · tiles A > .09: ${z.filter(t => t.max > 0.09).length}`, true); }
  for (const [vname, vp] of ((process.env.GLOW_ONLY || GLOW_ONLY_SKIP) ? [] : VIEWS)) {   // GLOW_ONLY=1: only the glow scan (tuning)
    const off = await round(vp, { rm: false }), on = await round(vp, { rm: true });
    // V60
    const a = v60ok(on); verdict(a.ok && on.rm === true && !on.errs.length, `V60 ${vname} RM on`, a.info + (on.errs.length ? ' errs ' + on.errs : ''));
    const b = v60ok(off); verdict(b.ok, `V60 ${vname} RM off (control: each count must be > 0)`, b.info, true);
    const perItem = off.counts, gunShown = vname === 'desktop';   // phones: the gun is hidden (S8.43 P2), so no fire clip exists in either mode
    const allPos = perItem.shells > 0 && perItem.flashes > 0 && perItem.impacts > 0 && perItem.coins > 0 && perItem.tfAnims > 0 && perItem.stripAnims > 0 && (!gunShown || ((perItem.rig || {}).fire || 0) > 0);
    verdict(allPos, `V60 ${vname} control detail: every item > 0 without RM`, JSON.stringify(perItem));
    // V62 parity
    const dl = on.lands.map((x, i) => Math.abs(x.t - off.lands[i].t)), dmax = Math.max(...dl);
    const ordOk = JSON.stringify(on.order) === JSON.stringify(off.order) && JSON.stringify(on.record) === JSON.stringify(off.record);
    const gOn = gaps(on.starts), stepOk = gOn.every(g => g >= 340 - 1);
    const dS = Math.abs(on.settle - off.settle), dR = Math.abs(on.rearm - off.rearm);
    const endHits = on.snap.hits.every(h => h.chestOp === 1 && h.chestVis === 'visible' && /matrix\(1, 0, 0, 1, 0, 0\)|none/.test(h.lidTf) && h.lid2 === 0 && h.badgeOp === 1 && h.badgeOn);
    const endRings = on.snap.rings.filter(r => !r.picked).every(r => Math.abs(r.ring - 0.7) < 0.01) && on.snap.rings.filter(r => !r.picked).length > 0;
    const ceremonyOk = on.after.hits.every(h => h.lid2 === 1);
    verdict(dmax <= 16 && ordOk && stepOk && dS <= 16 && dR <= 50 && endHits && endRings && ceremonyOk && on.snap.hits.length === 3,
      `V62 ${vname} parity`, `land |d| max ${dmax.toFixed(1)} ms · order+record equal ${ordOk} · start gaps ${JSON.stringify(gOn)} · settle d ${dS.toFixed(1)} · rearm d ${dR.toFixed(1)} (bound 50, r13 ruling; RM ${on.rearm} / normal ${off.rearm}) · end-of-draw hits closed+badge ${endHits} (${on.snap.hits.length}) · drawn rings .7 ${endRings} (${on.snap.rings.filter(r => !r.picked).length}) · ceremony lid crossfaded ${ceremonyOk} · lid cap ${on.lid && on.lid.step}`);
    // V62 V50 stall stub under RM
    const st = await round(vp, { rm: true, stall: true }); const gS = gaps(st.starts);
    verdict(gS.every(g => g >= 339) && st.starts[4] >= 2000 && st.starts[4] <= 2016 && gS.slice(4).every(g => Math.abs(g - 340) <= 16), `V62 ${vname} V50 stall under RM (shot 5 starts on receipt at 2000, then 340 apart, no catch-up)`, `starts ${JSON.stringify(st.starts)}`);
    // must-fail: RM + step 100
    const s100 = await round(vp, { rm: true, step: 100 }); const g100 = gaps(s100.starts);
    verdict(g100.every(g => g >= 339), `V62 ${vname} RM with step 100`, `gaps ${JSON.stringify(g100)}`, true);
    // must-fail: forced white flash at landing under RM
    const fl = await round(vp, { rm: true, flash: true }); const c = v60ok(fl);
    verdict(c.ok, `V60 ${vname} RM + injected hitflash`, c.info, true);
    if (vname === VIEWS[VIEWS.length - 1][0]) mark('V60 + V62 rounds (desktop, phone 393)');
  }
} catch (e) { fault('crash', String(e && e.stack || e).split('\n').slice(0, 3).join(' | ')); }   // r6: a thrown error is an instrument fault
finally { await browser.close(); await rm(profile, { recursive: true, force: true }); }
await new Promise(r => setTimeout(r, 5000));   // let our own Chrome teardown settle before sampling the box
const cpu1 = cpu();
out.forEach(l => console.log(l));
const cpuOk = cpu0 < 60 && cpu1 < 60;   // (lines above: every verdict as measured)
console.log(`CPU before ${cpu0} % after ${cpu1} % -> timing ${cpuOk ? 'COUNTS' : 'DOES NOT COUNT (box busy)'}; headless rAF measured at ${HZ} Hz; turbo column not exercised (preview has no turbo mode)${process.env.V61_ONLY ? '; V61_ONLY: V60 + V62 not run this time' : ''}`);
// r14: the V62 timing lines (parity, stall, step-100 control) are INVALID when the CPU gate did not hold, and the gate never says PASS then
if (!cpuOk) out.filter(l => / V62 /.test(l)).forEach(l => console.log('INVALID (CPU) · ' + l.slice(5)));
const ran = (() => { const n = re => out.filter(l => re.test(l)).length;   // S10 r2: name what ran (V61_ONLY skips V60 + V62)
  return `reported per-pixel counts cap at 16 (the ring depth; a capped count is marked [ring capped]); ran: ${n(/ WCAG control /)} WCAG synthetic controls, ${n(/ V61 (?!in-page)/)} V61 WCAG full-round lines, ${n(/ V61 in-page control /)} V61 in-page must-fail controls, ${n(/ RM setup /)} RM setup lines, ${n(/^DIAG .*V61h/)} V61h diagnostic lines (non-blocking), ${n(/ V60 /)} V60 lines, ${n(/ V62 /)} V62 lines${process.env.V61_ONLY ? ' (V61_ONLY: V60 + V62 not run)' : ''}${process.env.V61_SUBSET === 'red' ? ' (V61_SUBSET=red: RUSTIG-cycle, phone flips and r13 lines not run)' : ''}`; })();
const NOTRUN = NOTRUN_X.concat(PLAN.filter(p => !p.will).map(p => `${p.g} (skipped: ${p.why})`).concat(PLAN.filter(p => p.will && !DONE.has(p.g)).map(p => `${p.g} (aborted${faults ? ' after an instrument fault' : ''})`))
  .concat(!cpuOk && out.some(l => / V62 /.test(l)) ? ['V62 timing lines (CPU guard did not hold: not counted)'] : []));   // r6 / r7
console.log(fails ? `RESULT FAIL (formal: WCAG V61 + the other checks; ${fails} bad lines${faults ? `, of which ${faults} INSTRUMENT FAULT(s)` : ''}; ${ran})` : cpuOk ? `RESULT PASS (formal: WCAG V61 + the other checks; every line that ran passes, every must-fail control that ran fails; ${ran})` : `RESULT INVALID (CPU) (formal: every line that ran passes as counted, timing not counted; ${ran})`);
{ const plain = diags.filter(d => !d.mustFail), ctl = diags.filter(d => d.mustFail), w = plain.reduce((m, d) => d.v > m.v ? d : m, { v: 0, name: '-' });   // S10 r5
  console.log(diags.length ? `V61h DIAGNOSTIC (non-blocking, not WCAG; 333 ms opposing pair, threshold 0.09): ${!plain.length ? 'content lines NOT RUN' : plain.every(d => d.ok) ? 'PASS' : 'FAIL'} · worst ${w.v.toFixed(4)} (${w.name.replace('HOUSE-MARGIN V61h (diagnostic, not WCAG, non-blocking) ', '')}) over ${plain.length} line(s)` +
    (ctl.length ? ` · controls (expected FAIL): ${ctl.map(d => (d.ok ? 'PASS = UNEXPECTED ' : 'FAIL ') + d.v.toFixed(4)).join(', ')}` : '') : 'V61h DIAGNOSTIC: not run'); }
console.log(NOTRUN.length ? `NOT RUN / NIET UITGEVOERD (never counted as PASS; ${NOTRUN.length - NOTRUN_X.length} of ${PLAN.length} planned groups${NOTRUN_X.length ? ` + ${NOTRUN_X.length} control(s) with an invalid capture` : ''}): ` + NOTRUN.join(' · ') : `NOT RUN / NIET UITGEVOERD: none (all ${PLAN.length} planned groups ran)`);
process.exit(fails ? 1 : cpuOk ? 0 : 2);
