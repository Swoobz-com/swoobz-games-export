/* r4d probe for F2 (no AudioContext when the first gesture turns sound off) and F5 (SOUND switch hidden until the
 * module is in, no layout shift). Real, trusted input through puppeteer (mouse click, key press, touch tap).
 * node probe_sfx.mjs <port> f2|f5|block  -> ../data/probe_<mode>_<port>.json
 * f2: cases A click-off, B key-N-off, C first gesture elsewhere (sound on), D stored off -> on -> off, E phone tap-off.
 * f5: first-paint state, then box rects of every HUD box with the switch shown vs hidden, at 390x844 and 1280x720, both pages.
 * block: server answers 404 for js/xlsfx.js; switch must stay hidden; console errors listed with their URL. */
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const [, , port, mode] = process.argv;
const OUT = new URL('../data/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const VP = { desk: { width: 1280, height: 720, deviceScaleFactor: 1 }, phone: { width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true } };
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--no-sandbox', '--force-device-scale-factor=1'] });
const res = { port, mode, cases: {} };
async function open(vp, env, stored) {
  const p = await b.newPage(); const errs = [];
  p.on('pageerror', (e) => errs.push('pageerror: ' + String(e.stack || e).slice(0, 300)));
  p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ': ' + m.text() + ' @ ' + (m.location().url || '')); });
  await p.evaluateOnNewDocument((stored) => {
    try { if (stored === null) localStorage.removeItem('swoobah.sfx'); else localStorage.setItem('swoobah.sfx', stored); } catch (e) {}   // no carry-over between cases
    const A = window.__AC = { made: 0, list: [] }; const Base = window.AudioContext;
    window.AudioContext = class extends Base { constructor(...a) { super(...a); A.made++; A.list.push(this); } };
    window.__first = null;
    document.addEventListener('DOMContentLoaded', () => { const e = document.getElementById('sfxbtn'); if (!e) { window.__first = { frame: location.href, noBtn: true }; return; } window.__first = { hiddenAttr: e.hidden, vis: getComputedStyle(e).visibility, w: e.getBoundingClientRect().width }; });
  }, stored);
  await p.setViewport(VP[vp]);
  await p.goto(`http://127.0.0.1:${port}/boardxl.html${env ? '?env=new' : ''}`, { waitUntil: 'networkidle0' });
  await p.waitForFunction('window.BOARD_XL_READY===true && window.SwoobahXLPlay.__artReady().all === true', { timeout: 90000 });
  if (env) await p.waitForFunction('window.__envReady && window.__envReady()', { timeout: 90000 });
  return { p, errs };
}
const st = (p) => p.evaluate(() => ({ made: window.__AC.made, states: window.__AC.list.map((c) => c.state), on: window.SwoobahXLSfx ? window.SwoobahXLSfx.on() : null,
  pressed: document.getElementById('sfxbtn').getAttribute('aria-pressed'), hidden: document.getElementById('sfxbtn').hidden }));
async function cueAfterPlay(p) {   // wrap the play fns, press PLAY (a real click), wait for the commit cue to play
  await p.evaluate(() => { const S = window.SwoobahXLSfx; window.__plays = []; for (const k of Object.keys(S)) if (/^play/.test(k)) { const f = S[k]; S[k] = function () { window.__plays.push(k); return f.apply(this, arguments); }; } });
  await p.click('#go');
  for (let i = 0; i < 20 && !(await p.evaluate(() => window.__plays.length)); i++) await sleep(150);
  return p.evaluate(() => window.__plays.slice(0, 5));
}
const loaded = (p) => p.waitForFunction('window.SwoobahXLSfx && !document.getElementById("sfxbtn").hidden', { timeout: 60000 });
if (mode === 'f2') {
  for (const env of [false, true]) {
    const E = env ? 'env' : 'def';
    { const { p, errs } = await open('desk', env, null); await loaded(p);   // A: first gesture = click on SOUND (on -> off)
      const s0 = await st(p); await p.click('#sfxbtn'); await sleep(300); const s1 = await st(p);
      await p.click('#sfxbtn'); await sleep(300); const s2 = await st(p); const plays = await cueAfterPlay(p); await sleep(200);
      res.cases['A_click_' + E] = { s0, afterOff: s1, afterOn: s2, plays, after: await st(p), errs }; await p.close(); }
    { const { p, errs } = await open('desk', env, null); await loaded(p);   // B: first gesture = key N (on -> off)
      await p.keyboard.press('n'); await sleep(300); const s1 = await st(p);
      await p.keyboard.press('n'); await sleep(300); const s2 = await st(p); const plays = await cueAfterPlay(p); await sleep(200);
      res.cases['B_keyN_' + E] = { afterOff: s1, afterOn: s2, plays, after: await st(p), errs }; await p.close(); }
    { const { p, errs } = await open('desk', env, null); await loaded(p);   // C: first gesture elsewhere, sound on
      const s0 = await st(p); await p.mouse.click(300, 300); await sleep(300); const s1 = await st(p); const plays = await cueAfterPlay(p);
      res.cases['C_elsewhere_' + E] = { s0, afterGesture: s1, plays, errs }; await p.close(); }
    { const { p, errs } = await open('desk', env, '0'); await loaded(p);    // D: stored off; gesture elsewhere; on; off again
      await p.mouse.click(300, 300); await sleep(200); const s1 = await st(p);
      await p.click('#sfxbtn'); await sleep(300); const s2 = await st(p);
      await p.click('#sfxbtn'); await sleep(400); const s3 = await st(p);
      res.cases['D_storedOff_' + E] = { afterElsewhere: s1, afterOn: s2, afterOffAgain: s3, errs }; await p.close(); }
  }
  { const { p, errs } = await open('phone', true, null); await loaded(p);   // E: phone, first gesture = tap on SOUND
    await p.tap('#sfxbtn'); await sleep(300); const s1 = await st(p); await p.tap('#sfxbtn'); await sleep(300); const s2 = await st(p);
    res.cases.E_phoneTap_env = { afterOff: s1, afterOn: s2, errs }; await p.close(); }
} else if (mode === 'f5' || mode === 'block') {
  const SEL = ['#screen', '.hud', '.bet', '#bet-down', '#bet-amt', '#bet-up', '#go', '#helpbtn', '.bet .legend', '#banner', 'footer', '.hud .cell'];
  const rects = (p) => p.evaluate((SEL) => { const o = {}; for (const s of SEL) document.querySelectorAll(s).forEach((e, i) => { const r = e.getBoundingClientRect(); o[s + '#' + i] = [r.x, r.y, r.width, r.height].map((v) => Math.round(v * 100) / 100).join(','); }); return o; }, SEL);
  for (const vp of ['phone', 'desk']) for (const env of [false, true]) {
    const k = vp + '_' + (env ? 'env' : 'def');
    const { p, errs } = await open(vp, env, null);
    const first = await p.evaluate(() => window.__first);
    if (mode === 'block') { await sleep(3000); await p.mouse.click(200, 200); await sleep(300);
      res.cases[k] = { first, after3s: await st(p), vis: await p.evaluate(() => getComputedStyle(document.getElementById('sfxbtn')).visibility), sfxLoaded: await p.evaluate(() => !!window.SwoobahXLSfx), errs }; await p.close(); continue; }
    await loaded(p);
    const shown = await rects(p); const btn = await p.evaluate(() => { const e = document.getElementById('sfxbtn'), r = e.getBoundingClientRect(); return { vis: getComputedStyle(e).visibility, w: r.width, h: r.height }; });
    await p.evaluate(() => { document.getElementById('sfxbtn').hidden = true; }); const hid = await rects(p);
    await p.evaluate(() => { document.getElementById('sfxbtn').hidden = false; }); const again = await rects(p);
    const moved = Object.keys(shown).filter((q) => shown[q] !== hid[q] || shown[q] !== again[q]);
    res.cases[k] = { first, btnShown: btn, boxes: Object.keys(shown).length, moved, movedDetail: moved.map((q) => [q, shown[q], hid[q]]), errs };
    await p.close();
  }
}
fs.writeFileSync(OUT + `probe_${mode}_${port}.json`, JSON.stringify(res, null, 1));
console.log(JSON.stringify(res));
await b.close();
