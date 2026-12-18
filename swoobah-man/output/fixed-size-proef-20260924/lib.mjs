/* fixed-size-proef-20260924: shared helpers. Serves the repo READ-ONLY on one strict port; an optional
 * `swap` map replaces the bytes of a served path (the product file on disk is never written). */
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { readFileSync, appendFileSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { execFileSync } from 'node:child_process';

export const ROOT = resolve('C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man');
export const OUT = join(ROOT, 'output/fixed-size-proef-20260924');
export const PRODUCT_MD5 = 'ade7362d8b37447756d702e7128b9265';
export const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
export const md5 = (b) => createHash('md5').update(b).digest('hex');
export const md5File = (p) => md5(readFileSync(p));
export const utc = () => new Date().toISOString().replace(/\.\d+Z$/, 'Z');
export function log(line) { const s = utc() + ' ' + line; appendFileSync(join(OUT, 'LOG.txt'), s + '\n'); console.log(s); }
export function assertProduct(when) {
  const m = md5File(join(ROOT, 'js/xlplay.js'));
  if (m !== PRODUCT_MD5) throw new Error(`PRODUCT MD5 CHANGED (${when}): ${m}`);
  log(`md5 check ${when}: js/xlplay.js ${m} == ${PRODUCT_MD5}`);
}
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.jpg': 'image/jpeg' };
export async function serve(port, swap = {}) {
  const server = createServer((q, r) => {
    try {
      const rel = normalize(decodeURIComponent(q.url.split('?')[0])).replace(/^[/\\]+/, '').replace(/\\/g, '/') || 'index.html';
      const file = resolve(join(ROOT, rel));
      if (!file.startsWith(ROOT)) { r.writeHead(403).end('forbidden'); return; }
      const body = swap[rel] ? swap[rel] : readFileSync(file);
      r.writeHead(200, { 'content-type': mime[extname(file).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-store' });
      r.end(body);
    } catch { r.writeHead(404).end('not found'); }
  });
  /* strict port: listen() rejects with EADDRINUSE, never falls through to another port */
  await new Promise((res, rej) => { server.once('error', rej); server.listen(port, '127.0.0.1', res); });
  log(`server up 127.0.0.1:${port} pid ${process.pid} (in-process, cmdline: ${process.argv.slice(1).join(' ')})`);
  return {
    server,
    close: () => new Promise((res) => { try { server.closeAllConnections(); server.close(() => { log(`server closed :${port}`); res(); }); } catch { res(); } }),
  };
}
export const CHROME_ARGS = ['--force-color-profile=srgb', '--disable-lcd-text', '--disable-features=CalculateNativeWinOcclusion',
  '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-background-timer-throttling'];
export function chromeCount() {
  try { return Number(execFileSync('powershell.exe', ['-NoProfile', '-Command', '(Get-Process chrome -ErrorAction SilentlyContinue | Measure-Object).Count'], { encoding: 'utf8' }).trim()); } catch { return -1; }
}
