/* G2: a held N (real CDP keydown twice; puppeteer marks the second one repeat=true) toggles sound once.
 * Also records aria-pressed and the stored preference after scripted N / scripted click (G1: scripted changes nothing).
 * variants new (CA), old (/old/ control). node g2.mjs -> ../data/g2.json */
import { launch, open, save, sleep } from './lib4f.mjs';
const st = (p) => p.evaluate(() => ({ on: SwoobahXLSfx.on(), aria: document.getElementById('sfxbtn').getAttribute('aria-pressed'),
  stored: (() => { try { return localStorage.getItem('swoobah.sfx'); } catch (e) { return 'ERR'; } })(), made: __ac.n, rep: window.__rep.slice() }));
const R = {};
for (const v of ['new', 'old']) for (const env of [false, true]) {
  const k = `${v}_${env ? 'env' : 'def'}`, c = R[k] = {};
  { const b = await launch(); const p = await open(b, { env, vp: 'd1280', pre: v === 'old' ? '/old' : '',
      init: 'window.__rep=[];window.addEventListener("keydown",function(e){if(e.key==="n")__rep.push([e.isTrusted,e.repeat]);},true);' });
    await sleep(300); c.s0 = await st(p);
    await p.keyboard.down('n'); await sleep(200); c.s1 = await st(p);
    await p.keyboard.down('n'); await sleep(200); c.s2 = await st(p);
    await p.keyboard.down('n'); await sleep(200); c.s3 = await st(p);
    await p.keyboard.up('n'); await sleep(200); c.s4 = await st(p);
    c.toggledOnce = c.s1.on === !c.s0.on && c.s3.on === c.s1.on && c.s4.on === c.s1.on;
    c.pe = p.__errs; await b.close(); }
  { const b = await launch(); const p = await open(b, { env, vp: 'd1280', pre: v === 'old' ? '/old' : '', init: 'window.__rep=[];' });
    await sleep(300); const a0 = await st(p);
    await p.evaluate(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'n', bubbles: true })); document.getElementById('sfxbtn').click(); document.getElementById('sfxbtn').click(); });
    await sleep(300); const a1 = await st(p);
    c.scripted = { a0, a1, unchanged: a0.on === a1.on && a0.aria === a1.aria && a0.stored === a1.stored && a1.made === 0 }; await b.close(); }
  console.log(k, JSON.stringify({ held: [c.s0, c.s1, c.s2, c.s3, c.s4].map((s) => [s.on, s.aria, s.stored, s.made]), events: c.s4.rep, toggledOnce: c.toggledOnce,
    scripted: [[c.scripted.a0.on, c.scripted.a0.aria, c.scripted.a0.stored, c.scripted.a0.made], [c.scripted.a1.on, c.scripted.a1.aria, c.scripted.a1.stored, c.scripted.a1.made]], scriptedUnchanged: c.scripted.unchanged, pe: c.pe.length }));
}
save('g2.json', R);
