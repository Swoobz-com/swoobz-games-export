// r4unit.mjs (load weight r4, 2026-11-14): the r4 unit matrix, in a real Chrome against r4/tools/v3srv.mjs (verify-r3's
// server + tier=slow). Page library = verify-r3's v3page*.js + r4page.js. Every wrapped scenario is compared with a
// PLAIN <img> on the PNG path doing the same thing at the same moment (same tier, trigger, action), and must give:
// the same handler calls in the same order with an Event and this===im, the same final src kind / size / complete,
// the PNG's own pixels whenever it ends on a PNG, no own onload/onerror/removeAttribute left, no live blob URL
// (created == revoked), no PNG request after an early cancel, and exactly the expected number of fallbacks, each
// logged once (stats.fallback and console.warn).
//   node r4unit.mjs --port=<v3srv port> --tiers=ship,sd90 --out=<json>
// tier states: ok | slow (tier file ok after 700 ms) | 404 (missing) | corrupt | zero (0 bytes).
// triggers: sync (same task as setSrc) | flight (tier request held by the server) | flight2 (failing states: the tier
// request answered, the PNG fallback held) | after (after the first handler call).
import puppeteer from 'puppeteer-core'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const port = +arg('port'), out = arg('out'), here = path.dirname(fileURLToPath(import.meta.url));
const TIERS = arg('tiers', 'ship,sd90').split(','), STATES = arg('states', 'ok,slow,404,corrupt,zero').split(',');
const TRIGGERS = arg('triggers', 'sync,flight,flight2,after').split(',');
const ACTIONS = arg('actions', 'none,doubleSameA,doubleB,removeAttr,removeThenB,cancelNull,cancelKeep,retargetB,swapBoth').split(',');
const FAILING = ['404', 'corrupt', 'zero'], CANCEL = ['cancelNull', 'cancelKeep', 'removeAttr', 'retargetB', 'removeThenB'];
const LIB = ['v3page.js', 'v3page2.js', 'v3page3.js', 'v3page4.js', 'r4page.js'].map((f) => fs.readFileSync(path.join(here, f), 'utf8')).join('\n');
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
const norm = (s) => String(s).split('@t:').join('@p:').split('@blob:').join('@p:');   // a tier file or blob stands for its PNG
const nsrc = (s) => (s && s.startsWith('t:') ? 'p:' + s.slice(2) : s && s.startsWith('blob:') ? 'p:' + s.slice(5) : s);
function verdict(o, p) {
  const s = o.spec, d = [];
  if (o.error || !p || p.error) return ['ERROR ' + (o.error || (p && p.error) || 'no plain baseline')];
  const cw = o.calls.map(norm), cp = p.calls.map(norm);
  if (JSON.stringify(cw) !== JSON.stringify(cp)) d.push('calls wrap=' + JSON.stringify(cw) + ' plain=' + JSON.stringify(cp));
  if (o.calls.some((c) => c.indexOf('!') >= 0)) d.push('handler without Event/this: ' + JSON.stringify(o.calls));
  if (nsrc(o.fin.src) !== nsrc(p.fin.src) || o.fin.nw !== p.fin.nw || o.fin.nh !== p.fin.nh || o.fin.complete !== p.fin.complete) d.push('fin wrap=' + JSON.stringify(o.fin) + ' plain=' + JSON.stringify(p.fin));
  if (String(o.fin.src).startsWith('p:') && o.px && p.px && o.px.hash !== p.px.hash) d.push('PNG pixels differ');
  if (o.own.onload || o.own.onerror || o.own.removeAttribute) d.push('own property left ' + JSON.stringify(o.own));
  if (o.errs.length) d.push('pageerror ' + o.errs[0]);
  if (o.urls.live > 0 || o.urls.create !== o.urls.revoke) d.push('blob urls create ' + o.urls.create + ' revoke ' + o.urls.revoke + ' live ' + o.urls.live);
  const early = s.trigger === 'sync' || s.trigger === 'flight', pngA = o.srv.filter((x) => x.startsWith('p:dot')).length;
  if (early && CANCEL.includes(s.action) && pngA > 0) d.push('PNG request after cancel: ' + JSON.stringify(o.srv));
  const dbl = s.action.startsWith('double');
  const exp = FAILING.includes(s.tierState) ? ((early && (CANCEL.includes(s.action) || dbl)) ? 0 : 1) + (dbl ? 1 : 0) : 0;
  if (o.stats.fallback.length !== exp || o.warns !== exp) d.push('fallbacks ' + o.stats.fallback.length + ' warns ' + o.warns + ' expected ' + exp);
  if (FAILING.includes(s.tierState) && s.action === 'none' && pngA !== 1) d.push('PNG requests ' + pngA + ' (expected 1)');
  return d;
}
const plain = new Map(), rows = [];
const key = (s) => [s.tier, s.trigger, s.action].join('|');
for (const tier of TIERS) for (const trigger of TRIGGERS) for (const action of ACTIONS) {
  const p = await one({ tier, trigger, action, handlers: 'before', arm: 'plain', tierState: 'ok', cc: 0 });
  plain.set(key(p.spec || { tier, trigger, action }), p); rows.push(p);
  for (const st of STATES) {
    if (trigger === 'flight2' && !FAILING.includes(st)) continue;   // no PNG fallback flight exists when the tier file loads
    const o = await one({ tier, trigger, action, handlers: 'before', arm: 'wrap', tierState: st, cc: 0 });
    o.diff = verdict(o, p); rows.push(o);
  }
}
await browser.close();
const tally = {};
for (const o of rows) if (o.spec && o.spec.arm === 'wrap') { const t = (tally[o.spec.tier] = tally[o.spec.tier] || { cases: 0, fail: 0 }); t.cases++; if (o.diff.length) t.fail++; }
fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, JSON.stringify(rows));
for (const o of rows) if (o.diff && o.diff.length) console.log(' - ' + [o.spec.tier, o.spec.tierState, o.spec.trigger, o.spec.action].join('/') + ' :: ' + o.diff.join(' ;; ').slice(0, 400));
for (const t of Object.keys(tally)) console.log('TIER ' + t + ' CASES ' + tally[t].cases + ' FAIL ' + tally[t].fail);
