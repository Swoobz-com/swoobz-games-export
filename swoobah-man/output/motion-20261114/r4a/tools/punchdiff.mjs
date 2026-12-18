// r4a: which logic field differs between punch-on and punch-off on the phone env page (seed 34 at frame ~2683)
// node punchdiff.mjs <port> <seed[,seed..] (rounds in one page, frames of the LAST)> <frameFrom> <frameTo> [def|env]
import puppeteer from 'puppeteer-core';
import { readFileSync, writeFileSync } from 'node:fs';
const LIB = readFileSync(new URL('./vlib.js', import.meta.url), 'utf8');
const [, , port, seedS, fromS, toS, envS] = process.argv;
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--no-sandbox', '--force-device-scale-factor=1'] });
async function run(punch) {
  const p = await b.newPage(); await p.evaluateOnNewDocument(LIB);
  await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await p.goto(`http://127.0.0.1:${port}/boardxl.html${envS === 'def' ? '' : '?env=new'}`, { waitUntil: 'networkidle0' });
  await p.waitForFunction('window.BOARD_XL_READY===true && window.SwoobahXLPlay.__artReady().all === true', { timeout: 90000 });
  if (envS !== 'def') await p.waitForFunction('window.__envReady && window.__envReady()', { timeout: 90000 });
  const r = await p.evaluate(async (punch, seed, from, to) => {
    const V = window.__V; V.install(); V.loopMode = true; if (punch) window.SwoobahBoardXL.__punchAlways(true);
    const keep = []; const os = V.sample;
    V.sample = function (c) { const i = V.rf; os.call(V, c); if (i >= from && i <= to) keep.push([i, V.logicStr(), JSON.stringify(window.SwoobahBoardXL.view), JSON.stringify(window.SwoobahXLMobile && window.SwoobahXLMobile.__state && window.SwoobahXLMobile.__state())]); };
    const ss = String(seed).split(",").map(Number); for (let q = 0; q < ss.length; q++) { keep.length = 0; await V.runSynthetic(ss[q], 16.667, 16000, 400); } return keep;
  }, punch, seedS, +fromS, +toS);
  await p.close(); return r;
}
const A = await run(false), B = await run(true);
const out = [];
for (let i = 0; i < Math.min(A.length, B.length); i++) {
  if (A[i][1] === B[i][1]) continue;
  const a = A[i][1].split('|'), c = B[i][1].split('|');
  const d = []; for (let j = 0; j < Math.max(a.length, c.length); j++) if (a[j] !== c[j]) d.push([a[j], c[j]]);
  out.push({ frame: A[i][0], diff: d.slice(0, 40), viewOff: A[i][2], viewOn: B[i][2], msOff: A[i][3], msOn: B[i][3] });
  if (out.length >= 5000) break;
}
writeFileSync(new URL('../data/punchdiff.json', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'), JSON.stringify(out, null, 1));
console.log(JSON.stringify(out, null, 1).slice(0, 6000));
await b.close();
