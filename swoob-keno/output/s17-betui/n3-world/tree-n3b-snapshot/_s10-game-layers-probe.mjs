// S10 M2 · compositing layers + a raster-memory estimate on the REAL game, ported from _s9-layers-probe.mjs (the preview's probe).
// Via the CDP LayerTree domain: sum of w x h x DPR^2 x 4 B over layers that draw content, idle board, reduced motion off / on.
// The estimate over-counts (overlapping bounds, no tiling): compare the rows, not the absolute MiB (information, as in r15).
// Verdict (r13 rule, S8.42): the two reduced-motion glow layers exist on EVERY tile while reduced motion is on and on none
// while it is off (off: 0 live glow elements; on: 2 per tile = 80). Must-fail control: the M1 snapshot (no RM glow layers yet,
// served on the same art via the /snap/ server) under reduced motion -> 0 -> FAIL. Static: no CPU gate.
// Run from swoob-keno/:  node _s10-game-layers-probe.mjs
import * as H from './_s10-game-harness.mjs';

const R = H.reporter();
const server = await H.ensureServer();
await H.ensureSnapServer();
const { browser, close } = await H.launch('layers');
async function probe(url, vp, rm) {
  const { page } = await H.openGame(browser, { url, vp, rm });
  await H.sleep(1500);
  const cdp = await page.target().createCDPSession(); await cdp.send('DOM.enable'); await cdp.send('LayerTree.enable');
  let layers = []; cdp.on('LayerTree.layerTreeDidChange', e => { if (e.layers) layers = e.layers; });
  await page.evaluate(() => { const s = document.getElementById('status'); s.textContent += ' '; }); await H.sleep(1500);
  const draw = layers.filter(l => l.drawsContent), px = draw.reduce((a, l) => a + l.width * l.height, 0), mib = px * (vp.deviceScaleFactor || 1) ** 2 * 4 / 1048576;
  const glow = await page.evaluate(() => document.querySelectorAll('#board .rmhl.live').length);
  await page.close();
  return { layers: layers.length, drawing: draw.length, mib, glow };
}
try {
  for (const [name, vp] of [['desktop', { width: 1440, height: 900, deviceScaleFactor: 1 }], ['pixel7 412 @2.625', H.VIEWS.pixel7]]) {
    const off = await probe(H.gameUrl(H.SEEDS.lastHit), vp, false), on = await probe(H.gameUrl(H.SEEDS.lastHit), vp, true);
    R.info(`${name} RM off: layers ${off.layers} (drawing ${off.drawing}) · est. raster ${off.mib.toFixed(2)} MiB · live glow elements ${off.glow}`);
    R.info(`${name} RM on : layers ${on.layers} (drawing ${on.drawing}) · est. raster ${on.mib.toFixed(2)} MiB · live glow elements ${on.glow}`);
    R.verdict(off.glow === 0 && on.glow === 80, `layers ${name}: RM glow layers only under reduced motion (off 0, on 2 per tile = 80)`, `off ${off.glow} · on ${on.glow}`);
  }
  const m1 = await probe(H.snapUrl('s10-m1-snapshot', `?serverSeeds=${H.SEEDS.lastHit}&clientSeed=int-c1`), { width: 1440, height: 900, deviceScaleFactor: 1 }, true);
  R.verdict(m1.glow === 80, 'layers control: the M1 snapshot under reduced motion (must FAIL: no glow layers before M2)', `live glow elements ${m1.glow}`, true);
} catch (err) { R.fault('crash', String(err && err.stack || err).split('\n').slice(0, 3).join(' | ')); }
finally { await close(); H.stopServer(); H.stopSnapServer(); }
R.out.forEach(l => console.log(l));
console.log(`server: ${server} · static (no timing, no CPU gate)`);
console.log(R.fails ? `RESULT FAIL (${R.fails} bad lines${R.faults ? `, of which ${R.faults} INSTRUMENT FAULT(s)` : ''})` : 'RESULT PASS (every line passes, the must-fail control fails)');
process.exit(R.fails ? 1 : 0);
