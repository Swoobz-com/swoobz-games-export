// Headless check of proof-r3/PROOF.html (copy of proof-r2's check): every <video> loads (3x and, after the 1x toggle, 1x), every <img> decodes, no console errors.
// usage: node check_page.cjs   (puppeteer-core from swoobz-games-export/node_modules, Chrome stable)
const path = require('path');
const puppeteer = require(path.resolve(__dirname, '../../../../../node_modules/puppeteer-core'));
const PAGE = 'file:///' + path.resolve(__dirname, '../PROOF.html').replace(/\\/g, '/');
(async () => {
  const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new',
    args: ['--allow-file-access-from-files', '--autoplay-policy=no-user-gesture-required'] });
  const errors = [];
  try {
    const page = await browser.newPage();
    page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
    page.on('pageerror', e => errors.push('pageerror: ' + e.message));
    page.on('requestfailed', r => errors.push('requestfailed: ' + r.url() + ' ' + (r.failure() || {}).errorText));
    await page.goto(PAGE, { waitUntil: 'load', timeout: 120000 });
    const waitVideos = async (tag) => page.evaluate(async (tag) => {
      const vids = [...document.querySelectorAll('video')];
      const res = await Promise.all(vids.map(v => new Promise(r => {
        const done = ok => r({ src: v.currentSrc.split('/').slice(-2).join('/'), ok, w: v.videoWidth, h: v.videoHeight, dur: +v.duration.toFixed(3), err: v.error && v.error.code });
        if (v.readyState >= 2) return done(true);
        v.addEventListener('loadeddata', () => done(true), { once: true });
        v.addEventListener('error', () => done(false), { once: true });
        v.load(); setTimeout(() => done(v.readyState >= 1), 30000);
      })));
      return { tag, n: res.length, ok: res.filter(x => x.ok && x.w > 0).length, bad: res.filter(x => !(x.ok && x.w > 0)), list: res };
    }, tag);
    const r3 = await waitVideos('3x');
    await page.click('button[data-scale="1"]');
    await new Promise(r => setTimeout(r, 1500));
    const r1 = await waitVideos('1x');
    await page.click('#play'); await new Promise(r => setTimeout(r, 1500)); await page.click('#pause');
    await page.click('#fwd'); await page.click('#back'); await page.click('button[data-rate-btn="0.25"]');
    const imgs = await page.evaluate(() => [...document.querySelectorAll('img')].map(i => ({ src: i.getAttribute('src'), ok: i.complete && i.naturalWidth > 0 })));
    // lazy images: force-load
    const lazy = await page.evaluate(async () => Promise.all([...document.querySelectorAll('img')].map(i => new Promise(r => {
      const im = new Image(); im.onload = () => r({ src: i.getAttribute('src'), ok: true, w: im.naturalWidth }); im.onerror = () => r({ src: i.getAttribute('src'), ok: false }); im.src = i.src; }))));
    const out = { page: PAGE, videos3x: { n: r3.n, ok: r3.ok, bad: r3.bad }, videos1x: { n: r1.n, ok: r1.ok, bad: r1.bad },
      images: { n: lazy.length, ok: lazy.filter(x => x.ok).length, bad: lazy.filter(x => !x.ok) }, errors,
      sample: r3.list.slice(0, 3) };
    console.log(JSON.stringify(out, null, 1));
    require('fs').writeFileSync(path.resolve(__dirname, '../build/page-check.json'), JSON.stringify(out, null, 1));
  } finally { await browser.close(); }
})();
