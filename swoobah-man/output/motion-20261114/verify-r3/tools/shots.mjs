// banner placement shots: node shots.mjs <desktop|phone> <def|env> [reduced]  -> frames/shots-<dev>-<pg>/
import { launch, open, sleep, VP, OUT } from './lib3.mjs';
import fs from 'node:fs';
const [dev, pg, rmf] = process.argv.slice(2);
const env = pg === 'env', phone = dev === 'phone';
const b = await launch(); const p = await open(b, { ...VP[dev], env, reduced: rmf === 'reduced' });
const D = OUT + 'frames/shots-' + dev + '-' + pg + (rmf ? '-rm' : '') + '/'; fs.mkdirSync(D, { recursive: true });
await p.evaluate(() => {
  const R = window.SwoobahXLRound, P = window.SwoobahXLPlay; let next = null; const o = crypto.getRandomValues.bind(crypto);
  const sb = (n) => { const s = new Uint8Array(32); s[31] = n & 255; s[30] = (n >> 8) & 255; return s; };
  crypto.getRandomValues = (a) => { if (next !== null && a.length === 32) { a.set(sb(next)); next = null; return a; } return o(a); };
  window.__seedNext = (n) => { next = n; R.setFakeBusts(P.roundState(), true); };
});
for (let i = 0; i < 6; i++) await p.evaluate(() => window.__frame2());
const shot = (n) => p.screenshot({ path: D + n + '.png' });
await shot('00-idle');
const start = async (mode, seed) => { await p.evaluate((m, s) => { window.__bot.mode = m; window.__bot.cashAfterDots = 0; window.__seedNext(s); }, mode, seed); const bb = await (await p.$('#go')).boundingBox(); await p.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2); await sleep(60); };
const done = new Set(); let st;
async function run(mode, seed, cap) {
  await start(mode, seed); let after = {};
  for (let i = 0; i < cap; i++) {
    st = await p.evaluate(() => window.__frame2());
    if (st.ban && !done.has(st.ban) ) { done.add(st.ban); after[st.ban] = 0; }
    for (const k of Object.keys(after)) { after[k]++; if (after[k] === 1 || after[k] === 4 || after[k] === 12 || after[k] === 40) await shot('b-' + k.replace(/[^A-Z]+/g, '_') + '-f' + after[k]); }
    if (st.ph === 'settled' && !st.hs && i > 200 && Object.values(after).every((v) => v > 41)) break;
  }
}
await run('cash', 8, 3000); await run('eat', 2, 9000);
console.log(JSON.stringify([...done]), 'errs', JSON.stringify(p.__errs.filter((e) => !/favicon/.test(e)))); await b.close();
