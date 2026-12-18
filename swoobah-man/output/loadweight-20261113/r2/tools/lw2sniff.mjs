// lw2sniff.mjs - r2: the gates' own static servers (_qa-xl-play, _qa-hit-visible) send .webp as application/octet-stream.
// Prove the ship files still DECODE there (Chrome sniffs image bytes), so a green gate really tested the ship tier and not
// a silent PNG fallback. Serves <root> exactly like _qa-hit-visible's server (same MIME table), loads both URLs.
// usage: node lw2sniff.mjs <root> <port>
import puppeteer from 'puppeteer-core';
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { join, normalize, extname } from 'node:path';
const [root, port] = [process.argv[2], Number(process.argv[3])];
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.woff2': 'font/woff2' };
const types = {};
const server = createServer((q, r) => {
  try {
    const rel = normalize(decodeURIComponent(q.url.split('?')[0])).replace(/^[/\\]+/, '') || 'boardxl.html';
    const body = readFileSync(join(root, rel));
    const t = MIME[extname(rel)] || 'application/octet-stream';
    types[extname(rel)] = t;
    r.writeHead(200, { 'Content-Type': t, 'cache-control': 'no-store' }); r.end(body);
  } catch { r.writeHead(404); r.end('not found'); }
});
await new Promise((ok) => server.listen(port, '127.0.0.1', ok));
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--no-sandbox'] });
let pass = true;
try {
  for (const q of ['', '?env=new']) {
    const page = await browser.newPage();
    await page.setViewport({ width: 1600, height: 900 });
    await page.goto(`http://127.0.0.1:${port}/boardxl.html${q}`, { waitUntil: 'load', timeout: 120000 });
    await page.waitForFunction('window.SwoobahXLPlay && window.SwoobahXLPlay.__artReady().all === true', { timeout: 120000 });
    if (q) await page.waitForFunction('window.SwoobahEnvWorld.census().settled', { timeout: 120000 });
    const st = await page.evaluate('window.SwoobahImgTier.stats()');
    const ok = st.tier === 'ship' && st.mapped > 0 && st.webp === st.mapped && st.fallback.length === 0;
    if (!ok) pass = false;
    console.log((ok ? 'PASS' : 'FAIL') + ' boardxl.html' + q + ' served as the gates serve it: tier ' + st.tier + ' · webp ' + st.webp + '/' + st.mapped + ' · fallback ' + st.fallback.length);
    await page.close();
  }
} finally { await browser.close(); server.close(); }
console.log('.webp was sent as ' + types['.webp']);
console.log(pass ? 'VERDICT PASS' : 'VERDICT FAIL');
process.exit(pass ? 0 : 1);
