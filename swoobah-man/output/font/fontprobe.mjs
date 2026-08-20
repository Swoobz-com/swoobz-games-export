/* fontprobe.mjs — the instrument for PREREG step 3a's B1/B2/B4 and P1.
 *
 * ONE question, asked four ways: does the frame this project measures depend on a
 * resource fetched over the public internet, and on two decodes nobody waits for?
 *
 * IT DRIVES THE REAL PATH. Every frame here comes from grab.mjs's `grabOurs` — the
 * same function measure.mjs and calib.mjs use — through `launch(PIN_ARGS)` and the
 * discarded `warmup` page. A probe that re-implemented the pose would be measuring a
 * different board from the gate, which is the defect grab.mjs's own header exists to
 * prevent.
 *
 * THE ONE THING IT ADDS is request interception, enabled on the page BEFORE goto (it
 * has to be: grabOurs does the navigation), so a `blocked` arm can abort exactly the
 * two font hosts and nothing else. Every aborted URL is recorded and printed, because
 * a blocker that silently aborted more than it claimed would manufacture the result.
 *
 * Usage:  node output/font/fontprobe.mjs <label> [pages]
 * Writes: output/font/PROBE-<label>.json  and  -<label>.txt
 *
 * Serves the repo READ-ONLY on its own port and closes it in a finally.
 */
import { serveRepo, launch, warmup, grabOurs, fp256, savePng, PIN_ARGS } from '../pitch/grab.mjs';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const PORT = 5431;                       // distinctive; listen() throws if taken
const LABEL = process.argv[2] || 'unlabelled';
const PAGES = Number(process.argv[3] || 4);

const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];

/* The diagnostic runs through grabOurs' `before` seam, which is executed in the page
 * AFTER the pose and IMMEDIATELY BEFORE `S.frame = 0; G.render(S)`. That timing is the
 * whole point: reading these after grabOurs returns would report whether the font had
 * decoded by then, not whether it had decoded when the measured pixels were written.
 * Decode state is monotonic false->true, so the late read is an upper bound and would
 * quietly convert a race into a clean bill of health. */
const DIAG = `
  window.__DIAG = {
    fontsStatus: document.fonts.status,
    monoReady:   document.fonts.check('8px "Geist Mono"'),
    monoReady5:  document.fonts.check('5px "Geist Mono"'),
    bodyReady:   document.fonts.check('16px "Geist"'),
    faces:       document.fonts.size,
    castReady:   (function () {
      try { return G.CAST && typeof G.CAST.ready === 'function' ? G.CAST.ready() : 'NO_API'; }
      catch (e) { return 'ERR:' + e.message; }
    }()),
    coinReady:   (function () { try { return !!G.COIN.ready(); } catch (e) { return 'ERR'; } }()),
    bakes:       (function () { try { return V.TEX.bakes(); } catch (e) { return 'ERR'; } }()),
    remaining:   (function () { try { return S.grid.remaining; } catch (e) { return 'ERR'; } }()),
  };
`;

/** Differing pixels between two same-sized RGBA buffers: how many, where, and a coarse
 *  map. B1's outcome rule branches on WHERE, so WHERE has to be a reported number and
 *  not a look at a picture. GRID is deliberately coarse — this locates a region, it
 *  does not segment one. */
function diff(a, b, GRID = 16) {
  if (a.w !== b.w || a.h !== b.h) return { fatal: `size ${a.w}x${a.h} vs ${b.w}x${b.h}` };
  const A = a.d, B = b.d;
  let n = 0, maxd = 0, x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
  const cw = Math.ceil(a.w / GRID), chh = Math.ceil(a.h / GRID);
  const cells = new Int32Array(GRID * GRID);
  for (let i = 0, p = 0; i < A.length; i += 4, p++) {
    const d = Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]),
                       Math.abs(A[i + 2] - B[i + 2]), Math.abs(A[i + 3] - B[i + 3]));
    if (!d) continue;
    n++; if (d > maxd) maxd = d;
    const x = p % a.w, y = (p / a.w) | 0;
    if (x < x0) x0 = x; if (x > x1) x1 = x;
    if (y < y0) y0 = y; if (y > y1) y1 = y;
    cells[Math.min(GRID - 1, (y / chh) | 0) * GRID + Math.min(GRID - 1, (x / cw) | 0)]++;
  }
  return { n, maxd, total: a.w * a.h, pct: +(100 * n / (a.w * a.h)).toFixed(4),
           bbox: n ? { x0, y0, x1, y1, w: x1 - x0 + 1, h: y1 - y0 + 1 } : null,
           cells: Array.from(cells), GRID, cw, ch: chh };
}

/** A picture of the difference, amplified. Saved only when there IS one. */
function diffImg(a, b) {
  const out = new Uint8ClampedArray(a.d.length);
  for (let i = 0; i < a.d.length; i += 4) {
    const d = Math.max(Math.abs(a.d[i] - b.d[i]), Math.abs(a.d[i + 1] - b.d[i + 1]),
                       Math.abs(a.d[i + 2] - b.d[i + 2]));
    const v = d ? Math.min(255, 60 + d * 8) : 0;
    out[i] = v; out[i + 1] = d ? 0 : 0; out[i + 2] = d ? Math.min(255, v) : 0; out[i + 3] = 255;
  }
  return { w: a.w, h: a.h, d: out };
}

async function shoot(browser, { block }) {
  const page = await browser.newPage();
  const aborted = [];
  try {
    if (block) {
      await page.setRequestInterception(true);
      page.on('request', (r) => {
        const u = r.url();
        if (FONT_HOSTS.some((h) => u.includes(h))) { aborted.push(u); r.abort('failed'); }
        else r.continue();
      });
    }
    const img = await grabOurs(page, PORT, DIAG);
    const diag = await page.evaluate(() => window.__DIAG);
    return { img, diag, aborted };
  } finally { await page.close(); }
}

const { server } = serveRepo(PORT);
let browser;
const rows = [];
try {
  browser = await launch(PIN_ARGS);
  await warmup(browser, PORT);
  for (const block of [false, true]) {
    for (let i = 0; i < PAGES; i++) {
      const { img, diag, aborted } = await shoot(browser, { block });
      rows.push({ arm: block ? 'blocked' : 'networked', i, fp: fp256(img), diag, aborted, img });
      const r = rows[rows.length - 1];
      console.log(`${r.arm}[${i}] ${r.fp.slice(0, 8)}  mono=${diag.monoReady} status=${diag.fontsStatus}`
        + ` faces=${diag.faces} cast=${diag.castReady} bakes=${diag.bakes} rem=${diag.remaining}`
        + (aborted.length ? `  aborted=${aborted.length}` : ''));
    }
  }

  /* ── THE COMPARISONS ─────────────────────────────────────────────────────── */
  const net = rows.filter((r) => r.arm === 'networked');
  const blk = rows.filter((r) => r.arm === 'blocked');
  const uniq = (a) => [...new Set(a.map((r) => r.fp))];
  const out = {
    label: LABEL, pages: PAGES, port: PORT, pinArgs: [...PIN_ARGS], fontHosts: FONT_HOSTS,
    networked: { fps: net.map((r) => r.fp), distinct: uniq(net).length, diag: net.map((r) => r.diag) },
    blocked: { fps: blk.map((r) => r.fp), distinct: uniq(blk).length, diag: blk.map((r) => r.diag),
               abortedPerPage: blk.map((r) => r.aborted.length),
               abortedUrls: [...new Set(blk.flatMap((r) => r.aborted))] },
    /* B2's decision quantity: does blocking the CDN change the board? */
    netVsBlocked: diff(net[0].img, blk[0].img),
    /* the self-consistency of each arm, which is P1's counting arm and nothing more */
    netSelf: net.length > 1 ? diff(net[0].img, net[net.length - 1].img) : null,
    blkSelf: blk.length > 1 ? diff(blk[0].img, blk[blk.length - 1].img) : null,
  };
  writeFileSync(join(HERE, `PROBE-${LABEL}.json`), JSON.stringify(out, null, 1));

  const L = [];
  L.push(`FONTPROBE — ${LABEL}   ${PAGES} pages per arm, port ${PORT}`);
  L.push(`pin args: ${PIN_ARGS.join(' ')}`);
  L.push('');
  L.push(`networked  distinct fingerprints: ${out.networked.distinct} of ${PAGES}`);
  for (const r of net) L.push(`   ${r.fp}  mono=${r.diag.monoReady} faces=${r.diag.faces} cast=${r.diag.castReady} rem=${r.diag.remaining}`);
  L.push(`blocked    distinct fingerprints: ${out.blocked.distinct} of ${PAGES}`);
  for (const r of blk) L.push(`   ${r.fp}  mono=${r.diag.monoReady} faces=${r.diag.faces} cast=${r.diag.castReady} rem=${r.diag.remaining}`);
  L.push('');
  L.push(`ABORTED URLS (blocked arm) — every one, so the blocker cannot over-reach unseen:`);
  if (!out.blocked.abortedUrls.length) L.push('   (none — nothing was requested from the font hosts)');
  for (const u of out.blocked.abortedUrls) L.push(`   ${u}`);
  L.push(`   per page: ${out.blocked.abortedPerPage.join(' ')}`);
  L.push('');
  const d = out.netVsBlocked;
  L.push(`NETWORKED vs BLOCKED  (B2's decision quantity)`);
  L.push(`   differing px: ${d.n} of ${d.total}  (${d.pct}%)   maxdelta ${d.maxd}`);
  L.push(`   bbox: ${d.bbox ? `x ${d.bbox.x0}..${d.bbox.x1} (${d.bbox.w})  y ${d.bbox.y0}..${d.bbox.y1} (${d.bbox.h})` : '(none)'}`);
  if (d.n) {
    L.push(`   coarse map (${d.GRID}x${d.GRID} cells of ${d.cw}x${d.ch} px), '.' = 0:`);
    for (let r = 0; r < d.GRID; r++) {
      let s = '   ';
      for (let c = 0; c < d.GRID; c++) {
        const v = d.cells[r * d.GRID + c];
        s += v === 0 ? ' .' : v < 10 ? ' 1' : v < 100 ? ' 2' : v < 1000 ? ' 3' : v < 10000 ? ' 4' : ' 5';
      }
      L.push(s);
    }
    L.push(`   (digit = order of magnitude of differing px in that cell)`);
  }
  for (const [k, dd] of [['networked self', out.netSelf], ['blocked self', out.blkSelf]]) {
    if (dd) L.push(`${k}: ${dd.n} px differ (${dd.pct}%)`);
  }
  writeFileSync(join(HERE, `PROBE-${LABEL}.txt`), L.join('\n'));
  console.log('\n' + L.join('\n'));

  if (d.n) {
    const p = await browser.newPage();
    try {
      await savePng(p, join(HERE, `DIFF-${LABEL}.png`), diffImg(net[0].img, blk[0].img));
      await savePng(p, join(HERE, `FRAME-${LABEL}-networked.png`), net[0].img);
      await savePng(p, join(HERE, `FRAME-${LABEL}-blocked.png`), blk[0].img);
    } finally { await p.close(); }
  }
} finally {
  if (browser) await browser.close();
  server.close();
}
