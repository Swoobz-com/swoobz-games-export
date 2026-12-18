/* WACKER MOLE — contact sheet builder.
 *
 *   node art/_sheet.mjs <dir> <out.png> [cols] [bg]
 *
 * Lays every PNG in <dir> out on one labelled sheet so a set can be judged as a
 * SET. Judging plates one at a time is how a mismatched camera gets shipped —
 * the whole point of this game's crew art is that six plates share one camera,
 * one distance and one scale, and that is only visible side by side.
 *
 * bg defaults to the app's own dark; pass 'checker' to see transparency, which
 * is the only way to tell a keyed plate from one with a white background baked
 * in (both look identical on white).
 */
import puppeteer from 'puppeteer-core';
import { readdirSync, existsSync, writeFileSync, unlinkSync } from 'node:fs';
import { resolve, basename, join, dirname } from 'node:path';
import { pathToFileURL } from 'node:url';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

const dir = resolve(process.argv[2] || '.');
const out = resolve(process.argv[3] || 'sheet.png');
const cols = Number(process.argv[4] || 3);
const bg = process.argv[5] || '#1a1830';

if (!existsSync(dir)) { console.error('no such dir: ' + dir); process.exit(2); }
const files = readdirSync(dir).filter(f => /\.(png|jpg|jpeg|webp)$/i.test(f)).sort();
if (!files.length) { console.error('no images in ' + dir); process.exit(2); }

const TILE = 680;
const rows = Math.ceil(files.length / cols);

const board = bg === 'checker'
  ? `background-color:#8a8a8a;background-image:
       linear-gradient(45deg,#5f5f5f 25%,transparent 25%,transparent 75%,#5f5f5f 75%),
       linear-gradient(45deg,#5f5f5f 25%,transparent 25%,transparent 75%,#5f5f5f 75%);
     background-size:40px 40px;background-position:0 0,20px 20px;`
  : `background:${bg};`;

/* The page is written into <dir> and opened over file://, NOT injected with
 * setContent. setContent leaves the page on an about:blank origin, which is not
 * permitted to load file:// subresources — every tile comes back a broken-image
 * icon on a sheet that otherwise looks perfectly built. Same origin as the
 * images is the whole fix. */
const html = `<!doctype html><meta charset="utf-8"><style>
  *{margin:0;padding:0;box-sizing:border-box}
  body{${board}font:600 22px ui-monospace,Consolas,monospace;color:#fff}
  .grid{display:grid;grid-template-columns:repeat(${cols},${TILE}px);width:max-content}
  .cell{width:${TILE}px;height:${TILE + 44}px;position:relative}
  .cell img{width:${TILE}px;height:${TILE}px;object-fit:contain;display:block}
  .lab{height:44px;line-height:44px;padding:0 12px;background:#000;color:#fff;
       white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
</style><div class="grid">${
  files.map(f => `<div class="cell"><img src="${pathToFileURL(join(dir, f)).href}"><div class="lab">${basename(f)}</div></div>`).join('')
}</div>`;

const browser = await puppeteer.launch({
  executablePath: CHROME, headless: true, args: ['--no-sandbox', '--force-color-profile=srgb'],
});
const tmp = join(dir, '._sheet-tmp.html');
writeFileSync(tmp, html, 'utf8');
try {
  const page = await browser.newPage();
  await page.setViewport({ width: cols * TILE, height: rows * (TILE + 44), deviceScaleFactor: 1 });
  await page.goto(pathToFileURL(tmp).href, { waitUntil: 'load' });
  /* decode() not onload — an <img> can fire load before its bitmap is ready and
   * the screenshot then catches a blank tile. */
  const decoded = await page.evaluate(async () => {
    const r = await Promise.all([...document.images].map(i => i.decode().then(() => 1, () => 0)));
    return { ok: r.reduce((a, b) => a + b, 0), total: r.length };
  });
  /* A sheet whose tiles silently failed to load still screenshots fine and
   * looks like art that came back empty. Fail loudly instead. */
  if (decoded.ok !== decoded.total) {
    throw new Error(`${decoded.total - decoded.ok}/${decoded.total} images failed to decode — sheet would be blank tiles`);
  }
  await page.screenshot({ path: out });
  console.log(`sheet: ${decoded.ok}/${decoded.total} images -> ${out}`);
} finally {
  await browser.close();
  try { unlinkSync(tmp); } catch {}
}
