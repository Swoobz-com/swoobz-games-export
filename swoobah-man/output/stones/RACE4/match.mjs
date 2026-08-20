/* RACE4/match.mjs — DO THE FORCED FRAMES LAND ON A RECORDED MODE?
 *
 * force.mjs showed two suspect paths are FORCEABLE: blocking the Google-Fonts
 * request and deferring the cast atlas' decode each produce a distinct frame 4
 * of 4. That is not yet an attribution. This file asks the only question that
 * turns it into one: does a forced frame reproduce, BYTE FOR BYTE, one of the
 * off-frames this project has actually recorded?
 *
 * THE RECORDED LEDGER, and the separation force.mjs made possible:
 *
 *   grabOurs frame        04461f84…  CANONICAL, 117 of 120 (output/cracks/RACEX-BEFORE-ON)
 *                         f7a5697a…  off-frame, 3 of 120 — PRE ready-condition fix
 *   shoot SHIP  (crack ON)  df8ec8ba…  canonical (FIXPOP / SEEDFIX / SOLVE)
 *   shoot OFF   (crackA 0)  71b1cf80…  canonical, modal on every run since
 *                         879d6ae4…  POST-FIX off-frame (FIXPOP probe 3, SOLVE 1 of 16)
 *                         8fcbd302…  POST-FIX off-frame (SEEDFIX probe 1, SHELLBISECT §4b(f))
 *                         8d2e1b65…  off-frame — SHELLBISECT ARM B, i.e. the
 *                         ede05f3b…  ready condition DELIBERATELY REMOVED. These
 *                         79fd37e5…  three are race #3 and are already fixed.
 *
 * So of the five distinct off-frame fingerprints in the ledger, THREE were drawn
 * on an instrument with race #3's fix removed on purpose, and only TWO —
 * 879d6ae4 and 8fcbd302 — have ever appeared on the pinned instrument.
 *
 * ⚠ THE BUG THIS FILE FIXES IN ITS OWN PREDECESSOR: shot.mjs's `shoot` takes
 * grabOurs's `P`, not the image. modes.mjs passed the image, so `midCol` and
 * `midRow` were undefined and its shoot rows measured a posed-to-NaN board.
 * seedfix.mjs:219 is the correct call and is followed here. The grabOurs
 * fingerprint modes.mjs reported is unaffected and reproduced 04461f84 exactly.
 */
import { serveRepo, launch, warmup, grabOurs, savePng, fp256 } from '../../pitch/grab.mjs';
import { shoot } from '../shot.mjs';
import { writeFileSync, mkdirSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
mkdirSync(HERE, { recursive: true });
const PORT = 5733;
const N = Number(process.argv[2] || 4);
const ONLY = process.argv[3] || null;
const MS = 3000;

const KNOWN = {
  '04461f84': 'grabOurs CANONICAL (RACEX 117/120)',
  'f7a5697a': 'grabOurs OFF-FRAME, race #3, PRE-FIX (RACEX 3/120)',
  'df8ec8ba': 'shoot SHIP CANONICAL',
  '71b1cf80': 'shoot OFF  CANONICAL',
  '879d6ae4': '*** RECORDED POST-FIX OFF-FRAME (FIXPOP probe3 / SOLVE 1-of-16) ***',
  '8fcbd302': '*** RECORDED POST-FIX OFF-FRAME (SEEDFIX probe1 / SHELLBISECT 4b-f) ***',
  '8d2e1b65': 'recorded off-frame, SHELLBISECT ARM B — ready condition removed (race #3)',
  'ede05f3b': 'recorded off-frame, SHELLBISECT ARM B — race #3',
  '79fd37e5': 'recorded off-frame, SHELLBISECT ARM B — race #3',
};
const tag = (sha) => KNOWN[sha.slice(0, 8)] || 'NEW — not in the ledger';

const L = [];
const say = (s = '') => { L.push(s); console.log(s); };
const f = (v, n = 3) => (v === null || v === undefined || Number.isNaN(v) ? 'n/a' : Number(v).toFixed(n));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const MARKS = `(() => {
  window.__R4 = { firstRaf: null, fontsReady: null };
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (cb) => raf((t) => {
    if (window.__R4.firstRaf === null) window.__R4.firstRaf = performance.now();
    return cb(t);
  });
  const go = () => { if (document.fonts) document.fonts.ready.then(() => { window.__R4.fontsReady = performance.now(); }); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
})()`;

const lateImg = (pick) => `(() => {
  const D = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
  const NAT = window.Image;
  const want = ${pick};
  function Shim() {
    const im = new NAT();
    Object.defineProperty(im, 'src', { configurable: true,
      get() { return D.get.call(im); },
      set(v) { if (want(v)) setTimeout(() => D.set.call(im, v), ${MS}); else D.set.call(im, v); } });
    return im;
  }
  Shim.prototype = NAT.prototype;
  window.Image = Shim;
})()`;
const PICK_CAST = `(v) => !!(window.SwoobahCast && v === window.SwoobahCast.src)`;

/* THE GSTATIC HALF. index.html links a Google-Fonts STYLESHEET
 * (fonts.googleapis.com) and that link is RENDER-BLOCKING — no paint happens
 * until it resolves, so `bakes() >= 1` transitively waits for it and force.mjs's
 * FONTLATE arm came back canonical. The FONT FILE itself (fonts.gstatic.com,
 * woff2) is NOT render-blocking: the page paints without it and canvas text
 * falls back. That is the half that can land after the measured frame, so that
 * is the half this file defers. */
const ARMS = [
  ['CTL', {}],
  ['GSTATICBLOCK', { block: ['fonts.gstatic.com'] }],
  ['GSTATICLATE', { delay: ['fonts.gstatic.com'], ms: MS }],
  ['FONTBLOCK', { block: ['fonts.gstatic.com', 'fonts.googleapis.com'] }],
  ['CASTLATE', { pre: lateImg(PICK_CAST) }],
];

const { server } = serveRepo(PORT);
let browser = null;
try {
  browser = await launch();
  await warmup(browser, PORT);
  const R4 = join(HERE, '..', '..', '..', '..');
  say('RACE4 / MATCH — does a FORCED frame reproduce a RECORDED off-frame?');
  say('='.repeat(80));
  say(`repo HEAD              ${execSync('git rev-parse HEAD', { cwd: R4 }).toString().trim()}`);
  say(`js/game.js sha256      ${execSync('node -e "const{createHash}=require(\'crypto\');const{readFileSync}=require(\'fs\');process.stdout.write(createHash(\'sha256\').update(readFileSync(\'swoobah-man/js/game.js\')).digest(\'hex\'))"', { cwd: R4 }).toString().trim()}`);
  say('                       (4c954e5e… is the build every recorded row above was taken on)');
  say(`pages per arm ${N}   deferral ${MS} ms   port ${PORT}`);
  say('');

  const keep = new Map();
  const all = [];
  for (const [name, cfg] of ARMS) {
    if (ONLY && !ONLY.split(',').includes(name)) continue;
    say(`ARM ${name}`);
    say('-'.repeat(80));
    const rows = [];
    for (let t = 1; t <= N; t++) {
      const p = await browser.newPage();
      p.on('pageerror', (e) => console.log('PAGEERROR:', e.message));
      await p.evaluateOnNewDocument(MARKS);
      if (cfg.pre) await p.evaluateOnNewDocument(cfg.pre);
      if (cfg.block || cfg.delay) {
        await p.setRequestInterception(true);
        p.on('request', async (req) => {
          const u = req.url();
          if (cfg.block && cfg.block.some((h) => u.includes(h))) { try { await req.abort(); } catch {} return; }
          if (cfg.delay && cfg.delay.some((h) => u.includes(h))) await sleep(cfg.ms);
          try { await req.continue(); } catch {}
        });
      }
      const g = await grabOurs(p, PORT);
      const shaG = fp256(g);
      const sShip = await shoot(p, g.P, {});
      const sOff = await shoot(p, g.P, { crack: 0 });
      const d = await p.evaluate(() => {
        const G = window.SwoobahGame, V = G.VIEW, cv = document.querySelector('canvas');
        return { bakes: V.TEX.bakes(), tex: V.TEX.ready(), coin: G.COIN.ready(),
                 geist: document.fonts ? document.fonts.check('8px "Geist Mono"') : null,
                 faces: document.fonts ? [...document.fonts].filter((x) => x.status === 'loaded').length : -1,
                 marks: window.__R4, dpr: devicePixelRatio, cw: cv.width, ch: cv.height };
      });
      await p.close();
      for (const [st, s] of [['GRAB', { sha: shaG, img: g }], ['SHIP', { sha: sShip.sha, img: sShip }],
                             ['OFF', { sha: sOff.sha, img: sOff }]])
        if (!keep.has(s.sha) && keep.size < 14) keep.set(s.sha, { arm: name, st, img: s.img, run: t });
      rows.push({ t, shaG, ship: sShip.sha, off: sOff.sha, cam: sShip.cam, camOff: sOff.cam,
                  hook: sShip.hook, ckOff: sOff.ckCalled, crackShip: sShip.crack, crackOff: sOff.crack, d });
      say(`  run ${t}  GRAB ${shaG.slice(0, 8)}  SHIP ${sShip.sha.slice(0, 8)}  OFF ${sOff.sha.slice(0, 8)}` +
          `   crack ${f(sShip.crack, 3)}/${f(sOff.crack, 3)}  hook ${sShip.hook ? 'Y' : 'N'}` +
          `   cam ${sShip.cam}  Geist ${d.geist ? 'Y' : 'N'} faces ${d.faces}` +
          `  bakes ${d.bakes}  firstRaf ${f(d.marks.firstRaf, 0)}  fontsReady ${f(d.marks.fontsReady, 0)}`);
    }
    for (const k of ['shaG', 'ship', 'off']) {
      const m = new Map();
      for (const r of rows) m.set(r[k], (m.get(r[k]) || 0) + 1);
      for (const [s, c] of m) say(`     ${k === 'shaG' ? 'GRAB' : k.toUpperCase().padEnd(4)} ${s.slice(0, 16)}  x${c}/${rows.length}   ${tag(s)}`);
    }
    say('');
    all.push({ name, rows: rows.map((r) => ({ ...r, d: { ...r.d, marks: r.d.marks } })) });
  }

  /* ── the SHAPE of every non-canonical frame, against its own state's canon ── */
  say('THE SHAPE OF EVERY NON-CANONICAL FRAME');
  say('-'.repeat(80));
  const canonOf = { GRAB: null, SHIP: null, OFF: null };
  for (const [sha, rec] of keep) {
    const k = sha.slice(0, 8);
    if (k === '04461f84') canonOf.GRAB = rec;
    if (k === 'df8ec8ba') canonOf.SHIP = rec;
    if (k === '71b1cf80') canonOf.OFF = rec;
  }
  const pShot = await browser.newPage();
  const shapes = [];
  for (const [sha, rec] of keep) {
    const base = canonOf[rec.st];
    if (!base || base.img === rec.img) continue;
    const A = base.img.d, B = rec.img.d, w = base.img.w, h = base.img.h;
    const mask = new Uint8Array(w * h);
    let n = 0, maxd = 0, x0 = w, x1 = -1, y0 = h, y1 = -1, leftN = 0;
    for (let q = 0, i = 0; q < w * h; q++, i += 4) {
      const dd = Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]),
                          Math.abs(A[i + 2] - B[i + 2]), Math.abs(A[i + 3] - B[i + 3]));
      if (!dd) continue;
      mask[q] = 1; n++; if (dd > maxd) maxd = dd;
      const y = (q / w) | 0, x = q - y * w;
      if (x < Math.round(w * 0.12)) leftN++;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    /* component count separates "one text box" from "509 rings" */
    const seen = new Uint8Array(w * h); const st = new Int32Array(1 << 20); let comps = 0, big = 0;
    for (let q = 0; q < w * h; q++) {
      if (!mask[q] || seen[q]) continue;
      let sp = 0; st[sp++] = q; seen[q] = 1; let cn = 0;
      while (sp) {
        const z = st[--sp]; const y = (z / w) | 0, x = z - y * w; cn++;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          const r2 = ny * w + nx;
          if (mask[r2] && !seen[r2] && sp < st.length) { seen[r2] = 1; st[sp++] = r2; }
        }
      }
      comps++; if (cn > big) big = cn;
    }
    say(`  ${rec.st} ${sha.slice(0, 16)}  arm ${rec.arm}`);
    say(`     ${tag(sha)}`);
    say(`     diff ${n} px (${f(100 * n / (w * h), 4)}%)  maxdelta ${maxd}  components ${comps} (largest ${big} px)`);
    say(`     bbox x ${x0}..${x1}  y ${y0}..${y1}   left-12% share ${f(100 * leftN / (n || 1), 1)}%`);
    const nm = `RACE4-MATCH-${rec.arm}-${rec.st}-${sha.slice(0, 8)}.png`;
    const out = new Uint8ClampedArray(w * h * 4);
    for (let q = 0, i = 0; q < w * h; q++, i += 4) {
      const gg = (A[i] * 0.3 + A[i + 1] * 0.6 + A[i + 2] * 0.1) * 0.25;
      out[i] = gg; out[i + 1] = gg; out[i + 2] = gg; out[i + 3] = 255;
      if (mask[q]) { out[i] = 255; out[i + 1] = 0; out[i + 2] = 90; }
    }
    await savePng(pShot, join(HERE, nm), { w, h, d: out });
    say(`     picture ${nm}`);
    shapes.push({ st: rec.st, sha, arm: rec.arm, n, maxd, comps, big, bbox: [x0, y0, x1, y1] });
    say('');
  }
  await pShot.close();
  writeFileSync(join(HERE, 'MATCH.json'), JSON.stringify({ all, shapes }, null, 1));
  writeFileSync(join(HERE, `MATCH${ONLY ? '-' + ONLY.replace(/,/g, '_') : ''}.txt`), L.join('\n') + '\n');
} finally {
  if (browser) await browser.close().catch(() => {});
  server.close();
}
