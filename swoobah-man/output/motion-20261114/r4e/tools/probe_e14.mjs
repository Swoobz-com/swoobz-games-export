/* r4e E1 + E4 probe. node probe_e14.mjs <port> <tag>   (desktop 1280x720, virtual rAF/clock from the verifier's pg.js)
 * Per B.draw call it records: k = view.scale / the unpunched scale (recomputed with layout()'s own float steps, CAM off),
 * P.__imp()[0], the commit cue count, phase, warden stage, and the drawn lantern alphas (default page, under 'lighter'
 * inside B.draw) with their factor = alpha / B.lanternAlpha(opts.t, L.p).
 * E1 scenarios: real Buster A, PLAY (click #go) N = 1, 5, 10 frames after the catch, then 30 frames; live loop ('l') and
 *   drift pinned + manual step ('p'); __punchAlways on in both, so a stale punch would be DRAWN in pinned paints too.
 * E4 scenarios: fake/real x script A/B, pinned + manual, 160 frames (default page). -> ../data/e14_<tag>.json */
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const [, , port, tag] = process.argv;
const U = new URL('.', import.meta.url);
const rd = (f) => fs.readFileSync(new URL(f, U), 'utf8');
const X = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const REC = `(() => { const W = window, D = CanvasRenderingContext2D.prototype, di = D.drawImage;
  D.drawImage = function () { if (W.__inBD && this.globalCompositeOperation === 'lighter') W.__lanP.push(this.globalAlpha); return di.apply(this, arguments); };
  W.__recInstall = () => { const B = W.SwoobahBoardXL, P = W.SwoobahXLPlay, bd = B.draw; W.__pl2 = [];
    B.draw = function (ctx, cw, ch, opts) { W.__inBD = 1; W.__lanP = [];
      try { return bd.apply(this, arguments); } finally { W.__inBD = 0;
        let s = Math.min(cw / B.PLATE_W, ch / B.PLATE_H); const m = B.camDriftZoom(); if (m !== 1) s *= m;
        const v = B.view, h = P.__play().hunter, la = W.__lanP.slice();
        const fac = la.length === B.LANTERNS.length ? la.map((a, i) => a / B.lanternAlpha(opts && opts.t || 0, B.LANTERNS[i].p)) : [];
        W.__pl2.push({ k: v.scale / s, imp: P.__imp ? P.__imp()[0] : 1, cm: P.cues ? P.cues().commit : -1, ph: P.roundState().phase.kind,
          st: h ? h.stage : '', nl: la.length, fmin: fac.length ? Math.min(...fac) : null, fmax: fac.length ? Math.max(...fac) : null, la: la.join(',') }); } };
  }; })();`;
const C = { A: [137, 9, 23], B: [137, 9, 23] };
const E1 = (n, mode) => [[...(mode === 'p' ? [['pin']] : []), ['pa'], ['warm', 60], ['place', 9, 23], ['run', 1], ['bust', false, 137, 'A'], ['until', 'caught', 300], ['run', n], ['go'], ['run', 30]], {}];
const E4 = (fake, sc) => [[['pin'], ['warm', 60], ['place', C[sc][1], C[sc][2]], ['run', 1], ['bust', fake, C[sc][0], sc], ['run', 160]], {}];
const SCN = [];
for (const pg of ['def', 'env']) for (const n of [1, 5, 10]) for (const m of ['l', 'p']) SCN.push({ name: `e1-${pg}-${n}${m}`, pg, sc: E1(n, m) });
for (const f of [true, false]) for (const sc of ['A', 'B']) SCN.push({ name: `e4-def-${f ? 'fake' : 'real'}${sc}`, pg: 'def', sc: E4(f, sc) });
const b = await puppeteer.launch({ executablePath: X, headless: true, protocolTimeout: 3600000, args: ['--no-sandbox', '--force-device-scale-factor=1'] });
const out = {};
for (const s of SCN) {
  const p = await b.newPage(), errs = [];
  p.on('pageerror', (e) => errs.push(String(e)));
  p.on('console', (m) => { if (m.type() === 'error' && !/favicon/.test((m.location() || {}).url || '')) errs.push(m.text()); });
  await p.evaluateOnNewDocument(rd('pg.js')); await p.evaluateOnNewDocument(REC);
  await p.setViewport({ width: 1280, height: 720, deviceScaleFactor: 1 });
  await p.goto('http://127.0.0.1:' + port + '/boardxl.html' + (s.pg === 'env' ? '?env=new' : ''), { waitUntil: 'networkidle0' });
  const w = (q) => p.waitForFunction(q, { timeout: 90000, polling: 100 });
  await w('window.BOARD_XL_READY===true&&window.SwoobahXLPlay.__artReady().all===true');
  if (s.pg === 'env') await w('window.__envReady&&window.__envReady()');
  await w('window.SwoobahXLSfx&&window.SwoobahXLSfx.poll').catch(() => {});
  await p.evaluate(() => window.__recInstall());
  const [ops, o] = s.sc;
  const r = await p.evaluate((a, c) => window.__go(a, c), ops, o);
  const paints = await p.evaluate(() => window.__pl2);
  out[s.name] = { rows: r.rows.map((x) => ({ op: x.op, f: x.f, st: x.st, ph: x.ph, imp: x.imp, pc: x.pc, ld: x.ld })), paints, errs };
  /* E1 verdict per scenario: paints whose commit count is above the count at the first paint of the run */
  if (s.name.startsWith('e1')) {
    const c0 = paints.length ? paints[0].cm : 0, after = paints.filter((q) => q.cm > c0);
    const bad = after.filter((q) => q.k !== 1 || q.imp !== 1);
    const before = paints.filter((q) => q.cm === c0 && q.k !== 1).length;
    console.log(tag, s.name, 'paints', paints.length, 'punched paints in the old round', before, '| paints of the new round', after.length,
      'with punch != 1:', bad.length, bad.length ? JSON.stringify(bad.slice(0, 4).map((q) => [q.k, q.imp, q.ph])) : '', 'first new-round paint', JSON.stringify(after[0] ? [after[0].k, after[0].imp, after[0].ph, after[0].fmin] : null), 'errs', errs.length);
  } else {
    console.log(tag, s.name, 'paints', paints.length, 'min factor', Math.min(...paints.filter((q) => q.fmin !== null).map((q) => q.fmin)), 'errs', errs.length);
  }
  await p.close();
}
fs.writeFileSync(new URL('../data/e14_' + tag + '.json', U), JSON.stringify(out));
await b.close();
