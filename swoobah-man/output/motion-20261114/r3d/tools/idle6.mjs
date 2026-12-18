// r3d: frame times from navigation to artReady + IDLE ms of idle (no round).
// node idle6.mjs <port> <env0|1> [cpu] [w h dpr mobile] [diag0|1]
import puppeteer from 'puppeteer-core';
const [port, env, cpu = '1', w = '1600', h = '900', dpr = '1', mob = '0', diag = '0'] = process.argv.slice(2);
const IDLE = +(process.env.IDLE || 6000);
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--no-sandbox', '--force-device-scale-factor=1'] });
const p = await b.newPage();
await p.evaluateOnNewDocument((DIAG) => {
  window.__F = []; let last = 0, warm = 0;
  if (DIAG) {
    const C = CanvasRenderingContext2D.prototype;
    for (const op of ['fill', 'drawImage', 'stroke', 'fillRect']) {
      const f = C[op];
      C[op] = function () {
        const st = new Error().stack || '';
        if (st.indexOf('warmSlice') >= 0) {
          warm++;
          const t = this.getTransform(), fs = op === 'drawImage' ? '' : (typeof this.fillStyle === 'string' ? 'col' : 'grad');
          window.__sig = [op, fs, this.globalCompositeOperation, this.globalAlpha < 1 ? 'a' : '1', Math.abs(t.b) > 1e-6 ? 'rot' : Math.abs(t.a - t.d) > 1e-6 ? 'nusc' : Math.abs(t.a - 1) > 1e-6 ? 'usc' : '',
            st.split('\n').slice(2, 4).map((l) => (l.match(/at (\S+)/) || [])[1]).join('<')].join('|');
        }
        return f.apply(this, arguments);
      };
    }
  }
  const f = (ts) => { if (last) window.__F.push([Math.round(ts), +(ts - last).toFixed(1), warm, window.__sig || '']); warm = 0; window.__sig = ''; last = ts; requestAnimationFrame(f); };
  requestAnimationFrame(f);
}, diag === '1');
await p.setViewport({ width: +w, height: +h, deviceScaleFactor: +dpr, isMobile: mob === '1', hasTouch: mob === '1' });
if (+cpu > 1) { const c = await p.createCDPSession(); await c.send('Emulation.setCPUThrottlingRate', { rate: +cpu }); }
await p.goto(`http://127.0.0.1:${port}/boardxl.html${env === '1' ? '?env=new' : ''}`, { waitUntil: 'domcontentloaded' });
await p.waitForFunction('window.SwoobahXLPlay && window.SwoobahXLPlay.__artReady && window.SwoobahXLPlay.__artReady().all === true', { timeout: 90000, polling: 50 });
const tA = await p.evaluate(() => performance.now());
await p.waitForFunction((t) => performance.now() > t, { timeout: IDLE + 20000, polling: 200 }, tA + IDLE);
const r = await p.evaluate((tA) => {
  const F = window.__F, run = window.SwoobahXLPlay.roundState().phase.kind;
  const pre = F.filter((x) => x[0] <= tA), post = F.filter((x) => x[0] > tA);
  const worst = (a) => a.reduce((m, x) => (x[1] > m[1] ? x : m), [0, 0, 0]);
  return { phase: run, artAt: Math.round(tA), frames: F.length, worstLoad: worst(pre)[1], worstIdle: worst(post)[1], worstAll: worst(F)[1],
    over50: F.filter((x) => x[1] > 50).map((x, i) => [x[0] - Math.round(tA), x[1], x[2], x[3], (F[F.indexOf(x) - 1] || [])[3] || '']),
    warm: post.filter((x) => x[2] > 0).map((x) => [x[0] - Math.round(tA), x[1], x[2]]) };
}, tA);
console.log(JSON.stringify(r));
await b.close();
