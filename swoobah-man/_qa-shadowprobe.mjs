/* Does ctx.shadowOffsetY / shadowBlur scale with setTransform()?
 * The whole cast-shadow tuning depends on the answer, so measure it. */
import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true, args: ['--no-sandbox', '--force-color-profile=srgb'] });
const p = await b.newPage();
const out = await p.evaluate(() => {
  const run = (scale) => {
    const c = document.createElement('canvas'); c.width = 300; c.height = 300;
    const x = c.getContext('2d');
    x.fillStyle = '#ffffff'; x.fillRect(0, 0, 300, 300);
    x.setTransform(scale, 0, 0, scale, 0, 0);
    x.shadowColor = '#000000'; x.shadowBlur = 0; x.shadowOffsetX = 0; x.shadowOffsetY = 10;
    x.fillStyle = '#ffffff';
    x.beginPath(); x.rect(10 / scale, 10 / scale, 100 / scale, 40 / scale); x.fill();
    // walk down column 60 (device px) and find where the shadow ends
    const d = x.getImageData(60, 0, 1, 300).data;
    let first = -1, last = -1;
    for (let y = 0; y < 300; y++) { const v = d[y * 4]; if (v < 200) { if (first < 0) first = y; last = y; } }
    return { scale, shadowFirstY: first, shadowLastY: last };
  };
  return [run(1), run(3)];
});
await b.close();
console.log(JSON.stringify(out, null, 1));
console.log('\nrect bottom is at device y=50 in BOTH runs (drawn at 10/scale..50/scale logical).');
console.log('If shadow ends at ~60 in both -> offsets are DEVICE px, NOT scaled by the CTM.');
console.log('If it ends at ~60 then ~80 -> offsets ARE scaled by the CTM.');
