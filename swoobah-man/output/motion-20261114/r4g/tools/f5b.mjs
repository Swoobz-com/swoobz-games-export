/* F5b: scripted (isTrusted false) events that are NOT in the four listed gesture types but reach the sound switch path:
 *  keydown key 'n' (global key handler -> sfxFlip -> toggle -> unlock) and a programmatic click on #sfxbtn. Real clock. node f5b.mjs -> ../data/f5b.json
 * variants new, old; stored on (default) and stored off. Count AudioContext constructions (made) after each step. */
import { launch, open, save, sleep } from './lib4f.mjs';
const made = (p) => p.evaluate(() => ({ made: __ac.n, state: __ac.ctxs[0] ? __ac.ctxs[0].state : null, on: SwoobahXLSfx.on() }));
const R = {};
for (const v of ['new', 'old']) for (const env of [false, true]) for (const stored of [null, '0']) {
  const k = `${v}_${env ? 'env' : 'def'}_stored${stored === null ? 'On' : 'Off'}`, c = R[k] = {};
  const b = await launch(); const p = await open(b, { env, vp: 'd1280', stored, pre: v === 'old' ? '/old' : '' }); await sleep(300);
  c.start = await made(p);
  const sk = (key) => p.evaluate((key) => { const ev = new KeyboardEvent('keydown', { key, bubbles: true }); window.dispatchEvent(ev); return ev.isTrusted; }, key);
  c.trusted = await sk('n'); await sleep(150); c.afterScriptedN1 = await made(p);
  await sk('n'); await sleep(150); c.afterScriptedN2 = await made(p);
  await p.evaluate(() => document.getElementById('sfxbtn').click()); await sleep(150); c.afterProgClick1 = await made(p);
  await p.evaluate(() => document.getElementById('sfxbtn').click()); await sleep(150); c.afterProgClick2 = await made(p);
  c.pe = p.__errs;
  console.log(k, JSON.stringify({ start: c.start, n1: c.afterScriptedN1, n2: c.afterScriptedN2, c1: c.afterProgClick1, c2: c.afterProgClick2, isTrusted: c.trusted }));
  await b.close();
}
save('f5b.json', R);
