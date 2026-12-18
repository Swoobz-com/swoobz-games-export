import puppeteer from 'puppeteer-core';
import { startServer, servedMd5, CHROME_FLAGS, ROOT } from './lib.mjs';
const PORT = 5901; let srv, br;
try {
  srv = await startServer(ROOT, PORT); console.log('served', await servedMd5(PORT));
  br = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: false, protocolTimeout: 180000,
    args: ['--window-size=1616,1020', '--force-color-profile=srgb', '--no-first-run', ...CHROME_FLAGS], defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 } });
  const page = (await br.pages())[0];
  const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`http://127.0.0.1:${PORT}/boardxl.html?cast=s41&drawn=on`, { waitUntil: 'load' });
  const snap = () => page.evaluate(() => { const C = window.SwoobahCastS41; if (!C || !C.__sheets) return null; const sh = C.__sheets(), out = [];
    for (const f in sh) for (const c in sh[f]) for (const s in sh[f][c]) { const r = sh[f][c][s]; for (const d of (r && r.disp) || []) out.push(`${f}/${c}/${s} w${d.cellW} img${!!d.img} ${d.filled||0}/${r.frames} ev${!!d.evicted}`); }
    let cc = null; try { const c = window.SwoobahXLPlay.__castS41().dispCache; cc = { warmOpen: c.warmOpen, rs: c.recordsStarted, fq: c.fillQueued, b: c.building, q: c.queued, ps: c.paintSeq }; } catch (e) {}
    return { t: performance.now() | 0, out, cc }; });
  let last = '';
  for (let i = 0; i < 120; i++) { const s = await snap(); const k = JSON.stringify(s && [s.out, s.cc && s.cc.warmOpen, s.cc && s.cc.fq]); if (k !== last) { console.log(JSON.stringify(s)); last = k; } await new Promise((r) => setTimeout(r, 50)); }
  console.log('errs', errs.length);
} finally { if (br) await br.close().catch(() => {}); if (srv) srv.kill(); }
