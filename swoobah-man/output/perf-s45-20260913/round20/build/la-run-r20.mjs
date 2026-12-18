/* Round 20 LAYER A driver (lineage: round19/build/la-run-r19.mjs). One launch at a time (one strict-port
 * server per launch, closed in the harness finally); HEAD only as the LF archive tree created here and
 * removed junction-safe in the finally. New in round 20:
 *   - PART B GATE: refuses to run unless round20/QUIET-BOX-CONFIRMED.txt exists (USER-RULINGS-R20).
 *   - LOADED LAW: system / own / foreign CPU over the 10 s before each launch and over the arm, chrome.exe
 *     count before launch; foreign > 60 % = LOADED. A LOADED timing arm (A1 A2 A5 A6 A7) is re-run once
 *     if the stop mark allows, else it stays LOADED and the analyzer reports the clause NOT REACHED.
 *   - A4 (R20-1): arms >= 150 s on BOTH trees; a HEAD 50 s arm is the item-1 must-fail (must read
 *     unsaturated); cA4 = the served kind budgetup at 150 s on r20 (E1 = YES); HEAD budgetup is a named
 *     N-A row when its anchor greps 0 on the LF HEAD file. The forcewant+sweep cA4 arm is REPORTED only.
 *   - A7 (R20-2): 5 fixed r20 arms + 5 nodeadlineforcewant arms (the gate itself must turn RED) + HEAD absence.
 * Usage: node la-run-r20.mjs <phase[,phase...]>   phases: a4 a7 a1 a2 a3 a5 a6 phone a4force */
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync, existsSync, appendFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, BUILD, log, md5File, makeHeadTree, removeHeadTree, STOP_MARK, chromeCount, assertQuietBox, measureWindow, LoadMeter, loadedOf, HEAD_LF_MD5, nextFreePort } from './lib-r20.mjs';

const qb = assertQuietBox();
const phases = (process.argv[2] || 'a4,a7,a1,a2,a3,a5,a6,phone').split(',');
const HEAD = join(BUILD, 'head-tree-la-' + Date.now());
const OUT = join(BUILD, 'layer-a');
mkdirSync(OUT, { recursive: true });
const R20MD5 = md5File(join(ROOT, 'js/xlplay.js'));
const TIMING = new Set(['A1', 'A2', 'A5', 'A6', 'A7']);
let port = 5810 + Math.floor(Math.random() * 60);
const ROWS = join(OUT, 'rows.jsonl');
const BUDGETUP_ANCHOR = 'var S41_DISP_LATE_BYTES_PER_FIGURE = 12 * 1024 * 1024;';

function fmt(c, r) {
  if (!r) return 'NO ROW';
  const L = r.last10 || {}, P = r.product || {};
  const base = `hz=${r.displayRefresh && r.displayRefresh.hz} chrome.exe=${r.chromeExeBeforeLaunch} served=${r.servedMd5} pageErrors=${r.pageErrors} launchedFlagsOk=${r.launchedFlagsOk} maxRafGapLast10=${r.maxRafGapMsLast10 ?? 'n/a'}ms paints/s=${r.paintsPerSec} absent=[${(r.absent || []).join('; ')}]`;
  if (c === 'A1') return `${base} | last10 lateFill/s=${L.lateFillPerSec} firstDemand/s=${L.firstDemandPerSec} nonFillOffPaint/s=${L.nonFillOffPaintPerSec} | first10 lateFill/s=${r.first10 && r.first10.lateFillPerSec} | evictedΔarm=${P.lateEvictedDelta} | census=${JSON.stringify(r.phoneCensus || P.residentCells)}`;
  if (c === 'A2') return `${base} | last10 directBody/paint=${L.productDirectBodyPerPaint} directRim/paint=${L.productDirectRimPerPaint} lateHits/paint=${L.lateHitsPerPaint} | split win=${JSON.stringify(r.split && r.split.win)}`;
  if (c === 'A3') return `${base} | lateAttrib=${JSON.stringify(r.lateAttrib)} | evictedΔarm=${P.lateEvictedDelta} evictedΔlast10=${P.lateEvictedLast10}`;
  if (c === 'A4') { const a = r.a4r20 || {}; return `${base} | MEASURED two-figure ${a.MEASURED_twoFigureMiB} MiB | PROJECTED six-figure (x3, not measured) ${a.PROJECTED_sixFigureMiB_x3_notMeasured} MiB | strips ${a.strips} records ${a.recordBytes} B late ${a.lateBytes} B in ${a.lateAllocations} | last30 ${JSON.stringify(a.last30)} | armSecs ${a.armSecs}`; }
  if (c === 'A5') return `${base} | last10 toDataURL/s=${L.toDataURLPerSec} | census=${JSON.stringify(r.phoneCensus)}`;
  if (c === 'A6') return `${base} | last10 readback Mpx/s in-paint=${L.readbackMpxInPerSec} off-paint=${L.readbackMpxOffPerSec} | census=${JSON.stringify(r.phoneCensus)}`;
  if (c === 'A7') return `hz=${r.displayRefresh && r.displayRefresh.hz} chrome.exe=${r.chromeExeBeforeLaunch} served=${r.servedMd5} pageErrors=${r.pageErrors} launchedFlagsOk=${r.launchedFlagsOk} grep(s41DispFillSlice)=${r.grepFillSlice} slicesTimed=${r.slicesTimed}/${r.fixedN} in ${r.windowSec}s p50=${r.p50} p95=${r.p95} p99=${r.p99} max=${r.max}ms overLine=${r.overLine} sweepSteps=${r.sweepSteps} status=${r.status}`;
  return base;
}
function runChild(file, env, timeoutMs) {
  return new Promise((res) => {
    const ch = spawn(process.execPath, [join(BUILD, file)], { cwd: ROOT, env, windowsHide: true });
    let out = '', err = '', done = false;
    ch.stdout.on('data', (d) => { out += d; }); ch.stderr.on('data', (d) => { err += d; });
    const to = setTimeout(() => { if (!done) { out += `\nDRIVER TIMEOUT ${timeoutMs} ms: killing own child pid ${ch.pid} (/T)\n`; spawn('taskkill', ['/PID', String(ch.pid), '/T', '/F'], { windowsHide: true }); } }, timeoutMs);
    ch.on('close', (code, signal) => { done = true; clearTimeout(to); res({ status: code, signal, stdout: out, stderr: err }); });
  });
}
async function arm(c, file, tree, control, opt = {}) {
  const tag = `${c}-${tree}-${control || 'main'}${opt.phone ? '-phone' : ''}${opt.suffix || ''}`;
  const dir = join(OUT, c, tag); mkdirSync(dir, { recursive: true });
  const game = tree === 'head' ? HEAD : ROOT;
  const vmd5 = tree === 'head' ? md5File(join(HEAD, 'js/xlplay.js')) : R20MD5;
  const secs = opt.secs || 50;
  const budgetMs = opt.budgetMs || ((secs + 90) * 1000 + 20000);
  const where = `layer=A crit=${c} tree=${tree}${tree === 'head' ? '(LF 18650781)' : '(r20 ' + R20MD5.slice(0, 8) + ')'} cast=s41 viewport=${opt.phone ? 'phone 412x915 dpr2.625' : 'desktop 1600x900 dpr1'} throttle=4x control=${control || 'none'} secs=${secs}`;
  if (Date.now() + budgetMs > STOP_MARK) { log(`LAYER-A ${tag} ${where} NOT LAUNCHED (NOT REACHED): it could not finish before the 2 h 30 stop mark`); appendFileSync(ROWS, JSON.stringify({ c, tag, tree, control: control || '', phone: !!opt.phone, exit: null, began: new Date().toISOString(), notReached: 'stop mark', row: null }) + '\n'); return null; }
  if (tree === 'head' && control === 'budgetup') {
    const g = readFileSync(join(HEAD, 'js/xlplay.js'), 'utf8').split(BUDGETUP_ANCHOR).length - 1;
    if (g === 0) { log(`LAYER-A ${tag} ${where} named N-A row: the budgetup anchor "${BUDGETUP_ANCHOR}" greps 0 on the LF HEAD file (asserted absence; not launched)`);
      appendFileSync(ROWS, JSON.stringify({ c, tag, tree, control, phone: false, exit: null, began: new Date().toISOString(), naRow: { clause: 'cA4 budgetup on HEAD', anchorGrep: 0, status: 'N-A asserted absence' }, row: null }) + '\n'); return null; }
  }
  const env = { ...process.env, VGAME: game, VMD5: vmd5, VPORT: String((port = nextFreePort(port + 1))), VOUT: dir, VTAG: tag, VCONTROL: control || '', VSECS: String(secs), VSETTLE_MS: '10000', VTHR: '4', VPHONE: opt.phone ? '1' : '0', VK: '3' };
  const chromeBefore = chromeCount();
  const pre = await measureWindow(10000);
  const began = new Date().toISOString();
  const meter = await new LoadMeter().start();
  const r = await runChild(file, env, budgetMs + 60000);
  const armLoad = await meter.stop();
  const loaded = loadedOf(pre, armLoad);
  writeFileSync(join(dir, 'run.log'), (r.stdout || '') + (r.stderr || '') + `\nEXIT=${r.status} SIGNAL=${r.signal} BEGAN=${began} ENDED=${new Date().toISOString()}\n`);
  let row = null;
  try { row = JSON.parse(readFileSync(join(dir, `vero-${tag}.json`), 'utf8')).row; } catch { }
  const load = { chromeExeBeforeLaunch: chromeBefore, pre10s: pre, arm: armLoad, loaded, rule: 'foreign = system - own; LOADED if foreign > 60 % over the 10 s before or over the arm' };
  const box = `load pre10s sys ${pre.systemPct}% own ${pre.ownPct}% foreign ${pre.foreignPct}% | arm sys ${armLoad.systemPct}% own ${armLoad.ownPct}% foreign ${armLoad.foreignPct}% | chrome.exe before ${chromeBefore}${loaded ? ' | LOADED' : ''}`;
  if (r.status !== 0 || !row) log(`LAYER-A ${tag} ${where} EXIT=${r.status} -> INVALID (no row) ${box}. tail: ${((r.stderr || '') + (r.stdout || '')).replace(/\s+/g, ' ').slice(-400)}`);
  else log(`LAYER-A ${tag} ${where} ${box} ${fmt(c, row)}`);
  appendFileSync(ROWS, JSON.stringify({ c, tag, tree, control: control || '', phone: !!opt.phone, exit: r.status, began, load, row: row ? { ...row, samplesMs: undefined } : null }) + '\n');
  if (loaded && TIMING.has(c) && !opt.isRerun) {
    log(`LAYER-A ${tag}: LOADED timing arm (foreign pre ${pre.foreignPct}% / arm ${armLoad.foreignPct}%) -> neither pass nor fail; re-run once`);
    return arm(c, file, tree, control, { ...opt, suffix: (opt.suffix || '') + '-rerun', isRerun: true });
  }
  return row;
}
try {
  const hm = makeHeadTree(HEAD);
  log(`LAYER-A driver start phases=[${phases.join(',')}] QUIET-BOX-CONFIRMED md5 ${qb}; LF HEAD tree in-repo ${HEAD.slice(ROOT.length + 1)} md5 ${hm} (asserted ${HEAD_LF_MD5}) with node_modules junction; r20 md5 ${R20MD5}; one server+Chrome per launch, strict port, closed in each harness finally.`);
  for (const ph of phases) {
    if (ph === 'a4') {
      /* item-1 must-fail first: a HEAD arm stopped at 50 s must read UNSATURATED (strips < 364) */
      await arm('A4', 'a4c-r20.mjs', 'head', '', { suffix: '-mf50s', secs: 50 });
      await arm('A4', 'a4c-r20.mjs', 'head', '', { suffix: '-p1', secs: 150 });
      await arm('A4', 'a4c-r20.mjs', 'r20', '', { suffix: '-p1', secs: 150 });
      await arm('A4', 'a4c-r20.mjs', 'r20', 'budgetup', { suffix: '-cA4', secs: 150 });
      await arm('A4', 'a4c-r20.mjs', 'head', 'budgetup', { suffix: '-cA4', secs: 150 });
      await arm('A4', 'a4c-r20.mjs', 'r20', '', { suffix: '-p2', secs: 150 });
      await arm('A4', 'a4c-r20.mjs', 'head', '', { suffix: '-p2', secs: 150 });
    }
    if (ph === 'a4force') await arm('A4', 'a4c-r20.mjs', 'r20', 'cA4', { suffix: '-forcewant-reported', secs: 150 });
    if (ph === 'a7') {
      for (let k = 1; k <= 5; k++) await arm('A7', 'a7c-r20.mjs', 'r20', 'nodeadlineforcewant', { suffix: '-mf' + k, budgetMs: 200000 });
      for (let k = 1; k <= 5; k++) await arm('A7', 'a7c-r20.mjs', 'r20', '', { suffix: '-arm' + k, budgetMs: 200000 });
      await arm('A7', 'a7c-r20.mjs', 'head', '', { suffix: '-absence', budgetMs: 200000 });
    }
    if (ph === 'a1') {
      for (let p = 1; p <= 5; p++) {
        const order = p % 2 ? [['head', ''], ['r20', ''], ['r20', 'nocache']] : [['r20', 'nocache'], ['r20', ''], ['head', '']];
        for (const [t, ctl] of order) await arm('A1', 'a1c-r20.mjs', t, ctl, { suffix: '-p' + p });
      }
      await arm('A1', 'a1c-r20.mjs', 'r20', 'cA1'); await arm('A1', 'a1c-r20.mjs', 'head', 'cA1');
    }
    if (ph === 'a2') {
      for (let p = 1; p <= 2; p++) {
        const order = p % 2 ? ['split', 'splitnocache'] : ['splitnocache', 'split'];
        for (const ctl of order) await arm('A2', 'a2c-r20.mjs', 'r20', ctl, { suffix: '-p' + p });
      }
      await arm('A2', 'a2c-r20.mjs', 'head', '', { suffix: '-absence' });
      await arm('A2', 'a2c-r20.mjs', 'r20', 'cA2'); await arm('A2', 'a2c-r20.mjs', 'r20', 'cA2rim');
    }
    if (ph === 'a3') { await arm('A3', 'a3c-r20.mjs', 'r20', 'a3force', { secs: 150 }); await arm('A3', 'a3c-r20.mjs', 'head', '', { suffix: '-absence' }); }
    for (const [ph2, file, ctl] of [['a5', 'a5c-r20.mjs', 'cA5'], ['a6', 'a6c-r20.mjs', 'cA6']]) if (ph === ph2) {
      const C = ph2.toUpperCase();
      await arm(C, file, 'head', '', { secs: 30 }); await arm(C, file, 'r20', '', { secs: 30 });
      await arm(C, file, 'r20', ctl, { secs: 30 }); await arm(C, file, 'head', ctl, { secs: 30 });
    }
    if (ph === 'phone') {
      /* the phone census launch per tree (vacuity law N = 20): A1 / A5 / A6 phone read their N-A from it */
      await arm('A1', 'a1c-r20.mjs', 'r20', '', { phone: true, secs: 30 }); await arm('A1', 'a1c-r20.mjs', 'head', '', { phone: true, secs: 30 });
    }
  }
} finally {
  removeHeadTree(HEAD);
  log(`LAYER-A driver end phases=[${phases.join(',')}]; LF HEAD tree removed in finally (exists after: ${existsSync(HEAD)})`);
}
