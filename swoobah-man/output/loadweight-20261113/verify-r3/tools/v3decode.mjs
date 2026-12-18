// v3decode.mjs (verotty r3, line 3): img.decode() after settle (success/fallback/cancel/takeover) + early decode, wrapper vs plain. node v3decode.mjs --port=5485 --out=<json>
import puppeteer from 'puppeteer-core'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const port = +arg('port', '5485'), out = arg('out'), here = path.dirname(fileURLToPath(import.meta.url));
const LIB = ['v3page.js'].map((f) => fs.readFileSync(path.join(here, f), 'utf8')).join('\n');
const CASE = "(async function(cs,wrap){var V=window.V3,A=V.A,B=V.B,IT=window.SwoobahImgTier,im=new Image(),ev=[];var fin=new Promise(function(r){im.onload=function(){ev.push('load');r(1)};im.onerror=function(){ev.push('error');r(2)}});"
 + "function put(s){if(wrap)IT.setSrc(im,s);else im.src=s}"
 + "var dec=function(){return im.decode().then(function(){return 'ok'},function(e){return 'rej:'+(e&&e.name)})};var d1=null,d0=null;"
 + "if(cs==='settle'){put(A);await Promise.race([fin,V.sleep(2500)]);await V.sleep(20);d1=await dec()}"
 + "else if(cs==='cancel'){put(A);im.onload=null;im.onerror=null;im.src='';await V.sleep(300);d1=await dec()}"
 + "else if(cs==='takeover'){put(A);im.src=B;await Promise.race([fin,V.sleep(2500)]);await V.sleep(20);d1=await dec()}"
 + "else if(cs==='early'){put(A);d0=await dec();await V.sleep(300);d1=await dec()}"
 + "var own=!!(Object.getOwnPropertyDescriptor(im,'onload')||Object.getOwnPropertyDescriptor(im,'onerror'));"
 + "return {cs:cs,wrap:wrap,ev:ev,d0:d0,d1:d1,nw:im.naturalWidth,nh:im.naturalHeight,complete:im.complete,own:own,src:(im.currentSrc||'').split('/').slice(-2).join('/').slice(0,30)}})";
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--no-first-run', '--no-sandbox'] });
const res = [];
for (const tier of ['ship', 'sd90']) for (const st of ['ok', '404', 'corrupt', 'zero']) for (const cs of ['settle', 'cancel', 'takeover', 'early']) for (const wrap of [false, true]) {
  if (!wrap && (tier !== 'ship' || st !== 'ok')) continue;
  const page = await browser.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(String(e.message).slice(0, 120))); await page.evaluateOnNewDocument(LIB);
  await page.goto('http://127.0.0.1:' + port + '/__v.html?img=' + tier, { waitUntil: 'load' });
  await page.evaluate("V3.ctl('reset').then(function(){return V3.ctl('cfg?hold=0&png=ok&tier=" + st + "')})");
  let r; try { r = await page.evaluate('(' + CASE + ')(' + JSON.stringify(cs) + ',' + wrap + ')'); } catch (e) { r = { error: String(e.message).slice(0, 120) }; }
  r.tier = tier; r.st = st; r.errs = errs; res.push(r); await page.close();
}
await browser.close(); fs.writeFileSync(out, JSON.stringify(res, null, 1));
const plain = {}; for (const r of res) if (!r.wrap) plain[r.cs] = r;
for (const r of res) if (r.wrap) { const p = plain[r.cs]; const same = JSON.stringify([r.ev, r.d0, r.d1, r.nw, r.nh, r.complete]) === JSON.stringify([p.ev, p.d0, p.d1, p.nw, p.nh, p.complete]);
  console.log(r.tier, r.st, r.cs, same ? 'SAME' : 'DIFF', '| wrap', JSON.stringify([r.ev, r.d0, r.d1, r.nw + 'x' + r.nh, r.complete, 'own=' + r.own]), same ? '' : '| plain ' + JSON.stringify([p.ev, p.d0, p.d1, p.nw + 'x' + p.nh, p.complete]), r.errs.length ? 'ERRS ' + r.errs : ''); }
