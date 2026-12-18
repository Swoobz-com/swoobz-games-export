// verify-r45 diagnostic: re-uses the gate's own SETUP (cut out of the shipped gate text) and adds probes.
//   node diag-hv.mjs [--env=new]        cwd = a scratch game root
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import puppeteer from 'puppeteer-core';
const GATE = process.env.HVGATE || 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/_qa-hit-visible.mjs';
const src = readFileSync(GATE, 'utf8');
const a = src.indexOf('const SETUP = ' + String.fromCharCode(96)) + 'const SETUP = `'.length, b = src.indexOf('\n})();' + String.fromCharCode(96) + ';', a) + '\n})();'.length;
const BT = String.fromCharCode(96);
let SETUP = new Function('H2B_SAMPLE_AFTER_BLOW_MS', 'return ' + BT + src.slice(a, b) + BT)(240);
const ENV_NEW = process.argv.includes('--env=new');
const DIAG = readFileSync(new URL('./diag-hv.diagfn.js', import.meta.url), 'utf8');
SETUP = SETUP.replace('    ready: async function (seed)', DIAG + '    ready: async function (seed)');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.woff2': 'font/woff2' };
const PORT = 6200 + (process.pid % 60);
const server = createServer((q, r) => { try { const rel = decodeURIComponent(q.url.split('?')[0]).split('/').filter(Boolean).join('/') || 'boardxl.html'; const body = readFileSync(join(process.cwd(), rel)); r.writeHead(200, { 'Content-Type': MIME[extname(rel)] || 'application/octet-stream', 'cache-control': 'no-store' }); r.end(body); } catch { r.writeHead(404); r.end('nf'); } });
await new Promise((res) => server.listen(PORT, '127.0.0.1', res));
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--no-sandbox', '--window-size=1600,900'], defaultViewport: { width: 1600, height: 900 } });
try {
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.log('PAGEERROR', String(e)));
  await page.goto('http://127.0.0.1:' + PORT + '/boardxl.html' + (ENV_NEW ? '?env=new' : ''), { waitUntil: 'load' });
  await page.waitForFunction('window.SwoobahXLPlay && window.SwoobahBoardXL && window.pinDrift', { timeout: 30000 });
  await page.evaluate(SETUP);
  await page.waitForFunction('window.__hv.art().all === true', { timeout: 60000, polling: 200 });
  const r = await page.evaluate('window.__hv.diag()');
  console.log(ENV_NEW ? 'PAGE env=new' : 'PAGE default', JSON.stringify(r));
} finally { await browser.close(); server.close(); }
