/* G2: Space on the focused SOUND switch, real keyboard. Real clock.
 * TAG=new|old node g2.mjs  -> ../data/<TAG>/g2.json. Cases per page (def, env), desktop 1280x720 and phone 390x844:
 *  sw   : Tab until #sfxbtn has focus, then Space -> sound must toggle, round must not start (startRound calls 0, phase unchanged)
 *  body : focus on body, Space -> a round starts (as BASE)
 *  bd   : first Tab stop (#bet-down), Space -> compared against BASE (5492, run with TAG=base) */
import { launch, open, save, sleep } from './lib4d.mjs';
const TAG = process.env.TAG || 'new', BASE = TAG === 'base';
const st = (p) => p.evaluate(() => { const S = window.SwoobahXLSfx, e = document.getElementById('sfxbtn'), P = SwoobahXLPlay;
  return { on: S ? S.on() : null, aria: e ? e.getAttribute('aria-pressed') : null, ph: P.roundState().phase.kind, run: !!P.roundRunning(), sr: window.__sr | 0,
    bal: document.getElementById('hud-balance').textContent, bet: document.getElementById('bet-amt').textContent, act: document.activeElement ? (document.activeElement.id || document.activeElement.tagName) : null }; });
const spy = (p) => p.evaluate(() => { const P = SwoobahXLPlay, g = P.startRound; try { P.startRound = function () { window.__sr = (window.__sr | 0) + 1; return g.apply(this, arguments); }; } catch (e) {} window.__spy = P.startRound !== g; });
const R = {};
for (const env of [false, true]) for (const vp of ['d1280', 'p390']) {
  const k = (env ? 'env' : 'def') + '_' + vp, c = R[k] = {};
  if (!BASE) { // sw
    const b = await launch(); const p = await open(b, { env, vp }); await p.waitForFunction('!document.getElementById("sfxbtn").hidden'); await spy(p);
    const tabs = []; for (let i = 0; i < 12; i++) { await p.keyboard.press('Tab'); const a = await p.evaluate(() => document.activeElement.id || document.activeElement.tagName); tabs.push(a); if (a === 'sfxbtn') break; }
    const s0 = await st(p); await p.keyboard.press('Space'); await sleep(600); const s1 = await st(p);
    await p.keyboard.press('Space'); await sleep(600); const s2 = await st(p);
    c.sw = { tabs, spy: await p.evaluate(() => window.__spy), s0, s1, s2, pass: s0.act === 'sfxbtn' && s1.on === !s0.on && s1.aria === String(!s0.on) && s2.on === s0.on && s1.sr === 0 && s2.sr === 0 && s1.ph === s0.ph && s2.ph === s0.ph && s1.bal === s0.bal, pe: p.__errs };
    await b.close(); }
  for (const kind of ['body', 'bd']) {
    const b = await launch(); const p = await open(b, { env, vp, ...(BASE ? { port: 5492 } : {}) }); await sleep(300); await spy(p);
    if (kind === 'bd') await p.keyboard.press('Tab');
    const s0 = await st(p); await p.keyboard.press('Space'); await sleep(600); const s1 = await st(p);
    c[kind] = { s0, s1, started: s1.sr > 0 || s1.ph !== s0.ph, pe: p.__errs };
    await b.close(); }
  console.log(k, JSON.stringify({ sw: c.sw && { pass: c.sw.pass, tabs: c.sw.tabs.length, before: [c.sw.s0.on, c.sw.s0.ph, c.sw.s0.sr], after1: [c.sw.s1.on, c.sw.s1.aria, c.sw.s1.ph, c.sw.s1.sr, c.sw.s1.bal], after2: [c.sw.s2.on, c.sw.s2.ph, c.sw.s2.sr] },
    body: [c.body.s0.act, c.body.s0.ph, '->', c.body.s1.ph, 'startRound', c.body.s1.sr, 'started', c.body.started], bd: [c.bd.s0.act, c.bd.s0.ph, '->', c.bd.s1.ph, 'startRound', c.bd.s1.sr, 'bet', c.bd.s0.bet, '->', c.bd.s1.bet, 'started', c.bd.started] }));
}
save('g2.json', R);
