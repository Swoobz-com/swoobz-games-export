/* r3a: does the plate cover what the board's warm hook draws? Hook replaced by an opaque magenta block, 3 cells
 * around the spawn square, rotated and scaled like the warm variants; count magenta px on screen. node warmcover.mjs <def|env> */
import puppeteer from 'puppeteer-core';
const env = process.argv[2] === 'env', phone = process.argv[3] === 'phone';
const VPT = phone ? { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { width: 1600, height: 900, deviceScaleFactor: 1 };
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--no-sandbox', '--force-device-scale-factor=1'] });
const p = await b.newPage(); await p.setViewport(VPT);
await p.goto('http://127.0.0.1:5881/boardxl.html' + (env ? '?env=new' : ''), { waitUntil: 'networkidle0' });
await p.waitForFunction('window.BOARD_XL_READY===true && window.SwoobahXLPlay.__artReady().all === true', { timeout: 90000 });
if (env) await p.waitForFunction('window.__envReady && window.__envReady()', { timeout: 90000 });
console.log(JSON.stringify(await p.evaluate(async () => {
  const raf2 = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  const B = window.SwoobahBoardXL, P = window.SwoobahXLPlay, cv = document.getElementById('screen'), g = cv.getContext('2d');
  window.pinDrift(0);
  const mag = () => { const d = g.getImageData(0, 0, cv.width, cv.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 235 && d[i + 1] < 25 && d[i + 2] > 235) n++; return n; };
  P.repaint(); await raf2(); const before = mag(); let calls = 0;
  const pc = P.playerCell(), c = B.cellToScreen(pc[0], pc[1]), s = P.__cellPx(pc[0], pc[1]);
  B.setMarksFx({ pick: new Float64Array(B.MOVE.cols * B.MOVE.rows).fill(-1e9), flare: null, lightAt: -1e9, breathAt: -1e9, rm: false, clock: () => 0,
    warm: (x) => { calls++; x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#ff00ff'; x.translate(c[0], c[1]); x.rotate(0.1); x.scale(1.1, 1.1); x.fillRect(-3 * s, -3 * s, 6 * s, 6 * s); x.restore(); } });
  P.repaint(); await raf2(); const after = mag();
  return { cw: cv.width, ch: cv.height, spawn: pc, cellPx: s, magentaBefore: before, magentaWithBlock: after, hookCalls: calls, blockPx: Math.round(36 * s * s * 1.21) };
})));
await b.close();
