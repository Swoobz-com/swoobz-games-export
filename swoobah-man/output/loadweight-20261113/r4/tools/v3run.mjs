// v3run.mjs (verotty r3; r4 copy also loads r4page.js so a blob is named by its picture): matrix driver. node v3run.mjs --port=5481 --tiers=ship,sd90 --states=ok,404,corrupt,zero --triggers=sync,micro,flight --actions=cancelNull,retargetB --handlers=before --out=<json>
import puppeteer from 'puppeteer-core'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const list = (k, d) => arg(k, d).split(',').filter(Boolean);
const port = +arg('port', '5481'), out = arg('out'), here = path.dirname(fileURLToPath(import.meta.url));
const tiers = list('tiers', 'ship'), states = list('states', 'ok'), triggers = list('triggers', 'sync'), actions = list('actions', 'none'), handlers = list('handlers', 'before');
const arms = list('arms', 'plain,wrap'), qs = arg('q', '');
const LIB = ['v3page.js', 'v3page2.js', 'v3page3.js', 'v3page4.js', 'r4page.js'].map((f) => fs.readFileSync(path.join(here, f), 'utf8')).join('\n');
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--no-first-run', '--no-sandbox'] });
const res = [];
async function one(spec) {
  const page = await browser.newPage(); const errs = [];
  page.on('pageerror', (e) => errs.push(String(e && e.message).slice(0, 160)));
  await page.evaluateOnNewDocument(LIB);
  try {
    await page.goto('http://127.0.0.1:' + port + '/__v.html?img=' + spec.tier + qs, { waitUntil: 'load', timeout: 20000 });
    const o = await page.evaluate((s) => window.V3.run(s), spec); o.errs = errs; return o;
  } catch (e) { return { spec, error: String(e && e.message).slice(0, 200), errs }; } finally { await page.close(); }
}
const reps = +arg('reps', '1');
for (let rep = 0; rep < reps; rep++) for (const tier of tiers) for (const trigger of triggers) for (const action of actions) for (const h of handlers) for (const arm of arms) for (const st of (arm === 'plain' ? ['ok'] : states)) {
  res.push(await one({ rep, tier, trigger, action, handlers: h, arm, tierState: st, cc: +arg('cc', '0') }));
}
await browser.close(); fs.writeFileSync(out, JSON.stringify(res)); console.log('scenarios', res.length, '->', out);
