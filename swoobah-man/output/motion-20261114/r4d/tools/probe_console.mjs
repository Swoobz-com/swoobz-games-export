/* r4d check 6: console through one full round, real rAF, real input. Sound on (default), first gesture a click on
 * the board, N twice (off, on), PLAY, then random-walk arrow keys (fixed key script) until the round settles or 120 s.
 * Every console message of type error/warning/assert and every pageerror is kept with its URL.
 * node probe_console.mjs <port> <def|env> <desk|phone>  -> ../data/console_<env>_<vp>.json */
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const [, , port, env, vp] = process.argv;
const OUT = new URL('../data/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const VPS = { desk: { width: 1280, height: 720, deviceScaleFactor: 1 }, phone: { width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true } };
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--no-sandbox', '--force-device-scale-factor=1'] });
const p = await b.newPage(); const msgs = []; const all = { n: 0 };
p.on('pageerror', (e) => msgs.push('pageerror: ' + String(e.stack || e).slice(0, 300)));
p.on('console', (m) => { all.n++; if (['error', 'warning', 'warn', 'assert'].includes(m.type())) msgs.push(m.type() + ': ' + m.text() + ' @ ' + (m.location().url || '')); });
p.on('requestfailed', (r) => msgs.push('requestfailed: ' + r.url()));
await p.evaluateOnNewDocument(() => { try { localStorage.removeItem('swoobah.sfx'); } catch (e) {} });
await p.setViewport(VPS[vp]);
await p.goto(`http://127.0.0.1:${port}/boardxl.html${env === 'env' ? '?env=new' : ''}`, { waitUntil: 'networkidle0' });
await p.waitForFunction('window.BOARD_XL_READY===true && window.SwoobahXLPlay.__artReady().all === true', { timeout: 90000 });
if (env === 'env') await p.waitForFunction('window.__envReady && window.__envReady()', { timeout: 90000 });
await p.waitForFunction('window.SwoobahXLSfx && !document.getElementById("sfxbtn").hidden', { timeout: 60000 });
await p.evaluate(() => { const S = window.SwoobahXLSfx; window.__plays = []; for (const k of Object.keys(S)) if (/^play/.test(k)) { const f = S[k]; S[k] = function () { window.__plays.push(k); return f.apply(this, arguments); }; } });
await p.mouse.click(Math.round(VPS[vp].width / 2), 200); await sleep(200);
await p.keyboard.press('n'); await sleep(200); await p.keyboard.press('n'); await sleep(200);
await p.click('#go');
const KEYS = ['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown']; let i = 0, ph = '', t0 = Date.now(), forced = false, dir = 0, still = 0, turns = 0, lastPos = '';
const FORCEMS = Number(process.env.FORCEMS || 0);   // >0: after this long without an ending, send a REAL Buster (test seam) so the round ends in a catch
for (;;) {
  ph = await p.evaluate(() => window.SwoobahXLPlay.roundState().phase.kind);
  if (FORCEMS && !forced && ph !== 'settled' && Date.now() - t0 > FORCEMS) { forced = await p.evaluate(() => { const P = window.SwoobahXLPlay; if (P.hunterBusy()) return false; P.__forceBuster(false, 137, 'A'); return true; }); }
  if (ph === 'settled' || Date.now() - t0 > Number(process.env.CAPMS || 120000)) break;
  // wall-follow walk: keep a heading while the walker moves; when it has not moved for 2 polls, turn
  const pos = await p.evaluate(() => { const q = window.SwoobahXLPlay.__play(); return q.col + ',' + q.row; });
  if (pos === lastPos) { still++; if (still >= 2) { dir = (dir + 1 + (turns++ % 3)) % 4; still = 0; } } else { still = 0; lastPos = pos; }
  await p.keyboard.press(KEYS[dir]); i++; await sleep(300);
}
await sleep(2500);   // the end beat (catch hold, dim out, cash flare) plays out
const end = await p.evaluate(() => ({ phase: window.SwoobahXLPlay.roundState().phase.kind, banner: window.SwoobahXLPlay.banner(), plays: window.__plays.length, kinds: [...new Set(window.__plays)], ctx: window.SwoobahXLSfx.on() }));
const res = { port, env, vp, settled: ph === 'settled', forced, wallS: Math.round((Date.now() - t0) / 1000), keys: i, end, consoleTotal: all.n, msgs };
fs.writeFileSync(OUT + `console_${env}_${vp}.json`, JSON.stringify(res, null, 1));
console.log(JSON.stringify(res));
await b.close();
