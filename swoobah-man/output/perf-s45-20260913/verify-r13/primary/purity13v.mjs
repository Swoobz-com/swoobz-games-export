/* VEROTTY R13 · ITEM A — isolate the whole-canvas purity break.
 * Replays _probe-s44 H's state list, captures PNGs + a per-region census for `0 idle+0`. */
import { writeFileSync, mkdirSync } from 'node:fs';
import puppeteer from 'puppeteer-core';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = Number(process.env.PORT_XL || 5310);
const OUT  = process.env.VOUT || 'purity-out';
const VQ   = process.env.VQ || '';
const T0 = 24000;
mkdirSync(OUT, { recursive: true });
const browser = await puppeteer.launch({ executablePath: CHROME, headless: false,
  args: ['--window-size=1616,1020', '--force-color-profile=srgb', '--disable-lcd-text'],
  defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 } });
const page = (await browser.pages())[0];
const errs = []; page.on('pageerror', (e) => { errs.push(e.message); });
await page.goto(`http://127.0.0.1:${PORT}/boardxl.html?cast=s41&drawn=on${VQ}`, { waitUntil: 'load' });
await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 30000 });
await page.waitForFunction('window.SwoobahBoardXL.pelletsReady()', { timeout: 30000 });
await page.waitForFunction('window.SwoobahXLPlay.__artReady().all', { timeout: 60000 });
await page.waitForFunction('window.SwoobahXLPlay.__castS41().ready', { timeout: 60000 });
await page.evaluate('window.pinDrift(0)');
await page.evaluate(`(function(){ var P = window.SwoobahXLPlay; P.startRound(); P.__pinClock(${T0}); })()`);
await page.waitForFunction('window.SwoobahXLPlay.roundRunning()', { timeout: 15000 });
await page.evaluate('(function(){ window.requestAnimationFrame = function () { return 0; }; })()');
await page.evaluate('window.SwoobahXLPlay.__s41DispWarm()');
await page.waitForFunction('(function(){var c=window.SwoobahXLPlay.__castS41().dispCache;return c.building===0&&c.queued===0;})()', { polling: 250, timeout: 120000 });

const squares = await page.evaluate('(function(){var p=window.SwoobahXLPlay.__play();return p.ghosts.map(function(g){return [g.col,g.row];});})()');
const states = [];
for (const G of [0, 1]) {
  const home = { col: squares[G][0], row: squares[G][1] };
  for (const dt of [0, 250, 700]) states.push({ G, s: { ...home, dir: null }, t: T0 + dt, label: `${G} idle+${dt}` });
  for (const t of [0.3, 1.1, 1.9]) states.push({ G, s: { ...home, dir: [0, 1], step: Math.floor(t), prog: +(t % 1).toFixed(2) }, t: T0 + 5000, label: `${G} move ${t}` });
  for (const dt of [50, 410]) states.push({ G, s: { ...home, dir: null, spookAtMs: T0 + 8000 }, t: T0 + 8000 + dt, label: `${G} power+${dt}` });
  for (const u of [10, 50]) states.push({ G, s: { ...home, dir: [-1, 0], prog: 0.1, moveInAtMs: T0 + 9000 }, t: T0 + 9000 + u, label: `${G} move_in+${u} (left)` });
  for (const u of [10, 50]) states.push({ G, s: { ...home, dir: null, moveOutAtMs: T0 + 9500 }, t: T0 + 9500 + u, label: `${G} move_out+${u}` });
}
/* one paint; optionally BOARD ONLY (skip P.draw) or PLAY ONLY (skip B.draw onto a cleared canvas) */
const paint = (G, state, clockMs, mode) => page.evaluate((G, state, clockMs, mode) => {
  const B = window.SwoobahBoardXL, P = window.SwoobahXLPlay, p = P.__play(); if (!p.ghosts) P.update(16);
  window.__home = window.__home || p.ghosts.map((q) => [q.col, q.row]);
  p.ghosts.forEach((q, i) => Object.assign(q, { col: window.__home[i][0], row: window.__home[i][1], dir: null, pdir: null, prog: 0, step: 0,
    strikeAtMs: -1e9, spookAtMs: -1e9, tauntAtMs: -1e9, moveInAtMs: -1e9, moveOutAtMs: -1e9 }));
  Object.assign(p.ghosts[G], state);
  p.tik = state.tik === undefined ? null : state.tik;
  P.__pinClock(clockMs);
  const cv = document.getElementById('screen'), c = cv.getContext('2d');
  if (mode !== 'playonly') B.draw(c, cv.width, cv.height, { grid: false, gridLava: true, marks: true, t: 0, eaten: P.eatenMask() });
  else { c.save(); c.setTransform(1,0,0,1,0,0); c.clearRect(0,0,cv.width,cv.height); c.restore(); }
  if (mode !== 'boardonly') P.draw(c);
  const a = c.getImageData(0, 0, cv.width, cv.height).data;
  let h = 0x811c9dc5; for (let i = 0; i < a.length; i++) { h ^= a[i]; h = Math.imul(h, 0x01000193) >>> 0; }
  const lay = (window.SwoobahBoardXL.__lightLayer && window.SwoobahBoardXL.__lightLayer()) || null;
  return { hash: h, png: cv.toDataURL('image/png'), lay,
           cache: JSON.parse(JSON.stringify(P.__castS41().dispCache)) };
}, G, state, clockMs, mode || '');

const mode = process.env.VMODE || '';
const store = {};
const passHashes = {};
const run = async (order, tag) => {
  const out = {};
  for (const i of order) { const st = states[i];
    const r = await paint(st.G, st.s, st.t, mode);
    out[st.label] = r.hash;
    if (st.label === '0 idle+0' || st.label === '0 idle+250' || st.label === '0 move_out+10') store[tag + '|' + st.label] = r.png;
    if (st.label === '0 idle+0') store[tag + '|cache'] = r.cache;
  }
  passHashes[tag] = out; return out;
};
const fwdI = [...states.keys()], revI = [...fwdI].reverse();
await run(fwdI, 'warm'); await run(fwdI, 'fwd'); await run(revI, 'rev'); await run(fwdI, 'fwd2');
const labels = states.map(s => s.label);
const rows = labels.map(L => ({ label: L, warm: passHashes.warm[L], fwd: passHashes.fwd[L], rev: passHashes.rev[L], fwd2: passHashes.fwd2[L],
  pure: passHashes.fwd[L] === passHashes.rev[L] && passHashes.fwd[L] === passHashes.fwd2[L] }));
for (const [k, v] of Object.entries(store)) if (typeof v === 'string')
  writeFileSync(`${OUT}/${k.replace(/[|+ ]/g, '_')}.png`, Buffer.from(v.split(',')[1], 'base64'));
writeFileSync(`${OUT}/purity.json`, JSON.stringify({ mode, VQ, errs, rows, cacheWarm: store['warm|cache'], cacheFwd: store['fwd|cache'], cacheRev: store['rev|cache'] }, null, 1));
console.log(`MODE=${mode || 'full'} VQ=${VQ}  impure states: ${rows.filter(r => !r.pure).length} of ${rows.length}`);
for (const r of rows.filter(r => !r.pure)) console.log(`  IMPURE ${r.label}: warm=${r.warm} fwd=${r.fwd} rev=${r.rev} fwd2=${r.fwd2}`);
console.log(`warm!=fwd: ${rows.filter(r => r.warm !== r.fwd).length} of ${rows.length}`);
console.log('pageerrors', errs.length);
await browser.close();
