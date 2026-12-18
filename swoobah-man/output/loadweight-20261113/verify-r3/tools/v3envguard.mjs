// v3envguard.mjs (verotty r3): line 5, direct. Serves a scratch envworld.js that exports loadImage and spies on safeEnvUrl's argument types.
// node v3envguard.mjs --port=5489 --spy=<scratch envworld.v3spy.js> --out=<json>
import puppeteer from 'puppeteer-core'; import fs from 'node:fs'; import { spawn } from 'node:child_process'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const port = +arg('port'), spy = arg('spy'), out = arg('out'), here = path.dirname(fileURLToPath(import.meta.url));
const W = 'C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man';
const srv = spawn('node', ['v3srv.mjs', W, String(port), '--ovr=/js/envworld.js=' + spy], { cwd: here, stdio: 'ignore' }); await new Promise((r) => setTimeout(r, 1200));
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--no-first-run', '--no-sandbox'] });
const L = 'assets/env-world/zone1/layers/S08.png', PLATE = 'characterpacman/board-plate-XL.png';
const CASES = [['env-png', L], ['upper-PNG', L.replace('.png', '.PNG')], ['query-v', L + '?v=2'], ['hash', L + '#x'], ['trailing-space', L + ' '], ['abs-slash', '/' + L], ['empty-seg', 'assets/env-world//zone1/layers/S08.png'],
  ['dotdot-out', 'assets/env-world/zone1/../../../' + PLATE], ['enc-dotdot', 'assets/env-world/zone1/layers/%2e%2e/S08.png'], ['evil-origin', 'http://evil.example/a.png'], ['proto-rel', '//evil.example/a.png'],
  ['plate', PLATE], ['plate-upper', PLATE.replace('.png', '.PNG')], ['plate-query', PLATE + '?x=1'], ['other-png', 'assets/pellets/dot.png'], ['long-300', 'assets/env-world/zone1/layers/' + 'a'.repeat(300) + '.png'],
  ['js-not-png', 'assets/env-world/zone1/layers/S08.js'], ['nonstr-undefined', '@undefined'], ['nonstr-null', '@null'], ['nonstr-123', '@123'], ['nonstr-true', '@true'], ['nonstr-obj', '@({toString:function(){return "' + L + '"}})'], ['nonstr-arr', '@["' + L + '"]']];
const res = [];
try {
  for (const [name, u] of CASES) {
    const page = await browser.newPage(); const cdp = await page.createCDPSession(); await cdp.send('Network.enable'); await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
    let cur = []; cdp.on('Network.requestWillBeSent', (e) => cur.push(e.request.url));
    await page.goto('http://127.0.0.1:' + port + '/__e.html', { waitUntil: 'load', timeout: 30000 });
    await page.waitForFunction('window.__v3', { timeout: 10000, polling: 50 });
    cur = []; const expr = u.startsWith('@') ? u.slice(1) : JSON.stringify(u);
    const r = await page.evaluate('(function(){window.__sev=[];var thrown=null;try{window.__v3.loadImage(' + expr + ',function(){},null);}catch(e){thrown=String(e&&e.message);}return {thrown:thrown,sev:window.__sev.slice()};})()');
    await new Promise((x) => setTimeout(x, 300));
    const reqs = cur.map((x) => x.replace('http://127.0.0.1:' + port + '/', '/').slice(0, 130));
    res.push({ name, in: u.slice(0, 90), thrown: r.thrown, sevTypes: [...new Set(r.sev)], sevCalls: r.sev.length, requests: reqs });
    console.log(name.padEnd(17), '| thrown', r.thrown, '| safeEnvUrl types', JSON.stringify([...new Set(r.sev)]), '| ->', JSON.stringify(reqs));
    await page.close();
  }
} finally { await browser.close(); srv.kill(); }
fs.writeFileSync(out, JSON.stringify(res, null, 1));
