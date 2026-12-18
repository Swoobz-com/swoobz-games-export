import { launch, openPage, URLS } from './lib3.mjs';
const b = await launch();
const p = await openPage(b, { url: URLS.def, vw: 390, vh: 844, dpr: 2, which: 'new', mobile: true, seed: true });
const r = await p.evaluate(() => { const P = SwoobahXLPlay, B = SwoobahBoardXL, cv = document.getElementById('screen'); const o = [];
  for (const c of [[28,1],[28,23],[13,13],[0,14],[56,14],[28,27]]) { P.__placeAt(c[0], c[1]); P.update(8); for (let i=0;i<30;i++) P.update(16); o.push({ c, xy: B.cellToScreen(c[0], c[1]), s: P.__cellPx(c[0], c[1]) }); }
  return { cw: cv.width, ch: cv.height, o }; });
console.log(JSON.stringify(r)); await b.close();
