// v4leak.mjs (verotty r4): node v4leak.mjs --port= --n=100 --tiers=sd90,ship --out= [--cases=kind:state,...]
import puppeteer from 'puppeteer-core'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const port = +arg('port'), n = +arg('n', '100'), out = arg('out'), here = path.dirname(fileURLToPath(import.meta.url)), tiers = arg('tiers', 'sd90').split(',');
const LIB = ['v3page.js', 'v3page2.js', 'v3page3.js', 'v3page4.js', 'v4page.js', 'v4fin.js', 'v4leakA.js', 'v4leakB.js'].map((f) => fs.readFileSync(path.join(here, f), 'utf8')).join('\n');
const C0 = 'ok:ok,ok:404,ok:corrupt,ok:zero,cancelFlight:ok,retarget:ok,swap:ok,double:ok,double:404,doubleSame:ok,triple:ok,doubleFlight:ok,doubleFlight:404,doubleAfter:ok,removeSync:ok,removeFlight:ok,removeAfter:ok,removeThenB:ok,bypassSync:ok,bypassFlight:ok,setAttrFlight:ok,srcSameSync:ok,otherAttr:ok';
const cases = arg('cases', C0).split(',').map((x) => x.split(':'));
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--no-first-run', '--no-sandbox', '--js-flags=--expose-gc'] });
const res = [];
for (const tier of tiers) for (const [kind, st] of cases) for (const arm of ['plain', 'wrap']) {
  const page = await browser.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(String(e.message).slice(0, 120)));
  await page.evaluateOnNewDocument(LIB);
  await page.goto('http://127.0.0.1:' + port + '/__v.html?img=' + tier, { waitUntil: 'load' });
  try { const r = await page.evaluate((k, c, s, a) => window.LEAK.run(k, c, s, a), kind, n, st, arm); r.errs = errs.length; res.push(r); console.log(JSON.stringify(r)); }
  catch (e) { res.push({ tier, kind, st, arm, error: String(e.message).slice(0, 160) }); console.log('ERR', tier, kind, st, arm, e.message.slice(0, 100)); }
  await page.close();
}
await browser.close(); fs.writeFileSync(out, JSON.stringify(res, null, 1)); console.log('LEAK ROWS ' + res.length);
