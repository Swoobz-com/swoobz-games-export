/* verify-r3 - shared page helpers of the verifier (reads only, edits nothing in the build). */
import puppeteer from 'puppeteer-core';
export const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
export async function open(port, query = '') {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox'] });
  const page = (await browser.pages())[0];
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e)));
  await page.setViewport({ width: 1600, height: 900, deviceScaleFactor: 1 });
  await page.goto('http://127.0.0.1:' + port + '/boardxl.html' + query, { waitUntil: 'networkidle0' });
  await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 40000 });
  await page.waitForFunction('window.SwoobahXLPlay.__artReady().all === true', { timeout: 60000 });
  await page.evaluate('window.SwoobahXLPlay.__setManual(true); window.pinDrift(0);');
  await new Promise((r) => setTimeout(r, 1500));
  await page.evaluate(install);
  return { browser, page, errs };
}
/* A call recorder + selective skipper on the 2D context prototype. The build is not edited:
 * the draw calls of the game go through these wrappers.
 *   __v.log    every filled ellipse / drawImage on any canvas while __v.rec is true
 *   __v.skip   predicate (kind, rec) -> true swallows that call (the fill of an ellipse / a drawImage) */
export function install() {
  const C = CanvasRenderingContext2D.prototype;
  const v = window.__v = { rec: false, log: [], skip: null, ids: new Map(), n: 0, imgs: new Map() };
  const idOf = (o) => { if (!v.ids.has(o)) v.ids.set(o, ++v.n); return v.ids.get(o); };
  const oE = C.ellipse, oD = C.drawImage, oF = C.fill, oB = C.beginPath;
  C.beginPath = function () { this.__ell = null; return oB.apply(this, arguments); };
  C.ellipse = function (x, y, rx, ry) {
    const m = this.getTransform();
    this.__ell = { kind: 'ellipse', cv: this.canvas.id || ('#' + idOf(this.canvas)), x, y, rx, ry,
                   m: [m.a, m.b, m.c, m.d, m.e, m.f], fs: null };
    return oE.apply(this, arguments);
  };
  C.fill = function () {
    const e = this.__ell;
    if (e) {
      e.fs = String(this.fillStyle); e.ga = this.globalAlpha;
      if (v.rec) v.log.push(e);
      if (v.skip && v.skip('ellipse', e)) return undefined;
    }
    return oF.apply(this, arguments);
  };
  C.drawImage = function (img) {
    const a = arguments, m = this.getTransform();
    const iw = img.width || img.naturalWidth, ih = img.height || img.naturalHeight;
    let r;
    if (a.length === 9) r = { sx: a[1], sy: a[2], sw: a[3], sh: a[4], dx: a[5], dy: a[6], dw: a[7], dh: a[8] };
    else if (a.length === 5) r = { sx: 0, sy: 0, sw: iw, sh: ih, dx: a[1], dy: a[2], dw: a[3], dh: a[4] };
    else r = { sx: 0, sy: 0, sw: iw, sh: ih, dx: a[1], dy: a[2], dw: iw, dh: ih };
    r.kind = 'img'; r.cv = this.canvas.id || ('#' + idOf(this.canvas)); r.img = idOf(img);
    r.src = (img.src || '').slice(0, 5) === 'data:' ? 'data-url ' + iw + 'x' + ih
          : (img.src || '').split('/').slice(-3).join('/').slice(0, 80) || (img.tagName + ' ' + iw + 'x' + ih);
    r.m = [m.a, m.b, m.c, m.d, m.e, m.f]; r.ga = this.globalAlpha; r.gco = this.globalCompositeOperation;
    v.imgs.set(r.img, img);
    if (v.rec) v.log.push(r);
    if (v.skip && v.skip('img', r)) return undefined;
    return oD.apply(this, arguments);
  };
  /* lowest ink of the drawn source rect, as a fraction of the source box:
   * lo35 = lowest row with alpha > 0.35 (the "union" cut of the gate),
   * foot = lowest row with alpha > 0.75 after a 2 px erosion (the foot-lines.py cut). */
  v.ink = function (r) {
    const img = v.imgs.get(r.img);
    const c = document.createElement('canvas'); c.width = r.sw; c.height = r.sh;
    const g = c.getContext('2d', { willReadFrequently: true });
    oD.call(g, img, r.sx, r.sy, r.sw, r.sh, 0, 0, r.sw, r.sh);
    const A = g.getImageData(0, 0, r.sw, r.sh).data, at = (x, y) => A[(y * r.sw + x) * 4 + 3];
    let lo35 = -1, top35 = -1, x0 = 1e9, x1 = -1, foot = -1;
    for (let y = 0; y < r.sh; y++) for (let x = 0; x < r.sw; x++) if (at(x, y) > 89) {
      if (top35 < 0) top35 = y; lo35 = y + 1; if (x < x0) x0 = x; if (x + 1 > x1) x1 = x + 1;
    }
    for (let y = r.sh - 1; y >= 0 && foot < 0; y--) for (let x = 0; x < r.sw; x++) {
      if (at(x, y) <= 191) continue;
      let solid = true;
      for (let dy = -2; dy <= 2 && solid; dy++) for (let dx = -2; dx <= 2; dx++) {
        const xx = x + dx, yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= r.sw || yy >= r.sh || at(xx, yy) <= 191) { solid = false; break; }
      }
      if (solid) { foot = y + 1; break; }
    }
    return { lo35: lo35 / r.sh, top35: top35 / r.sh, x0: x0 / r.sw, x1: x1 / r.sw, foot: foot / r.sh };
  };
  v.shot = function (x0, y0, w, h, k) {   /* nearest-neighbour k-times crop of #screen */
    const cv = document.getElementById('screen');
    const c = document.createElement('canvas'); c.width = w * k; c.height = h * k;
    const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    oD.call(g, cv, x0, y0, w, h, 0, 0, w * k, h * k);
    return c.toDataURL('image/png');
  };
  v.grab = function (x0, y0, w, h) {
    const cv = document.getElementById('screen');
    return Array.from(cv.getContext('2d', { willReadFrequently: true }).getImageData(x0, y0, w, h).data);
  };
}
