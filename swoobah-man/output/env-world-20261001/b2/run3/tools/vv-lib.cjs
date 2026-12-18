/* B2 run 3 copy (port 5487, reuses a running server); verotty M1c (copy of M1b) harness lib: OWN server on 5482 only (child, killed in finally), own Chrome, canvas-call sniffer, shifted test zone. NODE resolves puppeteer-core from the export root. */
const puppeteer = require('puppeteer-core');
const fs = require('fs'), path = require('path'), cp = require('child_process'), crypto = require('crypto');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const WT = 'C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man';
const PORT = 5487, BASE = 'http://127.0.0.1:' + PORT + '/';
const VV = path.join(__dirname, '..'), ENV = path.join(VV, '..', '..');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const md5 = (b) => crypto.createHash('md5').update(b).digest('hex');
const VP = { desktop: { width: 1600, height: 900, deviceScaleFactor: 1 }, phone: { width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true } };
const ZDIR = WT + '/assets/env-world/zone1/';
const DX = -1450, DY = 450;                       /* my test zone: zone-1 art shifted; never shipped */
let server = null;
async function startServer() {
  try { const r0 = await fetch(BASE + 'boardxl.html'); if (r0.ok) return 0; } catch (e) {}      /* B2 run 3: reuse the run's own server on 5487 when it is up */
  const net = require('net');
  await new Promise((res, rej) => { const s = net.createServer(); s.once('error', () => rej(new Error('port ' + PORT + ' busy'))); s.listen(PORT, '127.0.0.1', () => s.close(res)); });
  server = cp.spawn(process.execPath, ['serve.mjs', String(PORT)], { cwd: WT, stdio: 'ignore' });
  for (let i = 0; i < 50; i++) { try { const r = await fetch(BASE + 'boardxl.html'); if (r.ok) return server.pid; } catch (e) {} await sleep(200); }
  throw new Error('server did not come up');
}
function stopServer() { if (server) { try { server.kill(); } catch (e) {} server = null; } }
async function launch() { return puppeteer.launch({ executablePath: CHROME, headless: true, protocolTimeout: 900000, args: ['--force-color-profile=srgb', '--no-first-run'] }); }
/* page-side sniffer: every non-finite numeric argument to a 2D-context call, every globalAlpha write outside [0,1] or non-finite */
const SNIFFER = function () {
  const S = window.__sn = { calls: 0, nonFinite: 0, alphaBad: 0, alphaMax: 0, alphaMin: 1, byMethod: {}, samples: [] };
  const M = ['drawImage', 'translate', 'rotate', 'scale', 'transform', 'setTransform', 'arc', 'ellipse', 'rect', 'fillRect', 'strokeRect', 'clearRect', 'moveTo', 'lineTo', 'quadraticCurveTo', 'bezierCurveTo', 'createRadialGradient', 'createLinearGradient', 'putImageData', 'getImageData', 'roundRect', 'arcTo'];
  [window.CanvasRenderingContext2D, window.OffscreenCanvasRenderingContext2D].forEach((C) => {
    if (!C) return; const P = C.prototype;
    M.forEach((m) => { const f = P[m]; if (typeof f !== 'function') return;
      P[m] = function () { S.calls++; for (let i = 0; i < arguments.length; i++) { const a = arguments[i]; if (typeof a === 'number' && !isFinite(a)) { S.nonFinite++; S.byMethod[m] = (S.byMethod[m] || 0) + 1; if (S.samples.length < 6) S.samples.push(m + '#' + i + '=' + a + ' ' + (new Error().stack || '').split('\n').slice(2, 4).join('|').replace(/http:\/\/127.0.0.1:\d+\//g, '')); } } return f.apply(this, arguments); }; });
    const d = Object.getOwnPropertyDescriptor(P, 'globalAlpha'); if (d && d.set) Object.defineProperty(P, 'globalAlpha', { get: d.get, set: function (v) { if (typeof v === 'number') { if (!isFinite(v) || v < 0 || v > 1) { S.alphaBad++; if (S.samples.length < 6) S.samples.push('globalAlpha=' + v); } else { if (v > S.alphaMax) S.alphaMax = v; if (v < S.alphaMin) S.alphaMin = v; } } d.set.call(this, v); }, configurable: true });
  });
};
/* the shipped zone-1 manifest shifted by (dx,dy) into a test zone "ztest" (never shipped); returns an OBJECT */
const BASEMAN = JSON.parse(fs.readFileSync(ZDIR + 'manifest.json', 'utf8'));
function shifted(mut, dx, dy) {
  dx = dx === undefined ? DX : dx; dy = dy === undefined ? DY : dy;
  const m = JSON.parse(JSON.stringify(BASEMAN)); m.zone = 'ztest';
  m.box = [m.box[0] + dx, m.box[1] + dy, m.box[2] + dx, m.box[3] + dy];
  const xy = (o) => { o.x += dx; o.y += dy; };
  m.cleanPatches.forEach(xy); m.masks.forEach((k) => { xy(k); (k.flowExclude || []).forEach(xy); });
  m.layers.forEach((l) => { xy(l); if (l.pivot) { l.pivot[0] += dx; l.pivot[1] += dy; } if (l.ring) xy(l.ring); });
  m.vents.forEach((v) => { xy(v); if (v.clampX) v.clampX = [v.clampX[0] + dx, v.clampX[1] + dx]; });
  m.events.forEach((e) => { xy(e); if (e.flash) e.flash.spots.forEach((s) => { s[0] += dx; s[1] += dy; }); });
  m.pools.forEach((p) => (p.bubbles || []).forEach(xy));
  /* B2 run 2 (F-OWN): a pool id belongs to ONE zone; a test zone carries its own pool ids, as a real zone does (zone 2: P04/P02/P05) */
  m.masks.forEach((k) => { if (k.kind === 'lava') k.id = k.id + '_' + m.zone; }); m.pools.forEach((p) => { p.id = p.id + '_' + m.zone; });
  if (mut) mut(m);
  return m;
}
const INDEX1 = JSON.stringify({ version: 1, zones: [{ id: 'zone1', manifest: 'zone1/manifest.json' }] });
const INDEX2 = JSON.stringify({ version: 1, zones: [{ id: 'zone1', manifest: 'zone1/manifest.json' }, { id: 'ztest', manifest: 'ztest/manifest.json' }] });
module.exports = { puppeteer, fs, path, cp, WT, BASE, PORT, VV, ENV, ZDIR, DX, DY, sleep, md5, VP, startServer, stopServer, launch, SNIFFER, shifted, INDEX1, INDEX2, BASEMAN };
