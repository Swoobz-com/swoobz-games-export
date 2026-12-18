/* B2 run 2, gate 4 S47 motion (docs/S47-ALIVE-BRIEF.md rules 2, 5, 6; no Track-C tool exists in the repo, this is it for the env layer).
 * Cast frozen, drift pinned (1234), env clock pinned: 64 frames at 125 ms (8 s, Nyquist 4 Hz). Per 2x2 block: L* (sRGB -> Y -> L*), mean + linear trend removed,
 * Hann window, amplitude at 0.5..3.0 Hz step 0.125 Hz. A block is "in band" if its largest band amplitude >= thr (0.5 / 1 / 2 L*; amplitude, p-p = 2x).
 * Rule 5: in-band area <= 4 % of the screen. Rule 2 proxy: per frame, share of blocks that moved > 3 L* vs the previous frame (<= 4 %).
 * Must-fail control: the same series with a synthetic 1 Hz, 3 L* pulse added on 10 % of the blocks (must exceed 4 %).
 * Rule 6: prefers-reduced-motion page, full frame at two env clocks (3000 / 17000) and two drift pins: byte-identical. ENGINE env = engine override. Output ../../g4-s47.json */
const L = require('./vlib.cjs'); const fs = require('fs');
const ENG = process.env.ENGINE ? { engine: fs.readFileSync(process.env.ENGINE, 'utf8') } : 'v7';
const N = 64, DT = 125, T0 = +(process.env.T0 || 10000);
(async () => { let b; const out = { N, DT, T0, arms: {} };
  try { await L.startServer(); b = await L.launch();
    for (const [name, vp, cam] of [['desktop', 'desktop', null], ['phone@24,2', 'phone', [24, 2]]]) {
      const { page, errs } = await L.open(b, vp, '?env=new', ENG, {}); await L.settle(page, vp);
      if (cam) { await page.evaluate((c) => { window.SwoobahXLPlay.__placeAt(c[0], c[1]); window.pinDrift(1234); }, cam); await L.sleep(1200); await page.evaluate(() => window.pinDrift(1234)); await L.sleep(300); }
      await page.evaluate(() => { window.__fr = []; });
      for (let n = 0; n < N; n++) { const u = await L.pinShot(page, T0 + n * DT);
        await page.evaluate(async (u) => { const im = new Image(); im.src = u; await im.decode(); const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0);
          const d = g.getImageData(0, 0, c.width, c.height).data, W = c.width >> 1, H = c.height >> 1, o = new Float32Array(W * H);
          const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; const LS = new Float32Array(256); for (let i = 0; i < 256; i++) LS[i] = lin(i);
          for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let Y = 0; for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const i = ((2 * y + dy) * c.width + 2 * x + dx) * 4; Y += 0.2126 * LS[d[i]] + 0.7152 * LS[d[i + 1]] + 0.0722 * LS[d[i + 2]]; } Y /= 4;
            o[y * W + x] = Y > 0.008856 ? 116 * Math.cbrt(Y) - 16 : 903.3 * Y; }
          window.__fr.push(o); window.__WH = [W, H]; }, u); }
      const r = await page.evaluate((N, DT) => { const F = window.__fr, [W, H] = window.__WH, P = W * H; const freqs = []; for (let f = 0.5; f <= 3.0001; f += 0.125) freqs.push(f);
        const w = new Float32Array(N); let sw = 0; for (let n = 0; n < N; n++) { w[n] = 0.5 - 0.5 * Math.cos(2 * Math.PI * n / (N - 1)); sw += w[n]; }
        const C = freqs.map(f => Float32Array.from({ length: N }, (_, n) => Math.cos(2 * Math.PI * f * n * DT / 1000) * w[n])), S = freqs.map(f => Float32Array.from({ length: N }, (_, n) => Math.sin(2 * Math.PI * f * n * DT / 1000) * w[n]));
        const tm = (N - 1) / 2; let tt = 0; for (let n = 0; n < N; n++) tt += (n - tm) * (n - tm);
        const amp = (x) => { let m = 0; for (let n = 0; n < N; n++) m += x[n]; m /= N; let k = 0; for (let n = 0; n < N; n++) k += (n - tm) * (x[n] - m); k /= tt; const z = new Float32Array(N); for (let n = 0; n < N; n++) z[n] = x[n] - m - k * (n - tm);
          let best = 0, bf = 0; for (let j = 0; j < freqs.length; j++) { let re = 0, im = 0; for (let n = 0; n < N; n++) { re += z[n] * C[j][n]; im += z[n] * S[j][n]; } const a = 2 * Math.hypot(re, im) / sw; if (a > best) { best = a; bf = freqs[j]; } } return [best, bf]; };
        const thr = [0.5, 1, 2], cnt = [0, 0, 0], cntCtl = [0, 0, 0], x = new Float32Array(N); let anyMoved = 0; const hist = {};
        for (let p = 0; p < P; p++) { let mn = 1e9, mx = -1e9; for (let n = 0; n < N; n++) { x[n] = F[n][p]; if (x[n] < mn) mn = x[n]; if (x[n] > mx) mx = x[n]; } if (mx - mn < 0.5) continue; anyMoved++;
          const [a, f] = amp(x); thr.forEach((t, i) => { if (a >= t) cnt[i]++; }); if (a >= 1) hist[f] = (hist[f] || 0) + 1;
          if (p % 10 === 0) { for (let n = 0; n < N; n++) x[n] += 3 * Math.sin(2 * Math.PI * 1.0 * n * DT / 1000); const [a2] = amp(x); thr.forEach((t, i) => { if (a2 >= t) cntCtl[i]++; }); } else thr.forEach((t, i) => { if (a >= t) cntCtl[i]++; }); }
        /* blocks that never vary get the control pulse too (10 % of ALL blocks) */
        let still10 = 0; for (let p = 0; p < P; p += 10) { let mn = 1e9, mx = -1e9; for (let n = 0; n < N; n++) { const v = F[n][p]; if (v < mn) mn = v; if (v > mx) mx = v; } if (mx - mn < 0.5) still10++; }
        thr.forEach((t, i) => { cntCtl[i] += still10; });
        let worstStep = 0; for (let n = 1; n < N; n++) { let k = 0; for (let p = 0; p < P; p++) if (Math.abs(F[n][p] - F[n - 1][p]) > 3) k++; worstStep = Math.max(worstStep, k / P); }
        return { blocks: P, wh: [W, H], movedBlocksPct: +(100 * anyMoved / P).toFixed(3), inBandPct: Object.fromEntries(thr.map((t, i) => ['ampGE' + t, +(100 * cnt[i] / P).toFixed(3)])), controlInBandPct: Object.fromEntries(thr.map((t, i) => ['ampGE' + t, +(100 * cntCtl[i] / P).toFixed(3)])),
          bandFreqHistAmpGE1: hist, worstFrameStepGT3Pct: +(100 * worstStep).toFixed(3) }; }, N, DT);
      out.arms[name] = Object.assign(r, { errs: errs.filter(e => !/favicon/.test(e)) }); console.log('s47', name, JSON.stringify(r)); await page.evaluate(() => { window.__fr = null; }); await page.close();
    }
    /* rule 6 */
    for (const vp of ['desktop', 'phone']) { const { page } = await L.open(b, vp, '?env=new', ENG, { rm: true }); await L.settle(page, vp); const sh = [];
      for (const [T, d] of [[3000, 1234], [17000, 1234], [3000, 9000], [17000, 9000]]) { await page.evaluate((T, d) => { window.__envPin(T); window.pinDrift(d); }, T, d); await L.sleep(150); await L.quiet(page); sh.push(L.md5(await page.evaluate("document.getElementById('screen').toDataURL('image/png')"))); }
      out['reduced_' + vp] = { md5s: sh, sameAcrossClocks: sh[0] === sh[1] && sh[2] === sh[3], reduced: await page.evaluate(() => window.SwoobahEnvWorld.census().clock.reduced) };
      console.log('s47 reduced', vp, JSON.stringify(out['reduced_' + vp])); await page.close(); }
    L.writeJson('g4-s47' + (process.env.OUTTAG || '') + '.json', out);
  } finally { if (b) await b.close(); L.stopServer(); } })().catch((e) => { console.error(e); process.exit(1); });
