// (a) no AudioContext before the first gesture; console clean; (e) both pages load with 0 console errors;
// plus the switch: default on, remembered, safe when storage is blocked, N key. node probe_a.mjs
import { launch, open, sleep, save } from './lib.mjs';
const b = await launch();
const res = {};
async function gesture(name, opt, act) {
  const p = await open(b, { manual: false, standin: false, ...opt });
  await sleep(2500);
  const before = await p.evaluate(() => ({ made: window.__AC.made, sfx: typeof window.SwoobahXLSfx, pressed: document.getElementById('sfxbtn').getAttribute('aria-pressed'), hidden: document.getElementById('sfxbtn').hidden }));
  await act(p);
  await sleep(400);
  const after = await p.evaluate(() => ({ made: window.__AC.made, state: window.__AC.ctx ? window.__AC.ctx.state : null }));
  res[name] = { before, after, errs: p.__errs, warns: p.__warns };
  console.log(name, JSON.stringify(res[name]));
  await p.close();
}
const canvasClick = async (p) => { const bb = await (await p.$('#screen')).boundingBox(); await p.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2); };
const canvasTap = async (p) => { const bb = await (await p.$('#screen')).boundingBox(); await p.touchscreen.tap(bb.x + bb.width / 2, bb.y + bb.height / 2); };
await gesture('desktop_env_click', { env: true }, canvasClick);
await gesture('desktop_default_click', { env: false }, canvasClick);
await gesture('desktop_env_key', { env: true }, async (p) => { await p.keyboard.press('g'); await p.keyboard.press('g'); });
await gesture('phone_env_tap', { env: true, w: 390, h: 844, dpr: 2, mobile: true }, canvasTap);
await gesture('phone_default_tap', { env: false, w: 390, h: 844, dpr: 2, mobile: true }, canvasTap);
// storage blocked: getter throws
const BLOCK = () => { Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('blocked', 'SecurityError'); } }); };
await gesture('storage_blocked_toggle', { env: true, init: BLOCK }, async (p) => {
  const bb = await (await p.$('#sfxbtn')).boundingBox(); await p.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2);
  res.storage_blocked_pressed_after_click = await p.evaluate(() => document.getElementById('sfxbtn').getAttribute('aria-pressed'));
});
// remembered: switch off, reload, a gesture must not create a context; N turns it on and creates one
{
  const p = await open(b, { manual: false, standin: false, env: true });
  const bb = await (await p.$('#sfxbtn')).boundingBox(); await p.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2);
  const s1 = await p.evaluate(() => ({ pressed: document.getElementById('sfxbtn').getAttribute('aria-pressed'), ls: localStorage.getItem('swoobah.sfx'), made: window.__AC.made, state: window.__AC.ctx && window.__AC.ctx.state }));
  await p.reload({ waitUntil: 'networkidle0' });
  await p.waitForFunction('window.BOARD_XL_READY===true', { timeout: 60000 });
  await canvasClick(p); await sleep(300);
  const s2 = await p.evaluate(() => ({ pressed: document.getElementById('sfxbtn').getAttribute('aria-pressed'), made: window.__AC.made }));
  await p.keyboard.press('n'); await sleep(300);
  const s3 = await p.evaluate(() => ({ pressed: document.getElementById('sfxbtn').getAttribute('aria-pressed'), ls: localStorage.getItem('swoobah.sfx'), made: window.__AC.made, state: window.__AC.ctx && window.__AC.ctx.state }));
  res.remembered = { afterClickOff: s1, afterReloadAndCanvasClick: s2, afterN: s3, errs: p.__errs, warns: p.__warns };
  console.log('remembered', JSON.stringify(res.remembered));
  await p.close();
}
const errTotal = Object.values(res).reduce((n, r) => n + ((r && r.errs) ? r.errs.length : 0), 0);
res.summary = { errTotal, madeBeforeGestureAll0: Object.values(res).every((r) => !r || !r.before || r.before.made === 0) };
console.log('SUMMARY', JSON.stringify(res.summary));
save('probe_a' + (process.env.TAG || '') + '.json', res);
await b.close();
