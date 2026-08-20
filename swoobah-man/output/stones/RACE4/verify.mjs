/* RACE4/verify.mjs — THE BEFORE/AFTER, run with the SAME code on both sides.
 *
 * The harness pattern every measured round in this project uses:
 *     grabOurs(page, PORT)  ->  shoot(page, g.P, ...)  ->  shoot(page, g.P, ...)
 * i.e. one page, several art states. This file runs exactly that, N times, at a
 * chosen CPU throttling rate, and reports the distinct fingerprints and the
 * off-frame rate.
 *
 * It is executed TWICE: once against grab.mjs as it stands, and once against
 * grab.mjs with the fix. Nothing else changes between the two executions —
 * same file, same N, same rate, same port.
 *
 *   node verify.mjs <TAG> [N] [cpuRate]
 */
import { serveRepo, launch, warmup, grabOurs, fp256 } from '../../pitch/grab.mjs';
import { shoot } from '../shot.mjs';
import { writeFileSync, mkdirSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
mkdirSync(HERE, { recursive: true });
const TAG = process.argv[2] || 'X';
const N = Number(process.argv[3] || 16);
const RATE = Number(process.argv[4] || 4);
const PORT = 5737 + (RATE === 1 ? 1 : 0);

const KNOWN = {
  '04461f84': 'grabOurs canonical', 'df8ec8ba': 'shoot SHIP, 1 dot eaten (session "canonical")',
  '71b1cf80': 'shoot OFF, 1 dot eaten (session "canonical")',
  '879d6ae4': 'RECORDED off-frame (FIXPOP/SOLVE)', '8fcbd302': 'RECORDED off-frame (SEEDFIX/SHELLBISECT)',
  '8d2e1b65': 'RECORDED off-frame (SHELLBISECT/NOOPGATE)',
  '18da99df': 'SHIP partner of 8fcbd302', 'deccb79e': 'SHIP, 4 dots eaten', '065ffc43': 'OFF, 4 dots eaten',
  'd1c6b035': 'SHIP, 2 dots eaten', 'cdef8841': 'OFF, 2 dots eaten',
};
const tag = (s) => KNOWN[s.slice(0, 8)] || 'unlabelled';
const L = [];
const say = (s = '') => { L.push(s); console.log(s); };

const PROBE = () => {
  const G = window.SwoobahGame, V = G.VIEW, S = G.state(), c = V.CAM.at();
  return { rem: S.grid.remaining, camY: c.y, paused: S.paused, frame: S.frame, row: S.player.row };
};

const { server } = serveRepo(PORT);
let browser = null;
try {
  browser = await launch();
  await warmup(browser, PORT);
  const R4 = join(HERE, '..', '..', '..', '..');
  say(`RACE4 / VERIFY  ${TAG}`);
  say('='.repeat(80));
  say(`grab.mjs blob ${execSync('git hash-object swoobah-man/output/pitch/grab.mjs', { cwd: R4 }).toString().trim()}`);
  say(`pages ${N}   CPU throttling ${RATE}x   port ${PORT}`);
  say('pattern: grabOurs -> shoot SHIP -> shoot OFF, on ONE page, N times');
  say('');
  const rows = [];
  for (let t = 1; t <= N; t++) {
    const p = await browser.newPage();
    p.on('pageerror', (e) => console.log('PAGEERROR:', e.message));
    let cdp = null;
    if (RATE > 1) { cdp = await p.target().createCDPSession(); await cdp.send('Emulation.setCPUThrottlingRate', { rate: RATE }); }
    const g = await grabOurs(p, PORT);
    const shaG = fp256(g);
    const st = await p.evaluate(PROBE);
    const sShip = await shoot(p, g.P, {});
    const sOff = await shoot(p, g.P, { crack: 0 });
    if (cdp) await cdp.detach().catch(() => {});
    await p.close();
    rows.push({ t, shaG, ship: sShip.sha, off: sOff.sha, st });
    say(`  ${String(t).padStart(2)}  GRAB ${shaG.slice(0, 8)}  SHIP ${sShip.sha.slice(0, 8)}  OFF ${sOff.sha.slice(0, 8)}` +
        `   remaining ${st.rem}  camY ${st.camY.toFixed(3)}  paused ${st.paused}  row ${st.row}`);
  }
  say('');
  const cnt = (k) => { const m = new Map(); for (const r of rows) m.set(r[k], (m.get(r[k]) || 0) + 1); return [...m.entries()].sort((a, b) => b[1] - a[1]); };
  for (const [k, nm] of [['shaG', 'GRAB'], ['ship', 'SHIP'], ['off', 'OFF ']]) {
    const d = cnt(k);
    say(`  ${nm}  distinct ${d.length}`);
    for (const [s, c] of d) say(`        ${s.slice(0, 16)} x${c}/${N}   ${tag(s)}`);
  }
  const modalShip = cnt('ship')[0][0], modalOff = cnt('off')[0][0];
  const off = rows.filter((r) => r.ship !== modalShip || r.off !== modalOff).length;
  say('');
  say(`  DISTINCT SHOOT-FRAME STATES: SHIP ${cnt('ship').length}   OFF ${cnt('off').length}`);
  say(`  OFF-MODAL PAGES ${off} of ${N}   rate ${(off / N).toFixed(4)}`);
  say(`  distinct grid.remaining across pages: ${[...new Set(rows.map((r) => r.st.rem))].sort().join(' ')}`);
  say(`  distinct camY across pages:          ${[...new Set(rows.map((r) => r.st.camY.toFixed(3)))].join(' ')}`);
  writeFileSync(join(HERE, `VERIFY-${TAG}.json`), JSON.stringify(rows, null, 1));
  writeFileSync(join(HERE, `VERIFY-${TAG}.txt`), L.join('\n') + '\n');
} finally {
  if (browser) await browser.close().catch(() => {});
  server.close();
}
