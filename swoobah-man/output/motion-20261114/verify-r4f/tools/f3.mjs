/* F3: Space on the focused SOUND switch (real keyboard, real clock). node f3.mjs -> ../data/f3.json
 * variants: new (5494), old (5494 /old/ = before-files), base (5496, has no switch). per page x (desktop 1280, phone 390). */
import { launch, open, save, sleep } from './lib4f.mjs';
const st = (p) => p.evaluate(() => { const S = window.SwoobahXLSfx, e = document.getElementById('sfxbtn'), P = SwoobahXLPlay, a = document.activeElement;
  return { on: S ? S.on() : null, aria: e ? e.getAttribute('aria-pressed') : null, ph: P.roundState().phase.kind, sr: window.__sr | 0,
    bal: document.getElementById('hud-balance').textContent, bet: document.getElementById('bet-amt').textContent, act: a ? (a.id || a.tagName) : null }; });
const spy = (p) => p.evaluate(() => { const P = SwoobahXLPlay, g = P.startRound; try { P.startRound = function () { window.__sr = (window.__sr | 0) + 1; return g.apply(this, arguments); }; } catch (e) {} window.__spy = P.startRound !== g; });
const tabTo = async (p, id, max = 10) => { const t = []; for (let i = 0; i < max; i++) { await p.keyboard.press('Tab'); const a = await p.evaluate(() => document.activeElement.id || document.activeElement.tagName); t.push(a); if (a === id) break; } return t; };
const R = {};
const VAR = { new: { port: 5494, pre: '' }, old: { port: 5494, pre: '/old' }, base: { port: 5496, pre: '' } };
for (const env of [false, true]) for (const vp of ['d1280', 'p390']) for (const v of ['new', 'old', 'base']) {
  const k = `${v}_${env ? 'env' : 'def'}_${vp}`, c = R[k] = {}, o = { env, vp, port: VAR[v].port, pre: VAR[v].pre };
  const fresh = async () => { const b = await launch(); const p = await open(b, o); await sleep(300); await spy(p); return [b, p]; };
  if (v !== 'base') {
    /* sw: Tab to the switch, Space, Space; then Enter; then key N */
    const [b, p] = await fresh(); await p.waitForFunction('!document.getElementById("sfxbtn").hidden');
    const tabs = await tabTo(p, 'sfxbtn'); const s0 = await st(p);
    await p.keyboard.press('Space'); await sleep(600); const s1 = await st(p);
    await p.keyboard.press('Space'); await sleep(600); const s2 = await st(p);
    await p.keyboard.press('Enter'); await sleep(400); const s3 = await st(p);
    await p.keyboard.press('n'); await sleep(400); const s4 = await st(p);
    c.sw = { tabs, s0, s1, s2, s3, s4, pe: p.__errs,
      spaceToggles: s1.on === !s0.on && s1.aria === String(!s0.on) && s2.on === s0.on, noRound: s1.sr === 0 && s2.sr === 0 && s1.ph === s0.ph && s2.ph === s0.ph, balSame: s1.bal === s0.bal && s2.bal === s0.bal,
      enterToggles: s3.on === !s2.on, nToggles: s4.on === !s3.on && s4.ph === s0.ph && s4.sr === 0 };
    await b.close();
  }
  for (const kind of ['body', 'bd', 'go']) {
    const [b, p] = await fresh();
    let tabs = [];
    if (kind === 'bd') { await p.keyboard.press('Tab'); tabs = ['first']; }
    if (kind === 'go') tabs = await tabTo(p, 'go');
    const s0 = await st(p); await p.keyboard.press('Space'); await sleep(700); const s1 = await st(p);
    c[kind] = { tabs, s0, s1, started: s1.sr > 0 || s1.ph !== s0.ph, pe: p.__errs };
    await b.close();
  }
  const f = (s) => [s.act, s.ph, s.bet, s.bal, 'sr', s.sr];
  console.log(k, JSON.stringify({ sw: c.sw && { toggles: c.sw.spaceToggles, noRound: c.sw.noRound, balSame: c.sw.balSame, enter: c.sw.enterToggles, n: c.sw.nToggles, tabs: c.sw.tabs.length, s0: f(c.sw.s0), s1: [c.sw.s1.on, c.sw.s1.aria, ...f(c.sw.s1)] },
    body: [f(c.body.s0), '->', f(c.body.s1), c.body.started], bd: [f(c.bd.s0), '->', f(c.bd.s1), c.bd.started], go: [f(c.go.s0), '->', f(c.go.s1), c.go.started] }));
}
save('f3.json', R);
