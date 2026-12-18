/* r4c fake = real probe (from r4a/tools/integrity.mjs). A FAKE and a REAL Buster forced on the same square and
 * state, stepped at a fixed dt through P.update + P.repaint (the page's own paint, so ?env=new paints the env path).
 * Per frame: stage, h.t, the light envelope P.__imp()[1], the cue counters (delta from start), every sound play
 * (js/xlsfx.js poll, real P.cues(), its play fns wrapped) and the alpha of every lantern draw (drawImage under
 * 'lighter' centred on a B.LANTERNS square). Drift pinned, so the lantern breath is constant and any change is the dim.
 * node fakereal.mjs <port> <desktop|phone> <env0|1> [dt] [tag]  -> ../data/fakereal_<tag><vp>_<env>.json */
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const [, , port, vp, env, dtS, tag = ''] = process.argv;
const DT = Number(dtS || 16.667);
const VP = { desktop: { width: 1600, height: 900, deviceScaleFactor: 1 }, phone: { width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true } };
const OUTDIR = new URL('../data/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--no-sandbox', '--force-device-scale-factor=1'] });
const p = await b.newPage(); const errs = [];
p.on('pageerror', (e) => errs.push(String(e))); p.on('console', (m) => { if (m.type() === 'error' && !/favicon/.test(m.location().url || '')) errs.push(m.text()); });
await p.setViewport(VP[vp]);
await p.goto(`http://127.0.0.1:${port}/boardxl.html${env === '1' ? '?env=new' : ''}`, { waitUntil: 'networkidle0' });
await p.waitForFunction('window.BOARD_XL_READY===true && window.SwoobahXLPlay.__artReady().all === true', { timeout: 90000 });
if (env === '1') await p.waitForFunction('window.__envReady && window.__envReady()', { timeout: 90000 });
await p.waitForFunction('window.SwoobahXLSfx && window.SwoobahXLSfx.poll', { timeout: 60000 });
if (process.env.FORCEPAINT === '1') await p.evaluate(() => { window.__forcePaint = true; });
const res = await p.evaluate(async (DT) => {
  const P = window.SwoobahXLPlay, B = window.SwoobahBoardXL, S = window.SwoobahXLSfx;
  P.__setManual(true); window.pinDrift(0);
  S.__ctx(new AudioContext());
  let frame = 0; const plays = [];
  for (const k of Object.keys(S)) if (/^play/.test(k)) { const f = S[k]; S[k] = function () { plays.push([frame, k]); return f.apply(this, arguments); }; }
  const cv = document.getElementById('screen'), g = cv.getContext('2d'), di = g.drawImage; let lan = [], imgs = null; const seen = new Set();   // base frame by position, then by sprite identity
  g.drawImage = function (img, x, y) {
    if (arguments.length === 3 && g.globalCompositeOperation === 'lighter') {
      const v = B.view, cx = x + img.width / 2, cy = y + img.height / 2;
      if (imgs && imgs.has(img)) lan.push(Math.round(g.globalAlpha * 1e6) / 1e6);
      else if (!imgs) for (let i = 0; i < B.LANTERNS.length; i++) { const L = B.LANTERNS[i]; if (Math.abs(v.x + L.x * v.scale - cx) < 1.01 && Math.abs(v.y + L.y * v.scale - cy) < 1.01) { lan.push(Math.round(g.globalAlpha * 1e6) / 1e6); seen.add(img); break; } }
    }
    return di.apply(this, arguments);
  };
  const FP = window.__forcePaint === true;
  const rep = () => { P.repaint(); if (FP) { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'l' })); lan = []; window.dispatchEvent(new KeyboardEvent('keydown', { key: 'l' })); } };
  const keys = Object.keys(P.cues());
  function run(fake, script, dot) {
    P.__resetWalker(); P.__placeAt(28, 23); P.update(DT); lan = []; rep(); S.poll(DT);
    const base = lan.slice(); imgs = seen;
    const c0 = Object.assign({}, P.cues()); plays.length = 0;
    P.__forceBuster(fake, dot, script);
    const rows = [];
    for (let i = 0; i < 160; i++) {
      frame = i; P.update(DT); lan = []; rep(); S.poll(DT);
      const h = P.__play().hunter, im = P.__imp(), c = P.cues();
      const ratio = lan.length && base.length === lan.length ? Math.round(lan.reduce((s, a, j) => s + (base[j] ? a / base[j] : 0), 0) / lan.length * 1e6) / 1e6 : null;
      rows.push({ st: h ? h.stage : '', t: h ? Math.round(h.t * 1000) / 1000 : null, dim: im[1], lanN: lan.length, lanRatio: ratio, lanSig: lan.join(','), cue: keys.map((k) => c[k] - c0[k]).join(',') });
    }
    return { rows, plays: plays.slice(), baseN: base.length };
  }
  const out = {};
  for (const sc of ['A', 'B']) {
    const F = run(true, sc, 137), R = run(false, sc, 137);
    let reveal = -1; for (let i = 0; i < F.rows.length; i++) if (F.rows[i].st !== R.rows[i].st) { reveal = i; break; }
    const fd = (k) => { for (let i = 0; i < F.rows.length; i++) if (F.rows[i][k] !== R.rows[i][k]) return i; return -1; };
    const pre = (L) => JSON.stringify(L.filter((e) => e[0] < reveal));
    const steps = (L) => L.filter((e) => e[1] === 'playStep').map((e) => e[0]);
    out[sc] = { reveal, firstDiffDim: fd('dim'), firstDiffCue: fd('cue'), firstDiffLan: fd('lanSig'), playsEqualPreReveal: pre(F.plays) === pre(R.plays),
      stepsFake: steps(F.plays), stepsReal: steps(R.plays), playsFake: F.plays, playsReal: R.plays,
      minLanRatioPreReveal: Math.min(...F.rows.slice(0, reveal).map((r) => r.lanRatio === null ? 9 : r.lanRatio)), baseN: F.baseN, fake: F.rows, real: R.rows };
  }
  return { keys, out };
}, DT);
const summ = {};
for (const sc of ['A', 'B']) { const o = res.out[sc]; summ[sc] = { reveal: o.reveal, firstDiffDim: o.firstDiffDim, firstDiffCue: o.firstDiffCue, firstDiffLan: o.firstDiffLan,
  playsEqualPreReveal: o.playsEqualPreReveal, stepsFake: o.stepsFake.filter((f) => f < o.reveal), stepsReal: o.stepsReal.filter((f) => f < o.reveal),
  lanternsDrawn: o.baseN, minLanRatioPreReveal: o.minLanRatioPreReveal, lanRatioAt: [5, 10, 15, 20, 30].map((i) => o.fake[i] && o.fake[i].lanRatio) }; }
fs.writeFileSync(OUTDIR + `fakereal_${tag}${vp}_${env}.json`, JSON.stringify({ port, vp, env, DT, errs, keys: res.keys, summ, out: res.out }));
console.log(JSON.stringify({ vp, env, DT, errs: errs.slice(0, 3), summ }));
await b.close();
