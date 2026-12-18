/* verifier r2 · strike + catch coverage by ablation of the 128x128 blits. node cov.mjs <def|env> <pre1|pre2|new> <desk|phone> */
import fs from 'fs';
import { launch, openPage, URLS, HERE } from './lib-r3.mjs';
import { INSTALL } from './meas.mjs';
const [uk, which, vk, thrArg] = process.argv.slice(2);
const THR = Number(thrArg || 60);
const mobile = vk === 'phone';
const b = await launch();
const out = { uk, which, vk, strike: [], warden: [] };
try {
  const p = await openPage(b, { url: URLS[uk], vw: mobile ? 390 : 1600, vh: mobile ? 844 : 900, dpr: 2, which, mobile, seed: true });
  await p.evaluate(INSTALL);
  const res = await p.evaluate((THR) => {
    const P = SwoobahXLPlay, pl = P.__play(), M = __M, V = __V;
    const R = { strike: [], warden: [] };
    const mask = (A, B, thr) => { const m = new Uint8Array(A.w * A.h); for (let q = 0; q < A.w * A.h; q++) { const k = q * 4; const d = Math.abs(A.d[k] - B.d[k]) + Math.abs(A.d[k + 1] - B.d[k + 1]) + Math.abs(A.d[k + 2] - B.d[k + 2]); if (d > thr) m[q] = 1; } return m; };
    const cover = (L, tset, aset, pos, s, rad) => {
      const x0 = pos[0] - rad * s, y0 = pos[1] - 5.6 * s, W = Math.round(2 * rad * s), H = Math.round(7.6 * s);
      const gw = (set) => { V.skipSet = set ? new Set(set) : null; V.n = 0; M.paint('full'); V.skipSet = null; return M.grab(x0, y0, W, H); };
      const Fnoa = gw(aset), Fnone = gw(tset.concat(aset)), Fonly = gw(tset);
      const Tm = mask(Fnoa, Fnone, THR), Am = mask(Fonly, Fnone, THR);
      let inter = 0, tn = 0, an = 0, top = 1e9, bot = -1e9;
      for (let q = 0; q < Tm.length; q++) { if (Tm[q]) tn++; if (Am[q]) { an++; } if (Tm[q] && Am[q]) inter++; }
      return { tn, an, cov: tn ? +(inter / tn).toFixed(3) : null, aOnT: an ? +(inter / an).toFixed(3) : null };
    };
    const thiefSet = (L, pos, s) => { const t = []; L.forEach((e, i) => { const cx = e[0] + e[2] / 2, cy = e[1] + e[3] / 2; if (Math.abs(cx - pos[0]) < 0.3 * s && Math.abs(cy - (pos[1] - P.PLAYER_ART_LIFT_CELLS * s)) < 0.35 * s && Math.abs(e[2] - 3.3 * s) < 0.4 * s) t.push(i); }); return t; };
    /* ---- ghost strike ---- */
    P.__ghostsVisible(true);
    const runs = [[13, 13], [28, 23], [40, 12], [13, 2], [28, 3], [13, 26]];
    for (const [c, r] of runs) for (let gi = 0; gi < 4; gi++) {
      pl.tik = null; pl.hunter = null; pl.hitAtMs = -1e9; P.__placeAt(c, r); P.update(8);
      for (let i = 0; i < 20; i++) P.update(8);
      pl.tik = { ghost: gi, atMs: pl.clockMs, strikeAtMs: null };
      let st = 0; while (pl.tik && pl.tik.strikeAtMs === null && st < 2500) { P.update(8); st++; }
      if (!pl.tik || pl.tik.strikeAtMs === null) { R.strike.push({ c, r, gi, err: 'no strike' }); continue; }
      let el = 0;
      for (const w of [0, 24, 48, 88, 136]) {
        while (el < w) { P.update(8); el += 8; }
        if (!pl.tik) break;
        const pos = P.__pos(), s = P.__cellPx(pl.col, pl.row);
        V.log = []; V.n = 0; M.paint('full'); const L = V.log.slice(); V.log = null;
        const tset = thiefSet(L, pos, s), gm = L.length - 1;
        if (!tset.length || tset.includes(gm)) { R.strike.push({ c, r, gi, at: w, err: 'ids', n: L.length, tset }); continue; }
        const gs = P.__ghostScreen(gi);
        R.strike.push({ c, r, gi, at: w, dir: gs.dir, ...cover(L, tset, [gm], pos, s, 3.4) });
      }
      while (pl.tik && el < 300) { P.update(8); el += 8; }
    }
    /* ---- warden ---- */
    P.__ghostsVisible(false);
    const cells = [[28, 23], [13, 13], [40, 12], [13, 2], [28, 5], [13, 26], [50, 19]];
    for (const [c, r] of []) for (const dot of [137, 11, 233]) for (const script of ['A', 'B']) {
      for (let n = 0; n < 4000 && (pl.hunter || pl.tik); n++) P.update(8);
      pl.hunter = null; pl.tik = null; pl.hitAtMs = -1e9; pl.banner = '';
      P.__placeAt(c, r); P.update(8);
      try { P.__forceBuster(false, dot, script); } catch (e) { R.warden.push({ c, r, dot, script, err: String(e).slice(0, 80) }); continue; }
      let stg = '', since = 0; const done = {}; const want = { lunge: [16, 32, 56, 96], caught: [0, 96, 400] };
      for (let i = 0; i < 1500; i++) {
        P.update(8); const h = P.__hunter(); if (!h) break;
        if (h.stage !== stg) { stg = h.stage; since = 0; } else since += 8;
        const ws = want[stg]; if (!ws) continue;
        for (const t of ws) {
          const key = stg + t; if (done[key] || since < t) continue; done[key] = 1;
          const pos = P.__pos(), s = P.__cellPx(pl.col, pl.row);
          V.log = []; V.n = 0; M.paint('full'); const L = V.log.slice(); V.log = null;
          const tset = thiefSet(L, pos, s), hset = []; L.forEach((e, ii) => { if (!tset.includes(ii)) hset.push(ii); });
          if (!tset.length || !hset.length) { R.warden.push({ c, r, dot, script, stage: stg, t, err: 'ids', n: L.length }); continue; }
          R.warden.push({ c, r, dot, script, stage: stg, t, facing: P.__hunterFacing(), ...cover(L, tset, hset, pos, s, 3.8) });
        }
      }
      pl.hunter = null;
    }
    return R;
  }, THR);
  Object.assign(out, res);
  const sum = (a, key) => { const v = a.filter((x) => !x.err && x[key] != null).map((x) => x[key]); return v.length ? { n: v.length, min: Math.min(...v), max: Math.max(...v) } : null; };
  console.log(uk, which, vk, 'STRIKE all', JSON.stringify(sum(out.strike, 'cov')), 'errs', out.strike.filter((x) => x.err).length);
  for (const at of [0, 24, 48, 88, 136]) console.log('  strike at', at, JSON.stringify(sum(out.strike.filter((x) => x.at === at), 'cov')));
  console.log(uk, which, vk, 'WARDEN all', JSON.stringify(sum(out.warden, 'cov')), 'errs', out.warden.filter((x) => x.err).length);
  for (const f of ['U', 'D', 'L', 'R']) console.log('  warden facing', f, JSON.stringify(sum(out.warden.filter((x) => x.facing === f), 'cov')), 'lunge16', JSON.stringify(sum(out.warden.filter((x) => x.facing === f && x.stage === 'lunge' && x.t === 16), 'cov')), 'caught', JSON.stringify(sum(out.warden.filter((x) => x.facing === f && x.stage === 'caught'), 'cov')));
  console.log('pageerrors', JSON.stringify(p.__errs));
  await p.close();
} finally { await b.close(); fs.writeFileSync(HERE + `cov-${uk}-${which}-${vk}-t${THR}.json`, JSON.stringify(out)); }
