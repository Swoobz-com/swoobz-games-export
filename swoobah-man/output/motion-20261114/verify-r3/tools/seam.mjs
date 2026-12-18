// node seam.mjs <desktop|phone> <env|def> <rounds> [tag]   -- plays rounds on the merged build with REAL exports, logs every frame.
import { launch, open, rect, sleep, VP, OUT } from './lib3.mjs';
import crypto from 'node:crypto';
import fs from 'node:fs';
const [dev, pg, NR = '4', tagIn] = process.argv.slice(2);
const N = +NR, env = pg === 'env', phone = dev === 'phone', tag = tagIn || (dev + '-' + pg);
const b = await launch(); const p = await open(b, { ...VP[dev], env });
for (let i = 0; i < 6; i++) await p.evaluate(() => window.__frame2());
const goClip = await rect(p, '#go', 4);
const hash = async () => crypto.createHash('md5').update(await p.screenshot({ clip: goClip, captureBeyondViewport: false })).digest('hex').slice(0, 10);
const rows = []; let rid = 0, mode = 'eat', method = 'click';
let sinceEvent = 99, prevS = null;
async function frame() {
  const s = await p.evaluate(() => window.__frame2());
  const interesting = s.hs !== '' || s.bb || s.ph === 'settled' || sinceEvent < 45;
  if (prevS && (prevS.t !== s.t || prevS.d !== s.d || prevS.ban !== s.ban || prevS.hs !== s.hs || prevS.bb !== s.bb || prevS.ph !== s.ph)) sinceEvent = 0; else sinceEvent++;
  s.rid = rid; s.k = rows.length;
  if (interesting || rows.length % 8 === 0) s.px = await hash();
  rows.push(s); prevS = s; return s;
}
async function press() {
  const bb = await (await p.$('#go')).boundingBox(); const x = bb.x + bb.width / 2, y = bb.y + bb.height / 2;
  if (method === 'space') await p.keyboard.press('Space'); else if (phone) await p.touchscreen.tap(x, y); else await p.mouse.click(x, y);
}
const log = { tag, rounds: [], errs: null };
const MODES = ['eat', 'cash', 'eat', 'cash', 'eat', 'eat', 'cash', 'eat'];
const SEEDS = [2, 8, 20, 23, 34, 40, 39, 11, 4, 5, 6, 7], seedOff = +(process.env.SEEDOFF || 0);
await p.evaluate(() => {
  const R = window.SwoobahXLRound, P = window.SwoobahXLPlay; let next = null;
  const sb = (n) => { const s = new Uint8Array(32); s[31] = n & 255; s[30] = (n >> 8) & 255; return s; };
  const o = crypto.getRandomValues.bind(crypto);
  crypto.getRandomValues = (arr) => { if (next !== null && arr.length === 32) { arr.set(sb(next)); next = null; return arr; } return o(arr); };
  window.__seedNext = (n) => { next = n; R.setFakeBusts(P.roundState(), true); };
});

for (let r = 0; r < N; r++) {
  rid = r; mode = MODES[r % MODES.length]; method = r % 2 === 0 ? 'click' : 'space';
  const seed = mode === 'eat' ? 2 : [8, 23, 34][((r >> 1) + seedOff) % 3];
  await p.evaluate((m, sd) => { window.__bot.mode = m; window.__bot.cashAfterDots = 0; window.__seedNext(sd); }, mode, seed);
  const before = await p.evaluate(() => window.__s2());
  const k0 = rows.length;
  await press(); await sleep(60);
  const info = { r, mode, method, seed, startState: before, kStart: k0, events: [] };
  let st = await frame(); let settledAt = -1; const sawH = new Set(); let prevMeter = st.m;
  info.afterPress = { ph: st.ph, run: st.run, t: st.t, d: st.d, bb: st.bb };
  for (let i = 0; i < 9000; i++) {
    st = await frame();
    if (st.hs) sawH.add(st.hs);
    if (st.run && st.m !== prevMeter) { const a = parseFloat(prevMeter), c = parseFloat(st.m); if (c < a) info.events.push(['strike', st.k, prevMeter, st.m]); prevMeter = st.m; }
    if (st.ph === 'settled') { if (settledAt < 0) settledAt = i; if (i - settledAt > 90) break; }
  }
  info.kEnd = rows.length; info.stages = [...sawH]; info.final = { ph: st.ph, ban: st.ban, t: st.t, d: st.d };
  log.rounds.push(info);
  console.log(JSON.stringify({ r, mode, method, stages: info.stages, strikes: info.events.length, ban: st.ban, goTxt: st.t, goDis: st.d, frames: info.kEnd - k0 }));
  await sleep(20);
}
log.errs = p.__errs; log.nonlocal = p.__reqs.filter((u) => !u.startsWith('http://127.0.0.1:' + (process.env.PORT || 5881)) && !u.startsWith('data:') && !u.startsWith('blob:'));
fs.writeFileSync(OUT + 'data/seam-' + tag + '.json', JSON.stringify({ log, rows }));
console.log('errs', JSON.stringify(p.__errs), 'frames', rows.length, 'nonlocal', JSON.stringify(log.nonlocal));
await b.close();
