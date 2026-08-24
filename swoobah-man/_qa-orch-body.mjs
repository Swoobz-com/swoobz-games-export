import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true, args: ['--no-sandbox'],
});
const pg = await b.newPage();
await pg.goto(`http://127.0.0.1:${process.argv[2] || '5188'}/`, { waitUntil: 'load' });
const r = await pg.evaluate(() => {
  const d = document.createElement('div');
  d.className = 'mote';
  document.body.appendChild(d);
  const c = getComputedStyle(d);
  const out = {
    width: c.width, height: c.height, borderRadius: c.borderRadius,
    boxShadow: c.boxShadow, bg: c.backgroundColor, filter: c.filter,
    transitionDuration: c.transitionDuration, transitionTimingFunction: c.transitionTimingFunction,
  };
  d.remove();
  return { out, canvasGold: SwoobahGame.PAL.orb || SwoobahGame.PAL.dot, palKeys: Object.keys(SwoobahGame.PAL) };
});
await b.close();
const m = r.out.bg.match(/\d+/g);
const hex = '#' + m.slice(0, 3).map((n) => (+n).toString(16).padStart(2, '0')).join('');
console.log(JSON.stringify({
  ...r.out, moteHex: hex, canvasGold: r.canvasGold,
  goldMatches: hex.toLowerCase() === String(r.canvasGold).toLowerCase(),
}, null, 1));
