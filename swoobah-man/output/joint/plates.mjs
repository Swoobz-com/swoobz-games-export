/* plates.mjs — the pictures that make the solve checkable by eye.
 *
 * Every plate is the SAME classifier's own output painted back onto the subject
 * it classified, so a reader can see whether the mask is looking at lava or at
 * something else. That is the picture form of PREREG B2.
 *
 *   green   the WARM mask — isLavaPx, the classifier that produced the 22.0%
 *   magenta the FACE footprint F at K = 0.458, the mock's own morphology
 *   cyan    the ROI boundary
 */
import { join } from 'node:path';
import { launch, warmup, grabOurs, grabRef, fp256 } from '../pitch/grab.mjs';
import { oursRoi, writePng, blank, crop, nnUp, blit } from '../dropface/dflib.mjs';
import { prepare } from '../dropface/facedet.mjs';
import { serveAt, classify, shippedM, REF_ROI, HERE, f } from './jlib.mjs';

const PORT = 5459;
const K = 0.458, QMAX = 160;
const MSTAR = Number(process.argv[2] || 0.397);
const MSHIP = shippedM();

function faceMask(P, w, h, k) {
  const F = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    if (!P.WC.pool[i]) continue;
    let q = 0;
    for (let t = 1; t <= QMAX; t++) { if (y - t < 0) break; if (P.stone[(y - t) * w + x]) { q = t; break; } }
    if (!q) continue;
    const hb = P.BC.hb[(y - q) * w + x];
    if (!(hb > 0)) continue;
    if (q <= k * 2 * hb) F[i] = 1;
  }
  return F;
}
const tint = (img, mask, ch, amt) => {
  const o = { w: img.w, h: img.h, d: new Uint8ClampedArray(img.d), P: img.P };
  for (let i = 0; i < img.w * img.h; i++) if (mask[i]) o.d[i * 4 + ch] = Math.min(255, o.d[i * 4 + ch] + amt);
  return o;
};

const browser = await launch();
let server = null;
try {
  server = serveAt(PORT, null);
  await warmup(browser, PORT);

  /* the reference, tinted by the same classifier, ROI boxed */
  const rp = await browser.newPage();
  const ref = await grabRef(rp);
  await rp.close();
  {
    const C = classify(ref);
    const o = tint(ref, C.warm, 1, 90);
    for (let x = REF_ROI.x0; x < REF_ROI.x1; x++) for (const y of [REF_ROI.y0, REF_ROI.y1 - 1]) {
      const i = (y * ref.w + x) * 4; o.d[i] = 0; o.d[i + 1] = 229; o.d[i + 2] = 255;
    }
    for (let y = REF_ROI.y0; y < REF_ROI.y1; y++) for (const x of [REF_ROI.x0, REF_ROI.x1 - 1]) {
      const i = (y * ref.w + x) * 4; o.d[i] = 0; o.d[i + 1] = 229; o.d[i + 2] = 255;
    }
    writePng(join(HERE, 'PLATE-REF-WARM.png'), o);
    console.log('wrote PLATE-REF-WARM.png — the reference with the 22.0% mask painted on it');
  }

  const shots = [];
  for (const m of [MSHIP, MSTAR]) {
    if (server) { await new Promise((r) => server.close(r)); server = null; }
    server = serveAt(PORT, m);
    const page = await browser.newPage();
    const img = await grabOurs(page, PORT);
    const seen = await page.evaluate(() => window.SwoobahGame.VIEW.RECESS.M);
    await page.close();
    if (Math.abs(seen - m) > 1e-9) throw new Error('substitution did not run');
    const R = oursRoi(img);
    const C = classify(img);
    const F = faceMask(prepare(img, R.roi), img.w, img.h, K);
    let roiPx = 0, nW = 0, nF = 0;
    for (let i = 0; i < img.w * img.h; i++) { if (!R.roi[i]) continue; roiPx++; nW += C.warm[i]; if (F[i]) nF++; }
    const o = tint(tint(img, C.warm, 1, 80), F, 0, 90);
    const tag = f(m, 3).replace('.', '');
    writePng(join(HERE, `PLATE-OURS-m${tag}.png`), o);
    writePng(join(HERE, `PLATE-OURS-m${tag}-RAW.png`), img);
    shots.push({ m, img, o, V: (nW - nF) / roiPx, warm: nW / roiPx, fp: fp256(img) });
    console.log(`wrote PLATE-OURS-m${tag}.png  V = ${f((nW - nF) / roiPx, 5)}  warm ${f(nW / roiPx, 5)}  fp ${fp256(img).slice(0, 12)}`);
  }

  /* one crop at 3x, shipped beside the solve, raw — the eye test */
  const CX = 240, CY = 1100, CW = 360, CH = 340;
  const sheet = blank(2 * CW * 3 + 24, CH * 3, [10, 10, 12]);
  blit(sheet, nnUp(crop(shots[0].img, CX, CY, CW, CH), 3), 0, 0);
  blit(sheet, nnUp(crop(shots[1].img, CX, CY, CW, CH), 3), CW * 3 + 24, 0);
  writePng(join(HERE, 'PLATE-CROP-3X.png'), sheet);
  console.log(`wrote PLATE-CROP-3X.png — left m=${f(MSHIP, 3)} (shipped), right m=${f(MSTAR, 3)} (the solve), raw pixels`);
} finally {
  if (server) await new Promise((r) => server.close(r));
  await browser.close();
}
