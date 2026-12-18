// r4a: log every createRadialGradient on the screen canvas with time + caller, through load, warm and a forced approach
import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 1600, height: 900 });
await p.evaluateOnNewDocument(() => { window.__gl = []; const C = CanvasRenderingContext2D.prototype, o = C.createRadialGradient, f = C.fillRect;
  C.createRadialGradient = function () { const st = (new Error().stack || '').split('\n').slice(2, 4).map((s) => s.trim().replace(/^at /, '').replace(/\(.*\/js\//, '(')).join(' < ');
    if (/drawVignette/.test(st)) window.__gl.push([Math.round(performance.now()), this.canvas.id, Array.from(arguments).map((v) => Math.round(v)).join(','), st]); return o.apply(this, arguments); }; });
await p.goto('http://127.0.0.1:5481/boardxl.html', { waitUntil: 'networkidle0' });
await p.waitForFunction('window.BOARD_XL_READY===true && window.SwoobahXLPlay.__artReady().all === true', { timeout: 90000 });
await new Promise((r) => setTimeout(r, 3000));
const a = await p.evaluate(async () => { const n = window.__gl.length; window.SwoobahXLPlay.__forceBuster(true, 137, 'A'); for (let i = 0; i < 20; i++) await new Promise((r) => requestAnimationFrame(r)); return { beforeForce: n, log: window.__gl.slice(0, 10), now: Math.round(performance.now()) }; });
console.log(JSON.stringify(a, null, 1)); await b.close();
