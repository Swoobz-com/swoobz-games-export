// v4attr.mjs: content-attribute onload (setAttribute) vs the held wrapper. node v4attr.mjs <port>
import puppeteer from 'puppeteer-core';
const port = +process.argv[2];
const br = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--no-first-run', '--no-sandbox'] });
for (const tier of ['ship', 'sd90']) for (const st of ['ok', '404']) for (const arm of ['plain', 'wrap']) {
  const p = await br.newPage(); await p.goto('http://127.0.0.1:' + port + '/__v.html?img=' + tier, { waitUntil: 'load' });
  const o = await p.evaluate(async (arm, st) => {
    const ctl = (q) => fetch('/__' + q, { cache: 'no-store' }).then((r) => r.json()); await ctl('reset'); await ctl('cfg?hold=0&png=ok&tier=' + st);
    const A = 'assets/pellets/dot.png', im = new Image(); window.__L = 0; window.__E = 0;
    if (arm === 'plain') im.src = A; else window.SwoobahImgTier.setSrc(im, A);
    im.setAttribute('onload', 'window.__L++'); im.setAttribute('onerror', 'window.__E++');
    await new Promise((r) => setTimeout(r, 1200));
    const d = Object.getOwnPropertyDescriptor; return { onload: window.__L, onerror: window.__E, complete: im.complete, nw: im.naturalWidth, src: (im.getAttribute('src') || '').slice(0, 40), own: [d(im, 'onload') ? 'onload' : '', d(im, 'removeAttribute') ? 'rm' : ''].filter(Boolean).join(), fb: window.SwoobahImgTier.stats().fallback.length };
  }, arm, st);
  console.log(tier, st, arm, JSON.stringify(o)); await p.close();
}
await br.close();
