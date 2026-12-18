/* S45 · STEP 1 — THE FRAME-TIME HISTOGRAM OF 10 s OF PLAY (Tim: "eerst meten, dan bakken").
 *
 *   node tools/s45/histogram.mjs --cell desktop-4x-s41 [--rep 1]      # one cell, one repeat
 *   node tools/s45/histogram.mjs --cell phone-1x-s41-dispoff --rep 2
 *   node tools/s45/histogram.mjs --matrix [--reps 2] [--only 4x]       # the 12 cells x reps
 *   node tools/s45/histogram.mjs --summary                             # rebuild SUMMARY.md from the JSONs
 *   node tools/s45/histogram.mjs --profile desktop-4x-s38 [--rep 1]    # step 7: per-layer A/B + CPU profile
 *
 * cell = <desktop|phone>-<1x|4x>-<s38|s41>[-dispoff]
 *
 * WHAT IS MEASURED (every number is labelled by this in the JSON):
 *   rafDeltaMs   — performance.now() at the start of one requestAnimationFrame callback minus the
 *                  same at the previous one. This is the FRAME TIME Tim asked for: the real pacing of
 *                  the page's own rAF loop (boardxl.html tick) in a headed Chrome under CDP CPU throttle.
 *   ourMs        — wall time spent INSIDE the rAF callback (update + paint + hud), measured by
 *                  wrapping window.requestAnimationFrame from the page at runtime. Split further into
 *                  updateMs / boardDrawMs / castDrawMs by wrapping SwoobahXLPlay.update,
 *                  SwoobahBoardXL.draw and SwoobahXLPlay.draw (the three references the page's own
 *                  paint() calls). renderHud() is page-internal and lands in the remainder.
 *   warmup       — the first 1000 ms after the round is running (s41 builds its display cache lazily
 *                  in the first paints; VERDICT-2 §6 #5). Reported separately, never in the histogram.
 *   loopPause    — a delta > 250 ms is listed and excluded from the percentile histogram, but it
 *                  FAILS the run unless a collector lifecycle event covers it. This collector does
 *                  not record document.hidden/live() transitions yet, so every such gap is a FAIL.
 *   throttleCheck— a fixed-work busy loop timed at rate 1 and at the requested rate, on about:blank
 *                  BEFORE navigation and again in the game page at the end. ratio < 2.5 on a 4x cell
 *                  marks the run INVALID.
 *
 * NO game file is touched. No per-frame page.evaluate: the collector is one injected script that
 * writes into preallocated Float64Arrays and is read out once at the end. The clock is not pinned,
 * the game is not stepped manually — this is the real rAF loop and a real round.
 */
import { writeFileSync, readFileSync, mkdirSync, readdirSync, existsSync, lstatSync, renameSync } from 'node:fs';
import { spawn, execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import puppeteer from 'puppeteer-core';

const HERE = dirname(fileURLToPath(import.meta.url));
const GAME = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = Number(process.env.PORT_XL || 5188);
const OUT = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/perf-s45-20260913/verify-perf/matrix';
const WARMUP_MS = 1000;
const MEASURE_MS = 10000;
const GATE_MS = 16.7;
const PAUSE_MS = 250;
const SEED = 20260910;

const args = process.argv.slice(2);
const flag = (n, d) => { const i = args.indexOf(n); return i >= 0 ? (args[i + 1] !== undefined && !args[i + 1].startsWith('--') ? args[i + 1] : true) : d; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const r2 = (v) => Math.round(v * 100) / 100;
mkdirSync(OUT, { recursive: true });

const CELLS = [];
for (const plat of ['desktop', 'phone']) for (const thr of ['1x', '4x']) for (const cast of ['s38', 's41']) {
  CELLS.push(`${plat}-${thr}-${cast}`);
  if (cast === 's41') CELLS.push(`${plat}-${thr}-${cast}-dispoff`);
}

function parseCell(cell) {
  const m = /^(desktop|phone)-(1x|4x)-(s38|s41)(-dispoff)?$/.exec(cell);
  if (!m) throw new Error('bad cell ' + cell + ' — expected <desktop|phone>-<1x|4x>-<s38|s41>[-dispoff]');
  if (m[4] && m[3] !== 's41') throw new Error('dispoff only exists on s41');
  return { cell, phone: m[1] === 'phone', rate: m[2] === '4x' ? 4 : 1, cast: m[3], dispoff: !!m[4] };
}

/* ── server hygiene (DEV-SERVER HYGIENE LAW) ──────────────────────────────────────────────── */
function listeningPids(port) {
  let out = '';
  try { out = execSync('netstat -ano', { encoding: 'utf8' }); } catch (e) { return []; }
  const pids = new Set();
  for (const line of out.split(/\r?\n/)) {
    if (!/LISTENING/.test(line)) continue;
    if (!new RegExp(`:${port}\\s`).test(line)) continue;
    const pid = line.trim().split(/\s+/).pop();
    if (/^\d+$/.test(pid)) pids.add(Number(pid));
  }
  return [...pids];
}
function cmdline(pid) {
  try {
    return execSync(`powershell -NoProfile -Command "(Get-CimInstance Win32_Process -Filter \\"ProcessId=${pid}\\").CommandLine"`, { encoding: 'utf8' }).trim();
  } catch (e) { return ''; }
}
function chromeCount() {
  try { return (execSync('tasklist', { encoding: 'utf8' }).match(/^chrome\.exe/gm) || []).length; } catch (e) { return -1; }
}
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
    if (serverCommandOwned(cl)) { console.log(`hygiene: killing stale serve.mjs pid ${pid} (${cl})`); try { process.kill(pid); } catch (e) { /* gone */ } await sleep(400); }
    else throw new Error(`port ${PORT} is held by pid ${pid} which is NOT this folder's absolute serve.mjs (${cl}); refusing to kill it`);
  }
  const srv = spawn(process.execPath, [resolve(GAME, 'serve.mjs'), String(PORT)], { cwd: GAME, stdio: ['ignore', 'pipe', 'pipe'] });
  srv.stdout.on('data', (d) => process.stdout.write('[serve] ' + d));
  srv.stderr.on('data', (d) => process.stdout.write('[serve!] ' + d));
  for (let i = 0; i < 50; i++) {
    try { const r = await fetch(`http://127.0.0.1:${PORT}/boardxl.html`); if (r.ok) return srv; } catch (e) { /* not yet */ }
    await sleep(100);
  }
  throw new Error('serve.mjs did not come up on ' + PORT);
}

/* ── the in-page pieces (functions serialised into the page; no per-frame round trip) ───── */
const BUSY_N = 2.4e7;   // ~50 ms at rate 1 on this machine (13 ms at 6e6)
function busyLoopMs(N) {
  const a = performance.now(); let x = 0;
  for (let i = 0; i < N; i++) x += Math.sqrt(i * 0.5) * 1e-9;
  const b = performance.now();
  return { ms: b - a, x };
}

/* the display's own refresh: median rAF delta of an idle about:blank page at rate 1 — the 16.7 ms
 * gate is a 60 Hz budget and this machine's monitor may be faster; the number says what a
 * 7 ms bin means */
function displayHzProbe(frames) {
  return new Promise((res) => {
    const d = []; let last = 0;
    function f(ts) { if (last) d.push(ts - last); last = ts; if (d.length < frames) requestAnimationFrame(f); else { d.sort((a, b) => a - b); res({ medianDeltaMs: d[d.length >> 1], hz: Math.round(1000 / d[d.length >> 1]) }); } }
    requestAnimationFrame(f);
  });
}

function installCollector(cap) {
  const P = window.SwoobahXLPlay, B = window.SwoobahBoardXL;
  const S = window.__s45 = {
    cap, n: 0, armed: false,
    now: new Float64Array(cap), ts: new Float64Array(cap), our: new Float64Array(cap),
    upd: new Float64Array(cap), bdraw: new Float64Array(cap), pdraw: new Float64Array(cap),
    dropped: 0,
  };
  let cUpd = 0, cB = 0, cP = 0;
  const oU = P.update, oD = P.draw, oB = B.draw;
  P.update = function () { const a = performance.now(); const r = oU.apply(this, arguments); cUpd += performance.now() - a; return r; };
  P.draw = function () { const a = performance.now(); const r = oD.apply(this, arguments); cP += performance.now() - a; return r; };
  B.draw = function () { const a = performance.now(); const r = oB.apply(this, arguments); cB += performance.now() - a; return r; };
  const oRAF = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = function (cb) {
    return oRAF(function (ts) {
      const a = performance.now(); cUpd = cB = cP = 0;
      cb(ts);
      const b = performance.now();
      if (S.armed) {
        if (S.n < S.cap) { const i = S.n++; S.now[i] = a; S.ts[i] = ts; S.our[i] = b - a; S.upd[i] = cUpd; S.bdraw[i] = cB; S.pdraw[i] = cP; }
        else S.dropped++;
      }
    });
  };
  S.arm = function () { S.n = 0; S.armed = true; S.t0 = performance.now(); };
  S.disarm = function () { S.armed = false; };
  S.dump = function () {
    const n = S.n, o = {};
    for (const k of ['now', 'ts', 'our', 'upd', 'bdraw', 'pdraw']) o[k] = Array.from(S[k].subarray(0, n));
    o.n = n; o.dropped = S.dropped; o.t0 = S.t0; o.tDump = performance.now();
    return o;
  };
  return true;
}

/* the steering policy: a seeded LCG picks a lane at every stall / new square, the same script on
 * every run; restarts the round when it ends and counts the restarts */
function installPolicy(seed, intervalMs) {
  const P = window.SwoobahXLPlay;
  const NAMES = ['right', 'down', 'left', 'up'];
  const VECS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  let s = seed >>> 0;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const st = window.__s45policy = { restarts: 0, wants: 0, starting: false, roundEnds: [], log: [] };
  let lastCell = '';
  st.timer = setInterval(function () {
    const p = P.__play();
    if (!P.roundRunning()) {
      if (!st.starting) {
        st.starting = true; st.restarts++; st.roundEnds.push(performance.now());
        Promise.resolve(P.startRound()).then(() => { st.starting = false; }, () => { st.starting = false; });
      }
      return;
    }
    const here = p.col + ',' + p.row;
    const onSquare = p.prog === 0 || p.prog < 0.12;
    if (!p.dir || p.stalled || (onSquare && here !== lastCell)) {
      lastCell = here;
      const cur = p.dir ? VECS.findIndex((v) => v[0] === p.dir[0] && v[1] === p.dir[1]) : -1;
      let pick = NAMES[Math.floor(rnd() * 4)];
      for (let k = 0; k < 3 && cur >= 0 && !p.stalled && pick === NAMES[(cur + 2) % 4]; k++) pick = NAMES[Math.floor(rnd() * 4)];
      P.setWant(pick); st.wants++;
      if (st.log.length < 400) st.log.push([Math.round(performance.now()), p.col, p.row, pick]);
    }
  }, intervalMs);
  return true;
}

function drawHistogramPng(title, bins, tail, statsLine, unit) {
  const W = 960, H = 440, L = 60, T = 60, R = 30, Bm = 60;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  g.fillStyle = '#111'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#eee'; g.font = '15px monospace'; g.fillText(title, L, 26);
  g.font = '12px monospace'; g.fillStyle = '#bbb'; g.fillText(statsLine, L, 46);
  const all = bins.concat([tail]); const mx = Math.max(1, ...all);
  const n = all.length, bw = (W - L - R) / n;
  for (let i = 0; i < n; i++) {
    const h = Math.round((H - T - Bm) * all[i] / mx);
    const x = L + i * bw;
    g.fillStyle = i === n - 1 ? '#e0554b' : (i > 16 ? '#e6a23c' : '#4bc0c8');
    g.fillRect(x + 1, H - Bm - h, bw - 2, h);
    if (i % 5 === 0 || i === n - 1) { g.fillStyle = '#999'; g.fillText(i === n - 1 ? '>40' : String(i), x, H - Bm + 16); }
  }
  const gx = L + 16.7 * bw; g.strokeStyle = '#ff4'; g.setLineDash([4, 4]); g.beginPath(); g.moveTo(gx, T - 10); g.lineTo(gx, H - Bm); g.stroke();
  g.setLineDash([]); g.fillStyle = '#ff4'; g.fillText('16.7 ms gate', gx + 4, T);
  g.fillStyle = '#999'; g.fillText(unit + ' (1 ms bins, last bin = tail >= 40 ms)', L, H - 16);
  g.fillText('frames (tallest bin ' + mx + ')', 4, T - 4);
  return cv.toDataURL('image/png');
}

/* ── stats ───────────────────────────────────────────────────────────────────────────────── */
function q(sorted, p) { if (!sorted.length) return NaN; const i = Math.min(sorted.length - 1, Math.max(0, Math.ceil(p * sorted.length) - 1)); return sorted[i]; }
function stats(arr) {
  const s = arr.slice().sort((a, b) => a - b); const n = s.length;
  const mean = n ? s.reduce((a, b) => a + b, 0) / n : NaN;
  return { n, mean: r2(mean), median: r2(q(s, 0.5)), p95: r2(q(s, 0.95)), p99: r2(q(s, 0.99)), max: r2(s[n - 1]), min: r2(s[0]),
    over16_7: s.filter((v) => v > GATE_MS).length, over33_4: s.filter((v) => v > 33.4).length };
}
function histo(arr) { const bins = new Array(40).fill(0); let tail = 0; for (const v of arr) { if (v >= 40) tail++; else bins[Math.floor(v)]++; } return { bins, tail }; }
function displayCadence(refresh) {
  const periodMs = Number(refresh && refresh.medianDeltaMs);
  const measured = Number.isFinite(periodMs) && periodMs > 0;
  return { measured, periodMs: measured ? periodMs : NaN,
    hz: measured ? r2(1000 / periodMs) : null,
    oneVsyncLimitMs: measured ? periodMs * 1.05 : GATE_MS };
}
function frameVerdict(p95, refresh, unattributedLongGaps = 0) {
  const cadence = displayCadence(refresh);
  const hz = cadence.hz ? cadence.hz + ' Hz' : 'display Hz unavailable';
  const oneVsync = r2(cadence.oneVsyncLimitMs);
  const limits = cadence.measured
    ? `limits: PASS <= ${GATE_MS} ms; PASS* <= ${oneVsync} ms`
    : `limit: PASS <= ${GATE_MS} ms; PASS* unavailable`;
  if (unattributedLongGaps > 0) return { verdict: 'FAIL', ...cadence,
    label: `FAIL (${hz}; ${limits}; ${unattributedLongGaps} unattributed gap${unattributedLongGaps === 1 ? '' : 's'} > ${PAUSE_MS} ms)` };
  if (!Number.isFinite(p95)) return { verdict: 'FAIL', ...cadence, label: `FAIL (${hz}; ${limits}; no finite FRAME P95)` };
  if (p95 <= GATE_MS) return { verdict: 'PASS', ...cadence, label: `PASS (${hz}; limit applied ${GATE_MS} ms)` };
  if (cadence.measured && p95 <= cadence.oneVsyncLimitMs) return { verdict: 'PASS*', ...cadence,
    label: `PASS* (${hz}; limit applied ${oneVsync} ms = measured period x 1.05)` };
  const limit = cadence.measured ? oneVsync : GATE_MS;
  return { verdict: 'FAIL', ...cadence, label: `FAIL (${hz}; limit applied ${limit} ms; P95 ${r2(p95)} ms)` };
}
function collectLongGaps(now, roundT0, tW, tEnd, tDump = tEnd) {
  const pauses = [];
  const phaseOf = (a, b) => a < tW && b >= tW ? 'warmup+measurement' : (a < tW ? 'warmup' : 'measurement');
  let hasAtOrBeforeStart = false, hasAfterEnd = false, firstAfterStart = NaN, lastAtOrBeforeEnd = NaN;
  for (const t of now) {
    if (t <= roundT0) hasAtOrBeforeStart = true;
    if (!Number.isFinite(firstAfterStart) && t >= roundT0) firstAfterStart = t;
    if (t <= tEnd) lastAtOrBeforeEnd = t;
    else hasAfterEnd = true;
  }
  if (!hasAtOrBeforeStart && Number.isFinite(firstAfterStart) && firstAfterStart - roundT0 > PAUSE_MS) {
    pauses.push({ atMs: r2(firstAfterStart - roundT0), gapMs: r2(firstAfterStart - roundT0), phase: phaseOf(roundT0, Math.min(firstAfterStart, tEnd)), lifecycleEvidence: 'not collected', boundary: 'leading' });
  }
  for (let i = 1; i < now.length; i++) {
    const a = now[i - 1], b = now[i], d = b - a;
    if (b < roundT0) continue;
    if (a > tEnd) break;
    if (d > PAUSE_MS && b > roundT0 && a < tEnd) {
      pauses.push({ atMs: r2(b - roundT0), gapMs: r2(d), phase: phaseOf(Math.max(a, roundT0), Math.min(b, tEnd)), lifecycleEvidence: 'not collected' });
    }
  }
  const observedEnd = Math.min(Number.isFinite(Number(tDump)) ? Number(tDump) : tEnd, tEnd);
  if (!hasAfterEnd && Number.isFinite(lastAtOrBeforeEnd) && observedEnd - lastAtOrBeforeEnd > PAUSE_MS) {
    pauses.push({ atMs: r2(observedEnd - roundT0), gapMs: r2(observedEnd - lastAtOrBeforeEnd), phase: phaseOf(Math.max(lastAtOrBeforeEnd, roundT0), observedEnd), lifecycleEvidence: 'not collected', boundary: 'trailing' });
  } else if (!now.length && observedEnd - roundT0 > PAUSE_MS) {
    pauses.push({ atMs: r2(observedEnd - roundT0), gapMs: r2(observedEnd - roundT0), phase: phaseOf(roundT0, observedEnd), lifecycleEvidence: 'not collected', boundary: 'whole-window' });
  }
  return pauses;
}
function runValidity(result) {
  const reasons = [];
  const rate = Number(result.cpuThrottleRate || 1);
  const beforeValue = result.throttleCheck && result.throttleCheck.ratio;
  const afterValue = result.throttleCheckAfter && result.throttleCheckAfter.ratioVsRate1Before;
  const before = typeof beforeValue === 'number' ? beforeValue : NaN;
  const after = typeof afterValue === 'number' ? afterValue : NaN;
  if (!Number.isFinite(before)) reasons.push('before-run throttle check missing');
  else if (rate > 1 && before < 2.5) reasons.push(`before-run throttle ratio ${before} < 2.5`);
  if (!Number.isFinite(after)) reasons.push('after-run throttle check missing');
  else if (rate > 1 && after < 2.5) reasons.push(`after-run throttle ratio ${after} < 2.5`);
  if (result.errors && result.errors.length) reasons.push(`${result.errors.length} page error${result.errors.length === 1 ? '' : 's'}`);
  const dropped = Number(result.measurement && result.measurement.collectorDropped || 0);
  if (dropped > 0) reasons.push(`collector dropped ${dropped} sample${dropped === 1 ? '' : 's'}`);
  return { valid: reasons.length === 0, reasons };
}
function missingRequestedRuns(byCell, cells, reps) {
  const missing = [];
  for (const cell of cells) for (let rep = 1; rep <= reps; rep++) {
    if (!(byCell[cell] || []).some((j) => Number(j.rep) === rep)) missing.push(`${cell}-r${rep}`);
  }
  return missing;
}
function matrixVerdict({ missing, invalid, fail, passStar }) {
  if (missing.length) return 'INCOMPLETE';
  if (invalid) return 'INVALID';
  if (fail) return 'FAIL';
  return passStar ? 'PASS*' : 'PASS';
}
function attemptTag(cell, rep) { return `${cell}-r${rep}`; }
function attemptTime(value, fallbackMs) {
  const ms = Date.parse(String(value || ''));
  return Number.isFinite(ms) ? ms : fallbackMs;
}
function inspectRegularFile(path) {
  const st = lstatSync(path);
  if (!st.isFile() || st.isSymbolicLink()) throw new Error(`refusing to replace unexpected attempt evidence ${path}`);
  readFileSync(path);
  return st;
}
function archiveAttemptFile(path, label) {
  const st = inspectRegularFile(path);
  const dir = resolve(OUT, 'attempts'); mkdirSync(dir, { recursive: true });
  const ext = String(label).endsWith('.FAILED.txt') ? '.FAILED.txt'
    : (String(label).endsWith('.STARTED.txt') ? '.STARTED.txt' : (String(label).endsWith('.json') ? '.json' : '.txt'));
  const safe = String(label).slice(0, -ext.length).replace(/[^a-zA-Z0-9_.-]+/g, '-');
  const stamp = new Date(st.mtimeMs).toISOString().replace(/[:.]/g, '-');
  let target = resolve(dir, `${safe}.superseded-${stamp}${ext}`);
  for (let n = 2; existsSync(target); n++) target = resolve(dir, `${safe}.superseded-${stamp}-${n}${ext}`);
  renameSync(path, target);
  return target;
}
function markerAttempt(path, file, kind) {
  const st = inspectRegularFile(path), text = readFileSync(path, 'utf8');
  const field = (name) => { const m = new RegExp(`^${name}=(.*)$`, 'm').exec(text); return m ? m[1].trim() : ''; };
  const m = /^(desktop|phone)-(1x|4x)-(s38|s41)(-dispoff)?-r(\d+)\.(FAILED|STARTED)\.txt$/.exec(file);
  return { kind, file, path, cell: m ? file.slice(0, file.lastIndexOf('-r')) : field('cell'), rep: m ? Number(m[5]) : Number(field('rep')),
    startedAt: field('startedAt'), failedAt: field('failedAt'), text, timeMs: attemptTime(field('startedAt'), st.mtimeMs) };
}
function resultShapeErrors(j, expectedCell, expectedRep) {
  const reasons = [];
  const finite = (v) => typeof v === 'number' && Number.isFinite(v);
  const needTimingStats = (v, name) => {
    if (!v || typeof v !== 'object') { reasons.push(`${name} missing`); return; }
    if (!Number.isInteger(v.n) || v.n <= 0) reasons.push(`${name}.n must be a positive integer`);
    const timing = ['min', 'mean', 'median', 'p95', 'p99', 'max'];
    for (const k of timing) {
      if (!finite(v[k])) reasons.push(`${name}.${k} missing/non-finite`);
      else if (v[k] < 0) reasons.push(`${name}.${k} must be >= 0`);
    }
    if (timing.every((k) => finite(v[k])) &&
        (v.min > v.median || v.median > v.p95 || v.p95 > v.p99 || v.p99 > v.max || v.mean < v.min || v.mean > v.max)) {
      reasons.push(`${name} percentile/order contradiction`);
    }
    for (const k of ['over16_7', 'over33_4']) {
      if (!Number.isInteger(v[k]) || v[k] < 0 || (Number.isInteger(v.n) && v[k] > v.n)) reasons.push(`${name}.${k} must be an integer in [0,n]`);
    }
    if (Number.isInteger(v.over16_7) && Number.isInteger(v.over33_4) && v.over33_4 > v.over16_7) {
      reasons.push(`${name} threshold-count order contradiction`);
    }
  };
  if (!j || typeof j !== 'object' || Array.isArray(j)) return ['root is not an object'];
  if (!Number.isFinite(Date.parse(String(j.startedAt || '')))) reasons.push('startedAt missing/invalid');
  if (j.cell !== expectedCell) reasons.push(`cell ${JSON.stringify(j.cell)} does not match filename ${expectedCell}`);
  if (Number(j.rep) !== expectedRep) reasons.push(`rep ${JSON.stringify(j.rep)} does not match filename r${expectedRep}`);
  if (!finite(j.cpuThrottleRate)) reasons.push('cpuThrottleRate missing/non-finite');
  if (!Array.isArray(j.errors)) reasons.push('errors missing/not array');
  if (!j.displayRefresh || !finite(j.displayRefresh.medianDeltaMs) || j.displayRefresh.medianDeltaMs <= 0) reasons.push('displayRefresh.medianDeltaMs missing/non-finite');
  if (!j.throttleCheck || !finite(j.throttleCheck.ratio)) reasons.push('throttleCheck.ratio missing/non-finite');
  if (!j.throttleCheckAfter || !finite(j.throttleCheckAfter.ratioVsRate1Before)) reasons.push('throttleCheckAfter.ratioVsRate1Before missing/non-finite');
  if (!j.measurement || typeof j.measurement !== 'object') reasons.push('measurement missing');
  else {
    const m = j.measurement;
    if (!Number.isInteger(m.collectorDropped) || m.collectorDropped < 0) reasons.push('measurement.collectorDropped must be a nonnegative integer');
    needTimingStats(m.rafDeltaMs, 'measurement.rafDeltaMs'); needTimingStats(m.vsyncDeltaMs, 'measurement.vsyncDeltaMs');
    needTimingStats(m.ourPerVsyncMs, 'measurement.ourPerVsyncMs'); needTimingStats(m.updateMs, 'measurement.updateMs');
    needTimingStats(m.boardDrawMs, 'measurement.boardDrawMs'); needTimingStats(m.castDrawMs, 'measurement.castDrawMs'); needTimingStats(m.ourMs, 'measurement.ourMs');
    if (!m.callbacksPerVsync || !finite(m.callbacksPerVsync.mean) || !finite(m.callbacksPerVsync.first2s) || !finite(m.callbacksPerVsync.last2s)) reasons.push('measurement.callbacksPerVsync summary missing/non-finite');
    if (!m.callbacksPerVsync || !Number.isInteger(m.callbacksPerVsync.n) || m.callbacksPerVsync.n <= 0) reasons.push('measurement.callbacksPerVsync.n must be a positive integer');
    if (!m.callbacksPerVsync || !Array.isArray(m.callbacksPerVsync.perSecondFromRoundStart)) reasons.push('measurement.callbacksPerVsync.perSecondFromRoundStart missing/not array');
    if (!m.warmupBurst || !Number.isInteger(m.warmupBurst.frames) || m.warmupBurst.frames <= 0) reasons.push('measurement.warmupBurst.frames must be a positive integer');
    else {
      needTimingStats(m.warmupBurst.rafDeltaMs, 'measurement.warmupBurst.rafDeltaMs');
      if (m.warmupBurst.rafDeltaMs && m.warmupBurst.rafDeltaMs.n !== m.warmupBurst.frames) reasons.push('measurement.warmupBurst frame-count contradiction');
    }
    if (m.gate && Object.prototype.hasOwnProperty.call(m.gate, 'frameP95RawMs') &&
        (!finite(m.gate.frameP95RawMs) || m.gate.frameP95RawMs < 0)) reasons.push('measurement.gate.frameP95RawMs present but non-finite/negative');
    if (!Array.isArray(m.loopPauses)) reasons.push('measurement.loopPauses missing/not array');
  }
  if (!j.play || !finite(j.play.restarts)) reasons.push('play.restarts missing/non-finite');
  return [...new Set(reasons)];
}
const transientAttempts = new Map();
function keepLatestAttempt(active, tag, attempt) {
  const prior = active.get(tag), priority = { result: 0, 'invalid-result': 1, started: 2, failed: 3 };
  if (!prior || attempt.timeMs > prior.timeMs || (attempt.timeMs === prior.timeMs && priority[attempt.kind] > priority[prior.kind])) active.set(tag, attempt);
}
function storedAttempts() {
  const active = new Map();
  const files = readdirSync(OUT).filter((f) => /^(desktop|phone)-(1x|4x)-(s38|s41)(-dispoff)?-r\d+(\.json|\.(FAILED|STARTED)\.txt)$/.test(f));
  for (const file of files) {
    const path = resolve(OUT, file), st = inspectRegularFile(path);
    const m = /^(desktop|phone)-(1x|4x)-(s38|s41)(-dispoff)?-r(\d+)\.(json|FAILED\.txt|STARTED\.txt)$/.exec(file);
    const cell = file.slice(0, file.lastIndexOf('-r')), rep = Number(m[5]), tag = attemptTag(cell, rep);
    let attempt;
    if (m[6] === 'FAILED.txt') attempt = markerAttempt(path, file, 'failed');
    else if (m[6] === 'STARTED.txt') attempt = markerAttempt(path, file, 'started');
    else {
      try {
        const result = JSON.parse(readFileSync(path, 'utf8'));
        const errors = resultShapeErrors(result, cell, rep);
        attempt = { kind: errors.length ? 'invalid-result' : 'result', file, path, cell, rep, result, errors,
          timeMs: attemptTime(result && result.startedAt, st.mtimeMs) };
      } catch (e) {
        attempt = { kind: 'invalid-result', file, path, cell, rep, result: null,
          errors: [`malformed JSON: ${e.message}`], timeMs: st.mtimeMs };
      }
    }
    keepLatestAttempt(active, tag, attempt);
  }
  for (const [tag, attempt] of transientAttempts) keepLatestAttempt(active, tag, attempt);
  return active;
}
function writeStartedMarker(tag, cell, rep, startedAt) {
  const path = resolve(OUT, `${tag}.STARTED.txt`);
  if (existsSync(path)) archiveAttemptFile(path, `${tag}.STARTED.txt`);
  writeFileSync(path, ['S45 histogram attempt in progress', `cell=${cell}`, `rep=${rep}`, `startedAt=${startedAt}`,
    'note=If this marker survives, the attempt did not complete; summary must not reuse an older PASS.', ''].join('\n'));
}
function writeFailedMarker(tag, cell, rep, startedAt, error) {
  const path = resolve(OUT, `${tag}.FAILED.txt`);
  if (existsSync(path)) archiveAttemptFile(path, `${tag}.FAILED.txt`);
  const failedAt = new Date().toISOString();
  writeFileSync(path, ['S45 histogram failed attempt', `cell=${cell}`, `rep=${rep}`, `startedAt=${startedAt}`, `failedAt=${failedAt}`,
    'error=' + String(error && error.message || error).replace(/\r?\n/g, ' '), '', String(error && error.stack || error), ''].join('\n'));
}
function retireMarker(tag, suffix, completedStartedAt) {
  const path = resolve(OUT, `${tag}.${suffix}.txt`);
  if (!existsSync(path)) return null;
  const marker = markerAttempt(path, `${tag}.${suffix}.txt`, suffix === 'FAILED' ? 'failed' : 'started');
  if (marker.timeMs > attemptTime(completedStartedAt, -Infinity)) return null;
  return archiveAttemptFile(path, `${tag}.${suffix}.txt`);
}
function retireFailedMarker(tag, successfulStartedAt) { return retireMarker(tag, 'FAILED', successfulStartedAt); }
function retireStartedMarker(tag, completedStartedAt) { return retireMarker(tag, 'STARTED', completedStartedAt); }
function writeResultFile(tag, result) {
  const path = resolve(OUT, `${tag}.json`);
  if (existsSync(path)) archiveAttemptFile(path, `${tag}.json`);
  writeFileSync(path, JSON.stringify(result, null, 1));
}
function selfTest() {
  const cases = [
    ['17.4 at 60 Hz', frameVerdict(17.4, { medianDeltaMs: 1000 / 60, hz: 60 }).verdict, 'PASS*'],
    ['17.4 at 57 Hz', frameVerdict(17.4, { medianDeltaMs: 1000 / 57, hz: 57 }).verdict, 'PASS*'],
    ['18.6 at 60 Hz', frameVerdict(18.6, { medianDeltaMs: 1000 / 60, hz: 60 }).verdict, 'FAIL'],
  ];
  for (const [name, got, want] of cases) {
    if (got !== want) throw new Error(`${name}: got ${got}, want ${want}`);
    console.log(`self-test: ${name} -> ${got}`);
  }
  const missing = missingRequestedRuns({}, ['desktop-4x-s41'], 1);
  const matrix = matrixVerdict({ missing, invalid: false, fail: false, passStar: false });
  if (matrix !== 'INCOMPLETE') throw new Error('missing cell did not make matrix INCOMPLETE');
  console.log('self-test: missing cell -> INCOMPLETE');
  const crossingGap = collectLongGaps([0, 100, 400], 0, 100, 300, 400);
  const trailingGap = collectLongGaps([0, 100], 0, 100, 400, 400);
  if (crossingGap.length !== 1 || crossingGap[0].gapMs !== 300 || trailingGap.length !== 1 || trailingGap[0].boundary !== 'trailing' ||
      frameVerdict(16, { medianDeltaMs: 1000 / 60, hz: 60 }, crossingGap.length).verdict !== 'FAIL') {
    throw new Error('unattributed long-gap collection/failure did not cover boundary gaps');
  }
  console.log('self-test: unattributed gap > 250 ms -> FAIL');
  const invalid = runValidity({ cpuThrottleRate: 4, throttleCheck: { ratio: 4 }, throttleCheckAfter: { ratioVsRate1Before: 2 }, errors: ['page'], measurement: { collectorDropped: 1 } });
  if (invalid.valid || invalid.reasons.length !== 3) throw new Error('after-throttle/page-error/dropped-sample validity checks did not all fire');
  console.log('self-test: failed after-throttle + page error + dropped sample -> INVALID');
  const ownCmd = `node "${resolve(GAME, 'serve.mjs')}" ${PORT}`;
  if (!serverCommandOwned(ownCmd)) throw new Error('absolute owned server was refused');
  const foreign = resolve('C:/tmp/another-project/swoobah-man');
  const foreignCmd = `node "${resolve(foreign, 'serve.mjs')}" ${PORT}`;
  if (serverCommandOwned(foreignCmd)) throw new Error('same-basename foreign server was accepted');
  console.log('self-test: absolute owned server -> accepted; same-basename different-dir pid -> refused');
}

/* ticks-per-vsync per second of the round (second 0 = the warm-up second), from the raw per-callback
 * arrays: callbacks grouped by identical rAF timestamp, averaged per wall second since roundT0 */
function ticksPerSecond(rawNow, rawTs, roundT0, seconds) {
  const per = Array.from({ length: seconds }, () => ({ vs: 0, cb: 0 }));
  let last = -1, m = 0, tAt = 0;
  const flush = () => { if (last < 0) return; const sec = Math.floor((tAt - roundT0) / 1000); if (sec >= 0 && sec < seconds) { per[sec].vs++; per[sec].cb += m; } };
  for (let i = 0; i < rawNow.length; i++) {
    if (rawTs[i] !== last) { flush(); last = rawTs[i]; m = 0; tAt = rawNow[i]; }
    m++;
  }
  flush();
  return per.map((x) => x.vs ? r2(x.cb / x.vs) : null);
}

function pickCache(dc) {
  if (!dc) return null;
  return { built: dc.built, totalMb: dc.totalMb, building: dc.building, queued: dc.queued,
    figures: dc.figures ? Object.fromEntries(Object.entries(dc.figures).map(([f, v]) => [f, { scale: v.scale, cached: v.cached, records: v.records, mb: v.mb, sizes: v.sizes ? Object.keys(v.sizes).length : undefined }])) : undefined };
}

/* ── one run ─────────────────────────────────────────────────────────────────────────────── */
async function runCell(cellName, rep, opts = {}) {
  const c = parseCell(cellName);
  const VW = c.phone ? 412 : 1600, VH = c.phone ? 915 : 900, DPR = c.phone ? 2.625 : 1;
  const tag = `${c.cell}-r${rep}${opts.suffix || ''}`;
  const chromeBefore = chromeCount();
  const url = `http://127.0.0.1:${PORT}/boardxl.html?cast=${c.cast}${c.dispoff ? '&disp=off' : ''}${typeof opts !== 'undefined' && opts.query ? '&'+opts.query : ''}`;
  console.log(`\n=== ${tag}  ${url}  ${VW}x${VH}@${DPR}  rate ${c.rate}  (chrome.exe already running: ${chromeBefore})`);
  const browser = await puppeteer.launch({
    executablePath: CHROME, headless: false,
    args: [`--window-size=${VW + 16},${VH + 120}`, '--force-color-profile=srgb', '--disable-lcd-text', '--no-first-run', '--disable-background-timer-throttling'],
    defaultViewport: { width: VW, height: VH, deviceScaleFactor: DPR, isMobile: c.phone, hasTouch: c.phone },
  });
  const result = { cell: c.cell, rep, url, viewport: { w: VW, h: VH, dpr: DPR, isMobile: c.phone }, cpuThrottleRate: c.rate,
    chromeExeBeforeLaunch: chromeBefore, startedAt: opts.attemptStartedAt || new Date().toISOString(), headed: true, errors: [], variant: opts.suffix || '' };
  try {
    const page = (await browser.pages())[0];
    page.on('pageerror', (e) => { result.errors.push(e.message); console.log('PAGEERROR', e.message); });
    const cdp = await page.createCDPSession();
    /* THROTTLE CHECK, on about:blank, before navigation */
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    result.displayRefresh = await page.evaluate(displayHzProbe, 90);
    const t1 = await page.evaluate(busyLoopMs, BUSY_N);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: c.rate });
    await sleep(100);
    const tr = await page.evaluate(busyLoopMs, BUSY_N);
    result.throttleCheck = { busyN: BUSY_N, rate1Ms: r2(t1.ms), rateNMs: r2(tr.ms), ratio: r2(tr.ms / t1.ms), where: 'about:blank before navigation' };
    console.log('throttle check', JSON.stringify(result.throttleCheck), 'display', JSON.stringify(result.displayRefresh));

    if (opts.baseline) {
      await page.setRequestInterception(true);
      page.on('request', req => {
        const file = new URL(req.url()).pathname.split('/').pop();
        if (file === 'xlplay.js' || file === 'boardxl.js') {
          req.respond({status:200,contentType:'application/javascript',body:readFileSync(resolve(GAME,'output/perf-s45-20260913/verify-perf','pre-'+file+'.txt'),'utf8')});
        } else req.continue();
      });
    }
    if (opts.query && opts.query.startsWith('isolate=')) {
      await page.setRequestInterception(true);
      page.on('request',req=>{
        if (new URL(req.url()).pathname === '/js/boardxl.js') {
          let body=readFileSync(resolve(GAME,'js/boardxl.js'),'utf8');
          if (opts.query === 'isolate=pellets') body=body.replace('    drawPathLights(ctx);','    drawPathLights(ctx); return;');
          else body=body.replace('  function drawPathLights(ctx) {','  function drawPathLights(ctx) { return;');
          req.respond({status:200,contentType:'application/javascript',body});
        } else req.continue();
      });
    }
    const tNav0 = Date.now();
    await page.goto(url, { waitUntil: 'load' });
    await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 60000 });
    await page.waitForFunction('window.SwoobahBoardXL.pelletsReady()', { timeout: 60000 });
    await page.waitForFunction('window.SwoobahXLPlay.__artReady().all', { timeout: 120000 });
    await page.waitForFunction('window.SwoobahXLPlay.__warmReady().ghosts > 0', { timeout: 60000 });
    if (c.cast === 's41') await page.waitForFunction('window.SwoobahXLPlay.__castS41().ready', { timeout: 120000 });
    result.readyMs = Date.now() - tNav0;
    if (opts.setup) await opts.setup(page);
    await sleep(600);

    await page.evaluate(installCollector, 4096);
    if (c.cast === 's41') result.dispCacheBeforeRound = pickCache(await page.evaluate('window.SwoobahXLPlay.__castS41().dispCache'));
    /* arm, then start the round: the warm-up window begins the moment the round runs */
    await page.evaluate('window.__s45.arm()');
    await page.evaluate('window.SwoobahXLPlay.startRound()');
    await page.waitForFunction('window.SwoobahXLPlay.roundRunning()', { timeout: 15000 });
    const roundT0 = await page.evaluate('performance.now()');
    await page.evaluate(installPolicy, SEED, 150);
    await sleep(WARMUP_MS + MEASURE_MS + 300);
    await page.evaluate('window.__s45.disarm(); clearInterval(window.__s45policy.timer);');
    const raw = await page.evaluate('window.__s45.dump()');
    const pol = await page.evaluate('(function(){var s=window.__s45policy;return {restarts:s.restarts,wants:s.wants,roundEnds:s.roundEnds,log:s.log};})()');
    const play = await page.evaluate('(function(){var p=window.SwoobahXLPlay.__play(),r=window.SwoobahXLPlay.roundState();return {col:p.col,row:p.row,eaten:(p.eaten||[]).filter(Boolean).length,phase:r.phase&&r.phase.kind};})()');
    if (c.cast === 's41') result.dispCacheAfter = pickCache(await page.evaluate('window.SwoobahXLPlay.__castS41().dispCache'));
    /* S45 round 3: the path-light layer's counters (js/boardxl.js __lightsLayer). Rebuilds inside the
     * 10 s window are the "spike" column: count, and the wall cost of each (ms, under the cell's throttle). */
    const LL = await page.evaluate('window.SwoobahBoardXL.__lightsLayer ? window.SwoobahBoardXL.__lightsLayer() : null');
    if (LL) {
      const inWin = LL.buildAt.map((t, i) => [t, LL.buildMs[i]]).filter(([t]) => t >= roundT0 + WARMUP_MS && t <= roundT0 + WARMUP_MS + MEASURE_MS).map(([, ms]) => ms);
      /* S45r3 fix 1: attribute each rebuild and each bitmap arrival to its callback and read that callback's board-draw
       * EXCESS over the median board draw of the window (rebuild frame = build + direct path; arrival frame = the first blit) */
      const idxAt = (t) => { let lo = 0; for (let i = 0; i < raw.n; i++) { if (raw.now[i] <= t) lo = i; else break; } return lo; };
      const winIdx = []; for (let i = 0; i < raw.n; i++) if (raw.now[i] >= roundT0 + WARMUP_MS && raw.now[i] <= roundT0 + WARMUP_MS + MEASURE_MS) winIdx.push(i);
      const medBoard = winIdx.length ? stats(winIdx.map((i) => raw.bdraw[i])).median : NaN;
      const excessAt = (ts) => ts.filter((t) => t >= roundT0 + WARMUP_MS && t <= roundT0 + WARMUP_MS + MEASURE_MS).map((t) => r2(raw.bdraw[idxAt(t)] - medBoard));
      const rebuildExcess = excessAt(LL.buildAt), arrivalExcess = excessAt(LL.bmpAt || []);
      const sliceExcess = excessAt(LL.sliceAt || []);                                        /* S45 round 4: every build slice's frame */
      const directInWin = (LL.directAt || []).filter((t) => t >= roundT0 + WARMUP_MS && t <= roundT0 + WARMUP_MS + MEASURE_MS).length;
      result.lightsLayer = { mode: LL.mode, layerPx: [LL.w, LL.h], lights: LL.n, pmaxPlatePx: r2(LL.pmax), buildsTotal: LL.builds, bitmapsTotal: LL.bitmaps, blitsTotal: LL.blits, directFrames: LL.direct, refused: LL.refused,
        uploadInFrame: LL.uploadInFrame, rebuildsInWindow: inWin.length, rebuildMsInWindow: inWin.length ? stats(inWin) : null, allBuildMs: LL.buildMs.map(r2),
        buildAtMsFromRound: LL.buildAt.map((t) => r2(t - roundT0)), bitmapAtMsFromRound: (LL.bmpAt || []).map((t) => r2(t - roundT0)),
        medianBoardDrawMs: r2(medBoard),
        slicesTotal: LL.slicesTotal, slicesPerBuild: LL.slicesPerBuild, sliceMsAll: (LL.sliceMs || []).map(r2), completes: LL.completes,
        directFramesWhileDriftInWindow: directInWin, errAtSwapPx: (LL.errAtSwap || []).map(r2),
        sliceFrameBoardExcessMs: sliceExcess.length ? stats(sliceExcess) : null,           /* S45 round 4: a slice frame over the blit baseline (must read ~<= 2 ms) */
        rebuildFrameBoardExcessMs: rebuildExcess.length ? stats(rebuildExcess) : null,      /* the frame a build STARTED in (its first slice) */
        arrivalFrameBoardExcessMs: arrivalExcess.length ? stats(arrivalExcess) : null };    /* the first-blit frame: any upload would show here */
    }
    const tr2 = await page.evaluate(busyLoopMs, BUSY_N);
    result.throttleCheckAfter = { rateNMs: r2(tr2.ms), ratioVsRate1Before: r2(tr2.ms / t1.ms), where: 'game page after the run' };

    /* ── reduce ── */
    const now = raw.now, ts = raw.ts;
    const dNow = [], dTs = [], our = [], upd = [], bdraw = [], pdraw = [], warm = { dNow: [], our: [] };
    const tW = roundT0 + WARMUP_MS, tEnd = tW + MEASURE_MS;
    const pauses = collectLongGaps(now, roundT0, tW, tEnd, raw.tDump);
    for (let i = 1; i < raw.n; i++) {
      const d = now[i] - now[i - 1];
      if (now[i] < roundT0) continue;
      if (now[i] > tEnd) break;
      if (d > PAUSE_MS) continue;
      if (now[i] < tW) { warm.dNow.push(d); warm.our.push(raw.our[i]); continue; }
      dNow.push(d); dTs.push(ts[i] - ts[i - 1]); our.push(raw.our[i]); upd.push(raw.upd[i]); bdraw.push(raw.bdraw[i]); pdraw.push(raw.pdraw[i]);
    }
    /* VSYNC GROUPING. Several rAF callbacks can share one rAF timestamp: they ran in the SAME
     * display frame (boardxl.html's tick re-requests while sync() may already have requested one).
     * The delta between DISTINCT timestamps is the frame the viewer actually sees; the callback
     * delta is what the page's loop ran. Both are reported; the gate is read on the frame. */
    const vs = [], mult = [], ourPerVsync = []; let lastTs = -1, m = 0, oSum = 0;
    const multEarly = [], multLate = [];
    for (let i = 1; i < raw.n; i++) {
      if (now[i] < tW || now[i] > tEnd) continue;
      if (ts[i] !== lastTs) {
        if (lastTs >= 0) { const dv = ts[i] - lastTs; if (dv <= PAUSE_MS) { vs.push(dv); mult.push(m); ourPerVsync.push(oSum); ((now[i] - tW) < 2000 ? multEarly : ((tEnd - now[i]) < 2000 ? multLate : [])).push(m); } }
        lastTs = ts[i]; m = 0; oSum = 0;
      }
      m++; oSum += raw.our[i];
    }
    const vsyncStats = stats(vs), multStats = stats(mult);
    const vsyncP95Raw = q(vs.slice().sort((a, b) => a - b), 0.95);
    const avg = (a) => a.length ? r2(a.reduce((x, y) => x + y, 0) / a.length) : NaN;
    const rafStats = stats(dNow), ourStats = stats(our);
    const h = histo(dNow), hOur = histo(our);
    const measuredSpan = dNow.reduce((a, b) => a + b, 0);
    const dTsSorted = dTs.slice().sort((a, b) => a - b);
    const appliedGate = frameVerdict(vsyncP95Raw, result.displayRefresh, pauses.length);
    result.measurement = {
      windowMs: MEASURE_MS, warmupMs: WARMUP_MS, framesTotalCollected: raw.n, collectorDropped: raw.dropped,
      rafDeltaMs: rafStats,
      vsyncDeltaMs: vsyncStats,
      callbacksPerVsync: { mean: multStats.mean, max: multStats.max, p95: multStats.p95, first2s: avg(multEarly), last2s: avg(multLate), n: mult.length,
        perSecondFromRoundStart: ticksPerSecond(raw.now, raw.ts, roundT0, 12), note: 'perSecond index 0 = warm-up second; window = seconds 1-10' },
      ourPerVsyncMs: stats(ourPerVsync),
      histogramVsyncDelta: histo(vs),
      rafTimestampDeltaMs_crosscheck: { p95: r2(q(dTsSorted, 0.95)), mean: r2(dTs.reduce((a, b) => a + b, 0) / (dTs.length || 1)) },
      effectiveHz: r2(1000 / rafStats.mean), measuredSpanMs: r2(measuredSpan),
      ourMs: ourStats, updateMs: stats(upd), boardDrawMs: stats(bdraw), castDrawMs: stats(pdraw),
      loopPauses: pauses,
      loopPausePolicy: 'Every gap > 250 ms is listed and forces FAIL; this collector records no document.hidden/live() lifecycle attribution yet.',
      warmupBurst: { frames: warm.dNow.length, rafDeltaMs: stats(warm.dNow), ourMs: stats(warm.our) },
      histogramRafDelta: h, histogramOur: hOur,
      gate: { p95LimitMs: GATE_MS, frameP95RawMs: vsyncP95Raw,
              measuredVsyncPeriodMs: r2(appliedGate.periodMs), measuredHz: appliedGate.hz,
              oneVsyncLimitMs: r2(appliedGate.oneVsyncLimitMs), unattributedLongGaps: pauses.length,
              passCallback: rafStats.p95 <= GATE_MS, passVsync: vsyncP95Raw <= GATE_MS,
              passVsyncOneVsyncJitter: vsyncP95Raw <= appliedGate.oneVsyncLimitMs,
              verdict: appliedGate.verdict, label: appliedGate.label, pass: appliedGate.verdict !== 'FAIL' },
    };
    result.raw = { note: 'per-callback arrays over the whole collection (warm-up + window + tail); ms', now: raw.now.map(r2), ts: raw.ts.map(r2), our: raw.our.map(r2), bdraw: raw.bdraw.map(r2), pdraw: raw.pdraw.map(r2), roundT0: r2(roundT0) };
    result.play = { ...play, restarts: pol.restarts, roundEndsAtMs: pol.roundEnds.map((t) => r2(t - roundT0)), setWantCalls: pol.wants, steerLogHead: pol.log.slice(0, 12) };
    result.validity = runValidity(result);
    result.valid = result.validity.valid;
    result.validNote = result.valid ? 'ok' : result.validity.reasons.join('; ') + ' — INVALID';
    result.verdict = result.valid ? appliedGate.verdict : 'INVALID';
    result.verdictLabel = result.valid ? appliedGate.label : 'INVALID (' + result.validity.reasons.join('; ') + ')';
    result.measurement.gate.timingVerdict = result.measurement.gate.verdict;
    result.measurement.gate.timingLabel = result.measurement.gate.label;
    result.measurement.gate.verdict = result.verdict;
    result.measurement.gate.label = result.verdictLabel;
    result.measurement.gate.finalVerdict = result.verdict;
    result.measurement.gate.finalLabel = result.verdictLabel;
    result.measurement.gate.pass = result.verdict === 'PASS' || result.verdict === 'PASS*';

    const title = `${tag}  rAF delta (frame time)  ${c.phone ? 'phone 412x915@2.625' : 'desktop 1600x900@1'}  CPU ${c.rate}x (check ${result.throttleCheck.ratio})`;
    const st = `VSYNC n=${vsyncStats.n} mean=${vsyncStats.mean} P95=${vsyncStats.p95} P99=${vsyncStats.p99} max=${vsyncStats.max} >16.7=${vsyncStats.over16_7} >33.4=${vsyncStats.over33_4} | cb/vsync ${multStats.mean} | our/vsync mean=${result.measurement.ourPerVsyncMs.mean} P95=${result.measurement.ourPerVsyncMs.p95} | ${result.verdictLabel}`;
    const hv = result.measurement.histogramVsyncDelta;
    const png = await page.evaluate(drawHistogramPng, title.replace('rAF delta (frame time)', 'FRAME time = delta between distinct rAF timestamps'), hv.bins, hv.tail, st, 'frame (vsync) delta ms');
    const png2 = await page.evaluate(drawHistogramPng, title + ' - every callback', h.bins, h.tail, `CALLBACKS n=${rafStats.n} mean=${rafStats.mean} P95=${rafStats.p95} >16.7=${rafStats.over16_7} | our/callback mean=${ourStats.mean} P95=${ourStats.p95}`, 'rAF callback delta ms');
    writeFileSync(resolve(OUT, tag + '-callbacks.png'), Buffer.from(png2.split(',')[1], 'base64'));
    writeFileSync(resolve(OUT, tag + '.png'), Buffer.from(png.split(',')[1], 'base64'));
    writeResultFile(tag, result);
    console.log(`callbacks n=${rafStats.n} P95=${rafStats.p95} | ` + st, '| restarts', pol.restarts, '| pauses', pauses.length, '| verdict', result.verdict);
    return result;
  } finally {
    try { await browser.close(); } catch (e) { /* closed */ }
  }
}

/* ── SUMMARY.md ──────────────────────────────────────────────────────────────────────────── */
function summary(requestedCells = CELLS, requestedReps = 2) {
  const attempts = storedAttempts(), byCell = {};
  for (const attempt of attempts.values()) if (attempt.kind === 'result') (byCell[attempt.cell] = byCell[attempt.cell] || []).push(attempt.result);
  const lines = [];
  lines.push('# S45 step 1 — frame-time histogram of 10 s of PLAY (boardxl.html), headed Chrome');
  lines.push('');
  lines.push(`Generated ${new Date().toISOString()} by tools/s45/histogram.mjs. Frame time = the delta between distinct rAF timestamps, 10 s after a 1 s warm-up, real round, seeded steering policy. PASS: P95 <= ${GATE_MS} ms. PASS*: ${GATE_MS} < P95 <= the measured display period x 1.05. FAIL: above that allowance or any unattributed gap > ${PAUSE_MS} ms. A run is INVALID if either throttle check fails, the page reports an error, or the collector drops a sample.`);
  lines.push('');
  const hz = [...new Set(Object.values(byCell).flat().map((j) => j.displayRefresh && j.displayRefresh.hz))].filter(Boolean);
  lines.push(`Display refresh measured on about:blank at rate 1 (median rAF delta): ${hz.join(' / ')} Hz. PASS* uses each run's own measured period x 1.05 and prints that run's measured Hz.`);
  lines.push('');
  lines.push("FRAME = delta between DISTINCT rAF timestamps (what the display shows). CALLBACK = delta between consecutive rAF callbacks. GATE reads FRAME P95 and the run's measured display cadence; long gaps remain listed and force FAIL because lifecycle attribution is not collected yet.");
  lines.push('');
  lines.push('| cell | rep | valid | display Hz | frames | FRAME mean | FRAME P95 | P99 | max | >16.7 | >33.4 | cb/vsync (first2s->last2s) | callbacks | CB mean | CB P95 | our/frame mean / P95 | warm-up CB P95 (n cb) | pauses | restarts | lights-layer rebuilds in window (ms mean/max) | GATE |');
  lines.push('|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|');
  const missing = [];
  for (const cell of requestedCells) for (let rep = 1; rep <= requestedReps; rep++) if (!attempts.has(attemptTag(cell, rep))) missing.push(attemptTag(cell, rep));
  let anyFail = false, anyInvalid = false, anyPassStar = false;
  const invalidRuns = [], failedRuns = [];
  for (const cell of requestedCells) {
    for (let rep = 1; rep <= requestedReps; rep++) {
      const attempt = attempts.get(attemptTag(cell, rep));
      if (!attempt) { lines.push(`| ${cell} | r${rep} | MISSING | | | | | | | | | | | | | | | | | | INCOMPLETE |`); continue; }
      if (attempt.kind === 'failed' || attempt.kind === 'started') {
        anyFail = true;
        const aborted = attempt.kind === 'started';
        const detail = aborted ? 'attempt started but never completed (surviving STARTED marker)'
          : (attempt.text.match(/^error=(.*)$/m) || [])[1] || 'run threw before producing a complete result';
        failedRuns.push(`${cell}-r${rep}: ${detail}`);
        lines.push(`| ${cell} | r${rep} | ${aborted ? 'INCOMPLETE ATTEMPT' : 'FAILED ATTEMPT'} | | | | | | | | | | | | | | | | | | FAIL: ${detail.replace(/\|/g, '\\|')} |`);
        continue;
      }
      if (attempt.kind === 'invalid-result') {
        anyInvalid = true; const detail = attempt.errors.join('; '); invalidRuns.push(`${cell}-r${rep}: ${detail}`);
        lines.push(`| ${cell} | r${rep} | INVALID RESULT | | | | | | | | | | | | | | | | | | INVALID: ${detail.replace(/\|/g, '\\|')} |`);
        continue;
      }
      const j = attempt.result, m = j.measurement, r = m.rafDeltaMs, v = m.vsyncDeltaMs, cb = m.callbacksPerVsync;
      const validity = runValidity(j);
      const rawP95 = m.gate && m.gate.frameP95RawMs;
      const gate = frameVerdict(typeof rawP95 === 'number' && Number.isFinite(rawP95) ? rawP95 : v.p95, j.displayRefresh, (m.loopPauses || []).length);
      if (!validity.valid) { anyInvalid = true; invalidRuns.push(`${cell}-r${rep}: ${validity.reasons.join('; ')}`); }
      else if (gate.verdict === 'FAIL') anyFail = true;
      else if (gate.verdict === 'PASS*') anyPassStar = true;
      const LL = j.lightsLayer;
      const llCol = LL ? `${LL.rebuildsInWindow}${LL.rebuildMsInWindow ? ` (${LL.rebuildMsInWindow.mean}/${LL.rebuildMsInWindow.max})` : ''}${LL.rebuildFrameBoardExcessMs ? ` · start-frame board excess ${LL.rebuildFrameBoardExcessMs.mean}/${LL.rebuildFrameBoardExcessMs.max}${LL.sliceFrameBoardExcessMs ? `, slice-frame ${LL.sliceFrameBoardExcessMs.mean}/${LL.sliceFrameBoardExcessMs.p95}/${LL.sliceFrameBoardExcessMs.max} (${LL.slicesTotal} slices)` : ''}, arrival-frame ${LL.arrivalFrameBoardExcessMs ? LL.arrivalFrameBoardExcessMs.mean + '/' + LL.arrivalFrameBoardExcessMs.max : '-'}, direct-while-drift ${LL.directFramesWhileDriftInWindow}, uploadInFrame ${LL.uploadInFrame}` : ''} · ${LL.mode}, ${LL.buildsTotal} builds / ${LL.directFrames} direct frames total` : 'no layer (pre-S45r3 run)';
      const validText = validity.valid ? 'yes' : 'NO: ' + validity.reasons.join('; ');
      lines.push(`| ${cell} | r${j.rep} | ${validText} | ${gate.hz || '?'} | ${v.n} | ${v.mean} | **${v.p95}** | ${v.p99} | ${v.max} | ${v.over16_7} | ${v.over33_4} | ${cb.mean} (${cb.first2s}->${cb.last2s}) | ${r.n} | ${r.mean} | ${r.p95} | ${m.ourPerVsyncMs.mean} / ${m.ourPerVsyncMs.p95} | ${m.warmupBurst.rafDeltaMs.p95} (${m.warmupBurst.frames}) | ${(m.loopPauses || []).length} | ${j.play.restarts} | ${llCol} | ${validity.valid ? gate.label : 'INVALID'} |`);
    }
  }
  lines.push('');
  const matrix = matrixVerdict({ missing, invalid: anyInvalid, fail: anyFail, passStar: anyPassStar });
  if (matrix === 'INCOMPLETE') lines.push(`Verdict: INCOMPLETE — missing requested runs: ${missing.join(', ')}. The matrix cannot PASS.`);
  else if (matrix === 'INVALID') lines.push(`Verdict: INVALID — ${invalidRuns.join(' | ')}. The matrix cannot PASS${anyFail ? '; another requested attempt also failed' : ''}.`);
  else if (matrix === 'FAIL') lines.push(`Verdict: FAIL — ${failedRuns.length ? 'latest requested attempts failed: ' + failedRuns.join(' | ') : 'at least one requested valid run exceeded its measured one-vsync allowance or contained an unattributed gap > 250 ms.'}`);
  else if (matrix === 'PASS*') lines.push('Verdict: PASS* — every requested run stayed within its applied limit; at least one run needed the measured-display one-vsync allowance above 16.7 ms.');
  else lines.push('Verdict: PASS — every requested run had FRAME P95 <= 16.7 ms, with no invalid data or unattributed long gap.');
  lines.push('');
  lines.push('## Per-run component times (ms PER CALLBACK inside the rAF callback; references wrapped at runtime, no game file edited)');
  lines.push('| cell | rep | update mean/P95 | board draw mean/P95 | cast draw mean/P95 | our total mean/P95 | loop pauses (>250 ms gaps; at ms:gap) | cache MB before->after (s41) |');
  lines.push('|---|---|---|---|---|---|---|---|');
  for (const cell of CELLS) for (const j of (byCell[cell] || []).sort((a, b) => a.rep - b.rep)) {
    const m = j.measurement;
    lines.push(`| ${cell} | r${j.rep} | ${m.updateMs.mean}/${m.updateMs.p95} | ${m.boardDrawMs.mean}/${m.boardDrawMs.p95} | ${m.castDrawMs.mean}/${m.castDrawMs.p95} | ${m.ourMs.mean}/${m.ourMs.p95} | ${m.loopPauses.map((p) => p.atMs + ':' + p.gapMs).join(' ') || '-'} | ${j.dispCacheAfter ? j.dispCacheBeforeRound.totalMb + '->' + j.dispCacheAfter.totalMb : '-'} |`);
  }
  lines.push('');
  lines.push('## Ticks (rAF callbacks) per display frame, per second from round start (second 0 = warm-up). 1.0 = one paint per frame.');
  lines.push('| cell | rep | s0 | s1 | s2 | s3 | s4 | s5 | s6 | s7 | s8 | s9 | s10 | s11 |');
  lines.push('|---|---|---|---|---|---|---|---|---|---|---|---|---|---|');
  for (const cell of CELLS) for (const j of (byCell[cell] || []).sort((a, b) => a.rep - b.rep)) {
    const cb = j.measurement.callbacksPerVsync || {};
    const per = cb.perSecondFromRoundStart || (j.raw ? ticksPerSecond(j.raw.now, j.raw.ts, j.raw.roundT0, 12) : []);
    lines.push(`| ${cell} | r${j.rep} | ${per.map((v) => v === null ? '-' : v).join(' | ')} |`);
  }
  const notes = existsSync(resolve(OUT, 'NOTES.md')) ? readFileSync(resolve(OUT, 'NOTES.md'), 'utf8') : '';
  if (notes) { lines.push(''); lines.push(notes); }
  writeFileSync(resolve(OUT, 'SUMMARY.md'), lines.join('\n') + '\n');
  console.log(lines.join('\n'));
  if (matrix !== 'PASS' && matrix !== 'PASS*') process.exitCode = 1;
  return matrix;
}

/* ── step 7: per-layer A/B + CDP sampling profile (read-only, only when the gate fails) ──── */
async function profileCell(cellName, rep) {
  const c = parseCell(cellName);
  const variants = [
    ['isolate-base1',null],['isolate-pelletsOff1',null,'isolate=pellets'],['isolate-lightsOff1',null,'isolate=lights'],
    ['isolate-base2',null],['isolate-lightsOff2',null,'isolate=lights'],['isolate-pelletsOff2',null,'isolate=pellets'],
    ['isolate-base3',null],['isolate-pelletsOff3',null,'isolate=pellets'],['isolate-lightsOff3',null,'isolate=lights']
  ];
  const rows = [];
  for (const [name, js, query, baseline] of variants) {
    const r = await runCell(cellName, rep, { suffix: '-prof-' + name, query, baseline, setup: js ? (page) => page.evaluate(js) : null });
    rows.push([name, r]);
  }
  writeFileSync(resolve(OUT,'isolation-results.json'),JSON.stringify(rows,null,2)); return;
  const prof = await cpuProfile(c);
  const L = [];
  L.push(`# LAYER PROFILE — ${cellName} r${rep} (read-only; no game file edited)`);
  L.push('');
  L.push('A/B with the engine\'s own toggles, same collector, same policy seed. Each row is a fresh page. rAF = frame time (rAF delta), our = wall ms inside the callback.');
  L.push('');
  L.push('| variant | valid | frames | FRAME P95 | FRAME mean | >16.7 | cb/vsync | our/callback mean | our/callback P95 | update mean | board draw mean | cast draw mean |');
  L.push('|---|---|---|---|---|---|---|---|---|---|---|---|');
  for (const [name, r] of rows) { const m = r.measurement; L.push(`| ${name} | ${r.valid} | ${m.vsyncDeltaMs.n} | ${m.vsyncDeltaMs.p95} | ${m.vsyncDeltaMs.mean} | ${m.vsyncDeltaMs.over16_7} | ${m.callbacksPerVsync.mean} | ${m.ourMs.mean} | ${m.ourMs.p95} | ${m.updateMs.mean} | ${m.boardDrawMs.mean} | ${m.castDrawMs.mean} |`); }
  L.push('');
  L.push(`## CDP Profiler (sampling ${prof.intervalUs} us) self-time, ${prof.seconds} s of play, ${cellName}, total sampled ${prof.totalMs} ms`);
  L.push('');
  L.push('| self ms | % | function | file:line |');
  L.push('|---|---|---|---|');
  for (const t of prof.top) L.push(`| ${t.selfMs} | ${t.pct} | ${t.fn} | ${t.where} |`);
  L.push('');
  L.push('| self ms by file | ms | % |'); L.push('|---|---|---|');
  for (const t of prof.byUrl) L.push(`| ${t.url} | ${t.selfMs} | ${t.pct} |`);
  const name = resolve(OUT, `LAYER-PROFILE-${cellName}.md`);
  writeFileSync(name, L.join('\n') + '\n');
  console.log(L.join('\n'));
  console.log('written', name);
}
async function cpuProfile(c) {
  const VW = c.phone ? 412 : 1600, VH = c.phone ? 915 : 900, DPR = c.phone ? 2.625 : 1;
  const url = `http://127.0.0.1:${PORT}/boardxl.html?cast=${c.cast}${c.dispoff ? '&disp=off' : ''}${typeof opts !== 'undefined' && opts.query ? '&'+opts.query : ''}`;
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: false,
    args: [`--window-size=${VW + 16},${VH + 120}`, '--force-color-profile=srgb', '--disable-lcd-text', '--no-first-run'],
    defaultViewport: { width: VW, height: VH, deviceScaleFactor: DPR, isMobile: c.phone, hasTouch: c.phone } });
  try {
    const page = (await browser.pages())[0];
    const cdp = await page.createCDPSession();
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: c.rate });
    await page.setRequestInterception(true);
    page.on('request', req => {
      if (new URL(req.url()).pathname === '/js/xlplay.js') {
        let body=readFileSync(resolve(GAME,'js/xlplay.js'),'utf8');
        const code = `
  s41Blit = (function(original) { return function(ctx,rec) {
    if (!root.__sheetTimes) return original.apply(this,arguments);
    var key=rec.figure+'/'+rec.clip+'/'+rec.skin;
    var row=root.__sheetTimes[key] || (root.__sheetTimes[key]={calls:0,ms:0});
    var t=root.performance.now();
    try { return original.apply(this,arguments); }
    finally { row.calls++;row.ms+=root.performance.now()-t; }
  }; })(s41Blit);
`;
        body=body.replace('  root.SwoobahXLPlay = {',code+'  root.SwoobahXLPlay = {');
        req.respond({status:200,contentType:'application/javascript',body});
      } else req.continue();
    });
    await page.goto(url, { waitUntil: 'load' });
    await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 60000 });
    await page.waitForFunction('window.SwoobahXLPlay.__artReady().all', { timeout: 120000 });
    await page.waitForFunction('window.SwoobahXLPlay.__warmReady().ghosts > 0', { timeout: 60000 });
    if (c.cast === 's41') await page.waitForFunction('window.SwoobahXLPlay.__castS41().ready', { timeout: 120000 });
    await sleep(600);
    await page.evaluate('window.SwoobahXLPlay.startRound()');
    await page.waitForFunction('window.SwoobahXLPlay.roundRunning()', { timeout: 15000 });
    await page.evaluate(installPolicy, SEED, 150);
    await sleep(WARMUP_MS);
    await cdp.send('Profiler.enable');
    await cdp.send('Profiler.setSamplingInterval', { interval: 1000 });
    await page.evaluate(() => { window.__profileFrames=0; window.__sheetTimes={}; const o=requestAnimationFrame; window.requestAnimationFrame=cb=>o.call(window,ts=>{window.__profileFrames++;return cb(ts)}); });
    await cdp.send('Profiler.start');
    const seconds = 8;
    await sleep(seconds * 1000);
    const { profile } = await cdp.send('Profiler.stop');
    const frameCount = await page.evaluate(() => window.__profileFrames);
    writeFileSync(resolve(OUT, `cpuprofile-${c.cell}-frames.json`), JSON.stringify({frameCount,sheets:await page.evaluate(()=>window.__sheetTimes)}));
    await page.evaluate('clearInterval(window.__s45policy.timer)');
    const self = new Map(); const byId = new Map(profile.nodes.map((n) => [n.id, n]));
    const dts = profile.timeDeltas; let total = 0;
    for (let i = 0; i < profile.samples.length; i++) {
      const n = byId.get(profile.samples[i]); const dt = (dts[i] || 0) / 1000; total += dt;
      const cf = n.callFrame; const key = `${cf.functionName || '(anonymous)'}|${cf.url.split('/').slice(-2).join('/')}:${cf.lineNumber + 1}`;
      self.set(key, (self.get(key) || 0) + dt);
    }
    const top = [...self.entries()].sort((a, b) => b[1] - a[1]).slice(0, 30).map(([k, v]) => { const [fn, where] = k.split('|'); return { fn, where, selfMs: r2(v), pct: r2(100 * v / total) }; });
    const urls = new Map(); for (const [k, v] of self) { const u = k.split('|')[1].split(':')[0] || '(native/idle/program)'; urls.set(u, (urls.get(u) || 0) + v); }
    const byUrl = [...urls.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([url, v]) => ({ url, selfMs: r2(v), pct: r2(100 * v / total) }));
    writeFileSync(resolve(OUT, `cpuprofile-${c.cell}.json`), JSON.stringify(profile));
    return { intervalUs: 1000, seconds, totalMs: r2(total), top, byUrl };
  } finally { try { await browser.close(); } catch (e) { /* closed */ } }
}

async function runAttempt(cell, rep) {
  const startedAt = new Date().toISOString(), timeMs = Date.parse(startedAt), tag = attemptTag(cell, rep);
  transientAttempts.set(tag, { kind: 'started', cell, rep, timeMs, text: 'attempt started but has not completed' });
  try {
    const priorResult = resolve(OUT, `${tag}.json`);
    if (existsSync(priorResult)) archiveAttemptFile(priorResult, `${tag}.json`);
    writeStartedMarker(tag, cell, rep, startedAt);
    const result = await runCell(cell, rep, { attemptStartedAt: startedAt });
    retireStartedMarker(tag, startedAt);
    retireFailedMarker(tag, startedAt);
    transientAttempts.delete(tag);
    return result;
  } catch (error) {
    transientAttempts.set(tag, { kind: 'failed', cell, rep, timeMs, text: 'error=' + String(error && error.message || error) });
    try { writeFailedMarker(tag, cell, rep, startedAt, error); } catch (markerError) { console.log('FAILED MARKER WRITE FAILED', tag, markerError.message); }
    try { retireStartedMarker(tag, startedAt); } catch (markerError) { console.log('STARTED MARKER RETIRE FAILED', tag, markerError.message); }
    throw error;
  }
}

/* ── main ────────────────────────────────────────────────────────────────────────────────── */
(async () => {
  if (flag('--self-test', false)) { selfTest(); return; }
  const reps = Number(flag('--reps', 2));
  const only = flag('--only', null);
  const requestedCells = only ? CELLS.filter((cell) => cell.includes(only)) : CELLS;
  if (!requestedCells.length) throw new Error(`--only ${only} matched no matrix cells`);
  if (flag('--summary', false)) { summary(requestedCells, reps); return; }
  const srv = await startServer();
  try {
    if (flag('--matrix', false)) {
      for (let rep = 1; rep <= reps; rep++) for (const cell of requestedCells) {
        try { await runAttempt(cell, rep); } catch (e) { console.log('RUN FAILED', cell, rep, e.message); }
      }
      summary(requestedCells, reps);
    } else if (flag('--profile', null)) {
      await profileCell(flag('--profile'), Number(flag('--rep', 1)));
    } else if (flag('--cell', null)) {
      await runAttempt(flag('--cell'), Number(flag('--rep', 1)));
    } else {
      console.log('usage: --cell <cell> [--rep N] | --matrix [--reps 2] [--only substr] | --summary | --profile <cell>');
    }
  } finally {
    try { srv.kill(); } catch (e) { /* gone */ }
    console.log('server pid', srv.pid, 'killed');
  }
})().catch((e) => { console.error(e); process.exit(1); });
