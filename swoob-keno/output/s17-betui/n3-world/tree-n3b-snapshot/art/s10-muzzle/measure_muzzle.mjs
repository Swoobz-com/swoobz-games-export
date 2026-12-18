// INT-C3 muzzle measure (rigotty, S10). Self-check instrument, not the verdict (gateotty + the in-game V61 run are).
// What it does: loads the REAL game page (index.html, js/cannon-rig.js, vendored spine-canvas 4.3.13) from disk through
// request interception (no server), swaps js/rig-data.js for rig data built from a chosen JSON folder (orig | new; atlas + png
// are always the unchanged art/r3/rig/v2 files), installs the shared deterministic virtual clock (_s10-vclock.mjs VCLOCK),
// fires N shots from ONE gun through the game's own playGunFire (so mode() picks fire / fire_turbo / fire_reduced and the
// muzzle round-robin exactly as in play), steps 1000/60 ms, reads the gun canvas every step and composites it (source-over,
// 8-bit gamma, what the browser does) over the page's own background captured once with the gun canvas hidden.
// Every composite frame is streamed into the shared FlashCounter (_wcag-flash.mjs, imported unchanged).
// LAYER = the gun canvas only (cannon rig: carriage + barrel + muzzle slots), composited on the static page background.
// Other page animation is excluded on purpose (isolation). The in-game final-frame check is the integrator's (M2).
//   node art/s10-muzzle/measure_muzzle.mjs <orig|new> [case ...]      (run from swoob-keno/)
// Output: art/s10-muzzle/numbers/<variant>.json ; frames + per-pixel count maps in C:/Users/Erstr/swoobz-archive/keno-s10-muzzle/
import { createRequire } from 'node:module';
import { readFile, writeFile, mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, extname } from 'node:path';
import { createHash } from 'node:crypto';
import { FlashCounter, areaEscape, fieldFor, decodePNG, WCAG } from '../../_wcag-flash.mjs';
import { VCLOCK, DT } from '../../_s10-vclock.mjs';

const ROOT = process.cwd().replace(/\\/g, '/');
const puppeteer = createRequire(ROOT + '/../package.json')('puppeteer-core');
const VARIANT = process.argv[2] || 'orig';
const ONLY = process.argv.slice(3);
const JSON_DIR = `art/s10-muzzle/${VARIANT}`;
const RIG_V2 = 'art/r3/rig/v2';
const ARCH = `C:/Users/Erstr/swoobz-archive/keno-s10-muzzle/${VARIANT}`;
const BASE = 'http://127.0.0.1:5391';
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav' };
const sha = b => createHash('sha256').update(b).digest('hex');

async function rigData() {   // same shape as _build-rig-data.mjs, JSON from JSON_DIR, atlas + png from v2 (unchanged)
  const skeletons = {}, sources = {};
  for (const n of ['cannon_bl', 'cannon_br', 'cannon_phone', 'impact']) {
    const raw = await readFile(`${ROOT}/${JSON_DIR}/${n}.json`); sources[`${n}.json`] = sha(raw); skeletons[n] = JSON.parse(raw.toString('utf8')); }
  const atlasRaw = await readFile(`${ROOT}/${RIG_V2}/swoob_rig_v2.atlas`);
  const data = { spine: '4.3', texture: `${RIG_V2}/swoob_rig_v2.png`, sources, atlas: atlasRaw.toString('utf8').replace(/\r\n/g, '\n'), skeletons };
  return { text: `globalThis.SWOOB_KENO_RIG_DATA = ${JSON.stringify(data)};\n`, sources };
}

// cases: gun, viewport, shot step ms, shots, flip (ms after the fireAt of shot `flipShot` at which prefers-reduced-motion flips on)
const DESK = { width: 1440, height: 900, deviceScaleFactor: 1 };
const PHONE = { width: 393, height: 852, deviceScaleFactor: 3, isMobile: true, hasTouch: true };
const CASES = [
  { id: 'desktop-normal', vp: DESK, gun: 'bl', step: 340, shots: 10, turbo: false },
  { id: 'desktop-turbo', vp: DESK, gun: 'bl', step: 150, shots: 10, turbo: true },
  { id: 'desktop-br-normal', vp: DESK, gun: 'br', step: 340, shots: 10, turbo: false },
  { id: 'phone-normal', vp: PHONE, gun: 'phone', step: 340, shots: 10, turbo: false },
  { id: 'phone-turbo', vp: PHONE, gun: 'phone', step: 150, shots: 10, turbo: true },
  ...[0, 100, 200].map(o => ({ id: `desktop-normal-flipRM+${o}`, vp: DESK, gun: 'bl', step: 340, shots: 8, turbo: false, flipShot: 3, flipAt: o })),
  { id: 'desktop-turbo-flipRM+50', vp: DESK, gun: 'bl', step: 150, shots: 10, turbo: true, flipShot: 4, flipAt: 50 },
].filter(c => !ONLY.length || ONLY.includes(c.id));

const PRE = 200, TAIL = 700, KEEP = process.env.KEEPALL ? 100000 : 60;   // ms before the first fireAt, ms after the last; frames kept for sheets/gifs
await mkdir(ARCH, { recursive: true }); await mkdir(`${ROOT}/art/s10-muzzle/numbers`, { recursive: true });
const { text: RIGJS, sources } = await rigData();
const profile = await mkdtemp(join(tmpdir(), 'keno-muzzle-'));
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', userDataDir: profile, protocolTimeout: 600000, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const out = { variant: VARIANT, jsonDir: JSON_DIR, sources, dtMs: DT, cases: [] };
try {
  for (const C of CASES) {
    const page = await browser.newPage(); await page.setViewport(C.vp);
    await page.evaluateOnNewDocument(VCLOCK);
    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'no-preference' }]);
    await page.setRequestInterception(true);
    page.on('request', async req => {
      const u = new URL(req.url());
      if (u.origin !== BASE) return req.continue();
      let p = decodeURIComponent(u.pathname); if (p === '/') p = '/index.html';
      if (p === '/js/rig-data.js') return req.respond({ status: 200, contentType: 'text/javascript', body: RIGJS, headers: { 'Cache-Control': 'no-store' } });
      try { const b = await readFile(ROOT + p); req.respond({ status: 200, contentType: TYPES[extname(p)] || 'application/octet-stream', body: b }); }
      catch { req.respond({ status: 404, body: 'nf' }); }
    });
    const errs = []; page.on('pageerror', e => errs.push(String(e)));
    await page.goto(`${BASE}/index.html`, { waitUntil: 'load' });
    await page.waitForFunction(() => document.documentElement.dataset.rig === 'spine' || document.documentElement.dataset.rig === 'procedural', { timeout: 20000 });
    await new Promise(r => setTimeout(r, 1200));
    const flag = await page.evaluate(() => document.documentElement.dataset.rig);
    if (flag !== 'spine') throw new Error(`${C.id}: rig flag ${flag}`);
    // the gun canvas rect + a background screenshot with the gun canvas hidden
    const geo = await page.evaluate(() => { const c = document.querySelector('canvas.rig-gun'), r = c.getBoundingClientRect(); return { l: r.left, t: r.top, w: c.width, h: c.height, cssW: r.width, cssH: r.height, dpr: devicePixelRatio, hidden: c.hidden }; });
    if (geo.hidden) throw new Error(`${C.id}: gun canvas hidden`);
    await page.addStyleTag({ content: 'canvas.rig-gun{visibility:hidden!important}' });
    await new Promise(r => setTimeout(r, 300));
    const bgFull = decodePNG(Buffer.from(await page.screenshot({ captureBeyondViewport: false })));
    await page.evaluate(() => { for (const s of document.querySelectorAll('style')) if (s.textContent.includes('canvas.rig-gun{visibility')) s.remove(); });
    const W = geo.w, H = geo.h, ox = Math.round(geo.l * geo.dpr), oy = Math.round(geo.t * geo.dpr);
    const bg = new Uint8Array(W * H * 3);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const X = Math.min(bgFull.w - 1, Math.max(0, ox + x)), Y = Math.min(bgFull.h - 1, Math.max(0, oy + y)), s = (Y * bgFull.w + X) * bgFull.ch, d = (y * W + x) * 3; bg[d] = bgFull.data[s]; bg[d + 1] = bgFull.data[s + 1]; bg[d + 2] = bgFull.data[s + 2]; }
    const idx = new Int32Array(W * H); for (let i = 0; i < idx.length; i++) idx[i] = i;
    const counter = new FlashCounter(idx, { K: 64, KR: 32 });
    const comp = new Uint8Array(W * H * 4);
    const keep = []; let frames = 0;
    const grab = async t => {
      const b64 = await page.evaluate(() => { const c = document.querySelector('canvas.rig-gun'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
        let s = ''; const CH = 0x8000; for (let i = 0; i < d.length; i += CH) s += String.fromCharCode.apply(null, d.subarray(i, i + CH)); return btoa(s); });
      const px = Buffer.from(b64, 'base64'); if (px.length !== W * H * 4) throw new Error(`${C.id}: canvas size changed`);
      for (let i = 0, j = 0; i < W * H; i++, j += 4) { const a = px[j + 3] / 255, k = i * 3;
        comp[j] = Math.round(a * px[j] + (1 - a) * bg[k]); comp[j + 1] = Math.round(a * px[j + 1] + (1 - a) * bg[k + 1]); comp[j + 2] = Math.round(a * px[j + 2] + (1 - a) * bg[k + 2]); comp[j + 3] = 255; }
      counter.push(comp, 4, t); frames++;
      if (keep.length < KEEP && t >= PRE - DT) keep.push(Buffer.from(comp));
    };
    const vt0 = await page.evaluate(() => window.__V.go());
    // schedule the shots on the virtual clock: fire() 100 ms before each fireAt (the game calls it ahead; LEAD 60 / turbo 40)
    const plan = await page.evaluate(async (c, PRE) => {
      const m = await import('/js/cannon.js');
      if (c.turbo) document.documentElement.classList.add('turbo');
      const t0 = performance.now(), log = [];
      for (let i = 0; i < c.shots; i++) { const fireAt = t0 + PRE + i * c.step;
        setTimeout(() => { m.playGunFire(c.gun, null, { fireAt, start: null, target: null, burstLifetime: 0 }); log.push({ i, fireAt: fireAt - t0, calledAt: performance.now() - t0 }); }, Math.max(0, PRE + i * c.step - 100)); }
      window.__plan = log; return { t0 };
    }, C, PRE);
    const tEnd = PRE + (C.shots - 1) * C.step + TAIL;
    const flipT = C.flipShot != null ? PRE + C.flipShot * C.step + C.flipAt : null; let flipped = false, flipAtT = null;
    await grab(-DT);   // the before-effect frame
    for (let t = 0; t <= tEnd;) {
      const vt = await page.evaluate(dt => window.__V.step(dt), DT); t = +(vt - vt0).toFixed(3);
      if (flipT != null && !flipped && t >= flipT) { await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]); flipped = true; flipAtT = t; }
      await grab(t);
    }
    counter.finish();
    const st = counter.stats();
    const dev = await page.evaluate(() => { const d = window.__swoobRig?.dev; return { starts: (d?.starts || []).map(s => ({ clip: s.clip, track: s.track, S: s.S, now: s.now, lateMs: +s.lateMs.toFixed(2) })), maxDeviation: d?.maxDeviation, plan: window.__plan, errs: window.__V.errs.slice(0, 5) }; });
    // area (WCAG 2.3.1 escape): the fail mask mapped into the full viewport in device px, field 341x256 CSS (or 1/3 viewport)
    const VW = Math.round(C.vp.width * geo.dpr), VH = Math.round(C.vp.height * geo.dpr);
    const vmap = new Int32Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) vmap[y * W + x] = Math.min(VH - 1, Math.max(0, oy + y)) * VW + Math.min(VW - 1, Math.max(0, ox + x));
    const fld = fieldFor(C.vp.width, C.vp.height, geo.dpr);
    const area = { field: fld, general: areaEscape(counter.failIv, vmap, VW, VH, fld.dev), red: areaEscape(counter.rFailIv, vmap, VW, VH, fld.dev) };
    // per-pixel maps for the eyes (general max, red max) + kept frames
    const gmap = Buffer.from(counter.gMax), rmap = Buffer.from(counter.r.max);
    await writeFile(`${ARCH}/${C.id}.gmax.bin`, gmap); await writeFile(`${ARCH}/${C.id}.rmax.bin`, rmap);
    await writeFile(`${ARCH}/${C.id}.frames.bin`, Buffer.concat(keep)); await writeFile(`${ARCH}/${C.id}.bg.bin`, Buffer.from(bg));
    // histogram of per-pixel max general transitions (px counts)
    const hist = {}; for (let i = 0; i < counter.N; i++) { const g = counter.gMax[i]; if (g) hist[g] = (hist[g] || 0) + 1; }
    const rhist = {}; for (let i = 0; i < counter.N; i++) { const g = counter.r.max[i]; if (g) rhist[g] = (rhist[g] || 0) + 1; }
    const worst = st.argPx >= 0 ? { x: st.argPx % W, y: Math.floor(st.argPx / W) } : null;
    const r = { id: C.id, gun: C.gun, viewport: C.vp, canvas: { W, H, ox, oy, dpr: geo.dpr }, step: C.step, shots: C.shots, turbo: C.turbo, flip: flipT != null ? { plannedT: flipT, at: flipAtT } : null,
      frames, keptFrames: keep.length, stats: st, sc232_perPixel: st.maxTrans < WCAG.FAIL_AT && st.maxRedTrans < WCAG.FAIL_AT ? 'PASS' : 'FAIL',
      area: { field: fld, generalWorst: +(100 * area.general.worst).toFixed(3), redWorst: +(100 * area.red.worst).toFixed(3), generalAt: area.general.at, redAt: area.red.at },
      sc231: (st.maxTrans < WCAG.FAIL_AT && st.maxRedTrans < WCAG.FAIL_AT) ? 'PASS (count)' : (area.general.worst < 0.25 && area.red.worst < 0.25 ? 'PASS (area escape: flashing area < 25 % of the field)' : 'FAIL'),
      hist, rhist, worst, clipStarts: dev.starts.filter(s => s.clip !== 'idle').length, clips: [...new Set(dev.starts.map(s => s.clip))], maxDeviation: dev.maxDeviation, pageErrs: errs.concat(dev.errs) };
    out.cases.push(r);
    console.log(`${VARIANT} ${C.id}: frames ${frames} · max general ${st.maxTrans}${st.capped ? '+' : ''} (flashes ${st.maxFlashes}) · red ${st.maxRedTrans}${st.redCapped ? '+' : ''} · px>=7 ${st.pxFail} gen / ${st.pxRedFail} red · 2.3.2 ${r.sc232_perPixel} · area ${r.area.generalWorst} % gen / ${r.area.redWorst} % red of ${fld.css.join('x')} · 2.3.1 ${r.sc231} · clips ${r.clips.join(',')} · errs ${r.pageErrs.length}`);
    await page.close();
  }
} finally { await browser.close(); await rm(profile, { recursive: true, force: true }); }
const tag = ONLY.length ? '-' + ONLY.join('+').replace(/[^\w+-]/g, '_') : '';
await writeFile(`${ROOT}/art/s10-muzzle/numbers/${VARIANT}${tag}.json`, JSON.stringify(out, null, 1));
