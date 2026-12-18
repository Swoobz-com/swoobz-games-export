// The audition page works from file:// with its own xlsfx.js copy: every button schedules nodes, the switch
// silences, 0 console errors. node probe_audition.mjs
import { launch, sleep, save, OUT, AUDIO_SPY } from './lib.mjs';
import fs from 'node:fs';
import crypto from 'node:crypto';
const md5 = (f) => crypto.createHash('md5').update(fs.readFileSync(f)).digest('hex');
const b = await launch();
const p = await b.newPage();
const errs = [];
p.on('pageerror', (e) => errs.push('pageerror: ' + e));
p.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
await p.evaluateOnNewDocument(AUDIO_SPY);
const url = 'file:///' + OUT.replace(/\\/g, '/') + 'audition/index.html';
await p.goto(url, { waitUntil: 'load' });
const res = { url, buttons: [], copyMd5: md5(OUT + 'audition/xlsfx.js') };
const btns = await p.$$('button');
for (let i = 0; i < btns.length; i++) {
  const label = await btns[i].evaluate((e) => e.textContent);
  if (label === 'SOUND') continue;
  const n0 = await p.evaluate(() => window.__AC.log.filter((e) => e[1] === 'start').length);
  await btns[i].click(); await sleep(label.startsWith('ROUND') || label.startsWith('DOTS') ? 1500 : 120);
  const n1 = await p.evaluate(() => window.__AC.log.filter((e) => e[1] === 'start').length);
  res.buttons.push({ label, nodeStarts: n1 - n0 });
}
const sw = await p.$('#sw');
await sw.click(); await sleep(100);
const n0 = await p.evaluate(() => window.__AC.log.filter((e) => e[1] === 'start').length);
await btns[1].click(); await sleep(150);
const n1 = await p.evaluate(() => window.__AC.log.filter((e) => e[1] === 'start').length);
res.switchOff = { pressed: await sw.evaluate((e) => e.getAttribute('aria-pressed')), startsWhileOff: n1 - n0 };
res.made = await p.evaluate(() => window.__AC.made);
res.errs = errs;
console.log(JSON.stringify(res, null, 1));
save('probe_audition.json', res);
await b.close();
