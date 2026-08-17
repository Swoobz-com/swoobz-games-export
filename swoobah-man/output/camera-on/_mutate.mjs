/* MUTATION HARNESS for the two RETARGETED checks in validate.mjs.
 *
 * A retarget is only honest if the NEW assertion would catch a real defect. So
 * each one is fed a deliberate break and has to go red on it — and the break is
 * chosen to be the exact thing the OLD assertion was there to stop, plus the
 * thing the old one could not see.
 *
 *   node output/camera-on/_mutate.mjs
 */
import { readFileSync, writeFileSync, copyFileSync, unlinkSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const GAME = join(ROOT, 'js', 'game.js');
const BAK = join(ROOT, 'output', 'camera-on', '_game.bak');

const MUTATIONS = [
  {
    id: 'M1  banner re-anchored to the BOARD (the exact regression the retarget is for)',
    want: 'the plate MOVED with the camera',
    from: '  function bannerY() { return BANNER_Y; }',
    to:   '  function bannerY() { return povCY(BANNER_ROW); }',
  },
  {
    id: 'M2  banner anchored on the WRONG ROW (the defect the OLD check existed for)',
    want: 'not the projected mid-depth of the lower tunnel row',
    from: '  var BANNER_Y = povY0(BANNER_ROW + 0.5);',
    to:   '  var BANNER_Y = povY0(4 + 0.5);',
  },
  {
    id: 'M3  bolt entry clamped PER AXIS instead of along the true ray',
    want: 'OFF the true ray',
    from: '    var t = seg.t0 - PURSUER_LEN / len;\r\n    if (t < 0) t = 0;\r\n    return { x: p0x + dx * t, y: p0y + dy * t, t: t, clipped: true };',
    to:   '    var t = seg.t0 - PURSUER_LEN / len;\r\n    if (t < 0) t = 0;\r\n    return { x: Math.min(Math.max(p0x, 0), VIEW_W), y: Math.min(Math.max(p0y, 0), VIEW_H), t: t, clipped: true };',
  },
  {
    id: 'M4  the entry fix REVERTED — the bolt starts at the off-canvas spawn again',
    want: 'the run beat is being spent off screen',
    from: '    if (!seg || seg.t0 <= 0 || !(len > 0)) return { x: p0x, y: p0y, t: 0, clipped: false };',
    to:   '    if (true || !seg || seg.t0 <= 0 || !(len > 0)) return { x: p0x, y: p0y, t: 0, clipped: false };',
  },
  {
    id: 'M5  the entry pushed BEYOND the real spawn (invented runway)',
    want: 'outside the real ray',
    from: '    var t = seg.t0 - PURSUER_LEN / len;\r\n    if (t < 0) t = 0;\r\n    return { x: p0x + dx * t',
    to:   '    var t = seg.t0 - PURSUER_LEN / len;\r\n    if (t < 0) t = -0.25;\r\n    return { x: p0x + dx * t',
  },
];

const run = () => {
  try {
    return execFileSync(process.execPath, [join(ROOT, 'validate.mjs')], { encoding: 'utf8', cwd: ROOT });
  } catch (e) { return (e.stdout || '') + (e.stderr || ''); }
};

copyFileSync(GAME, BAK);
const clean = readFileSync(GAME, 'utf8');
let bad = 0;
console.log();
console.log('  MUTATION TEST — each break must turn the RETARGETED check red, and must turn it');
console.log('  red with the RIGHT MESSAGE (a check that fails for a different reason is luck).');
console.log('  ' + '-'.repeat(78));
try {
  for (const m of MUTATIONS) {
    if (!clean.includes(m.from)) { console.log(`  SKIP   ${m.id}\n         anchor not found — the mutation did not apply`); bad++; continue; }
    writeFileSync(GAME, clean.replace(m.from, m.to));
    const out = run();
    const fails = out.split('\n').filter((l) => l.startsWith('  FAIL')).map((l) => l.trim());
    const hit = fails.find((l) => l.includes(m.want));
    console.log(`  ${hit ? 'RED  ' : 'GREEN'}  ${m.id}`);
    console.log(`         ${fails.length} FAIL line(s); wanted "${m.want}"`);
    for (const fl of fails) console.log(`           ${fl.slice(0, 150)}`);
    if (!hit) bad++;
  }
} finally {
  copyFileSync(BAK, GAME);
  unlinkSync(BAK);
}
const back = run();
const nPass = (back.match(/^ {2}PASS/gm) || []).length;
const nFail = (back.match(/^ {2}FAIL/gm) || []).length;
console.log('  ' + '-'.repeat(78));
console.log(`  restored: validate.mjs is back at ${nPass} PASS / ${nFail} FAIL`);
console.log(bad ? `  ${bad} MUTATION(S) DID NOT GO RED — the retarget is not proven` : '  EVERY MUTATION WENT RED ON ITS OWN MESSAGE');
console.log();
process.exit(bad ? 1 : 0);
