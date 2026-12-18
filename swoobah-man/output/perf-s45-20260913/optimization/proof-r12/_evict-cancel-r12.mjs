/* S45 round 12 — THE EVICTION-CANCELLATION GATE, ON THE CODE THAT STILL EXISTS.
 *
 * PROPOSED SUCCESSOR to `tools/s45/_evict-cancel-r10.mjs`, which round 12 breaks: that gate pulls
 * its subjects out of `js/xlplay.js` BY SOURCE ANCHOR, and one of its seven anchors is
 * `function s41DispStrip(rec, d, img, slot) {`, which round 12 retires (a record is filled one cell
 * at a time by `s41DispCellFill`, there is no whole-strip build left to anchor on). It therefore
 * dies on `source anchors missing` before it asserts anything — exactly the way round 10 broke
 * `_evict-cancel-test.mjs` and replaced it. The builder's brief allows edits to `js/xlplay.js`,
 * `tools/s41/_probe-s44.mjs`, `tools/s45/_probe-dispagree.mjs` and `REVISIT-BOUND.md` only, so this
 * file is PROOF, not a commit: it is the round-12 gate, run and green, for the coordinator to land
 * as `tools/s45/_evict-cancel-r12.mjs` (replacing `-r10.mjs`) in the same boundary-6 amendment that
 * replaced `-test.mjs`.
 *
 * WHAT CHANGED IN THE RACES THEMSELVES:
 *   0  a record dropped twice releases its `building` ownership ONCE      — unchanged, and round 12
 *      moved the release OUT of the queue-walk (verify-r11 finding 2), so this now also covers a
 *      record that was CLAIMED off the queue before it was dropped, which is the dead-decode path.
 *   1  evict while the copy's SOURCE DECODE is in flight -> no draw, no assign, no repaint, and the
 *      `building` count is released exactly once                          — unchanged.
 *   2  evict after the copy's EXPORT starts but before Image.onload       — UNREACHABLE BY
 *      CONSTRUCTION in round 12: the display path no longer calls `exportSprite` at all (the record
 *      IS its build canvas). Replaced by the race the lazy cell creates instead:
 *      evict a record whose strip is OPEN and then ask for one of its cells -> the fill must be
 *      refused, nothing may be drawn into a detached strip, and `building` must already be clear.
 *
 *   node _evict-cancel-r12.mjs
 * No server, no browser, no game file touched.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const XLPLAY = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/js/xlplay.js';
const source = readFileSync(XLPLAY, 'utf8');

function between(start, end) {
  const a = source.indexOf(start);
  const b = source.indexOf(end, a + start.length);
  assert.ok(a >= 0 && b > a, `source anchors missing: ${start} .. ${end}`);
  return source.slice(a, b);
}

/* The subject set follows the code (round 12): the kernel and its pads, the strip opener, the cell
 * proof, the one cell fill, the rim decode ladder and the rim opener, the completion hook and the
 * async loop build. Anything the gate does not pull in, it cannot hold. */
const subjectFns = [
  between('  function s41DispDrop(rec, d, cause) {', '  /** Evict the lazy one-shot population'),
  between('  var s41DispPads = ', '  /** The per-blit geometry'),
  between('  function s41DispOpen(rec, d, slot) {', '  /** ONE CELL OF A RECORD'),
  between('  function s41DispCellFill(rec, d, i, slot, prove) {', '  /** S45 ROUND 12 - THE INK PROOF IS A PROPERTY'),
  between('  function s41DispInkProved(rec, slot) {', '  /** The body cell a blit wants'),
  between('  function s41DispWantRimDecode(rec) {', '  /** The copy `v` is in;'),
  between('  function s41DispCopyLanded(rec, d, v, repaint) {', '  function s41Resample(rec, d) {'),
  between('  function s41Resample(rec, d) {', '  /** THE ONE S41 BLIT.'),
].join('\n');

async function exercise(code) {
  const metrics = { active: null, lateDraws: 0, lateRepaints: 0, images: [] };
  const drawContext = {
    imageSmoothingEnabled: false,
    imageSmoothingQuality: 'low',
    drawImage() { if (metrics.active && metrics.active.evicted) metrics.lateDraws += 1; },
    clearRect() {},
    getImageData: () => ({ data: new Uint8Array(4 * 64 * 4).fill(255) }),
  };
  class FakeImage { constructor() { metrics.images.push(this); } set src(v) { this._src = v; } get src() { return this._src; } }
  const sandbox = {
    console, Uint8Array,
    __metrics: metrics,
    __root: {
      Image: FakeImage,
      performance: { now: () => 0 },
      document: { createElement: () => ({ width: 0, height: 0, getContext: () => drawContext, toDataURL: () => 'data:image/png;base64,AA==' }) },
      setTimeout: (fn) => fn(),
    },
  };
  vm.createContext(sandbox);
  vm.runInContext(`
    var root = __root;
    var s41DispShotQueue = [], s41DispBuilding = 0, s41DispCancelledShots = 0;
    var s41DispBuilt = 0, s41DispBuiltEver = 0, s41DispEvictedRecords = 0;
    var s41DispEvictBy = { lru: 0, stale: 0, decode: 0, other: 0 };
    var s41DispScratchBlits = 0, s41DispRimScratchBlits = 0, s41DispCopyCells = 0, s41DispRimCopyCells = 0;
    var s41DispInCopy = false, s41DispStripControl = false;
    var s41DispRimRecords = 0, s41DispRimUnproved = 0, s41DispRimDeferred = 0, s41DispRimDecodeRejected = 0;
    var s41DispRimDecodeDead = 0, S41_DISP_DECODE_TRIES = 3;
    /* round 12's own counters */
    var s41DispCellFills = 0, s41DispRimCellFills = 0, s41DispCellProofs = 0, s41DispCellUnproved = 0;
    var s41DispRebuilt = 0, s41DispFillMsMax = 0, s41DispWantFrame = 0;
    function s41DispWantCell() { return 0; }
    var LIT_RETRIES = 1, LIT_RETRY_MS = 1;
    var needsPaint = function () { if (__metrics.active && __metrics.active.evicted) __metrics.lateRepaints += 1; };
    function s41DispLabel() { return 's41 disp test'; }
    function s41DispLandRim() {}
    ${code}
    globalThis.__api = {
      drop: s41DispDrop,
      resample: s41Resample,
      fill: s41DispCellFill,
      open: s41DispOpen,
      queueShot: function (rec, d) { s41DispShotQueue.push(rec, d); },
      reset: function (building, built) {
        s41DispShotQueue.length = 0; s41DispBuilding = building; s41DispBuilt = built;
        s41DispBuiltEver = 0; s41DispCancelledShots = 0; s41DispEvictedRecords = 0;
        s41DispCellFills = 0; s41DispCellUnproved = 0;
      },
      stats: function () { return { building: s41DispBuilding, built: s41DispBuilt, evictedRecords: s41DispEvictedRecords }; },
      fills: function () { return { cellFills: s41DispCellFills, unproved: s41DispCellUnproved }; },
      evictBy: function () { return JSON.parse(JSON.stringify(s41DispEvictBy)); }
    };
  `, sandbox, { filename: XLPLAY });
  const api = sandbox.__api;
  const REC = (d, decode) => ({ disp: [d], frames: 1, figure: 'cyan', clip: 'idle', skin: 'side',
    cell: [18, 18], img: decode ? { decode: () => decode } : {} });

  /* 0 · ownership is released once even if two eviction paths name the same record — and round 12
   *     releases it whether or not the record is still on the shot queue (finding 2) */
  const owned = { evicted: false, building: true, img: null };
  const ownedRec = { disp: [owned] };
  api.reset(1, 0);
  api.queueShot(ownedRec, owned);
  assert.equal(api.drop(ownedRec, owned), true);
  assert.equal(api.drop(ownedRec, owned), false);
  const afterDouble = JSON.parse(JSON.stringify(api.stats()));

  /* 0b · THE DEAD-DECODE SHAPE: a record the claimer already spliced OFF the queue, then dropped.
   *      Round 11 leaked one `building` per dead sheet here; the release must fire anyway. */
  const claimed = { evicted: false, building: true, img: null };
  const claimedRec = { disp: [claimed] };
  api.reset(1, 0);
  assert.equal(api.drop(claimedRec, claimed), true);        // never queued: the claimer holds it
  const afterClaimed = JSON.parse(JSON.stringify(api.stats()));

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

  /* 2 · ROUND 12's replacement for the export race: a cell asked for on an EVICTED record. The
   *     strip is open and reachable from any closure that still holds `d`; nothing may be drawn
   *     into it, and the ownership must already be clear. */
  metrics.lateDraws = 0; metrics.lateRepaints = 0;
  const fillD = { evicted: false, building: true, img: null, cellW: 9, cellH: 9, key: '9x9' };
  const fillRec = REC(fillD, null);
  metrics.active = fillD;
  api.reset(1, 0);
  api.resample(fillRec, fillD);                    // no decode(): opens + proves + fills cell 0 now
  const openedCells = fillD.filled;
  api.drop(fillRec, fillD);
  const refused = api.fill(fillRec, fillD, 0, 0, 0) || api.fill(fillRec, fillD, 0, 0, 1);
  const afterFill = { openedCells, refused, lateDraws: metrics.lateDraws, lateRepaints: metrics.lateRepaints,
    ...JSON.parse(JSON.stringify(api.stats())) };

  return { double: afterDouble, claimed: afterClaimed, decode: afterDecode, fill: afterFill,
    evictBy: JSON.parse(JSON.stringify(api.evictBy())) };
}

const result = await exercise(subjectFns);
assert.deepEqual(result.double, { building: 0, built: 0, evictedRecords: 1 }, 'double drop released ownership twice');
assert.deepEqual(result.claimed, { building: 0, built: 0, evictedRecords: 1 }, 'a CLAIMED record (off the queue) leaked its building ownership — verify-r11 finding 2');
assert.deepEqual(result.evictBy, { lru: 0, stale: 0, decode: 0, other: 4 }, 'evictions-by-cause did not account for the four drops this gate makes');
assert.deepEqual(result.decode, { lateDraws: 0, lateAssign: false, lateRepaints: 0, building: 0, built: 0, evictedRecords: 1 }, 'evict-during-copy-decode leaked work');
assert.equal(result.fill.openedCells, 1, 'the build did not open + fill its one proving cell');
assert.equal(result.fill.refused, false, 'a cell was filled into an EVICTED record');
assert.equal(result.fill.lateDraws, 0, 'something was drawn into a detached strip');
assert.equal(result.fill.building, 0, 'the evicted record kept its building ownership');

/* MUST-FAIL: strip the guards each race rests on. */
const STRIP_RESAMPLE_GUARD = "      if (d.evicted) { if (d.building) { d.building = false; s41DispBuilding -= 1; } return; }" + String.fromCharCode(10);
const STRIP_FILL_GUARD = '    if (d.evicted) return false;' + String.fromCharCode(10) + '    var mask = slot ? d.rimCells : d.cells;';
/* A is deliberately a DOUBLE strip, and that is a finding about the code rather than about the
 * gate: round 12 leaves TWO guards between an evicted record and a draw - the async build's own
 * `d.evicted` early return in s41Resample, and the first line of s41DispCellFill. Removing either
 * alone still draws nothing, so a single-strip control would pass vacuously and prove only that the
 * OTHER guard exists. This removes both; B and C then cover each of them apart. */
const mutantA = subjectFns.replace(STRIP_RESAMPLE_GUARD, '').replace(STRIP_FILL_GUARD, '    var mask = slot ? d.rimCells : d.cells;');
assert.notEqual(mutantA, subjectFns, 'must-fail A patched nothing — the anchors moved');
const controlA = await exercise(mutantA);
assert.ok(controlA.decode.lateDraws > 0, 'copy-decode must-fail control escaped the gate');

const mutantB = subjectFns.replace('    if (d.evicted) return false;' + String.fromCharCode(10) + '    var mask = slot ? d.rimCells : d.cells;', '    var mask = slot ? d.rimCells : d.cells;');
assert.notEqual(mutantB, subjectFns, 'must-fail B patched nothing — the anchors moved');
const controlB = await exercise(mutantB);
assert.ok(controlB.fill.refused === true, 'lazy-fill must-fail control escaped the gate: an evicted record accepted a cell');

const mutantC = subjectFns.replace('    if (d.building) { d.building = false; s41DispBuilding -= 1; }\n    if (d.img && s41DispBuilt > 0)',
                                   '    if (d.img && s41DispBuilt > 0)');
assert.notEqual(mutantC, subjectFns, 'must-fail C patched nothing — the anchors moved');
const controlC = await exercise(mutantC);
assert.ok(controlC.claimed.building > 0, 'the finding-2 must-fail escaped: a claimed record was released anyway');

console.log('GREEN _evict-cancel-r12');
console.log('double drop  ', JSON.stringify(result.double));
console.log('claimed drop ', JSON.stringify(result.claimed));
console.log('copy decode  ', JSON.stringify(result.decode));
console.log('lazy fill    ', JSON.stringify(result.fill));
console.log('controls caught', JSON.stringify({ A: controlA.decode.lateDraws, B: controlB.fill.refused, C: controlC.claimed.building }));
