/* VEROTTY r3 M2 (a): identical no-join runs (zone 2 manifest 404). node m2b.cjs <cfg new|r911> <mode seq|fresh> <waitMs> [flag]  -> ../m2b-<cfg>-<mode>-<wait>[-flag].json */
const fs = require('fs'), path = require('path'); const L = require('./vlib.cjs');
const [cfg, mode, waitS, flag] = process.argv.slice(2); const W = Number(waitS); const PINS = [1500, 4200, 24382];
const R911 = fs.readFileSync(path.join(L.ENV, 'b2/run3/source-snapshot/envworld.911f7ebe.js'), 'utf8'); const arm = cfg === 'r911' ? { engine: R911 } : 'v7';
const flags = flag === 'flag' ? ['--disable-accelerated-2d-canvas'] : [];
const router = async (u) => (u === 'assets/env-world/zone2/manifest.json' ? { status: 404, contentType: 'application/json', body: '' } : null);
async function run(b, nm) {
  const { page } = await L.open(b, 'desktop', '?env=new', arm, { router, noEnvWait: true });
  await page.waitForFunction("window.SwoobahEnvWorld && (function(){var c=window.SwoobahEnvWorld.census();return (c.settled===true||(c.settled===undefined&&c.ready===true))||!!c.failed;})()", { timeout: 120000, polling: 250 });
  const z = await page.evaluate(() => window.SwoobahEnvWorld.census().zones.map((q) => q.id + ':' + q.ready)); if (W) await L.sleep(W);
  await L.settle(page, 'desktop'); const F = []; for (const T of PINS) F.push(await L.pinShot(page, T)); await page.close(); console.log(nm, JSON.stringify(z)); return F;
}
(async () => { let b, c; const out = { cfg, mode, W, flags, pairs: {} };
  try { await L.startServer(); const Fs = {}; const names = ['N1', 'N2', 'N3'];
    if (mode === 'seq') { b = await L.launch(flags); for (const n of names) Fs[n] = await run(b, n); } else { for (const n of names.slice(0, 2)) { b = await L.launch(flags); Fs[n] = await run(b, n); await b.close(); b = null; } b = await L.launch(flags); }
    c = await L.comparator(b);
    for (const [x, y] of mode === 'seq' ? [['N1', 'N2'], ['N2', 'N3'], ['N1', 'N3']] : [['N1', 'N2']]) { out.pairs[x + '_vs_' + y] = []; for (let i = 0; i < PINS.length; i++) { const r = await c.cmp(Fs[x][i], Fs[y][i]); out.pairs[x + '_vs_' + y].push({ pin: PINS[i], diffPx: r.diffPx, max: r.max, bbox: r.bbox }); } console.log(x, 'vs', y, JSON.stringify(out.pairs[x + '_vs_' + y].map((r) => r.diffPx + '/' + r.max + ' ' + JSON.stringify(r.bbox)))); }
    L.writeJson('m2b-' + cfg + '-' + mode + '-' + W + (flag ? '-flag' : '') + '.json', out);
  } finally { if (b) await b.close(); L.stopServer(); } })().catch((e) => { console.error(e); process.exit(1); });
