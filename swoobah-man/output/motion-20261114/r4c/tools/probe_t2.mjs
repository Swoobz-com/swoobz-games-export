// r4c T2 behaviour: (1) js/xlsfx.js fails (404 / abort) -> the switch hides, 0 page errors; (2) js/xlsfx.js held back:
// gestures (canvas click, keys g/n/space, SOUND click) before it lands throw nothing and make no context; then it lands,
// and the FIRST gesture after that makes one running context. (3) when is the script requested relative to art-in.
// node probe_t2.mjs   (desktop and phone, default page and ?env=new)
import { launch, AUDIO_SPY, sleep, save } from './lib.mjs';
const PORT = process.env.PORT || 5491;
const b = await launch();
const res = {};
async function page(vp, env, mode) {
  const p = await b.newPage(); const errs = [], warns = [];
  p.on('pageerror', (e) => errs.push('pageerror: ' + e));
  p.on('console', (m) => { if (m.type() === 'error' && !/favicon|xlsfx/.test(m.location().url || '')) errs.push('console: ' + m.text()); if (m.type() === 'warning') warns.push(m.text()); });
  await p.evaluateOnNewDocument(AUDIO_SPY);
  await p.evaluateOnNewDocument(() => { window.__sfxReqAt = null; window.__artAt = null;
    const t = setInterval(() => { const P = window.SwoobahXLPlay; if (P && P.__artReady && P.__artReady().all && window.__artAt === null) { window.__artAt = performance.now(); clearInterval(t); } }, 20); });
  let release = null;
  await p.setRequestInterception(true);
  p.on('request', (r) => {
    if (/\/js\/xlsfx\.js/.test(r.url())) {
      if (mode === 'fail404') return r.respond({ status: 404, contentType: 'text/plain', body: 'nope' });
      if (mode === 'abort') return r.abort();
      if (mode === 'hold') { release = () => r.continue(); return; }
    }
    r.continue();
  });
  await p.setViewport(vp === 'phone' ? { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { width: 1600, height: 900, deviceScaleFactor: 1 });
  await p.goto(`http://127.0.0.1:${PORT}/boardxl.html${env ? '?env=new' : ''}`, { waitUntil: 'domcontentloaded' });
  return { p, errs, warns, rel: () => release };
}
const tap = async (p, sel, vp) => { const bb = await (await p.$(sel)).boundingBox(); if (vp === 'phone') await p.touchscreen.tap(bb.x + bb.width / 2, bb.y + bb.height / 2); else await p.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2); };
const st = (p) => p.evaluate(() => ({ sfx: typeof window.SwoobahXLSfx, hidden: document.getElementById('sfxbtn').hidden, pressed: document.getElementById('sfxbtn').getAttribute('aria-pressed'), made: window.__AC.made, state: window.__AC.ctx ? window.__AC.ctx.state : null }));
for (const vp of ['desktop', 'phone']) for (const env of [false, true]) {
  const key = vp + (env ? '_env' : '_def');
  for (const mode of ['fail404', 'abort']) {
    const { p, errs } = await page(vp, env, mode);
    await p.waitForFunction('window.BOARD_XL_READY===true && window.SwoobahXLPlay.__artReady().all', { timeout: 90000 });
    await sleep(1500);
    await tap(p, '#screen', vp); await p.keyboard.press('n'); await sleep(300);
    res[key + '_' + mode] = { ...(await st(p)), errs };
    console.log(key, mode, JSON.stringify(res[key + '_' + mode]));
    await p.close();
  }
  const { p, errs, warns, rel } = await page(vp, env, 'hold');
  await p.waitForFunction('window.BOARD_XL_READY===true && window.SwoobahXLPlay.__artReady().all', { timeout: 90000 });
  await sleep(800);
  const before0 = await st(p);
  await tap(p, '#screen', vp); await p.keyboard.press('g'); await p.keyboard.press('g'); await p.keyboard.press('n'); await tap(p, '#sfxbtn', vp); await tap(p, '#sfxbtn', vp);
  await sleep(300);
  const beforeLoad = await st(p);
  rel()(); await p.waitForFunction('typeof window.SwoobahXLSfx === "object"', { timeout: 30000 }); await sleep(200);
  const loaded = await st(p);
  await tap(p, '#screen', vp); await sleep(300);
  const afterGesture = await st(p);
  const timing = await p.evaluate(() => { const e = performance.getEntriesByType('resource').find((x) => /xlsfx\.js/.test(x.name)); return { artAt: window.__artAt, sfxRequestStart: e ? e.startTime : null }; });
  res[key + '_hold'] = { before0, beforeLoad, loaded, afterGesture, timing, errs, warns };
  console.log(key, 'hold', JSON.stringify(res[key + '_hold']));
  await p.close();
}
res.summary = { errTotal: Object.values(res).reduce((n, r) => n + (r.errs ? r.errs.length : 0), 0),
  hiddenOnFail: Object.keys(res).filter((k) => /fail404|abort/.test(k)).every((k) => res[k].hidden === true && res[k].made === 0),
  noCtxBeforeLoad: Object.keys(res).filter((k) => /hold/.test(k)).every((k) => res[k].beforeLoad.made === 0 && res[k].beforeLoad.sfx === 'undefined'),
  ctxOnFirstGestureAfter: Object.keys(res).filter((k) => /hold/.test(k)).every((k) => res[k].loaded.made === 0 && res[k].afterGesture.made === 1 && res[k].afterGesture.state === 'running') };
console.log('SUMMARY', JSON.stringify(res.summary));
save('probe_t2.json', res);
await b.close();
