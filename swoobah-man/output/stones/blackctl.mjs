/* blackctl.mjs — CAN THE COLOUR LAW STILL GO RED AFTER THE PLATE WAS REPAINTED?
 *
 * THE VACUITY RISK THIS FILE EXISTS TO CLOSE. The plate was repainted from
 * 0.9-alpha #000000 to 0.9-alpha #0b0709 and output/dots/measure.mjs's pure-black
 * count went 2006/1562 -> 0/0. A count that goes to zero because the check can no
 * longer SEE its subject is not a fix, it is a blinding, and this repo's house
 * law 2 says a verdict does not count until the check has been shown to see its
 * subject. So the check is fed a board it MUST reject.
 *
 * THREE CASES, each a ONE-LINE substitution over js/game.js, each run through
 * output/dots/measure.mjs ITSELF — the real gate, byte-identical, on the pinned
 * instrument (output/pitch/pin.mjs):
 *
 *   A  BLACK PATCH OUTSIDE THE PLATE — an 8x8 pure-#000000 square painted in
 *      device space at the top-left of measure.mjs's own 700x700 ROI, which is
 *      board and is nowhere near the plate. THE CHECK MUST GO RED. If it does
 *      not, the arm is dead and the zero above means nothing.
 *
 *   B  BLACK PATCH UNDER THE PLATE, on the REPAINTED build — the plate's own
 *      path filled pure black at alpha 1 immediately before the plate composites
 *      over it, i.e. the darkest board that can physically exist there.
 *
 *   C  THE SAME INJECTION AS B, ON THE PRE-CHANGE PLATE (#000000) — the control
 *      for the control. It says whether B's injection is real: a board the check
 *      COULD see through the old plate and cannot see through the new one is a
 *      measured loss of sensitivity; a board the check never saw either way
 *      would mean B proved nothing.
 *
 * HOW THE BUILD IS SUBSTITUTED, and why it is written rather than served:
 * measure.mjs runs its OWN server off DISK and it may not be edited, so there is
 * no serve-time hook to use. js/game.js is therefore written, run, and RESTORED
 * in a finally, and the restoration is proved by re-hashing the file against the
 * sha256 taken before the first write. Every substitution is asserted to have
 * applied EXACTLY ONCE; a substitution that matched nothing would silently run
 * the shipped board and report it as a control.
 *
 *   node output/stones/blackctl.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const GAME = join(HERE, '..', '..', 'js', 'game.js');
const MEASURE = join(HERE, '..', 'dots', 'measure.mjs');
const PIN = 'file:///' + join(HERE, '..', 'pitch', 'pin.mjs').replace(/\\/g, '/');

const sha = (s) => createHash('sha256').update(s).digest('hex');
const ORIG = readFileSync(GAME, 'utf8');
const ORIG_SHA = sha(ORIG);

/* the anchor lines, quoted from js/game.js as they stand */
const PLATE_DECL = "  var PLATE_INK = '#0b0709';";
const PLATE_FILL = '    ctx.fillStyle = PLATE_INK;      // NOT PAL.bg — see the note above bannerY()';

/* A: device-space square at the top-left of measure.mjs's ROI. The ROI's origin
 * is measure.mjs's own arithmetic — cx = (w - 700) >> 1, cy = round(h * 0.20) —
 * restated here and nowhere else, and +20,+20 puts the square unambiguously
 * inside it and unambiguously outside the plate (which starts at ROI y ~622). */
const INJECT_A = PLATE_FILL + `
    { var _q = ctx.canvas, _qx = ((_q.width - 700) >> 1) + 20, _qy = Math.round(_q.height * 0.20) + 20;
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1;
      ctx.fillStyle = '#000000'; ctx.fillRect(_qx, _qy, 8, 8); ctx.restore(); ctx.globalAlpha = 0.9; }`;

/* B/C: the plate's own path, filled pure black at alpha 1, BEFORE the plate
 * composites — the darkest board that can exist under the plate. */
const INJECT_B = `    { ctx.globalAlpha = 1; ctx.fillStyle = '#000000'; ctx.fill(); ctx.globalAlpha = 0.9; }
` + PLATE_FILL;

const CASES = [
  { id: 'A', port: 5461, why: 'pure-black BOARD patch OUTSIDE the plate, repainted build',
    expect: 'RED', subs: [[PLATE_FILL, INJECT_A]] },
  { id: 'B', port: 5462, why: 'pure-black BOARD under the plate, REPAINTED plate #0b0709',
    expect: '?', subs: [[PLATE_FILL, INJECT_B]] },
  { id: 'C', port: 5463, why: 'the SAME injection, PRE-CHANGE plate #000000',
    expect: 'RED', subs: [[PLATE_FILL, INJECT_B], [PLATE_DECL, "  var PLATE_INK = '#000000';"]] },
];

const out = [];
const say = (s = '') => { out.push(s); console.log(s); };

say('BLACKCTL — the colour law\'s must-fail control, through the repainted plate');
say('='.repeat(88));
say(`js/game.js as shipped: ${Buffer.byteLength(ORIG)} bytes  sha256 ${ORIG_SHA}`);
say(`the gate is output/dots/measure.mjs, unmodified, run as: node --import <pin.mjs> output/dots/measure.mjs <port>`);
say('');

const RESULT = { origSha: ORIG_SHA, cases: [] };
try {
  for (const C of CASES) {
    let src = ORIG;
    for (const [from, to] of C.subs) {
      const n = src.split(from).length - 1;
      if (n !== 1) throw new Error(`case ${C.id}: anchor matched ${n} times, must be exactly 1:\n${from}`);
      src = src.replace(from, to);
    }
    writeFileSync(GAME, src, 'utf8');
    const r = spawnSync(process.execPath, ['--import', PIN, MEASURE, String(C.port)],
                        { cwd: join(HERE, '..', '..'), encoding: 'utf8', maxBuffer: 64 << 20 });
    const txt = (r.stdout || '') + (r.stderr || '');
    const rows = [...txt.matchAll(/(dots (?:OFF|ON ))\s+cyan (\d+) · pure #000000 (\d+) · pure #FFFFFF (\d+)\s+-> (PASS|FAIL)/g)]
      .map((m) => ({ frame: m[1].trim(), cyan: +m[2], black: +m[3], white: +m[4], verdict: m[5] }));
    const pinned = /\[pin\] puppeteer\.launch is pinned/.test(txt);
    const warmed = /\[pin\] warm-up page loaded and discarded/.test(txt);
    say(`── CASE ${C.id}  ${C.why}`);
    say(`   substitutions applied: ${C.subs.length}, each exactly once · served build sha256 ${sha(src)}`);
    say(`   pinned ${pinned ? 'YES' : 'NO'} · warm-up ${warmed ? 'YES' : 'NO'} · measure.mjs exit ${r.status}`);
    if (!rows.length) say(`   NO COLOUR-LAW ROWS PARSED — the run failed. tail:\n${txt.slice(-600)}`);
    for (const w of rows)
      say(`   ${w.frame.padEnd(9)} pure #000000 ${String(w.black).padStart(6)} · cyan ${w.cyan} · pure #FFFFFF ${w.white}   -> ${w.verdict}`);
    const red = rows.some((w) => w.verdict === 'FAIL');
    say(`   VERDICT: the banned-literal clause is ${red ? 'RED' : 'GREEN'}${C.expect === 'RED' ? (red ? '   <- as required' : '   <- THE CONTROL DID NOT FIRE') : ''}`);
    say('');
    RESULT.cases.push({ id: C.id, why: C.why, rows, red, sha: sha(src) });
  }
} finally {
  writeFileSync(GAME, ORIG, 'utf8');
  const back = sha(readFileSync(GAME, 'utf8'));
  say(`js/game.js RESTORED: sha256 ${back}  ${back === ORIG_SHA ? 'IDENTICAL to the pre-run file' : '*** NOT RESTORED ***'}`);
  RESULT.restored = back === ORIG_SHA;
  writeFileSync(join(HERE, 'BLACKCTL.txt'), out.join('\n') + '\n');
  writeFileSync(join(HERE, 'BLACKCTL.json'), JSON.stringify(RESULT, null, 1));
}
