/* S40 ENGINE — the cast-set capture + measure harness.
 *
 *   node tools/s41/_probe-s41.mjs dump  s38 HEAD          # byte-identity baseline
 *   node tools/s41/_probe-s41.mjs dump  s38 now
 *   node tools/s41/_probe-s41.mjs shots s40               # desktop 1600x900 scene sheet
 *   node tools/s41/_probe-s41.mjs shots s40 phone
 *   node tools/s41/_probe-s41.mjs slide s40               # the walk no-slide strip
 *   node tools/s41/_probe-s41.mjs fps   s40
 *
 * Headed Chrome (device-truth law: headless lies). Never asserts money, never runs a gate.
 * The dump method is output/mobile-s38/_probe.mjs's: pinDrift(0) + __pinClock + __ghostsVisible,
 * repainted synchronously through the page's own two draw calls and read in the same tick.
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import puppeteer from 'puppeteer-core';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = Number(process.env.PORT_XL || 5188);
const OUT = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/perf-s45-20260913/verify-perf/probes/';
const MODE = process.argv[2] || 'dump';
const SET = process.argv[3] || 's41';
const TAG = process.argv[4] || SET;
const PHONE = TAG === 'phone';
const VW = PHONE ? 412 : 1600, VH = PHONE ? 915 : 900, DPR = PHONE ? 2.625 : 1;

mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: CHROME, headless: false,
  args: [`--window-size=${VW + 16},${VH + 120}`, '--force-color-profile=srgb', '--disable-lcd-text'],
  defaultViewport: { width: VW, height: VH, deviceScaleFactor: DPR, isMobile: PHONE, hasTouch: PHONE },
});
const page = (await browser.pages())[0];
const errs = [];
page.on('pageerror', (e) => { errs.push(e.message); console.log('PAGEERROR', e.message); });
page.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLE', m.text()); });
await page.goto(`http://127.0.0.1:${PORT}/boardxl.html?cast=${SET}`, { waitUntil: 'load' });
await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 30000 });
await page.waitForFunction('window.SwoobahBoardXL.pelletsReady()', { timeout: 30000 });
await page.waitForFunction('window.SwoobahXLPlay.__artReady().all', { timeout: 60000 });
await page.waitForFunction('window.SwoobahXLPlay.__warmReady().ghosts > 0', { timeout: 30000 });
if (SET === 's41') {
  await page.waitForFunction('window.SwoobahXLPlay.__castS41().ready', { timeout: 60000 });
  const st = await page.evaluate('window.SwoobahXLPlay.__castS41().progress');
  console.log('s41 sheets', JSON.stringify(st));
}
await sleep(1200);
await page.evaluate('window.pinDrift(0)');
await sleep(400);

/* Repaint the frame synchronously through the page's own two calls, at a pinned clock, and read
 * the pixels in the same tick — so two runs differ only by something that actually changed. */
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

/* A SYNCHRONOUS FRAME SHOT. page.screenshot() photographs whatever the page's own rAF loop last
 * painted, and that loop keeps advancing play.clockMs — so a pinned clock is gone again before the
 * shutter. This pins, repaints through the page's own two calls, and reads the canvas out in the
 * SAME tick, which is the only way a clock-scheduled beat (the blink) can be photographed at all. */
const frameShot = async (name, opts = {}) => {
  const url = await page.evaluate((o) => {
    const B = window.SwoobahBoardXL, P = window.SwoobahXLPlay;
    const cv = document.getElementById('screen');
    const g = cv.getContext('2d');
    if (o.clockMs !== undefined) P.__pinClock(o.clockMs);
    if (window.SwoobahXLMobile) window.SwoobahXLMobile.beforeDraw();
    B.draw(g, cv.width, cv.height, { grid: false, gridLava: true, marks: true, t: 0, eaten: P.eatenMask() });
    P.draw(g);
    return cv.toDataURL('image/png');
  }, opts);
  writeFileSync(OUT + name, Buffer.from(url.split(',')[1], 'base64'));
  console.log('shot', name);
};
const shot = frameShot;

if (MODE === 'dump') {
  /* THE BYTE-IDENTITY DUMP. Ghosts hidden: their per-load phase is what the play gate itself
   * hides for its ink assertions (S32), and with them visible two loads differ by ghost alone. */
  const A = await paint({ hideGhosts: true, clockMs: 8000 });
  await sleep(300);
  const B2 = await paint({ hideGhosts: true, clockMs: 8000 });
  console.log(`canvas ${A.w}x${A.h} idle-stable=${A.b64 === B2.b64}`);
  writeFileSync(`${OUT}px-${TAG}.bin`, Buffer.from(A.b64, 'base64'));
  writeFileSync(`${OUT}px-${TAG}.json`, JSON.stringify({ w: A.w, h: A.h, set: SET, stable: A.b64 === B2.b64 }, null, 2));
}

if (MODE === 'shots') {
  const P = 'window.SwoobahXLPlay';
  const tag = PHONE ? 'phone' : 'desktop';
  await paint({ clockMs: 8000 });
  await shot(`${tag}-${SET}-1-idle.png`);
  /* WALKING — start the round and walk, then photograph mid-stride */
  await page.evaluate(`window.SwoobahXLPlay.startRound()`);
  await page.waitForFunction(`${P}.roundRunning()`, { timeout: 15000 });
  for (const d of ['right', 'left', 'up', 'down']) {
    await page.evaluate(`${P}.setWant('${d}')`);
    await sleep(320);
    if (await page.evaluate(`${P}.__play().walkCells`) > 0) break;
  }
  await sleep(700);
  await shot(`${tag}-${SET}-2-walking.png`);
  /* a blink instant: index 0's schedule is 3200 ms period, offset 0, closed for the first 120 ms */
  await page.evaluate(`${P}.setWant(null); ${P}.__play().dir = null; ${P}.__play().want = null;`);
  await sleep(500);
  await frameShot(`${tag}-${SET}-3-blink.png`, { clockMs: 3200 * 5 + 40 });
  const bl = await page.evaluate(`${P}.__blink()`);
  console.log('blink at the captured clock:', JSON.stringify(bl.closed));
  /* the tik: a ghost sprints and strikes */
  await page.evaluate(`(function(){var p=window.SwoobahXLPlay.__play();
    p.tik = { ghost: 0, atMs: p.clockMs, strikeAtMs: null }; })()`);
  await sleep(700);
  await shot(`${tag}-${SET}-4-chase.png`);
  /* the Buster, real: search then caught */
  await page.evaluate(`${P}.__forceBuster(false, 20)`);
  await sleep(700);
  await shot(`${tag}-${SET}-5-warden.png`);
  await sleep(1400);
  await shot(`${tag}-${SET}-6-warden-late.png`);
}

if (MODE === 'slide') {
  /* THE NO-SLIDE STRIP. One walk cycle is DEFINED as 2 tiles, so the same walk frame must recur
   * at exactly 2 tiles of travel. Read the frame the paint chose against the odometer. */
  const P = 'window.SwoobahXLPlay';
  await page.evaluate(`window.SwoobahXLPlay.startRound()`);
  await page.waitForFunction(`${P}.roundRunning()`, { timeout: 15000 });
  /* whichever way is open from the spawn */
  for (const d of ['right', 'left', 'up', 'down']) {
    await page.evaluate(`${P}.setWant('${d}')`);
    await sleep(320);
    const w = await page.evaluate(`${P}.__play().walkCells`);
    if (w > 0) { console.log('walking', d); break; }
  }
  const rows = [];
  for (let i = 0; i < 60; i++) {
    await sleep(60);
    rows.push(await page.evaluate(`(function(){var P=window.SwoobahXLPlay,p=P.__play();
      return {walkCells:p.walkCells, col:p.col, prog:p.prog, pose:P.__playerPose(),
              g:(p.ghosts||[]).map(function(g){return {step:g.step,prog:g.prog};})};})()`));
  }
  writeFileSync(`${OUT}slide-${SET}.json`, JSON.stringify(rows, null, 1));
  console.log('slide rows', rows.length, 'walkCells', rows[0].walkCells, '->', rows[rows.length - 1].walkCells);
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

console.log('pageerrors:', errs.length);
await browser.close();
