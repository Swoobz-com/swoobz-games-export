/* Measure Tim's desert-ruin board reference against the game's own colour law.
 *
 * The board's whole readability rests on ONE relationship: GOLD = money must
 * out-read the surface it sits on. Today the floor is deliberately near-black
 * (#081a23) so gold measures ~9.5:1. A SAND floor is light and warm — the same
 * family as gold — so the question is not "is it pretty", it is "does the money
 * survive". Measure it; do not judge it by eye.
 */
import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';

const REF = 'C:/Users/Erstr/OneDrive/Bureaublad/characterpacman/map.jpg';
const PORT = 5201;
const server = createServer((_q, r) => {
  if (_q.url === '/img') { r.writeHead(200, { 'Content-Type': 'image/jpeg' }); return r.end(readFileSync(REF)); }
  r.writeHead(200, { 'Content-Type': 'text/html' });
  r.end('<canvas id=c></canvas><script>window.R=(async()=>{const i=new Image();i.src="/img";await i.decode();const c=document.getElementById("c");c.width=i.width;c.height=i.height;const x=c.getContext("2d");x.drawImage(i,0,0);window.D=x.getImageData(0,0,i.width,i.height);return [i.width,i.height];})()</script>');
}).listen(PORT);

const b = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true, args: ['--no-sandbox'],
});
const p = await b.newPage();
await p.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'networkidle0' });
const [W, H] = await p.evaluate(() => window.R);

/* Median of a sampled rectangle, given in fractions of the image, so the boxes
 * survive any re-render of the reference at a different size. */
const patch = (name, x0, y0, x1, y1) => p.evaluate((n, a, b2, c, d, w, h) => {
  const D = window.D.data, px = [];
  for (let y = Math.round(b2 * h); y < Math.round(d * h); y += 2)
    for (let x = Math.round(a * w); x < Math.round(c * w); x += 2) {
      const i = (y * w + x) * 4; px.push([D[i], D[i + 1], D[i + 2]]);
    }
  const med = (k) => px.map((q) => q[k]).sort((u, v) => u - v)[px.length >> 1];
  return { name: n, r: med(0), g: med(1), b: med(2), n: px.length };
}, name, x0, y0, x1, y1, W, H);

const SAMPLES = [
  ['wall top (lit)',   0.30, 0.06, 0.44, 0.10],
  ['wall face (side)', 0.13, 0.30, 0.19, 0.44],
  ['SAND floor',       0.34, 0.60, 0.46, 0.68],
  ['sand in shadow',   0.20, 0.20, 0.27, 0.25],
  ['GOLD coin',        0.44, 0.52, 0.47, 0.57],
  ['jade coin centre', 0.36, 0.51, 0.39, 0.55],
  ['OASIS water',      0.63, 0.60, 0.70, 0.65],
];
const out = [];
for (const s of SAMPLES) out.push(await patch(...s));
await b.close(); server.close();

const hex = (c) => '#' + [c.r, c.g, c.b].map((v) => v.toString(16).padStart(2, '0')).join('');
const lum = (c) => {
  const f = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
};
const ratio = (a, b2) => { const [x, y] = [lum(a), lum(b2)].sort((u, v) => v - u); return (x + 0.05) / (y + 0.05); };

console.log(`\n  reference ${W}x${H}\n`);
console.log('  sampled region        hex        rel.luminance');
for (const s of out) console.log('  ' + s.name.padEnd(20) + hex(s).padEnd(11) + lum(s).toFixed(3));

const gold = out.find((s) => s.name === 'GOLD coin');
const sand = out.find((s) => s.name === 'SAND floor');
const shadow = out.find((s) => s.name === 'sand in shadow');
const water = out.find((s) => s.name === 'OASIS water');

/* The game's own numbers, from js/game.js PAL. */
const GAME = { floor: { r: 0x08, g: 0x1a, b: 0x23 }, orb: { r: 0xf0, g: 0xb5, b: 0x42 }, volt: { r: 0x00, g: 0xf0, b: 0xff } };

console.log('\n  ── THE MONEY TEST: can a gold coin be seen on what it lies on? ──');
console.log('    TODAY   gold #f0b542 on the near-black floor #081a23 : ' + ratio(GAME.orb, GAME.floor).toFixed(2) + ':1');
console.log("    REF     the reference's own gold on its own sand      : " + ratio(gold, sand).toFixed(2) + ':1');
console.log("    REF     the reference's own gold on shadowed sand     : " + ratio(gold, shadow).toFixed(2) + ':1');
console.log('    OUR gold #f0b542 dropped onto that sand              : ' + ratio(GAME.orb, sand).toFixed(2) + ':1');
console.log('\n    WCAG floor for a non-text UI element is 3:1.');

console.log('\n  ── THE GATE TEST: volt must never read as anything else ──');
console.log('    volt #00F0FF vs the oasis water ' + hex(water) + ' : ' + ratio(GAME.volt, water).toFixed(2) + ':1');
console.log('    (the GATE and the player are the ONLY volt objects on the board;');
console.log('     a large cyan pool competes with both for that meaning)');
console.log('');
