/* _cc-14-facingsep.mjs — CAN YOU TELL THE FOUR FACINGS APART, as a number?
 * Each facing is rasterised at the shipped 43 and 33 device px over the corridor
 * floor, then every pair is differenced. A pair that differs by little is a pair a
 * player cannot tell apart at that size. `main` is the control for `chaser`: same
 * pipeline, same drop, same sizes -- so the ratio between them is the finding.
 * READ-ONLY on input/.  Usage: node _cc-14-facingsep.mjs [port]
 */
import puppeteer from 'puppeteer-core';
const PORT = process.argv[2] || '5231';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--force-color-profile=srgb'] });
const page = await browser.newPage();
await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });
const out = await page.evaluate(async () => {
  const raster = async (n, S) => {
    const im = await createImageBitmap(await (await fetch(`/input/charcater/${n}.png`)).blob());
    const c = new OffscreenCanvas(S, S), x = c.getContext('2d', { willReadFrequently: true });
    x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
    x.fillStyle = '#081a23'; x.fillRect(0, 0, S, S);
    const k = S / Math.max(im.width, im.height);
    x.drawImage(im, (S - im.width * k) / 2, (S - im.height * k) / 2, im.width * k, im.height * k);
    return x.getImageData(0, 0, S, S).data;
  };
  const rmsDiff = (A, B) => { let s = 0; const n = A.length / 4;
    for (let i = 0; i < n; i++) { const o = i * 4;
      s += ((A[o] - B[o]) ** 2 + (A[o + 1] - B[o + 1]) ** 2 + (A[o + 2] - B[o + 2]) ** 2) / 3; }
    return Math.sqrt(s / n); };
  const R = {};
  for (const S of [43, 33]) {
    R[`at${S}px`] = {};
    const im = {};
    for (const f of ['F', 'B', 'L', 'R']) for (const c of ['main', 'chaser']) im[`${c}_${f}`] = await raster(`${c}_${f}`, S);
    for (const c of ['main', 'chaser']) {
      const pairs = {};
      for (const [a, b] of [['F','B'],['F','L'],['F','R'],['B','L'],['B','R'],['L','R']])
        pairs[`${a} vs ${b}`] = +rmsDiff(im[`${c}_${a}`], im[`${c}_${b}`]).toFixed(2);
      const vals = Object.values(pairs);
      R[`at${S}px`][c] = { pairs, worstPair: Object.entries(pairs).sort((x, y) => x[1] - y[1])[0],
        meanSeparation: +(vals.reduce((s, v) => s + v, 0) / vals.length).toFixed(2) };
    }
    R[`at${S}px`].crossCharacterControl = { 'main_B vs chaser_B': +rmsDiff(im.main_B, im.chaser_B).toFixed(2) };
  }
  return R;
});
console.log(JSON.stringify(out, null, 1));
await browser.close();
