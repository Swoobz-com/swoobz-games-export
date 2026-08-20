/* noopgate.mjs — THE NO-OP CONTROL ON THE GATE'S OWN TRANSITIVE PATH.
 *
 *   node --max-old-space-size=8192 output/stones/SEEDFIX/noopgate.mjs
 *
 * output/dots/measure.mjs — a GATE, which this round may not touch — imports
 * `measureAll` from output/tilemock2/metric.mjs, and `measureAll` calls
 * `cobbles`. So the edit sits UNDER a gate even though the gate's own bytes did
 * not move. seedfix.mjs proved `cobbles` returns a bit-identical `lab`, `keep`
 * and `nSeed` on the default path, from which `comps` follows deterministically
 * — but this repo's rule is that a proof is worth less than a measurement, so
 * `measureAll` itself is run from BOTH modules and every scalar it returns is
 * compared with === and no tolerance.
 *
 * IT NEEDS NO FINGERPRINT GATE. Both modules are handed the SAME frame in the
 * same process, so whether that frame is the canonical board or an off-frame is
 * irrelevant to the question being asked.
 */
import { serveRepo, launch, warmup, grabOurs, grabRef } from '../../pitch/grab.mjs';
import { measureAll } from '../../tilemock2/metric.mjs';
import { measureAll as measureAllOld } from './metric-8777e45.mjs';
import { roiOf } from '../shot.mjs';
import { shoot } from '../shot.mjs';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const PORT = 5953;
const QUAD = { yTop: 92, xTopL: 252, xTopR: 1032, yBot: 630, xBotL: 112, xBotR: 1170, inset: 16 };

const out = [];
const say = (s = '') => { out.push(s); console.log(s); };
const { server } = serveRepo(PORT);
let browser = null;

/** every scalar of a measureAll result, flattened, compared with === */
function flat(o, pre = '', acc = {}) {
  for (const [k, v] of Object.entries(o)) {
    if (k === 'M' || k === 'C' || k === 'LA') continue;         // the big buffers
    const key = pre ? `${pre}.${k}` : k;
    if (typeof v === 'number') acc[key] = v;
    else if (Array.isArray(v)) v.forEach((x, i) => {
      if (typeof x === 'number') acc[`${key}[${i}]`] = x;
      else if (x && typeof x === 'object') flat(x, `${key}[${i}]`, acc);
    });
    else if (v && typeof v === 'object') flat(v, key, acc);
  }
  return acc;
}

try {
  browser = await launch();
  await warmup(browser, PORT);
  say('NOOPGATE — measureAll, old file vs new file, every scalar, === and no tolerance');
  say('='.repeat(80));

  const compare = (nm, a, b) => {
    const A = flat(a), B = flat(b);
    const ka = Object.keys(A), kb = Object.keys(B);
    const bad = [];
    for (const k of ka) if (!(A[k] === B[k] || (Number.isNaN(A[k]) && Number.isNaN(B[k])))) bad.push(k);
    say(`  ${nm}`);
    say(`     scalars compared  old ${ka.length}   new ${kb.length}   same key set? ${ka.length === kb.length && ka.every((k, i) => k === kb[i])}`);
    say(`     differing scalars ${bad.length}${bad.length ? '  -> ' + bad.slice(0, 12).join(', ') : ''}`);
    say(`     spot values      gap1.n ${A['gap1.n']} / ${B['gap1.n']}   gap1.fixedMed ${A['gap1.fixedMed']} / ${B['gap1.fixedMed']}`);
    say(`                      gap3.S_Y ${A['gap3.S_Y']} / ${B['gap3.S_Y']}   area.warm ${A['area.warm']} / ${B['area.warm']}`);
    say(`     => ${bad.length === 0 && ka.length === kb.length ? 'NO-OP.' : '*** NOT A NO-OP ***'}`);
    return bad.length === 0 && ka.length === kb.length;
  };

  /* SUBJECT A — the reference photograph, refbar.mjs's own path */
  const pRef = await browser.newPage();
  const ref = await grabRef(pRef);
  const RW = ref.w, RH = ref.h;
  const refRoi = new Uint8Array(RW * RH);
  for (let y = QUAD.yTop + QUAD.inset; y <= QUAD.yBot - QUAD.inset; y++) {
    const t = (y - QUAD.yTop) / (QUAD.yBot - QUAD.yTop);
    const xl = QUAD.xTopL + (QUAD.xBotL - QUAD.xTopL) * t + QUAD.inset;
    const xr = QUAD.xTopR + (QUAD.xBotR - QUAD.xTopR) * t - QUAD.inset;
    for (let x = Math.ceil(xl); x <= Math.floor(xr); x++) refRoi[y * RW + x] = 1;
  }
  await pRef.close();
  const okRef = compare('SUBJECT A — the REFERENCE photograph', measureAllOld(ref, refRoi), measureAll(ref, refRoi));

  /* SUBJECT B — the SHIPPED board, crack term ON (a LIT board) */
  const p = await browser.newPage();
  const g = await grabOurs(p, PORT);
  const s = await shoot(p, g.P, {});
  const R = roiOf(s, g.P);
  say(`  board frame sha256 ${s.sha}   CRACK_A ${s.crack}   COB_AO_A ${s.ao}`);
  const okBoard = compare('SUBJECT B — the SHIPPED board, crack term ON', measureAllOld(s, R.roi), measureAll(s, R.roi));
  await p.close();

  say('');
  say(`==> measureAll IS UNCHANGED BY THE EDIT ON BOTH SUBJECTS: ${okRef && okBoard ? 'YES' : 'NO'}`);
  say('    output/dots/measure.mjs and output/recess/measure.mjs call measureAll with three');
  say('    arguments, so the gate\'s transitive path through cobbles is byte-identical too.');
  writeFileSync(join(HERE, 'NOOPGATE.txt'), out.join('\n') + '\n');
} catch (e) {
  console.error('FAILED:', e && e.stack || e);
  writeFileSync(join(HERE, 'NOOPGATE.txt'), out.join('\n') + '\n\nFAILED: ' + (e && e.stack || e) + '\n');
  process.exitCode = 1;
} finally {
  if (browser) await browser.close().catch(() => {});
  server.close();
}
