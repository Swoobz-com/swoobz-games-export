/* c8.mjs: P.cues() immutability probe, both pages (CA, port 5494). Strict-mode attempts: assignment, defineProperty, delete, add, setPrototypeOf. */
import puppeteer from 'puppeteer-core';
const X = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const b = await puppeteer.launch({ executablePath: X, headless: true, args: ['--no-sandbox'] });
for (const pg of ['def', 'env']) {
  const p = await b.newPage();
  await p.goto('http://127.0.0.1:5494/boardxl.html' + (pg === 'env' ? '?env=new' : ''), { waitUntil: 'networkidle0' });
  await p.waitForFunction('window.BOARD_XL_READY===true&&window.SwoobahXLPlay.__artReady().all===true', { timeout: 90000 });
  const r = await p.evaluate(() => {
    'use strict';
    const P = window.SwoobahXLPlay, c = P.cues(), keys = Object.keys(c), before = JSON.stringify(c), out = { keys, n: keys.length, sameObject: P.cues() === c, frozen: Object.isFrozen(c), extensible: Object.isExtensible(c), tries: {} };
    const t = (name, fn) => { try { const v = fn(); out.tries[name] = 'no throw, returned ' + String(v); } catch (e) { out.tries[name] = 'threw ' + e.constructor.name; } };
    t('assign c.dot=99', () => { c.dot = 99; });
    t('assign c.commit=-1', () => { c.commit = -1; });
    t('defineProperty value', () => Object.defineProperty(c, 'dot', { value: 5 }));
    t('defineProperty getter', () => Object.defineProperty(c, 'dot', { get: () => 77 }));
    t('delete c.dot', () => delete c.dot);
    t('add c.extra', () => { c.extra = 1; });
    t('setPrototypeOf', () => Object.setPrototypeOf(c, {}));
    t('descriptor of dot', () => JSON.stringify(Object.getOwnPropertyDescriptor(c, 'dot'), (k, v) => (typeof v === 'function' ? 'fn' : v)));
    out.afterEqual = JSON.stringify(c) === before; out.after = JSON.stringify(c); out.sameKeys = JSON.stringify(Object.keys(c)) === JSON.stringify(keys);
    out.cuesFn = String(P.cues).slice(0, 60);
    return out;
  });
  console.log(pg, JSON.stringify(r));
  await p.close();
}
await b.close();
