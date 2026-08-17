/* DOES IT ACTUALLY PLAY? Load the real page, let the real rAF loop run a real
 * round for two seconds of wall clock with real input, and report every console
 * error and page error. `safeRender` swallows a throwing render and logs ONCE,
 * so a broken draw function is a quiet freeze rather than a crash — this is the
 * only check that would see it.
 *
 *   node output/camera-on/_live.mjs [port]
 */
import puppeteer from 'puppeteer-core';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const PORT = Number(process.argv[2] || 5416);
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg' };
const server = createServer(async (req, res) => {
  try {
    let rel = decodeURIComponent(new URL(req.url, 'http://l').pathname);
    if (rel === '/') rel = '/index.html';
    const f = join(ROOT, normalize(rel).replace(/^([/\\])+/, ''));
    if (!f.startsWith(ROOT)) { res.writeHead(403).end(); return; }
    const b = await readFile(f);
    res.writeHead(200, { 'content-type': TYPES[extname(f).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(b);
  } catch { res.writeHead(404).end('no'); }
}).listen(PORT);

const browser = await puppeteer.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true, args: ['--no-sandbox', '--force-color-profile=srgb', '--hide-scrollbars'],
});
const page = await browser.newPage();
const errs = [];
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ': ' + m.text()); });
page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
await page.setViewport({ width: 393, height: 852, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });
await page.waitForFunction(() => {
  const g = window.SwoobahGame;
  return !!(g && g.COIN && g.COIN.ready() && window.SwoobahCast && g.VIEW.CAM);
}, { timeout: 20000 });

/* arm a round and drive it with real key events for 2 s of wall clock */
await page.evaluate(() => {
  const S = window.SwoobahGame.state();
  S.round.phase = { kind: 'active' }; S.round.survived = 1e9; S.round.rung = 0;
  S.round.outcome = null; S.warden = null; S.phase = 'play'; S.paused = false;
});
const KEYS = ['ArrowUp', 'ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowUp'];
for (const k of KEYS) {
  await page.keyboard.press(k);
  await new Promise((r) => setTimeout(r, 250));
}
const st = await page.evaluate(() => {
  const G = window.SwoobahGame, S = G.state(), V = G.VIEW;
  return { frame: S.frame, tile: [S.player.col, S.player.row], phase: S.phase,
           zoom: V.CAM.zoom(), snap: G.CAST.snap(), cam: V.CAM.at(),
           beacon: !!G.gateBeacon(S), remaining: S.grid.remaining, orbs: S.grid.orbCount,
           warned: !!(window.__swoobahRenderWarned) };
});
await browser.close(); server.close();

console.log();
console.log('  LIVE PLAY, real rAF, real key input, 2 s of wall clock');
console.log('  ' + JSON.stringify(st));
console.log(errs.length ? '  CONSOLE:\n    ' + errs.join('\n    ') : '  no console errors, no page errors');
console.log();
process.exit(errs.length ? 1 : 0);
