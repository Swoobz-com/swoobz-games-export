// r3c: what play.clockMs holds when the xl-play gate pins it (load-time clock), gate-identical load.
// node loadclock.mjs <port> <n>   (serve the root to test on <port>)
import puppeteer from 'puppeteer-core';
const [port, n] = [+process.argv[2], +(process.argv[3] || 5)];
for (let i = 0; i < n; i++) {
  const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--no-sandbox'] });
  const p = await b.newPage();
  await p.evaluateOnNewDocument(() => {
    window.__ticks = []; const o = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (cb) => o((ts) => cb(ts));
    const hook = () => { const P = window.SwoobahXLPlay; if (!P || P.__hooked) return !!P; P.__hooked = 1; const u = P.update;
      P.update = function (dt) { window.__ticks.push([Math.round(performance.now()), Math.round(dt * 10) / 10]); return u.apply(this, arguments); }; return true; };
    const iv = setInterval(() => { if (hook()) clearInterval(iv); }, 1);
  });
  await p.setViewport({ width: 1600, height: 900, deviceScaleFactor: 1 });
  await p.goto(`http://127.0.0.1:${port}/boardxl.html`, { waitUntil: 'networkidle0' });
  await p.waitForFunction('window.BOARD_XL_READY===true', { timeout: 30000 });
  await p.waitForFunction('window.SwoobahXLPlay && window.SwoobahXLPlay.__artReady && window.SwoobahXLPlay.__artReady().all === true', { timeout: 30000 });
  const r = await p.evaluate(() => { const P = window.SwoobahXLPlay; P.__setManual(true); window.pinDrift(0);
    const t = window.__ticks, big = t.filter((x) => x[1] > 34);
    return { clock: Math.round(P.__play().clockMs * 10) / 10, ticks: t.length, sumDt: Math.round(t.reduce((a, x) => a + x[1], 0)),
      capped: t.filter((x) => x[1] > 50).length, lost: Math.round(t.reduce((a, x) => a + Math.max(0, x[1] - 50), 0)), slow: big.slice(0, 12).map((x) => x[1]) }; });
  console.log(JSON.stringify(r));
  await b.close();
}
