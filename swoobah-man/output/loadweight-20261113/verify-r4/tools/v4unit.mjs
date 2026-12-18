// v4unit.mjs (verotty r4): wrap-vs-plain matrix, own comparator (v4cmp.mjs). node v4unit.mjs --port= --tiers= --states= --triggers= --actions= --out= [--handlers=before]
import puppeteer from 'puppeteer-core'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { verdict } from './v4cmp.mjs';
const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const list = (k, d) => arg(k, d).split(',').filter(Boolean);
const port = +arg('port'), out = arg('out'), here = path.dirname(fileURLToPath(import.meta.url));
const tiers = list('tiers', 'ship,sd90'), states = list('states', 'ok,slow,404,corrupt,zero'), triggers = list('triggers', 'sync,micro,flight,flight2,after');
const actions = list('actions', 'none'), hs = arg('handlers', 'before');
const FAILING = ['404', 'corrupt', 'zero'];
const LIB = ['v3page.js', 'v3page2.js', 'v3page3.js', 'v3page4.js', 'v4page.js', 'v4acts.js', 'v4acts2.js', 'v4fin.js'].map((f) => fs.readFileSync(path.join(here, f), 'utf8')).join('\n');
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--no-first-run', '--no-sandbox'] });
async function one(spec) {
  const page = await browser.newPage(); const errs = [];
  page.on('pageerror', (e) => errs.push(String(e && e.message).slice(0, 160)));
  await page.evaluateOnNewDocument(LIB);
  try {
    await page.goto('http://127.0.0.1:' + port + '/__v.html?img=' + spec.tier, { waitUntil: 'load', timeout: 20000 });
    const o = await page.evaluate((s) => window.V3.run(s), spec); o.errs = errs; return o;
  } catch (e) { return { spec, error: String(e && e.message).slice(0, 200), errs }; } finally { await page.close(); }
}
const rows = []; let n = 0, bad = 0;
for (const tier of tiers) for (const trigger of triggers) for (const action of actions) {
  const p = await one({ tier, trigger, action, handlers: hs, arm: 'plain', tierState: 'ok', cc: 0 }); rows.push(p);
  for (const st of states) {
    if (trigger === 'flight2' && !FAILING.includes(st)) continue;
    const o = await one({ tier, trigger, action, handlers: hs, arm: 'wrap', tierState: st, cc: 0 });
    o.diff = verdict(o, p); rows.push(o); n++;
    if (o.diff.length) { bad++; console.log(' - ' + [tier, st, trigger, action].join('/') + ' :: ' + o.diff.join(' ;; ').slice(0, 420)); }
  }
}
await browser.close(); fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, JSON.stringify(rows));
console.log('WRAP SCENARIOS ' + n + ' DIVERGENT ' + bad + ' tiers=' + tiers + ' triggers=' + triggers + ' actions=' + actions.length);
