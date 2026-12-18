// real-time (real rAF, real timers) round play: node live.mjs <desktop|phone> <def|env> <port> <rounds> <tag>
// Records every DOM change of #go + a poll of the game state; presses by click and SPACE; measures click -> commit latency.
import { launch, open, sleep, VP, OUT } from './lib3.mjs';
import fs from 'node:fs';
const [dev, pg, port, NR, tag] = process.argv.slice(2);
const env = pg === 'env', phone = dev === 'phone';
const b = await launch(); const p = await open(b, { ...VP[dev], env, manual: false, port: +port });
await p.evaluate(() => {
  const P = window.SwoobahXLPlay, R = window.SwoobahXLRound, go = document.getElementById('go');
  let next = null; const o = crypto.getRandomValues.bind(crypto);
  const sb = (n) => { const s = new Uint8Array(32); s[31] = n & 255; s[30] = (n >> 8) & 255; return s; };
  crypto.getRandomValues = (a) => { if (next !== null && a.length === 32) { a.set(sb(next)); next = null; return a; } return o(a); };
  window.__seedNext = (n) => { next = n; R.setFakeBusts(P.roundState(), true); };
  const rec = window.__rec = [];
  const st = () => { const pl = P.__play(); return [Math.round(performance.now() * 10) / 10, P.roundState().phase.kind, pl.hunter ? pl.hunter.stage : '', typeof P.hunterBusy === 'function' ? P.hunterBusy() : null, typeof P.breathBusy === 'function' ? P.breathBusy() : null, go.textContent, go.disabled ? 1 : 0, document.getElementById('banner').textContent]; };
  new MutationObserver(() => rec.push(['m'].concat(st()))).observe(go, { attributes: true, childList: true, characterData: true, subtree: true });
  new MutationObserver(() => rec.push(['b'].concat(st()))).observe(document.getElementById('banner'), { childList: true, characterData: true, subtree: true });
  const mc = new MessageChannel(); let polling = false, last = '';
  mc.port1.onmessage = () => { const s = st(), k = s.slice(1).join('|'); if (k !== last) { last = k; rec.push(['p'].concat(s)); } if (polling) mc.port2.postMessage(0); };
  window.__poll = (on) => { polling = on; if (on) mc.port2.postMessage(0); };
  window.__tick = setInterval(() => window.__bot.decide(), 16);
});
await p.evaluate(() => window.__poll(true));
const out = { tag, dev, pg, port, rounds: [], errs: null };
const press = async (method) => {
  await p.evaluate(() => { const P = window.SwoobahXLPlay; window.__lat = { t0: performance.now(), commit: null }; const mc = new MessageChannel(); mc.port1.onmessage = () => { if (P.roundRunning() && window.__lat.commit === null) window.__lat.commit = performance.now(); else if (performance.now() - window.__lat.t0 < 800) mc.port2.postMessage(0); }; mc.port2.postMessage(0); });
  const bb = await (await p.$('#go')).boundingBox();
  if (method === 'space') await p.keyboard.press('Space'); else if (phone) await p.touchscreen.tap(bb.x + bb.width / 2, bb.y + bb.height / 2); else await p.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2);
};
const MODES = ['eat', 'cash', 'eat', 'cash', 'eat'], SEEDS = [2, 8, 2, 23, 2];
for (let r = 0; r < +NR; r++) {
  const method = r % 2 === 0 ? 'click' : 'space';
  await p.evaluate((m, sd) => { window.__bot.mode = m; window.__bot.cashAfterDots = 0; window.__seedNext(sd); window.__rec.length = 0; }, MODES[r], SEEDS[r]);
  const pre = await p.evaluate(() => [document.getElementById('go').textContent, document.getElementById('go').disabled]);
  await press(method);
  const t0 = Date.now(); let ph = '', settledT = 0;
  while (Date.now() - t0 < 260000) {
    await sleep(250);
    const s = await p.evaluate(() => { const P = window.SwoobahXLPlay, h = P.__play().hunter; return [P.roundState().phase.kind, h ? h.stage : '']; });
    if (s[0] === 'settled' && s[1] !== 'approach' && s[1] !== 'search' && s[1] !== 'approach2' && s[1] !== 'lunge' && s[1] !== 'withdraw') { if (!settledT) settledT = Date.now(); if (Date.now() - settledT > 2500) break; }
  }
  const lat = await p.evaluate(() => window.__lat);
  const rec = await p.evaluate(() => window.__rec.splice(0));
  out.rounds.push({ r, method, mode: MODES[r], seed: SEEDS[r], pre, lat, rec });
  console.log(JSON.stringify({ r, method, mode: MODES[r], pre, lat: lat && lat.commit ? Math.round((lat.commit - lat.t0) * 10) / 10 : null, recs: rec.length, wallS: Math.round((Date.now() - t0) / 1000) }));
}
out.errs = p.__errs; fs.writeFileSync(OUT + 'data/live-' + tag + '.json', JSON.stringify(out));
console.log('errs', JSON.stringify(p.__errs)); await b.close();
