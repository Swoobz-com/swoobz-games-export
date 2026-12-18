// B1 W3: proof that each stripped stylesheet parses to the SAME CSSOM as its source in Chrome (rule count + every rule's cssText, in order).
// node tools/cssom-eq.mjs <out.json>
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { FILES, outOf } from './cssstrip.mjs';
const puppeteer = createRequire('C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/package.json')('puppeteer-core');
const TREE = new URL('../tree/', import.meta.url);
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', userDataDir: mkdtempSync(join(tmpdir(), 'b1eq-')), args: ['--no-sandbox'] });
const page = await browser.newPage(); await page.goto('about:blank');
const res = {}; let bad = 0;
for (const f of FILES) {
  const a = readFileSync(new URL(f, TREE), 'utf8'), b = readFileSync(new URL(outOf(f), TREE), 'utf8');
  const r = await page.evaluate((a, b) => {
    const ser = t => { const s = new CSSStyleSheet(); s.replaceSync(t); const out = []; const walk = rs => { for (const x of rs) { out.push(x.cssText); } }; walk(s.cssRules); return out; };
    const A = ser(a), B = ser(b); let first = -1; for (let i = 0; i < Math.max(A.length, B.length); i++) if (A[i] !== B[i]) { first = i; break; }
    return { rules: [A.length, B.length], chars: [A.join('').length, B.join('').length], equal: first < 0, firstDiff: first < 0 ? null : [A[first]?.slice(0, 300), B[first]?.slice(0, 300)] };
  }, a, b);
  res[f] = r; if (!r.equal) bad++; console.log(r.equal ? 'EQUAL' : 'DIFF ', f, JSON.stringify(r.rules), JSON.stringify(r.chars), r.firstDiff ? JSON.stringify(r.firstDiff) : '');
}
await browser.close();
console.log(bad ? `CSSOM DIFF ${bad}` : 'CSSOM EQUAL (all files)');
writeFileSync(process.argv[2], JSON.stringify(res, null, 1)); process.exit(bad ? 1 : 0);
