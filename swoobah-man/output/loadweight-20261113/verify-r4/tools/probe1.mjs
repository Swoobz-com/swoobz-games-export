// probe1.mjs: ad-hoc single scenarios. node probe1.mjs --port= --spec='{"tier":"ship",...}' [--png=404] [--reps=1]
import puppeteer from 'puppeteer-core'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const here = path.dirname(fileURLToPath(import.meta.url)), port = +arg('port'), specs = JSON.parse(arg('specs'));
const LIB = ['v3page.js', 'v3page2.js', 'v3page3.js', 'v3page4.js', 'v4page.js', 'v4acts.js', 'v4acts2.js', 'v4fin.js'].map((f) => fs.readFileSync(path.join(here, f), 'utf8')).join('\n');
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--no-first-run', '--no-sandbox'] });
for (const spec of specs) {
  const page = await browser.newPage(); await page.evaluateOnNewDocument(LIB); if (spec.pngState) await page.evaluateOnNewDocument('(function(){var f0=window.fetch;window.fetch=function(u,o){return f0(String(u).replace("png=ok","png=' + spec.pngState + '"),o);};})()');
  await page.goto('http://127.0.0.1:' + port + '/__v.html?img=' + spec.tier, { waitUntil: 'load' });

  const o = await page.evaluate((s) => window.V3.run(s), spec);
  console.log(JSON.stringify({ spec: [spec.tier, spec.arm, spec.tierState, spec.pngState, spec.trigger, spec.action].join('/'), calls: o.calls, fin: [o.fin.src, o.fin.nw, o.fin.complete], srv: o.srv, fb: o.stats.fallback.length, own: o.own, probes: o.probes }));
  await page.close();
}
await browser.close();
