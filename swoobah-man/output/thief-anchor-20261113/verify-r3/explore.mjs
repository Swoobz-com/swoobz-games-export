import { open } from './lib.mjs';
const port = Number(process.argv[2]), query = process.argv[3] || '';
const { browser, page, errs } = await open(port, query);
try {
  const out = await page.evaluate(() => {
    const P = window.SwoobahXLPlay, v = window.__v;
    P.__ghostsVisible(false);
    P.__placeAt(28, 23); P.repaint();
    P.__forceBuster(true, 137, 'A');
    for (let i = 0; i < 10; i++) P.update(16);
    v.log = []; v.rec = true; P.repaint(); v.rec = false;
    const h = P.__hunter(), s = P.__cellPx(h.col, h.row);
    const cv = document.getElementById('screen');
    return { h: { x: h.x, y: h.y, s, face: P.__hunterFacing(), stage: h.stage }, cvs: [cv.width, cv.height, cv.clientWidth, cv.clientHeight],
             n: v.log.length, cvsSeen: [...new Set(v.log.map((r) => r.cv))],
             near: v.log.filter((r) => r.kind === 'ellipse' ? Math.abs(r.x - h.x) < 3 * s && Math.abs(r.y - h.y) < 3 * s
                                                               : Math.abs(r.dx + r.dw / 2 - h.x) < 3 * s && Math.abs(r.dy + r.dh / 2 - h.y) < 4 * s) };
  });
  console.log(JSON.stringify(out).replace(/\},\{/g, '},\n{').slice(0, 7000));
  console.log('page errors', errs);
} finally { await browser.close(); }
