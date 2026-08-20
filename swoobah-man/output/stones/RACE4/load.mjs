/* RACE4/load.mjs — IS IT THE STATE OR IS IT THE RASTER? and does LOAD force it?
 *
 * Two things this hunt still needs.
 *
 * (1) THE STATE, MEASURED INSTEAD OF ASSUMED. `G.render(S)` is synchronous, so a
 *     frame can only differ if the STATE it renders from differs, or if a cache
 *     it blits from was built differently. Nobody has separated those. grabOurs
 *     already carries the seam for it: `before` is a string run in the page
 *     AFTER the pose and BEFORE `S.frame = 0` and the render. A `before` that
 *     only READS and stashes is a no-op on the pixels — asserted here by the
 *     fingerprint still coming back 04461f84.
 *
 *     What it reads that no run has read: `S.frame` AT POSE TIME. That is the
 *     number of frames the page's own rAF loop ran before the instrument caught
 *     it — i.e. how long the page was alive — and it is the natural measure of
 *     "how busy was this machine". `S.frame` is pinned to 0 a line later, so this
 *     value has never been recorded anywhere.
 *
 * (2) LOAD, AS THE FORCING LEVER. Every recorded off-frame was drawn by a
 *     harness doing heavy node-side work between pages (FIXPOP/SEEDFIX label
 *     2.25M-pixel buffers between page loads). An idle machine has produced
 *     ZERO off-frames in this round's control pages. So the forcing lever for a
 *     load-sensitive race is LOAD: Chrome's own renderer throttled through CDP,
 *     which multiplies every window between an async completion and the
 *     measured frame without changing one line of the page.
 */
import { serveRepo, launch, warmup, grabOurs, fp256 } from '../../pitch/grab.mjs';
import { shoot } from '../shot.mjs';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
mkdirSync(HERE, { recursive: true });
const PORT = 5734;
const N = Number(process.argv[2] || 6);
const ONLY = process.argv[3] || null;

const KNOWN = {
  '04461f84': 'grabOurs CANONICAL', 'f7a5697a': 'grabOurs off-frame (race #3, pre-fix)',
  'df8ec8ba': 'shoot SHIP CANONICAL', '71b1cf80': 'shoot OFF CANONICAL',
  '879d6ae4': '*** RECORDED POST-FIX OFF-FRAME ***', '8fcbd302': '*** RECORDED POST-FIX OFF-FRAME ***',
  '8d2e1b65': 'off-frame, ARM B pre-fix', 'ede05f3b': 'off-frame, ARM B pre-fix',
  '79fd37e5': 'off-frame, ARM B pre-fix',
  '8ec97cf3': 'RACE4 forced: Google-Fonts request failed', 'cbddcfdf': 'RACE4 forced: cast atlas decoded late',
  '9af5cd65': 'RACE4 forced: font (SHIP)', 'df8651c4': 'RACE4 forced: font (OFF)',
  'bc5af298': 'RACE4 forced: cast (SHIP)', '527dbd27': 'RACE4 forced: cast (OFF)',
};
const tag = (s) => KNOWN[s.slice(0, 8)] || 'NEW';

const L = [];
const say = (s = '') => { L.push(s); console.log(s); };

/* ── THE READ-ONLY `before`. Stashes; never assigns to anything the renderer
 * reads. Its no-op-ness is not asserted, it is MEASURED: the CTL arm's
 * fingerprint must still be 04461f84. ───────────────────────────────────────── */
const BEFORE = `
  var CAM = V.CAM.at();
  var st = {
    frameAtPose: S.frame,
    camX: CAM.x, camY: CAM.y, camReady: CAM.ready, camZ: V.CAM.zoom(),
    bakes: V.TEX.bakes(), texReady: V.TEX.ready(), texSize: V.TEX.size(),
    coinReady: G.COIN.ready(),
    geist8: document.fonts ? document.fonts.check('8px "Geist Mono"') : null,
    geist5: document.fonts ? document.fonts.check('5px "Geist Mono"') : null,
    faces: document.fonts ? Array.prototype.filter.call(document.fonts, function (x) { return x.status === 'loaded'; }).length : -1,
    dpr: window.devicePixelRatio,
    cw: document.querySelector('canvas').width, chh: document.querySelector('canvas').height,
    phase: S.phase, roundKind: S.round && S.round.phase ? S.round.phase.kind : null,
    px: S.player.x, py: S.player.y, pcol: S.player.col, prow: S.player.row,
    dots: (function () { var n = 0, i, j; for (i = 0; i < S.grid.length; i++)
      for (j = 0; j < S.grid[i].length; j++) if (S.grid[i][j] === 2 || S.grid[i][j] === 3) n++; return n; }()),
    t: performance.now()
  };
  /* a hash of the WHOLE posed state, so "the state is identical" is a number */
  var seen = [];
  var js = JSON.stringify(S, function (k, v) {
    if (typeof v === 'function') return '[fn]';
    if (typeof v === 'bigint') return 'B' + v.toString();
    if (typeof v === 'object' && v !== null) { if (seen.indexOf(v) >= 0) return '[cyc]'; seen.push(v); }
    return v;
  });
  var hh = 2166136261 >>> 0;
  for (var q = 0; q < js.length; q++) { hh = (hh ^ js.charCodeAt(q)) >>> 0; hh = Math.imul(hh, 16777619) >>> 0; }
  st.stateHash = hh >>> 0; st.stateLen = js.length;
  window.__R4S = st;
`;

const ARMS = [['CTL', 0], ['CPU4', 4], ['CPU10', 10], ['CPU20', 20]];

const { server } = serveRepo(PORT);
let browser = null;
try {
  browser = await launch();
  await warmup(browser, PORT);
  say('RACE4 / LOAD — the posed STATE, page by page, and CPU load as the lever');
  say('='.repeat(80));
  say(`pages per arm ${N}   port ${PORT}`);
  say('`before` is READ-ONLY; its no-op-ness is proven by CTL still hashing 04461f84.');
  say('');

  const out = [];
  for (const [name, rate] of ARMS) {
    if (ONLY && !ONLY.split(',').includes(name)) continue;
    say(`ARM ${name}${rate ? `  (Emulation.setCPUThrottlingRate ${rate})` : ''}`);
    say('-'.repeat(80));
    const rows = [];
    for (let t = 1; t <= N; t++) {
      const p = await browser.newPage();
      p.on('pageerror', (e) => console.log('PAGEERROR:', e.message));
      let cdp = null;
      if (rate) { cdp = await p.target().createCDPSession(); await cdp.send('Emulation.setCPUThrottlingRate', { rate }); }
      const t0 = Date.now();
      const g = await grabOurs(p, PORT, BEFORE);
      const ms = Date.now() - t0;
      const st = await p.evaluate(() => window.__R4S);
      const shaG = fp256(g);
      const sShip = await shoot(p, g.P, {});
      const sOff = await shoot(p, g.P, { crack: 0 });
      if (cdp) await cdp.detach().catch(() => {});
      await p.close();
      rows.push({ t, shaG, ship: sShip.sha, off: sOff.sha, ms, st, cam: sShip.cam });
      say(`  run ${String(t).padStart(2)}  GRAB ${shaG.slice(0, 8)} ${tag(shaG) === 'grabOurs CANONICAL' ? '  ' : '<<'}` +
          ` SHIP ${sShip.sha.slice(0, 8)} OFF ${sOff.sha.slice(0, 8)}` +
          `  frameAtPose ${String(st.frameAtPose).padStart(4)}  cam ${st.camX.toFixed(3)},${st.camY.toFixed(3)} rdy ${st.camReady ? 'Y' : 'N'}` +
          `  bakes ${st.bakes} tex ${st.texReady ? 'Y' : 'N'} coin ${st.coinReady ? 'Y' : 'N'}` +
          `  Geist ${st.geist8 ? 'Y' : 'N'}${st.geist5 ? 'Y' : 'N'} faces ${st.faces}` +
          `  dots ${st.dots}  stateHash ${st.stateHash}  ${ms}ms`);
    }
    const u = (k, f2 = (r) => r[k]) => [...new Set(rows.map(f2))];
    say(`  distinct GRAB ${u('shaG').length}   SHIP ${u('ship').length}   OFF ${u('off').length}` +
        `   stateHash ${u(null, (r) => r.st.stateHash).length}   cam(shot) ${u('cam').length}` +
        `   camXY ${u(null, (r) => `${r.st.camX},${r.st.camY}`).length}` +
        `   frameAtPose ${u(null, (r) => r.st.frameAtPose).sort((a, b) => a - b).join('/')}`);
    for (const [k, nm] of [['shaG', 'GRAB'], ['ship', 'SHIP'], ['off', 'OFF ']]) {
      const m = new Map(); for (const r of rows) m.set(r[k], (m.get(r[k]) || 0) + 1);
      for (const [s, c] of m) say(`     ${nm} ${s.slice(0, 16)} x${c}/${rows.length}   ${tag(s)}`);
    }
    say('');
    out.push({ name, rate, rows });
  }
  writeFileSync(join(HERE, 'LOAD.json'), JSON.stringify(out, null, 1));
  writeFileSync(join(HERE, `LOAD${ONLY ? '-' + ONLY.replace(/,/g, '_') : ''}.txt`), L.join('\n') + '\n');
} finally {
  if (browser) await browser.close().catch(() => {});
  server.close();
}
