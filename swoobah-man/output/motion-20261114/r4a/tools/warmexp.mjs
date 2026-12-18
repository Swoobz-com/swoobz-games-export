/* r4a hitch hunt: the first warden approach on the after build costs a 50-90 ms frame at h.t ~36 ms (hitch3). Which
 * first-time draw is it? Fresh page per variant, live loop, wait for the warm, optionally pre-draw ONE candidate op on
 * the screen canvas, then force a fake Buster and record the rAF dt of the next 40 frames.
 * node warmexp.mjs <port> <variant: none|vig|vigclip|blit|alpha> [env0|1] [cpu]  -> prints max dt */
import puppeteer from 'puppeteer-core';
const [, , port, variant, env, cpu] = process.argv;
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--no-sandbox', '--force-device-scale-factor=1'] });
const p = await b.newPage(); await p.setViewport(process.env.PHONE === '1' ? { width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true } : { width: 1600, height: 900 });
await p.goto(`http://127.0.0.1:${port}/boardxl.html${env === '1' ? '?env=new' : ''}`, { waitUntil: 'networkidle0' });
await p.waitForFunction('window.BOARD_XL_READY===true && window.SwoobahXLPlay.__artReady().all === true', { timeout: 90000 });
if (env === '1') await p.waitForFunction('window.__envReady && window.__envReady()', { timeout: 90000 });
if (+cpu > 1) { const c = await p.createCDPSession(); await c.send('Emulation.setCPUThrottlingRate', { rate: +cpu }); }
await new Promise((r) => setTimeout(r, Number(process.env.WAIT || 2000)));
const r = await p.evaluate(async (variant) => {
  const cv = document.getElementById('screen'), g = cv.getContext('2d'), w = cv.width, h = cv.height;
  const raf = () => new Promise((res) => requestAnimationFrame(res));
  for (let i = 0; i < 30; i++) await raf();
  if (variant !== 'none') {
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
    if (variant === 'vig' || variant === 'vigclip') {
      if (variant === 'vigclip') { g.beginPath(); g.rect(10, 10, 200, 200); g.clip(); }
      const vg = g.createRadialGradient(w / 2, h / 2, 100, w / 2, h / 2, 900); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, '#000');
      g.globalAlpha = 0.01; g.fillStyle = vg; g.fillRect(0, 0, w, h);
    } else if (variant === 'blit' || variant === 'alpha') {
      const oc = new OffscreenCanvas(w, h), og = oc.getContext('2d'); og.fillStyle = 'rgba(255,200,100,0.5)'; og.fillRect(0, 0, 50, 50);
      const bm = oc.transferToImageBitmap(); g.globalAlpha = variant === 'alpha' ? 0.5 : 1; g.drawImage(bm, 0, 0);
    }
    g.restore();
  }
  for (let i = 0; i < 10; i++) await raf();
  const P = window.SwoobahXLPlay; P.__forceBuster(true, 137, 'A');
  const dts = []; let last = await raf();
  for (let i = 0; i < 40; i++) { const t = await raf(); dts.push(Math.round((t - last) * 10) / 10); last = t; }
  return { dts, stage: P.__play().hunter && P.__play().hunter.stage };
}, variant);
console.log(variant, 'env', env, 'cpu', cpu || 1, 'max', Math.max(...r.dts), 'first12', JSON.stringify(r.dts.slice(0, 12)), r.stage);
await b.close();
