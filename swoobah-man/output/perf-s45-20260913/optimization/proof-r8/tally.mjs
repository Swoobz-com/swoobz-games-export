/* per-loop census read from each rep's own live.json (never from log text). node tally.mjs <prefix> */
import { readFileSync, existsSync } from 'node:fs';
const pre = process.argv[2];
const rows = [];
let reps = 0, frames = 0, zero = 0, nonZero = 0, errs = 0, pinBad = 0, pinChecked = 0;
for (let i = 1; i <= 40; i++) {
  const f = pre + '-' + i + '/live.json';
  if (!existsSync(f)) continue;
  reps++;
  const j = JSON.parse(readFileSync(f, 'utf8'));
  for (const k of Object.keys(j.frames)) {
    frames++;
    const r = j.frames[k];
    if (r.differing > 0) { nonZero++; rows.push({ rep: i, frame: k, px: r.differing, maxAbs: r.maxAny, bbox: r.box, boxWH: [r.boxW, r.boxH], cast: r.cast, cam: r.camMs, layerHead: r.layerHead, layerNew: r.layerNew }); }
    else zero++;
  }
  for (const k of Object.keys(j.pageerrors)) errs += j.pageerrors[k];
  for (const b of Object.keys(j.pin)) { pinChecked++; if (!j.pin[b].match) { pinBad++; rows.push({ rep: i, frame: 'PIN-' + b, md5: j.pin[b].md5 }); } }
}
console.log(pre + ': reps ' + reps + ' | frames ' + frames + ' | zero ' + zero + ' | nonZero ' + nonZero + ' | pageerrors ' + errs + ' | s38 cam0 pin checks ' + pinChecked + ' mismatches ' + pinBad);
const byFrame = {};
for (const r of rows) byFrame[r.frame] = (byFrame[r.frame] || 0) + 1;
console.log('  non-zero frames by key: ' + JSON.stringify(byFrame));
const repsWith = [...new Set(rows.filter((r) => r.px).map((r) => r.rep))];
console.log('  reps with at least one non-zero frame: ' + repsWith.length + ' of ' + reps + ' -> ' + JSON.stringify(repsWith));
for (const r of rows) console.log('   rep ' + r.rep + ' ' + r.frame + (r.px ? ' ' + r.px + ' px max ' + r.maxAbs + ' bbox ' + JSON.stringify(r.bbox) + ' ' + r.boxWH.join('x') + ' | layer head ' + JSON.stringify(r.layerHead) + ' new ' + JSON.stringify(r.layerNew) : ' md5 ' + r.md5));
