/* Round 19 LAYER A driver (copied from round-18 la-run.mjs; r19 harness files; forcewant arms; stop-mark guard per arm). One launch at a time (one strict-port server per launch, closed
 * in the harness finally), HEAD only as the LF archive tree created here and removed in the finally.
 * Usage: node la-run.mjs <phase[,phase...]>   phases: a1 a2 a4 a3 a7 a5 a6 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync, existsSync, appendFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, CONT, log, md5File, makeHeadTree, removeHeadTree, STOP_MARK, cpuLoad, chromeCount } from './lib.mjs';

const phases = (process.argv[2] || 'a1,a2,a4,a3,a7,a5,a6').split(',');
const HEAD = join(CONT, 'head-tree-la-' + Date.now());
const OUT = join(CONT, 'layer-a');
mkdirSync(OUT, { recursive: true });
const R18MD5 = md5File(join(ROOT, 'js/xlplay.js')); /* the r19 product; name kept from the r18 driver */

let port = 5700 + Math.floor(Math.random() * 40);
const ROWS = join(OUT, 'rows.jsonl');
function fmt(c, r) {
  if (!r) return 'NO ROW';
  const L = r.last10 || {}, P = r.product || {};
  const base = `hz=${r.displayRefresh && r.displayRefresh.hz} chrome.exe=${r.chromeExeBeforeLaunch} served=${r.servedMd5} pageErrors=${r.pageErrors} maxRafGapLast10=${r.maxRafGapMsLast10 ?? 'n/a'}ms paints/s=${r.paintsPerSec} absent=[${(r.absent || []).join('; ')}]`;
  if (c === 'A1') return `${base} | last10 lateFill/s=${L.lateFillPerSec} firstDemand/s=${L.firstDemandPerSec} nonFillOffPaint/s=${L.nonFillOffPaintPerSec} offPaint/s=${L.offPaintPerSec} | first10 lateFill/s=${r.first10 && r.first10.lateFillPerSec} | evictedΔarm=${P.lateEvictedDelta} evictedΔlast10=${P.lateEvictedLast10} | census=${JSON.stringify(r.phoneCensus || P.residentCells)}`;
  if (c === 'A2') return `${base} | last10 directBody/paint=${L.productDirectBodyPerPaint} directRim/paint=${L.productDirectRimPerPaint} lateHits/paint=${L.lateHitsPerPaint} paints=${L.paints} | split win=${JSON.stringify(r.split && r.split.win)} admitted=${r.split && r.split.admitted} refused=${r.split && r.split.refused} | evictedΔlast10=${P.lateEvictedLast10}`;
  if (c === 'A3') return `${base} | lateAttrib=${JSON.stringify(r.lateAttrib)} | evictedΔarm=${P.lateEvictedDelta} evictedΔlast10=${P.lateEvictedLast10}`;
  if (c === 'A4') return `${base} | observed2fig=${P.observedMb}MB (records ${P.instrument && P.instrument.recordBytes} B in ${P.instrument && P.instrument.recordAllocations} allocs + late ${P.instrument && P.instrument.lateBytes} B in ${P.instrument && P.instrument.lateAllocations}) sixFigureProjection=${P.sixFigureProjectionMb}MB | productConstant-derived lateMax=${P.lateMaxMb}MB (NOT used) | census=${JSON.stringify(r.phoneCensus || P.residentCells)}`;
  if (c === 'A5') return `${base} | last10 toDataURL/s=${L.toDataURLPerSec} | census=${JSON.stringify(r.phoneCensus)}`;
  if (c === 'A6') return `${base} | last10 readback Mpx/s in-paint=${L.readbackMpxInPerSec} off-paint=${L.readbackMpxOffPerSec} | census=${JSON.stringify(r.phoneCensus)}`;
  if (c === 'R1') return `hz=${r.displayRefresh && r.displayRefresh.hz} chrome.exe=${r.chromeExeBeforeLaunch} served=${r.servedMd5} pageErrors=${r.pageErrors} status=${r.status} worstLsb=${r.worstLsb} fixedWidths=${JSON.stringify(r.fixedWidths)} keys=${JSON.stringify((r.keys || []).map((k) => k.key + ':' + k.max))} settledForm=${JSON.stringify(r.briefSettledForm)}`;
  if (c === 'A7') return `hz=${r.displayRefresh && r.displayRefresh.hz} chrome.exe=${r.chromeExeBeforeLaunch} served=${r.servedMd5} pageErrors=${r.pageErrors} grep(s41DispFillSlice)=${r.grepFillSlice} slicesTimed=${r.slicesTimed}/${r.fixedN} in ${r.windowSec}s p50=${r.p50} p95=${r.p95} p99=${r.p99} max=${r.max}ms overLine=${r.overLine} status=${r.status}`;
  return base;
}
function arm(c, file, tree, control, opt = {}) {
  const tag = `${c}-${tree}-${control || 'main'}${opt.phone ? '-phone' : ''}${opt.suffix || ''}`;
  const dir = join(OUT, c, tag); mkdirSync(dir, { recursive: true });
  const game = tree === 'head' ? HEAD : ROOT;
  const vmd5 = tree === 'head' ? md5File(join(HEAD, 'js/xlplay.js')) : R18MD5;
  const env = { ...process.env, VGAME: game, VMD5: vmd5, VPORT: String(port++), VOUT: dir, VTAG: tag, VCONTROL: control || '', VSECS: String(opt.secs || 50), VSETTLE_MS: '10000', VTHR: '4', VPHONE: opt.phone ? '1' : '0', VK: '3' };
  const began = new Date().toISOString();
  if (Date.now() + (opt.budgetMs || 120000) > STOP_MARK) { log(`LAYER-A ${tag} NOT LAUNCHED (NOT-RUN): it could not finish before the 2 h 30 stop mark`); return null; }
  const box = `cpu=${cpuLoad()}% chrome.exe=${chromeCount()}`;
  const r = spawnSync(process.execPath, [join(CONT, file)], { cwd: ROOT, env, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: 420000 });
  writeFileSync(join(dir, 'run.log'), (r.stdout || '') + (r.stderr || '') + `\nEXIT=${r.status} SIGNAL=${r.signal} BEGAN=${began} ENDED=${new Date().toISOString()}\n`);
  let row = null;
  try { row = JSON.parse(readFileSync(join(dir, `vero-${tag}.json`), 'utf8')).row; } catch { }
  const where = `layer=A crit=${c} tree=${tree}${tree === 'head' ? '(LF 18650781)' : '(r19 ' + R18MD5.slice(0, 8) + ')'} cast=s41 viewport=${opt.phone ? 'phone 412x915 dpr2.625' : 'desktop 1600x900 dpr1'} throttle=4x control=${control || 'none'}`;
  if (r.status !== 0 || !row) {
    log(`LAYER-A ${tag} ${where} EXIT=${r.status} -> INVALID (no row) ${box}. tail: ${((r.stderr || '') + (r.stdout || '')).replace(/\s+/g, ' ').slice(-400)}`);
  } else {
    log(`LAYER-A ${tag} ${where} ${box} ${fmt(c, row)} | r19=${JSON.stringify(row.r19 || null)}`);
  }
  appendFileSync(ROWS, JSON.stringify({ c, tag, tree, control: control || '', phone: !!opt.phone, exit: r.status, began, row: row ? { ...row, samplesMs: undefined } : null }) + '\n');
  return row;
}
try {
  const hm = makeHeadTree(HEAD);
  log(`LAYER-A driver start phases=[${phases.join(',')}] LF HEAD tree in-repo ${HEAD.slice(ROOT.length + 1)} md5 ${hm} (asserted 18650781923c1e7ad875167239c99625) with node_modules junction; r19 md5 ${R18MD5}; one server+Chrome per launch, strict port, closed in each harness finally.`);
  for (const ph of phases) {
    if (ph === 'a3') { arm('A3', 'a3c-r19.mjs', 'r19', 'a3force'); arm('A3', 'a3c-r19.mjs', 'head', '', { suffix: '-absence' }); }
    if (ph === 'a4') {
      arm('A4', 'a4c-r19.mjs', 'head', '', { suffix: '-p1' }); arm('A4', 'a4c-r19.mjs', 'r19', '', { suffix: '-p1' });
      arm('A4', 'a4c-r19.mjs', 'head', '', { suffix: '-p2' }); arm('A4', 'a4c-r19.mjs', 'r19', '', { suffix: '-p2' });
      arm('A4', 'a4c-r19.mjs', 'r19', 'cA4'); arm('A4', 'a4c-r19.mjs', 'head', 'cA4');
    }
    if (ph === 'a7') {
      arm('A7', 'a7c-r19.mjs', 'r19', 'nodeadline', { suffix: '-mustfail', budgetMs: 150000 });
      for (let k = 1; k <= 5; k++) arm('A7', 'a7c-r19.mjs', 'r19', '', { suffix: '-arm' + k, budgetMs: 150000 });
      arm('A7', 'a7c-r19.mjs', 'head', '', { suffix: '-absence', budgetMs: 150000 });
    }
    if (ph === 'a1') {
      for (let p = 1; p <= 5; p++) {
        const order = p % 2 ? [['head', ''], ['r19', ''], ['r19', 'nocache']] : [['r19', 'nocache'], ['r19', ''], ['head', '']];
        for (const [t, ctl] of order) arm('A1', 'a1c-r19.mjs', t, ctl, { suffix: '-p' + p });
      }
      arm('A1', 'a1c-r19.mjs', 'r19', 'cA1'); arm('A1', 'a1c-r19.mjs', 'head', 'cA1');
    }
    if (ph === 'a1more') { for (let p = 6; p <= 7; p++) { const order = p % 2 ? [['head', ''], ['r19', ''], ['r19', 'nocache']] : [['r19', 'nocache'], ['r19', ''], ['head', '']]; for (const [t, ctl] of order) arm('A1', 'a1c-r19.mjs', t, ctl, { suffix: '-p' + p }); } }
    if (ph === 'a2') {
      for (let p = 1; p <= 2; p++) {
        const order = p % 2 ? ['split', 'splitnocache'] : ['splitnocache', 'split'];
        for (const ctl of order) arm('A2', 'a2c-r19.mjs', 'r19', ctl, { suffix: '-p' + p });
      }
      arm('A2', 'a2c-r19.mjs', 'head', '', { suffix: '-absence' });
      arm('A2', 'a2c-r19.mjs', 'r19', 'cA2'); arm('A2', 'a2c-r19.mjs', 'r19', 'cA2rim');
    }
    for (const [ph2, file, ctl] of [['a5', 'a5c-r19.mjs', 'cA5'], ['a6', 'a6c-r19.mjs', 'cA6']]) if (ph === ph2) {
      const C = ph2.toUpperCase();
      arm(C, file, 'head', '', { secs: 30 }); arm(C, file, 'r19', '', { secs: 30 });
      arm(C, file, 'r19', ctl, { secs: 30 }); arm(C, file, 'head', ctl, { secs: 30 });
    }
    if (ph === 'a1fin') {
      /* A1 pair 5 (its r19 arm was killed by my driver stop at 13:57:48Z) and the cA1 controls on both trees */
      for (const [t, ctl] of [['head', ''], ['r19', ''], ['r19', 'nocache']]) arm('A1', 'a1c-r19.mjs', t, ctl, { suffix: '-p5' });
      arm('A1', 'a1c-r19.mjs', 'r19', 'cA1'); arm('A1', 'a1c-r19.mjs', 'head', 'cA1');
    }
    if (ph === 'along') {
      /* U3 saturation: the 50 s r19 arms were still growing (10.7 / 13.5 % in the last 10 s), so the
       * r19 A4 arm and the two forcewant arms run 150 s; HEAD saturates (0.000 %) and its -p2 arm of this
       * same session is the pair's HEAD half (measured first). */
      arm('A4', 'a4c-r19.mjs', 'r19', '', { suffix: '-p3', secs: 150, budgetMs: 230000 });
      arm('A4', 'a4c-r19.mjs', 'r19', 'cA4', { suffix: '-long', secs: 150, budgetMs: 230000 });
      arm('A3', 'a3c-r19.mjs', 'r19', 'a3force', { suffix: '-long', secs: 150, budgetMs: 230000 });
    }
    if (ph === 'phone') {
      arm('A1', 'a1c-r19.mjs', 'r19', '', { phone: true, secs: 30 }); arm('A1', 'a1c-r19.mjs', 'head', '', { phone: true, secs: 30 });
    }
  }
} finally {
  removeHeadTree(HEAD);
  log(`LAYER-A driver end phases=[${phases.join(',')}]; LF HEAD tree removed in finally (exists after: ${existsSync(HEAD)})`);
}
