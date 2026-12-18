/* verotty M1c (copy of M1b): F3 ruling. Reduced motion since load; per lantern window (outside zone 1's box + 100): HEAD paint (envSet old) vs env paint (envSet new) at pins; windows are counted only when HEAD actually painted its lantern there. */
const H = require('./vv-page.cjs'); const fs = require('fs');
(async () => {
  await H.startServer(); let br; const out = { md5: require('./vv-vm.cjs').MD5, vps: {} };
  try {
    br = await H.launch();
    for (const vp of ['desktop', 'phone']) {
      const o = await H.open(br, vp, '?env=new', Object.assign({ rm: true }, process.env.VVARM === 'v6' ? { engine: fs.readFileSync(require('path').join(__dirname, '..', '..', '..', 'zone1/engine/source-snapshot/envworld.v6-9ddd9ab0.js'), 'utf8'), z1man: fs.readFileSync(require('path').join(__dirname, '..', '..', '..', 'm1/verify-verotty/baseline/manifest.v6.json'), 'utf8'), index: null } : {})); await H.settle(o.page, vp);
      const info = await o.page.evaluate(() => { const B = window.SwoobahBoardXL; return B.LANTERNS.map((L, i) => ({ i, x: L.x, y: L.y, g: L.g })); });
      const box = [1790, 56, 2440, 950], M = 100; const wins = {}, inZone = {}; info.forEach((L) => { const r = L.g * 1.25; wins['L' + L.i] = [L.x - r, L.y - r, 2 * r, 2 * r]; inZone['L' + L.i] = L.x + r > box[0] - M && L.x - r < box[2] + M && L.y + r > box[1] - M && L.y - r < box[3] + M; });
      const setMode = async (m, T) => { await o.page.evaluate((m, T) => { window.__envSet(m); if (T !== undefined && m === 'new') window.__envPin(T); window.pinDrift(1234); }, m, T); await H.sleep(250); await o.page.evaluate('window.pinDrift(1234)'); await H.sleep(120); };
      await setMode('old'); const early = await H.grab(o.page, wins);
      let late = null, stable = 0, tries = 0, prev = null;
      while (tries++ < 40 && stable < 2) { await H.sleep(350); await setMode('old'); const g = await H.grab(o.page, wins); if (prev && Object.keys(wins).every((k) => H.diff(g[k], prev[k]).px === 0)) stable++; else stable = 0; prev = g; late = g; }
      const sig = {}; Object.keys(wins).forEach((k) => { sig[k] = H.diff(early[k], late[k]).max; });
      out.vps[vp] = { lanterns: info.length, outsideZone: Object.keys(inZone).filter((k) => !inZone[k]).length, headReadyAfterTries: tries, rows: [] };
      for (const T of [1000, 5000, 9000, 14321]) {
        await setMode('new', T); const nw = await H.grab(o.page, wins); await setMode('old'); const old = await H.grab(o.page, wins);
        let measured = 0, unlit = 0, worst = 0, px = 0; Object.keys(wins).forEach((k) => { if (inZone[k]) return; if (!(sig[k] > 0)) { unlit++; return; } measured++; const d = H.diff(nw[k], old[k]); if (d.max > worst) worst = d.max; px += d.px; });
        out.vps[vp].rows.push({ T, measuredWindows: measured, unlitOrOffscreen: unlit, worstLevels: worst, changedPx: px }); console.log(vp, T, JSON.stringify(out.vps[vp].rows.slice(-1)[0]));
      }
      out.vps[vp].errs = o.errs.filter((e) => /^pageerror/.test(e)); await o.page.close();
    }
  } finally { if (br) await br.close(); H.stopServer(); }
  fs.writeFileSync(__dirname + '/../vv-f3' + (process.env.VVARM || '') + '.json', JSON.stringify(out, null, 1));
})().catch((e) => { console.error('FATAL', e); H.stopServer(); process.exit(1); });
