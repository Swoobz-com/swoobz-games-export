// S9 r10 touch-target gate (HIT-RULES-D14 S8.43 P5, touch >= 44 px) on phones 360 / 393 / 412, board 40.
// The hit area of each tile is MEASURED with document.elementFromPoint: from the tile centre, step 0.25 CSS px outward along
// the centre row and the centre column until the hit leaves that tile's button. PASS = every tile >= 44 x 44 CSS px, the 40
// measured hit rects never overlap, and the tile (art) rects are identical to the pre-round build (the art did not move).
// Must-fail control: the same probe on output/pre-s9 (no hit-area padding) -> hit height < 44 -> FAIL.
// Run from swoob-keno/:  node _s9-touch-check.mjs
import { createRequire } from 'node:module';
const puppeteer = createRequire(new URL('../package.json', import.meta.url))('puppeteer-core');
import { mkdtemp, rm } from 'node:fs/promises'; import { tmpdir } from 'node:os'; import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const profile = await mkdtemp(join(tmpdir(), 'swoob-keno-touch-'));
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', userDataDir: profile, args: ['--no-sandbox'] });
const NEW = 'preview-s8/keno-s8-motions.html', PRE = 'output/pre-s9/keno-s8-motions.html';
const PHONES = [['phone 360', { width: 360, height: 780, deviceScaleFactor: 3, isMobile: true, hasTouch: true }], ['phone 393', { width: 393, height: 852, deviceScaleFactor: 3, isMobile: true, hasTouch: true }],
  ['pixel7 412', { width: 412, height: 915, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true }]];
let fails = 0; const out = [];
async function probe(file, vp) {
  const page = await browser.newPage(); await page.setViewport(vp);
  await page.goto(pathToFileURL(process.cwd() + '/' + file).href, { waitUntil: 'load' }); await new Promise(r => setTimeout(r, 1800));
  const r = await page.evaluate(() => {
    const cells = [...document.querySelectorAll('#board .cell')], hits = [];
    const owner = (x, y) => { const e = document.elementFromPoint(x, y); return e && e.closest ? e.closest('.cell') : null; };
    cells.forEach(c => {
      const b = c.getBoundingClientRect(), cx = b.left + b.width / 2, cy = b.top + b.height / 2, ext = (dx, dy) => { let d = 0; while (d < 80 && owner(cx + dx * (d + 0.25), cy + dy * (d + 0.25)) === c) d += 0.25; return d; };
      const L = ext(-1, 0), R = ext(1, 0), T = ext(0, -1), B = ext(0, 1);
      hits.push({ n: +c.dataset.n, art: [b.left, b.top, b.width, b.height].map(v => +v.toFixed(3)), hit: [cx - L, cy - T, cx + R, cy + B], w: L + R, h: T + B });
    });
    let overlaps = 0;
    for (let i = 0; i < hits.length; i++) for (let j = i + 1; j < hits.length; j++) { const a = hits[i].hit, b = hits[j].hit; if (a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]) overlaps++; }
    const gapY = Math.min(...hits.filter(h => h.n > 5).map(h => h.hit[1] - hits[h.n - 6].hit[3])), gapX = Math.min(...hits.filter(h => (h.n - 1) % 5).map(h => h.hit[0] - hits[h.n - 2].hit[2]));
    return { n: hits.length, minW: Math.min(...hits.map(h => h.w)), minH: Math.min(...hits.map(h => h.h)), art: hits.map(h => h.art), overlaps, gapX, gapY };
  });
  await page.close(); return r;
}
try {
  for (const [name, vp] of PHONES) {
    const a = await probe(NEW, vp), b = await probe(PRE, vp);
    const same = JSON.stringify(a.art) === JSON.stringify(b.art);
    const ok = a.n === 40 && a.minW >= 44 && a.minH >= 44 && a.overlaps === 0 && same; if (!ok) fails++;
    out.push(`${ok ? 'OK  ' : 'BAD '}${name}: hit area min ${a.minW.toFixed(2)} x ${a.minH.toFixed(2)} CSS px (tile art ${a.art[0][2].toFixed(2)} x ${a.art[0][3].toFixed(2)}), overlaps ${a.overlaps}, closest neighbour gap x ${a.gapX.toFixed(2)} / y ${a.gapY.toFixed(2)} px, art rects identical to pre-s9: ${same} -> ${ok ? 'PASS' : 'FAIL'}`);
    if (a.art[0][3] >= 44 && a.art[0][2] >= 44) { out.push(`n/a  [control] ${name}: the tile art is already >= 44 x 44, so the padding is inactive (insets 0) and pre-s9 cannot fail`); continue; }
    const cok = b.minW >= 44 && b.minH >= 44; if (cok) fails++;
    out.push(`${cok ? 'BAD ' : 'OK  '}[must-fail control: pre-s9, no padding] ${name}: hit ${b.minW.toFixed(2)} x ${b.minH.toFixed(2)} -> ${cok ? 'PASS = BAD' : 'FAIL = good'}`);
  }
} finally { await browser.close(); await rm(profile, { recursive: true, force: true }); }
out.forEach(l => console.log(l)); console.log(fails ? `RESULT FAIL (${fails})` : 'RESULT PASS');
process.exit(fails ? 1 : 0);
