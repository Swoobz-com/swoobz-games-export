// v3leak.mjs: heap / WeakRef / blob-URL / own-accessor check over many cycles. node v3leak.mjs --port=5485 --n=300 --out=<json>
import puppeteer from 'puppeteer-core'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const port = +arg('port', '5485'), n = +arg('n', '300'), out = arg('out'), here = path.dirname(fileURLToPath(import.meta.url));
const tiers = arg('tiers', 'ship,sd90').split(',');
const LIB = ['v3page.js', 'v3page2.js', 'v3page3.js', 'v3page4.js', 'v3leakpage.js'].map((f) => fs.readFileSync(path.join(here, f), 'utf8')).join('\n');
const CASES0 = [['ok', 'ok'], ['fallback', '404'], ['fallback', 'corrupt'], ['fallback', 'zero'], ['cancelFlight', 'ok'], ['cancelKeepFlight', 'ok'], ['retarget', 'ok'], ['retarget', '404'], ['swap', 'ok'], ['double', 'ok']];
const CASES = arg('cases', '') ? arg('cases', '').split(',').map((x) => x.split(':')) : CASES0;
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--no-first-run', '--no-sandbox', '--js-flags=--expose-gc', '--enable-precise-memory-info'] });
const res = [];
for (const tier of tiers) for (const [kind, st] of CASES) {
  const page = await browser.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(String(e.message).slice(0, 120)));
  await page.evaluateOnNewDocument(LIB);
  await page.goto('http://127.0.0.1:' + port + '/__v.html?img=' + tier, { waitUntil: 'load' });
  try { const r = await page.evaluate((k, c, s) => window.LEAK.run(k, c, s), kind, n, st); r.errs = errs; res.push(r); console.log(JSON.stringify(r)); } catch (e) { res.push({ tier, kind, st, error: String(e.message).slice(0, 200) }); console.log('ERR', tier, kind, st, e.message.slice(0, 100)); }
  await page.close();
}
await browser.close(); fs.writeFileSync(out, JSON.stringify(res, null, 1));
