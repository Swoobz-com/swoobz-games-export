/* Builds the character verdict page. Images inlined — the Artifact CSP blocks
 * every external host, so nothing may be linked. */
import { readFileSync, writeFileSync } from 'node:fs'
import puppeteer from 'puppeteer-core'

const OUT = 'C:/Users/Erstr/AppData/Local/Temp/claude/C--Users-Erstr-OneDrive-Bureaublad-swoobz-games-export/c10aac37-3448-4d10-a110-7827d722f858/scratchpad/characters.html'

const SHOTS = [
  { f: '10-theta-main_B.png', w: 880, q: 0.84,
    t: 'The camera, measured off the beanie cuff',
    d: 'The cuff is a horizontal ring around the head, so it projects to an ellipse whose minor/major ratio <em>is</em> the camera\'s ground squash — the same quantity the board calls POV_SQUASH. Solid yellow is the measured ring: <strong>0.2512</strong>. Dashed gold is where the board\'s camera would put it: <strong>0.50</strong>. The dashed one runs down through the sunglasses. That gap is the whole angle problem.' },
  { f: '12-magnified.png', w: 880, q: 0.84,
    t: 'All eight at the size they actually ship',
    d: '43 device px at the near row, 33 at the far, magnified 6× with nearest-neighbour so you see the real pixels. The pink character\'s four facings differ almost as much as two <em>different characters</em> do (55.1 against a 60.7 control). The green one manages 36.1 — its sunglasses are the same green as its body, so its only directional mark is a 6×4 px sticker.' },
  { f: '12-on-board.png', w: 880, q: 0.84,
    t: 'On the real board, beside the shipped cast',
    d: 'Composited onto the live board at true device scale. Both read as photoreal objects sitting on flat vector art — they are the only soft-shaded, gradient-lit things on a board built from quantised slabs and flat gold ellipses.' },
  { f: '12-reproject.png', w: 880, q: 0.84,
    t: 'Why stretching it does not work',
    d: 'The exact correction the measurement demands — ×1.99 for the pink, ×2.70 for the green — applied and looked at. For a sphere the silhouette <em>is</em> the character, so a non-uniform scale fixes the features by destroying the outline. Ball becomes egg; the green one becomes a zeppelin.' },
]

const br = await puppeteer.launch({ channel: 'chrome', headless: 'new', args: ['--no-sandbox'] })
const page = await br.newPage()
for (const s of SHOTS) {
  const raw = readFileSync('output/charcheck/' + s.f).toString('base64')
  s.src = await page.evaluate(async (d, w, q) => {
    const img = new Image(); img.src = 'data:image/png;base64,' + d; await img.decode()
    const sc = Math.min(1, w / img.width)
    const c = document.createElement('canvas')
    c.width = Math.round(img.width * sc); c.height = Math.round(img.height * sc)
    const x = c.getContext('2d')
    x.fillStyle = '#0d1117'; x.fillRect(0, 0, c.width, c.height)
    x.imageSmoothingQuality = 'high'
    x.drawImage(img, 0, 0, c.width, c.height)
    return c.toDataURL('image/jpeg', q)
  }, raw, s.w, s.q)
  console.log(s.f.padEnd(26), (s.src.length / 1024).toFixed(0) + ' KB')
}
await br.close()

const rows = [
  ['Unique images in the drop', '2', 'of 8 files. Every other facing is one of those two rotated 90/180/270 — bit-identical, 0.00 mean difference, 100% exact RGB.'],
  ['Back-of-head art', 'none', 'It does not exist in the drop. No image operation can invent it.'],
  ['Camera, pink', '0.25', 'against the board\'s 0.50. A near eye-level portrait, not a look-down.'],
  ['Camera, green', '0.18', 'against the board\'s 0.50. Shallower still.'],
  ['Facing separability, green', '36.1', 'against the pink character\'s 55.1, on a scale where two different characters measure 60.7.'],
  ['White label vs gold coin', '1.03:1', 'Same brightness, roughly the coin\'s size on screen. It reads as money sitting on a character.'],
  ['Silhouette vs the lit wall rim', '1.26:1', 'Both characters, under the repo\'s 3:1 structural floor — on today\'s board, before any stone lands.'],
]

const html = `<title>SWOOBAH MAN — character drop verdict</title>
<style>
  :root{
    --acc:#e0507a; --acc-2:#6fbf4f; --gold:#f0b542;
    --ground:#fdf7f4; --panel:#fff; --ink:#241a1d; --ink-2:#6b585d; --ink-3:#9c8a8f;
    --rule:#ecdcdf; --shot:#0d1117;
    --bad:#c0392b; --bad-bg:#fdeeec;
    --mono:ui-monospace,"SF Mono","Cascadia Mono","Roboto Mono",Menlo,Consolas,monospace;
    --sans:"Avenir Next","Segoe UI",Inter,system-ui,-apple-system,sans-serif;
  }
  @media (prefers-color-scheme:dark){
    :root{--ground:#0f1013;--panel:#17191f;--ink:#f2e9ec;--ink-2:#a9989e;--ink-3:#6e6167;
      --rule:#282c36;--shot:#080a0d;--bad:#ff8a7a;--bad-bg:#2b1a19}
  }
  :root[data-theme="light"]{--ground:#fdf7f4;--panel:#fff;--ink:#241a1d;--ink-2:#6b585d;
    --ink-3:#9c8a8f;--rule:#ecdcdf;--shot:#0d1117;--bad:#c0392b;--bad-bg:#fdeeec}
  :root[data-theme="dark"]{--ground:#0f1013;--panel:#17191f;--ink:#f2e9ec;--ink-2:#a9989e;
    --ink-3:#6e6167;--rule:#282c36;--shot:#080a0d;--bad:#ff8a7a;--bad-bg:#2b1a19}

  .wrap{background:var(--ground);color:var(--ink);font-family:var(--sans);line-height:1.55;
    padding:clamp(20px,4vw,52px);min-height:100vh}
  .inner{max-width:1000px;margin:0 auto;display:flex;flex-direction:column;gap:clamp(24px,3.5vw,42px)}
  .eyebrow{font-family:var(--mono);font-size:11px;letter-spacing:.16em;text-transform:uppercase;
    color:var(--ink-3);margin:0 0 10px}
  h1{font-size:clamp(26px,4.4vw,40px);line-height:1.1;margin:0;font-weight:600;letter-spacing:-.015em;
    text-wrap:balance}
  .lede{margin:14px 0 0;max-width:64ch;color:var(--ink-2);font-size:clamp(15px,1.5vw,17px)}

  .headline{background:var(--bad-bg);border:1px solid var(--rule);border-left:3px solid var(--bad);
    border-radius:3px;padding:16px 20px}
  .headline p{margin:0;max-width:74ch}
  .headline strong{color:var(--bad)}

  table{width:100%;border-collapse:collapse;background:var(--panel);border:1px solid var(--rule);
    border-radius:3px;overflow:hidden;font-size:14.5px}
  caption{text-align:left;font-family:var(--mono);font-size:11px;letter-spacing:.14em;
    text-transform:uppercase;color:var(--ink-3);padding-bottom:9px}
  th,td{text-align:left;padding:11px 16px;border-bottom:1px solid var(--rule);vertical-align:top}
  tr:last-child td{border-bottom:0}
  td.n{font-family:var(--mono);font-variant-numeric:tabular-nums;white-space:nowrap;color:var(--bad);
    font-size:15px}
  td.k{white-space:nowrap;color:var(--ink)}
  td.d{color:var(--ink-2);font-size:13.5px}

  figure{margin:0;background:var(--panel);border:1px solid var(--rule);border-radius:3px;overflow:hidden}
  figure img{display:block;width:100%;height:auto;background:var(--shot)}
  figcaption{padding:15px 20px 19px}
  figcaption h2{margin:0 0 7px;font-size:17px;font-weight:600}
  figcaption p{margin:0;color:var(--ink-2);font-size:14px;max-width:74ch}
  .shots{display:flex;flex-direction:column;gap:22px}

  footer{border-top:1px solid var(--rule);padding-top:20px;color:var(--ink-3);font-size:13px;max-width:74ch}
  code{font-family:var(--mono);font-size:12.5px;color:var(--ink-2)}
  @media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
</style>

<div class="wrap"><div class="inner">
  <header>
    <p class="eyebrow">Swoobah Man · input/charcater · 8 files, 2 characters</p>
    <h1>The facings are one render, spun</h1>
    <p class="lede">You said the angles weren't right and asked whether to change the POV, turn them,
      or generate again. Measured: generate again — but the camera angle is not the main reason, and
      a round spent only on the angle comes back still broken.</p>
  </header>

  <div class="headline">
    <p>Each character is <strong>one single render</strong>. The other three facings are that same
      image rotated 90, 180 and 270 degrees on the canvas — <strong>bit-identical</strong>, zero
      difference on every pixel, both characters. So the drop contains no back-of-head view at all,
      the hat ends up sideways in two facings and upside down in a third, and the light turns with
      the character when it should stay fixed to the board.</p>
  </div>

  <table>
    <caption>What was measured</caption>
    <tbody>
      ${rows.map(([k, n, d]) => `<tr><td class="k">${k}</td><td class="n">${n}</td><td class="d">${d}</td></tr>`).join('\n      ')}
    </tbody>
  </table>

  <section class="shots">
    ${SHOTS.map((s) => `<figure><img src="${s.src}" alt="${s.t}"><figcaption><h2>${s.t}</h2><p>${s.d}</p></figcaption></figure>`).join('\n    ')}
  </section>

  <footer>
    <p>Every number above came from the real pixels, and the rotation finding was reached twice by
      different routes — first from the highlight orbiting exactly 90&deg; per facing with its distance
      from centre preserved to three decimals, then confirmed by direct pixel differential against a
      two-different-characters control. Instruments are in
      <code>swoobah-man/output/charcheck/</code>. Nothing in <code>input/</code> was modified.</p>
  </footer>
</div></div>
`

writeFileSync(OUT, html)
console.log('\nwrote', OUT, (html.length / 1024).toFixed(0) + ' KB')
