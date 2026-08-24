/* Crop + downscale the board render into a data URI for the design preview.
 * No image library in this project, so Chrome does the resampling. */
import puppeteer from 'puppeteer-core';
import { readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';
const PORT = 5358;
const MIME = { '.html':'text/html','.png':'image/png','.js':'text/javascript' };
const srv = createServer((q,r)=>{ try {
  let rel = normalize(decodeURIComponent(q.url.split('?')[0]));
  while (rel[0]==='/'||rel.charCodeAt(0)===92) rel = rel.slice(1);
  const b = readFileSync(join(process.cwd(), rel));
  r.writeHead(200,{'Content-Type':MIME[extname(rel)]||'application/octet-stream'}); r.end(b);
} catch { r.writeHead(404); r.end('x'); }});
await new Promise(r=>srv.listen(PORT,r));
const br = await puppeteer.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--no-sandbox']});
try {
  const p = await br.newPage();
  /* same-origin first, or the canvas is tainted and toDataURL refuses */
  await p.goto(`http://127.0.0.1:${PORT}/boardxl.html`, { waitUntil: 'domcontentloaded' }).catch(()=>{});
  await p.setContent('<body style="margin:0">');
  const out = await p.evaluate(async (url) => {
    const img = new Image(); img.src = url; await img.decode();
    /* crop the header/footer chrome off, keep the board */
    const sx = 0, sy = Math.round(img.naturalHeight*0.030),
          sw = img.naturalWidth, sh = Math.round(img.naturalHeight*0.935);
    const W = 1500, H = Math.round(sh * (W/sw));
    const c = document.createElement('canvas'); c.width=W; c.height=H;
    const x = c.getContext('2d'); x.imageSmoothingQuality='high';
    x.drawImage(img, sx, sy, sw, sh, 0, 0, W, H);
    return { uri: c.toDataURL('image/jpeg', 0.84), w:W, h:H };
  }, `http://127.0.0.1:${PORT}/output/boardxl/tim/BOARD-IN-GAME.png`);
  writeFileSync('output/boardxl/tim/hero.b64.txt', out.uri);
  console.log(`  ${out.w}x${out.h}   ${(out.uri.length/1024).toFixed(0)} KB base64`);
} finally { await br.close(); srv.close(); }
