// S9 r13 probe: compositing layers + a raster-memory estimate (sum of w x h x DPR^2 x 4 B over layers that draw content) via the
// CDP LayerTree domain, reduced motion off, on without and on with the permanent glow layers, idle board. The estimate over-counts (overlapping layer
// bounds, no tiling); compare the rows, not the absolute MiB. Informational (no pass line).
// Run from swoob-keno/:  node _s9-layers-probe.mjs
import { createRequire } from 'node:module';
const puppeteer = createRequire(new URL('../package.json', import.meta.url))('puppeteer-core');
import { pathToFileURL } from 'node:url';
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--no-sandbox'] });
const URL0 = pathToFileURL(process.cwd() + '/preview-s8/keno-s8-motions.html').href;
for (const [name, vp] of [['desktop', { width: 1440, height: 900, deviceScaleFactor: 1 }], ['pixel7 412 @2.625', { width: 412, height: 915, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true }]]) {
  for (const [rm, noGlow] of [[false, false], [true, true], [true, false]]) {
    const p = await browser.newPage(); await p.setViewport(vp);
    await p.goto(URL0 + (rm ? '?rm=1' : ''), { waitUntil: 'load' }); await new Promise(r => setTimeout(r, 2500));
    if (noGlow) await p.evaluate(() => window.S8draw.glowLayers(false));
    const cdp = await p.target().createCDPSession(); await cdp.send('DOM.enable'); await cdp.send('LayerTree.enable');
    let layers = []; cdp.on('LayerTree.layerTreeDidChange', e => { if (e.layers) layers = e.layers; });
    await p.evaluate(() => { document.querySelector('.caption').textContent += ' '; }); await new Promise(r => setTimeout(r, 1500));
    const draw = layers.filter(l => l.drawsContent), px = draw.reduce((a, l) => a + l.width * l.height, 0), mib = px * vp.deviceScaleFactor ** 2 * 4 / 1048576;
    const glow = await p.evaluate(() => document.querySelectorAll('.rmhl.live').length);
    console.log(`${name} RM ${rm ? 'on ' : 'off'}${noGlow ? ' without glow layers' : ''}: layers ${layers.length} (drawing ${draw.length}) · est. raster ${mib.toFixed(2)} MiB · live glow elements ${glow}`);
    await p.close();
  }
}
await browser.close();
