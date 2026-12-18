// vsec.mjs (verotty): line 5. Hostile ?img= values and hostile env manifests. Records EVERY request the page makes (CDP, incl. off-origin).
// usage: node vsec.mjs --root=<scratch root> --port=<n> --mode=img|manifest --out=<json>
import puppeteer from 'puppeteer-core'; import fs from 'node:fs'; import { spawn } from 'node:child_process'; import path from 'node:path';
const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const root = arg('root'), port0 = +arg('port'), mode = arg('mode'), out = arg('out');
const here = path.dirname(new URL(import.meta.url).pathname.replace(/^[/]([A-Za-z]:)/, '$1'));
const IMG = ['', 'ship', 'png', 'PNG', 'Png', '%20Png+', '+png+', 'pNg%09', 'p%6eg', '%50NG', 'png%0a', 'png%c2%a0', '%ef%bb%bfpng', '%', '%E0%A4%A', 'png%', 'png%zz', 'ship%', '%00png', 'SHIP', '__proto__', 'constructor', 'toString', 'hasOwnProperty', 'valueOf', 'prototype',
  '../../../etc/passwd', '..%2F..%2Fjs%2Fxlmath.js', '%2e%2e/%2e%2e/', '..%5c..%5c', 'http://evil.example/x', '//evil.example/x', 'https%3A%2F%2Fevil.example%2F',
  'javascript:alert(1)', 'data:text/html,x', 'ship%00', 'ship%20', 'png%00', 'png%20', 'png/', 'ship/../png', 'ship;png', '%73hip', 'webp90/../ship',
  'A'.repeat(10000), 'A'.repeat(200000), 'ship&img=png', 'png&img=ship', 'x&img=png', 'sd90%00', 'ship#png'];
const MAN = [['num', '123', '"layers/S01.png"'], ['null', 'null', '"layers/S01.png"'], ['true', 'true', '"layers/S01.png"'], ['obj', '{"a":1}', '"layers/S01.png"'], ['arr', '["layers/S01.png"]', '"layers/S01.png"'], ['v-suffix', 'layers/S01.png?v=2'], ['upper-ext2', 'layers/S01.Png'], ['enc-slash', 'layers%2fS01.png'], ['enc-dotdot-up', '%2e%2e%2fcharacterpacman%2fboard-plate-XL.png'], ['plate-path', '../../characterpacman/board-plate-XL.png'], ['env-dir-prefix-escape', '../env-world-evil/a.png'], ['zone-sibling', '../zone1/clean/S15-under.png'], ['traversal', '../../../characterpacman/board-plate-XL.png'], ['absolute', '/characterpacman/board-plate-XL.png'], ['evil-origin', 'http://evil.example/a.png'],
  ['proto-relative', '//evil.example/a.png'], ['encoded-dots', 'layers/%2e%2e/%2e%2e/S01.png'], ['query', 'layers/S01.png?x=1'], ['backslash', 'layers/..' + String.fromCharCode(92) + 'S01.png'],
  ['upper-ext', 'layers/S01.PNG'], ['dot-dir', 'layers/.hid/S01.png'], ['ctrl', 'layers/S01.png%00.png'], ['webp-ext', 'layers/S01.webp'], ['double-ext', 'layers/S01.png.png']];
async function once(label, q, rules, port) {
  const child = spawn('node', ['vfault.mjs', root, String(port), ...rules], { cwd: here, stdio: 'ignore' }); await new Promise((r) => setTimeout(r, 1000));
  const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--no-first-run', '--no-sandbox'] });
  const res = { label, q: q.length > 80 ? q.slice(0, 40) + '...(len ' + q.length + ')' : q };
  try {
    const page = await browser.newPage(); await page.setViewport({ width: 1600, height: 900 });
    const cdp = await page.createCDPSession(); await cdp.send('Network.enable'); await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
    const urls = []; cdp.on('Network.requestWillBeSent', (e) => urls.push(e.request.url));
    const cons = []; page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') cons.push(m.text().slice(0, 200)); });
    await page.goto('http://localhost:' + port + '/boardxl.html' + (q ? '?' + q : ''), { waitUntil: 'load', timeout: 60000 }).catch((e) => { res.gotoErr = String(e).slice(0, 100); });
    await page.waitForFunction('window.SwoobahXLPlay && window.SwoobahXLPlay.__artReady && window.SwoobahXLPlay.__artReady().all === true', { timeout: 30000, polling: 200 }).catch(() => { res.artTimeout = true; });
    if (/env=new/.test(q)) await page.waitForFunction('window.SwoobahEnvWorld && window.SwoobahEnvWorld.census && window.SwoobahEnvWorld.census().settled', { timeout: 30000, polling: 200 }).catch(() => { res.envTimeout = true; });
    await new Promise((r) => setTimeout(r, 1500));
    res.tier = await page.evaluate('window.SwoobahImgTier ? { tier: window.SwoobahImgTier.tier, active: window.SwoobahImgTier.active, fb: window.SwoobahImgTier.stats().fallback.length } : null').catch(() => null);
    res.census = await page.evaluate('window.SwoobahEnvWorld && window.SwoobahEnvWorld.census ? (() => { const c = window.SwoobahEnvWorld.census(); return { settled: c.settled, zones: (c.zones || []).map(z => ({ id: z.id, ready: z.ready })) }; })() : null').catch(() => null);
    const http = urls.filter((u) => /^https?:/.test(u)); const origin = 'http://localhost:' + port;
    res.n = http.length; res.offOrigin = http.filter((u) => !u.startsWith(origin + '/'));
    res.paths = http.map((u) => u.slice(origin.length)); res.consoleSample = cons.slice(0, 4);
  } finally { await browser.close(); child.kill(); }
  return res;
}
const results = []; let port = port0;
if (mode === 'img') {
  const base = await once('baseline-default', '', [], port++); results.push(base);
  const baseSet = new Set(base.paths.filter((p) => !p.startsWith('/boardxl.html')));
  for (const v of (arg('only','')==='none'?[]:IMG)) {
    const r = await once('img=' + (v.length > 30 ? v.slice(0, 20) + '...(' + v.length + ')' : v), 'img=' + v, [], port++);
    const set = new Set(r.paths.filter((p) => !p.startsWith('/boardxl.html')));
    r.extra = [...set].filter((p) => !baseSet.has(p)).slice(0, 5); r.missing = [...baseSet].filter((p) => !set.has(p)).length;
    results.push(r); console.log(r.label, '| tier', JSON.stringify(r.tier), '| n', r.n, 'extra', r.extra.length, 'missing', r.missing, 'offOrigin', r.offOrigin.length, r.gotoErr || '', r.artTimeout ? 'ART-TIMEOUT' : '');
  }
} else {
  const base = await once('baseline-env', 'env=new', [], port++); results.push(base);
  const baseSet = new Set(base.paths.filter((p) => !p.startsWith('/boardxl.html'))); console.log('baseline-env n', base.n, JSON.stringify(base.census));
  for (const [name, val, from] of MAN) {
    const r = await once('manifest-' + name, 'env=new', ['--rule=assets/env-world/zone2/manifest[.]json::json:' + (from || 'layers/S01.png') + '=>' + val], port++);
    const set = new Set(r.paths.filter((p) => !p.startsWith('/boardxl.html')));
    r.extra = [...set].filter((p) => !baseSet.has(p)).slice(0, 6); r.missing = [...baseSet].filter((p) => !set.has(p)).slice(0, 4);
    results.push(r); console.log(r.label, '| census', JSON.stringify(r.census && r.census.zones), '| n', r.n, 'extra', JSON.stringify(r.extra), 'missing', r.missing.length, 'offOrigin', r.offOrigin.length, '| console', JSON.stringify(r.consoleSample.slice(0, 2)).slice(0, 160));
  }
}
fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, JSON.stringify(results, null, 1));
