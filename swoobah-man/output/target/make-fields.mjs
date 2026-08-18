/* make-fields.mjs — build the world-space material fields and PROVE them.
 *
 *   node output/target/make-fields.mjs [port]        (expects a server on 5231)
 *
 * Writes output/target/FIELD-*.png (a 6x6-tile proof crop of each field, plus a
 * contact sheet of the harvested material) and output/target/fields.json.
 * Nothing here touches the game; this stage exists so the material can be
 * LOOKED AT before it is wired into the renderer.  The field spec itself lives
 * in build.mjs, shared with make-target.mjs.
 *
 * READ-ONLY on input/.  Writes only into output/target/.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import puppeteer from 'puppeteer-core';
import { FIELD_SRC } from './fields.mjs';
import { BUILD_SRC, SPLIT, FILES, CFG, HELPERS } from './build.mjs';

const PORT = process.argv[2] || '5231';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const OUT = 'output/target';

const uri = (p) => `data:image/${p.toLowerCase().endsWith('.png') ? 'png' : 'jpeg'};base64,` +
  readFileSync(p).toString('base64');
const IMG = Object.fromEntries(Object.entries(FILES).map(([k, v]) => [k, uri(v)]));

const br = await puppeteer.launch({ executablePath: CHROME, headless: true,
  args: ['--no-sandbox', '--force-color-profile=srgb'] });
const page = await br.newPage();
page.on('pageerror', (e) => console.log('  [pageerror]', e.message));
await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });

const res = await page.evaluate(async (FSRC, BSRC, HELP, IMGS, SPLITS, cfg) => {
  const H = new Function(FSRC + ';' + HELP)();
  const buildAll = new Function(FSRC + BSRC + ';return buildAll;')();
  const { F, report, tiles } = await buildAll(H, IMGS, SPLITS, cfg);

  const proofs = {};
  const CROP = 6 * cfg.TILE * cfg.S;
  for (const k of Object.keys(F)) {
    const h = Math.min(CROP, F[k].c.height);
    const sy = Math.max(0, Math.min(340, F[k].c.height - h));
    const p = H.mk(CROP, h);
    p.x.drawImage(F[k].c, 220, sy, CROP, h, 0, 0, CROP, h);
    proofs[k] = p.c.toDataURL('image/png'); p.c.width = 0;
  }
  const libs = [['sand crown', tiles.sandCrown], ['sand side', tiles.sandSide],
                ['marble crown / side (one library, two levels)', tiles.marbCrown]];
  const CW = 210, CH = 110, GAP = 10;
  const cols = Math.max.apply(null, libs.map((l) => l[1].length));
  const sheet = H.mk(GAP + cols * (CW + GAP), 46 + libs.length * (CH + 34));
  sheet.x.fillStyle = '#15181d'; sheet.x.fillRect(0, 0, sheet.c.width, sheet.c.height);
  sheet.x.fillStyle = '#e8ecf1'; sheet.x.font = '600 20px system-ui, sans-serif';
  sheet.x.textBaseline = 'top';
  sheet.x.fillText('THE MATERIAL, flattened and levelled — every crop of Tim\u2019s stone that survived the harvest', GAP, 12);
  libs.forEach(([name, arr], i) => {
    const y = 48 + i * (CH + 34);
    sheet.x.fillStyle = '#98a8b8'; sheet.x.font = '15px system-ui, sans-serif';
    sheet.x.fillText(name, GAP, y + CH + 4);
    arr.forEach((t, j) => {
      sheet.x.drawImage(t.c, GAP + j * (CW + GAP), y, CW, CH);
      sheet.x.strokeStyle = '#3a4048'; sheet.x.lineWidth = 1;
      sheet.x.strokeRect(GAP + j * (CW + GAP) + 0.5, y + 0.5, CW, CH);
    });
  });
  proofs.LIBRARY = sheet.c.toDataURL('image/png');
  return { report, proofs };
}, FIELD_SRC, BUILD_SRC, HELPERS, IMG, SPLIT, CFG);

for (const [k, u] of Object.entries(res.proofs))
  writeFileSync(`${OUT}/FIELD-${k}.png`, Buffer.from(u.split(',')[1], 'base64'));
writeFileSync(`${OUT}/fields.json`, JSON.stringify(res.report, null, 1));

const R = res.report;
console.log(`\n  WORLD ${R.world.join(' x ')} px  (${R.S} world px per board px; one tile = ${R.S * 8} world px)`);
console.log(`  source -> world ${R.SRC2W.toFixed(4)}   (kit bar cross-section 85 px = 1 game tile)`);
console.log(`  brick course ${R.courseH} world px = 1.00 tile  ·  south-face band ${R.bandH} world px = ${CFG.WALL_TILES} tiles`);
console.log('\n  HARVEST — candidate windows rejected, by reason');
console.log('    piece region window        region  opaque   level    flat   grout    KEPT');
for (const [k, v] of Object.entries(R.harvest))
  console.log('    ' + k.padEnd(24) + String(v.region).padStart(7) + String(v.opaque).padStart(8) +
    String(v.level).padStart(8) + String(v.flat).padStart(8) + String(v.grout).padStart(8) + String(v.ok).padStart(8));
console.log('  levelled onto: ' + JSON.stringify(R.levelled));
console.log('\n  LIBRARY — the crops that became the material');
for (const [k, v] of Object.entries(R.libRects)) {
  console.log('    ' + k);
  for (const s of v) console.log('      ' + s);
}
console.log('\n  SOURCE SURFACES, measured');
for (const [k, v] of Object.entries(R.source))
  console.log('    ' + k.padEnd(10) + ' mean ' + v.mean + ' L' + v.L.toFixed(3) +
    '   p03 ' + v.joint.hex + ' L' + v.joint.L.toFixed(3) + '   p95 ' + v.hi.hex + ' L' + v.hi.L.toFixed(3));
console.log('\n  FIELDS');
for (const [k, v] of Object.entries(R.fields))
  console.log('    ' + k.padEnd(10) + String(v.w).padStart(5) + ' x ' + String(v.h).padStart(5) +
    '   mean ' + v.meanHex + ' L' + v.meanL.toFixed(3) + '   p05 ' + v.p05.hex + '   p95 ' + v.p95.hex);
console.log('\n  proofs -> output/target/FIELD-*.png');
await br.close();
