// Every existing control keeps its exact box (pre-r4b page vs this page), phone 390x844@2 and desktop 1600x900;
// the new switch is >= 44 x 44 on the phone and overlaps nothing; screenshots of on and off. node probe_layout.mjs
import { launch, open, sleep, save, OUT } from './lib.mjs';
const b = await launch();
const SEL = ['#bet-down', '#bet-up', '#go', '#helpbtn', '#pad .k.up', '#pad .k.lf', '#pad .k.rt', '#pad .k.dn', '#screen', '#bet-amt', '#hud-meter', '#hud-value', '#hud-balance', '#hud-dots', '#hud-rope', '.bet', '#pad', 'footer', '#stage', '.bet .legend'];
const boxes = async (p) => p.evaluate((SEL) => {
  const o = {};
  for (const s of [...SEL, '#sfxbtn']) { const e = document.querySelector(s); if (!e) { o[s] = null; continue; } const r = e.getBoundingClientRect(); o[s] = [r.x, r.y, r.width, r.height].map((v) => Math.round(v * 100) / 100); }
  return o;
}, SEL);
const res = {};
for (const [name, v] of [['desktop', { w: 1600, h: 900, dpr: 1, mobile: false }], ['phone', { w: 390, h: 844, dpr: 2, mobile: true }], ['phone375x667', { w: 375, h: 667, dpr: 2, mobile: true }]]) {
  const ON = () => { try { localStorage.setItem('swoobah.sfx', '1'); } catch (e) {} };   // start every run from the default (on)
  const pre = await open(b, { ...v, manual: false, env: true, pre: true, standin: false, init: ON });
  await sleep(800); const A = await boxes(pre); await pre.close();
  const post = await open(b, { ...v, manual: false, env: true, standin: false, init: ON });
  await sleep(800); const B = await boxes(post);
  const diff = SEL.filter((s) => JSON.stringify(A[s]) !== JSON.stringify(B[s])).map((s) => ({ sel: s, pre: A[s], post: B[s] }));
  const sx = B['#sfxbtn'];
  const overl = SEL.filter((s) => s !== '#pad' && s !== '.bet' && s !== 'footer' && s !== '#stage' && B[s] && B[s][2] > 0 && sx).filter((s) => {
    const o = B[s]; return !(o[0] + o[2] <= sx[0] || sx[0] + sx[2] <= o[0] || o[1] + o[3] <= sx[1] || sx[1] + sx[3] <= o[1]);
  });
  const look = await post.evaluate(() => { const e = document.getElementById('sfxbtn'), c = getComputedStyle(e); return { text: e.textContent, ariaPressed: e.getAttribute('aria-pressed'), font: c.fontSize, color: c.color, deco: c.textDecorationLine, position: c.position, name: e.textContent }; });
  const pad = 10, clip = { x: Math.max(0, sx[0] - pad), y: Math.max(0, sx[1] - pad), width: sx[2] + 2 * pad, height: sx[3] + 2 * pad };
  const wide = name === 'desktop' ? { x: 0, y: B['.bet'][1] - 8, width: 900, height: B['.bet'][3] + 16 } : { x: 0, y: B['#pad'][1], width: v.w, height: B['#pad'][3] };
  await post.screenshot({ path: OUT + `shot_${name}_sound_on.png`, clip: wide });
  await post.click('#sfxbtn'); await sleep(450);
  await post.mouse.move(1, 1); await sleep(300);
  const lookOff = await post.evaluate(() => { const e = document.getElementById('sfxbtn'), c = getComputedStyle(e); return { ariaPressed: e.getAttribute('aria-pressed'), color: c.color, deco: c.textDecorationLine }; });
  await post.screenshot({ path: OUT + `shot_${name}_sound_off.png`, clip: wide });
  res[name] = { changedExisting: diff, sfx: sx, sfxMin44: sx && sx[2] >= 44 && sx[3] >= 44, overlapsWith: overl, look, lookOff, legendPre: A['.bet .legend'], legendPost: B['.bet .legend'], errs: post.__errs };
  console.log(name, JSON.stringify(res[name]));
  await post.close();
}
save('probe_layout.json', res);
await b.close();
