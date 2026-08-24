/* MEASURE the ruin reference's camera and architecture, so the rebuild plan is
 * built on numbers instead of adjectives.
 *
 * What we need to know before anyone writes a renderer:
 *   1. the camera PITCH  — in an axonometric projection a horizontal surface of
 *      depth D projects to D*cos(p) and a vertical surface of height H projects
 *      to H*sin(p). If we can see one wall's TOP band and its FRONT face, and we
 *      know the wall's real thickness:height in blocks, we can solve for p.
 *   2. the WALL HEIGHT as a multiple of its own thickness (block courses).
 *   3. the CORRIDOR WIDTH in coin-diameters — the single most load-bearing
 *      number for the maze rebuild, because it decides how many dots fit.
 *
 * Output: crops at 3x so the courses can be counted by eye, plus the raw
 * measurements the plan quotes.
 */
import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';

const ROOT = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/';
const PORT = 5205;

/* Crops in FRACTIONS of the source, so they survive any re-render at another
 * size. pov-A.png is 5504x3072. */
const CROPS = [
  ['wall A — top band + front face, left of frame', 0.02, 0.30, 0.30, 0.85],
  ['wall B — the tall run, centre', 0.26, 0.05, 0.50, 0.62],
  ['court + coins — corridor width in coin diameters', 0.44, 0.45, 0.78, 0.98],
  ['oasis court — the widest open span', 0.48, 0.02, 0.80, 0.42],
];

const PAGE = `<style>
html,body{margin:0;background:#0b0d11;font-family:Geist,system-ui,sans-serif;color:#E8ECF1}
.wrap{padding:12px 18px 22px}
h3{font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#f0b542;margin:14px 0 5px;font-weight:600}
canvas{display:block;border-radius:5px;margin-bottom:6px}
</style><div id="out" class="wrap"></div><script>
const CROPS=${JSON.stringify(CROPS)};
const out=document.getElementById('out');
const load=(s)=>new Promise((r,j)=>{const i=new Image();i.onload=()=>r(i);i.onerror=j;i.src=s;});
window.R=(async()=>{
  const img=await load('/pov.png');
  for(const [name,x0,y0,x1,y1] of CROPS){
    const sx=Math.round(x0*img.width), sy=Math.round(y0*img.height);
    const sw=Math.round((x1-x0)*img.width), sh=Math.round((y1-y0)*img.height);
    const scale=Math.min(2.0, 1500/sw);
    const cv=document.createElement('canvas');
    cv.width=Math.round(sw*scale); cv.height=Math.round(sh*scale);
    const c=cv.getContext('2d');
    c.imageSmoothingQuality='high';
    c.drawImage(img, sx,sy,sw,sh, 0,0,cv.width,cv.height);
    const h=document.createElement('h3'); h.textContent=name+'   ['+sw+'x'+sh+' src]';
    out.appendChild(h); out.appendChild(cv);
  }
  return [img.width,img.height];
})();
</script>`;

const server = createServer((q, r) => {
  if (q.url === '/pov.png') { r.writeHead(200, { 'Content-Type': 'image/png' }); return r.end(readFileSync(ROOT + 'output/ruin/pov-A.png')); }
  r.writeHead(200, { 'Content-Type': 'text/html' }); r.end(PAGE);
}).listen(PORT);

const b = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true, args: ['--no-sandbox'],
});
const p = await b.newPage();
await p.setViewport({ width: 1560, height: 1200, deviceScaleFactor: 1 });
await p.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'networkidle0' });
const dim = await p.evaluate(async () => await window.R);
await p.screenshot({ path: ROOT + 'output/ruin/POV-MEASURE.jpg', type: 'jpeg', quality: 92, fullPage: true });
await b.close(); server.close();
console.log('source ' + dim[0] + 'x' + dim[1]);
console.log('written: output/ruin/POV-MEASURE.jpg');
