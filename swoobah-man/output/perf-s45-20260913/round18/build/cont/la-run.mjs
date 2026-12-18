/* Round 18 continuation LAYER A driver. One launch at a time (one strict-port server per launch, closed
 * in the harness finally), HEAD only as the LF archive tree created here and removed in the finally.
 * Usage: node la-run.mjs <phase[,phase...]>   phases: a1 a2 a4 a3 a7 a5 a6 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync, existsSync, appendFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, CONT, log, md5File, makeHeadTree, removeHeadTree, STOP_MARK } from './lib.mjs';

const phases = (process.argv[2] || 'a1,a2,a4,a3,a7,a5,a6').split(',');
const HEAD = join(CONT, 'head-tree-la-' + Date.now());
const OUT = join(CONT, 'layer-a');
mkdirSync(OUT, { recursive: true });
const R18MD5 = md5File(join(ROOT, 'js/xlplay.js'));
const R13 = join(ROOT, 'optimization/_xlplay-r13-backup.js');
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
  const vmd5 = tree === 'head' ? md5File(join(HEAD, 'js/xlplay.js')) : tree === 'r13' ? md5File(R13) : R18MD5;
  const env = { ...process.env, VGAME: game, VMD5: vmd5, VPORT: String(port++), VOUT: dir, VTAG: tag, VCONTROL: control || '', VSECS: String(opt.secs || 50), VSETTLE_MS: '10000', VTHR: '4', VPHONE: opt.phone ? '1' : '0', VK: '3' };
  if (tree === 'r13') env.VXLPLAY = R13;
  const began = new Date().toISOString();
  if (Date.now() > STOP_MARK) { log(`LAYER-A ${tag} NOT LAUNCHED: past the 2 h 30 stop mark`); return null; }
  const r = spawnSync(process.execPath, [join(CONT, file)], { cwd: ROOT, env, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: 420000 });
  writeFileSync(join(dir, 'run.log'), (r.stdout || '') + (r.stderr || '') + `\nEXIT=${r.status} SIGNAL=${r.signal} BEGAN=${began} ENDED=${new Date().toISOString()}\n`);
  let row = null;
  try { row = JSON.parse(readFileSync(join(dir, `vero-${tag}.json`), 'utf8')).row; } catch { }
  const where = `layer=A crit=${c} tree=${tree}${tree === 'head' ? '(LF 18650781)' : tree === 'r13' ? '(r13 backup a3ede3a5, must-fail)' : '(r18 ' + R18MD5.slice(0, 8) + ')'} cast=s41 viewport=${opt.phone ? 'phone 412x915 dpr2.625' : 'desktop 1600x900 dpr1'} throttle=4x control=${control || 'none'}`;
  if (r.status !== 0 || !row) {
    log(`LAYER-A ${tag} ${where} EXIT=${r.status} -> INVALID (no row). tail: ${((r.stderr || '') + (r.stdout || '')).replace(/\s+/g, ' ').slice(-400)}`);
  } else {
    log(`LAYER-A ${tag} ${where} ${fmt(c, row)}`);
  }
  appendFileSync(ROWS, JSON.stringify({ c, tag, tree, control: control || '', phone: !!opt.phone, exit: r.status, began, row: row ? { ...row, samplesMs: undefined } : null }) + '\n');
  return row;
}
try {
  const hm = makeHeadTree(HEAD);
  log(`LAYER-A driver start phases=[${phases.join(',')}] LF HEAD tree in-repo ${HEAD.slice(ROOT.length + 1)} md5 ${hm} (asserted 18650781923c1e7ad875167239c99625) with node_modules junction; r18 md5 ${R18MD5}; one server+Chrome per launch, strict port, closed in each harness finally.`);
  for (const ph of phases) {
    if (ph === 'a1') {
      for (let p = 1; p <= 5; p++) {
        const order = p % 2 ? [['head', ''], ['r18', ''], ['r18', 'nocache']] : [['r18', 'nocache'], ['r18', ''], ['head', '']];
        for (const [t, ctl] of order) arm('A1', 'a1c-r18.mjs', t, ctl, { suffix: '-p' + p });
      }
      arm('A1', 'a1c-r18.mjs', 'r18', 'cA1'); arm('A1', 'a1c-r18.mjs', 'head', 'cA1');
      arm('A1', 'a1c-r18.mjs', 'r18', '', { phone: true }); arm('A1', 'a1c-r18.mjs', 'head', '', { phone: true });
    }
    if (ph === 'a3redo') { arm('A3', 'a3c-r18.mjs', 'r18', 'cA3', { suffix: '-t2' }); arm('A3', 'a3c-r18.mjs', 'r18', '', { suffix: '-t2' }); }
    if (ph === 'a3lite') { arm('A3', 'a3c-r18.mjs', 'r18', 'cA3'); arm('A3', 'a3c-r18.mjs', 'r18', ''); arm('A3', 'a3c-r18.mjs', 'head', ''); }
    if (ph === 'a4lite') {
      arm('A4', 'a4c-r18.mjs', 'head', '', { suffix: '-p1' }); arm('A4', 'a4c-r18.mjs', 'r18', '', { suffix: '-p1' });
      arm('A4', 'a4c-r18.mjs', 'r18', 'cA4'); arm('A4', 'a4c-r18.mjs', 'head', 'cA4'); arm('A4', 'a4c-r18.mjs', 'r18', 'budgetup');
    }
    if (ph === 'a2lite') {
      arm('A2', 'a2c-r18.mjs', 'r18', 'split', { suffix: '-p1' }); arm('A2', 'a2c-r18.mjs', 'r18', 'splitnocache', { suffix: '-p1' });
      arm('A2', 'a2c-r18.mjs', 'head', '', { suffix: '-absence' }); arm('A2', 'a2c-r18.mjs', 'r18', 'cA2'); arm('A2', 'a2c-r18.mjs', 'r18', 'cA2rim');
    }
    if (ph === 'a1rest') {
      arm('A1', 'a1c-r18.mjs', 'r18', 'cA1'); arm('A1', 'a1c-r18.mjs', 'head', 'cA1');
      for (const [t, ctl] of [['r18', ''], ['head', '']]) arm('A1', 'a1c-r18.mjs', t, ctl, { suffix: '-p4' });
      for (const [t, ctl] of [['head', ''], ['r18', ''], ['r18', 'nocache']]) arm('A1', 'a1c-r18.mjs', t, ctl, { suffix: '-p5' });
      for (const [t, ctl] of [['r18', 'nocache'], ['r18', ''], ['head', '']]) arm('A1', 'a1c-r18.mjs', t, ctl, { suffix: '-p6' });
    }
    if (ph === 'a1extra') {
      /* replacement triple for a pair that came back INVALID (no row); same harness file, same order rule */
      for (const [t, ctl] of [['r18', 'nocache'], ['r18', ''], ['head', '']]) arm('A1', 'a1c-r18.mjs', t, ctl, { suffix: '-p6' });
    }
    if (ph === 'r1') {
      for (const [t, ctl, sfx] of [['r18', '', '-run1'], ['head', '', '-run1'], ['r18', '', '-run2'], ['r18', 'cR1', ''], ['r18', '', '-run3'], ['head', 'cR1', '']]) {
        const row = arm('R1', 'r1c-r18.mjs', t, ctl, { suffix: sfx, phone: true });
        appendFileSync(join(OUT, 'r1-rows.jsonl'), JSON.stringify({ tree: t, control: ctl, tag: 'R1-' + t + '-' + (ctl || 'main') + sfx, row }) + String.fromCharCode(10));
      }
    }
    if (ph === 'a2') {
      for (let p = 1; p <= 3; p++) {
        const order = p % 2 ? ['split', 'splitnocache'] : ['splitnocache', 'split'];
        if (p === 2) arm('A2', 'a2c-r18.mjs', 'head', '', { suffix: '-absence' });
        for (const ctl of order) arm('A2', 'a2c-r18.mjs', 'r18', ctl, { suffix: '-p' + p });
      }
      arm('A2', 'a2c-r18.mjs', 'r18', 'cA2'); arm('A2', 'a2c-r18.mjs', 'r18', 'cA2rim');
    }
    if (ph === 'a4') {
      arm('A4', 'a4c-r18.mjs', 'head', '', { suffix: '-p1' }); arm('A4', 'a4c-r18.mjs', 'r18', '', { suffix: '-p1' });
      arm('A4', 'a4c-r18.mjs', 'r18', '', { suffix: '-p2' }); arm('A4', 'a4c-r18.mjs', 'head', '', { suffix: '-p2' });
      arm('A4', 'a4c-r18.mjs', 'head', 'cA4'); arm('A4', 'a4c-r18.mjs', 'r18', 'cA4');
      arm('A4', 'a4c-r18.mjs', 'r18', 'budgetup');
      arm('A4', 'a4c-r18.mjs', 'head', '', { phone: true }); arm('A4', 'a4c-r18.mjs', 'r18', '', { phone: true });
    }
    if (ph === 'a3') {
      arm('A3', 'a3c-r18.mjs', 'r18', ''); arm('A3', 'a3c-r18.mjs', 'head', ''); arm('A3', 'a3c-r18.mjs', 'r18', 'cA3'); arm('A3', 'a3c-r18.mjs', 'head', 'cA3');
    }
    if (ph === 'a7') {
      for (let k = 1; k <= 5; k++) arm('A7', 'a7c-r18.mjs', 'r18', '', { suffix: '-arm' + k });
      arm('A7', 'a7c-r18.mjs', 'head', '', { suffix: '-arm1' });
      arm('A7', 'a7c-r18.mjs', 'r13', '', { suffix: '-mustfail' });
    }
    for (const [ph2, file, ctl] of [['a5', 'a5c-r18.mjs', 'cA5'], ['a6', 'a6c-r18.mjs', 'cA6']]) if (ph === ph2) {
      const C = ph2.toUpperCase();
      for (const phone of [false, true]) {
        arm(C, file, 'r18', '', { phone, secs: 30 }); arm(C, file, 'head', '', { phone, secs: 30 });
        arm(C, file, 'head', ctl, { phone, secs: 30 }); arm(C, file, 'r18', ctl, { phone, secs: 30 });
      }
    }
  }
} finally {
  removeHeadTree(HEAD);
  log(`LAYER-A driver end phases=[${phases.join(',')}]; LF HEAD tree removed in finally (exists after: ${existsSync(HEAD)})`);
}
