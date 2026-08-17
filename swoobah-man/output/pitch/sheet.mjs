/* sheet.mjs — THE SIDE-BY-SIDE Tim picks from.
 *
 *   PITCH-SHEET.png      the four renders at ATSIZE377, same crop, same tile,
 *                        with the reference underneath at its native size
 *   PITCH-FARROW.png     the FAR fifth of each render at 3x nearest-neighbour —
 *                        where the recess lip either still reads or does not
 *
 * Judged at 377 CSS px, the size the player gets. HANDOFF lesson 2 is absolute.
 *
 *   node output/pitch/sheet.mjs [port]
 */
import puppeteer from 'puppeteer-core';
import { readFile } from 'node:fs/promises';
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const R = JSON.parse(await readFile(join(HERE, 'PANELS-RESULT.json'), 'utf8'));
const IDS = ['CURRENT', 'A', 'B', 'C'];
const b64 = async (p) => (await readFile(join(HERE, p))).toString('base64');
const imgs = {};
for (const id of IDS) imgs[id] = await b64(`PANEL-${id}.png`);
imgs.REFERENCE = await b64('PANEL-REFERENCE.png');

const LABEL = {
  CURRENT: ['CURRENT — ships today', 'POV_KX 1.3125   POV_KY 1.0000'],
  A: ['A — pitch only', 'POV_KX 1.3125   POV_KY 3.4580'],
  B: ['B — aspect profile', 'POV_KX 1.3125   POV_KY 2.5000'],
  C: ['C — both axes from the reference', 'POV_KX 1.7224   POV_KY 3.4584'],
};

const browser = await puppeteer.launch({
  executablePath: CHROME, headless: true,
  args: ['--no-sandbox', '--force-color-profile=srgb'], protocolTimeout: 600000,
});
try {
  const page = await browser.newPage();
  await page.goto('about:blank');
  const out = await page.evaluate(async (D) => {
    const load = (b) => new Promise((res, rej) => {
      const i = new Image(); i.onload = () => res(i); i.onerror = rej;
      i.src = 'data:image/png;base64,' + b;
    });
    const I = {};
    for (const k of Object.keys(D.imgs)) I[k] = await load(D.imgs[k]);

    const PW = 377, PH = Math.round(PW * I.CURRENT.height / I.CURRENT.width);
    const GAP = 14, PAD = 20, HEAD = 74, FOOT = 26;
    const rowW = D.ids.length * PW + (D.ids.length - 1) * GAP;
    const refW = Math.min(rowW, I.REFERENCE.width);
    const refH = Math.round(refW * I.REFERENCE.height / I.REFERENCE.width);

    const W = rowW + PAD * 2;
    const H = PAD + HEAD + PH + FOOT + 40 + refH + FOOT + PAD;
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const x = c.getContext('2d');
    x.fillStyle = '#141016'; x.fillRect(0, 0, W, H);
    x.textBaseline = 'top';

    /* ── the four renders ─────────────────────────────────────────────────── */
    let px = PAD;
    for (const id of D.ids) {
      const m = D.meta[id];
      x.fillStyle = '#f3e9dd';
      x.font = '600 15px Consolas, monospace';
      x.fillText(D.label[id][0], px, PAD);
      x.fillStyle = '#c99a6a';
      x.font = '13px Consolas, monospace';
      x.fillText(D.label[id][1], px, PAD + 20);
      x.fillStyle = '#8fb6d6';
      x.fillText(`frame KX ${m.kx}  KY ${m.ky}`, px, PAD + 38);
      x.fillStyle = '#7d8f7a';
      x.fillText(`${m.rows} rows  r${m.r0}-${m.r1}   cast ${m.castFar}/${m.castNear} CSS`, px, PAD + 54);

      x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
      x.drawImage(I[id], 0, 0, I[id].width, I[id].height, px, PAD + HEAD, PW, PH);
      x.strokeStyle = id === 'C' ? '#ffb45c' : '#3a3038';
      x.lineWidth = id === 'C' ? 3 : 1;
      x.strokeRect(px - 0.5, PAD + HEAD - 0.5, PW + 1, PH + 1);
      px += PW + GAP;
    }

    /* ── the reference ────────────────────────────────────────────────────── */
    const ry = PAD + HEAD + PH + FOOT + 14;
    x.fillStyle = '#f3e9dd'; x.font = '600 15px Consolas, monospace';
    x.fillText('REFERENCE — characterpacman/map new.jpg', PAD, ry - 22);
    x.fillStyle = '#8fb6d6'; x.font = '13px Consolas, monospace';
    x.fillText(`frame KX ${D.refKX}   KY ${D.refKY}`, PAD + 420, ry - 21);
    const rx = PAD + Math.round((rowW - refW) / 2);
    x.drawImage(I.REFERENCE, 0, 0, I.REFERENCE.width, I.REFERENCE.height, rx, ry + 20, refW, refH);
    x.strokeStyle = '#3a3038'; x.lineWidth = 1;
    x.strokeRect(rx - 0.5, ry + 19.5, refW + 1, refH + 1);
    return { sheet: c.toDataURL('image/png'), PW, PH };
  }, { imgs, ids: IDS, label: LABEL,
       refKX: '1.4405', refKY: '1.9727',
       meta: Object.fromEntries(IDS.map((id) => [id, {
         kx: R[id].frameKX.toFixed(4), ky: R[id].frameKY.toFixed(4),
         rows: R[id].rows, r0: R[id].rFar, r1: R[id].rNear,
         castFar: R[id].castSizes.far ? R[id].castSizes.far.cssPx.toFixed(0) : '?',
         castNear: R[id].castSizes.near ? R[id].castSizes.near.cssPx.toFixed(0) : '?',
       }])) });
  writeFileSync(join(HERE, 'PITCH-SHEET.png'), Buffer.from(out.sheet.split(',')[1], 'base64'));
  console.log(`  wrote PITCH-SHEET.png   panels ${out.PW} x ${out.PH} CSS px each`);

  /* ── the FAR-ROW detail, 3x nearest-neighbour ─────────────────────────────
   * The far rows are where a y-compression does its damage: the stone tile is
   * authored square and is being drawn at a fraction of its height. Whether the
   * recess LIP still reads there is a judgement that has to be made on pixels,
   * at the size the player gets, not on a ratio. */
  const far = await page.evaluate(async (D) => {
    const load = (b) => new Promise((res, rej) => {
      const i = new Image(); i.onload = () => res(i); i.onerror = rej;
      i.src = 'data:image/png;base64,' + b;
    });
    const I = {};
    for (const k of D.ids) I[k] = await load(D.imgs[k]);
    const Z = 3, PW = 377;
    /* the top 20% of the CSS-size frame, blown up so the lip's two bands are
     * countable in pixels rather than squinted at */
    const cropH = Math.round(0.20 * (PW * I.CURRENT.height / I.CURRENT.width));
    const GAP = 12, PAD = 18, HEAD = 40;
    const W = D.ids.length * PW * Z / 2 + (D.ids.length - 1) * GAP + PAD * 2;
    const H = HEAD + cropH * Z / 2 + PAD * 2;
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const x = c.getContext('2d');
    x.fillStyle = '#141016'; x.fillRect(0, 0, W, H);
    x.textBaseline = 'top';
    let px = PAD;
    for (const id of D.ids) {
      x.fillStyle = '#f3e9dd'; x.font = '600 14px Consolas, monospace';
      x.fillText(`${id}  far rows`, px, PAD);
      x.fillStyle = '#7d8f7a'; x.font = '12px Consolas, monospace';
      x.fillText(D.pitch[id], px, PAD + 18);
      /* draw at CSS size first (that is the size being judged), then zoom the
       * result — zooming the DEVICE buffer would judge a resolution the player
       * never sees */
      const tmp = document.createElement('canvas');
      tmp.width = PW; tmp.height = cropH;
      const t = tmp.getContext('2d');
      t.imageSmoothingEnabled = true; t.imageSmoothingQuality = 'high';
      const srcH = Math.round(cropH / PW * I[id].width);
      t.drawImage(I[id], 0, 0, I[id].width, srcH, 0, 0, PW, cropH);
      x.imageSmoothingEnabled = false;
      x.drawImage(tmp, 0, 0, PW, cropH, px, PAD + HEAD, PW * Z / 2, cropH * Z / 2);
      x.strokeStyle = id === 'C' ? '#ffb45c' : '#3a3038';
      x.lineWidth = id === 'C' ? 3 : 1;
      x.strokeRect(px - 0.5, PAD + HEAD - 0.5, PW * Z / 2 + 1, cropH * Z / 2 + 1);
      px += PW * Z / 2 + GAP;
    }
    return c.toDataURL('image/png');
  }, { imgs, ids: IDS,
       pitch: Object.fromEntries(IDS.map((id) => [id,
         `far row ${(R[id].pFar / 3).toFixed(1)} CSS px tall (near ${(R[id].pNear / 3).toFixed(1)})`])) });
  writeFileSync(join(HERE, 'PITCH-FARROW.png'), Buffer.from(far.split(',')[1], 'base64'));
  console.log('  wrote PITCH-FARROW.png');
} finally {
  await browser.close();
}
