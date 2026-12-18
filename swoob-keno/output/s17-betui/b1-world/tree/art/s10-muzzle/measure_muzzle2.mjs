// INT-C3 round-2 instrument (rigotty). Same page / runtime / clock / shot path as measure_muzzle.mjs (round 1), plus what the
// round-1 refutations asked for:
//   · THREE layers from the SAME pose every step: FINAL = the page's gun canvas; BODY = drawSkeleton(only = every non-muzzle slot);
//     MUZZLE = drawSkeleton(only = /^(muzzle|fireball)_/ slots) - the page's own drawSkeleton (window.__swoobRig, DEV) on an offscreen
//     canvas with the page canvas' base transform. ALIGN = max |drawSkeleton(all) - page canvas| (must be 0 after the first tick).
//   · page CSS animations paused before the background grab (the .ground swell moved the canvas 1 px between runs in round 1).
//   · the added-light pulse of the MUZZLE layer: eAdd(t) = sum over px of (L - L_bg), per shot: peak, the largest ONE-FRAME rise as
//     % of the peak, number of local peaks above 1 % of the peak.
//   · FIREBALL layer (slots /^fireball_/, or the muzzle slots while the fireball is the attachment) + BODY composites for the first two
//     shots' first 70 ms -> gap_muzzle.py (barrel-to-fireball gap in device px).
// Counter = the shared _wcag-flash.mjs, imported unchanged.
//   node art/s10-muzzle/measure_muzzle2.mjs <variant> <case>      (cwd = swoob-keno/)
import { createRequire } from 'node:module';
import { readFile, writeFile, mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, extname } from 'node:path';
import { createHash } from 'node:crypto';
import { FlashCounter, areaEscape, fieldFor, decodePNG, WCAG, LIN } from '../../_wcag-flash.mjs';
import { VCLOCK, DT } from '../../_s10-vclock.mjs';

const ROOT = process.cwd().replace(/\\/g, '/');
const puppeteer = createRequire(ROOT + '/../package.json')('puppeteer-core');
const [VARIANT = 'new2', CID = 'desktop-normal'] = process.argv.slice(2);
const JSON_DIR = `art/s10-muzzle/${VARIANT}`, RIG_V2 = 'art/r3/rig/v2';
const ARCH = `C:/Users/Erstr/swoobz-archive/keno-s10-muzzle/r2/${VARIANT}`;
const BASE = 'http://127.0.0.1:5392';
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav' };
const sha = b => createHash('sha256').update(b).digest('hex');
const DESK = { width: 1440, height: 900, deviceScaleFactor: 1 };
const PHONE = { width: 393, height: 852, deviceScaleFactor: 3, isMobile: true, hasTouch: true };
const CASES = {
  'desktop-normal': { vp: DESK, gun: 'bl', step: 340, shots: 10 },
  'desktop-turbo': { vp: DESK, gun: 'bl', step: 150, shots: 10, turbo: true },
  'desktop-br-normal': { vp: DESK, gun: 'br', step: 340, shots: 10 },
  'phone-normal': { vp: PHONE, gun: 'phone', step: 340, shots: 10 },
  'phone-turbo': { vp: PHONE, gun: 'phone', step: 150, shots: 10, turbo: true },
  'desktop-normal-flipRM+100': { vp: DESK, gun: 'bl', step: 340, shots: 8, flipShot: 3, flipAt: 100 },
  'phone-normal-flipRM+100': { vp: PHONE, gun: 'phone', step: 340, shots: 8, flipShot: 3, flipAt: 100 },
  'desktop-turbo-flipRM+50': { vp: DESK, gun: 'bl', step: 150, shots: 10, turbo: true, flipShot: 4, flipAt: 50 },
};
const C = CASES[CID]; if (!C) throw new Error('unknown case ' + CID);
const PHASE = +(process.env.PHASE || 0);   // ms added to every fireAt (phase of the shots against the 60 Hz frame grid)
if (process.env.SHOTS) C.shots = +process.env.SHOTS;   // short runs (gap sweep)
const PRE = 200 + PHASE, TAIL = 700, KEEP = 60, GAPWIN = 70;

async function rigData() {
  const skeletons = {}, sources = {};
  for (const n of ['cannon_bl', 'cannon_br', 'cannon_phone', 'impact']) { const raw = await readFile(`${ROOT}/${JSON_DIR}/${n}.json`); sources[`${n}.json`] = sha(raw); skeletons[n] = JSON.parse(raw.toString('utf8')); }
  const atlasRaw = await readFile(`${ROOT}/${RIG_V2}/swoob_rig_v2.atlas`);
  return { text: `globalThis.SWOOB_KENO_RIG_DATA = ${JSON.stringify({ spine: '4.3', texture: `${RIG_V2}/swoob_rig_v2.png`, sources, atlas: atlasRaw.toString('utf8').replace(/\r\n/g, '\n'), skeletons })};\n`, sources };
}

await mkdir(ARCH, { recursive: true }); await mkdir(`${ROOT}/art/s10-muzzle/numbers/r2`, { recursive: true });
const { text: RIGJS, sources } = await rigData();
const profile = await mkdtemp(join(tmpdir(), 'keno-muzzle2-'));
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', userDataDir: profile, protocolTimeout: 900000, args: ['--no-sandbox'] });
try {
  const page = await browser.newPage(); await page.setViewport(C.vp);
  await page.evaluateOnNewDocument(VCLOCK);
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'no-preference' }]);
  await page.setRequestInterception(true);
  page.on('request', async req => {
    const u = new URL(req.url()); if (u.origin !== BASE) return req.continue();
    let p = decodeURIComponent(u.pathname); if (p === '/') p = '/index.html';
    if (p === '/js/rig-data.js') return req.respond({ status: 200, contentType: 'text/javascript', body: RIGJS });
    try { req.respond({ status: 200, contentType: TYPES[extname(p)] || 'application/octet-stream', body: await readFile(ROOT + p) }); } catch { req.respond({ status: 404, body: 'nf' }); }
  });
  const errs = []; page.on('pageerror', e => errs.push(String(e)));
  await page.goto(`${BASE}/index.html`, { waitUntil: 'load' });
  await page.waitForFunction(() => ['spine', 'procedural'].includes(document.documentElement.dataset.rig), { timeout: 20000 });
  await new Promise(r => setTimeout(r, 1200));
  if (await page.evaluate(() => document.documentElement.dataset.rig) !== 'spine') throw new Error('rig not spine');
  await page.evaluate(() => { for (const a of document.getAnimations()) { try { a.pause(); a.currentTime = 0; } catch { } } });   // freeze the swell (+ every CSS anim) at t=0
  await new Promise(r => setTimeout(r, 200));
  const geo = await page.evaluate(() => { const c = document.querySelector('canvas.rig-gun'), r = c.getBoundingClientRect(); return { l: r.left, t: r.top, w: c.width, h: c.height, dpr: devicePixelRatio, hidden: c.hidden }; });
  if (geo.hidden) throw new Error('gun canvas hidden');
  await page.addStyleTag({ content: 'canvas.rig-gun{visibility:hidden!important}' });
  await new Promise(r => setTimeout(r, 300));
  const bgFull = decodePNG(Buffer.from(await page.screenshot({ captureBeyondViewport: false })));
  await page.evaluate(() => { for (const s of document.querySelectorAll('style')) if (s.textContent.includes('canvas.rig-gun{visibility')) s.remove(); });
  const W = geo.w, H = geo.h, N = W * H, ox = Math.round(geo.l * geo.dpr), oy = Math.round(geo.t * geo.dpr);
  const bg = new Uint8Array(N * 3), Lbg = new Float64Array(N);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const X = Math.min(bgFull.w - 1, Math.max(0, ox + x)), Y = Math.min(bgFull.h - 1, Math.max(0, oy + y)), s = (Y * bgFull.w + X) * bgFull.ch, d = (y * W + x) * 3;
    bg[d] = bgFull.data[s]; bg[d + 1] = bgFull.data[s + 1]; bg[d + 2] = bgFull.data[s + 2]; Lbg[y * W + x] = 0.2126 * LIN[bg[d]] + 0.7152 * LIN[bg[d + 1]] + 0.0722 * LIN[bg[d + 2]]; }
  const layerInfo = await page.evaluate(() => {
    const R = window.__swoobRig, st = R.state, gun = st.gunSurface, off = document.createElement('canvas'); off.width = gun.canvas.width; off.height = gun.canvas.height;
    const ctx = off.getContext('2d'); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    const names = new Set(); for (const r of st.live) for (const s of r.skeleton.slots) names.add(s.data.name);
    const MUZ = new Set([...names].filter(n => /^(muzzle|fireball)_/.test(n))), BODY = new Set([...names].filter(n => !MUZ.has(n))), FBS = new Set([...names].filter(n => /^fireball_/.test(n))), SMK = new Set([...MUZ].filter(n => !FBS.has(n)));
    const enc = d => { let s = ''; for (let i = 0; i < d.length; i += 0x8000) s += String.fromCharCode.apply(null, d.subarray(i, i + 0x8000)); return btoa(s); };
    const draw = only => { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, off.width, off.height); ctx.setTransform(...gun.base); for (const r of st.live) R.drawSkeleton(ctx, r.skeleton, only); return ctx.getImageData(0, 0, off.width, off.height).data; };
    const fbAtt = () => { for (const r of st.live) for (const s of r.skeleton.slots) { const a = s.appliedPose.attachment; if (/^muzzle_/.test(s.data.name) && a && a.name === 'muzzle_flash_0' && s.appliedPose.color.a > 0) return true; } return false; };
    window.__L = (wantFb) => {
      const fin = gun.canvas.getContext('2d').getImageData(0, 0, gun.canvas.width, gun.canvas.height).data;
      const all = draw(null); let dmax = 0; for (let i = 0; i < all.length; i++) { const d = Math.abs(all[i] - fin[i]); if (d > dmax) dmax = d; }
      const out = { fin: enc(fin), body: enc(draw(BODY)), muz: enc(draw(MUZ)), align: dmax };
      if (wantFb) out.fb = enc(draw(FBS.size ? FBS : MUZ)), out.fbSingleSlotFireballShowing = FBS.size ? null : fbAtt(), out.smoke = enc(draw(FBS.size ? SMK : new Set()));   // r3: smoke-only layer (empty for single-slot designs)
      return out; };
    return { MUZ: [...MUZ], BODY: [...BODY], FBS: [...FBS] };
  });
  const counters = { final: new FlashCounter(Int32Array.from({ length: N }, (_, i) => i), { K: 64, KR: 32 }), body: new FlashCounter(Int32Array.from({ length: N }, (_, i) => i), { K: 64, KR: 32 }), muzzle: new FlashCounter(Int32Array.from({ length: N }, (_, i) => i), { K: 32, KR: 32 }) };
  const comp = new Uint8Array(N * 4), keep = [], gapFrames = [], eAdd = []; let alignMax = 0, alignAfterFirst = 0, frames = 0;
  const composite = px => { for (let i = 0, j = 0; i < N; i++, j += 4) { const a = px[j + 3] / 255, k = i * 3; comp[j] = Math.round(a * px[j] + (1 - a) * bg[k]); comp[j + 1] = Math.round(a * px[j + 1] + (1 - a) * bg[k + 1]); comp[j + 2] = Math.round(a * px[j + 2] + (1 - a) * bg[k + 2]); comp[j + 3] = 255; } return comp; };
  const addLight = c => { let s = 0; for (let i = 0, j = 0; i < N; i++, j += 4) s += 0.2126 * LIN[c[j]] + 0.7152 * LIN[c[j + 1]] + 0.0722 * LIN[c[j + 2]] - Lbg[i]; return s; };
  const inGap = t => [0, 1].some(k => { const f = PRE + k * C.step; return t >= f - 1 && t <= f + GAPWIN; });
  const grab = async (t, shotStarted) => {
    const want = inGap(t);
    const L = await page.evaluate(w => window.__L(w), want);
    alignMax = Math.max(alignMax, L.align); if (shotStarted) alignAfterFirst = Math.max(alignAfterFirst, L.align);
    const dec = s => { const b = Buffer.from(s, 'base64'); if (b.length !== N * 4) throw new Error('canvas size changed'); return b; };
    counters.final.push(composite(dec(L.fin)), 4, t); if (keep.length < KEEP && t >= PRE - DT) keep.push(Buffer.from(comp)); const finC = want ? Buffer.from(comp) : null;
    const bodyC = Buffer.from(composite(dec(L.body))); counters.body.push(bodyC, 4, t);
    const muzC = composite(dec(L.muz)); counters.muzzle.push(muzC, 4, t); eAdd.push({ t, e: addLight(muzC) });
    if (want) gapFrames.push({ t, fbSingleSlotFireballShowing: L.fbSingleSlotFireballShowing, body: bodyC, fb: Buffer.from(composite(dec(L.fb))), smoke: Buffer.from(composite(dec(L.smoke))), fin: finC });
    frames++;
  };
  const vt0 = await page.evaluate(() => window.__V.go());
  await page.evaluate(async (c, PRE) => {
    const m = await import('/js/cannon.js'); if (c.turbo) document.documentElement.classList.add('turbo');
    const t0 = performance.now();
    for (let i = 0; i < c.shots; i++) { const fireAt = t0 + PRE + i * c.step; setTimeout(() => m.playGunFire(c.gun, null, { fireAt, start: null, target: null, burstLifetime: 0 }), Math.max(0, PRE + i * c.step - 100)); }
  }, C, PRE);
  const tEnd = PRE + (C.shots - 1) * C.step + TAIL, flipT = C.flipShot != null ? PRE + C.flipShot * C.step + C.flipAt : null; let flipped = false, flipAtT = null;
  await grab(-DT, false);
  for (let t = 0; t <= tEnd;) {
    const vt = await page.evaluate(dt => window.__V.step(dt), DT); t = +(vt - vt0).toFixed(3);
    if (flipT != null && !flipped && t >= flipT) { await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]); flipped = true; flipAtT = t; }
    await grab(t, t >= PRE + DT);
  }
  const VW = Math.round(C.vp.width * geo.dpr), VH = Math.round(C.vp.height * geo.dpr);
  const vmap = new Int32Array(N); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) vmap[y * W + x] = Math.min(VH - 1, Math.max(0, oy + y)) * VW + Math.min(VW - 1, Math.max(0, ox + x));
  const fld = fieldFor(C.vp.width, C.vp.height, geo.dpr), res = {};
  for (const [k, c] of Object.entries(counters)) {
    c.finish(); const st = c.stats(), ag = areaEscape(c.failIv, vmap, VW, VH, fld.dev), ar = areaEscape(c.rFailIv, vmap, VW, VH, fld.dev);
    res[k] = { maxGen: st.maxTrans, maxRed: st.maxRedTrans, capped: st.capped || st.redCapped, pxGe7: st.pxFail, pxRedGe7: st.pxRedFail, areaGenPct: +(100 * ag.worst).toFixed(3), areaRedPct: +(100 * ar.worst).toFixed(3) };
    await writeFile(`${ARCH}/${CID}.${k}.gmax.bin`, Buffer.from(c.gMax));
  }
  // pulse shape per shot from eAdd (MUZZLE layer added light)
  const shots = [];
  for (let k = 0; k < C.shots; k++) { const f = PRE + k * C.step, g = PRE + (k + 1) * C.step; const seg = eAdd.filter(s => s.t >= f - DT - 1e-6 && s.t < Math.min(g, f + 600) - 1e-6);   // r2 fix: include the last frame BEFORE the shot, so the onset step counts
    if (!seg.length) continue; const pk = Math.max(...seg.map(s => s.e)); let rise = 0, peaks = 0;
    for (let i = 1; i < seg.length; i++) rise = Math.max(rise, seg[i].e - Math.max(0, seg[i - 1].e));
    for (let i = 1; i < seg.length - 1; i++) if (seg[i].e > seg[i - 1].e && seg[i].e >= seg[i + 1].e && seg[i].e > 0.01 * pk) peaks++;
    const atNext = seg.length ? seg[seg.length - 1].e : 0;
    shots.push({ k, peak: +pk.toFixed(1), maxOneFrameRisePct: +(100 * rise / (pk || 1)).toFixed(1), peaks, leftAtNextShotPct: +(100 * atNext / (pk || 1)).toFixed(1), tPeak: +(seg.find(s => s.e === pk).t - f).toFixed(1) }); }
  // gap frames for gap_muzzle.py
  await writeFile(`${ARCH}/${CID}${process.env.TAG || ''}.gap.bin`, Buffer.concat(gapFrames.flatMap(g => [g.body, g.fb, g.smoke, g.fin])));   // r3: 4 layers per gap frame
  await writeFile(`${ARCH}/${CID}${process.env.TAG || ''}.frames.bin`, Buffer.concat(keep)); await writeFile(`${ARCH}/${CID}${process.env.TAG || ''}.bg.bin`, Buffer.from(bg));
  const out = { variant: VARIANT, case: CID, jsonSources: sources, viewport: C.vp, canvas: { W, H, ox, oy, dpr: geo.dpr, top: geo.t }, layers: layerInfo, frames, alignMaxAll: alignMax, alignMaxAfterFirstShot: alignAfterFirst,
    flip: flipT != null ? { plannedT: flipT, at: flipAtT } : null, field: fld, res, pulse: shots, eAdd: eAdd.map(x => [+x.t.toFixed(2), +x.e.toFixed(2)]), gapFrames: gapFrames.map(g => ({ t: g.t, fbSingleSlotFireballShowing: g.fbSingleSlotFireballShowing })), gapLayers: ['body', 'fireball', 'smoke', 'final'], pre: PRE, step: C.step, errs };
  await writeFile(`${ROOT}/art/s10-muzzle/numbers/r2/${VARIANT}__${CID}${process.env.TAG || ''}.json`, JSON.stringify(out, null, 1));
  const p1 = shots[1] || shots[0];
  console.log(`${VARIANT} ${CID}: FINAL ${res.final.maxGen}/${res.final.maxRed} area ${res.final.areaGenPct}% | BODY ${res.body.maxGen}/${res.body.maxRed} | MUZZLE ${res.muzzle.maxGen}/${res.muzzle.maxRed} px>=7 ${res.muzzle.pxGe7}/${res.muzzle.pxRedGe7} area ${res.muzzle.areaGenPct}% | pulse shot1: 1-frame rise ${p1.maxOneFrameRisePct}% of peak, peaks ${p1.peaks}, peak at +${p1.tPeak} ms, left at next shot ${p1.leftAtNextShotPct}% | align ${alignAfterFirst} (all ${alignMax}) | errs ${errs.length}`);
} finally { await browser.close(); await rm(profile, { recursive: true, force: true }); }
