// S10 r2 · deterministic virtual-clock round capture, shared by _s9-rm-check.mjs (V61, reduced motion) and _s10-flash-measure.mjs
// (normal path, measure-only). VCLOCK is installed before any preview script: performance.now, Date.now, setTimeout / setInterval,
// requestAnimationFrame, and every Web Animation paused + seeked to virtual time. roundCapture() plays ONE full demo round, stepped at
// 1000/60 ms, one screenshot per step, whole viewport, every device pixel, frame 0 = the frame before the commit, until the re-arm
// + 200 ms (the ceremony has ended by then), and streams every frame into a FlashCounter over all pixels.
import { FlashCounter, decodePNG } from './_wcag-flash.mjs';
import { writeFile } from 'node:fs/promises';
export const VCLOCK = () => {
  const R = { now: performance.now.bind(performance), st: setTimeout.bind(window), ct: clearTimeout.bind(window), raf: requestAnimationFrame.bind(window), caf: cancelAnimationFrame.bind(window) };
  const V = window.__V = { stepped: false, vt: 0, timers: new Map(), rafs: new Map(), anims: new Set(), id: 1e6, R, errs: [], nTimers: 0, nRaf: 0 };
  const vnow = () => V.stepped ? V.vt : R.now();
  performance.now = vnow;
  const dOff = Date.now() - R.now(); Date.now = () => Math.floor(dOff + vnow());
  const call = rec => { V.nTimers++; try { if (typeof rec.fn === 'function') rec.fn(...rec.args); } catch (e) { V.errs.push(String(e && e.stack || e)); } };
  const mk = (fn, ms, args, iv) => { const id = ++V.id, d = Math.max(0, +ms || 0), rec = { id, due: vnow() + d, fn, args, iv: iv ? Math.max(1, d) : 0 }; V.timers.set(id, rec);
    if (!V.stepped) { const tick = () => { if (V.stepped || !V.timers.has(id)) return; if (rec.iv) { rec.due += rec.iv; rec.real = R.st(tick, rec.iv); } else V.timers.delete(id); call(rec); }; rec.real = R.st(tick, d); }
    return id; };
  window.setTimeout = function (fn, ms, ...args) { return mk(fn, ms, args, false); };
  window.setInterval = function (fn, ms, ...args) { return mk(fn, ms, args, true); };
  window.clearTimeout = window.clearInterval = function (id) { const r = V.timers.get(id); if (r) { V.timers.delete(id); if (r.real) R.ct(r.real); } };
  window.requestAnimationFrame = function (cb) { const id = ++V.id, rec = { cb }; V.rafs.set(id, rec);
    if (!V.stepped) rec.real = R.raf(ts => { if (V.stepped || !V.rafs.has(id)) return; V.rafs.delete(id); try { cb(ts); } catch (e) { V.errs.push(String(e)); } });
    return id; };
  window.cancelAnimationFrame = function (id) { const r = V.rafs.get(id); if (r) { V.rafs.delete(id); if (r.real) R.caf(r.real); } };
  const AP = Animation.prototype, oPlay = AP.play, oPause = AP.pause, oFinish = AP.finish, oCancel = AP.cancel;
  const dCT = Object.getOwnPropertyDescriptor(AP, 'currentTime'), dST = Object.getOwnPropertyDescriptor(AP, 'startTime'), dPR = Object.getOwnPropertyDescriptor(AP, 'playbackRate'), dPS = Object.getOwnPropertyDescriptor(AP, 'playState');
  const vct = a => a.__c0 + (V.vt - a.__v0) * dPR.get.call(a);
  const track = (a, c0) => { oPause.call(a); a.__c0 = c0 || 0; a.__v0 = V.vt; dCT.set.call(a, a.__c0); V.anims.add(a); };
  AP.play = function () { if (!V.stepped) return oPlay.call(this); oPlay.call(this); track(this, dCT.get.call(this) || 0); };
  AP.pause = function () { if (V.stepped && V.anims.has(this)) { const c = vct(this); V.anims.delete(this); oPause.call(this); dCT.set.call(this, c); return; } return oPause.call(this); };
  AP.finish = function () { V.anims.delete(this); return oFinish.call(this); };
  AP.cancel = function () { V.anims.delete(this); return oCancel.call(this); };
  Object.defineProperty(AP, 'currentTime', { configurable: true, get() { return (V.stepped && V.anims.has(this)) ? vct(this) : dCT.get.call(this); }, set(v) { dCT.set.call(this, v); if (V.stepped && V.anims.has(this)) { this.__c0 = v; this.__v0 = V.vt; } } });
  Object.defineProperty(AP, 'startTime', { configurable: true, get() { return dST.get.call(this); }, set(v) { if (!V.stepped || v == null) return dST.set.call(this, v); track(this, (document.timeline.currentTime - v) * dPR.get.call(this)); } });
  Object.defineProperty(AP, 'playbackRate', { configurable: true, get() { return dPR.get.call(this); }, set(r) { if (V.stepped && V.anims.has(this)) { const c = vct(this); dPR.set.call(this, r); this.__c0 = c; this.__v0 = V.vt; } else dPR.set.call(this, r); } });
  Object.defineProperty(AP, 'playState', { configurable: true, get() { return (V.stepped && V.anims.has(this)) ? 'running' : dPS.get.call(this); } });
  const oAnimate = Element.prototype.animate; Element.prototype.animate = function (k, o) { const a = oAnimate.call(this, k, o); if (V.stepped) track(a, 0); return a; };
  V.sync = () => {
    for (const a of V.anims) { const ps = dPS.get.call(a); if (ps === 'idle') { V.anims.delete(a); continue; }
      const c = vct(a), r = dPR.get.call(a), end = a.effect ? a.effect.getComputedTiming().endTime : Infinity;
      if ((r > 0 && isFinite(end) && c >= end) || (r < 0 && c <= 0)) { V.anims.delete(a); try { oFinish.call(a); } catch (e) { V.errs.push('finish ' + e); } } else dCT.set.call(a, c); }
    for (const a of document.getAnimations()) if (!V.anims.has(a) && dPS.get.call(a) === 'running') track(a, dCT.get.call(a) || 0);
  };
  const flush = () => new Promise(r => R.st(r, 0));
  V.go = () => { V.vt = R.now(); V.stepped = true; V.sync(); return V.vt; };
  V.step = async dt => { const target = V.vt + dt; let guard = 0;
    for (;;) { let b = null; for (const r of V.timers.values()) if (r.due <= target && (!b || r.due < b.due || (r.due === b.due && r.id < b.id))) b = r;
      if (!b) break; if (++guard > 20000) { V.errs.push('timer storm'); break; }
      const due = b.due; if (b.iv) b.due += b.iv; else V.timers.delete(b.id);
      if (due > V.vt) V.vt = due; V.sync(); call(b); await flush(); }
    V.vt = target; V.sync();
    const ents = [...V.rafs.values()]; V.rafs.clear(); V.nRaf += ents.length;
    for (const r of ents) { try { r.cb(V.vt); } catch (e) { V.errs.push(String(e)); } }
    await flush(); V.sync(); await flush();
    await new Promise(r => R.raf(() => R.raf(r)));      // let the compositor draw the seeked state before the screenshot
    return V.vt; };
};

// S13 T7 · OPT-IN second half of the virtual clock: document.timeline.currentTime. VCLOCK virtualises performance.now / Date.now /
// timers / rAF / every Web Animation, but document.timeline.currentTime stayed REAL. The game reads it in three places (js/chest-ceremony.js
// replanLidsForRM `p.at > now`, js/cannon.js the landing-frame time, js/board-fx.js the loop phase) and compares it with performance.now()
// values (the lid `at`), which in a real page are ONE clock. Under VCLOCK they were two: virtual vt stands still between steps, the real
// timeline runs on (screenshots, the 100 ms flip sleep), so the two disagree by seconds and the result depends on how fast the display and
// the machine are. This getter gives the timeline the same virtual time (while stepped); un-stepped it stays native. It must be installed
// AFTER VCLOCK (same evaluateOnNewDocument list). The startTime setter above reads document.timeline.currentTime, so pinned animations
// also get the consistent (virtual) offset. NOT applied to the other VCLOCK users (_s9-rm-check, _s10-flash-measure, _s10-game-v61): their
// verdicts were not re-baselined here (HANDOFF residual).
export const VCLOCK_TL = () => {
  const V = window.__V; if (!V) throw new Error('VCLOCK_TL needs VCLOCK installed first');
  const AT = AnimationTimeline.prototype, d = Object.getOwnPropertyDescriptor(AT, 'currentTime');
  V.tlNative = () => d.get.call(document.timeline);       // the real timeline, kept for diagnostics (never read by the page)
  Object.defineProperty(AT, 'currentTime', { configurable: true, get() { return (V.stepped && this === document.timeline) ? V.vt : d.get.call(this); } });
  V.tlVirtual = true;
};

export const DT = 1000 / 60;
const sleep = ms => new Promise(r => setTimeout(r, ms));
// o: { url, vp, q, rm (reduced motion from load), flipIn (load normal, OS flip into RM at flipAt ms after the commit; default 100 = before any landing),
//      cycle (RUSTIG on -> off -> on first), step (shot spacing; 150 = QUICK via the PROBE-ONLY __s8ProbeStep), r13 (replay flag),
//      css (injected style, attribution runs), inject ('white' | 'red' | 'redmid': the spec's in-page must-fail controls; redmid = the red
//      pulse over a (200,70,70) rest, between the two flash states), picks, K, KR,
//      keep: (frameIndex, t) => path | null (write that frame as PNG, outside OneDrive) }
export async function roundCapture(browser, o) {
  const page = await browser.newPage(); await page.setViewport(o.vp);
  await page.evaluateOnNewDocument(VCLOCK);
  if (o.r13) await page.evaluateOnNewDocument(() => { window.__s8ProbeR13Swap = true; });
  const rmLoad = !!o.rm && !o.flipIn;
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: rmLoad ? 'reduce' : 'no-preference' }]);
  const errs = []; page.on('pageerror', e => errs.push(String(e)));
  await page.goto(o.url + (rmLoad ? '?rm=1' : '?x=1') + (o.q || ''), { waitUntil: 'load' }); await sleep(1500);
  if (o.cycle) { await page.evaluate(() => { document.getElementById('rustig').click(); }); await sleep(400); await page.evaluate(() => { document.getElementById('rustig').click(); }); await sleep(600); }
  if (o.css) await page.addStyleTag({ content: o.css });
  const picks = await page.evaluate(P => { const ok = P.filter(n => window.S8.cells[n]); ok.forEach(n => window.__s8.placeBoat(n)); return ok; }, o.picks);
  await sleep(900);
  const geo = await page.evaluate(() => { const rr = e => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; };
    const gun = document.querySelector('canvas.rig-gun');
    return { reduced: window.S8.reduced, cells: window.S8.cells.filter(Boolean).map(c => ({ n: +c.dataset.n, picked: window.S8.isPicked(c), ...rr(c) })),
      gun: gun && getComputedStyle(gun).display !== 'none' ? [rr(gun)].filter(r => r.r > r.l) : [], W: innerWidth, H: innerHeight }; });
  const vt0 = await page.evaluate((step, inject) => {
    window.__ev = []; window.__s8Event = (k, d) => window.__ev.push({ k, n: d && d.n, from: d && d.from ? { x: d.from.x, y: d.from.y } : undefined, t: k === 'lid' ? d.at : performance.now() });
    if (step !== 340) window.__s8ProbeStep = step;
    const vt = window.__V.go();
    if (inject) {   // the spec's must-fail controls: 4 square pulses inside one second (250 ms period, from +400 ms), on tile 20's centre
      const c = window.S8.cells[20] || window.S8.cells.filter(Boolean)[0], r = c.getBoundingClientRect(), e = document.createElement('div');
      e.style.cssText = `position:fixed;left:${r.left + 0.2 * r.width}px;top:${r.top + 0.2 * r.height}px;width:${0.6 * r.width}px;height:${0.6 * r.height}px;z-index:99999;pointer-events:none`;
      document.body.appendChild(e);
      const A = inject === 'white' ? { opacity: 0 } : { backgroundColor: 'rgb(128, 128, 128)' }, B = inject === 'white' ? { opacity: 1 } : { backgroundColor: 'rgb(255, 0, 0)' };
      if (inject === 'white') { e.style.background = '#fff'; e.style.opacity = '0'; } else e.style.background = inject === 'redmid' ? 'rgb(200, 70, 70)' : 'rgb(128, 128, 128)';   // red: isoluminant with the grey (dL 0.003); redmid: rests at (200,70,70) before and after the pulse
      e.animate([{ ...A, offset: 0 }, { ...A, offset: 0.5 }, { ...B, offset: 0.5 }, { ...B, offset: 1 }], { duration: 250, iterations: 4, delay: 400 });
    }
    return vt; }, o.step || 340, o.inject || null);
  let counter = null, W = 0, H = 0, frames = 0, rearmAt = null, t = 0, flipped = false; const saved = [];
  const shot = async (tt, f) => { const buf = Buffer.from(await page.screenshot({ optimizeForSpeed: true, captureBeyondViewport: false })), png = decodePNG(buf);
    if (!counter) { W = png.w; H = png.h; const idx = new Int32Array(W * H); for (let i = 0; i < idx.length; i++) idx[i] = i; counter = new FlashCounter(idx, { K: o.K || 16, KR: o.KR || 16 }); }
    counter.push(png.data, png.ch, tt); frames++;
    const p = o.keep && o.keep(f, tt); if (p) { await writeFile(p, buf); saved.push(p); } };
  await shot(-DT, -1);                                     // the before-effect frame (one frame before the commit)
  await page.evaluate(() => { window.__done = null; window.S8draw.run().then(l => { window.__done = l; }); });
  for (let f = 0; f < 700; f++) {
    const vt = await page.evaluate(dt => window.__V.step(dt), DT); t = +(vt - vt0).toFixed(3);
    if (o.flipIn && !flipped && t >= (o.flipAt || 100)) { await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]); flipped = true; await sleep(100); }
    await shot(t, f);
    if (rearmAt == null) { const ra = await page.evaluate(() => { const e = window.__ev.find(x => x.k === 'rearm'); return e ? e.t : null; }); if (ra != null) rearmAt = ra - vt0; }
    if (rearmAt != null && t >= rearmAt + 200) break;
  }
  counter.finish();
  const info = await page.evaluate(() => ({ ev: window.__ev, errs: window.__V.errs.slice(0, 5), nTimers: window.__V.nTimers, nRaf: window.__V.nRaf, done: !!window.__done, reduced: window.S8.reduced,
    hits: window.S8.cells.filter(c => c && c.classList.contains('hit')).map(c => +c.dataset.n), drawn: window.S8.cells.filter(c => c && c.classList.contains('drawn')).map(c => +c.dataset.n) }));
  await page.close();
  const ev = info.ev.map(e => ({ ...e, t: +(e.t - vt0).toFixed(1) })), shots = ev.filter(e => e.k === 'shot'), lands = ev.filter(e => e.k === 'land');
  const clock = { shots: shots.length, lands: lands.length, lids: ev.filter(e => e.k === 'lid').length, firstShot: shots[0] && shots[0].t, shotGaps: [...new Set(shots.slice(1).map((s, i) => +(s.t - shots[i].t).toFixed(1)))],
    landAfterShot: [...new Set(lands.map((l, i) => shots[i] ? +(l.t - shots[i].t).toFixed(1) : null))], rearmAt, roundDone: info.done, reducedAtEnd: info.reduced, errs: info.errs.concat(errs.slice(0, 5)), timersRun: info.nTimers, rafsRun: info.nRaf };
  clock.ok = clock.shots === 10 && clock.lands === 10 && rearmAt != null && info.done && !clock.errs.length;
  return { counter, W, H, dpr: W / o.vp.width, geo, ev, picks, hits: info.hits, drawn: info.drawn, frames, roundMs: t, rearmAt, clock, saved };
}
