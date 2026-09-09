/* VERIFIER'S COPY of tools/s41/_probe-s41.mjs (S42 independent verification).
 * Same dump method, verbatim (pinDrift(0) + __pinClock + __ghostsVisible, repaint through the page's
 * own two draw calls, read in the same tick). Differences: OUT is output/verify-s42/ (the verifier's
 * only write scope), plus instrumentation the verdict needs: every network request + failed status,
 * console errors, __castS41() / __s41Drawn(i) per shot, and the presence of window.SwoobahCastS41.
 *
 *   node output/verify-s42/_probe-verify.mjs dump  s38 verify
 *   node output/verify-s42/_probe-verify.mjs shots s41
 *   node output/verify-s42/_probe-verify.mjs shots s41 gloss      (adds &variant=gloss)
 *   node output/verify-s42/_probe-verify.mjs load  s38            (resource-graph check only)
 *   node output/verify-s42/_probe-verify.mjs fps   s38 | s41
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import puppeteer from 'puppeteer-core';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = Number(process.env.PORT_XL || 5188);
const OUT = 'output/verify-s42/';
const MODE = process.argv[2] || 'dump';
const SET = process.argv[3] || 's41';
const TAG = process.argv[4] || SET;
const GLOSS = TAG === 'gloss';
const VW = 1600, VH = 900, DPR = 1;

mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: CHROME, headless: false,
  args: [`--window-size=${VW + 16},${VH + 120}`, '--force-color-profile=srgb', '--disable-lcd-text'],
  defaultViewport: { width: VW, height: VH, deviceScaleFactor: DPR },
});
const page = (await browser.pages())[0];
const errs = [], reqs = [], bad = [];
page.on('pageerror', (e) => { errs.push(e.message); console.log('PAGEERROR', e.message); });
page.on('console', (m) => { if (m.type() === 'error') { errs.push('console: ' + m.text()); console.log('CONSOLE', m.text()); } });
page.on('request', (r) => reqs.push(r.url()));
page.on('response', (r) => { if (r.status() >= 400) { bad.push(r.status() + ' ' + r.url()); console.log('HTTP', r.status(), r.url()); } });
page.on('requestfailed', (r) => { bad.push('FAILED ' + r.url()); console.log('REQFAILED', r.url()); });
const url = `http://127.0.0.1:${PORT}/boardxl.html?cast=${SET}${GLOSS ? '&variant=gloss' : ''}${MODE === 'shots' ? '&drawn=on' : ''}`;
console.log('open', url);
await page.goto(url, { waitUntil: 'load' });
await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 30000 });
await page.waitForFunction('window.SwoobahBoardXL.pelletsReady()', { timeout: 30000 });
await page.waitForFunction('window.SwoobahXLPlay.__artReady().all', { timeout: 60000 });
await page.waitForFunction('window.SwoobahXLPlay.__warmReady().ghosts > 0', { timeout: 30000 });
if (SET === 's41') {
  await page.waitForFunction('window.SwoobahXLPlay.__castS41().ready', { timeout: 60000 });
}
await sleep(1200);
const cast = await page.evaluate('window.SwoobahXLPlay.__castS41()');
console.log('__castS41()', JSON.stringify({ set: cast.set, variant: cast.variant, on: cast.on, ghosts: cast.ghosts, ready: cast.ready, layersOff: cast.layersOff, drawnArmed: cast.drawnArmed, built: cast.built, progress: cast.progress, blinkRect: cast.blinkRect }));
console.log('window.SwoobahCastS41 present:', await page.evaluate('typeof window.SwoobahCastS41'));
const s41reqs = reqs.filter((u) => /castset-s41|cast-s41/.test(u));
console.log(`per-figure requests: cyan/ = ${reqs.filter((u) => /cast-s41\/cyan\//.test(u)).length} · cyan-gloss/ = ${reqs.filter((u) => /cast-s41\/cyan-gloss\//.test(u)).length} · manifest = ${reqs.filter((u) => /manifest\.json/.test(u)).length} · module = ${reqs.filter((u) => /castset-s41\.js/.test(u)).length}`);
console.log(`requests total ${reqs.length} · s41-related ${s41reqs.length}` + (s41reqs.length ? ' :\n  ' + s41reqs.join('\n  ') : ''));
console.log('bad responses:', bad.length, bad.join(' | '));
await page.evaluate('window.pinDrift(0)');
await sleep(400);

const paint = async (opts = {}) => page.evaluate((o) => {
  const B = window.SwoobahBoardXL, P = window.SwoobahXLPlay;
  const cv = document.getElementById('screen');
  const g = cv.getContext('2d', { willReadFrequently: true });
  P.__pinClock(o.clockMs === undefined ? 8000 : o.clockMs);
  P.__ghostsVisible(!o.hideGhosts);
  if (window.SwoobahXLMobile) window.SwoobahXLMobile.beforeDraw();
  B.draw(g, cv.width, cv.height, { grid: false, gridLava: true, marks: true, t: 0, eaten: P.eatenMask() });
  P.draw(g);
  const d = g.getImageData(0, 0, cv.width, cv.height);
  let s = '';
  const a = new Uint8Array(d.data.buffer);
  for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000));
  P.__ghostsVisible(true);
  return { w: cv.width, h: cv.height, b64: btoa(s) };
}, opts);

const frameShot = async (name, opts = {}) => {
  const r = await page.evaluate((o) => {
    const B = window.SwoobahBoardXL, P = window.SwoobahXLPlay;
    const cv = document.getElementById('screen');
    const g = cv.getContext('2d');
    if (o.clockMs !== undefined) P.__pinClock(o.clockMs);
    if (window.SwoobahXLMobile) window.SwoobahXLMobile.beforeDraw();
    B.draw(g, cv.width, cv.height, { grid: false, gridLava: true, marks: true, t: 0, eaten: P.eatenMask() });
    P.draw(g);
    const drawn = [0, 1, 2, 3].map((i) => P.__s41Drawn(i));
    const d0 = drawn[0]; const geo = d0 && (function(){ const k = d0.sq / 27.5; const pos = P.__pos ? null : null; return { k: +k.toFixed(4), w: +d0.rect[2].toFixed(2), h: +d0.rect[3].toFixed(2), cellW_k: +(d0.cell[0]*k).toFixed(2), cellH_k: +(d0.cell[1]*k).toFixed(2) }; })();
    const gh = (P.__play().ghosts || []).map((x) => ({ col: x.col, row: x.row, dir: x.dir, step: x.step, prog: +x.prog.toFixed(3) }));
    return { url: cv.toDataURL('image/png'), drawn, geo, gh, clock: P.__play().clockMs, blink: P.__blink().closed, breath: P.__breath ? P.__breath() : null };
  }, opts);
  writeFileSync(OUT + name, Buffer.from(r.url.split(',')[1], 'base64'));
  console.log('shot', name, 'clock', r.clock, 'blink', JSON.stringify(r.blink));
  console.log('   __s41Drawn(0..3):', JSON.stringify(r.drawn.map((d) => d && { figure: d.figure, clip: d.clip, skin: d.skin, frame: d.frame, flip: d.flip, fps: d.fps, loop: d.loop, clipMs: d.clipMs, turnMs: d.turnMs, blink: d.blink, blinkFrame: d.blinkFrame, rect: d.rect && d.rect.map((v) => +v.toFixed(1)) })));
  console.log('   ghosts:', JSON.stringify(r.gh));
  if (r.geo) console.log('   rect vs cell*k (no-transform check):', JSON.stringify(r.geo));
  if (r.breath) console.log('   __breath():', JSON.stringify(r.breath).slice(0, 200));
  return r;
};

if (MODE === 'dump') {
  const A = await paint({ hideGhosts: true, clockMs: 8000 });
  await sleep(300);
  const B2 = await paint({ hideGhosts: true, clockMs: 8000 });
  console.log(`canvas ${A.w}x${A.h} idle-stable=${A.b64 === B2.b64}`);
  writeFileSync(`${OUT}px-${TAG}.bin`, Buffer.from(A.b64, 'base64'));
  writeFileSync(`${OUT}px-${TAG}.json`, JSON.stringify({ w: A.w, h: A.h, set: SET, stable: A.b64 === B2.b64 }, null, 2));
}

if (MODE === 'shots') {
  const P = 'window.SwoobahXLPlay';
  const tag = 'desktop' + (GLOSS ? '-gloss' : '');
  await paint({ clockMs: 8000 });
  await frameShot(`${tag}-${SET}-1-idle.png`, { clockMs: 8000 });
  await page.evaluate(`window.SwoobahXLPlay.startRound()`);
  await page.waitForFunction(`${P}.roundRunning()`, { timeout: 15000 });
  for (const d of ['right', 'left', 'up', 'down']) {
    await page.evaluate(`${P}.setWant('${d}')`);
    await sleep(320);
    if (await page.evaluate(`${P}.__play().walkCells`) > 0) break;
  }
  await sleep(700);
  await frameShot(`${tag}-${SET}-2-walking.png`);
  await page.evaluate(`${P}.setWant(null); ${P}.__play().dir = null; ${P}.__play().want = null;`);
  await sleep(500);
  /* cyan's blink: period 3200, offset 0, closed for u < 120: sample u = 20 / 60 / 100 -> cells 0 / 1 / 2 */
  for (const u of [20, 60, 100]) await frameShot(`${tag}-${SET}-3-blink-u${u}.png`, { clockMs: 3200 * 5 + u });
  await page.evaluate(`(function(){var p=window.SwoobahXLPlay.__play();
    p.tik = { ghost: 0, atMs: p.clockMs, strikeAtMs: null }; })()`);
  await sleep(700);
  await frameShot(`${tag}-${SET}-4-chase.png`);
  await sleep(900);
  await frameShot(`${tag}-${SET}-4b-after-chase.png`);
}

if (MODE === 'fps') {
  const r = await page.evaluate(`(async function(){
    const B=window.SwoobahBoardXL,P=window.SwoobahXLPlay;
    const cv=document.getElementById('screen'), g=cv.getContext('2d');
    P.startRound(); P.setWant('R');
    const ts=[];
    for(let i=0;i<240;i++){
      const t0=performance.now();
      P.update(16.7);
      if(window.SwoobahXLMobile) window.SwoobahXLMobile.beforeDraw();
      B.draw(g,cv.width,cv.height,{grid:false,gridLava:true,marks:true,t:0,eaten:P.eatenMask()});
      P.draw(g);
      ts.push(performance.now()-t0);
      await new Promise(r=>requestAnimationFrame(r));
    }
    ts.sort((a,b)=>a-b);
    return {n:ts.length, avg:ts.reduce((a,b)=>a+b,0)/ts.length, p50:ts[120], p95:ts[228], max:ts[239]};
  })()`);
  console.log('fps cost', SET, JSON.stringify(r));
  writeFileSync(`${OUT}fps-${SET}.json`, JSON.stringify(r, null, 1));
}

console.log('pageerrors+console errors:', errs.length, errs.join(' | '));
console.log('bad responses at close:', bad.length);
await browser.close();
