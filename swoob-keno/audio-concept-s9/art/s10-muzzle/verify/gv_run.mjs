// gateotty INT-C3 verifier instrument (independent of measure_muzzle.mjs; only _wcag-flash.mjs is imported, unchanged, as the spec counter).
// Real page (index.html + js/cannon-rig.js + vendored spine-canvas 4.3.13) served from disk by request interception; js/rig-data.js is
// swapped for data built from a JSON folder under verify/variants/<V>/ (atlas + png = the live art/r3/rig/v2 files, read-only).
// OWN clock: performance.now + requestAnimationFrame virtualised (no setTimeout virtualisation needed: shots are called by this script).
// Page CSS animations are PAUSED before the background grab (the .ground swell would move the whole gun canvas; out of rig scope).
// Per step (1000/60 ms) three layers are read back from the SAME pose:
//   FINAL  = the page's own gun canvas (what ships)                      [page canvas readback]
//   BODY   = drawSkeleton(only = every non-muzzle slot)  = recoil layer   [the page's own drawSkeleton, offscreen, same base transform]
//   MUZZLE = drawSkeleton(only = muzzle_a + muzzle_b)    = flame/smoke    [idem]
// plus a control ALL = drawSkeleton(all) which must equal FINAL (0 levels) -> camera/alignment proof.
// Each layer is composited source-over (8-bit gamma) on the page background (screenshot with the gun canvas hidden) and streamed into
// FlashCounter per pixel, and into block-pooled counters (linear-light block mean, B = 4 and 16 CSS px).
//   node art/s10-muzzle/verify/gv_run.mjs <variant> <caseId> [phaseMs] [tag]     (cwd = swoob-keno/)
import { createRequire } from 'node:module';
import { readFile, writeFile, mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, extname } from 'node:path';
import { FlashCounter, areaEscape, fieldFor, decodePNG, WCAG, LIN } from '../../../_wcag-flash.mjs';

const ROOT = process.cwd().replace(/\\/g, '/');
const puppeteer = createRequire(ROOT + '/../package.json')('puppeteer-core');
const [VAR = 'new', CID = 'desk-bl-normal', PHASE = '0', TAG = ''] = process.argv.slice(2);
const phase = +PHASE;
const VDIR = `${ROOT}/art/s10-muzzle/verify/variants/${VAR}`;
const OUT = `C:/Users/Erstr/swoobz-archive/keno-s10-muzzle-verify/${VAR}`;
const NUM = `${ROOT}/art/s10-muzzle/verify/numbers`;
const BASE = 'http://127.0.0.1:5399';
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const DT = 1000 / 60;
const DESK = { width: 1440, height: 900, deviceScaleFactor: 1 };
const PHONE = { width: 393, height: 852, deviceScaleFactor: 3, isMobile: true, hasTouch: true };
const CASES = {
  'desk-bl-normal': { vp: DESK, gun: 'bl', step: 340, shots: 10 },
  'desk-br-normal': { vp: DESK, gun: 'br', step: 340, shots: 10 },
  'desk-bl-turbo': { vp: DESK, gun: 'bl', step: 150, shots: 10, turbo: true },
  'phone-normal': { vp: PHONE, gun: 'phone', step: 340, shots: 10 },
  'phone-turbo': { vp: PHONE, gun: 'phone', step: 150, shots: 10, turbo: true },
  'phone-normal-flip+100': { vp: PHONE, gun: 'phone', step: 340, shots: 8, flipShot: 3, flipAt: 100 },
  'desk-bl-turbo-flip+50': { vp: DESK, gun: 'bl', step: 150, shots: 10, turbo: true, flipShot: 4, flipAt: 50 },
  'desk-bl-turbo-flip+100': { vp: DESK, gun: 'bl', step: 150, shots: 10, turbo: true, flipShot: 4, flipAt: 100 },
  ...Object.fromEntries([0, 100, 200, 300].map(o => [`desk-bl-normal-flip+${o}`, { vp: DESK, gun: 'bl', step: 340, shots: 8, flipShot: 3, flipAt: o }])),
  // INT-C2 A/B: same flip at +200, but the muzzle tracks 1+2 are cleared at the flip (measure-only) -> does fire_reduced then draw?
  'desk-bl-normal-flip+200-clear12': { vp: DESK, gun: 'bl', step: 340, shots: 8, flipShot: 3, flipAt: 200, clear12: true },
  // reduced motion from load (no normal shot ever): the fire_reduced reference
  'desk-bl-rm': { vp: DESK, gun: 'bl', step: 340, shots: 4, rmLoad: true },
};
const C = CASES[CID]; if (!C) throw new Error('case ' + CID);
const PRE = 200, TAIL = 700;

async function rigJs() {
  const skeletons = {};
  for (const n of ['cannon_bl', 'cannon_br', 'cannon_phone', 'impact']) skeletons[n] = JSON.parse(await readFile(`${VDIR}/${n}.json`, 'utf8'));
  const atlas = (await readFile(`${ROOT}/art/r3/rig/v2/swoob_rig_v2.atlas`, 'utf8')).replace(/\r\n/g, '\n');
  let texture = 'art/r3/rig/v2/swoob_rig_v2.png'; try { await readFile(`${VDIR}/swoob_rig_v2.png`); texture = `art/s10-muzzle/verify/variants/${VAR}/swoob_rig_v2.png`; } catch {}   // measure-only atlas copy (k_grey)
  return `globalThis.SWOOB_KENO_RIG_DATA = ${JSON.stringify({ spine: '4.3', texture, sources: {}, atlas, skeletons })};\n`;
}
const CLOCK = () => {
  const R = { now: performance.now.bind(performance), raf: requestAnimationFrame.bind(window), caf: cancelAnimationFrame.bind(window) };
  const G = window.__gv = { on: false, vt: 0, rafs: new Map(), id: 5e6 };
  performance.now = () => (G.on ? G.vt : R.now());
  window.requestAnimationFrame = cb => { if (!G.on) return R.raf(cb); const id = ++G.id; G.rafs.set(id, cb); return id; };
  window.cancelAnimationFrame = id => { if (G.rafs.has(id)) G.rafs.delete(id); else R.caf(id); };
  G.start = () => { G.vt = Math.round(R.now()); G.on = true; return G.vt; };
  G.step = dt => { G.vt += dt; const cbs = [...G.rafs.values()]; G.rafs.clear(); for (const cb of cbs) cb(G.vt); return G.vt; };
};

const rigText = await rigJs();
await mkdir(OUT, { recursive: true }); await mkdir(NUM, { recursive: true });
const prof = await mkdtemp(join(tmpdir(), 'gv-muzzle-'));
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', userDataDir: prof, protocolTimeout: 900000, args: ['--no-sandbox'] });
let result;
try {
  const page = await browser.newPage(); await page.setViewport(C.vp);
  await page.evaluateOnNewDocument(CLOCK);
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: C.rmLoad ? 'reduce' : 'no-preference' }]);
  await page.setRequestInterception(true);
  page.on('request', async req => {
    const u = new URL(req.url()); if (u.origin !== BASE) return req.continue();
    let p = decodeURIComponent(u.pathname); if (p === '/') p = '/index.html';
    if (p === '/js/rig-data.js') return req.respond({ status: 200, contentType: 'text/javascript', body: rigText });
    try { req.respond({ status: 200, contentType: TYPES[extname(p)] || 'application/octet-stream', body: await readFile(ROOT + p) }); } catch { req.respond({ status: 404, body: '' }); }
  });
  const errs = []; page.on('pageerror', e => errs.push(String(e)));
  await page.goto(`${BASE}/index.html`, { waitUntil: 'load' });
  await page.waitForFunction(() => ['spine', 'procedural'].includes(document.documentElement.dataset.rig), { timeout: 20000 });
  await new Promise(r => setTimeout(r, 1500));
  if (await page.evaluate(() => document.documentElement.dataset.rig) !== 'spine') throw new Error('rig not spine');
  await page.evaluate(() => { for (const a of document.getAnimations()) a.pause(); });
  await new Promise(r => setTimeout(r, 300));
  // geometry: canvas rect (device px), ROI = the firing gun's clip bounds (+4 px) inside the canvas
  const geo = await page.evaluate(g => {
    const st = window.__swoobRig.state, c = st.gunSurface.canvas, r = c.getBoundingClientRect(), dpr = devicePixelRatio, b = st.bounds[g], sk = st.guns[g].skeleton;
    const pts = [[b.minX, b.minY], [b.maxX, b.maxY]].map(([x, y]) => [sk.x + sk.scaleX * x, sk.y + sk.scaleY * y]);   // world (css) of the bounds corners
    const base = st.gunSurface.base; const cx = p => base[0] * p[0] + base[4], cy = p => base[3] * p[1] + base[5];
    const x0 = Math.floor(Math.min(cx(pts[0]), cx(pts[1]))) - 4, x1 = Math.ceil(Math.max(cx(pts[0]), cx(pts[1]))) + 4, y0 = Math.floor(Math.min(cy(pts[0]), cy(pts[1]))) - 4, y1 = Math.ceil(Math.max(cy(pts[0]), cy(pts[1]))) + 4;
    const rx = Math.max(0, x0, -Math.round(r.left * dpr)), ry = Math.max(0, y0, -Math.round(r.top * dpr)), rw = Math.min(c.width, x1) - rx, rh = Math.min(c.height, y1) - ry;
    return { cl: r.left, ct: r.top, cw: c.width, ch: c.height, dpr, ox: Math.round(r.left * dpr), oy: Math.round(r.top * dpr), roi: { x: rx, y: ry, w: rw, h: rh }, hidden: c.hidden, base, layout: st.layout.mode };
  }, C.gun);
  if (geo.hidden) throw new Error('gun canvas hidden');
  await page.addStyleTag({ content: 'canvas.rig-gun{visibility:hidden!important}' }); await new Promise(r => setTimeout(r, 200));
  const bgShot = decodePNG(Buffer.from(await page.screenshot()));
  await page.evaluate(() => { for (const s of document.querySelectorAll('style')) if (s.textContent.includes('rig-gun{visibility')) s.remove(); });
  await new Promise(r => setTimeout(r, 200));
  const { roi } = geo, W = roi.w, H = roi.h, N = W * H, VX = geo.ox + roi.x, VY = geo.oy + roi.y;   // ROI origin in viewport device px
  const VW = Math.round(C.vp.width * geo.dpr), VH = Math.round(C.vp.height * geo.dpr);
  const bg = new Uint8Array(N * 3);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const s = ((VY + y) * bgShot.w + VX + x) * bgShot.ch, d = (y * W + x) * 3; bg[d] = bgShot.data[s]; bg[d + 1] = bgShot.data[s + 1]; bg[d + 2] = bgShot.data[s + 2]; }
  await page.evaluate((roi) => {
    const st = window.__swoobRig.state, sf = st.gunSurface, off = document.createElement('canvas'); off.width = sf.canvas.width; off.height = sf.canvas.height;
    const octx = off.getContext('2d', { willReadFrequently: true }); octx.imageSmoothingEnabled = true; octx.imageSmoothingQuality = 'high';
    const names = st.guns.bl ? null : null;
    const all = new Set(st.live.flatMap(r => r.skeleton.slots.map(s => s.data.name)));
    const MUZ = new Set([...all].filter(n => /^(muzzle|fireball)_/.test(n))), BODY = new Set([...all].filter(n => !MUZ.has(n)));
    const enc = arrs => { let s = ''; for (const d of arrs) { const CH = 0x8000; for (let i = 0; i < d.length; i += CH) s += String.fromCharCode.apply(null, d.subarray(i, i + CH)); } return btoa(s); };
    const draw = only => { octx.setTransform(1, 0, 0, 1, 0, 0); octx.clearRect(0, 0, off.width, off.height); octx.setTransform(...sf.base); for (const r of st.live) window.__swoobRig.drawSkeleton(octx, r.skeleton, only); return octx.getImageData(roi.x, roi.y, roi.w, roi.h).data; };
    window.__grab = () => {
      const fin = sf.canvas.getContext('2d').getImageData(roi.x, roi.y, roi.w, roi.h).data;
      const allD = draw(null); let dmax = 0; const pm = (d, i) => (i & 3) === 3 ? d[i] : d[i] * d[i | 3] / 255; for (let i = 0; i < fin.length; i++) { const d = Math.abs(pm(fin, i) - pm(allD, i)); if (d > dmax) dmax = d; }   // premultiplied (what composites) + alpha
      const body = draw(BODY), muz = draw(MUZ);
      let nd = 0; for (let i = 0; i < fin.length; i++) if (Math.abs(pm(fin, i) - pm(allD, i)) > 2) nd++;
      if (nd && !window.__dbg) window.__dbg = enc([fin, allD]);
      return { b64: enc([fin, body, muz]), dmax, nd };
    };
    window.__pose = g => {
      const r = st.guns[g], sk = r.skeleton, b = sf.base, P = n => { const bo = sk.findBone(n); if (!bo) return null; const p = bo.appliedPose; return [+(b[0] * p.worldX + b[4]).toFixed(3), +(b[3] * p.worldY + b[5]).toFixed(3)]; };
      const slot = n => { const s = sk.findSlot(n); const p = s.appliedPose; return { att: p.attachment ? p.attachment.name : null, a: +p.color.a.toFixed(4) }; };
      return { mouth: P('mouth'), ma: P('muzzle_a'), mb: P('muzzle_b'), barrel: P('barrel'), sa: slot('muzzle_a'), sb: slot('muzzle_b'),
        tracks: r.state.tracks.map((e, i) => e ? { i, clip: e.animation.name, tt: +e.trackTime.toFixed(4), done: e.isComplete() } : null).filter(Boolean) };
    };
  }, roi);
  // counters
  const idx = new Int32Array(N); for (let i = 0; i < N; i++) idx[i] = i;
  const L3 = ['final', 'body', 'muzzle'];
  const ctr = Object.fromEntries(L3.map(k => [k, new FlashCounter(idx, { K: 64, KR: 32 })]));
  const BL = [4, 8, 16, 32].map(css => Math.max(1, Math.round(css * geo.dpr)));   // pooled block edge in device px
  const pooled = {};
  for (const B of BL) { const bw = Math.floor(W / B), bh = Math.floor(H / B), bi = new Int32Array(bw * bh); for (let i = 0; i < bi.length; i++) bi[i] = i;
    for (const k of L3) pooled[`${k}@${B}`] = { B, bw, bh, c: new FlashCounter(bi, { K: 64, KR: 32 }), buf: new Uint8Array(bw * bh * 3) }; }
  const INV = v => { let lo = 0, hi = 255; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (LIN[m] <= v) lo = m; else hi = m - 1; } return (lo < 255 && v - LIN[lo] > LIN[lo + 1] - v) ? lo + 1 : lo; };
  const comp = { final: new Uint8Array(N * 3), body: new Uint8Array(N * 3), muzzle: new Uint8Array(N * 3) };
  const bgL = new Float64Array(N); for (let i = 0; i < N; i++) bgL[i] = 0.2126 * LIN[bg[3 * i]] + 0.7152 * LIN[bg[3 * i + 1]] + 0.0722 * LIN[bg[3 * i + 2]];
  const series = []; let dmaxAll = 0; const keepF = []; const keepM = []; const keepB = [];
  const push = (t, pose, grab) => {
    const raw = Buffer.from(grab.b64, 'base64'); if (series.some(r => r.pose.tracks.length) || pose.tracks.length) dmaxAll = Math.max(dmaxAll, grab.dmax);   // after the first rig tick
    const row = { t, pose, dmax: +grab.dmax.toFixed(2), nd: grab.nd };
    L3.forEach((k, li) => { const off = li * N * 4, o = comp[k]; let eAdd = 0, eMax = 0, nVis = 0;
      for (let i = 0; i < N; i++) { const j = off + 4 * i, a = raw[j + 3] / 255, q = 3 * i;
        o[q] = Math.round(a * raw[j] + (1 - a) * bg[q]); o[q + 1] = Math.round(a * raw[j + 1] + (1 - a) * bg[q + 1]); o[q + 2] = Math.round(a * raw[j + 2] + (1 - a) * bg[q + 2]);
        if (k === 'muzzle' && raw[j + 3]) { const L = 0.2126 * LIN[o[q]] + 0.7152 * LIN[o[q + 1]] + 0.0722 * LIN[o[q + 2]], d = L - bgL[i]; eAdd += d; if (d > eMax) eMax = d; if (Math.abs(d) >= 0.10) nVis++; } }
      ctr[k].push(o, 3, t);
      if (k === 'muzzle') { row.eAdd = +eAdd.toFixed(3); row.eMax = +eMax.toFixed(4); row.nVis10 = nVis; }
      for (const B of BL) { const P = pooled[`${k}@${B}`]; for (let by = 0; by < P.bh; by++) for (let bx = 0; bx < P.bw; bx++) { let r = 0, g = 0, b = 0;
          for (let y = by * B; y < by * B + B; y++) for (let x = bx * B; x < bx * B + B; x++) { const q = 3 * (y * W + x); r += LIN[o[q]]; g += LIN[o[q + 1]]; b += LIN[o[q + 2]]; }
          const n = B * B, d = 3 * (by * P.bw + bx); P.buf[d] = INV(r / n); P.buf[d + 1] = INV(g / n); P.buf[d + 2] = INV(b / n); }
        P.c.push(P.buf, 3, t); }
    });
    if (C.vp === DESK || process.env.KEEP) { keepF.push(Buffer.from(comp.final)); keepM.push(Buffer.from(comp.muzzle)); keepB.push(Buffer.from(comp.body)); }
    series.push(row);
  };
  const vt0 = await page.evaluate(() => window.__gv.start());
  if (C.turbo) await page.evaluate(() => document.documentElement.classList.add('turbo'));
  const fireAt = i => PRE + phase + i * C.step;
  const tEnd = fireAt(C.shots - 1) + TAIL;
  const flipT = C.flipShot != null ? fireAt(C.flipShot) + C.flipAt : null;
  let next = 0, t = 0, flipped = false; const calls = [];
  push(-DT, await page.evaluate(g => window.__pose(g), C.gun), await page.evaluate(() => window.__grab()));   // frame before the effect (bg + rest pose)
  for (let k = 1; t <= tEnd; k++) {
    const tNext = k * DT;
    if (flipT != null && !flipped && tNext >= flipT) {
      await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]); flipped = true;
      if (C.clear12) await page.evaluate(g => { const r = window.__swoobRig.state.guns[g]; r.state.clearTrack(1); r.state.clearTrack(2); }, C.gun);
      calls.push({ flipAt: +tNext.toFixed(3) });
    }
    while (next < C.shots && tNext >= fireAt(next) - 60) {   // the game calls rig.fire leadMs (60) before the fire frame
      const fa = vt0 + fireAt(next);
      const mode = await page.evaluate(async (g, fa) => { const m = await import('/js/cannon.js'); m.playGunFire(g, null, { fireAt: fa, start: null, target: null, burstLifetime: 0 }); return matchMedia('(prefers-reduced-motion: reduce)').matches ? 'reduced' : document.documentElement.classList.contains('turbo') ? 'turbo' : 'normal'; }, C.gun, fa);
      calls.push({ shot: next, fireAt: fireAt(next), calledBefore: +tNext.toFixed(3), mode }); next++;
    }
    const vt = await page.evaluate(dt => window.__gv.step(dt), DT); t = +(vt - vt0).toFixed(3);
    push(t, await page.evaluate(g => window.__pose(g), C.gun), await page.evaluate(() => window.__grab()));
  }
  // screenshot cross-check at the current (last) frame: page screenshot of the ROI vs my FINAL composite
  const shot = decodePNG(Buffer.from(await page.screenshot()));
  let sdMax = 0, sdSum = 0; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (let c = 0; c < 3; c++) { const d = Math.abs(shot.data[((VY + y) * shot.w + VX + x) * shot.ch + c] - comp.final[3 * (y * W + x) + c]); sdSum += d; if (d > sdMax) sdMax = d; }
  const dbg = await page.evaluate(() => window.__dbg || null); if (dbg) await writeFile(`${OUT}/${CID}${TAG}.dbg.bin`, Buffer.from(dbg, "base64"));
  const starts = await page.evaluate(() => (window.__swoobRig.dev?.starts || []).filter(s => s.clip !== 'idle').map(s => ({ clip: s.clip, track: s.track, S: s.S, now: s.now, tt: +s.trackTime.toFixed(4) })));
  for (const k of L3) ctr[k].finish(); for (const P of Object.values(pooled)) P.c.finish();
  const fld = fieldFor(C.vp.width, C.vp.height, geo.dpr);
  const vmap = new Int32Array(N); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) vmap[y * W + x] = (VY + y) * VW + VX + x;
  const layer = {};
  for (const k of L3) { const c = ctr[k], s = c.stats(); const ag = areaEscape(c.failIv, vmap, VW, VH, fld.dev), ar = areaEscape(c.rFailIv, vmap, VW, VH, fld.dev);
    const hist = {}; for (let i = 0; i < N; i++) { const g = c.gMax[i]; if (g) hist[g] = (hist[g] || 0) + 1; }
    layer[k] = { maxGen: s.maxTrans, maxRed: s.maxRedTrans, capped: s.capped || s.redCapped, pxGe7: s.pxFail, pxRedGe7: s.pxRedFail, pxAnyGen: s.pxWithGeneral, areaGenPct: +(100 * ag.worst).toFixed(3), areaRedPct: +(100 * ar.worst).toFixed(3),
      pxGe7_shareOfField: +(100 * s.pxFail / (fld.dev[0] * fld.dev[1])).toFixed(3), nan: s.nanSamples, badTimes: s.badTimes, hist };
    await writeFile(`${OUT}/${CID}${TAG}.${k}.gmax.bin`, Buffer.from(c.gMax)); await writeFile(`${OUT}/${CID}${TAG}.${k}.rmax.bin`, Buffer.from(c.r.max)); }
  const pool = {}; for (const [key, P] of Object.entries(pooled)) { const s = P.c.stats(); let px7 = 0; for (let i = 0; i < P.c.N; i++) if (P.c.gMax[i] >= 7) px7++;
    pool[key] = { Bdev: P.B, maxGen: s.maxTrans, maxRed: s.maxRedTrans, blocksGe7: px7, blocks: P.c.N, areaGe7Pct: +(100 * px7 * P.B * P.B / (fld.dev[0] * fld.dev[1])).toFixed(3) }; }
  if (keepF.length) { await writeFile(`${OUT}/${CID}${TAG}.final.frames.bin`, Buffer.concat(keepF)); await writeFile(`${OUT}/${CID}${TAG}.muzzle.frames.bin`, Buffer.concat(keepM)); await writeFile(`${OUT}/${CID}${TAG}.body.frames.bin`, Buffer.concat(keepB)); }
  await writeFile(`${OUT}/${CID}${TAG}.bg.bin`, Buffer.from(bg));
  result = { variant: VAR, case: CID, tag: TAG, phaseMs: phase, cfg: C, geo, roiViewport: { x: VX, y: VY, w: W, h: H }, field: fld, frames: series.length, alignMaxLevelsFinalVsRedraw: dmaxAll,
    screenshotVsComposite: { max: sdMax, mean: +(sdSum / (N * 3)).toFixed(4) }, layer, pool, calls, starts, series, errs };
  await writeFile(`${NUM}/${VAR}__${CID}${TAG}.json`, JSON.stringify(result));
  const f = layer.final, b = layer.body, m = layer.muzzle;
  console.log(`${VAR} ${CID}${TAG} ph${phase}: FINAL ${f.maxGen}/${f.maxRed} area ${f.areaGenPct}% | BODY ${b.maxGen}/${b.maxRed} px>=7 ${b.pxGe7} area ${b.areaGenPct}% | MUZZLE ${m.maxGen}/${m.maxRed} px>=7 ${m.pxGe7} area ${m.areaGenPct}% | pool F/B/M ${BL.map(B => `@${B}:${pool[`final@${B}`].maxGen}/${pool[`body@${B}`].maxGen}/${pool[`muzzle@${B}`].maxGen}`).join(' ')} | align ${dmaxAll} shot ${sdMax}/${result.screenshotVsComposite.mean} | errs ${errs.length}`);
} finally { await browser.close(); await rm(prof, { recursive: true, force: true }); }
