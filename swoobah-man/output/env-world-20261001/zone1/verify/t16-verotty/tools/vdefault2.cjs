/* t16 verotty: default URL, warm-up load first, then HEAD/v4/v5 x3 interleaved; raw pixels compared pairwise (phone is known non-repeatable, so compare spread HEAD-HEAD vs HEAD-v5). */
const L = require('./vlib.cjs'); const path = require('path'); const fs = require('fs');
const V = { HEAD: fs.readFileSync(path.join(__dirname, 'boardxl.HEAD.html'), 'utf8'), v4: fs.readFileSync(path.join(__dirname, 'boardxl.v4-reconstructed.html'), 'utf8'), v5: fs.readFileSync('C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man/boardxl.html', 'utf8') };
async function raw(page) { const b64 = await page.evaluate(() => { const c = document.getElementById('screen'); const o = document.createElement('canvas'); o.width = c.width; o.height = c.height; const g = o.getContext('2d', { willReadFrequently: true }); g.drawImage(c, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data; let s = ''; for (let i = 0; i < d.length; i += 0x8000) s += String.fromCharCode.apply(null, d.subarray(i, i + 0x8000)); return btoa(s); }); return Buffer.from(b64, 'base64'); }
function cmp(a, b) { let n = 0, mx = 0; for (let i = 0; i < a.length; i += 4) { const d = Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])); if (d > 0) n++; if (d > mx) mx = d; } return { n, max: mx }; }
(async () => {
  const browser = await L.launch(); const out = {};
  try {
    for (const vp of ['desktop', 'phone']) {
      const w = await L.openPage(browser, vp, '', { noHook: true }); await w.page.close();
      const shots = { HEAD: [], v4: [], v5: [] }; const meta = [];
      for (let rep = 0; rep < 3; rep++) for (const k of ['HEAD', 'v4', 'v5']) {
        const o = await L.openPage(browser, vp, '', { noHook: true, intercept: { 'boardxl.html': V[k] } }); await L.freezePlay(o.page, vp); await L.sleep(1500); await L.settle(o.page);
        shots[k].push(await raw(o.page)); meta.push({ vp, rep, k, nReq: o.reqs.length, envReq: o.reqs.filter((q) => /env/.test(q)).length, non200: o.reqs.filter((q) => !/ 200$/.test(q)), errs: o.errs }); await o.page.close();
      }
      const pairs = {}; const P = (a, i, b, j) => { pairs[a + i + '-' + b + j] = cmp(shots[a][i], shots[b][j]); };
      P('HEAD', 0, 'HEAD', 1); P('HEAD', 0, 'HEAD', 2); P('HEAD', 1, 'HEAD', 2); for (let i = 0; i < 3; i++) { P('HEAD', i, 'v5', i); P('HEAD', i, 'v4', i); P('v4', i, 'v5', i); }
      out[vp] = { pairs, meta }; console.log(vp, JSON.stringify(pairs));
    }
  } finally { await browser.close(); }
  fs.writeFileSync(path.join(__dirname, '..', 'cap', 'default-url-2.json'), JSON.stringify(out, null, 1));
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
