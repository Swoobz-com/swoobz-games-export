// S10 · MEASURE-ONLY (no verdict on the preview, no fix): the WCAG 2.2 flash counter (_wcag-flash.mjs, the same counter V61 uses)
// over the NORMAL (non-reduced) path of one full 10-shot demo round, at normal cadence (340 ms) and on the QUICK path (150 ms shot
// spacing = the S8.29 floor, set through the PROBE-ONLY hook window.__s8ProbeStep = 150), desktop 40 @1.15 + phone 393 @3.
// r2: the capture is the shared roundCapture (_s10-vclock.mjs), the same one V61 uses. Frames: a DETERMINISTIC virtual clock installed before any preview script (performance.now, Date.now, setTimeout / setInterval,
// requestAnimationFrame, and every Web Animation paused + seeked to virtual time), stepped at 1000/60 ms; one screenshot per step,
// whole viewport, every device pixel. Frame 0 = the frame before the commit (the before-effect reference).
// Output: output/s10-flash/measure.json (+ 5 frames for eyes in C:/Users/Erstr/swoobz-archive/keno-s10-flash/frames, outside OneDrive).
// Run from swoob-keno/:  node _s10-flash-measure.mjs   (MEASURE_ONLY_CASE='desktop normal' runs one case)
import { createRequire } from 'node:module';
const puppeteer = createRequire(new URL('../package.json', import.meta.url))('puppeteer-core');
import { mkdtemp, rm, mkdir, writeFile } from 'node:fs/promises'; import { tmpdir } from 'node:os'; import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
import { execSync } from 'node:child_process';
import { areaEscape, fieldFor, WCAG } from './_wcag-flash.mjs';
import { roundCapture, DT } from './_s10-vclock.mjs';
const cpu = () => { try { return +(+execSync('powershell -NoProfile -Command "$s = 1..5 | ForEach-Object { (Get-CimInstance Win32_Processor | Measure-Object LoadPercentage -Average).Average; Start-Sleep -Milliseconds 200 }; ($s | Measure-Object -Average).Average"').toString().trim().replace(',', '.')).toFixed(1); } catch { return NaN; } };
const OUT = 'output/s10-flash', FRAMES = process.env.S10_FRAMES || 'C:/Users/Erstr/swoobz-archive/keno-s10-flash/frames'; await mkdir(FRAMES, { recursive: true });   // frames OUTSIDE OneDrive (sync + indexing load the box)
const cpu0 = cpu();
const profile = await mkdtemp(join(tmpdir(), 'swoob-keno-s10-'));
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', userDataDir: profile, protocolTimeout: 600000, args: ['--no-sandbox'] });
const URL0 = pathToFileURL(process.cwd() + '/preview-s8/keno-s8-motions.html').href;
const PICKS = [14, 20, 27, 33, 38, 2, 7];            // as _s9-rm-check.mjs round(): the demo draw (seed 43) hits 14, 38, 33
const CASES = [['desktop', { width: 1440, height: 900 }, 340], ['desktop', { width: 1440, height: 900 }, 150],
  ['phone393', { width: 393, height: 852, deviceScaleFactor: 3, isMobile: true, hasTouch: true }, 340], ['phone393', { width: 393, height: 852, deviceScaleFactor: 3, isMobile: true, hasTouch: true }, 150]]
  .map(c => [...c, null]);
// DIAG=1: attribution runs (desktop + phone, both cadences): the same round with ONE element class hidden by an injected style (the preview
// files are not touched); the drop in the counts names the element
const DIAGS = [['no shells', '.shell{visibility:hidden!important}'], ['no cannon rig (muzzle flash, smoke, recoil)', 'canvas.rig-gun{visibility:hidden!important}'],
  ['no hit flash', '.hitflash{visibility:hidden!important}'], ['no impact rigs (HIT / SPLASH)', 'canvas.rig-impact{visibility:hidden!important}'], ['no coins', '.coins{visibility:hidden!important}']];
if (process.env.DIAG) { const base = CASES.slice(); CASES.length = 0; for (const c of base) for (const d of DIAGS) if (!(c[0] !== 'desktop' && /cannon rig/.test(d[0]))) CASES.push([c[0], c[1], c[2], d]); }   // phones: the gun is hidden (S8.43 P2)
if (process.env.MEASURE_ONLY_CASE) { const keepC = CASES.filter(c => process.env.MEASURE_ONLY_CASE === c[0] + (c[2] === 150 ? ' quick' : ' normal')); CASES.length = 0; CASES.push(...keepC); }
const sleep = ms => new Promise(r => setTimeout(r, ms));


const res = [];
let HZ = NaN;
try {
  { const p = await browser.newPage(); await p.goto(URL0, { waitUntil: 'load' }); await sleep(800);
    HZ = await p.evaluate(() => new Promise(r => { let n = 0; const t0 = performance.now(); const f = () => { n++; const d = performance.now() - t0; if (d < 1000) requestAnimationFrame(f); else r(+(n / (d / 1000)).toFixed(1)); }; requestAnimationFrame(f); })); await p.close(); }
  for (const [vname, vp, step, diag] of CASES) {
    const label = `${vname} ${step === 150 ? 'QUICK (150 ms)' : 'normal (340 ms)'}${diag ? ' [DIAG: ' + diag[0] + ']' : ''}`, t0real = Date.now();
    const keep = new Set([2, 20, 23, 25, 30]);
    const R = await roundCapture(browser, { url: URL0, vp, q: '', rm: false, step, css: diag ? diag[1] : null, picks: PICKS, K: vp.width * (vp.deviceScaleFactor || 1) * vp.height * (vp.deviceScaleFactor || 1) > 2e6 ? 32 : 64, KR: 16,
      keep: (f, tt) => vname === 'desktop' && step === 340 && !diag && keep.has(f) ? `${FRAMES}/desktop-normal-t${Math.round(tt)}.png` : null });
    const counter = R.counter, W = R.W, H = R.H, geo = R.geo, frames = R.frames, t = R.roundMs, rearmAt = R.rearmAt, saved = R.saved;
    const st = counter.stats(), k = W / vp.width;
    // attribution: every pixel with >= 3 general transitions in some window, by region (CSS px, the geometry read before the commit)
    const ev = R.ev, shots = ev.filter(e => e.k === 'shot'), mouths = shots.filter(e => e.from).map(e => e.from);
    const hitSet = new Set(R.hits), drawnSet = new Set(R.drawn);
    const classify = (x, y) => {
      if (mouths.some(m => Math.hypot(m.x - x, m.y - y) <= 70)) return 'cannon mouth (muzzle flash / recoil / shell launch), <= 70 CSS px of a shot origin';
      for (const c of geo.cells) { const h = c.b - c.t; if (hitSet.has(c.n) && x >= c.l && x < c.r && y >= c.t - 0.45 * h && y < c.b) return 'hit tile + 0.45 above (hit flash, impact rig, wreck, chest rise, lid, coins)'; }
      for (const c of geo.cells) if (x >= c.l && x < c.r && y >= c.t && y < c.b) return drawnSet.has(c.n) ? 'drawn-not-picked tile (splash rig, ring)' : 'other tile (shell overflight / idle)';
      if (geo.gun.some(g => x >= g.l && x < g.r && y >= g.t && y < g.b)) return 'cannon canvas, outside mouth + tiles (cannon body, smoke)';
      return 'outside the tiles (shell flight path / scenery)'; };   // order: mouth zone, hit tiles, other tiles, cannon canvas (a full-width strip), rest
    const cls = {};
    const stampsOf = i => { const out = [], g = counter.g, n = g.cnt[i], K = g.K; for (let j = Math.max(0, n - K); j < n; j++) out.push(+counter.times[g.a[i * K + (j % K)]].toFixed(1)); return out; };   // r2: the t_cross stamps
    const near = s => { let b = null; for (const e of ev) if (e.k === 'shot' || e.k === 'land' || e.k === 'lid' || e.k === 'settle') { const d = s - e.t; if (!b || Math.abs(d) < Math.abs(b.d)) b = { k: e.k, n: e.n, d: +d.toFixed(1) }; } return b; };
    for (let i = 0; i < counter.N; i++) { const g = counter.gMax[i]; if (g < 3) continue; const x = (i % W) / k, y = Math.floor(i / W) / k, c = classify(x, y);
      const o = cls[c] || (cls[c] = { px3: 0, pxFail: 0, max: 0, box: [1e9, 1e9, -1, -1], arg: -1 }); o.px3++; if (g >= WCAG.FAIL_AT) { o.pxFail++; o.box = [Math.min(o.box[0], x), Math.min(o.box[1], y), Math.max(o.box[2], x), Math.max(o.box[3], y)]; } if (g > o.max) { o.max = g; o.arg = i; } }
    Object.values(cls).forEach(o => { o.box = o.box[2] < 0 ? null : o.box.map(v => Math.round(v)); const i = o.arg; o.worst = { css: { x: +((i % W) / k).toFixed(1), y: +(Math.floor(i / W) / k).toFixed(1) }, stamps: stampsOf(i) }; o.worst.nearest = o.worst.stamps.map(near); delete o.arg; });
    // the worst pixel's general transition stamps (the ring keeps the last K) and the nearest events
    const ap = st.argPx, stamps = ap >= 0 ? stampsOf(ap) : [];
    const fld = fieldFor(vp.width, vp.height, k), area = st.pass ? null : { field: fld, general: areaEscape(counter.failIv, counter.idx, W, H, fld.dev), red: areaEscape(counter.rFailIv, counter.idx, W, H, fld.dev) };
    if (area) ['general', 'red'].forEach(q => { const a = area[q]; if (a.at) a.atCss = { x: Math.round(a.at.x / k), y: Math.round(a.at.y / k), w: Math.round(a.field[0] / k), h: Math.round(a.field[1] / k) }; });
    const r = { case: label, viewport: vp, devicePx: [W, H], reducedMotion: geo.reduced, frames, dtMs: +DT.toFixed(3), roundMs: t, rearmAt, stats: st, strict: st.pass ? 'PASS' : 'FAIL (per pixel)', area, regions: cls,
      worstPixel: ap >= 0 ? { css: { x: +((ap % W) / k).toFixed(1), y: +(Math.floor(ap / W) / k).toFixed(1) }, cls: classify((ap % W) / k, Math.floor(ap / W) / k), stamps, nearest: stamps.map(near) } : null,
      events: { commitToFirstShot: shots[0] && shots[0].t, shotGaps: shots.slice(1).map((s, i) => +(s.t - shots[i].t).toFixed(1)), lands: ev.filter(e => e.k === 'land').map(e => e.t), lids: ev.filter(e => e.k === 'lid').map(e => e.t), settle: (ev.find(e => e.k === 'settle') || {}).t, rearm: rearmAt },
      clock: R.clock, hits: R.hits, drawn: R.drawn, savedFrames: saved, wallSec: Math.round((Date.now() - t0real) / 1000) };
    res.push(r);
    console.log(`${label}: frames ${frames} over ${t} ms · strict ${r.strict} · max general transitions/window ${st.maxTrans}${st.capped ? '+' : ''} (flashes ${st.maxFlashes}) · red ${st.maxRedTrans}${st.redCapped ? '+' : ''} · px >= 7: ${st.pxFail} general, ${st.pxRedFail} red · px with >= 1 general transition ${st.pxWithGeneral} · sat-red px ${st.pxSaturatedRedSeen}` +
      (area ? ` · area (information): worst same-window share ${(100 * area.general.worst).toFixed(2)} % general / ${(100 * area.red.worst).toFixed(2)} % red of a ${fld.css.join('x')} CSS field (${fld.which})` : '') + ` · wall ${r.wallSec} s`);
  }
} finally { await browser.close(); await rm(profile, { recursive: true, force: true }); }
await sleep(5000);
const cpu1 = cpu();
const meta = { cpuBefore: cpu0, cpuAfter: cpu1, cpuValid: cpu0 < 60 && cpu1 < 60, hz: HZ, note: 'MEASURE-ONLY. Frames are virtual-clock seeked, so the counts do not depend on the box speed; the CPU line is recorded as the S9 guard asks.' };
await writeFile(`${OUT}/measure${process.env.DIAG ? '-diag' : ''}${process.env.MEASURE_ONLY_CASE ? '-' + process.env.MEASURE_ONLY_CASE.replace(/\s+/g, '-') : ''}.json`, JSON.stringify({ meta, res }, null, 1));
console.log(`CPU before ${cpu0} % after ${cpu1} % (${meta.cpuValid ? 'valid' : 'INVALID'}) · headless rAF ${HZ} Hz`);
