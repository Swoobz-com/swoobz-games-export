// DESKTOP QA smoke: (1) can we launch real Chrome headful AND headless-new, (2) does a CONTROL
// character .webm decode in each, (3) are the charSelect selectors what the brief claims.
// READ-ONLY: touches nothing under src/ or public/.
import { createRequire } from 'module';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
const HERE = dirname(fileURLToPath(import.meta.url));
const require = createRequire(join(HERE, '..', '..', 'noop.js'));
const puppeteer = require('puppeteer-core');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const BASE = 'http://localhost:5362';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const CONTROL = '/assets/characters/thorn-warden/idle.webm';
const NEWCLIPS = [
  '/assets/characters/gargoyle-spear/idle.webm',
  '/assets/characters/lich-scythe/idle.webm',
  '/assets/characters/oni-tetsubo/idle.webm',
];

async function decodeCheck(page, url) {
  return page.evaluate(async (u) => {
    const v = document.createElement('video');
    v.src = u; v.muted = true; v.loop = true; v.playsInline = true;
    document.body.appendChild(v);
    const t0 = Date.now();
    await new Promise((res) => {
      const done = () => res();
      v.addEventListener('loadeddata', done, { once: true });
      v.addEventListener('error', done, { once: true });
      setTimeout(done, 8000);
    });
    let played = false;
    try { await v.play(); } catch (e) {}
    const t1 = Date.now();
    await new Promise((r) => setTimeout(r, 700));
    played = v.currentTime > 0;
    const out = {
      url: u, readyState: v.readyState, w: v.videoWidth, h: v.videoHeight,
      currentTime: Number(v.currentTime.toFixed(3)), duration: Number((v.duration || 0).toFixed(3)),
      played, err: v.error ? v.error.code + ':' + v.error.message : null, loadMs: t1 - t0,
    };
    v.remove();
    return out;
  }, url);
}

async function run(headless) {
  const label = headless ? 'HEADLESS-NEW' : 'HEADFUL';
  let browser;
  try {
    browser = await puppeteer.launch({
      executablePath: CHROME,
      headless: headless ? 'new' : false,
      args: ['--window-size=1456,1000', '--mute-audio', '--autoplay-policy=no-user-gesture-required'],
      defaultViewport: null,
    });
  } catch (e) {
    console.log(label, 'LAUNCH FAILED:', e.message);
    return;
  }
  const page = (await browser.pages())[0] || (await browser.newPage());
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
  await page.goto(BASE + '/?dev=1', { waitUntil: 'networkidle2' });
  const dpr = await page.evaluate(() => ({ dpr: devicePixelRatio, w: innerWidth, h: innerHeight }));
  console.log(label, 'viewport', JSON.stringify(dpr));
  for (const u of [CONTROL, ...NEWCLIPS]) {
    console.log(label, 'decode', JSON.stringify(await decodeCheck(page, u)));
  }
  // selector recon at charSelect
  await page.evaluate(() => localStorage.clear());
  await page.goto(BASE + '/?dev=1', { waitUntil: 'networkidle2' });
  await sleep(1200);
  const clickText = async (sel, txt) => {
    const h = await page.evaluateHandle((sel, txt) => [...document.querySelectorAll(sel)]
      .find((e) => (e.textContent || '').toUpperCase().includes(txt.toUpperCase())) || null, sel, txt);
    const el = h.asElement();
    if (!el) throw new Error('no ' + sel + ' :: ' + txt);
    const box = await el.boundingBox();
    if (!box) throw new Error('no box for ' + txt);
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  };
  await clickText('button', 'PRESS TO BEGIN'); await sleep(900);
  await clickText('button', 'BRUTE'); await sleep(1400);
  const recon = await page.evaluate(() => ({
    phaseTitle: (document.querySelector('.fr-select-title') || {}).textContent || null,
    tiles: [...document.querySelectorAll('button.fr-select-tile')].map((b) => b.getAttribute('aria-label')),
    locked: document.querySelectorAll('.fr-select-locked').length,
    previews: [...document.querySelectorAll('.fr-select-preview')].length,
    name: (document.querySelector('.fr-select-name') || {}).textContent || null,
  }));
  console.log(label, 'charSelect recon', JSON.stringify(recon, null, 1));
  await page.screenshot({ path: join(HERE, 'smoke-' + label.toLowerCase() + '-charselect.png') });
  await browser.close();
}

(async () => {
  await run(true);
  await run(false);
})();
