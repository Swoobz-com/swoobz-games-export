/* S45 close — THE SPIKE HUNT. Attributes the 60-200 ms CAST-DRAW spikes (SwoobahXLPlay.draw wall
 * time) seen ~2-4 s into a round on desktop 4x, WITH INSTRUMENTS:
 *
 *   node tools/s45/_spike-hunt.mjs --cast s41 [--disp off] [--loads 2] [--ms 40000] [--tag before]
 *
 * Method (idiom of tools/s45/histogram.mjs: headed Chrome, CDP CPU throttle 4x set BEFORE
 * navigation + busy-loop check, a real round, the seeded steering policy, collector on rAF), plus
 * hooks installed BEFORE the game scripts run (evaluateOnNewDocument):
 *   - CanvasRenderingContext2D.prototype.drawImage: wall time of EVERY drawImage inside the rAF
 *     callback; the FIRST draw of each Image object is recorded (id, ms, img.complete, whether
 *     decode() had resolved for it, source sub-rect), slow calls (> 2 ms) are listed with the
 *     source label and whether the target canvas is the on-screen one or an offscreen build.
 *   - HTMLImageElement.prototype.decode: counted per frame; resolved decodes mark the image.
 *   - HTMLImageElement src setter: a data: URL assignment records a 4-frame stack so the lit
 *     copies made by exportSprite (which have no file name) can be named by their builder.
 *   - per frame: performance.memory.usedJSHeapSize, the game events (hunter stage, tik, rope,
 *     player/hunter/ghost clip names), document.fonts.status.
 * Every frame with cast draw > 25 ms is printed with: t, cast ms, drawImage total ms / count,
 * the slow drawImage calls, the first-drawn images (named), heap delta, event changes. Then an
 * attribution table: first-draw decode / slow re-draw of a known image / GC / other.
 *
 * Diagnostic only; touches no game file. Own server on 5189, killed in finally. */
import { spawn, execSync } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import puppeteer from 'puppeteer-core';

const HERE = dirname(fileURLToPath(import.meta.url));
const GAME = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man';   // GAME_DIR: serve another checkout (an A/B against a scratchpad copy)
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = Number(process.env.PORT_XL || 5189);
const OUT = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/perf-s45-20260913/verify-perf/spike';
mkdirSync(OUT, { recursive: true });

const args = process.argv.slice(2);
const flag = (n, d) => { const i = args.indexOf(n); return i >= 0 ? (args[i + 1] !== undefined && !args[i + 1].startsWith('--') ? args[i + 1] : true) : d; };
const CAST = flag('--cast', 's41');
const DISPOFF = flag('--disp', '') === 'off';
const LOADS = Number(flag('--loads', 2));
const MS = Number(flag('--ms', 40000));
const RATE = Number(flag('--rate', 4));
const TAG = flag('--tag', 'run');
const EXTRA_Q = flag('--q', '');   // extra query, e.g. touch=off
const SPIKE_MS = 25;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const r2 = (v) => Math.round(v * 100) / 100;
const cellName = `desktop-${RATE}x-${CAST}${DISPOFF ? '-dispoff' : ''}`;

/* ── server hygiene ─────────────────────────────────────────────────────────────────────────── */
function listeningPids(port) {
  let out = ''; try { out = execSync('netstat -ano', { encoding: 'utf8' }); } catch (e) { return []; }
  const pids = new Set();
  for (const line of out.split(/\r?\n/)) { if (!/LISTENING/.test(line) || !new RegExp(`:${port}\\s`).test(line)) continue; const pid = line.trim().split(/\s+/).pop(); if (/^\d+$/.test(pid)) pids.add(Number(pid)); }
  return [...pids];
}
function cmdline(pid) { try { return execSync(`powershell -NoProfile -Command "(Get-CimInstance Win32_Process -Filter \\"ProcessId=${pid}\\").CommandLine"`, { encoding: 'utf8' }).trim(); } catch (e) { return ''; } }
function normalisePathText(v) { return String(v).replace(/\\/g, '/').replace(/\/{2,}/g, '/').toLowerCase(); }
function commandTokens(commandLine) {
  return (String(commandLine).match(/"[^"]*"|'[^']*'|\S+/g) || [])
    .map((token) => normalisePathText(token.replace(/^(["'])|(["'])$/g, '')));
}
function serverCommandOwned(commandLine, gameDir = GAME, port = PORT) {
  const tokens = commandTokens(commandLine);
  const serve = normalisePathText(resolve(gameDir, 'serve.mjs'));
  return tokens.includes(serve) && tokens.includes(String(port));
}
async function startServer() {
  for (const pid of listeningPids(PORT)) {
    const cl = cmdline(pid);
    if (serverCommandOwned(cl)) { console.log(`hygiene: killing stale serve.mjs pid ${pid}`); try { process.kill(pid); } catch (e) { /* gone */ } await sleep(400); }
    else throw new Error(`port ${PORT} held by pid ${pid} which is NOT this folder's absolute serve.mjs (${cl})`);
  }
  const srv = spawn(process.execPath, [resolve(GAME, 'serve.mjs'), String(PORT)], { cwd: GAME, stdio: 'ignore' });   // absolute path: the hygiene check reads it back from the command line
  for (let i = 0; i < 50; i++) { try { const r = await fetch(`http://127.0.0.1:${PORT}/boardxl.html`); if (r.ok) return srv; } catch (e) { /* not yet */ } await sleep(100); }
  throw new Error('serve.mjs did not come up on ' + PORT);
}
function hygieneSelfTest() {
  const own = `node "${resolve(GAME, 'serve.mjs')}" ${PORT}`;
  if (!serverCommandOwned(own)) throw new Error('absolute owned server was refused');
  const foreign = resolve('C:/tmp/another-project/swoobah-man');
  const command = `node "${resolve(foreign, 'serve.mjs')}" ${PORT}`;
  if (serverCommandOwned(command)) throw new Error('same-basename foreign server was accepted');
  console.log('self-test: absolute owned server -> accepted; same-basename different-dir pid -> refused');
}
if (args.includes('--self-test')) { hygieneSelfTest(); process.exit(0); }

/* ── in-page: the hooks, installed before any game script ──────────────────────────────────── */
function installHooks() {
  const H = window.__sh = { inFrame: false, imgId: new WeakMap(), nextId: 1, meta: {}, firstDrawn: new WeakSet(), decoded: new WeakSet(), decodeCalls: 0, frame: null };
  H.reset = function () { H.frame = { di: 0, diMs: 0, slow: [], firsts: [], dec: 0 }; };
  H.reset();
  const idOf = function (img) {
    let id = H.imgId.get(img);
    if (!id) { id = H.nextId++; H.imgId.set(img, id); H.meta[id] = { w: 0, h: 0, src: '', stack: '' }; }
    const m = H.meta[id];
    if (!m.w && img.naturalWidth) { m.w = img.naturalWidth; m.h = img.naturalHeight; }
    if (!m.src) { const s = img.getAttribute('src') || ''; if (s) m.src = s.startsWith('data:') ? 'data:' + s.length : s.replace(/^https?:\/\/[^/]+\//, ''); }
    return id;
  };
  const P2 = CanvasRenderingContext2D.prototype, oDI = P2.drawImage;
  H.preFirsts = [];   // first draws OUTSIDE a rAF callback (the loading paints, i.e. the S45 warm), with their wall time
  P2.drawImage = function (img) {
    if (!H.inFrame) {
      if (img instanceof HTMLImageElement && !H.firstDrawn.has(img)) {
        H.firstDrawn.add(img);
        const a0 = performance.now(); const r0 = oDI.apply(this, arguments); const ms0 = performance.now() - a0;
        H.preFirsts.push([idOf(img), Math.round(ms0 * 100) / 100, Math.round(a0), arguments.length >= 9 ? arguments[5] + ',' + arguments[6] + ' ' + arguments[7] + 'x' + arguments[8] : 'full', this.canvas && !this.canvas.parentNode ? 1 : 0]);
        return r0;
      }
      return oDI.apply(this, arguments);
    }
    const a = performance.now(); const r = oDI.apply(this, arguments); const ms = performance.now() - a;
    const f = H.frame; f.di++; f.diMs += ms;
    const off = this.canvas && !this.canvas.parentNode ? 1 : 0;
    const sub = arguments.length >= 9 ? arguments[1] + ',' + arguments[2] + ' ' + arguments[3] + 'x' + arguments[4] : (arguments.length === 5 ? 'full->' + Math.round(arguments[3]) + 'x' + Math.round(arguments[4]) : 'full');
    let lbl;
    if (img instanceof HTMLImageElement) {
      const id = idOf(img); lbl = 'img#' + id;
      if (!H.firstDrawn.has(img)) { H.firstDrawn.add(img); f.firsts.push([id, Math.round(ms * 100) / 100, img.complete ? 1 : 0, H.decoded.has(img) ? 1 : 0, sub, off]); }
    } else if (img instanceof HTMLCanvasElement) { lbl = 'canvas ' + img.width + 'x' + img.height; if (img.width * img.height >= 500000) { H.bigCanvasDraws++; H.bigCanvasBytes += img.width * img.height * 4; } }
    else if (typeof ImageBitmap !== 'undefined' && img instanceof ImageBitmap) { lbl = 'bitmap ' + img.width + 'x' + img.height; H.noteBitmap(img); }
    else lbl = (img && img.constructor && img.constructor.name) || 'src';
    if (ms > 2) f.slow.push([lbl, Math.round(ms * 100) / 100, sub, off]);
    return r;
  };
  /* every OTHER 2D op, timed: the deferred raster of a canvas flushes wherever Chrome decides (the op
   * count limit, a readback, a gradient...), so a decode paid at the flush lands in some other op than
   * the drawImage that queued the image — this names that op. */
  for (const name of Object.getOwnPropertyNames(P2)) {
    if (name === 'drawImage' || name === 'constructor') continue;
    let dsc; try { dsc = Object.getOwnPropertyDescriptor(P2, name); } catch (e) { continue; }
    if (!dsc || typeof dsc.value !== 'function') continue;
    const orig = dsc.value;
    P2[name] = function () {
      if (!H.inFrame) return orig.apply(this, arguments);
      const a = performance.now(); const r = orig.apply(this, arguments); const ms = performance.now() - a;
      if (ms > 2) H.frame.slow.push(['op:' + name, Math.round(ms * 100) / 100, '', this.canvas && !this.canvas.parentNode ? 1 : 0]);
      return r;
    };
  }
  H.bigCanvasDraws = 0; H.bigCanvasBytes = 0;
  H.bmpCreated = 0; H.bmpDrawn = new WeakSet(); H.bmpFirstBytes = 0; H.bmpFirstCount = 0;
  const oCIB = window.createImageBitmap;
  window.createImageBitmap = function () { H.bmpCreated++; return oCIB.apply(this, arguments); };
  H.noteBitmap = function (bm) { if (!H.bmpDrawn.has(bm)) { H.bmpDrawn.add(bm); H.bmpFirstCount++; H.bmpFirstBytes += bm.width * bm.height * 4; } };
  const oDec = HTMLImageElement.prototype.decode;
  HTMLImageElement.prototype.decode = function () {
    H.decodeCalls++; if (H.frame) H.frame.dec++;
    const self = this; const p = oDec.apply(this, arguments);
    p.then(function () { H.decoded.add(self); }, function () {});
    return p;
  };
  const d = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
  Object.defineProperty(HTMLImageElement.prototype, 'src', {
    configurable: true, enumerable: d.enumerable, get: d.get,
    set: function (v) {
      if (typeof v === 'string' && v.startsWith('data:')) {
        const id = idOf(this);
        H.meta[id].src = 'data:' + v.length;
        H.meta[id].stack = (new Error().stack || '').split('\n').slice(2, 7).map(function (s) { return s.trim().replace(/^at /, '').replace(/\s*\(.*\)$/, '').replace(/^async /, ''); }).join(' < ');
      }
      return d.set.call(this, v);
    },
  });
}

function installCollector(cap) {
  const P = window.SwoobahXLPlay, B = window.SwoobahBoardXL, H = window.__sh;
  const S = window.__s45 = { cap, n: 0, armed: false, now: new Float64Array(cap), ts: new Float64Array(cap), our: new Float64Array(cap),
    upd: new Float64Array(cap), bdraw: new Float64Array(cap), pdraw: new Float64Array(cap), heap: new Float64Array(cap), di: new Float64Array(cap), diMs: new Float64Array(cap), dec: new Float64Array(cap),
    ev: [], detail: {}, dropped: 0 };
  let cUpd = 0, cB = 0, cP = 0;
  const oU = P.update, oD = P.draw, oB = B.draw;
  P.update = function () { const a = performance.now(); const r = oU.apply(this, arguments); cUpd += performance.now() - a; return r; };
  P.draw = function () { const a = performance.now(); const r = oD.apply(this, arguments); cP += performance.now() - a; return r; };
  B.draw = function () { const a = performance.now(); const r = oB.apply(this, arguments); cB += performance.now() - a; return r; };
  const clipName = function (c) { return c ? (typeof c === 'string' ? c : (c.clip || '?')) : '-'; };
  const snap = function () {
    try {
      const p = P.__play();
      return [P.roundRunning() ? 1 : 0, p.hunter ? p.hunter.stage : '-', p.tik ? (p.tik.strikeAtMs === null ? 'chase' + p.tik.ghost : 'strike' + p.tik.ghost) : '-',
        p.ropeCell ? 1 : 0, clipName(P.__playerClip()), clipName(P.__hunterClip()),
        p.ghosts ? [0, 1, 2, 3].map(function (i) { return clipName(P.__ghostClip(i)); }).join('/') : '-', document.fonts.status].join('|');
    } catch (e) { return 'err:' + e.message; }
  };
  const oRAF = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = function (cb) {
    return oRAF(function (ts) {
      const a = performance.now(); cUpd = cB = cP = 0;
      H.reset(); H.inFrame = true;
      cb(ts);
      H.inFrame = false;
      const b = performance.now();
      if (S.armed) {
        if (S.n < S.cap) {
          const i = S.n++; S.now[i] = a; S.ts[i] = ts; S.our[i] = b - a; S.upd[i] = cUpd; S.bdraw[i] = cB; S.pdraw[i] = cP;
          S.heap[i] = performance.memory ? performance.memory.usedJSHeapSize : -1;
          const f = H.frame; S.di[i] = f.di; S.diMs[i] = f.diMs; S.dec[i] = f.dec;
          S.ev.push(snap());
          if (cP > 25 || f.firsts.length || f.slow.length) S.detail[i] = { firsts: f.firsts, slow: f.slow.sort(function (x, y) { return y[1] - x[1]; }).slice(0, 6) };
        } else S.dropped++;
      }
    });
  };
  S.arm = function () { S.n = 0; S.armed = true; S.t0 = performance.now(); };
  S.disarm = function () { S.armed = false; };
  S.dump = function () {
    const n = S.n, o = {};
    for (const k of ['now', 'ts', 'our', 'upd', 'bdraw', 'pdraw', 'heap', 'di', 'diMs', 'dec']) o[k] = Array.from(S[k].subarray(0, n));
    o.ev = S.ev; o.detail = S.detail; o.n = n; o.dropped = S.dropped; o.meta = H.meta; o.decodeCalls = H.decodeCalls; o.preFirsts = H.preFirsts;
    return o;
  };
  return true;
}
function installPolicy(seed, intervalMs) {
  const P = window.SwoobahXLPlay;
  const NAMES = ['right', 'down', 'left', 'up'], VECS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  let s = seed >>> 0; const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const st = window.__s45policy = { restarts: 0, wants: 0, starting: false, roundEnds: [], roundStarts: [] };
  let lastCell = '', wasRunning = false;
  st.timer = setInterval(function () {
    const p = P.__play();
    const running = P.roundRunning();
    if (running && !wasRunning) st.roundStarts.push(performance.now());
    wasRunning = running;
    if (!running) {
      if (!st.starting) { st.starting = true; st.restarts++; st.roundEnds.push(performance.now()); Promise.resolve(P.startRound()).then(() => { st.starting = false; }, () => { st.starting = false; }); }
      return;
    }
    const here = p.col + ',' + p.row, onSquare = p.prog === 0 || p.prog < 0.12;
    if (!p.dir || p.stalled || (onSquare && here !== lastCell)) {
      lastCell = here;
      const cur = p.dir ? VECS.findIndex((v) => v[0] === p.dir[0] && v[1] === p.dir[1]) : -1;
      let pick = NAMES[Math.floor(rnd() * 4)];
      for (let k = 0; k < 3 && cur >= 0 && !p.stalled && pick === NAMES[(cur + 2) % 4]; k++) pick = NAMES[Math.floor(rnd() * 4)];
      P.setWant(pick); st.wants++;
    }
  }, intervalMs);
  return true;
}
function busyLoopMs(N) { const a = performance.now(); let x = 0; for (let i = 0; i < N; i++) x += Math.sqrt(i * 0.5) * 1e-9; return { ms: performance.now() - a, x }; }

/* ── one page load = one cold decode cache ─────────────────────────────────────────────────── */
async function oneLoad(browser, li) {
  const page = await browser.newPage();
  await page.setViewport({ width: 1600, height: 900, deviceScaleFactor: 1 });
  const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 200)); });
  const cdp = await page.createCDPSession();
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  const t1 = await page.evaluate(busyLoopMs, 2.4e7);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: RATE });
  await sleep(100);
  const tr = await page.evaluate(busyLoopMs, 2.4e7);
  const throttle = r2(tr.ms / t1.ms);
  await page.evaluateOnNewDocument(installHooks);
  const q = `cast=${CAST}${DISPOFF ? '&disp=off' : ''}${EXTRA_Q ? '&' + EXTRA_Q : ''}`;
  await page.goto(`http://127.0.0.1:${PORT}/boardxl.html?${q}`, { waitUntil: 'load' });
  await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 60000 });
  await page.waitForFunction('window.SwoobahBoardXL.pelletsReady()', { timeout: 60000 });
  await page.waitForFunction('window.SwoobahXLPlay.__artReady().all', { timeout: 120000 });
  await page.waitForFunction('window.SwoobahXLPlay.__warmReady().ghosts > 0', { timeout: 60000 });
  if (CAST === 's41') await page.waitForFunction('window.SwoobahXLPlay.__castS41().ready', { timeout: 120000 });
  await sleep(600);
  const readyAt = await page.evaluate('({ready: window.SwoobahXLPlay.__artReady(), warm: window.SwoobahXLPlay.__warmReady(), decodeCalls: window.__sh.decodeCalls, images: window.__sh.nextId - 1, preFirsts: window.__sh.preFirsts.length})');
  await page.evaluate(installCollector, 8192);
  await page.evaluate('window.__s45.arm()');
  await page.evaluate('window.SwoobahXLPlay.startRound()');
  await page.waitForFunction('window.SwoobahXLPlay.roundRunning()', { timeout: 15000 });
  const roundT0 = await page.evaluate('performance.now()');
  await page.evaluate(installPolicy, 20260910 + li, 150);
  await sleep(MS);
  await page.evaluate('window.__s45.disarm(); clearInterval(window.__s45policy.timer);');
  const raw = await page.evaluate('window.__s45.dump()');
  const pol = await page.evaluate('({restarts: window.__s45policy.restarts, roundEnds: window.__s45policy.roundEnds, roundStarts: window.__s45policy.roundStarts})');
  const layer = await page.evaluate('({bmpCreated: window.__sh.bmpCreated, bmpFirstCount: window.__sh.bmpFirstCount, bmpFirstMb: Math.round(window.__sh.bmpFirstBytes / 1048576 * 10) / 10, bigCanvasDraws: window.__sh.bigCanvasDraws, bigCanvasMb: Math.round(window.__sh.bigCanvasBytes / 1048576 * 10) / 10, frames: window.__s45.n})');
  const touch = await page.evaluate('window.SwoobahXLPlay.__artReady().touch || null');
  await page.close();
  return { throttle, readyAt, roundT0, raw, pol, errs, layer, touch };
}

/* ── analysis ──────────────────────────────────────────────────────────────────────────────── */
function nameOf(meta, id) {
  const m = meta[id]; if (!m) return 'img#' + id;
  return `img#${id} ${m.w}x${m.h} ${m.src}${m.stack ? ' [' + m.stack + ']' : ''}`;
}
function evDiff(a, b) {
  if (!a || a === b) return '';
  const A = a.split('|'), Bv = b.split('|'), K = ['run', 'hunter', 'tik', 'rope', 'playerClip', 'hunterClip', 'ghostClips', 'fonts'];
  const out = [];
  for (let i = 0; i < K.length; i++) if (A[i] !== Bv[i]) out.push(`${K[i]}:${A[i]}->${Bv[i]}`);
  return out.join(' ');
}
function analyse(load, li) {
  const { raw, roundT0, pol } = load;
  const rows = [], attribution = { firstDraw: 0, slowRedraw: 0, gc: 0, other: 0, total: 0 };
  const seenImages = {};
  for (let i = 1; i < raw.n; i++) {
    const cast = raw.pdraw[i];
    if (cast <= SPIKE_MS) continue;
    attribution.total++;
    const t = Math.round(raw.now[i] - roundT0);
    const det = raw.detail[i] || { firsts: [], slow: [] };
    const firstMs = det.firsts.reduce((s, f) => s + f[1], 0);
    const slowKnownMs = det.slow.filter((s) => !det.firsts.some((f) => 'img#' + f[0] === s[0])).reduce((s, x) => s + x[1], 0);
    const heapD = raw.heap[i] >= 0 && raw.heap[i - 1] >= 0 ? (raw.heap[i] - raw.heap[i - 1]) / 1048576 : NaN;
    let cause;
    if (firstMs >= cast * 0.5) cause = 'FIRST-DRAW';
    else if (slowKnownMs >= cast * 0.5) cause = 'SLOW-REDRAW';
    else if (heapD < -2) cause = 'GC?';
    else cause = 'OTHER';
    attribution[cause === 'FIRST-DRAW' ? 'firstDraw' : cause === 'SLOW-REDRAW' ? 'slowRedraw' : cause === 'GC?' ? 'gc' : 'other']++;
    const firsts = det.firsts.map((f) => { seenImages[f[0]] = 1; return `${nameOf(raw.meta, f[0])} ${f[1]}ms complete=${f[2]} decoded=${f[3]} at ${f[4]}${f[5] ? ' OFFSCREEN' : ''}`; });
    const slow = det.slow.map((s) => `${s[0]} ${s[1]}ms ${s[2]}${s[3] ? ' OFF' : ''}`);
    rows.push({ t, cast: r2(cast), our: r2(raw.our[i]), board: r2(raw.bdraw[i]), diMs: r2(raw.diMs[i]), di: raw.di[i], firstMs: r2(firstMs), slowKnownMs: r2(slowKnownMs), heapDeltaMb: r2(heapD), cause, firsts, slow, ev: raw.ev[i], evChange: evDiff(raw.ev[i - 1], raw.ev[i]) });
  }
  /* every first-drawn image inside the measured window, spike or not — the population the fix must cover */
  const allFirsts = [];
  for (const k in raw.detail) for (const f of raw.detail[k].firsts) allFirsts.push({ t: Math.round(raw.now[k] - roundT0), id: f[0], ms: f[1], cast: r2(raw.pdraw[k]), name: nameOf(raw.meta, f[0]), decoded: f[3], off: f[5] });
  const d = []; for (let i = 1; i < raw.n; i++) { const dt = raw.ts[i] - raw.ts[i - 1]; if (dt < 250) d.push(dt); }
  const s = d.slice().sort((a, b) => a - b);
  const castMax = Math.max(...Array.from(raw.pdraw));
  return { load: li, throttle: load.throttle, frames: d.length, p95: r2(s[Math.floor(s.length * 0.95)]), over25: d.filter((x) => x > 25).length, castMax: r2(castMax),
    rounds: { started: pol.roundStarts.length + 1, ends: pol.roundEnds.map((x) => Math.round(x - roundT0)) }, decodeCallsBeforeRound: load.readyAt.decodeCalls, imagesBeforeRound: load.readyAt.images,
    attribution, spikes: rows, allFirsts, errs: load.errs, layer: load.layer, touch: load.touch };
}

/* ── main ──────────────────────────────────────────────────────────────────────────────────── */
let server = null, browser = null;
const out = { cell: cellName, tag: TAG, when: new Date().toISOString(), loads: [] };
try {
  server = await startServer();
  browser = await puppeteer.launch({ executablePath: CHROME, headless: false, args: ['--window-size=1616,1020', '--force-color-profile=srgb', '--disable-lcd-text'], defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 } });
  for (let li = 0; li < LOADS; li++) {
    const load = await oneLoad(browser, li);
    const an = analyse(load, li);
    out.loads.push(an);
    console.log(`\n=== ${cellName} [${TAG}] load ${li}: throttle x${an.throttle} · frames ${an.frames} P95 ${an.p95} >25 ${an.over25} · cast max ${an.castMax} ms · rounds started ${an.rounds.started} (ends at ${an.rounds.ends.join(',')} ms) · images before round ${an.imagesBeforeRound}, decode() calls ${an.decodeCallsBeforeRound}`);
    console.log(`attribution of cast frames > ${SPIKE_MS} ms: ${JSON.stringify(an.attribution)}`);
    const L = an.layer; console.log(`  layer traffic over ${L.frames} collected frames: createImageBitmap ${L.bmpCreated}, distinct bitmaps first-drawn ${L.bmpFirstCount} = ${L.bmpFirstMb} MB uploaded = ${(L.bmpFirstMb / L.frames * 100).toFixed(1)} MB per 100 frames; big canvas-source draws (>=0.5 Mpx, in-frame) ${L.bigCanvasDraws} = ${L.bigCanvasMb} MB = ${(L.bigCanvasMb / L.frames * 100).toFixed(1)} MB per 100 frames; touch ${JSON.stringify(an.touch)}`);
    const pf = load.raw.preFirsts || [], big = pf.filter((p) => { const m = load.raw.meta[p[0]]; return m && m.w * m.h >= 1536 * 1280; });
    console.log(`  warm (first draws outside rAF): ${pf.length} images, on-screen ${pf.filter((p) => !p[4]).length}, offscreen ${pf.filter((p) => p[4]).length}; artReady.warmed=${load.readyAt.ready.warmed} warmHot=${load.readyAt.ready.warmHot}; rope-sized: ${big.map((p) => 'img#' + p[0] + '@' + (p[2] - Math.round(load.roundT0)) + 'ms ' + p[1] + 'ms ' + p[3] + (p[4] ? ' OFF' : '')).join(' ; ')}`);
    for (const r of an.spikes) {
      console.log(`  t=${r.t} cast ${r.cast} ms (our ${r.our}, board ${r.board}) drawImage ${r.diMs} ms/${r.di} calls · firstDraw ${r.firstMs} ms · slowKnown ${r.slowKnownMs} ms · heap ${r.heapDeltaMb} MB · ${r.cause}${r.evChange ? ' · EVENT ' + r.evChange : ''}`);
      for (const f of r.firsts) console.log(`      first: ${f}`);
      for (const s of r.slow.slice(0, 3)) console.log(`      slow:  ${s}`);
    }
    if (an.errs.length) console.log('  page errors: ' + an.errs.slice(0, 5).join(' | '));
  }
} finally {
  if (browser) await browser.close().catch(() => {});
  if (server) server.kill();
}
const file = resolve(OUT, `${cellName}-${TAG}.json`);
writeFileSync(file, JSON.stringify(out, null, 1));
console.log('\nwrote ' + file);
