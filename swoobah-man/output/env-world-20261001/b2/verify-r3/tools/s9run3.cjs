const L = require('./vlib.cjs'), fs = require('fs'), path = require('path');
const blockEnv = async (u, r) => (/js\/envworld\.js|assets\/env-world\//.test(u) ? 'abort' : null);
const du = (f) => 'data:image/png;base64,' + fs.readFileSync(path.join(L.VV, 'frames', f)).toString('base64');
async function shot(b, q, extra, nm) {
  const { page, errs } = await L.open(b, 'desktop', q, 'v7', extra); await L.sleep(2500); await L.settle(page, 'desktop');
  await page.evaluate(() => window.pinDrift(1234)); await L.sleep(150); await L.quiet(page); const d = await page.evaluate("document.getElementById('screen').toDataURL('image/png')"); L.save(d, path.join(L.VV, 'frames', nm)); await page.close(); return errs;
}
(async () => {
  let b; const out = {};
  try {
    await L.startServer(); b = await L.launch(); const C = await L.comparator(b);
    out.eaErrs = await shot(b, '?env=new', { noEnvWait: true, router: blockEnv }, 's9-EA-pin4200.png');
    out.def2Errs = await shot(b, '', {}, 's9-DEF2-pin4200.png');
    const R = (a, c, rect) => C.cmp(du(a), du(c), rect);
    out.DEF_vs_DEF2 = await R('s9-DEF-pin4200.png', 's9-DEF2-pin4200.png'); out.DEF_vs_EA = await R('s9-DEF-pin4200.png', 's9-EA-pin4200.png');
    out.EA_vs_NEW = await R('s9-EA-pin4200.png', 's9-NEW-pin4200.png'); out.DEF_vs_NEW = await R('s9-DEF-pin4200.png', 's9-NEW-pin4200.png'); out.DEF_vs_R911 = await R('s9-DEF-pin4200.png', 's9-R911-pin4200.png'); out.NEW_vs_R911 = await R('s9-NEW-pin4200.png', 's9-R911-pin4200.png');
    out.quad = {}; for (const [k, r] of Object.entries({ left: { x: 0, y: 0, w: 400, h: 900 }, mid: { x: 600, y: 300, w: 400, h: 300 }, topstrip: { x: 0, y: 0, w: 1600, h: 100 }, right: { x: 1300, y: 0, w: 300, h: 900 } })) out.quad[k] = await R('s9-DEF-pin4200.png', 's9-NEW-pin4200.png', r);
    L.writeJson('s9c.json', out); console.log(JSON.stringify(out).slice(0, 3500));
  } finally { if (b) await b.close(); L.stopServer(); }
})().catch((e) => { console.error(e); process.exit(1); });
