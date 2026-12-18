// r4leak.mjs (load weight r4): blob-URL / own-property / GC check over n cycles of each kind.
//   node r4leak.mjs --port=<v3srv port> --n=100 --tiers=sd90,ship --out=<json>
import puppeteer from 'puppeteer-core'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const port = +arg('port'), n = +arg('n', '100'), out = arg('out'), here = path.dirname(fileURLToPath(import.meta.url));
const tiers = arg('tiers', 'sd90').split(',');
const LIB = ['v3page.js', 'v3page2.js', 'v3page3.js', 'v3page4.js', 'r4page.js', 'r4leakpage.js'].map((f) => fs.readFileSync(path.join(here, f), 'utf8')).join('\n');
const CASES0 = 'ok:ok,fallback:404,fallback:corrupt,fallback:zero,cancelFlight:ok,cancelKeepFlight:ok,retarget:ok,retarget:404,swap:ok,double:ok,doubleSame:ok,doubleFlight:ok,doubleAfter:ok,doubleAfter:404,removeSync:ok,removeFlight:ok,removeAfter:ok';
const CASES = arg('cases', CASES0).split(',').map((x) => x.split(':'));
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--no-first-run', '--no-sandbox', '--js-flags=--expose-gc'] });
const res = []; let bad = 0;
for (const tier of tiers) for (const [kind, st] of CASES) {
  const page = await browser.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(String(e.message).slice(0, 120)));
  await page.evaluateOnNewDocument(LIB);
  await page.goto('http://127.0.0.1:' + port + '/__v.html?img=' + tier, { waitUntil: 'load' });
  try {
    const r = await page.evaluate((k, c, s) => window.LEAK.run(k, c, s), kind, n, st); r.errs = errs;
    r.ok = r.blobCreated === r.blobRevoked && r.blobLive === 0 && r.ownLeft === 0 && r.aliveAfterGc === 0 && errs.length === 0;
    if (!r.ok) bad++; res.push(r); console.log((r.ok ? 'OK  ' : 'BAD ') + JSON.stringify(r));
  } catch (e) { bad++; res.push({ tier, kind, st, error: String(e.message).slice(0, 200) }); console.log('ERR', tier, kind, st, e.message.slice(0, 100)); }
  await page.close();
}
await browser.close(); fs.writeFileSync(out, JSON.stringify(res, null, 1));
console.log('LEAK RUNS ' + res.length + ' BAD ' + bad);
