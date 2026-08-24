/* Contact sheet of Tim's characterpacman/ reference folder — all of them at
 * once, so the roster reads as a SET rather than one file at a time. */
import puppeteer from 'puppeteer-core';
import { readFileSync, readdirSync } from 'node:fs';
import { createServer } from 'node:http';

const DIR = 'C:/Users/Erstr/OneDrive/Bureaublad/characterpacman/';
const files = readdirSync(DIR).filter((f) => /\.(jpg|jpeg|png)$/i.test(f));
const PORT = 5199;

const PAGE = `<style>
body{margin:0;background:#0b0e12;font-family:Geist,system-ui,sans-serif;color:#E8ECF1}
.g{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;padding:8px}
figure{margin:0} img{width:100%;display:block;border-radius:4px}
figcaption{font-size:10px;color:#8a93a2;padding:3px 1px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
</style><div class="g">${files.map((f, i) =>
  `<figure><img src="/${encodeURIComponent(f)}"><figcaption>${i + 1}. ${f.replace('photo_2026-05-11_', '').replace('.jpg', '')}</figcaption></figure>`).join('')}</div>`;

const server = createServer((req, res) => {
  const n = decodeURIComponent(req.url.slice(1));
  if (n === '') { res.writeHead(200, { 'Content-Type': 'text/html' }); return res.end(PAGE); }
  let buf;                                   // read BEFORE writing the header,
  try { buf = readFileSync(DIR + n); }       // or a failed read double-writes it
  catch { res.writeHead(404); return res.end('x'); }
  res.writeHead(200, { 'Content-Type': 'image/jpeg' });
  res.end(buf);
}).listen(PORT);

const b = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true, args: ['--no-sandbox'],
});
const p = await b.newPage();
await p.setViewport({ width: 1400, height: 1200, deviceScaleFactor: 1 });
await p.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'networkidle0' });
await p.screenshot({ path: 'output/sprites/REF-CHARACTERS.png', fullPage: true });
await b.close();
server.close();
console.log('written: output/sprites/REF-CHARACTERS.png  (' + files.length + ' images)');
