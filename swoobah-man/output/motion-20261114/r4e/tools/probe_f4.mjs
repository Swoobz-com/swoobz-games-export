/* r4d F4 probe (from r4c/tools/fakereal.mjs). Env page, drift pinned, fixed dt through P.update + P.repaint.
 * Per frame it records (1) the alpha of every lantern draw (drawImage under 'lighter' on a B.LANTERNS square) and
 * (2) the lantern factor by both formulas: OLD = __play().hunter ? 1 - __imp()[1] * 0.6 : 1 (r4c envworld) and
 * NEW = 1 - lanternDim() (r4d), where the build has lanternDim. Runs: fake and real Buster, scripts A and B, 160 frames,
 * then REAL+restart: real A, PLAY pressed (P.startRound) 5 frames after the catch, a paint before the next update, 40 frames.
 * node probe_f4.mjs <port> <tag> [desktop|phone]  -> ../data/f4_<tag>.json */
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const [, , port, tag, vp = 'desktop'] = process.argv;
const DT = 16.667;
const VP = { desktop: { width: 1600, height: 900, deviceScaleFactor: 1 }, phone: { width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true } };
const OUTDIR = new URL('../data/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--no-sandbox', '--force-device-scale-factor=1'] });
const p = await b.newPage(); const errs = [];
p.on('pageerror', (e) => errs.push(String(e))); p.on('console', (m) => { if (m.type() === 'error' && !/favicon/.test(m.location().url || '')) errs.push(m.text()); });
await p.setViewport(VP[vp]);
await p.goto(`http://127.0.0.1:${port}/boardxl.html?env=new`, { waitUntil: 'networkidle0' });
await p.waitForFunction('window.BOARD_XL_READY===true && window.SwoobahXLPlay.__artReady().all === true', { timeout: 90000 });
await p.waitForFunction('window.__envReady && window.__envReady()', { timeout: 90000 });
if (vp === 'phone') await p.evaluate(() => { window.__forcePaint = true; });
const res = await p.evaluate(async (DT) => {
  const P = window.SwoobahXLPlay, B = window.SwoobahBoardXL;
  P.__setManual(true); window.pinDrift(0);
  const cv = document.getElementById('screen'), g = cv.getContext('2d'), di = g.drawImage; let lan = [], imgs = null; const seen = new Set();
  g.drawImage = function (img, x, y) {
    if (arguments.length === 3 && g.globalCompositeOperation === 'lighter') {
      const v = B.view, cx = x + img.width / 2, cy = y + img.height / 2;
      if (imgs && imgs.has(img)) lan.push(g.globalAlpha);
      else if (!imgs) for (let i = 0; i < B.LANTERNS.length; i++) { const L = B.LANTERNS[i]; if (Math.abs(v.x + L.x * v.scale - cx) < 1.01 && Math.abs(v.y + L.y * v.scale - cy) < 1.01) { lan.push(g.globalAlpha); seen.add(img); break; } }
    }
    return di.apply(this, arguments);
  };
  const FP = window.__forcePaint === true;
  // frozen paint clock: envworld's lantern breath reads performance.now(); one fixed step per paint makes the drawn
  // alpha a function of the paint count only, so two builds (or two runs) are comparable draw for draw
  let VT = 1e5; performance.now = () => VT;
  const rep = () => { VT += DT; lan = []; P.repaint(); if (FP) { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'l' })); lan = []; window.dispatchEvent(new KeyboardEvent('keydown', { key: 'l' })); } };
  const kOld = () => (P.__play().hunter ? 1 - P.__imp()[1] * 0.6 : 1), kNew = () => (P.lanternDim ? 1 - P.lanternDim() : null);
  const row = (i, ph) => { const h = P.__play().hunter; return { i, ph, st: h ? h.stage : '', impD: P.__imp()[1], kOld: kOld(), kNew: kNew(), lan: lan.join(',') }; };
  function prep() { P.__resetWalker(); P.__placeAt(28, 23); P.update(DT); rep(); imgs = seen; }
  function run(fake, script) {
    prep(); P.__forceBuster(fake, 137, script); const rows = [];
    for (let i = 0; i < 160; i++) { P.update(DT); rep(); rows.push(row(i, 'run')); }
    return rows;
  }
  const out = {};
  for (const sc of ['A', 'B']) { out['fake' + sc] = run(true, sc); out['real' + sc] = run(false, sc); }
  // REAL + restart right after the catch
  prep(); P.__forceBuster(false, 137, 'A'); const rr = []; let caughtAt = -1, i = 0;
  for (; i < 400; i++) { P.update(DT); rep(); rr.push(row(i, 'run')); if (caughtAt < 0 && rr[i].st === 'caught') caughtAt = i; if (caughtAt >= 0 && i >= caughtAt + 5) break; }
  const ph0 = P.roundState().phase.kind; let started = null;
  try { started = await P.startRound(); } catch (e) { started = 'throw ' + e; }
  const phase1 = P.roundState().phase.kind;
  rep(); rr.push(row(i + 1, 'afterCommitBeforeUpdate'));
  for (let j = 0; j < 40; j++) { P.update(DT); rep(); rr.push(row(i + 2 + j, 'next')); }
  out.realRestart = rr;
  return { out, restart: { caughtAt, phaseBefore: ph0, started, phaseAfter: phase1 } };
}, DT);
const summ = { restart: res.restart };
for (const k of Object.keys(res.out)) {
  const R = res.out[k];
  summ[k] = { frames: R.length, oldNeNew: R.filter((r) => r.kNew !== null && r.kOld !== r.kNew).length, minK: Math.min(...R.map((r) => r.kOld)), lanEmpty: R.filter((r) => !r.lan).length,
    restartRow: k === 'realRestart' ? R.find((r) => r.ph === 'afterCommitBeforeUpdate') : undefined };
}
fs.writeFileSync(OUTDIR + `f4_${tag}.json`, JSON.stringify({ port, tag, vp, errs, summ, out: res.out }));
console.log(JSON.stringify({ tag, errs, summ }));
await b.close();
