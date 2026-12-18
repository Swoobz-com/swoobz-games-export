// is the warm invisible? idle repaints after (5881) vs before (5882), sha1 of the whole canvas. node warmvis3.mjs <def|env> <desktop|phone>
import puppeteer from 'puppeteer-core';
const env = process.argv[2] === 'env', phone = process.argv[3] === 'phone';
const VPT = phone ? { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { width: 1600, height: 900, deviceScaleFactor: 1 };
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--no-sandbox', '--force-device-scale-factor=1'] });
async function frames(port) {
  const p = await b.newPage(); await p.setViewport(VPT);
  await p.goto('http://127.0.0.1:' + port + '/boardxl.html' + (env ? '?env=new' : ''), { waitUntil: 'networkidle0' });
  await p.waitForFunction('window.BOARD_XL_READY===true && window.SwoobahXLPlay.__artReady().all === true', { timeout: 90000 });
  if (env) await p.waitForFunction('window.__envReady && window.__envReady()', { timeout: 90000 });
  return p.evaluate(async () => {
    window.pinDrift(0); const cv = document.getElementById('screen'), g = cv.getContext('2d'), out = [];
    for (let k = 0; k < 10; k++) { window.SwoobahXLPlay.repaint(); await new Promise((r) => setTimeout(r, 40)); const d = g.getImageData(0, 0, cv.width, cv.height).data; const h = await crypto.subtle.digest('SHA-1', d); out.push(Array.from(new Uint8Array(h)).map((x) => x.toString(16).padStart(2, '0')).join('')); }
    return out;
  });
}
const A = await frames(5881), B = await frames(5882);
let same = 0; for (let k = 0; k < A.length; k++) { if (A[k] === B[k]) same++; console.log('repaint', k, A[k] === B[k] ? 'IDENTICAL' : 'DIFF', A[k].slice(0, 10), B[k].slice(0, 10)); }
console.log('identical', same, 'of', A.length);
await b.close();
