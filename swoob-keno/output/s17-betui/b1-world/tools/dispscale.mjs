// B1: for every image the page references, the largest device-px scale it is drawn at (displayed px x DPR / native px).
// node tools/dispscale.mjs <port> <out.json> [vp,...]   (DOM + pseudo backgrounds, border-image, mask, <img>; canvas art reported apart)
import { createRequire } from 'node:module';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const puppeteer = createRequire('C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/package.json')('puppeteer-core');
const [port, outFile, vpList] = process.argv.slice(2);
const VPS = {
  iphone: { width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
  'iphone-pro-max': { width: 430, height: 932, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
  pixel7: { width: 412, height: 915, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true },
  'iphone-small': { width: 375, height: 664, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  d1440: { width: 1440, height: 900, deviceScaleFactor: 1 },
  d1920: { width: 1920, height: 1080, deviceScaleFactor: 1 },
  d2560: { width: 2560, height: 1440, deviceScaleFactor: 1 },
};
const sleep = ms => new Promise(r => setTimeout(r, ms));
const res = {};
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', userDataDir: await mkdtemp(join(tmpdir(), 'b1ds-')), args: ['--no-sandbox'] });
for (const vp of (vpList || 'iphone,iphone-pro-max,pixel7,iphone-small,d1440,d1920').split(',')) {
  const page = await browser.newPage(); await page.setViewport(VPS[vp]);
  await page.evaluateOnNewDocument(() => { try { localStorage.clear(); } catch { /* none */ } });
  await page.goto(`http://127.0.0.1:${port}/?look=n`, { waitUntil: 'networkidle0', timeout: 90000 });
  await page.waitForFunction(() => window.__v2 && window.__lkn && document.fonts.status === 'loaded', { timeout: 45000 }); await sleep(1500);
  res[vp] = await page.evaluate(async () => {
    const dpr = devicePixelRatio, nat = {}, out = {};
    const urlsOf = v => [...(v || '').matchAll(/url\("?([^")]+)"?\)/g)].map(m => m[1]).filter(u => !u.startsWith('data:'));
    const size = u => nat[u] || (nat[u] = new Promise(r => { const i = new Image(); i.onload = () => r([i.naturalWidth, i.naturalHeight]); i.onerror = () => r(null); i.src = u; }));
    const rec = async (u, scale, how, sel, vis) => { const n = await size(u); if (!n) return; const k = u.replace(location.origin, '');
      const s = typeof scale === 'function' ? scale(n) : scale; if (!isFinite(s)) return;
      const o = out[k] || (out[k] = { nat: n, max: 0, maxVis: 0, how: new Set(), sel: '' }); if (s > o.max) { o.max = s; o.sel = sel; } if (vis && s > o.maxVis) o.maxVis = s; o.how.add(how); };
    const len = (v, ref) => v.endsWith('%') ? parseFloat(v) / 100 * ref : parseFloat(v);
    for (const el of document.querySelectorAll('*')) {
      for (const pseudo of [null, '::before', '::after']) {
        const cs = getComputedStyle(el, pseudo); if (pseudo && (cs.content === 'none' || cs.content === 'normal')) continue;
        const r = el.getBoundingClientRect(); let w = r.width, h = r.height;
        if (pseudo) { const pw = parseFloat(cs.width), ph = parseFloat(cs.height); if (pw > 0) w = pw; if (ph > 0) h = ph; }
        if (!(w > 0 && h > 0)) continue;
        const vis = cs.visibility !== 'hidden' && cs.display !== 'none' && +cs.opacity > 0;
        const sel = el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (el.className && typeof el.className === 'string' ? '.' + el.className.split(/\s+/).join('.') : '') + (pseudo || '');
        const bgs = urlsOf(cs.backgroundImage), sizes = cs.backgroundSize.split(',').map(s => s.trim());
        for (let i = 0; i < bgs.length; i++) { const bs = sizes[i % sizes.length] || 'auto';
          await rec(bgs[i], n => { if (bs === 'cover') return Math.max(w / n[0], h / n[1]) * dpr; if (bs === 'contain') return Math.min(w / n[0], h / n[1]) * dpr;
            const [a, b = 'auto'] = bs.split(/\s+/); if (a === 'auto' && b === 'auto') return dpr; if (a === 'auto') return len(b, h) / n[1] * dpr;
            return Math.max(len(a, w) / n[0], b === 'auto' ? 0 : len(b, h) / n[1]) * dpr; }, 'bg', sel, vis); }
        const mks = urlsOf(cs.webkitMaskImage || cs.maskImage), msz = (cs.webkitMaskSize || cs.maskSize || 'auto').split(',').map(s => s.trim());
        for (let i = 0; i < mks.length; i++) { const bs = msz[i % msz.length] || 'auto'; await rec(mks[i], n => { const [a, b = 'auto'] = bs.split(/\s+/); if (a === 'auto' && b === 'auto') return dpr; if (bs === 'cover') return Math.max(w / n[0], h / n[1]) * dpr; if (bs === 'contain') return Math.min(w / n[0], h / n[1]) * dpr; return Math.max(a === 'auto' ? 0 : len(a, w) / n[0], b === 'auto' ? 0 : len(b, h) / n[1]) * dpr; }, 'mask', sel, vis); }
        const bis = urlsOf(cs.borderImageSource);
        if (bis.length) { const sl = cs.borderImageSlice.replace('fill', '').trim().split(/\s+/).map(parseFloat); const bw = cs.borderImageWidth.split(/\s+/);
          const bt = [cs.borderTopWidth, cs.borderRightWidth, cs.borderBottomWidth, cs.borderLeftWidth].map(parseFloat);
          const S = [sl[0], sl[1] ?? sl[0], sl[2] ?? sl[0], sl[3] ?? sl[1] ?? sl[0]], B = [0, 1, 2, 3].map(j => { const v = bw[j] ?? bw[j % 2] ?? bw[0]; return v.endsWith('px') ? parseFloat(v) : (v === 'auto' ? S[j] : parseFloat(v) * bt[j]); });
          await rec(bis[0], () => Math.max(...[0, 1, 2, 3].map(j => S[j] > 0 ? B[j] / S[j] : 0)) * dpr, 'border', sel, vis); }
        if (!pseudo && el.tagName === 'IMG' && el.currentSrc && !el.currentSrc.startsWith('data:')) await rec(el.currentSrc, n => Math.max(w / n[0], h / n[1]) * dpr, 'img', sel, vis);
      }
    }
    for (const k in out) out[k].how = [...out[k].how].join(',');
    const canv = [...document.querySelectorAll('canvas')].map(c => { const r = c.getBoundingClientRect(); return { cls: c.className || c.id, w: c.width, h: c.height, cssW: r.width, cssH: r.height }; });
    return { dpr, images: out, canvases: canv };
  });
  await page.close();
  console.log(vp, Object.keys(res[vp].images).length, 'images');
}
await browser.close();
await writeFile(outFile, JSON.stringify(res, null, 1));
