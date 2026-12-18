/* t16 verotty: two loads, same pins -> same pixels? v4 (9309b9df) vs v5 (3365a1d7) envworld.js, both served by interception; 8 loads each, interleaved. */
const L = require('./vlib.cjs'); const path = require('path'); const fs = require('fs');
const SNAP = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/env-world-20261001/zone1/engine/source-snapshot/envworld.js';
const BODY = { v4: fs.readFileSync(SNAP, 'utf8'), v5: fs.readFileSync('C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man/js/envworld.js', 'utf8') };
const crypto = require('crypto');
async function grab(page) { const r = await page.evaluate(() => { const V = window.__vt; const c = document.getElementById('screen'); const R = V.rect(V.ROIS.zone); const g = c.getContext('2d'); const o = document.createElement('canvas'); o.width = R.w; o.height = R.h; const og = o.getContext('2d', { willReadFrequently: true }); og.drawImage(c, R.x, R.y, R.w, R.h, 0, 0, R.w, R.h); const d = og.getImageData(0, 0, R.w, R.h).data; let s = ''; const CH = 0x8000; for (let i = 0; i < d.length; i += CH) s += String.fromCharCode.apply(null, d.subarray(i, i + CH)); return { b: btoa(s), w: R.w, h: R.h, stale: window.SwoobahEnvWorld.staleFrame ? window.SwoobahEnvWorld.staleFrame() : null, R }; }); r.buf = Buffer.from(r.b, 'base64'); delete r.b; r.md5 = crypto.createHash('md5').update(r.buf).digest('hex').slice(0, 12); return r; }
function cmp(a, b) { let n = 0, mx = 0, x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1; for (let i = 0; i < a.buf.length; i += 4) { const d = Math.max(Math.abs(a.buf[i] - b.buf[i]), Math.abs(a.buf[i + 1] - b.buf[i + 1]), Math.abs(a.buf[i + 2] - b.buf[i + 2])); if (d > 0) { n++; mx = Math.max(mx, d); const p = i / 4, x = p % a.w, y = Math.floor(p / a.w); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } } return { n, max: mx, box: n ? [x0 + a.R.x, y0 + a.R.y, x1 + a.R.x, y1 + a.R.y] : null }; }
(async () => {
  const browser = await L.launch(); const res = { v4: [], v5: [] };
  try {
    for (let rep = 0; rep < 8; rep++) for (const k of (rep % 2 ? ['v5', 'v4'] : ['v4', 'v5'])) {
      const o = await L.openPage(browser, 'desktop', '?env=new', { intercept: { 'js/envworld.js': BODY[k] } }); const page = o.page; await L.install(page);
      await page.evaluate(() => { const P = window.SwoobahXLPlay; P.__setManual(true); P.__ghostsVisible(false); P.__pinClock(7000); window.pinDrift(1234); window.__envPin(9000); });
      await L.sleep(150); await L.settle(page); const early = await grab(page);
      await L.sleep(2500); await L.settle(page); const late = await grab(page);
      res[k].push({ early, late, errs: o.errs.length }); await page.close();
      console.log(rep, k, early.md5, early.stale, late.md5, late.stale);
    }
  } finally { await browser.close(); }
  const S = {};
  for (const k of ['v4', 'v5']) { const r = res[k]; S[k] = { early: [], late: [], earlyVsLateSameLoad: [] };
    for (let i = 1; i < r.length; i++) { S[k].early.push(cmp(r[0].early, r[i].early)); S[k].late.push(cmp(r[0].late, r[i].late)); }
    for (const x of r) S[k].earlyVsLateSameLoad.push(cmp(x.early, x.late));
    S[k].distinctEarly = [...new Set(r.map((x) => x.early.md5))]; S[k].distinctLate = [...new Set(r.map((x) => x.late.md5))]; S[k].staleEarly = r.filter((x) => x.early.stale).length; }
  S.v4lateVsv5late = cmp(res.v4[0].late, res.v5[0].late);
  fs.writeFileSync(path.join(__dirname, '..', 'cap', 'twoloads.json'), JSON.stringify(S, null, 1));
  console.log(JSON.stringify({ v4: { de: S.v4.distinctEarly.length, dl: S.v4.distinctLate.length, stale: S.v4.staleEarly }, v5: { de: S.v5.distinctEarly.length, dl: S.v5.distinctLate.length, stale: S.v5.staleEarly }, v4v5: S.v4lateVsv5late }));
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
