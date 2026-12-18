// S10 M1 · shared harness for the gates ported to the REAL game (root index.html). The game is served by serve.mjs (ES modules
// do not load over file://); the harness starts its OWN server on a fixed port when none is up and kills only that child.
// Every gate reads the game's dev-only trace() bus (`swoob:presentation-trace`, game.js), the DOM and the Web Animations of
// the page, never a preview global. Per-frame captures never go inside OneDrive (ARCHIVE below).
import { createRequire } from 'node:module';
import { spawn, execSync } from 'node:child_process';
import { mkdtemp, rm, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
export const puppeteer = createRequire(new URL('../package.json', import.meta.url))('puppeteer-core');
export const HERE = dirname(fileURLToPath(import.meta.url));
export const ARCHIVE = 'C:/Users/Erstr/swoobz-archive/keno-s10-inbouw';   // outside OneDrive (HANDOFF S10 §C)
export const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
export const PORT = +(process.env.KENO_PORT || 5330);
export const BASE = `http://localhost:${PORT}`;
export const sleep = ms => new Promise(r => setTimeout(r, ms));

// DEV seeds (found by tools/seed-search.mjs in ARCHIVE; picks 0-based data-index 2 7 13 19 26 31 38, clientSeed int-c1, nonce 0)
export const PICKS = Object.freeze([2, 7, 13, 19, 26, 31, 38]);
export const SEEDS = Object.freeze({
  lastHit: '8669e90226c24f161a939dae8470861a222eddb835b2fc34215ba26011b91249',    // drawn 36 23 5 37 0 16 34 7 26 38: 3 hits, the last 3 shots hit, won
  lastMiss: '9174b5e9fcf8cb95c0d8275ec443a9ce9af639db8823a068420b6204eb19b4ff',   // drawn 26 1 3 38 0 9 7 37 23 14: 3 hits, last shot drawn, won
  noWin: 'bd72e9137e66483a15338fbe6c4bc053f203f28b91370ac57955dad3e12498fe',      // 2 hits, payout < wager
});
export const DRAWS = Object.freeze({ lastHit: [36, 23, 5, 37, 0, 16, 34, 7, 26, 38], lastMiss: [26, 1, 3, 38, 0, 9, 7, 37, 23, 14] });
export const LOOK = process.env.KENO_LOOK || '';   // S17 r2: the look under test (?look=d); empty = the tree default
export const gameUrl = (seed, extra = '') => `${BASE}/index.html?serverSeeds=${seed}&clientSeed=int-c1${LOOK ? `&look=${LOOK}` : ''}${extra}`;
export const VIEWS = Object.freeze({
  desktop: { width: 1440, height: 900, deviceScaleFactor: 1 },
  phone393: { width: 393, height: 852, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
  phone360: { width: 360, height: 780, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
  pixel7: { width: 412, height: 915, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true },
});

// CPU guard: the mean of 5 samples ~200 ms apart (as _s9-rearm-ab.mjs r15); a Dutch Windows prints 37,2
export const cpu = () => { try { return +(+execSync('powershell -NoProfile -Command "$s = 1..5 | ForEach-Object { (Get-CimInstance Win32_Processor | Measure-Object LoadPercentage -Average).Average; Start-Sleep -Milliseconds 200 }; ($s | Measure-Object -Average).Average"').toString().trim().replace(',', '.')).toFixed(1); } catch { return NaN; } };

let child = null;
async function up() { try { const r = await fetch(BASE + '/index.html'); return r.ok; } catch { return false; } }
export async function ensureServer() {
  if (await up()) return 'existing';
  child = spawn(process.execPath, [join(HERE, 'serve.mjs'), String(PORT)], { cwd: HERE, stdio: 'ignore' });
  for (let i = 0; i < 50; i++) { await sleep(100); if (await up()) return 'started pid ' + child.pid; }
  throw new Error('serve.mjs did not come up on ' + PORT);
}
export function stopServer() { if (child) { try { child.kill(); } catch { /* already gone */ } child = null; } }

export async function launch(name) {
  const profile = await mkdtemp(join(tmpdir(), `swoob-keno-${name}-`));
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', userDataDir: profile, protocolTimeout: 900000, args: ['--no-sandbox'] });
  return { browser, close: async () => { try { await browser.close(); } finally { await rm(profile, { recursive: true, force: true }); } } };
}
export async function archiveDir(sub) { const d = join(ARCHIVE, sub); await mkdir(d, { recursive: true }); return d; }

// In-page recorder, installed before any game script: the trace bus; every CSS animation start AND every Web Animation the
// page creates (el.animate: the S10 M2 beats are WAAPI), with its effective start and end on the document timeline (= the
// performance.now() clock); impact surfaces (rig canvases, procedural splash) with rects and removal times; class mutations of
// the old chest DOM; and an INDEPENDENT visible-lid stamp: from the ceremony start, a rAF poll records per chest the first frame
// whose computed style shows the lid moving (lid strip transform leaves its closed value, the RM lid2 opacity > 0.01, or the
// old DOM's .chest gains chest-opening / chest-open). The stamp never reads a startTime the game wrote.
export const RECORDER = () => {
  const R = window.__rec = { trace: [], anims: [], waapi: [], impacts: [], lidPaint: [], lidVisible: {}, mut: [], nodes: [], errors: [] };
  const cellOf = el => { const c = el && el.closest && el.closest('.cell'); return c ? +c.dataset.index : null; };
  const oAnimate = Element.prototype.animate;
  Element.prototype.animate = function (kf, opt) {
    const a = oAnimate.call(this, kf, opt);
    try { R.waapi.push({ a, cell: cellOf(this), cls: String(this.className || '').slice(0, 40), created: performance.now(), tf: Array.isArray(kf) && kf.some(k => k && 'transform' in k), lid: !!(this.closest && this.closest('.lid, .lid2')), ceremony: !!(this.closest && this.closest('.lid, .lid2, .lidg, .coins')) }); } catch (e) { /* recorder must never break the page */ }
    return a;
  };
  let polling = false;
  function lidPoll() {
    if (polling) return; polling = true;
    const t0 = performance.now();
    const tick = ts => {
      document.querySelectorAll('#board .cell').forEach(c => {
        const idx = +c.dataset.index; if (R.lidVisible[idx] != null) return;
        const strip = c.querySelector('.lid .strip'), lid2 = c.querySelector('.lid2'), old = c.querySelector('.chest');
        let moved = false;
        if (strip) { const tf = getComputedStyle(strip).transform, x = tf === 'none' ? 0 : new DOMMatrixReadOnly(tf).m41; if (Math.abs(x) > 0.5) moved = true; }   // the closed lid = strip frame 0 = x 0
        if (lid2 && +getComputedStyle(lid2).opacity > 0.01) moved = true;
        if (old && (old.classList.contains('chest-opening') || old.classList.contains('chest-open'))) moved = true;
        if (moved) R.lidVisible[idx] = ts;
      });
      if (ts - t0 < 3000) requestAnimationFrame(tick); else polling = false;
    };
    requestAnimationFrame(tick);
  }
  addEventListener('swoob:presentation-trace', e => {
    const d = e.detail; R.trace.push(JSON.parse(JSON.stringify(d)));
    if (d.type === 'lid') requestAnimationFrame(ts => R.lidPaint.push({ cellIndex: d.cellIndex, at: d.at, paint: ts }));
    if (d.type === 'ceremony-start' && d.won) lidPoll();
  });
  addEventListener('error', e => R.errors.push(String(e.message)));
  addEventListener('unhandledrejection', e => R.errors.push('unhandled ' + String(e.reason && e.reason.message || e.reason)));
  document.addEventListener('animationstart', e => {
    const a = e.target.getAnimations().find(x => x.animationName === e.animationName);
    const t = a && a.effect ? a.effect.getComputedTiming() : null;
    R.anims.push({ name: e.animationName, cell: cellOf(e.target), cls: String(e.target.className || '').slice(0, 60), startTime: a ? a.startTime : null, end: a && a.startTime != null && t ? a.startTime + t.endTime : null, finite: t ? Number.isFinite(t.endTime) : null, evt: e.timeStamp - e.elapsedTime * 1000 });
  }, true);
  const mo = new MutationObserver(list => { const now = performance.now();
    for (const m of list) {
      if (m.type === 'attributes') { const t = m.target; if (t.classList && t.classList.contains('chest') && /chest-open/.test(t.className) && !/chest-open/.test(m.oldValue || '')) R.mut.push({ cell: cellOf(t), at: now, cls: t.className }); continue; }
      m.addedNodes.forEach(n => { if (n.nodeType === 1) { const k = ['cannon-shell', 'cannon-burst', 'hitflash', 'coins'].find(c => n.classList.contains(c)); if (k) R.nodes.push({ kind: k, at: now, cell: cellOf(n) }); }
        if (n.nodeType === 1 && (n.classList.contains('rig-impact') || n.classList.contains('cannon-splash'))) {
        const r = n.getBoundingClientRect(); R.impacts.push({ node: n, kind: n.classList.contains('rig-impact') ? 'rig' : 'procedural', cell: cellOf(n.parentNode) ?? null, added: now, removed: null, rect: [r.left, r.top, r.right, r.bottom] }); } });
      m.removedNodes.forEach(n => { const rec = R.impacts.find(x => x.node === n && x.removed == null); if (rec) rec.removed = now; });
    } });
  document.addEventListener('DOMContentLoaded', () => mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'], attributeOldValue: true }));
  // the WAAPI log in serialisable form: effective start (startTime + delay) and end on the document timeline
  window.__waapi = () => R.waapi.map(({ a, cell, cls, created, tf, lid, ceremony }) => { const t = a.effect ? a.effect.getComputedTiming() : null, tm = a.effect ? a.effect.getTiming() : {};
    return { cell, cls, created, tf, lid, ceremony, parent: a.effect && a.effect.target && a.effect.target.parentNode ? String(a.effect.target.parentNode.className || '').slice(0, 30) : '', startTime: a.startTime, start: a.startTime != null ? a.startTime + (tm.delay || 0) : null, end: a.startTime != null && t ? a.startTime + t.endTime : null,
      finite: t ? Number.isFinite(t.endTime) : null, loop: !!a._loop, state: a.playState }; });
};

// a second static server for the controls that run OLDER code on the SAME art + Spine vendor: /snap/<dir>/<file> serves
// output/<dir>/<file> when it exists, else the live root's <file> (the pre-S10 and M1 snapshots hold code only)
let snapSrv = null;
export const SNAP_PORT = PORT + 1;
export const snapUrl = (dir, query = '') => `http://localhost:${SNAP_PORT}/snap/${dir}/index.html${query}`;
export async function ensureSnapServer() {
  if (snapSrv) return;
  const { createServer } = await import('node:http'), { readFile, stat } = await import('node:fs/promises'), { extname, normalize } = await import('node:path');
  const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ttf': 'font/ttf' };
  snapSrv = createServer(async (req, res) => {
    let rel = decodeURIComponent(new URL(req.url, 'http://x').pathname), base = HERE;
    const m = /^\/snap\/([^/]+)(\/.*)$/.exec(rel);
    if (m) { rel = m[2] === '/' ? '/index.html' : m[2]; const cand = join(HERE, 'output', m[1], normalize(rel)); try { await stat(cand); base = join(HERE, 'output', m[1]); } catch { base = HERE; } }
    const path = join(base, normalize(rel));
    if (!path.startsWith(HERE)) { res.writeHead(403).end(); return; }
    let body; try { body = await readFile(path); } catch { res.writeHead(404).end('404'); return; }   // S17 r2: read first, then the header (a 404 after a 200 crashed the run: ERR_HTTP_HEADERS_SENT)
    res.writeHead(200, { 'Content-Type': TYPES[extname(path)] || 'application/octet-stream', 'Cache-Control': 'no-store' }).end(body);
  });
  await new Promise(r => snapSrv.listen(SNAP_PORT, '127.0.0.1', r));
}
export function stopSnapServer() { if (snapSrv) { snapSrv.close(); snapSrv = null; } }

// load the game, wait until it is idle and the rig has decided (spine or procedural)
export async function openGame(browser, { url, vp, rm = false, css = null, onNewDoc = null, turbo = false }) {
  const page = await browser.newPage(); await page.setViewport(vp);
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: rm ? 'reduce' : 'no-preference' }]);
  await page.evaluateOnNewDocument(() => { try { localStorage.clear(); } catch (e) { /* no storage */ } });   // M3: persisted settings (CALM, music, turbo) never leak between runs of a shared profile
  await page.evaluateOnNewDocument(RECORDER);
  for (const d of Array.isArray(onNewDoc) ? onNewDoc : onNewDoc ? [onNewDoc] : []) await page.evaluateOnNewDocument(d.fn, d.arg ?? null);   // S11 r4: one or more recorders
  const pageErrors = []; page.on('pageerror', e => pageErrors.push(String(e).slice(0, 160)));
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction(() => document.documentElement.dataset.roundState === 'idle' && /^(spine|procedural|procedural-fallback)$/.test(document.documentElement.dataset.rig || ''), { timeout: 20000 });
  // an injected token only reaches the game once its timing memos re-read: they are keyed on the root class list (game.js
  // cadence(), chest-ceremony/cannon timing()), so the gate adds a class no rule uses
  // M3: turbo is the player's own tap (A9: off on every load); the button may sit in a drawer, so it is clicked through the page
  if (turbo) { await page.evaluate(() => document.getElementById('turbo').click()); await page.waitForFunction(() => document.documentElement.classList.contains('turbo'), { timeout: 5000 }); }
  if (css) { await page.addStyleTag({ content: css }); await page.evaluate(() => document.documentElement.classList.add('gate-css')); }
  await sleep(400);
  return { page, pageErrors };
}
export async function rafHz(page) {
  return page.evaluate(() => new Promise(res => { const t = []; const f = x => { t.push(x); if (t.length < 61) requestAnimationFrame(f); else { const d = t.slice(1).map((v, i) => v - t[i]).sort((a, b) => a - b); res(1000 / d[30]); } }; requestAnimationFrame(f); }));
}
// the player's own input: tap each pick on the board, then PLAY (real clicks through the page)
export async function pickAndPlay(page, picks, { timeout = 25000 } = {}) {
  for (const n of picks) { await page.click(`#board .cell[data-index="${n}"]`); await sleep(60); }
  await sleep(300);
  await page.click('#play');
  await page.waitForFunction(() => window.__rec.trace.some(t => t.type === 'round-settled'), { timeout });
  await sleep(250);
  await sleep(1200);   // let the visible-lid poll see every lid
  return page.evaluate(() => ({ trace: window.__rec.trace, anims: window.__rec.anims, waapi: window.__waapi(), lidVisible: window.__rec.lidVisible, mut: window.__rec.mut, nodes: window.__rec.nodes,
    rig: window.__swoobRig && window.__swoobRig.dev ? window.__swoobRig.dev.starts.map(x => ({ clip: x.clip, kind: x.kind, now: x.now, S: x.S, fireAt: x.fireAt })) : [], rigFlag: document.documentElement.dataset.rig, lidPaint: window.__rec.lidPaint, errors: window.__rec.errors,
    impacts: window.__rec.impacts.map(({ node, ...x }) => x), hits: [...document.querySelectorAll('#board .cell.hit')].map(c => +c.dataset.index),
    cellRects: Object.fromEntries([...document.querySelectorAll('#board .cell')].map(c => { const r = c.getBoundingClientRect(); return [c.dataset.index, [r.left, r.top, r.right, r.bottom]]; })) }));
}
export const byType = (trace, type) => trace.filter(t => t.type === type);
export const overlap = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];

// uniform reporting: verdict lines, must-fail controls (a control that passes = INSTRUMENT FAULT), NOT RUN list
export function reporter() {
  const out = [], notRun = []; let fails = 0, faults = 0;
  const verdict = (ok, name, info, mustFail = false) => { const good = mustFail ? !ok : ok; if (!good) fails++; if (mustFail && ok) faults++;
    out.push(`${good ? 'OK  ' : 'BAD '} ${mustFail ? '[must-fail control ' + (ok ? 'PASSED = BAD · INSTRUMENT FAULT: the control did not fire' : 'FAILED = good') + '] ' : ''}${name} ${ok ? 'PASS' : 'FAIL'} ${info}`); };
  const fault = (name, detail) => { fails++; faults++; out.push(`BAD  INSTRUMENT FAULT ${name}: ${detail}`); };
  const skip = (name, why) => notRun.push(`${name} (${why})`);
  const info = line => out.push('INFO ' + line);
  return { out, notRun, verdict, fault, skip, info, get fails() { return fails; }, get faults() { return faults; } };
}
