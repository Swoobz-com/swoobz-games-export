/* D2: preference persistence, aria-pressed, blocked localStorage, Function.length. Real clock, real input. node d2.mjs -> ../data/d2.json */
import { launch, open, realClick, save, sleep, nonFav } from './lib4f.mjs';
const R = {};
const st = (p) => p.evaluate(() => { const e = document.getElementById('sfxbtn'); let ls = 'n/a'; try { ls = localStorage.getItem('swoobah.sfx'); } catch (x) { ls = 'THROWS'; }
  return { on: SwoobahXLSfx.on(), aria: e.getAttribute('aria-pressed'), hidden: e.hidden, ls, match: String(SwoobahXLSfx.on()) === e.getAttribute('aria-pressed') }; });
const ready = async (p) => { await p.waitForFunction('window.SwoobahXLSfx&&!document.getElementById("sfxbtn").hidden', { timeout: 60000 }); await sleep(200); };
for (const env of [false, true]) {
  const E = env ? 'env' : 'def';
  for (const how of ['click', 'keyN']) {
    const b = await launch(); const p = await open(b, { env, vp: 'd1280' }); await ready(p);
    const tog = async () => { if (how === 'click') await realClick(p, '#sfxbtn'); else await p.keyboard.press('n'); await sleep(250); };
    const s0 = await st(p); await tog(); const s1 = await st(p);
    await p.reload({ waitUntil: 'networkidle0' }); await ready(p); const s2 = await st(p);
    await tog(); const s3 = await st(p);
    await p.reload({ waitUntil: 'networkidle0' }); await ready(p); const s4 = await st(p);
    R[`persist_${how}_${E}`] = { fresh: s0, off: s1, offAfterReload: s2, on: s3, onAfterReload: s4, errs: nonFav(p.__msgs), pe: p.__errs }; await b.close();
  }
  for (const blk of ['methods', 'accessor']) {
    const b = await launch(); const p = await open(b, { env, vp: 'd1280', block: blk }); await ready(p);
    const thrown = await p.evaluate(() => { try { localStorage.getItem('x'); return false; } catch (e) { return String(e.name); } });
    const s0 = await st(p); await realClick(p, '#sfxbtn'); await sleep(250); const s1 = await st(p); await p.keyboard.press('n'); await sleep(250); const s2 = await st(p); await p.keyboard.press('n'); await sleep(250);
    await p.reload({ waitUntil: 'networkidle0' }); await ready(p); const s3 = await st(p);
    R[`blocked_${blk}_${E}`] = { storageThrows: thrown, fresh: s0, afterClickOff: s1, afterNOn: s2, afterToggleOffThenReload: s3, errs: nonFav(p.__msgs), pe: p.__errs, allMsgs: p.__msgs.length }; await b.close();
  }
}
{ const b = await launch(); const p = await open(b, { env: false, vp: 'd1280' }); await ready(p);
  R.lengths = await p.evaluate(() => { const S = SwoobahXLSfx, ks = Object.keys(S).filter((k) => /^play/.test(k)); return { keys: ks, n: ks.length, lens: ks.map((k) => S[k].length), allZero: ks.every((k) => S[k].length === 0), nonPlayKeys: Object.keys(S).filter((k) => !/^play/.test(k)).map((k) => k + ':' + S[k].length) }; }); await b.close(); }
save('d2.json', R);
for (const [k, v] of Object.entries(R)) console.log(k, JSON.stringify(v).slice(0, 900));
