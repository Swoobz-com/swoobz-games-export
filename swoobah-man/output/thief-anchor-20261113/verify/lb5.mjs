import fs from 'fs';
import { launch, openPage, URLS, HERE } from './lib.mjs';
import { INSTALL } from './meas.mjs';
const b = await launch();
const res = {};
try {
  for (const old of [true, false]) {
    const p = await openPage(b, { url: URLS.def, dpr: 1, old, noRound: true });
    await p.evaluate(INSTALL);
    const r = await p.evaluate(() => {
      const P = SwoobahXLPlay, B = SwoobahBoardXL, M = __M, cv = document.getElementById('screen'), g = cv.getContext('2d', { willReadFrequently: true });
      const dpr = cv.width / cv.getBoundingClientRect().width;
      const NEAR = [28, 23], FAR = [1, 13], OFFS = [0, 232, 414, 596], PIN = 113;
      const LIFT = P.PLAYER_ART_LIFT_CELLS, RAD = P.PLAYER_ART_RADIUS_CELLS;
      let stepped = 0; while (P.__playerClip() && stepped < 400) { P.update(16); stepped++; }
      function lab(c) {
        const f = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
        const r = f(c[0]), gg = f(c[1]), bb = f(c[2]);
        let X = (0.4124 * r + 0.3576 * gg + 0.1805 * bb) / 0.95047, Y = (0.2126 * r + 0.7152 * gg + 0.0722 * bb), Z = (0.0193 * r + 0.1192 * gg + 0.9505 * bb) / 1.08883;
        const t = (v) => v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116; X = t(X); Y = t(Y); Z = t(Z);
        return [116 * Y - 16, 500 * (X - Y), 200 * (Y - Z)];
      }
      function box(cell) { const xy = B.cellToScreen(cell[0], cell[1]), s = P.__cellPx(cell[0], cell[1]); return [xy[0], xy[1] - LIFT * s, RAD * s]; }
      function grab(cx, cy, r) { const x0 = Math.max(0, Math.round((cx - r) * dpr)), y0 = Math.max(0, Math.round((cy - r) * dpr)), n = Math.max(2, Math.round(2 * r * dpr)); return { d: Array.from(g.getImageData(x0, y0, n, n).data), n }; }
      P.__lavaBounceOff(false);
      const nb = box(NEAR), dirv = P.__lavaBounce(NEAR[0], NEAR[1]);
      const nn = Math.max(2, Math.round(2 * nb[2] * dpr));
      const horiz = Math.abs(dirv.dx) >= Math.abs(dirv.dy), sgn = horiz ? (dirv.dx >= 0 ? 1 : -1) : (dirv.dy >= 0 ? 1 : -1);
      /* thirds exactly as the gate; maskFn(i) decides which pixels count */
      function thirds(a, maskFn) {
        const acc = [[0, 0, 0, 0], [0, 0, 0, 0]];
        for (let i = 0; i < a.d.length; i += 4) {
          if (!maskFn(i)) continue;
          const px = (i / 4) % nn, py = Math.floor((i / 4) / nn);
          let t = horiz ? px / nn : py / nn; if (sgn < 0) t = 1 - t;
          const band = t >= 2 / 3 ? 0 : (t < 1 / 3 ? 1 : -1); if (band < 0) continue;
          const v = acc[band]; v[0] += a.d[i]; v[1] += a.d[i + 1]; v[2] += a.d[i + 2]; v[3]++;
        }
        return acc.map((v) => v[3] ? [v[0] / v[3], v[1] / v[3], v[2] / v[3], v[3]] : null);
      }
      const rows = [];
      for (const o of OFFS) {
        const t = PIN + o; P.__play().clockMs = t;
        P.__lavaFlickerOff(false);
        P.__placeAt(FAR[0], FAR[1]); P.repaint(); const bare = grab(nb[0], nb[1], nb[2]);
        P.__placeAt(NEAR[0], NEAR[1]); P.repaint(); const live = grab(nb[0], nb[1], nb[2]);
        P.__lavaFlickerOff(true); P.repaint(); const mean = grab(nb[0], nb[1], nb[2]);
        /* body-only reference: the pinned frame with the body hidden (spotlight + shadow still drawn) */
        M.paint('nobody'); const nobody = grab(nb[0], nb[1], nb[2]);
        P.__lavaFlickerOff(false);
        const gateMask = (i) => { const dr = mean.d[i] - bare.d[i], dg = mean.d[i + 1] - bare.d[i + 1], db = mean.d[i + 2] - bare.d[i + 2]; return dr * dr + dg * dg + db * db >= 900; };
        const bodyMask = (i) => { const dr = mean.d[i] - nobody.d[i], dg = mean.d[i + 1] - nobody.d[i + 1], db = mean.d[i + 2] - nobody.d[i + 2]; return dr * dr + dg * dg + db * db >= 900; };
        const cutMask = (i) => { const py = Math.floor((i / 4) / nn); return py / nn <= 0.8186 && gateMask(i); };
        const out = {};
        for (const [nm, mk] of [['gate', gateMask], ['body', bodyMask], ['cut', cutMask]]) {
          const hl = thirds(live, mk), hm = thirds(mean, mk);
          out[nm] = { nearDb: hl[0] && hm[0] ? lab(hl[0])[2] - lab(hm[0])[2] : 0, farDb: hl[1] && hm[1] ? lab(hl[1])[2] - lab(hm[1])[2] : 0, nearPx: hl[0] ? hl[0][3] : 0, farPx: hl[1] ? hl[1][3] : 0 };
        }
        /* how much of the GATE mask is NOT body (spotlight / shadow ink inside the measured box) */
        let gm = 0, bm = 0, gOnly = 0;
        for (let i = 0; i < mean.d.length; i += 4) { const a = gateMask(i), c = bodyMask(i); if (a) gm++; if (c) bm++; if (a && !c) gOnly++; }
        rows.push({ t, mul: P.__lavaFlicker(t).mul, gate: out.gate, body: out.body, cut: out.cut, gateMaskPx: gm, bodyMaskPx: bm, gateOnlyPx: gOnly });
      }
      const sp = (k, w) => { const a = rows.map((r) => r[w][k]); return Math.max(...a) - Math.min(...a); };
      return { box: nb, horiz, sgn, dirv, rows, gateSwing: sp('nearDb', 'gate'), gateFar: sp('farDb', 'gate'), bodySwing: sp('nearDb', 'body'), bodyFar: sp('farDb', 'body'), cutSwing: sp('nearDb', 'cut'), cutFar: sp('farDb', 'cut'), cutNearPx: rows.map((r) => r.cut.nearPx) };
    });
    res[old ? 'OLD' : 'NEW'] = r;
    console.log(old ? 'OLD' : 'NEW', 'box', JSON.stringify(r.box.map((x) => +x.toFixed(1))), 'lavaDir', JSON.stringify(r.dirv), 'horiz', r.horiz, 'sgn', r.sgn);
    console.log('   gate-mask swing', r.gateSwing.toFixed(3), '| body-only swing', r.bodySwing.toFixed(3), '| maker row-cut swing', r.cutSwing.toFixed(3), 'cut near px', JSON.stringify(r.cutNearPx));
    for (const w of r.rows) console.log('   t', w.t, 'mul', w.mul.toFixed(3), 'gate near db*', w.gate.nearDb.toFixed(2), 'px', w.gate.nearPx, '| body near db*', w.body.nearDb.toFixed(2), 'px', w.body.nearPx, '| maskPx gate', w.gateMaskPx, 'body', w.bodyMaskPx, 'gate-only', w.gateOnlyPx);
    await p.close();
  }
} finally { await b.close(); }
fs.writeFileSync(HERE + 'lb5.json', JSON.stringify(res, null, 1));
