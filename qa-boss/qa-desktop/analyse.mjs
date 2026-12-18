// Turns qa-boss/qa-desktop/desktop-report.json into the per-item PASS/FAIL verdicts the brief asks
// for. Pure analysis — reads the measured JSON, asserts nothing it did not measure.
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
const HERE = dirname(fileURLToPath(import.meta.url));
const file = process.argv[2] || join(HERE, 'desktop-report.json');
const L = JSON.parse(readFileSync(file, 'utf8'));
const NEW = ['gargoyle-spear', 'lich-scythe', 'oni-tetsubo'];
const isNewSrc = (s) => NEW.some((n) => s.startsWith('characters/' + n + '/'));
const idOf = (s) => NEW.find((n) => s.startsWith('characters/' + n + '/'));

const facing = { p1: [], p2: [] };
for (const r of L) {
  console.log('\n############ ' + r.tag + (r.fatal ? '  FATAL: ' + r.fatal : ''));
  if (r.fatal) continue;
  console.log(' viewport measured : ' + JSON.stringify(r.viewportSeen));
  console.log(' flow              : ' + r.modeTitle + ' -> ' + r.selectTitle + ' -> name plate "' + r.selectName + '"');
  console.log(' tiles offered     : ' + JSON.stringify(r.tilesBefore));
  console.log(' nameplates         : p1=' + r.p1Name + '  p2=' + r.p2Name);
  console.log(' exchanges clicked : ' + r.exchanges + ' | match1 receipt=' + r.reachedReceipt + ' | match2 receipt=' + r.reachedReceipt2);
  console.log(' match1            : ' + JSON.stringify(r.match1));
  console.log(' match2            : ' + JSON.stringify(r.match2));

  // 2a TILE
  const t = r.tile;
  const okTile = t && t.img && t.img.complete && t.img.nw > 0 && t.img.src === 'enemies/' + r.fighter + '.webp';
  console.log(' 2a TILE CUTOUT    : ' + (okTile ? 'PASS' : 'FAIL') + '  src=' + (t && t.img && t.img.src) +
    ' natural=' + (t && t.img && (t.img.nw + 'x' + t.img.nh)) + ' complete=' + (t && t.img && t.img.complete) +
    ' rect=' + JSON.stringify(t && t.rect) + ' cropTransform=' + (t && t.cropTransform) + ' P1chip=' + (t && t.hasP1Chip));

  // 2b SELECT PREVIEW
  const p1p = (r.selectPreview || []).find((p) => p.slot === 'p1');
  const p2p = (r.selectPreview || []).find((p) => p.slot === 'p2');
  const advOk = r.selectPreviewAdvance && p1p && p1p.video && r.selectPreviewAdvance[0] !== p1p.video.currentTime;
  const okPrev = p1p && p1p.video && p1p.video.src === 'characters/' + r.fighter + '/idle.webm' && p1p.video.readyState >= 2 && !p1p.video.paused && p1p.video.currentTime > 0;
  console.log(' 2b SELECT PREVIEW : ' + (okPrev ? 'PASS' : 'FAIL') + '  p1 video=' + (p1p && p1p.video && p1p.video.src) +
    ' rs=' + (p1p && p1p.video && p1p.video.readyState) + ' paused=' + (p1p && p1p.video && p1p.video.paused) +
    ' ct=' + (p1p && p1p.video && p1p.video.currentTime) + ' -> ' + (r.selectPreviewAdvance && r.selectPreviewAdvance[0]) + ' (advanced=' + !!advOk + ')');
  console.log('    preview p1 inner transform: computed="' + (p1p && p1p.innerComputedTransform) + '" inline="' + (p1p && p1p.innerInlineTransform) + '"');
  console.log('    preview p2 (' + (p2p && p2p.video && p2p.video.src) + ') inner transform: computed="' + (p2p && p2p.innerComputedTransform) + '" inline="' + (p2p && p2p.innerInlineTransform) + '"');

  // 2c/2d IN-FIGHT
  const fc = (r.clips || []).filter((c) => c.where === 'fight');
  const mine = fc.filter((c) => c.slot === 'p1');
  const theirs = fc.filter((c) => c.slot === 'p2');
  const p1adv = mine.filter((c) => c.advanced && c.maxCT > 0);
  const atk = mine.filter((c) => /attack/.test(c.src) && c.advanced);
  console.log(' 2c IN-FIGHT VIDEO : ' + (p1adv.length ? 'PASS' : 'FAIL') + '  p1 clips that ADVANCED currentTime>0: ' + p1adv.length + '/' + mine.length);
  console.log(' 2d ATTACK CLIP    : ' + (atk.length ? 'PASS' : 'FAIL') + '  attack clips that played: ' + atk.map((c) => c.src.split('/').pop() + ' [' + c.minCT + '->' + c.maxCT + 's]').join(', '));
  console.log('    ALL p1 clips seen playing:');
  for (const c of mine) console.log('      ' + c.src + '  ct ' + c.minCT + '->' + c.maxCT + '  visible ' + c.visibleMs + 'ms  samples ' + c.samples + '  rsMin ' + c.readyStateMin + '  err ' + c.err + '  ' + c.videoW + 'x' + c.videoH);
  console.log('    ALL p2 clips seen playing:');
  for (const c of theirs) console.log('      ' + c.src + '  ct ' + c.minCT + '->' + c.maxCT + '  visible ' + c.visibleMs + 'ms  err ' + c.err);

  // 3 FACING
  console.log(' 3 FACING (computed transform of the mirror wrapper, FightExperience.tsx:1087)');
  for (const slot of ['p1', 'p2']) {
    const cs = fc.filter((c) => c.slot === slot);
    const uniq = [...new Set(cs.map((c) => c.wrapperComputedTransform))];
    const uniqIn = [...new Set(cs.map((c) => c.wrapperInlineTransform))];
    const chain = [...new Set(cs.map((c) => c.chainScaleX))];
    const owners = [...new Set(cs.map((c) => idOf(c.src) || c.src.split('/')[0]))];
    const want = slot === 'p1' ? 'UNMIRRORED' : 'MIRRORED';
    const got = chain.every((x) => x > 0) ? 'UNMIRRORED' : chain.every((x) => x < 0) ? 'MIRRORED' : 'MIXED(' + chain.join(',') + ')';
    console.log('   ' + slot + ' left=' + (cs[0] && cs[0].fighterLeft) + ' fighter=' + owners.join('/') +
      '  computed=' + JSON.stringify(uniq) + '  inline=' + JSON.stringify(uniqIn) +
      '  chainScaleX=' + JSON.stringify(chain) + '  -> ' + got + ' (want ' + want + ') ' + (got === want ? 'PASS' : 'FAIL'));
    const mid = [...new Set(cs.map((c) => JSON.stringify(c.wrapperTransformChanged)))];
    if (mid.some((m) => m !== 'null')) console.log('     !! wrapper transform CHANGED mid-clip: ' + mid.join(' '));
    if (owners.some((o) => NEW.includes(o))) facing[slot].push({ run: r.tag, fighter: owners.filter((o) => NEW.includes(o)).join('/'), computed: uniq, inline: uniqIn, chain });
  }

  // 4 CONSOLE / NETWORK / LAYOUT
  const c = r.console || {};
  console.log(' 4 CONSOLE errors  : ' + (c.errors || []).length + ' | pageErrors ' + (c.pageErrors || []).length + ' | >=400 responses ' + (c.badStatus || []).length + ' | requestfailed ' + (c.failed || []).length);
  for (const e of (c.errors || []).slice(0, 8)) console.log('      [' + e.type + '] ' + e.text.replace(/\n/g, ' ').slice(0, 220));
  for (const e of (c.pageErrors || []).slice(0, 8)) console.log('      [pageerror] ' + e.replace(/\n/g, ' ').slice(0, 220));
  for (const e of (c.badStatus || [])) console.log('      [HTTP ' + e.status + '] ' + e.url);
  const abortedChar = (c.failed || []).filter((f) => /\/assets\/characters\//.test(f.url));
  for (const e of (c.failed || [])) console.log('      [requestfailed] ' + e.url + '  ' + e.err);
  if (abortedChar.length) {
    const rescued = abortedChar.filter((f) => (r.clips || []).some((cl) => f.url.endsWith(cl.src) && cl.advanced));
    console.log('      -> of ' + abortedChar.length + ' aborted CHARACTER assets, ' + rescued.length + ' were still observed PLAYING later: ' + rescued.map((x) => x.url.split('/').pop()).join(', '));
  }
  const ls = r.layoutSelect || {};
  console.log(' 4 LAYOUT charSelect: overflowX=' + (ls.scrollW > ls.innerW ? 'YES ' + ls.scrollW + '>' + ls.innerW : 'no') +
    ' overflowY=' + (ls.scrollH > ls.innerH ? 'YES ' + ls.scrollH + '>' + ls.innerH : 'no') +
    ' offRight=' + JSON.stringify(ls.offRight) + ' offBottom=' + JSON.stringify(ls.offBottom));
  console.log('      overlaps: ' + (ls.overlaps && ls.overlaps.length ? JSON.stringify(ls.overlaps) : 'none'));
  const lf = r.layoutFight || {};
  console.log(' 4 LAYOUT fight     : overflowX=' + (lf.scrollW > lf.innerW ? 'YES' : 'no') + ' stage=' + JSON.stringify((lf.boxes || [])[0]));
  console.log('    fighter boxes: ' + JSON.stringify(r.fightBoxes));

  // 5 PERF
  const p = r.perf || {}, pc = r.perfCdp || {};
  const cpuPerFrame = p.frames && pc.TaskDuration != null ? (pc.TaskDuration * 1000 / p.frames) : null;
  console.log(' 5 PERF (rAF, real Chrome, DPR1, ' + p.videoCount + ' <video> mounted)');
  console.log('    frames=' + p.frames + ' over ' + p.wallMs + 'ms -> ' + p.fps + ' fps | median dt ' + p.medianDeltaMs + 'ms  p95 ' + p.p95DeltaMs + 'ms  max ' + p.maxDeltaMs + 'ms');
  console.log('    frames slower than 20/33/50ms: ' + p.over20ms + ' / ' + p.over33ms + ' / ' + p.over50ms + '  longtasks=' + p.longTasks + ' (' + p.longTaskMsTotal + 'ms)');
  console.log('    CDP main thread over the SAME window: TaskDuration ' + pc.TaskDuration + 's of ' + pc.wallSec + 's wall = ' +
    (pc.wallSec ? (100 * pc.TaskDuration / pc.wallSec).toFixed(2) : '?') + '% busy | Script ' + pc.ScriptDuration + 's Layout ' + pc.LayoutDuration + 's RecalcStyle ' + pc.RecalcStyleDuration + 's');
  console.log('    => MAIN-THREAD COST PER FRAME = ' + (cpuPerFrame != null ? cpuPerFrame.toFixed(3) + ' ms/frame' : 'n/a') +
    ' | heap delta ' + (pc.JSHeapUsedSize / 1e6).toFixed(2) + 'MB | nodes delta ' + pc.Nodes);
}

console.log('\n\n================ FACING SUMMARY (new fighters only) ================');
for (const slot of ['p1', 'p2']) {
  console.log(slot.toUpperCase() + ' slot — expected ' + (slot === 'p1' ? 'UNMIRRORED (all three are faces:\'right\')' : 'MIRRORED scaleX(-1)'));
  for (const f of facing[slot]) console.log('  ' + f.run.padEnd(28) + ' ' + f.fighter.padEnd(16) + ' computed=' + JSON.stringify(f.computed) + ' inline=' + JSON.stringify(f.inline) + ' netScaleX=' + JSON.stringify(f.chain));
}
