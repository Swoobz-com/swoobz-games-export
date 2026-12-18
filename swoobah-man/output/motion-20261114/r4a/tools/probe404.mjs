// r4a: which resource 404s on the page (after vs before), and the reduced-motion picture of the warden light / punch / hold
import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--no-sandbox'] });
for (const port of [5481, 5482]) {
  const p = await b.newPage(); const bad = [];
  p.on('response', (r) => { if (r.status() >= 400) bad.push(r.status() + ' ' + r.url()); });
  await p.goto(`http://127.0.0.1:${port}/boardxl.html`, { waitUntil: 'networkidle0' });
  console.log(port, JSON.stringify(bad)); await p.close();
}
const p = await b.newPage();
await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
await p.goto('http://127.0.0.1:5481/boardxl.html', { waitUntil: 'networkidle0' });
await p.waitForFunction('window.BOARD_XL_READY===true && window.SwoobahXLPlay.__artReady().all === true', { timeout: 90000 });
const r = await p.evaluate(() => {
  const P = window.SwoobahXLPlay, B = window.SwoobahBoardXL; P.__setManual(true); window.pinDrift(0); B.__punchAlways(true);
  P.__resetWalker(); P.__placeAt(28, 23); P.update(16.667); P.repaint();
  P.__forceBuster(false, 137, 'A'); const out = []; let maxPunch = 1, maxDim = 0;
  for (let i = 0; i < 160; i++) { P.update(16.667); P.repaint(); const im = P.__imp(); maxPunch = Math.max(maxPunch, im[0]); maxDim = Math.max(maxDim, im[1]); if (i % 20 === 0) out.push([P.__play().hunter && P.__play().hunter.stage, im]); }
  return { rm: matchMedia('(prefers-reduced-motion: reduce)').matches, maxPunch, maxDim, scale: B.view.scale, out };
});
console.log('reduced-motion', JSON.stringify(r));
await b.close();
