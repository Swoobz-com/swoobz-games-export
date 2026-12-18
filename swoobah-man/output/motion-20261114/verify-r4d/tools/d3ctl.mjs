/* must-fail control for the layout-shift probe: put the switch back into flow (position:static) and the same RECTS compare must report moved boxes */
import { launch, open, save } from './lib4d.mjs';
const RECTS = () => { const o = {}; document.querySelectorAll('body *').forEach((e, i) => { if (e.id === 'sfxbtn' || ['SCRIPT', 'STYLE'].includes(e.tagName)) return; const r = e.getBoundingClientRect(); o[i + ':' + e.tagName + (e.id ? '#' + e.id : '')] = [r.x, r.y, r.width, r.height].map((v) => Math.round(v * 100) / 100).join(','); }); return o; };
const R = {};
for (const vp of ['d1280', 'p390']) {
  const b = await launch(); const p = await open(b, { env: false, vp });
  await p.waitForFunction('window.SwoobahXLSfx&&!document.getElementById("sfxbtn").hidden', { timeout: 60000 });
  await new Promise((r) => setTimeout(r, 400));
  const shown = await p.evaluate(RECTS);
  await p.evaluate(() => { const e = document.getElementById('sfxbtn'); e.style.position = 'static'; e.style.width = '300px'; e.style.height = '80px'; e.style.display = 'block'; });
  const ctl = await p.evaluate(RECTS);
  const moved = Object.keys(shown).filter((k) => shown[k] !== ctl[k]);
  R[vp] = { n: Object.keys(shown).length, moved: moved.length, sample: moved.slice(0, 3).map((k) => [k, shown[k], ctl[k]]) };
  console.log(vp, JSON.stringify(R[vp]));
  await b.close();
}
save('d3_shiftctl.json', R);
