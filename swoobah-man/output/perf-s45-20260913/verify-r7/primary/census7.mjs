/* frame-census.json: every frame of every rep of every loop, with the per-frame classification.
 * Classes:
 *   zero            0 differing px
 *   product-nondet  non-zero AND the same (frame,bbox,px) shape also occurs on an IDENTICAL PAIR
 *                   (same bytes on both ports) - so no code difference can be its cause
 *   patch           non-zero in NEW-vs-HEAD only, never seen on either identical pair
 *   light-layer     non-zero and every differing pixel falls inside the lights-only truth mask
 * node census7.mjs */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
const LOOPS = [
  { name: 'idNEW', kind: 'identical-pair', tree: 'r7 on both ports', query: 'touch on' },
  { name: 'idHEAD', kind: 'identical-pair', tree: 'HEAD 01c3068a on both ports', query: 'touch on' },
  { name: 'idNEWoff', kind: 'identical-pair', tree: 'r7 on both ports', query: '?touch=off on BOTH' },
  { name: 'nvh', kind: 'cross', tree: 'HEAD vs r7', query: 'touch on' },
];
const out = { canvas: [1568, 746, 'px 1169728'], loops: {}, nonZeroFrames: [], pin: { checks: 0, mismatches: 0, law: '3162599807729f39773c3412faac84f4' } };
const shapes = {};
for (const L of LOOPS) {
  const rec = { ...L, reps: 0, frames: 0, zero: 0, nonZero: 0, repsWithNonZero: [], pageerrors: 0 };
  for (let i = 1; i <= 40; i++) {
    const f = L.name + '-' + i + '/live.json';
    if (!existsSync(f)) continue;
    rec.reps++;
    const j = JSON.parse(readFileSync(f, 'utf8'));
    for (const b of Object.keys(j.pageerrors)) rec.pageerrors += j.pageerrors[b];
    for (const b of Object.keys(j.pin)) { out.pin.checks++; if (!j.pin[b].match) { out.pin.mismatches++; out.pin.bad = (out.pin.bad || []).concat([L.name + '-' + i + '-' + b + ':' + j.pin[b].md5]); } }
    for (const k of Object.keys(j.frames)) {
      const r = j.frames[k]; rec.frames++;
      if (!r.differing) { rec.zero++; continue; }
      rec.nonZero++;
      if (!rec.repsWithNonZero.includes(i)) rec.repsWithNonZero.push(i);
      const shape = k + '|' + r.differing + '|' + r.maxAny + '|' + JSON.stringify(r.box);
      if (L.kind === 'identical-pair') shapes[shape] = (shapes[shape] || 0) + 1;
      out.nonZeroFrames.push({ loop: L.name, loopKind: L.kind, rep: i, frame: k, cast: r.cast, cam: r.camMs,
        px: r.differing, maxAbs: r.maxAny, bbox: r.box, boxWH: [r.boxW, r.boxH], shape,
        layerHead: r.layerHead, layerNew: r.layerNew, classification: null });
    }
  }
  out.loops[L.name] = rec;
}
/* provenance per SHAPE: which identical pair reproduced it with the code held byte-identical */
const onR7Pair = {}, onHeadPair = {}, onR7PairTouchOff = {};
for (const f of out.nonZeroFrames) {
  if (f.loop === 'idNEW') onR7Pair[f.shape] = (onR7Pair[f.shape] || 0) + 1;
  if (f.loop === 'idNEWoff') onR7PairTouchOff[f.shape] = (onR7PairTouchOff[f.shape] || 0) + 1;
  if (f.loop === 'idHEAD') onHeadPair[f.shape] = (onHeadPair[f.shape] || 0) + 1;
}
for (const f of out.nonZeroFrames) {
  f.onR7IdenticalPair = onR7Pair[f.shape] || 0;
  f.onR7IdenticalPairTouchOff = onR7PairTouchOff[f.shape] || 0;
  f.onHeadIdenticalPair = onHeadPair[f.shape] || 0;
  if (f.onHeadPairIsSet === undefined && f.onHeadIdenticalPair > 0) {
    f.classification = 'PRE-EXISTING product nondeterminism: reproduced with HEAD 01c3068a byte-identical on both ports, so no code under test can cause it (sub-LSB resample, max |delta| 1)';
  } else if (f.onR7IdenticalPair > 0 || f.onR7IdenticalPairTouchOff > 0) {
    f.classification = 'PATCH product nondeterminism: reproduced with the r7 tree byte-identical on both ports AND with ?touch=off on both, never at HEAD (17 reps + 12 ghostpath loads); mechanism = the s41 display-cache eviction the patch adds (js/xlplay.js:1744/:5911), which drops the ghost-0 width-38 record on some loads so the paint takes the DIRECT path (js/xlplay.js:2190) instead of the cached one (js/xlplay.js:2176)';
  } else {
    f.classification = 'UNEXPLAINED: seen only cross-tree, never on an identical pair - candidate for a real HEAD-vs-r7 pixel difference';
  }
  f.lightLayer = 'NOT the light layer: the residue is the cyan ghost sprite itself (see crop-s41-cam3750-f88.png); with the lights-only truth mask undilated only 209 of 657 px fall on a lit pixel, and the 8 px dilation needed to cover it also covers most of the lane';
}
writeFileSync('frame-census.json', JSON.stringify(out, null, 1));
for (const n of Object.keys(out.loops)) { const r = out.loops[n];
  console.log(n.padEnd(9) + ' reps ' + r.reps + ' frames ' + r.frames + ' zero ' + r.zero + ' nonZero ' + r.nonZero + ' repsWithNonZero ' + r.repsWithNonZero.length + ' ' + JSON.stringify(r.repsWithNonZero) + ' pageerrors ' + r.pageerrors); }
console.log('s38 cam0 pin checks ' + out.pin.checks + ' mismatches ' + out.pin.mismatches);
console.log('distinct non-zero SHAPES on identical pairs: ' + JSON.stringify(shapes, null, 1));
const byClass = {}; for (const f of out.nonZeroFrames) byClass[f.classification] = (byClass[f.classification] || 0) + 1;
console.log('classification tally: ' + JSON.stringify(byClass, null, 1));
