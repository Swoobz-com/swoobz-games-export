import puppeteer from 'puppeteer-core';
import { startServer, servedMd5, CHROME_FLAGS, ROOT } from './lib.mjs';
const PORT = 5901; let srv, br;
try {
  srv = await startServer(ROOT, PORT); console.log('served', await servedMd5(PORT));
  br = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: false, protocolTimeout: 180000,
    args: ['--window-size=1616,1020', '--force-color-profile=srgb', '--no-first-run', ...CHROME_FLAGS], defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 } });
  const page = (await br.pages())[0];
  const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.evaluateOnNewDocument(() => { window.__heldIdle = []; window.requestIdleCallback = (cb) => { window.__heldIdle.push(cb); return window.__heldIdle.length; };
    window.__rafReal = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
  await page.goto(`http://127.0.0.1:${PORT}/boardxl.html?cast=s41&drawn=on`, { waitUntil: 'load' });
  for (const w of ['window.BOARD_XL_READY === true', 'window.SwoobahBoardXL.pelletsReady()', 'window.SwoobahXLPlay.__artReady().all', 'window.SwoobahXLPlay.__castS41().ready']) {
    const t0 = Date.now(); try { await page.waitForFunction(w, { timeout: 60000 }); console.log('ok', w, Date.now() - t0); } catch (e) { console.log('TIMEOUT', w); }
  }
  const r = await page.evaluate(async () => {
    const B = window.SwoobahBoardXL, P = window.SwoobahXLPlay, cv = document.getElementById('screen'), g = cv.getContext('2d');
    if (window.pinDrift) window.pinDrift(0);
    P.startRound(); P.__pinClock(24000);
    for (let k = 0; k < 150 && !P.roundRunning(); k++) await new Promise((r) => setTimeout(r, 100));
    const p = P.__play(); if (!p.ghosts) P.update(16);
    if (!p.ghosts) return { err: 'no ghosts', running: P.roundRunning() };
    const home = p.ghosts.map((q) => [q.col, q.row]);
    const setState = (t) => { p.ghosts.forEach((q, i) => Object.assign(q, { col: home[i][0], row: home[i][1], dir: null, pdir: null, prog: 0, step: 0, strikeAtMs: -1e9, spookAtMs: -1e9, tauntAtMs: -1e9, moveInAtMs: -1e9, moveOutAtMs: -1e9 }));
      const st = Math.floor(t), pr = +(t - st).toFixed(2); Object.assign(p.ghosts[0], { dir: [1, 0], step: st, prog: pr }); p.tik = null; P.__pinClock(29000 + Math.round(t * 1000)); B.camClock(0); };
    const paint = (t) => { setState(t); B.draw(g, cv.width, cv.height, { grid: false, gridLava: true, marks: true, t: 0, eaten: P.eatenMask() }); P.draw(g); return [P.__s41Drawn(0), P.__s41Drawn(1)]; };
    const recs = () => { const sh = window.SwoobahCastS41.__sheets(), out = []; for (const f in sh) for (const c in sh[f]) for (const s in sh[f][c]) { const r = sh[f][c][s]; for (const d of (r && r.disp) || []) out.push(`${f}/${c}/${s} w${d.cellW}x${d.cellH} img${!!d.img} ${d.filled || 0}/${r.frames}`); } return out; };
    const log = [];
    for (let k = 0; k < 60; k++) { const d = paint(0.25); log.push([k, d[0] && d[0].clip, d[0] && d[0].displaySource, d[0] && d[0].disp && d[0].disp.key, recs().join(' | ')].join(' ')); if (d[0] && d[0].disp) break; await new Promise((r) => setTimeout(r, 30)); }
    const samp = []; for (let q = 0; q < 24; q++) { const t = q / 12 + 0.01; const d = paint(t); samp.push(`${t.toFixed(2)}:${d[0].clip}#${d[0].frame}:${d[0].displaySource}:${d[0].disp ? d[0].disp.cellReady : '-'}:w${d[0].rect && Math.round(d[0].rect[2])}`); }
    return { log: log.slice(-6), samp, recs: recs(), held: window.__heldIdle.length, cc: (() => { const c = P.__castS41().dispCache; return { warmOpen: c.warmOpen, rs: c.recordsStarted, fq: c.fillQueued }; })() };
  });
  console.log(JSON.stringify(r, null, 1)); console.log('errs', errs);
} finally { if (br) await br.close().catch(() => {}); if (srv) srv.kill(); }
