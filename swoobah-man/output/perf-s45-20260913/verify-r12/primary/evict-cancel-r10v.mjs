/* S45 round 10 — THE EVICTION-CANCELLATION GATE, ON THE CODE THAT STILL EXISTS.
 *
 * `_evict-cancel-test.mjs` (round 8, committed) exercises four races, and ALL FOUR are display-rim
 * races: evict while the half-rim decode is in flight / after its export starts, and the same pair
 * for the full-size rim. Round 10 retired the display-size rim entirely — a rim held on a record
 * cannot obey the direct-vs-cached agreement law — so `s41DispRimLanded` and `s41ResampleRim` are
 * gone and that gate now dies on a ReferenceError before it asserts anything. Those four races are
 * unreachable by construction, which is a stronger result than passing them.
 *
 * What remains reachable is the COPY's own cancellation discipline, and this gate holds exactly
 * that, in the same style (the real functions extracted from js/xlplay.js and run in a VM, plus a
 * must-fail control that strips the guards and must be caught):
 *   0  a record dropped twice releases its `building` ownership ONCE;
 *   1  evict while the copy's SOURCE DECODE is in flight  -> no draw, no assign, no repaint, and
 *      the `building` count is released exactly once;
 *   2  evict after the copy's EXPORT starts but before Image.onload -> no assign, no repaint, and
 *      `built` is not incremented for a record nobody can paint.
 *
 *   node tools/s45/_evict-cancel-r10.mjs
 * No server, no browser, no game file touched.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const GAME = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const XLPLAY = 'C:/Users/Erstr/AppData/Local/Temp/vr12r11/js/xlplay.js';
const source = readFileSync(XLPLAY, 'utf8');

function between(start, end) {
  const a = source.indexOf(start);
  const b = source.indexOf(end, a + start.length);
  assert.ok(a >= 0 && b > a, `source anchors missing: ${start} .. ${end}`);
  return source.slice(a, b);
}

/* S45 ROUND 11 — the subject set follows the code. Round 11 split the copy in two (the one kernel
 * plus the strip that assembles it, verify-r10 blocker 1) and gave the record its rim back
 * (s41DispWantRimDecode / s41DispLandRim, MAJOR 3), so the races this gate exercises now run through
 * four more functions. They are pulled in verbatim, by anchor, exactly as the other five are —
 * anything the gate does not pull in, it cannot hold. `s41DispDrop` also gained its `cause`
 * argument (finding 10). */
const subjectFns = [
  between('  function s41DispDrop(rec, d, cause) {', '  /** Evict the lazy one-shot population'),
  between('  var s41DispPads = ', '  /** The per-blit geometry'),
  between('  function s41DispStrip(rec, d, img, slot) {', '  /** THE PROOF: a keyed sheet has ink'),
  between('  function s41DispWantRimDecode(rec) {', '  /** The copy `v` is in;'),
  between('  function s41DispCopyLanded(rec, d, v, repaint) {', '  function s41Resample(rec, d) {'),
  between('  function s41Resample(rec, d) {', '  /** THE ONE S41 BLIT.'),
  between('  function exportSprite(canvas, label, assign) {', '  /* sRGB <-> CIE Lab'),
].join('\n');

async function exercise(code) {
  const metrics = { active: null, lateDraws: 0, lateRepaints: 0, images: [] };
  class FakeImage {
    constructor() { metrics.images.push(this); }
    set src(v) { this._src = v; }
    get src() { return this._src; }
  }
  const drawContext = {
    imageSmoothingEnabled: false,
    imageSmoothingQuality: 'low',
    drawImage() { if (metrics.active && metrics.active.evicted) metrics.lateDraws += 1; },
    /* round 11: the one kernel reuses its pad and clears it, so the fake context needs the call */
    clearRect() {},
  };
  const sandbox = {
    console,
    __metrics: metrics,
    __root: {
      Image: FakeImage,
      document: { createElement: () => ({ width: 0, height: 0, getContext: () => drawContext, toDataURL: () => 'data:image/png;base64,AA==' }) },
      setTimeout: (fn) => fn(),
    },
  };
  vm.createContext(sandbox);
  vm.runInContext(`
    var root = __root;
    var s41DispShotQueue = [], s41DispBuilding = 0, s41DispCancelledShots = 0;
    var s41DispBuilt = 0, s41DispBuiltEver = 0, s41DispEvictedRecords = 0;
    /* round 11: the counters the new subject functions write into */
    var s41DispEvictBy = { lru: 0, stale: 0, decode: 0, other: 0 };
    var s41DispScratchBlits = 0, s41DispRimScratchBlits = 0, s41DispCopyCells = 0, s41DispRimCopyCells = 0;
    var s41DispInCopy = false, s41DispStripControl = false;
    var s41DispRimRecords = 0, s41DispRimUnproved = 0, s41DispRimDeferred = 0, s41DispRimDecodeRejected = 0;
    var LIT_RETRIES = 1, LIT_RETRY_MS = 1;
    var TOUCH_LABEL = /$a/, needsPaint = function () {
      if (__metrics.active && __metrics.active.evicted) __metrics.lateRepaints += 1;
    };
    function touchSheet() {}
    function s41DispLabel() { return 's41 disp test'; }
    function s41DispProved() { return true; }
    ${code}
    globalThis.__api = {
      drop: s41DispDrop,
      resample: s41Resample,
      queueShot: function (rec, d) { s41DispShotQueue.push(rec, d); },
      reset: function (building, built) {
        s41DispShotQueue.length = 0; s41DispBuilding = building; s41DispBuilt = built;
        s41DispBuiltEver = 0; s41DispCancelledShots = 0; s41DispEvictedRecords = 0;
      },
      stats: function () { return { building: s41DispBuilding, built: s41DispBuilt, evictedRecords: s41DispEvictedRecords }; },
      evictBy: function () { return JSON.parse(JSON.stringify(s41DispEvictBy)); }
    };
  `, sandbox, { filename: XLPLAY });
  const api = sandbox.__api;
  const REC = (d, decode) => ({ disp: [d], frames: 1, figure: 'cyan', clip: 'idle', skin: 'side',
    cell: [18, 18], img: decode ? { decode: () => decode } : {} });

  /* 0 · ownership is released once even if two eviction paths name the same record */
  const owned = { evicted: false, building: true, img: null };
  const ownedRec = { disp: [owned] };
  api.reset(1, 0);
  api.queueShot(ownedRec, owned);
  assert.equal(api.drop(ownedRec, owned), true);
  assert.equal(api.drop(ownedRec, owned), false);
  const afterDouble = JSON.parse(JSON.stringify(api.stats()));

  /* 1 · eviction while the copy's source decode is in flight */
  metrics.lateDraws = 0; metrics.lateRepaints = 0; metrics.images.length = 0;
  let releaseDecode;
  const decode = new Promise((r) => { releaseDecode = r; });
  const decodeD = { evicted: false, building: true, img: null, cellW: 9, cellH: 9, key: '9x9' };
  const decodeRec = REC(decodeD, decode);
  metrics.active = decodeD;
  api.reset(1, 0);
  api.resample(decodeRec, decodeD);
  api.drop(decodeRec, decodeD);
  releaseDecode();
  await Promise.resolve(); await Promise.resolve();
  const afterDecode = { lateDraws: metrics.lateDraws, lateAssign: !!decodeD.img, lateRepaints: metrics.lateRepaints, ...JSON.parse(JSON.stringify(api.stats())) };

  /* 2 · eviction after the export starts but before Image.onload */
  metrics.lateDraws = 0; metrics.lateRepaints = 0; metrics.images.length = 0;
  const exportD = { evicted: false, building: true, img: null, cellW: 9, cellH: 9, key: '9x9' };
  const exportRec = REC(exportD, null);
  metrics.active = exportD;
  api.reset(1, 0);
  api.resample(exportRec, exportD);                 // no decode(): builds now, exports now
  assert.equal(metrics.images.length, 1, 'export race did not reach Image creation');
  api.drop(exportRec, exportD);
  metrics.images[0].onload();
  const afterExport = { lateDraws: metrics.lateDraws, lateAssign: !!exportD.img, lateRepaints: metrics.lateRepaints, ...JSON.parse(JSON.stringify(api.stats())) };

  return { double: afterDouble, decode: afterDecode, export: afterExport, evictBy: JSON.parse(JSON.stringify(api.evictBy())) };   /* across the vm boundary, like the others */
}

const expected = { lateDraws: 0, lateAssign: false, lateRepaints: 0, building: 0, built: 0, evictedRecords: 1 };
const result = await exercise(subjectFns);
assert.deepEqual(result.double, { building: 0, built: 0, evictedRecords: 1 }, 'double drop released ownership twice');
/* round 11 (verify-r10 finding 10): the cause breakdown must account for exactly the drops that
 * happened — one, on the first call; the second call is refused and must not be counted again. */
assert.deepEqual(result.evictBy, { lru: 0, stale: 0, decode: 0, other: 3 }, 'evictions-by-cause did not account for the three drops this gate makes');
assert.deepEqual(result.decode, expected, 'evict-during-copy-decode leaked work');
assert.deepEqual(result.export, expected, 'evict-during-copy-export leaked completion');

/* MUST-FAIL: strip the copy's eviction guards and the export's cancellation return. */
const mutant = subjectFns
  .replace("      if (d.evicted) { if (d.building) { d.building = false; s41DispBuilding -= 1; } return; }\n", '')
  .replace("        if (d.evicted) return false;\n        d.img = v;", '        d.img = v;')
  .replace("      if (assign(im) === false) return;  // cancelled async owner: no touch and no repaint\n", '      assign(im);\n');
assert.notEqual(mutant, subjectFns, 'the must-fail control patched nothing — the anchors moved');
const control = await exercise(mutant);
assert.ok(control.decode.lateDraws > 0, 'copy-decode must-fail control escaped the gate');
assert.ok(control.export.lateAssign && control.export.lateRepaints > 0, 'copy-export must-fail control escaped the gate');

console.log('GREEN _evict-cancel-r10');
console.log('double drop ', JSON.stringify(result.double));
console.log('copy decode ', JSON.stringify(result.decode));
console.log('copy export ', JSON.stringify(result.export));
console.log('control caught', JSON.stringify(control));
