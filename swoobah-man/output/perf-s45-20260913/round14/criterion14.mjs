import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync, createWriteStream } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const HEAD_GAME = process.env.VHEAD_GAME;
const R14_GAME = process.env.VR14_GAME;
const OUT = resolve(process.env.VOUT || resolve(HERE, 'criterion-out'));
const MODE = process.env.VCRITERION_MODE || 'main';
const PAIRS = MODE === 'hog' ? 1 : Number(process.env.VPAIRS || 8);
const START_PAIR = Number(process.env.VSTART_PAIR || 1);
const HEAD_PORT = Number(process.env.VHEAD_PORT || 5480);
const R14_PORT = Number(process.env.VR14_PORT || 5481);
if (!HEAD_GAME || !R14_GAME) throw new Error('VHEAD_GAME and VR14_GAME are required');
if (!['main', 'aa', 'inject3', 'hog'].includes(MODE)) throw new Error('bad VCRITERION_MODE ' + MODE);
mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const median = (a) => { const b = a.slice().sort((x, y) => x - y); return b.length ? b[b.length >> 1] : NaN; };
const r2 = (n) => Math.round(n * 100) / 100;

async function waitServer(port) {
  for (let i = 0; i < 120; i++) {
    try { const r = await fetch(`http://127.0.0.1:${port}/boardxl.html`); if (r.ok) return; } catch { /* not up */ }
    await sleep(100);
  }
  throw new Error('server did not start on ' + port);
}
function startServer(game, port, label) {
  const log = createWriteStream(resolve(OUT, `server-${label}.log`));
  const p = spawn(process.execPath, [resolve(game, 'serve.mjs'), String(port)], { cwd: game, stdio: ['ignore', 'pipe', 'pipe'] });
  p.stdout.pipe(log); p.stderr.pipe(log);
  return { p, log };
}
function runHarness({ tree, cell, rep, inject = 0, hogs = 0 }) {
  const useHead = tree === 'head';
  const game = useHead ? HEAD_GAME : (MODE === 'aa' ? HEAD_GAME : R14_GAME);
  const port = useHead ? HEAD_PORT : R14_PORT;
  const harness = resolve(HERE, useHead ? 'hist14-head.mjs' : 'hist14-r14.mjs');
  const out = resolve(OUT, tree);
  mkdirSync(out, { recursive: true });
  const env = { ...process.env, VGAME: game, PORT_XL: String(port), VOUT: out, VSERVER_EXTERNAL: '1',
    VINJECT_DRAW_MS: String(inject), VCPU_HOG_WORKERS: String(hogs) };
  const q = spawnSync(process.execPath, [harness, '--cell', cell, '--rep', String(rep)], { cwd: game, env, encoding: 'utf8', timeout: 240000 });
  writeFileSync(resolve(OUT, `${tree}-${cell}-r${rep}.log`), (q.stdout || '') + (q.stderr || ''));
  if (q.status !== 0) throw new Error(`${tree} ${cell} r${rep} exited ${q.status}`);
  const path = resolve(out, `${cell}-r${rep}.json`);
  return JSON.parse(readFileSync(path, 'utf8'));
}
function valid(j) { return !!(j && j.validity && j.validity.valid); }
function p95(j) { const v=j.measurement.castDrawPerVsyncMs.p95; return typeof v==='number'&&Number.isFinite(v)?v:NaN; }

const headServer = startServer(HEAD_GAME, HEAD_PORT, 'head');
const r14Server = startServer(MODE === 'aa' ? HEAD_GAME : R14_GAME, R14_PORT, 'r14');
const launched = [];
try {
  await Promise.all([waitServer(HEAD_PORT), waitServer(R14_PORT)]);
  for (let k = START_PAIR; k < START_PAIR + PAIRS; k++) {
    const pair = { k, launches: [] };
    const plan = [
      { tree: 'head', cell: 'desktop-4x-s38' },
      { tree: 'r14', cell: 'desktop-4x-s38' },
      { tree: 'head', cell: 'desktop-4x-s41' },
      { tree: 'r14', cell: 'desktop-4x-s41' },
    ];
    for (const arm of plan) {
      const inject = MODE === 'inject3' && arm.tree === 'r14' && arm.cell.endsWith('s41') ? 3 : 0;
      const hogs = MODE === 'hog' && arm.tree === 'r14' && arm.cell.endsWith('s38') ? 12 : 0;
      const j = runHarness({ ...arm, rep: k, inject, hogs });
      pair.launches.push({ tree: arm.tree, cell: arm.cell, p95: p95(j), valid: valid(j),
        hz: j.displayRefresh.hz, chromeExeBeforeLaunch: j.chromeExeBeforeLaunch,
        validity: j.validity, injectDrawMs: j.round14.injectDrawMs, cpuHogWorkers: j.round14.cpuHogWorkers });
      await sleep(2000);                 // let the just-closed Chrome process tree leave the machine
    }
    const [hs38, rs38, hs41, rs41] = pair.launches;
    pair.N = r2(rs38.p95 - hs38.p95);
    pair.D = r2(rs41.p95 - hs41.p95);
    pair.sameHz = new Set(pair.launches.map((x) => Math.round(x.hz))).size === 1;
    pair.allValid = pair.launches.every((x) => x.valid && Number.isFinite(x.p95));
    pair.accepted = pair.allValid && pair.sameHz && Math.abs(pair.N) <= 1;
    pair.rejection = pair.accepted ? null : (!pair.allValid ? 'INVALID launch' : !pair.sameHz ? 'display Hz mismatch' : `|N| ${Math.abs(pair.N)} > 1.0 ms`);
    launched.push(pair);
    console.log(JSON.stringify(pair));
  }
} finally {
  for (const s of [headServer, r14Server]) {
    try { s.p.kill(); } catch { /* gone */ }
    try { s.log.end(); } catch { /* gone */ }
  }
}

const accepted = launched.filter((p) => p.accepted);
const Ds = accepted.map((p) => p.D), Ns = accepted.map((p) => Math.abs(p.N));
const medD = median(Ds), maxN = Ns.length ? Math.max(...Ns) : NaN;
const over = Ds.filter((d) => d > 0.5).length;
const overAllowed = Math.floor(accepted.length * 3 / 8);
const conditions = {
  a: { pass: accepted.length >= 6, accepted: accepted.length, required: 6 },
  b: { pass: accepted.length >= 6 && medD <= 0.5, medianD: r2(medD), ceilingMs: 0.5 },
  c: { pass: accepted.length >= 6 && over <= overAllowed, over, allowed: overAllowed, accepted: accepted.length },
  d: { pass: accepted.length >= 6 && medD <= maxN, medianD: r2(medD), maxAbsN: r2(maxN) },
};
const verdict = Object.values(conditions).every((x) => x.pass) ? 'GREEN' : 'RED';
let controlProof = null;
if (MODE === 'aa') controlProof = verdict === 'GREEN' ? 'PASS' : 'FAIL';
if (MODE === 'inject3') controlProof = verdict === 'RED' && !conditions.b.pass && !conditions.c.pass ? 'PASS' : 'FAIL';
if (MODE === 'hog') controlProof = launched.length === 1 && !launched[0].accepted && launched[0].rejection?.startsWith('|N|') ? 'PASS' : 'FAIL';
const report = { mode: MODE, layer: 'castDrawPerVsyncMs P95 per distinct rAF timestamp (display frame)', pairsLaunched: launched.length,
  acceptedPairs: accepted.length, rejectedPairs: launched.length - accepted.length, conditions, verdict, controlProof, pairs: launched };
writeFileSync(resolve(OUT, `criterion14-${MODE}.json`), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
if ((MODE === 'main' && verdict !== 'GREEN') || (MODE !== 'main' && controlProof !== 'PASS')) process.exitCode = 1;
