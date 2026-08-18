/* _cc-09-ruler.mjs — the two unique renders under a labelled 100px grid, so brim
 * landmarks can be READ rather than guessed at. READ-ONLY on input/.
 * Usage: node _cc-09-ruler.mjs [port]
 */
import puppeteer from 'puppeteer-core';
import { writeFile } from 'node:fs/promises';
const PORT = process.argv[2] || '5231';
const OUT = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/charcheck/';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--force-color-profile=srgb'] });
const page = await browser.newPage();
await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });
const out = await page.evaluate(async () => {
  const pngs = {};
  for (const [name, crop] of [['main_B', [0, 550, 1232, 400]], ['chaser_B', [0, 700, 1209, 420]]]) {
    const im = await createImageBitmap(await (await fetch(`/input/charcater/${name}.png`)).blob());
    const [X, Y, CW, CH] = crop;
    const K = 1500 / CW, W = Math.round(CW * K), H = Math.round(CH * K);
    const c = new OffscreenCanvas(W, H + 26), g = c.getContext('2d');
    g.fillStyle = '#081a23'; g.fillRect(0, 0, W, H + 26);
    g.drawImage(im, X, Y, CW, CH, 0, 26, W, H);
    g.font = '13px monospace'; g.lineWidth = 1;
    for (let nx = Math.ceil(X / 50) * 50; nx <= X + CW; nx += 50) {
      const sx = (nx - X) * K; const major = nx % 200 === 0;
      g.strokeStyle = major ? 'rgba(0,255,224,0.75)' : 'rgba(0,255,224,0.22)';
      g.beginPath(); g.moveTo(sx, 26); g.lineTo(sx, H + 26); g.stroke();
      if (major) { g.fillStyle = '#00ffe0'; g.fillText(String(nx), sx + 3, 16); }
    }
    for (let ny = Math.ceil(Y / 50) * 50; ny <= Y + CH; ny += 50) {
      const sy = (ny - Y) * K + 26; const major = ny % 100 === 0;
      g.strokeStyle = major ? 'rgba(240,181,66,0.75)' : 'rgba(240,181,66,0.22)';
      g.beginPath(); g.moveTo(0, sy); g.lineTo(W, sy); g.stroke();
      if (major) { g.fillStyle = '#f0b542'; g.fillText(String(ny), 3, sy - 3); }
    }
    pngs[name] = Array.from(new Uint8Array(await (await c.convertToBlob({ type: 'image/png' })).arrayBuffer()));
  }
  return pngs;
});
for (const k of Object.keys(out)) { await writeFile(OUT + `09-ruler-${k}.png`, Buffer.from(out[k])); console.log('wrote ' + OUT + `09-ruler-${k}.png`); }
await browser.close();
