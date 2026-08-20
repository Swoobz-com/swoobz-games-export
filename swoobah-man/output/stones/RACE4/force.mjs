/* RACE4/force.mjs — THE FORCING HARNESS. Six suspect paths, each deferred or
 * removed on purpose, against an untouched control.
 *
 * WHY FORCING AND NOT COUNTING. The fourth non-determinism has only ever been
 * COUNTED — 1 in 4, 1 in 17, 3 in 26 — and a rate that low needs hundreds of
 * pages to separate two hypotheses. Race #3 was not caught by counting: its
 * rate was ZERO in 120 pages on this machine, and it was caught by DEFERRING
 * the page's first rAF by 3000 ms, which turned it into 4 of 4 on demand
 * (output/cracks/FIRSTBAKE-BEFORE.txt). This file is that method applied to
 * every remaining path that can complete at an unpredictable point relative to
 * the measured frame.
 *
 * THE ARMS, and what each one is a test OF:
 *
 *   CTL        nothing.  The baseline fingerprint of this build.
 *   FONTBLOCK  every request to fonts.googleapis.com / fonts.gstatic.com is
 *              ABORTED.  index.html:13 links a Google-Fonts stylesheet over the
 *              NETWORK and js/game.js draws canvas text in '"Geist Mono"' at
 *              :6279, :7658, :7662, :7724.  A webfont is the one input to the
 *              measured frame whose arrival time is set by DNS, TLS and a CDN
 *              rather than by this machine — and nothing in the pinned
 *              instrument waits for it.
 *   FONTLATE   the same requests DELAYED 3000 ms, so the font arrives after the
 *              ready condition instead of never.  This is the real-world shape:
 *              a slow fetch, not a blocked one.
 *   RAF1       the page's FIRST requestAnimationFrame deferred 3000 ms.  This is
 *              race #3's own lever, kept as a REGRESSION CONTROL: with
 *              `bakes() >= 1` in grab.mjs it must now be absorbed.
 *   CASTLATE   the cast atlas Image's src assignment deferred 3000 ms.
 *              `window.SwoobahCast` (the module) is in the ready condition; the
 *              IMAGE DECODED FROM IT IS NOT, and castPose() falls back to the
 *              procedural cast whenever `castImg.complete` is false.
 *   LAVALATE   the two lava-tile Images deferred the same way.  texReady() is
 *              read live per frame and is not in the ready condition either.
 *   COINLATE   the coin-sheet Images deferred.  COIN.ready() IS in the ready
 *              condition, so this arm must be absorbed — a second control.
 *
 * EVERY FRAME STILL COMES FROM output/pitch/grab.mjs's grabOurs, unforked. The
 * perturbations are installed with page.evaluateOnNewDocument and puppeteer
 * request interception BEFORE grabOurs navigates, exactly as firstbake.mjs did.
 */
import { serveRepo, launch, warmup, grabOurs, savePng, fp256 } from '../../pitch/grab.mjs';
import { writeFileSync, mkdirSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
mkdirSync(HERE, { recursive: true });
const PORT = 5732;
const N = Number(process.argv[2] || 4);
const MS = 3000;
const ONLY = process.argv[3] || null;

const L = [];
const say = (s = '') => { L.push(s); console.log(s); };
const f = (v, n = 3) => (v === null || v === undefined || Number.isNaN(v) ? 'n/a' : Number(v).toFixed(n));

/* ── the page-side perturbations, kept as SOURCE so they print verbatim ───── */
const RAF_SRC = `(() => {
  const raf = window.requestAnimationFrame.bind(window);
  let first = true;
  window.requestAnimationFrame = (cb) => {
    if (first) { first = false; return setTimeout(() => raf(cb), ${MS}); }
    return raf(cb);
  };
})()`;

/* Defer the src assignment of the Images built from a NAMED module global, so
 * the decode lands late without touching js/ and without a second server. */
const lateImg = (pick) => `(() => {
  const D = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
  const NAT = window.Image;
  const want = ${pick};
  function Shim() {
    const im = new NAT();
    Object.defineProperty(im, 'src', {
      configurable: true,
      get() { return D.get.call(im); },
      set(v) { if (want(v)) setTimeout(() => D.set.call(im, v), ${MS}); else D.set.call(im, v); },
    });
    return im;
  }
  Shim.prototype = NAT.prototype;
  window.Image = Shim;
})()`;

const PICK_CAST = `(v) => !!(window.SwoobahCast && v === window.SwoobahCast.src)`;
const PICK_LAVA = `(v) => !!(window.SwoobahLavaTiles && (v === window.SwoobahLavaTiles.floor || v === window.SwoobahLavaTiles.lava))`;
const PICK_COIN = `(v) => !!(window.SwoobahCoinSheet && (v === window.SwoobahCoinSheet.live || v === window.SwoobahCoinSheet.dead))`;

/* A recorder installed on every arm, so the CONTROL arm reports the same
 * timings as the forced ones and a slow page is visible as a number. */
const MARKS = `(() => {
  window.__R4 = { t0: performance.now(), firstRaf: null, fontsReady: null, sheetErr: 0 };
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (cb) => raf((t) => {
    if (window.__R4.firstRaf === null) window.__R4.firstRaf = performance.now();
    return cb(t);
  });
  const go = () => { if (document.fonts) document.fonts.ready.then(() => { window.__R4.fontsReady = performance.now(); }); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
  window.addEventListener('error', (e) => { if (e.target && e.target.tagName === 'LINK') window.__R4.sheetErr++; }, true);
})()`;

const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];
const isFont = (u) => FONT_HOSTS.some((h) => u.includes(h));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const DIAG = () => {
  const g = window.SwoobahGame, V = g.VIEW, cv = document.querySelector('canvas');
  const im = document.createElement('img');
  return {
    bakes: V.TEX.bakes(), texReady: V.TEX.ready(), coinReady: g.COIN.ready(),
    texSize: V.TEX.size(),
    fontsStatus: document.fonts ? document.fonts.status : 'n/a',
    fontsN: document.fonts ? document.fonts.size : -1,
    geist: document.fonts ? document.fonts.check('8px "Geist Mono"') : null,
    geistS: document.fonts ? document.fonts.check('5px "Geist Mono"') : null,
    loadedFaces: document.fonts ? [...document.fonts].filter((ff) => ff.status === 'loaded').length : -1,
    marks: window.__R4 || null,
    dpr: window.devicePixelRatio, cw: cv.width, ch: cv.height,
    now: performance.now(),
    /* the cast atlas' own decode state, which the ready condition does NOT wait
     * for — `window.SwoobahCast` being present is not the image being decoded */
    castSrcLen: window.SwoobahCast ? window.SwoobahCast.src.length : -1,
    ok: !!im,
  };
};

const ARMS = [
  ['CTL', {}],
  ['FONTBLOCK', { abortFont: true }],
  ['FONTLATE', { delayFont: MS }],
  ['RAF1', { pre: RAF_SRC }],
  ['CASTLATE', { pre: lateImg(PICK_CAST) }],
  ['LAVALATE', { pre: lateImg(PICK_LAVA) }],
  ['COINLATE', { pre: lateImg(PICK_COIN) }],
];

const { server } = serveRepo(PORT);
let browser = null;
try {
  browser = await launch();
  await warmup(browser, PORT);
  const R3 = join(HERE, '..', '..', '..', '..');
  say('RACE4 / FORCE — defer the suspect path until the mode reproduces on demand');
  say('='.repeat(80));
  say(`repo HEAD                  ${execSync('git rev-parse HEAD', { cwd: R3 }).toString().trim()}`);
  say(`swoobah-man/js/game.js     ${execSync('git hash-object swoobah-man/js/game.js', { cwd: R3 }).toString().trim()}`);
  say(`output/pitch/grab.mjs      ${execSync('git hash-object swoobah-man/output/pitch/grab.mjs', { cwd: R3 }).toString().trim()}  <- UNCHANGED, the instrument under test`);
  say(`pages per arm ${N}   deferral ${MS} ms   port ${PORT}`);
  say('the fingerprint is fp256(grabOurs(...)) — the SAME quantity RACEX counted');
  say('at 117 x 04461f84 + 3 x f7a5697a over 120 pages.');
  say('');

  const keep = new Map();
  const armRows = [];
  for (const [name, cfg] of ARMS) {
    if (ONLY && !ONLY.split(',').includes(name)) continue;
    say(`ARM ${name}`);
    say('-'.repeat(80));
    const seen = new Map();
    const rows = [];
    for (let t = 1; t <= N; t++) {
      const p = await browser.newPage();
      p.on('pageerror', (e) => console.log('PAGEERROR:', e.message));
      await p.evaluateOnNewDocument(MARKS);
      if (cfg.pre) await p.evaluateOnNewDocument(cfg.pre);
      let nFont = 0, nAbort = 0;
      if (cfg.abortFont || cfg.delayFont) {
        await p.setRequestInterception(true);
        p.on('request', async (req) => {
          const u = req.url();
          if (isFont(u)) {
            nFont++;
            if (cfg.abortFont) { nAbort++; try { await req.abort(); } catch { /* raced */ } return; }
            await sleep(cfg.delayFont);
          }
          try { await req.continue(); } catch { /* raced */ }
        });
      }
      const t0 = Date.now();
      let g = null, err = null;
      try { g = await grabOurs(p, PORT); } catch (e) { err = e.message; }
      const ms = Date.now() - t0;
      const d = g ? await p.evaluate(DIAG) : null;
      if (err) { say(`  run ${t}  THREW ${err}`); await p.close(); continue; }
      const sha = fp256(g);
      seen.set(sha, (seen.get(sha) || 0) + 1);
      if (!keep.has(sha) && keep.size < 12) keep.set(sha, { arm: name, img: g, run: t });
      rows.push({ t, sha, ms, d, nFont, nAbort });
      say(`  run ${t}  ${sha.slice(0, 16)}  bakes ${d.bakes}  tex ${d.texReady ? 'Y' : 'N'}` +
          `  coin ${d.coinReady ? 'Y' : 'N'}  GeistMono ${d.geist ? 'Y' : 'N'}` +
          `  faces ${d.loadedFaces}/${d.fontsN} ${d.fontsStatus}` +
          `  fontReq ${nFont}  firstRaf ${f(d.marks && d.marks.firstRaf, 0)}ms` +
          `  fontsReady ${f(d.marks && d.marks.fontsReady, 0)}ms  grab ${ms}ms`);
      await p.close();
    }
    const dist = [...seen.entries()].sort((a, b) => b[1] - a[1]);
    say(`  distinct over ${N}: ${dist.length}   ${dist.map(([h, n]) => `${h.slice(0, 16)} x${n}`).join('   ')}`);
    say('');
    armRows.push({ name, dist, rows: rows.map((r) => ({ t: r.t, sha: r.sha, ms: r.ms, nFont: r.nFont,
      geist: r.d.geist, bakes: r.d.bakes, texReady: r.d.texReady, coinReady: r.d.coinReady,
      loadedFaces: r.d.loadedFaces, fontsStatus: r.d.fontsStatus,
      firstRaf: r.d.marks && r.d.marks.firstRaf, fontsReady: r.d.marks && r.d.marks.fontsReady })) });
  }

  /* ── every arm's frame against the control's ──────────────────────────────── */
  const ctl = armRows.find((a) => a.name === 'CTL');
  if (ctl && ctl.dist.length) {
    const base = keep.get(ctl.dist[0][0]);
    say('EVERY ARM\'S FRAME AGAINST THE CONTROL FRAME');
    say('-'.repeat(80));
    say(`  control ${ctl.dist[0][0]}`);
    const pShot = await browser.newPage();
    for (const [sha, rec] of keep) {
      if (sha === ctl.dist[0][0]) continue;
      const A = base.img.d, B = rec.img.d, w = base.img.w, h = base.img.h;
      let n = 0, maxd = 0, x0 = w, x1 = -1, y0 = h, y1 = -1, leftN = 0;
      const mask = new Uint8Array(w * h);
      for (let p2 = 0, i = 0; p2 < w * h; p2++, i += 4) {
        const dd = Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]),
                            Math.abs(A[i + 2] - B[i + 2]), Math.abs(A[i + 3] - B[i + 3]));
        if (!dd) continue;
        mask[p2] = 1; n++; if (dd > maxd) maxd = dd;
        const y = (p2 / w) | 0, x = p2 - y * w;
        if (x < Math.round(w * 0.12)) leftN++;
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      }
      say(`  ${rec.arm.padEnd(10)} ${sha.slice(0, 16)}  diff ${n} px (${f(100 * n / (w * h), 4)}%)` +
          `  maxdelta ${maxd}  bbox x ${x0}..${x1} y ${y0}..${y1}  left-12% share ${f(100 * leftN / (n || 1), 1)}%`);
      const out = new Uint8ClampedArray(w * h * 4);
      for (let p2 = 0, i = 0; p2 < w * h; p2++, i += 4) {
        const gg = (A[i] * 0.3 + A[i + 1] * 0.6 + A[i + 2] * 0.1) * 0.25;
        out[i] = gg; out[i + 1] = gg; out[i + 2] = gg; out[i + 3] = 255;
        if (mask[p2]) { out[i] = 255; out[i + 1] = 0; out[i + 2] = 90; }
      }
      await savePng(pShot, join(HERE, `RACE4-FORCE-${rec.arm}-${sha.slice(0, 8)}.png`), { w, h, d: out });
    }
    await pShot.close();
  }
  say('');
  writeFileSync(join(HERE, 'FORCE.json'), JSON.stringify(armRows, null, 1));
  writeFileSync(join(HERE, `FORCE${ONLY ? '-' + ONLY.replace(/,/g, '_') : ''}.txt`), L.join('\n') + '\n');
} finally {
  if (browser) await browser.close().catch(() => {});
  server.close();
}
