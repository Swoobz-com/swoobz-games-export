/* DO THE CHARACTERS FIT THE BACKGROUND?
 *
 *   node art/_fittest.mjs
 *
 * Tim's rule: "make sure character and background fit each other." That is not
 * a thing to argue about in prose — it is a thing to look at. This composites
 * the candidate crew onto the real rooftop backdrop at the real in-game scale,
 * pixel crew vs comic-filter crew, side by side on the same plate.
 *
 * The pixel plates are keyed LOCALLY here (their background is a flat bright
 * teal, which a simple distance key removes cleanly) so answering the fit
 * question costs nothing.
 */
import puppeteer from 'puppeteer-core';
import { readdirSync, existsSync, writeFileSync, unlinkSync, readFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const root = resolve('art');
const BG = join(root, 'backdrop', 'rooftop-comic.png');
const PIX = join(root, 'crew', 'pixel-raw');
const COM = join(root, 'crew', 'comic');
const OUT = join(root, '_fittest.png');
const PICK = ['safe-rabbit', 'wild-gecko', 'bust-fox'];

const tmp = join(root, '._fit-tmp.html');
writeFileSync(tmp, '<!doctype html><meta charset="utf-8"><title>fit</title>', 'utf8');
const b64 = (p) => 'data:image/png;base64,' + readFileSync(p).toString('base64');

const payload = {
  bg: b64(BG),
  pix: PICK.map(n => ({ n, uri: b64(join(PIX, n + '.png')) })),
  com: PICK.map(n => ({ n, uri: b64(join(COM, 'crew-' + n + '.png')) })),
};

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--force-color-profile=srgb'] });
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 1400, height: 1080, deviceScaleFactor: 1.4 });
  await page.goto(pathToFileURL(tmp).href, { waitUntil: 'load' });
  await page.evaluate(async (P) => {
    const load = async (uri) => { const i = new Image(); i.src = uri; await i.decode(); return i; };

    /* flat-background key: drop anything close to the corner colour */
    const keyFlat = async (uri) => {
      const img = await load(uri);
      const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
      const g = c.getContext('2d', { willReadFrequently: true });
      g.drawImage(img, 0, 0);
      const id = g.getImageData(0, 0, c.width, c.height), d = id.data;
      const kr = d[0], kg = d[1], kb = d[2];
      for (let i = 0; i < d.length; i += 4) {
        const dist = Math.abs(d[i] - kr) + Math.abs(d[i + 1] - kg) + Math.abs(d[i + 2] - kb);
        if (dist < 90) d[i + 3] = 0;
      }
      g.putImageData(id, 0, 0);
      /* trim to ink so both styles are compared at the same SUBJECT size */
      let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
      for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
        if (d[(y * c.width + x) * 4 + 3] < 128) continue;
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      }
      const t = document.createElement('canvas'); t.width = x1 - x0 + 1; t.height = y1 - y0 + 1;
      t.getContext('2d').drawImage(c, x0, y0, t.width, t.height, 0, 0, t.width, t.height);
      return t;
    };
    const trimKeyed = async (uri) => {
      const img = await load(uri);
      const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
      const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
      const d = g.getImageData(0, 0, c.width, c.height).data;
      let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
      for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
        if (d[(y * c.width + x) * 4 + 3] < 128) continue;
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      }
      const t = document.createElement('canvas'); t.width = x1 - x0 + 1; t.height = y1 - y0 + 1;
      t.getContext('2d').drawImage(c, x0, y0, t.width, t.height, 0, 0, t.width, t.height);
      return t;
    };

    const bg = await load(P.bg);
    const pix = []; for (const s of P.pix) pix.push(await keyFlat(s.uri));
    const com = []; for (const s of P.com) com.push(await trimKeyed(s.uri));

    const W = 1400, PANE = 520;
    const wrap = document.createElement('div');
    wrap.style.cssText = `width:${W}px;background:#0B0D14;font:700 13px ui-monospace,monospace;color:#FFF6E8`;
    document.body.style.cssText = 'margin:0;background:#0B0D14';
    document.body.appendChild(wrap);

    const pane = (label, sprites, pixel) => {
      const box = document.createElement('div');
      box.style.cssText = `position:relative;width:${W - 40}px;height:${PANE}px;margin:20px;overflow:hidden;border-radius:10px`;
      const c = document.createElement('canvas');
      c.width = (W - 40); c.height = PANE;
      const g = c.getContext('2d');
      /* draw the rooftop, cropped to its lower half where the floor is */
      const sy = bg.naturalHeight * 0.30, sh = bg.naturalHeight * 0.70;
      g.drawImage(bg, 0, sy, bg.naturalWidth, sh, 0, 0, c.width, c.height);
      /* three crew standing on the floor, at real in-game subject height */
      const H = 132;                       // measured in-game subject height
      g.imageSmoothingEnabled = !pixel;
      sprites.forEach((s, i) => {
        const h = H, w = s.width / s.height * H;
        const x = 190 + i * 330, y = c.height - 120 - h;
        g.drawImage(s, x, y, w, h);
      });
      box.appendChild(c);
      const lab = document.createElement('div');
      lab.textContent = label;
      lab.style.cssText = 'position:absolute;left:12px;top:10px;background:#000a;padding:6px 10px;border-radius:6px';
      box.appendChild(lab);
      wrap.appendChild(box);
    };
    pane('PIXEL crew on the comic rooftop', pix, true);
    pane('COMIC-FILTER crew on the comic rooftop', com, false);
  }, payload);
  await new Promise(r => setTimeout(r, 300));
  await page.screenshot({ path: OUT, fullPage: true });
  console.log('  fit test -> ' + OUT);
} finally {
  await browser.close();
  try { unlinkSync(tmp); } catch {}
}
