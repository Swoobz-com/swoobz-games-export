/* RACE4/modes.mjs — THE SIGNATURE COLLECTOR, step 1 of the fourth-race hunt.
 *
 * The three fixed non-determinisms were each found by FORCING. The fourth has
 * only ever been COUNTED, and counting is how the first three hid. Before a
 * forcing harness can be built, the thing being forced has to be described: this
 * file draws fresh pages through the PINNED instrument, records EVERY
 * fingerprint, and — for every frame that is not the modal one — computes the
 * spatial diff against the modal frame.
 *
 * WHAT IT ADDS THAT THE COUNTING RUNS DID NOT:
 *   1. the SAME page renders the same art state TWICE. If an off-frame page
 *      re-renders off, the defect is a PERSISTENT per-page cache, not a
 *      first-frame race. Nobody has asked this.
 *   2. the camera hash of every page, compared ACROSS pages, so a dpr/geometry
 *      term would show up as a different `cam` rather than as pixels.
 *   3. the diff's SHAPE: differing-pixel count, bbox, 8-connected component
 *      count, and the row/column profile. 509 components == the dot layer.
 *   4. page diagnostics at shot time (bakes, texReady, coin/cast decode, fonts).
 *
 * IO is output/pitch/grab.mjs, unmodified. Nothing here writes outside RACE4/.
 */
import { serveRepo, launch, warmup, grabOurs, savePng, fp256 } from '../../pitch/grab.mjs';
import { shoot } from '../shot.mjs';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
mkdirSync(HERE, { recursive: true });
const PORT = 5731;
const N = Number(process.argv[2] || 24);

const L = [];
const say = (s = '') => { L.push(s); console.log(s); };
const f = (v, n = 4) => (v === null || v === undefined || Number.isNaN(v) ? 'n/a' : Number(v).toFixed(n));

/* ── the diff, as a SHAPE and not a count ─────────────────────────────────── */
function diffShape(a, b) {
  const A = a.d, B = b.d, w = a.w, h = a.h;
  const mask = new Uint8Array(w * h);
  let n = 0, maxd = 0, sum = 0;
  let x0 = w, x1 = -1, y0 = h, y1 = -1;
  const rowN = new Int32Array(h), colN = new Int32Array(w);
  for (let p = 0, i = 0; p < w * h; p++, i += 4) {
    const d = Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]),
                       Math.abs(A[i + 2] - B[i + 2]), Math.abs(A[i + 3] - B[i + 3]));
    if (!d) continue;
    mask[p] = 1; n++; sum += d; if (d > maxd) maxd = d;
    const y = (p / w) | 0, x = p - y * w;
    rowN[y]++; colN[x]++;
    if (x < x0) x0 = x; if (x > x1) x1 = x;
    if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  /* 8-connected components, iterative. A dot-layer defect is ~509 small blobs;
   * a wedge is one big one. */
  const comps = [];
  const seen = new Uint8Array(w * h);
  const st = new Int32Array(1 << 20);
  for (let p = 0; p < w * h; p++) {
    if (!mask[p] || seen[p]) continue;
    let sp = 0; st[sp++] = p; seen[p] = 1;
    let cn = 0, cx0 = w, cx1 = -1, cy0 = h, cy1 = -1;
    while (sp) {
      const q = st[--sp];
      const y = (q / w) | 0, x = q - y * w;
      cn++;
      if (x < cx0) cx0 = x; if (x > cx1) cx1 = x;
      if (y < cy0) cy0 = y; if (y > cy1) cy1 = y;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const r = ny * w + nx;
        if (mask[r] && !seen[r] && sp < st.length) { seen[r] = 1; st[sp++] = r; }
      }
    }
    comps.push({ n: cn, x0: cx0, x1: cx1, y0: cy0, y1: cy1 });
  }
  comps.sort((p, q) => q.n - p.n);
  return { n, maxd, mean: n ? sum / n : 0, bbox: [x0, y0, x1, y1], comps, rowN, colN, mask, w, h };
}

/* an amplified diff picture: every differing pixel painted, scaled by |delta| */
function diffImg(a, b, D) {
  const out = new Uint8ClampedArray(a.w * a.h * 4);
  const A = a.d, B = b.d;
  for (let p = 0, i = 0; p < a.w * a.h; p++, i += 4) {
    const g = (A[i] * 0.3 + A[i + 1] * 0.6 + A[i + 2] * 0.1) * 0.25;
    out[i] = g; out[i + 1] = g; out[i + 2] = g; out[i + 3] = 255;
    if (D.mask[p]) {
      const d = Math.min(255, Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]),
                                       Math.abs(A[i + 2] - B[i + 2])) * 12 + 60);
      out[i] = d; out[i + 1] = 0; out[i + 2] = d >> 2;
    }
  }
  return { w: a.w, h: a.h, d: out };
}

const DIAG = () => {
  const g = window.SwoobahGame, V = g.VIEW, cv = document.querySelector('canvas');
  const nav = performance.getEntriesByType('navigation')[0] || {};
  return {
    bakes: V.TEX.bakes(), texReady: V.TEX.ready(), texOn: V.TEX.on(),
    texSize: V.TEX.size(), coinReady: g.COIN.ready(),
    dpr: window.devicePixelRatio, cw: cv.width, ch: cv.height,
    cssW: cv.getBoundingClientRect().width, cssH: cv.getBoundingClientRect().height,
    fonts: document.fonts ? document.fonts.status : 'n/a',
    fontsN: document.fonts ? document.fonts.size : -1,
    camAt: V.CAM.at(), camZ: V.CAM.zoom(),
    res: performance.getEntriesByType('resource').length,
    domInt: nav.domInteractive || 0, loadEnd: nav.loadEventEnd || 0,
    now: performance.now(),
  };
};

const { server } = serveRepo(PORT);
let browser = null;
try {
  browser = await launch();
  await warmup(browser, PORT);

  say('RACE4 / MODES — every fingerprint this instrument draws, and the SHAPE of');
  say('each off-frame against the modal frame.');
  say('='.repeat(80));
  say(`pages ${N}   port ${PORT}   IO output/pitch/grab.mjs (PIN_ARGS + warmup + S.frame=0 + bakes>=1)`);
  say('per page: grabOurs SHIP frame, then shoot SHIP / OFF / OFF again on the SAME page.');
  say('');

  const rows = [];
  const keep = new Map();          // sha -> the buffer, first sighting only
  for (let i = 1; i <= N; i++) {
    const p = await browser.newPage();
    p.on('pageerror', (e) => console.log('PAGEERROR:', e.message));
    const t0 = Date.now();
    const g = await grabOurs(p, PORT);
    const tGrab = Date.now() - t0;
    const shaG = fp256(g);
    const diag = await p.evaluate(DIAG);
    const sShip = await shoot(p, g, {});
    const sOff = await shoot(p, g, { crack: 0 });
    const sOff2 = await shoot(p, g, { crack: 0 });
    for (const [tag, s] of [['SHIP', sShip], ['OFF', sOff]])
      if (!keep.has(s.sha) && keep.size < 10) keep.set(s.sha, { tag, img: s, page: i });
    if (!keep.has(shaG) && keep.size < 10) keep.set(shaG, { tag: 'GRAB', img: g, page: i });
    rows.push({ i, shaG, ship: sShip.sha, off: sOff.sha, off2: sOff2.sha,
                cam: sShip.cam, camOff: sOff.cam, diag, tGrab });
    say(`  page ${String(i).padStart(2)}  grab ${shaG.slice(0, 8)}  ship ${sShip.sha.slice(0, 8)}` +
        `  off ${sOff.sha.slice(0, 8)}  off2 ${sOff2.sha.slice(0, 8)}` +
        `  cam ${sShip.cam}  bakes ${diag.bakes}  tex ${diag.texReady ? 'Y' : 'N'}` +
        `  dpr ${diag.dpr}  ${diag.cw}x${diag.ch}  fonts ${diag.fonts}/${diag.fontsN}  ${tGrab}ms`);
    await p.close();
  }
  say('');

  const tally = (k) => {
    const m = new Map();
    for (const r of rows) m.set(r[k], (m.get(r[k]) || 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  };
  say('TALLIES');
  say('-'.repeat(80));
  for (const k of ['shaG', 'ship', 'off', 'off2']) {
    say(`  ${k}:`);
    for (const [s, c] of tally(k)) say(`     ${s.slice(0, 16)}...  x${c}`);
  }
  const modalShip = tally('ship')[0][0], modalOff = tally('off')[0][0];
  const offPages = rows.filter((r) => r.ship !== modalShip || r.off !== modalOff);
  say('');
  say(`  OFF-FRAME PAGES: ${offPages.length} of ${N}  rate ${f(offPages.length / N, 4)}`);
  say('');

  say('WITHIN-PAGE REPEATABILITY — does an off-frame page re-render off?');
  say('-'.repeat(80));
  for (const r of rows) {
    const bad = r.ship !== modalShip || r.off !== modalOff;
    say(`  page ${String(r.i).padStart(2)}  ${bad ? 'OFF-FRAME' : 'canonical'}` +
        `   grab==ship ${r.shaG === r.ship ? 'YES' : 'NO'}   off==off2 ${r.off === r.off2 ? 'YES' : 'NO'}` +
        `   cam(ship)==cam(off) ${r.cam === r.camOff ? 'YES' : 'NO'}`);
  }
  const camSet = new Set(rows.map((r) => r.cam));
  say(`  distinct camera hashes over ${N} pages: ${camSet.size}   ${[...camSet].join(' ')}`);
  say('');

  /* ── THE SHAPE OF EACH MODE ─────────────────────────────────────────────── */
  say('THE SHAPE OF EVERY OFF-FRAME, against the modal frame of the SAME art state');
  say('-'.repeat(80));
  const pShot = await browser.newPage();
  const J = { rows: rows.map((r) => ({ ...r, diag: undefined })), modalShip, modalOff, shapes: [] };
  for (const state of ['SHIP', 'OFF']) {
    const modal = state === 'SHIP' ? modalShip : modalOff;
    const base = keep.get(modal);
    if (!base) { say(`  ${state}: modal buffer not retained`); continue; }
    for (const [sha, rec] of keep) {
      if (rec.tag !== state || sha === modal) continue;
      const D = diffShape(base.img, rec.img);
      const g0 = keep.get(modal).img;
      say(`  ${state}  ${sha.slice(0, 16)}...  first seen page ${rec.page}`);
      say(`     differing px ${D.n} of ${D.w * D.h} (${f(100 * D.n / (D.w * D.h), 3)}%)` +
          `   maxdelta ${D.maxd}   mean|d| ${f(D.mean, 2)}`);
      say(`     bbox x ${D.bbox[0]}..${D.bbox[2]}  y ${D.bbox[1]}..${D.bbox[3]}` +
          `   (canvas ${D.w}x${D.h})`);
      say(`     8-connected components ${D.comps.length}` +
          `   largest ${D.comps.slice(0, 5).map((c) => c.n).join(', ')}`);
      if (D.comps.length) {
        const c = D.comps[0];
        say(`     largest component bbox x ${c.x0}..${c.x1}  y ${c.y0}..${c.y1}`);
      }
      const med = D.comps.length ? D.comps[Math.floor(D.comps.length / 2)].n : 0;
      say(`     median component size ${med} px`);
      const rowsHit = [...D.rowN].filter((v) => v > 0).length;
      const colsHit = [...D.colN].filter((v) => v > 0).length;
      say(`     canvas rows touched ${rowsHit}/${D.h}   columns touched ${colsHit}/${D.w}`);
      /* the left-edge question, asked as a number */
      let leftN = 0; for (let x = 0; x < Math.round(D.w * 0.12); x++) leftN += D.colN[x];
      say(`     share of the diff in the LEFT 12% of the canvas: ${f(100 * leftN / D.n, 2)}%`);
      const nm = `RACE4-DIFF-${state}-${sha.slice(0, 8)}.png`;
      await savePng(pShot, join(HERE, nm), diffImg(g0, rec.img, D));
      say(`     picture ${nm}`);
      say('');
      J.shapes.push({ state, sha, page: rec.page, n: D.n, maxd: D.maxd, mean: D.mean,
                      bbox: D.bbox, comps: D.comps.length, top: D.comps.slice(0, 8),
                      median: med, rowsHit, colsHit, leftShare: leftN / D.n });
    }
  }
  await pShot.close();

  say('DIAGNOSTICS, off-frame pages against canonical pages');
  say('-'.repeat(80));
  const keys = ['bakes', 'texReady', 'coinReady', 'dpr', 'cw', 'ch', 'fonts', 'fontsN', 'res'];
  for (const k of keys) {
    const bad = [...new Set(offPages.map((r) => JSON.stringify(r.diag[k])))].join(' ');
    const ok = [...new Set(rows.filter((r) => !offPages.includes(r)).map((r) => JSON.stringify(r.diag[k])))].join(' ');
    say(`  ${k.padEnd(10)} off-frame: ${bad.padEnd(24)} canonical: ${ok}`);
  }
  const tOff = offPages.map((r) => r.tGrab), tOk = rows.filter((r) => !offPages.includes(r)).map((r) => r.tGrab);
  const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);
  say(`  grab ms    off-frame mean ${f(mean(tOff), 1)} (${tOff.join(',')})   canonical mean ${f(mean(tOk), 1)}`);
  say('');

  writeFileSync(join(HERE, 'MODES.json'), JSON.stringify(J, null, 1));
  writeFileSync(join(HERE, 'MODES.txt'), L.join('\n') + '\n');
} finally {
  if (browser) await browser.close().catch(() => {});
  server.close();
}
