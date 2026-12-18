/* S46 r2 · warden catch coverage (sprite alpha), swept over many forced Busters so every approach
 * FACING shows up in every version (the forced path differs page load to page load, so a single run
 * cannot compare facing with facing).   node cov-warden.mjs -> cov-warden.json */
import fs from 'fs';
import { launch, URLS, HERE } from './lib2.mjs';
import { open, KIT } from './kit2.mjs';
const b = await launch();
const all = [];
try {
  for (const uk of ['def', 'env']) for (const ver of ['R0', 'R2']) {
    const p = await open(b, URLS[uk], ver);
    await p.evaluate(KIT);
    const res = await p.evaluate(() => {
      const P = SwoobahXLPlay, pl = P.__play(), K = __K, out = [];
      const cells = [[28, 23], [13, 13], [40, 12], [13, 1], [13, 27], [28, 5], [6, 19], [50, 19]];
      for (const [c, r] of cells) for (const dot of [137, 11, 233, 51]) for (const script of ['A', 'B']) {
        for (let n = 0; n < 4000 && (pl.hunter || pl.tik); n++) P.update(8);
        pl.hunter = null; pl.tik = null; pl.hitAtMs = -1e9; pl.banner = '';
        P.__placeAt(c, r); P.update(8);
        try { P.__forceBuster(false, dot, script); } catch (e) { out.push({ c, r, dot, script, err: String(e) }); continue; }
        let stg = '', since = 0; const done = {}, want = { lunge: [16, 32, 56], caught: [0, 96, 400] };
        for (let i = 0; i < 1500; i++) {
          P.update(8);
          const h = P.__hunter(); if (!h) break;
          if (h.stage !== stg) { stg = h.stage; since = 0; } else since += 8;
          const ws = want[stg]; if (!ws) continue;
          for (const t of ws) {
            const key = stg + t; if (done[key] || since < t) continue; done[key] = 1;
            const L = K.rec(), tset = K.thiefSet(L), hset = [];
            L.forEach((e, ii) => { if (!tset.includes(ii)) hset.push(ii); });
            if (!tset.length || !hset.length) { out.push({ c, r, dot, script, stage: stg, t, err: 'ids' }); continue; }
            out.push({ c, r, dot, script, stage: stg, t, facing: P.__hunterFacing(), ...K.cover(L, tset, hset, 3.8) });
          }
        }
        pl.hunter = null;
      }
      return out;
    });
    all.push({ url: uk, ver, res });
    console.log(uk, ver, 'caps', res.filter((x) => !x.err).length, 'errs', res.filter((x) => x.err).length);
    await p.close();
  }
} finally { await b.close(); fs.writeFileSync(HERE + 'cov-warden.json', JSON.stringify(all, null, 1)); }
