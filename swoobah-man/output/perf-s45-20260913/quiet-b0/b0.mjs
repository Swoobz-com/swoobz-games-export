import { spawn, spawnSync, execSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync, createWriteStream } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const TREE_A = process.env.VTREE_A;
const TREE_B = process.env.VTREE_B;
const CELL = process.env.VCELL || 'desktop-4x-s41';
const PAIRS = Number(process.env.VPAIRS || 8);
const START = Number(process.env.VSTART || 1);
const PORT_A = Number(process.env.VPORT_A || 5490);
const PORT_B = Number(process.env.VPORT_B || 5491);
const MD5 = '18650781923c1e7ad875167239c99625';
const DEADLINE = Number(process.env.VDEADLINE_MS || 0);
const OUT = resolve(HERE, process.env.VOUTDIR || 'out-desktop');
mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const r3 = (n) => Math.round(n * 1000) / 1000;

function ps(cmd) { return execSync('powershell -NoProfile -Command "' + cmd + '"', { encoding: 'utf8' }).trim(); }
function chromeCount() {
  try { return (execSync('tasklist', { encoding: 'utf8' }).match(/^chrome\.exe/gm) || []).length; } catch (e) { return -1; }
}
function preconditions() {
  const chrome = chromeCount();
  const parsec = Number(ps('@(Get-Process parsecd -EA SilentlyContinue).Count'));
  const screens = Number(ps('Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.Screen]::AllScreens.Count'));
  const ok = chrome === 0 && parsec === 0 && screens === 1;
  return { chrome, parsec, screens, ok };
}
async function assertMd5(port) {
  const r = await fetch('http://127.0.0.1:' + port + '/js/xlplay.js');
  if (!r.ok) throw new Error('md5 fetch failed on ' + port + ' status ' + r.status);
  const buf = Buffer.from(await r.arrayBuffer());
  const h = createHash('md5').update(buf).digest('hex');
  if (h !== MD5) throw new Error('served md5 on ' + port + ' is ' + h + ' expected ' + MD5);
  return h;
}
async function waitServer(port) {
  for (let i = 0; i < 150; i++) {
    try { const r = await fetch('http://127.0.0.1:' + port + '/boardxl.html'); if (r.ok) return; } catch (e) { /* not up */ }
    await sleep(100);
  }
  throw new Error('server did not start on ' + port);
}
function startServer(game, port, label) {
  const log = createWriteStream(resolve(OUT, 'server-' + label + '.log'));
  const p = spawn(process.execPath, [resolve(game, 'serve.mjs'), String(port)], { cwd: game, stdio: ['ignore', 'pipe', 'pipe'] });
  p.stdout.pipe(log); p.stderr.pipe(log);
  return { p, log };
}

function runLaunch(arm, rep) {
  const game = arm === 'A' ? TREE_A : TREE_B;
  const port = arm === 'A' ? PORT_A : PORT_B;
  const out = resolve(OUT, arm);
  mkdirSync(out, { recursive: true });
  const env = { ...process.env, VGAME: game, PORT_XL: String(port), VOUT: out, VSERVER_EXTERNAL: '1',
    VINJECT_DRAW_MS: '0', VCPU_HOG_WORKERS: '0' };
  const q = spawnSync(process.execPath, [resolve(HERE, 'histb0.mjs'), '--cell', CELL, '--rep', String(rep)],
    { cwd: game, env, encoding: 'utf8', timeout: 300000 });
  writeFileSync(resolve(OUT, arm + '-' + CELL + '-r' + rep + '.log'), (q.stdout || '') + (q.stderr || ''));
  if (q.status !== 0) throw new Error(arm + ' r' + rep + ' exited ' + q.status);
  return JSON.parse(readFileSync(resolve(out, CELL + '-r' + rep + '.json'), 'utf8'));
}
function pick(j, arm, pre, md5, order) {
  return { arm, order, p95: j.measurement.castDrawPerVsyncMs.p95, median: j.measurement.castDrawPerVsyncMs.median,
    mean: j.measurement.castDrawPerVsyncMs.mean, hz: j.displayRefresh.hz, medianDeltaMs: j.displayRefresh.medianDeltaMs,
    chromeTotalBefore: pre.chrome, chromeDuring: j.chromeExeDuringRun, screens: pre.screens, parsec: pre.parsec,
    valid: !!(j.validity && j.validity.valid), reasons: j.validity ? j.validity.reasons : ['no validity'],
    throttleRatio: j.throttleCheck.ratio, pauses: (j.measurement.loopPauses || []).length,
    dropped: j.measurement.collectorDropped, errors: j.errors.length, md5 };
}

const pairs = [];
const srvA = startServer(TREE_A, PORT_A, 'A');
const srvB = startServer(TREE_B, PORT_B, 'B');
let stopped = null;
try {
  await Promise.all([waitServer(PORT_A), waitServer(PORT_B)]);
  for (let k = START; k < START + PAIRS; k++) {
    if (DEADLINE && Date.now() > DEADLINE) { stopped = 'time box reached before pair ' + k; break; }
    const order = (k % 2 === 1) ? ['A', 'B'] : ['B', 'A'];
    const launches = {};
    let aborted = null;
    for (const arm of order) {
      const pre = preconditions();
      if (!pre.ok) { aborted = 'precondition fail ' + JSON.stringify(pre); break; }
      const md5 = await assertMd5(arm === 'A' ? PORT_A : PORT_B);
      const j = runLaunch(arm, k);
      const rec = pick(j, arm, pre, md5, order.indexOf(arm) + 1);
      if (Math.abs(rec.hz - 239) > 2) { aborted = 'probed Hz ' + rec.hz + ' off 239 on arm ' + arm; launches[arm] = rec; break; }
      launches[arm] = rec;
      await sleep(2000);
    }
    const pair = { k, orderPlan: order.join(''), launches, aborted };
    if (!aborted && launches.A && launches.B) {
      pair.D = r3(launches.B.p95 - launches.A.p95);
      pair.Dmedian = r3(launches.B.median - launches.A.median);
      pair.sameHz = Math.round(launches.A.hz) === Math.round(launches.B.hz);
      pair.allValid = launches.A.valid && launches.B.valid;
      pair.accepted = pair.sameHz && pair.allValid;
    } else pair.accepted = false;
    pairs.push(pair);
    console.log('PAIR ' + JSON.stringify(pair));
    writeFileSync(resolve(OUT, 'pairs.json'), JSON.stringify({ cell: CELL, stopped, pairs }, null, 1));
  }
} finally {
  for (const s of [srvA, srvB]) { try { s.p.kill(); } catch (e) { /* gone */ } try { s.log.end(); } catch (e) { /* gone */ } }
}
writeFileSync(resolve(OUT, 'pairs.json'), JSON.stringify({ cell: CELL, stopped, pairs }, null, 1));
console.log('DONE ' + CELL + ' pairs=' + pairs.length + ' accepted=' + pairs.filter((p) => p.accepted).length + (stopped ? ' STOPPED: ' + stopped : ''));
