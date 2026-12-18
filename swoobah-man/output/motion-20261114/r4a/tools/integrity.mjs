/* r4a integrity probe: a FAKE and a REAL Buster, forced on the same square/state, stepped at a fixed dt.
 * Per frame: stage, h.t, the light envelope (P.__imp()[1]), the punch (P.__imp()[0], __punchAlways on), and
 * every cue counter as a delta from the start of the run. Equal frame for frame before the reveal frame?
 * node integrity.mjs <port> <desktop|phone> <env0|1> [dt]  -> ../data/integrity_<vp>_<env>.json */
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const [, , port, vp, env, dtS] = process.argv;
const DT = Number(dtS || 16.667);
const VP = { desktop: { width: 1600, height: 900, deviceScaleFactor: 1 }, phone: { width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true } };
const OUTDIR = new URL('../data/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--no-sandbox', '--force-device-scale-factor=1'] });
const p = await b.newPage(); const errs = [];
p.on('pageerror', (e) => errs.push(String(e))); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
await p.setViewport(VP[vp]);
if (process.env.RM === '1') await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);   // reduced-motion run
await p.goto(`http://127.0.0.1:${port}/boardxl.html${env === '1' ? '?env=new' : ''}`, { waitUntil: 'networkidle0' });
await p.waitForFunction('window.BOARD_XL_READY===true && window.SwoobahXLPlay.__artReady().all === true', { timeout: 90000 });
if (env === '1') await p.waitForFunction('window.__envReady && window.__envReady()', { timeout: 90000 });
const res = await p.evaluate(async (DT) => {
  const P = window.SwoobahXLPlay, B = window.SwoobahBoardXL;
  P.__setManual(true); window.pinDrift(0); B.__punchAlways(true);
  const keys = Object.keys(P.cues());
  const sameObj = P.cues() === P.cues();
  const cc = P.cues(), d0 = cc.dot; let threw = false; try { cc.dot = 999; } catch (e) { threw = true; }
  const readOnly = cc.dot === d0 && Object.isFrozen(cc);
  function run(fake, script, dot) {
    P.__resetWalker(); P.__placeAt(28, 23); P.update(DT); P.repaint();
    const c0 = Object.assign({}, P.cues());
    P.__forceBuster(fake, dot, script);
    const rows = [];
    for (let i = 0; i < 160; i++) {
      P.update(DT); P.repaint();
      const h = P.__play().hunter, im = P.__imp(), c = P.cues();
      rows.push({ st: h ? h.stage : '', t: h ? Math.round(h.t * 1000) / 1000 : null, dim: im[1], punch: im[0], cue: keys.map((k) => c[k] - c0[k]).join(',') });
    }
    return rows;
  }
  const out = {};
  for (const sc of ['A', 'B']) {
    const F = run(true, sc, 137), R = run(false, sc, 137);
    let reveal = -1; for (let i = 0; i < F.length; i++) if (F[i].st !== R[i].st) { reveal = i; break; }
    let firstDiffDim = -1, firstDiffCue = -1, firstDiffT = -1;
    for (let i = 0; i < F.length; i++) {
      if (firstDiffDim < 0 && F[i].dim !== R[i].dim) firstDiffDim = i;
      if (firstDiffCue < 0 && F[i].cue !== R[i].cue) firstDiffCue = i;
      if (firstDiffT < 0 && F[i].t !== R[i].t) firstDiffT = i;
    }
    out[sc] = { reveal, firstDiffDim, firstDiffCue, firstDiffT, fake: F, real: R };
  }
  B.__punchAlways(false);
  return { keys, sameObj, readOnly, threw, out };
}, DT);
const summ = {}; for (const sc of ['A', 'B']) { const o = res.out[sc]; summ[sc] = { reveal: o.reveal, firstDiffDim: o.firstDiffDim, firstDiffCue: o.firstDiffCue, firstDiffT: o.firstDiffT,
  ok: o.reveal > 0 && (o.firstDiffDim < 0 || o.firstDiffDim >= o.reveal) && (o.firstDiffCue < 0 || o.firstDiffCue >= o.reveal),
  fakeEnd: o.fake[o.fake.length - 1], realEnd: o.real[o.real.length - 1], preRevealDimMax: Math.max(...o.fake.slice(0, o.reveal).map((r) => r.dim)) }; }
fs.writeFileSync(OUTDIR + `integrity_${vp}_${env}${process.env.RM === '1' ? '_rm' : ''}.json`, JSON.stringify({ port, vp, env, DT, errs, keys: res.keys, sameObj: res.sameObj, readOnly: res.readOnly, summ, out: res.out }));
console.log(JSON.stringify({ vp, env, DT, errs: errs.slice(0, 3), keys: res.keys.join(','), sameObj: res.sameObj, readOnly: res.readOnly, writeThrew: res.threw, summ }, null, 1));
await b.close();
