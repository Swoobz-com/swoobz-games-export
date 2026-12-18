import { launch, openPage, URLS } from './lib3.mjs';
const b = await launch();
for (const [vk, vw, vh, mob] of [['desk', 1600, 900, false], ['phone', 390, 844, true]]) {
  const p = await openPage(b, { url: URLS.def, vw, vh, dpr: 2, which: 'new', mobile: mob, seed: true });
  const r = await p.evaluate(() => {
    const cv = document.getElementById('screen'), rc = cv.getBoundingClientRect();
    const out = [];
    document.querySelectorAll('body *').forEach((e) => {
      if (e === cv) return;
      const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) return;
      const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return;
      const inter = !(r.right <= rc.left || r.left >= rc.right || r.bottom <= rc.top || r.top >= rc.bottom);
      if (inter && (cs.position === 'fixed' || cs.position === 'absolute' || cs.position === 'sticky')) out.push({ tag: e.tagName, id: e.id, cls: String(e.className).slice(0, 40), pos: cs.position, z: cs.zIndex, rect: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)], bg: cs.backgroundColor.slice(0, 30) });
    });
    return { canvasRect: [rc.left, rc.top, rc.width, rc.height], cw: cv.width, ch: cv.height, vp: [innerWidth, innerHeight], els: out.slice(0, 40), portrait: document.body.classList.contains('is-portrait'), bodyClass: document.body.className };
  });
  console.log(vk, JSON.stringify(r).slice(0, 3000));
  await p.close();
}
await b.close();
