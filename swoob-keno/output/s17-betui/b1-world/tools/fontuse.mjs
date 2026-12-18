// B1: which font faces load + which visible elements render text in each family, and the set of characters per family. node tools/fontuse.mjs <port> <vp>
import { createRequire } from 'node:module'; import { mkdtemp } from 'node:fs/promises'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
const puppeteer = createRequire('C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/package.json')('puppeteer-core');
const [port, vp = 'iphone'] = process.argv.slice(2);
const V = vp === 'iphone' ? { width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true } : { width: 1440, height: 900, deviceScaleFactor: 1 };
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', userDataDir: await mkdtemp(join(tmpdir(), 'b1f-')), args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport(V); await p.goto(`http://127.0.0.1:${port}/?look=n`, { waitUntil: 'networkidle0' });
await p.waitForFunction(() => window.__lkn && document.fonts.status === 'loaded'); await new Promise(r => setTimeout(r, 1500));
console.log(JSON.stringify(await p.evaluate(() => {
  const faces = [...document.fonts].map(f => `${f.family} ${f.weight} ${f.status} ${f.unicodeRange.slice(0, 30)}`);
  const fam = {};
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let t; (t = w.nextNode());) { const s = t.textContent.replace(/\s+/g, ''); if (!s) continue; const e = t.parentElement, cs = getComputedStyle(e);
    if (cs.display === 'none' || !e.getClientRects().length) continue; const f = cs.fontFamily.split(',')[0].replace(/"/g, '').trim() + ' ' + cs.fontWeight;
    const o = fam[f] || (fam[f] = { n: 0, ex: [] }); o.n++; if (o.ex.length < 6) o.ex.push((e.id || e.className || e.tagName).toString().slice(0, 30) + ':' + s.slice(0, 16)); }
  return { faces, fam };
}), null, 1));
await b.close();
