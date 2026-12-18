/* Render preview frames of the real game and emit a self-contained page.
 * The images are embedded as data URIs by this script, so the page needs no
 * server and no local files to open. */
import puppeteer from 'puppeteer-core';
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const OUT = process.argv[2];
const PORT = 5331;
const srv = spawn(process.execPath, ['serve.mjs', String(PORT)], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 900));
const b = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--force-color-profile=srgb'] });

const shots = {};
const grab = async (page, key, el, maxW = 1200) => {
  const target = el ? await page.$(el) : page;
  const buf = await target.screenshot({ encoding: 'base64' });
  /* downscale + JPEG inside the page so the file stays small */
  const uri = await page.evaluate(async (b64, maxW) => {
    const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode();
    const s = Math.min(1, maxW / img.naturalWidth);
    const c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s);
    const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    g.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.86);
  }, buf, maxW);
  shots[key] = uri;
};

try {
  const p = await b.newPage();
  await p.setViewport({ width: 1280, height: 900, deviceScaleFactor: 2 });
  await p.goto(`http://localhost:${PORT}/`, { waitUntil: 'networkidle0' });
  await p.evaluate(() => Promise.all([...document.images].map(i => i.decode().catch(() => {}))));
  await new Promise(r => setTimeout(r, 400));
  await grab(p, 'board', '#board', 1000);
  await grab(p, 'full', null, 1400);

  /* whack until a bust, catching the cloud and then the reveal */
  for (let i = 0; i < 60; i++) {
    const live = await p.$$('button.hole.live');
    if (!live.length) break;
    await live[Math.floor(live.length / 2)].click();
    await new Promise(r => setTimeout(r, 190));
    if (!shots.clean && await p.$('.fly')) await grab(p, 'clean', '#board', 1000);
    if (!shots.cloud && await p.$('.cloud')) await grab(p, 'cloud', '#board', 1000);
    await new Promise(r => setTimeout(r, 1200));
    const on = await p.evaluate(() => document.getElementById('overlay').className.includes('on'));
    if (on) {
      const title = await p.evaluate(() => document.getElementById('overtitle').textContent);
      if (title === 'FOX' && !shots.fox) await grab(p, 'fox', null, 1400);
      await p.evaluate(() => document.getElementById('overbtn').click());
      await new Promise(r => setTimeout(r, 300));
    }
    if (shots.clean && shots.cloud && shots.fox) break;
  }
  await p.close();

  const m = await b.newPage();
  await m.setViewport({ width: 412, height: 915, deviceScaleFactor: 2.6, hasTouch: true, isMobile: true });
  await m.goto(`http://localhost:${PORT}/`, { waitUntil: 'networkidle0' });
  await m.evaluate(() => Promise.all([...document.images].map(i => i.decode().catch(() => {}))));
  await new Promise(r => setTimeout(r, 400));
  await grab(m, 'mobile', null, 560);
  await m.close();
} finally { await b.close(); srv.kill(); }

const PLATES = [
  ['board', 'The board', 'Nine holes cut into a 16-bit rooftop. Three crew are dealt each beat, each wearing the multiplier you land on if the whack is clean, and the published chance of landing it. Species tells you the tier before you read a number \u2014 and the beanies are the only orange on screen, because orange belongs to Swoobz and never to a tier.'],
  ['cloud', 'The fight cloud', 'The cover for the swap. The crew member underneath is exchanged for the fox at full opacity, so a swoob becomes a fox with no morph to generate. Coverage is gated in ink, not bounding boxes \u2014 100% of the crew, every row. This is the last asset still in the old plush style.'],
  ['fox', 'The bust', 'It was never a swoob. The plaque turns over in the same frame the cloud clears \u2014 never before it \u2014 and the receipt on the right records the draw that did it, chance and all.'],
  ['clean', 'A clean whack', 'The multiplier flies out of the plaque into the bank. Identical beat at 1.03\u00d7 and at 24.00\u00d7: nothing about it scales with the win, the streak or the stake.'],
  ['mobile', 'On a phone', 'Portrait at 412px. Touch targets, thumb reach, and the landscape layout were all audited and fixed with real touch events, not synthetic clicks.'],
  ['full', 'The whole screen', 'The receipt panel is deliberately the plainest thing here. Every other element is trying to excite you; the seed and the draw log should look machine-printed, because that contrast is what makes the fairness claim believable.'],
].filter(([k]) => shots[k]);

const page = `<title>Wacker Mole \u2014 build preview</title>
<style>
  :root{
    --ink:#0B0D14; --panel:#141826; --line:#252B3D; --slab:#4B565E;
    --cream:#FFF6E8; --dim:#9AA2B8; --brand:#FF7A1A; --hot:#FF2D6F; --safe:#38E08A;
  }
  *{box-sizing:border-box}
  body{margin:0;background:var(--ink);color:var(--cream);
    font:16px/1.6 ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;
    -webkit-font-smoothing:antialiased}
  .wrap{max-width:1080px;margin:0 auto;padding:56px 22px 96px;display:flex;flex-direction:column;gap:56px}
  header{display:flex;flex-direction:column;gap:14px;border-bottom:1px solid var(--line);padding-bottom:34px}
  .eyebrow{font:700 11px/1 ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:.22em;
    text-transform:uppercase;color:var(--brand)}
  h1{margin:0;font-size:clamp(30px,5vw,50px);line-height:1.05;letter-spacing:-.02em;text-wrap:balance}
  h1 em{font-style:normal;color:var(--hot)}
  .lede{margin:0;max-width:64ch;color:var(--dim);font-size:17px}
  .meta{display:flex;flex-wrap:wrap;gap:10px;margin-top:6px}
  .tag{font:600 11px/1 ui-monospace,monospace;letter-spacing:.1em;text-transform:uppercase;
    color:var(--dim);border:1px solid var(--line);border-radius:999px;padding:7px 11px}
  .tag.ok{color:var(--safe);border-color:#1d4636}
  figure{margin:0;display:flex;flex-direction:column;gap:14px}
  .shot{border:1px solid var(--line);border-radius:12px;overflow:hidden;background:#000;
    box-shadow:0 18px 40px rgba(0,0,0,.5)}
  .shot img{display:block;width:100%;height:auto;image-rendering:pixelated}
  figcaption{display:flex;flex-direction:column;gap:7px}
  .cap-t{font:700 13px/1 ui-monospace,monospace;letter-spacing:.14em;text-transform:uppercase;color:var(--cream)}
  .cap-b{margin:0;color:var(--dim);max-width:70ch;font-size:15px}
  .narrow{max-width:560px}
  footer{border-top:1px solid var(--line);padding-top:30px;color:var(--dim);font-size:14px;
    display:flex;flex-direction:column;gap:8px;max-width:70ch}
  footer b{color:var(--cream);font-weight:600}
  @media (prefers-reduced-motion:no-preference){
    figure{animation:rise .5s ease-out both}
  }
  @keyframes rise{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
</style>
<div class="wrap">
  <header>
    <div class="eyebrow">Swoobz Originals \u00b7 build preview</div>
    <h1>Wacker Mole \u2014 <em>16-bit crew, on a rooftop</em></h1>
    <p class="lede">Mines wearing a whack-a-mole costume. Every policy returns exactly 96.000000%,
      because the chance of a clean whack is derived from the number printed on the character
      \u2014 which is what makes it non-skill-based by construction rather than by tuning.</p>
    <div class="meta">
      <span class="tag ok">math-check pass</span>
      <span class="tag ok">validate \u00b7 20 properties \u00b7 12/12 mutations</span>
      <span class="tag ok">rtp 300k \u00b7 11 policies</span>
      <span class="tag ok">cloud cover 100% ink</span>
      <span class="tag">sound not started</span>
    </div>
  </header>
  ${PLATES.map(([k, t, d]) => `<figure${k === 'mobile' ? ' class="narrow"' : ''}>
    <div class="shot"><img src="${shots[k]}" alt="${t}"></div>
    <figcaption><span class="cap-t">${t}</span><p class="cap-b">${d}</p></figcaption>
  </figure>`).join('\n  ')}
  <footer>
    <p><b>Still open:</b> the fight cloud is the last asset in the old plush style \u2014 five frames of
      photographed wool against a pixel cast. It plays on every bust, so it can't stay.</p>
    <p><b>Not started:</b> sound, and the crew-duck-and-repop idea.</p>
  </footer>
</div>`;

writeFileSync(OUT, page, 'utf8');
console.log(`preview: ${PLATES.length} plates (${PLATES.map(p => p[0]).join(', ')}) -> ${OUT}`);
console.log(`size: ${(Buffer.byteLength(page) / 1048576).toFixed(2)} MB`);
