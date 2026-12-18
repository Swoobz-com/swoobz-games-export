/* verotty M1c (copy of M1b) minor 5: vent laneAlpha measured on lane-interior pixels, steam ON vs OFF, at laneAlpha 1 / 0.5 / 0.25 / 0, own vent position */
const H = require('./vv-page.cjs'); const fs = require('fs');
(async () => {
  await H.startServer(); let br; const out = { md5: require('./vv-vm.cjs').MD5, cases: {} };
  try {
    br = await H.launch();
    const a = await H.open(br, 'desktop', '?env=new', {}); await H.settle(a.page, 'desktop');
    const cand = await a.page.evaluate(() => { const B = window.SwoobahBoardXL, v = B.view, o = []; for (let r = 0; r < B.MOVE.rows; r++) for (let c = 0; c < B.MOVE.cols; c++) { if (!B.laneAt(c, r)) continue; const p = B.moveToCanvas(c + 0.5, r + 0.5); const x = (p[0] - v.x) / v.scale, y = (p[1] - v.y) / v.scale; if (x > 500 && x < 1350 && y > 420 && y < 900) o.push([c, r, Math.round(x), Math.round(y)]); } return o; });
    await a.page.close(); out.laneCandidates = cand.length;
    const pick = cand.find((q) => cand.some((w) => w[0] === q[0] + 1 && w[1] === q[1]) && cand.some((w) => w[0] === q[0] && w[1] === q[1] + 1)) || cand[0]; out.pick = pick;
    const VX = pick[2], VY = pick[3] + 60;                                      /* vent 60 plate px under the lane cell centre: the plume rises through it */
    const ROI = { r: [VX - 120, VY - 330, 240, 360] };
    for (const la of [1, 0.5, 0.25, 0]) {
      const man = JSON.stringify(H.shifted((m) => { const v = m.vents[0]; v.x = VX; v.y = VY; v.clampX = [VX - 38, VX + 78]; v.laneAlpha = la; v.glowAlpha = 0.3; }));
      const o = await H.open(br, 'desktop', '?env=new', { index: H.INDEX2, man }); await H.settle(o.page, 'desktop'); await H.pinAt(o.page, 7000);
      const on = (await H.grab(o.page, ROI)).r; await o.page.evaluate(() => window.SwoobahEnvWorld.setOpt('steam', false)); await H.pinAt(o.page, 7000); const off = (await H.grab(o.page, ROI)).r;
      const mask = await o.page.evaluate((R, w, h) => { const B = window.SwoobahBoardXL, v = B.view, m = [], x0 = Math.round(v.x + R[0] * v.scale), y0 = Math.round(v.y + R[1] * v.scale); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = B.screenToCell(x0 + x, y0 + y); m.push(c && B.laneAt(c.col !== undefined ? c.col : c[0], c.row !== undefined ? c.row : c[1]) ? 1 : 0); } return m; }, ROI.r, on.w, on.h);
      let laneN = 0, laneMax = 0, laneSum = 0, offN = 0, offMax = 0, offH = 5381;
      for (let i = 0; i < on.w * on.h; i++) { const d = Math.max(Math.abs(on.buf[i * 4] - off.buf[i * 4]), Math.abs(on.buf[i * 4 + 1] - off.buf[i * 4 + 1]), Math.abs(on.buf[i * 4 + 2] - off.buf[i * 4 + 2]));
        if (mask[i]) { if (d > 0) { laneN++; laneSum += d; } if (d > laneMax) laneMax = d; } else { if (d > 0) offN++; if (d > offMax) offMax = d; offH = (offH * 33 + d) | 0; } }
      out.cases['laneAlpha=' + la] = { w: on.w, h: on.h, lanePixels: mask.reduce((a2, b) => a2 + b, 0), laneChanged: laneN, laneMax, laneSum, offLaneChanged: offN, offLaneMax: offMax, offLaneHash: offH, errs: o.errs.filter((e) => /^pageerror/.test(e)), sniff: await H.sniff(o.page) };
      await o.page.close(); console.log('laneAlpha', la, JSON.stringify(out.cases['laneAlpha=' + la]).slice(0, 330));
    }
  } finally { if (br) await br.close(); H.stopServer(); }
  fs.writeFileSync(__dirname + '/../vv-lane.json', JSON.stringify(out, null, 1));
})().catch((e) => { console.error('FATAL', e); H.stopServer(); process.exit(1); });
