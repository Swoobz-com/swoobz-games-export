/* verify-r4c probe. node probe.mjs <port> <tag> <e1|e4> [def|env|both]
 * Desktop 1280x720, virtual rAF/clock (pg.js), per-paint records (rec.js). Output: data/probe-<tag>-<kind>.json + summary lines on stdout.
 * e1: real Buster A, catch, PLAY pressed n = 1, 5, 10, 25 frames after the caught frame, then 30 frames. 'l' = live loop (no pin, no punchAlways),
 *     'p' = drift pinned + manual step + B.__punchAlways + an immediate repaint right after PLAY. Reports C2 (punch) and C5 (lantern / path dim).
 * e4: fake vs real warden, scripts A and B, each run twice (same-run control) and once with a +1 ms warden-time mutation (must-fail). C6 channels + pixels. */
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const [, , port, tag, kind, which = 'both'] = process.argv;
const U = new URL('.', import.meta.url), rd = (f) => fs.readFileSync(new URL(f, U), 'utf8');
const X = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const b = await puppeteer.launch({ executablePath: X, headless: true, protocolTimeout: 3600000, args: ['--no-sandbox', '--force-device-scale-factor=1'] });
async function runOne(pg, ops, o, rm) {
  const p = await b.newPage(), errs = [];
  p.on('pageerror', (e) => errs.push(String(e)));
  p.on('console', (m) => { if (m.type() === 'error' && !/favicon/.test((m.location() || {}).url || '')) errs.push(m.text()); });
  if (rm) await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await p.evaluateOnNewDocument(rd('pg.js')); await p.evaluateOnNewDocument(rd('rec.js'));
  await p.setViewport({ width: 1280, height: 720, deviceScaleFactor: 1 });
  await p.goto('http://127.0.0.1:' + port + '/boardxl.html' + (pg === 'env' ? '?env=new' : ''), { waitUntil: 'networkidle0' });
  const w = (q) => p.waitForFunction(q, { timeout: 90000, polling: 100 });
  await w('window.BOARD_XL_READY===true&&window.SwoobahXLPlay.__artReady().all===true');
  if (pg === 'env') await w('window.__envReady&&window.__envReady()');
  await w('window.SwoobahXLSfx&&window.SwoobahXLSfx.poll').catch(() => {});
  await p.evaluate(() => window.__recInstall());
  const r = await p.evaluate((a, c) => window.__go(a, c), ops, o);
  await p.close();
  return { rows: r.rows, errs };
}
const E1 = (n, mode) => [[['seed', 3], ...(mode === 'p' ? [['pin'], ['pa']] : []), ['warm', 60], ['place', 9, 23], ['run', 1], ['bust', false, 137, 'A'], ['until', 'caught', 300], ['run', n], ['go'], ['rp'], ['run', 30]], {}];
const E4 = (fake, sc, mut) => [[['seed', 1], ['pin'], ['warm', 60], ['place', 9, 23], ['run', 1], ['bust', fake, 137, sc], ...(mut ? [['run', 10], ['mut', 1], ['run', 150]] : [['run', 160]])], { px: 1 }];
const pages = which === 'both' ? ['def', 'env'] : [which];
const out = {};
const flat = (rows) => rows.flatMap((r) => (r.tk ? r.tk.pd : []));
if (kind === 'e1') {
  for (const pg of pages) for (const n of [1, 5, 10, 25]) for (const m of ['l', 'p']) {
    const name = `e1-${pg}-${n}${m}`, [ops, o] = E1(n, m);
    const { rows, errs } = await runOne(pg, ops, o, false);
    out[name] = { rows: rows.map((r) => ({ f: r.f, st: r.st, ph: r.ph, ld: r.ld, imp: r.imp, tk: r.tk })), errs };
    const pd = flat(rows); if (!pd.length) { console.log(tag, name, 'NO PAINTS'); continue; }
    const c0 = pd[0].cm, nw = pd.filter((q) => q.cm > c0), old = pd.filter((q) => q.cm === c0);
    const v0 = pd[0].v, kA = (q) => { let s = Math.min(q.cw / q.plate[0], q.ch / q.plate[1]); if (q.drift !== 1) s *= q.drift; return q.v[2] / s; };
    const oldPunched = old.filter((q) => q.im[0] !== 1).length, oldPunchedView = old.filter((q) => Math.abs(kA(q) - 1) > 1e-12).length;
    const badImp = nw.filter((q) => q.im[0] !== 1), badKA = nw.filter((q) => Math.abs(kA(q) - 1) > 1e-12), badKB = m === 'p' ? nw.filter((q) => q.v[2] !== v0[2] || q.v[0] !== v0[0] || q.v[1] !== v0[1]) : [];
    const dimSrc = nw.filter((q) => q.hu === 0 && q.im[1] > 0), ldBad = nw.filter((q) => q.ld !== 0), fac = nw.filter((q) => q.fmin !== null && q.fmin < 0.999);
    console.log(tag, name, 'paints', pd.length, '| old-round paints with punch!=1:', oldPunched, '(view k!=1:', oldPunchedView + ')', '| new-round paints', nw.length,
      '| punch(imp)!=1:', badImp.length, badImp.length ? JSON.stringify(badImp.slice(0, 3).map((q) => q.im[0])) : '', '| view k!=1 (formula):', badKA.length, badKA.length ? JSON.stringify(badKA.slice(0, 3).map(kA)) : '',
      m === 'p' ? '| view != first paint (pinned): ' + badKB.length : '', '| first new paint imp/k/ph:', JSON.stringify(nw[0] ? [nw[0].im[0], kA(nw[0]), nw[0].ph] : null),
      '|| C5: new-round paints with lanternDim()!=0:', ldBad.length, 'lantern factor<1 (default page):', fac.length + (fac.length ? ' ' + JSON.stringify(fac.slice(0, 3).map((q) => q.fmin)) : ''),
      'path-dim source>0 with no warden:', dimSrc.length + (dimSrc.length ? ' ' + JSON.stringify(dimSrc.slice(0, 4).map((q) => [q.im[1], q.ph])) : ''), 'errs', errs.length);
  }
}
if (kind === 'e4') {
  const R = {};
  for (const pg of pages) for (const sc of ['A', 'B']) {
    for (const [lab, fake, mut, rep] of [['fake0', true, false], ['fake1', true, false], ['real0', false, false], ['real1', false, false], ['fakeMut', true, true]]) {
      const [ops, o] = E4(fake, sc, mut), { rows, errs } = await runOne(pg, ops, o, false);
      R[`${pg}-${sc}-${lab}`] = { rows: rows.map((r) => ({ f: r.f, st: r.st, t: r.t, fk: r.fk, imp: r.imp, ld: r.ld, v: r.v, cue: r.cue, px: r.px, la: r.la, ph: r.ph, tk: r.tk ? { lt3: r.tk.lt3, pd: r.tk.pd.map((q) => ({ fmin: q.fmin, fmax: q.fmax, nl: q.nl, v: q.v })) } : null })), errs };
    }
    console.log(tag, 'ran', pg, sc);
  }
  out.R = R;
}
fs.writeFileSync(new URL(`../data/probe-${tag}-${kind}.json`, U), JSON.stringify(out));
await b.close();
console.log(tag, 'DONE', kind);
