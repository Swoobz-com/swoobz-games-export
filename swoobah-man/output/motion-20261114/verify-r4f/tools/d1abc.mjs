/* D1 a,b,c. node d1abc.mjs  -> ../data/d1abc.json. Real puppeteer input; virtual clock for the rounds. */
import { launch, open, LOOP, realClick, save, sleep, nonFav } from './lib4f.mjs';
const R = { a: {}, b: {}, c: {} };
/* stop 400 frames after the first settled frame (the warden/catch sequence runs on after settle) */
const LONG = "r.ph==='settled'&&(window.__s0=window.__s0||r.f)&&r.f-window.__s0>400";
const info = (p) => p.evaluate(() => ({ made: __ac.n, states: __ac.ctxs.map((c) => c.state), osc: __ac.osc, buf: __ac.buf, plays: __pl.map((e) => e[1]),
  on: SwoobahXLSfx.on(), pressed: document.getElementById('sfxbtn').getAttribute('aria-pressed'), hidden: document.getElementById('sfxbtn').hidden }));
async function round(p, seed, maxF = 2600) {   // seeded round started by a REAL click on PLAY
  await p.evaluate((s) => __seed(s), seed); await realClick(p, '#go');
  return p.evaluate(LOOP, maxF, "r.ph==='settled'&&r.f>0&&window.__sett=(window.__sett||r.f)&&r.f-window.__sett>120");
}
for (const env of [false, true]) {
  const E = env ? 'env' : 'def';
  // ---- a: no gesture ever. synthetic click on PLAY (untrusted, no pointerup/mousedown/keydown), full round driven by the bot
  { const b = await launch(); const p = await open(b, { virtual: true, env, vp: 'd1280' });
    const s0 = await info(p);
    await p.evaluate(() => { __seed(1); document.getElementById('go').click(); });
    const rows = await p.evaluate(LOOP, 2600, LONG);
    const s1 = await info(p);
    // control that can fail: one real gesture elsewhere must create exactly one running context
    await p.mouse.click(30, 30); await sleep(300); const s2 = await info(p);
    R.a[E] = { before: s0, afterRound: s1, frames: rows.length, lastPhase: rows[rows.length - 1][2], rises: rows.filter((r, i) => i && r[3] !== rows[i - 1][3]).length, controlAfterRealGesture: s2, errs: nonFav(p.__msgs), pe: p.__errs };
    await b.close(); }
  // ---- b: stored OFF, many real gestures (click elsewhere, key, PLAY by real click, SPACE), full round
  { const b = await launch(); const p = await open(b, { virtual: true, env, vp: 'd1280', stored: '0' });
    const s0 = await info(p);
    await p.mouse.click(40, 40); await p.keyboard.press('ArrowLeft'); await p.keyboard.press('x');
    const s1 = await info(p);
    await p.evaluate(() => __seed(1)); await realClick(p, '#go');
    const rows = await p.evaluate(LOOP, 2600, LONG);
    for (let i = 0; i < 3; i++) { await p.keyboard.press('Space'); await p.evaluate(LOOP, 30); }
    const s2 = await info(p);
    R.b[E] = { before: s0, afterGestures: s1, afterRound: s2, frames: rows.length, risesSeen: rows.filter((r, i) => i && r[3] !== rows[i - 1][3]).length, errs: nonFav(p.__msgs), pe: p.__errs };
    await b.close(); }
  // ---- b control: stored ON same flow: contexts and plays must appear
  { const b = await launch(); const p = await open(b, { virtual: true, env, vp: 'd1280', stored: '1' });
    await p.evaluate(() => __seed(1)); await realClick(p, '#go');
    const rows = await p.evaluate(LOOP, 2600, LONG);
    R.b['ctl_' + E] = { afterRound: await info(p), frames: rows.length }; await b.close(); }
  // ---- c: A click SOUND first (on->off), then on, then PLAY;  B key N first
  for (const how of ['click', 'keyN']) {
    const b = await launch(); const p = await open(b, { virtual: true, env, vp: 'd1280' });
    const x0 = await info(p);
    if (how === 'click') await realClick(p, '#sfxbtn'); else await p.keyboard.press('n');
    await sleep(300); const x1 = await info(p);
    if (how === 'click') await realClick(p, '#sfxbtn'); else await p.keyboard.press('n');
    await sleep(500); const x2 = await info(p);
    await p.evaluate(() => __seed(1)); await realClick(p, '#go'); await p.evaluate(LOOP, 12);
    const x3 = await info(p);
    R.c[how + '_' + E] = { start: x0, afterOff: x1, afterOn: x2, afterPlay: x3, errs: nonFav(p.__msgs), pe: p.__errs };
    await b.close();
  }
}
// c on the phone (tap), env page
{ const b = await launch(); const p = await open(b, { virtual: true, env: true, vp: 'p390' });
  const x0 = await info(p); await p.tap('#sfxbtn'); await sleep(300); const x1 = await info(p);
  await p.tap('#sfxbtn'); await sleep(500); const x2 = await info(p);
  await p.evaluate(() => __seed(1)); await p.tap('#go'); await p.evaluate(LOOP, 12); const x3 = await info(p);
  R.c.tap_phone_env = { start: x0, afterOff: x1, afterOn: x2, afterPlay: x3, errs: nonFav(p.__msgs), pe: p.__errs }; await b.close(); }
save('d1abc.json', R);
console.log(JSON.stringify(R, null, 1).slice(0, 6000));
