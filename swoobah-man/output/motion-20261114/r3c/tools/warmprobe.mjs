// r3c: does the warm run, and where, on phone vs desktop? node warmprobe.mjs <port> <phone|desktop> [cpu]
import puppeteer from 'puppeteer-core';
const [port, dev, cpu] = [+process.argv[2], process.argv[3], +(process.argv[4] || 1)];
const phone = dev === 'phone';
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--no-sandbox'] });
const p = await b.newPage();
await p.evaluateOnNewDocument(() => {
  window.__w = []; const C = CanvasRenderingContext2D.prototype;
  for (const op of ['fill', 'drawImage', 'stroke', 'fillRect']) { const f = C[op]; C[op] = function () {
    const st = new Error().stack || ''; if (st.indexOf('warmSlice') >= 0 && window.__w.length < 400) { const t = this.getTransform();
      window.__w.push([op, Math.round(performance.now()), this.canvas.width, this.canvas.height, Math.round(t.e), Math.round(t.f), op === 'drawImage' ? [arguments[5], arguments[6]].map(Math.round) : null]); }
    return f.apply(this, arguments); }; }
});
await p.setViewport(phone ? { width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true } : { width: 1600, height: 900, deviceScaleFactor: 1 });
await p.goto(`http://127.0.0.1:${port}/boardxl.html?env=new`, { waitUntil: 'networkidle0' });
await p.waitForFunction('window.SwoobahXLPlay && window.SwoobahXLPlay.__artReady && window.SwoobahXLPlay.__artReady().all === true', { timeout: 60000 });
const tReady = await p.evaluate(() => performance.now());
if (cpu > 1) { const c = await p.createCDPSession(); await c.send('Emulation.setCPUThrottlingRate', { rate: cpu }); }
await new Promise((r) => setTimeout(r, 3000));
const r = await p.evaluate(() => { const B = window.SwoobahBoardXL, cv = document.querySelector('canvas'); const ops = {}; window.__w.forEach((x) => { ops[x[0]] = (ops[x[0]] || 0) + 1; });
  return { n: window.__w.length, ops, first: window.__w[0], last: window.__w[window.__w.length - 1], sample: window.__w.filter((x) => x[0] === 'drawImage').slice(0, 3), cv: [cv.width, cv.height] }; });
console.log(dev, 'readyAt', Math.round(tReady), JSON.stringify(r));
await b.close();
