// vdec.mjs (verotty): decode cost, ship webp vs png, for the exact set of images the env page requests (221). Fetch first (blob), then time img.decode() only.
import puppeteer from 'puppeteer-core'; import fs from 'node:fs';
const cap = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const ship = cap.rows.map((r) => r[0].split('?')[0]).filter((p) => p.includes('/_img/ship/'));
const uniq = [...new Set(ship)];
const png = uniq.map((p) => p.replace('/_img/ship/', '/').replace(/[.]webp$/, '.png'));
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--no-first-run', '--no-sandbox'] });
const page = await browser.newPage(); await page.setViewport({ width: 1600, height: 900 });
await page.goto('http://localhost:5873/boardxl.html', { waitUntil: 'load' });
await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 60000 }); await new Promise((r) => setTimeout(r, 3000));
const res = await page.evaluate(async (a, b) => {
  const blobs = async (urls) => Promise.all(urls.map(async (u) => (await (await fetch(u, { cache: 'no-store' })).blob())));
  const A = await blobs(a), B = await blobs(b);
  const run = async (bl) => { const t0 = performance.now(); let px = 0; const per = []; for (const x of bl) { const u = URL.createObjectURL(x); const im = new Image(); im.src = u; const t1 = performance.now(); try { await im.decode(); } catch (e) {} per.push(performance.now() - t1); px += im.naturalWidth * im.naturalHeight; URL.revokeObjectURL(u); } return { ms: performance.now() - t0, px, per }; };
  const out = []; for (let i = 0; i < 4; i++) { const s = await run(A); const p = await run(B); out.push({ ship: s.ms, png: p.ms, shipPx: s.px, pngPx: p.px, shipPer: i === 3 ? s.per : null, pngPer: i === 3 ? p.per : null }); }
  return { n: a.length, bytesShip: A.reduce((s, x) => s + x.size, 0), bytesPng: B.reduce((s, x) => s + x.size, 0), out };
}, uniq, png);
const cost = await page.evaluate(() => { const IT = window.SwoobahImgTier; const urls = ['assets/rope/hang.png', 'assets/ghost-clips/cyan/strike/f00.png', 'characterpacman/board-plate-XL.png', 'assets/env-world/zone1/layers/SN1-frames/frame_00.png']; const N = 20000; const t0 = performance.now(); let k = 0; for (let i = 0; i < N; i++) k += IT.tierUrl(urls[i & 3]).length; const t1 = performance.now(); return { perCallUs: (t1 - t0) / N * 1000, N, sample: IT.tierUrl(urls[0]) }; });
console.log('tierUrl cost per call (us):', cost.perCallUs.toFixed(3), 'x221 images = ' + (cost.perCallUs * 221 / 1000).toFixed(3) + ' ms total', cost.sample);
console.log('images', res.n, 'bytes ship', res.bytesShip, 'png', res.bytesPng);
for (const o of res.out) console.log('pass: decode total ms ship', o.ship.toFixed(0), 'png', o.png.toFixed(0), '| decoded px ship', o.shipPx, 'png', o.pngPx, '(RGBA MiB', (o.shipPx * 4 / 1048576).toFixed(1), '/', (o.pngPx * 4 / 1048576).toFixed(1), ')');
const last = res.out[3]; const rows = uniq.map((u, i) => [u, last.shipPer[i], last.pngPer[i]]).sort((x, y) => y[1] - x[1]).slice(0, 6);
console.log('slowest ship decodes (last pass): ' + rows.map((r) => r[0].split('/').slice(-3).join('/') + ' ship ' + r[1].toFixed(0) + 'ms png ' + r[2].toFixed(0) + 'ms').join(' ; '));
fs.writeFileSync('../cap/vdec.json', JSON.stringify(res));
await browser.close();
