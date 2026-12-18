/* r4d weight: bytes on the wire for one cold load of ?env=new (CDP encodedDataLength summed), art ready + env ready +
 * sound module loaded + 3 s idle. node weight.mjs <port> [query]  -> stdout */
import puppeteer from 'puppeteer-core';
const [, , port, q = '?env=new'] = process.argv;
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--no-sandbox'] });
const p = await b.newPage(); const c = await p.target().createCDPSession(); await c.send('Network.enable'); await c.send('Network.setCacheDisabled', { cacheDisabled: true });
let bytes = 0, n = 0; const urls = new Map(); const nonLocal = [];
c.on('Network.requestWillBeSent', (e) => { urls.set(e.requestId, e.request.url); if (!/^(http:\/\/127\.0\.0\.1|data:|blob:)/.test(e.request.url)) nonLocal.push(e.request.url); });
c.on('Network.loadingFinished', (e) => { bytes += e.encodedDataLength; n++; });
await p.setViewport({ width: 1600, height: 900 });
await p.goto(`http://127.0.0.1:${port}/boardxl.html${q}`, { waitUntil: 'networkidle0' });
await p.waitForFunction('window.BOARD_XL_READY===true && window.SwoobahXLPlay.__artReady().all === true', { timeout: 90000 });
if (q.includes('env')) await p.waitForFunction('window.__envReady && window.__envReady()', { timeout: 90000 });
try { await p.waitForFunction('!!window.SwoobahXLSfx', { timeout: 15000 }); } catch (e) { /* BASE has no sound module */ }
await new Promise((r) => setTimeout(r, 3000));
const CAP = 10485760;
console.log(JSON.stringify({ port, q, bytes, requests: n, cap: CAP, margin: CAP - bytes, under: bytes < CAP, nonLocal }));
await b.close();
