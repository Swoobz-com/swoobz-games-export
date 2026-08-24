/* The old 25x50 game still boots, and the five tiers read truthfully.
 * Adding a profile changes the money file the LIVE game loads, so this checks
 * the thing a player sees: five buttons, right labels, right default pressed,
 * no page errors. node _qa-xl-tiers.mjs */
import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';
const PORT = 5356;
const MIME = { '.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.json':'application/json' };
const srv = createServer((q,r)=>{ try {
  let rel = normalize(decodeURIComponent(q.url.split('?')[0]));
  while (rel[0] === '/' || rel.charCodeAt(0) === 92) rel = rel.slice(1);
  const b = readFileSync(join(process.cwd(), rel || 'index.html'));
  r.writeHead(200,{'Content-Type':MIME[extname(rel)]||'application/octet-stream'}); r.end(b);
} catch { r.writeHead(404); r.end('x'); }});
await new Promise(r=>srv.listen(PORT,r));
const br = await puppeteer.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--no-sandbox']});
let fails=0; const ok=(n,p,e)=>{ if(!p)fails++; console.log((p?'  PASS  ':'  FAIL  ')+n+(e?'   '+e:'')); };
try {
  const p = await br.newPage();
  const errs=[]; p.on('pageerror',e=>errs.push(String(e).split('\n')[0]));
  await p.setViewport({width:1500,height:950,deviceScaleFactor:1});
  await p.goto(`http://127.0.0.1:${PORT}/index.html`,{waitUntil:'networkidle0'});
  await new Promise(r=>setTimeout(r,1500));
  const tiers = await p.$$eval('#profiles button', bs => bs.map(b=>({
    label: b.childNodes[0].textContent.trim(),
    small: b.querySelector('small').innerText.replace(/\n/g,' / '),
    pressed: b.getAttribute('aria-pressed')==='true',
    width: Math.round(b.getBoundingClientRect().width),
  })));
  console.log('');
  tiers.forEach(t=>console.log('   '+(t.pressed?'>':' ')+' '+t.label.padEnd(9)+t.small.padEnd(28)+t.width+'px'));
  console.log('');
  ok('five tiers are rendered', tiers.length===5, tiers.length+' found');
  ok('SHALLOW is first and is the pressed default', tiers[0].label==='SHALLOW'&&tiers[0].pressed);
  ok('SHALLOW reads +0.5%, not a rounded +1%', /\+0\.5% a dot/.test(tiers[0].small), tiers[0].small);
  ok('STEADY still reads +1% -- its step was not touched', /\+1% a dot/.test(tiers[1].small), tiers[1].small);
  ok('the default tier spans the row', tiers[0].width > tiers[1].width*1.6,
     tiers[0].width+'px vs '+tiers[1].width+'px');
  const real = errs.filter(e=>!/ERR_NAME_NOT_RESOLVED|Failed to load resource/.test(e));
  ok('no page errors', real.length===0, real.join(' | '));
  await p.screenshot({path:'output/boardxl/tim/TIERS.png'});
} finally { await br.close(); srv.close(); }
console.log(fails?`\n${fails} FAILED\n`:'\nall green\n');
process.exit(fails?1:0);
