// B1: are the elements that render in Anton / Geist / Geist Mono visible? node tools/legacyvis.mjs <port> <vp>
import { createRequire } from 'node:module'; import { mkdtemp } from 'node:fs/promises'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
const puppeteer = createRequire('C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/package.json')('puppeteer-core');
const [port, vp = 'iphone'] = process.argv.slice(2);
const V = vp === 'iphone' ? { width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true } : { width: 1440, height: 900, deviceScaleFactor: 1 };
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', userDataDir: await mkdtemp(join(tmpdir(), 'b1l-')), args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport(V); await p.goto(`http://127.0.0.1:${port}/?look=n`, { waitUntil: 'networkidle0' });
await p.waitForFunction(() => window.__lkn && document.fonts.status === 'loaded'); await new Promise(r => setTimeout(r, 1500));
const scan = () => p.evaluate(() => {
  const out = []; const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let t; (t = w.nextNode());) { const s = t.textContent.trim(); if (!s) continue; const e = t.parentElement, cs = getComputedStyle(e); const fam = cs.fontFamily.split(',')[0].replace(/"/g, '').trim();
    if (!/Anton|Geist/.test(fam) || cs.display === 'none' || !e.getClientRects().length) continue;
    let op = 1, vis = cs.visibility, clip = null; for (let a = e; a; a = a.parentElement) { const c = getComputedStyle(a); op *= +c.opacity; if (c.clipPath !== 'none' || (c.clip && c.clip !== 'auto')) clip = a.id || a.className.toString().slice(0, 20); }
    const r = e.getBoundingClientRect(); const cx = r.left + r.width / 2, cy = r.top + r.height / 2; const top = document.elementFromPoint(cx, cy);
    out.push({ fam, txt: s.slice(0, 18), el: (e.id || e.className.toString()).slice(0, 24), op: +op.toFixed(3), vis, clip, rect: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)], onTop: top === e || e.contains(top), top: top && (top.id || top.className.toString().slice(0, 24)) }); }
  return out.filter(x => x.vis === 'visible'); });
const res = { load: await scan() };
const tapSel = async s => { const r = await p.evaluate(s => { const e = document.querySelector(s); if (!e) return null; const q = e.getBoundingClientRect(); return [q.left + q.width / 2, q.top + q.height / 2]; }, s); if (!r) return; if (V.hasTouch) await p.touchscreen.tap(...r); else await p.mouse.click(...r); await new Promise(r => setTimeout(r, 900)); };
for (const [name, open, close] of [['fair', '#lknSeal', '#dFair .close'], ['rules', '#v2Help', null], ['menu', '#v2Menu', '#lknDrawerX'], ['history', '#openHistory', '#dHistory .close'], ['auto', '#v2Auto', '#lknAutoClose'], ['safe', '#lknSafe', null]]) {
  if (name === 'history') { await tapSel('#v2Menu'); }
  await tapSel(open); res[name] = await scan();
  if (close) await p.evaluate(q => { const e = document.querySelector(q); if (e) e.click(); }, close); else await p.keyboard.press('Escape'); await new Promise(r => setTimeout(r, 600));
}
console.log(JSON.stringify(res));
await b.close();
