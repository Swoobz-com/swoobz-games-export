// r4c copy: SFX=on|off, SFXWAIT=1, acMade in the result.
// r3d copy of r3c/tools/hitch3.mjs (+ ht/ws per frame). r3a hitch probe: real-time rounds with per-frame cost split.
// node hitch.mjs <label> <w> <h> <dpr> <mobile0|1> <cpuRate> [rounds] [port] [envNew0|1]
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import { INSTALL } from '../../alive/lib.mjs';
const [, , label, w, h, dpr, mobile, cpu, rounds, port, env] = process.argv;
const BASE = `http://127.0.0.1:${port || 5475}/boardxl.html${env === '0' ? '' : '?env=new'}`;
const OUTDIR = new URL('../data/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
fs.mkdirSync(OUTDIR, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true,
  protocolTimeout: 600000, args: ['--no-sandbox', '--force-device-scale-factor=1'] });
const p = await b.newPage();
const errs = [];
p.on('pageerror', (e) => errs.push('pageerror: ' + e));
p.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
// r4c: SFX=on|off sets the stored sound choice before any page script; __acMade counts AudioContexts
if (process.env.SFX) await p.evaluateOnNewDocument((v) => { try { localStorage.setItem('swoobah.sfx', v === 'off' ? '0' : '1'); } catch (e) {} }, process.env.SFX);
await p.evaluateOnNewDocument(() => { window.__acMade = 0; const B0 = window.AudioContext; if (B0) window.AudioContext = class extends B0 { constructor(...x) { super(...x); window.__acMade++; } }; });
await p.setViewport({ width: +w, height: +h, deviceScaleFactor: +dpr, isMobile: mobile === '1', hasTouch: mobile === '1' });
await p.goto(BASE, { waitUntil: 'networkidle0' });
await p.waitForFunction('window.BOARD_XL_READY===true', { timeout: 60000 });
await p.waitForFunction('window.SwoobahXLPlay && window.SwoobahXLPlay.__artReady && window.SwoobahXLPlay.__artReady().all === true', { timeout: 60000 });
if (env !== '0') await p.waitForFunction('window.__envReady && window.__envReady()', { timeout: 60000 });
if (process.env.SFXWAIT === '1') await p.waitForFunction('window.SwoobahXLSfx', { timeout: 20000 });   // r4c: the injected module is in before the first PLAY
await p.evaluate(INSTALL);
if (process.env.NOPUNCH === '1') await p.evaluate(() => { window.SwoobahBoardXL.camPunch = function () {}; });   // r4a A/B: the punch off, all else equal
const cdp = await p.createCDPSession();
if (+cpu > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: +cpu });
await p.evaluate((LITE) => {
  const P = window.SwoobahXLPlay, B = window.SwoobahBoardXL, E = window.SwoobahEnvWorld;
  const now = () => performance.now();
  window.__S = []; window.__stop = false; window.__cur = null; window.__lt = [];
  const wrap = (o, k, tag) => { if (!o || typeof o[k] !== 'function') return; const f = o[k]; o[k] = function () { const t = now(); try { return f.apply(this, arguments); } finally { if (window.__cur) window.__cur[tag] = (window.__cur[tag] || 0) + now() - t; } }; };
  wrap(P, 'update', 'upd'); wrap(P, 'draw', 'pdraw'); wrap(B, 'draw', 'bdraw'); wrap(B, 'drawBoardMarks', 'marks');
  if (E) { wrap(E, 'drawBack', 'eback'); wrap(E, 'drawMid', 'emid'); wrap(E, 'drawFront', 'efront'); wrap(E, 'update', 'eupd'); }
  if (!LITE) {
    const sigSeen = new Set(); const C2 = CanvasRenderingContext2D.prototype;
    const sig = (ctx, op, src) => {
      const t = ctx.getTransform(); const rot = Math.abs(t.b) > 1e-6 || Math.abs(t.c) > 1e-6;
      const sc = !(Math.abs(t.a - 1) < 1e-6 && Math.abs(t.d - 1) < 1e-6);
      let fs = ''; if (op !== 'drawImage') { const f = ctx.fillStyle; fs = typeof f === 'string' ? 'col' : (f && f.constructor ? f.constructor.name : '?'); }
      return [ctx.canvas === window.__mainCv ? 'M' : (ctx.canvas.constructor.name[0] + ctx.canvas.width + 'x' + ctx.canvas.height), op, src || '', fs, ctx.globalCompositeOperation, ctx.globalAlpha < 1 ? 'a' : '1', ctx.imageSmoothingEnabled ? ctx.imageSmoothingQuality : 'nn', ctx.filter, ctx.shadowBlur > 0 ? 'sh' : '', rot ? 'rot' : sc ? 'sc' : '', ctx.__clip ? 'clip' : ''].join('|');
    };
    const note = (ctx, op, src) => { const k = sig(ctx, op, src); if (!sigSeen.has(k)) { sigSeen.add(k); const c = window.__cur; if (c) (c.sig = c.sig || []).push(k + ' @ ' + (new Error().stack || '').split(String.fromCharCode(10)).slice(3, 6).map((l) => l.trim().replace(/^at /, '').replace(/\(?http:[^)]*\/js\//, '').replace(/\)$/, '')).join(' < ')); } };
    for (const op of ['fill', 'stroke', 'fillRect', 'fillText', 'strokeRect', 'putImageData']) { const f = C2[op]; if (f) C2[op] = function () { note(this, op); return f.apply(this, arguments); }; }
    const DI2 = C2.drawImage; C2.drawImage = function (im) { note(this, 'drawImage', im ? im.constructor.name : ''); return DI2.apply(this, arguments); };
    const CL = C2.clip; C2.clip = function () { this.__clip = 1; return CL.apply(this, arguments); };
    const RS = C2.restore; C2.restore = function () { this.__clip = 0; return RS.apply(this, arguments); };
    window.__mainCv = document.querySelector('canvas');
  }
  const seen = new WeakSet(); const DI = CanvasRenderingContext2D.prototype.drawImage;
  if (!LITE) CanvasRenderingContext2D.prototype.drawImage = function (im) {
    if (im && typeof im === 'object' && !seen.has(im)) { seen.add(im); const c = window.__cur;
      if (c) { const w = im.naturalWidth || im.width || 0, h = im.naturalHeight || im.height || 0; (c.first = c.first || []).push((im.src ? im.src.replace(/^.*\/assets\//, '') : im.constructor.name) + ' ' + w + 'x' + h); c.firstPx = (c.firstPx || 0) + w * h; } }
    return DI.apply(this, arguments);
  };
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lt.push([e.startTime, e.duration]); }).observe({ entryTypes: ['longtask'] }); } catch (e) {}
  const tag = () => {
    const pl = P.__play(), st = P.roundState().phase.kind;
    if (pl.hunter) return 'warden-' + pl.hunter.stage;
    if (pl.tik || pl.clockMs - pl.hitAtMs < 1250) return 'ghost-strike';
    if (pl.clockMs - pl.celebrateAtMs < 1250) return 'celebrate';
    if (st === 'runup' || st === 'game') return 'run';
    if (st === 'settled') return 'settled';
    return 'idle';
  };
  let last = 0;
  // runs FIRST in each frame (registered before the page's next tick): closes the previous frame's record
  const f = (ts) => {
    const c = window.__cur;
    if (c) { c.dt = ts - last; window.__S.push(c); }
    window.__bot.decide();
    performance.mark('F' + window.__S.length);
    window.__cur = { ts, t0: now(), tag: tag(), heap: performance.memory ? performance.memory.usedJSHeapSize : 0 }; { const h = P.__play().hunter; if (h) { window.__cur.ht = Math.round(h.t); window.__cur.ws = h.withdrawSteps; window.__cur.face = h.dir ? String(h.dir) : ''; } }
    last = ts;
    if (!window.__stop) requestAnimationFrame(f);
  };
  requestAnimationFrame(f);
}, process.env.LITE === '1');
const TRACE = process.env.TRACE === '1';
if (TRACE) await p.tracing.start({ path: (process.env.TDIR || OUTDIR) + `trace_${label}.json`, categories: (process.env.TCATS || 'blink.user_timing,gpu,skia,disabled-by-default-skia,disabled-by-default-skia.gpu,gpu.angle,gpu.service,disabled-by-default-gpu.service').split(',') });
const click = async (sel) => { const bb = await (await p.$(sel)).boundingBox(); await p.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2); };
await p.evaluate(() => {
  const R = window.SwoobahXLRound, P = window.SwoobahXLPlay; let next = null; const o = crypto.getRandomValues.bind(crypto);
  const sb = (n) => { const s = new Uint8Array(32); s[31] = n & 255; s[30] = (n >> 8) & 255; return s; };
  crypto.getRandomValues = (a) => { if (next !== null && a.length === 32) { a.set(sb(next)); next = null; return a; } return o(a); };
  window.__seedNext = (n) => { next = n; R.setFakeBusts(P.roundState(), true); };
});
const SEEDS = (process.env.SEEDS || '8,23').split(',').map(Number);
if (process.env.ARCLOG === '1') await p.evaluate(() => {
  window.__arcs = []; const C = CanvasRenderingContext2D.prototype, A = C.arc;
  C.arc = function (x, y, r) { const st = new Error().stack || '';
    if (st.indexOf('drawVisorGlow') >= 0 && window.__arcs.length < 4000) { const t = this.getTransform(), h = window.SwoobahXLPlay.__play().hunter;
      window.__arcs.push([st.indexOf('warmSlice') >= 0 ? 'W' : 'G', h ? h.stage : '', h ? Math.round(h.t) : -1, +r.toFixed(2), +this.globalAlpha.toFixed(3),
        [t.a, t.b, t.c, t.d].map((v) => +v.toFixed(3)), this.fillStyle && this.fillStyle.constructor.name, this.globalCompositeOperation, this.imageSmoothingQuality]); }
    return A.apply(this, arguments); };
});
await sleep(3000);
for (let r = 0; r < +(rounds || 2); r++) {
  await p.evaluate((m, c, __S0) => { window.__bot.mode = m; window.__bot.cashAfterDots = c; window.__seedNext(__S0); }, 'cash', 0, SEEDS[r % SEEDS.length]);
  await click('#go');
  const t0 = Date.now();
  const WD = process.env.WD === '1'; let seenW = false;
  while (Date.now() - t0 < 90000) { await sleep(WD ? 100 : 500); const s = await p.evaluate(() => [window.SwoobahXLPlay.roundState().phase.kind, (window.SwoobahXLPlay.__play().hunter || {}).stage || '']);
    if (WD && s[1] === 'withdraw') seenW = true; if (WD && seenW && s[1] !== 'withdraw') break; if (s[0] === 'settled') break; }
  if (WD) { await sleep(400); break; }
  await sleep(3000);
}
if (TRACE) await p.tracing.stop();
const S = await p.evaluate(() => { window.__stop = true; return { S: window.__S, lt: window.__lt }; });
const by = {};
for (const s of S.S) { (by[s.tag] = by[s.tag] || []).push(s.dt); (by.ALL = by.ALL || []).push(s.dt); }
const rows = {};
for (const [t, a] of Object.entries(by)) { const so = [...a].sort((x, y) => x - y); rows[t] = { frames: a.length, p50: +so[Math.floor(a.length / 2)].toFixed(1), p99: +so[Math.min(a.length - 1, Math.floor(a.length * 0.99))].toFixed(1), worst: +so[a.length - 1].toFixed(1), over50: a.filter((x) => x > 50).length }; }
const spikes = [];
S.S.forEach((s, i) => { if (s.dt > 40) spikes.push({ i, ...Object.fromEntries(Object.entries(s).map(([k, v]) => [k, typeof v === 'number' ? +v.toFixed(1) : v])), prevSig: i ? S.S[i - 1].sig : null, prev2Sig: i > 1 ? S.S[i - 2].sig : null, prevFirst: i ? S.S[i - 1].first : null, prevFirstPx: i ? S.S[i - 1].firstPx : 0, nextFirst: S.S[i + 1] ? S.S[i + 1].first : null, heapPrev: i ? S.S[i - 1].heap : 0 }); });
const firsts = S.S.map((s, i) => s.first ? { i, dt: +s.dt.toFixed(1), tag: s.tag, px: s.firstPx, n: s.first.length, first: s.first.slice(0, 6) } : null).filter(Boolean);
const sigs = S.S.map((s, i) => s.sig ? { i, dt: +s.dt.toFixed(1), tag: s.tag, sig: s.sig } : null).filter(Boolean);
const wd = S.S.filter((s) => s.tag === 'warden-withdraw').map((s) => [s.ht, +s.dt.toFixed(1)]);
console.log('WITHDRAW', JSON.stringify(wd));
if (process.env.ARCLOG === '1') { const A = await p.evaluate(() => window.__arcs); fs.writeFileSync(OUTDIR + `arcs_${label}.json`, JSON.stringify(A)); }
const acMade = await p.evaluate(() => window.__acMade);
const res = { acMade, sfx: process.env.SFX || '', wd, label, sigs, firsts, url: BASE, cpu: +cpu, rows, spikes, longtasks: S.lt.filter((x) => x[1] > 40).map((x) => x.map((v) => +v.toFixed(1))), errs };
fs.writeFileSync(OUTDIR + `hitch_${label}.json`, JSON.stringify(res, null, 1));
console.log(label, BASE, 'cpu', cpu, 'acMade', acMade, 'sfx', process.env.SFX || ''); console.table(rows);
console.log('spikes', JSON.stringify(spikes.slice(0, 30)));
console.log('errs', errs.length, errs.slice(0, 3));
await b.close();
