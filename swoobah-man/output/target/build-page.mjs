/* Builds the target-look preview page. Images inlined — the Artifact CSP blocks
 * every external host. */
import { readFileSync, writeFileSync } from 'node:fs'
import puppeteer from 'puppeteer-core'

const OUT = 'C:/Users/Erstr/AppData/Local/Temp/claude/C--Users-Erstr-OneDrive-Bureaublad-swoobz-games-export/c10aac37-3448-4d10-a110-7827d722f858/scratchpad/target-look.html'

const SHOTS = [
  { f: 'TARGET-COMPARE.png', w: 1180, q: 0.80,
    t: 'The four boards, real camera, wall 1.15',
    d: 'Same board, same state, same crop, at Pixel 7 scale. Only the stone fill and the floor fill change between panels — the geometry, the camera, the coins and the cast are the shipped renderer.' },
  { f: 'TARGET-DETAIL-supersampled.png', w: 1180, q: 0.82,
    t: 'The 3×8 island — the biggest solid stone mass on the board',
    d: 'Rendered at 2.5× phone resolution so the coursing can be judged directly rather than guessed from 41-pixel tiles. This is the region that used to read as stacked sugar cubes.' },
  { f: 'TARGET-SEAM-RULE-PROOF.png', w: 1180, q: 0.82,
    t: 'The seam rule, proved by putting the defect back',
    d: 'Left: the rule applied. Right: the same board with a per-tile bevel deliberately restored. Measured across 383 wall-to-wall boundaries inside a mass, the luminance step is <strong>−0.0005</strong> with the rule against <strong>+0.0910</strong> without it, on an interior stone grain of 0.0104. The gate moves, so the green number is evidence rather than an assumption.' },
]

const br = await puppeteer.launch({ channel: 'chrome', headless: 'new', args: ['--no-sandbox'] })
const page = await br.newPage()
for (const s of SHOTS) {
  const raw = readFileSync('output/target/' + s.f).toString('base64')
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
  console.log(s.f.padEnd(34), (s.src.length / 1024).toFixed(0) + ' KB')
}
await br.close()

const TABLE = [
  ['A', 'as it ships (teal)', '3.31', '13.45', '3.14 : 1', ''],
  ['B', 'sandbrick', '1.40', '7.00', '5.42 : 1', 'bad'],
  ['C', 'Carrara marble', '1.25', '7.00', '6.09 : 1', 'bad'],
  ['D', 'sandbrick + ring/core coin', '3.70', '7.00', '5.42 : 1', 'good'],
]

const html = `<title>SWOOBAH MAN — how the stone will look</title>
<style>
  :root{
    --sand:#c98b4b; --gold:#f0b542; --teal:#17727d;
    --ground:#faf5ef; --panel:#fff; --ink:#241d16; --ink-2:#6a5b4c; --ink-3:#9b8b7b;
    --rule:#e9dccc; --shot:#0d1117;
    --bad:#b8442f; --bad-bg:#fbeae6; --good:#2f7d54; --good-bg:#e8f4ec;
    --mono:ui-monospace,"SF Mono","Cascadia Mono","Roboto Mono",Menlo,Consolas,monospace;
    --sans:"Avenir Next","Segoe UI",Inter,system-ui,-apple-system,sans-serif;
  }
  @media (prefers-color-scheme:dark){
    :root{--ground:#0e0f12;--panel:#16181e;--ink:#f1e9df;--ink-2:#a99a89;--ink-3:#6d6255;
      --rule:#272b34;--shot:#080a0d;--bad:#ff8f78;--bad-bg:#2c1b17;--good:#7fd3a3;--good-bg:#16281e}
  }
  :root[data-theme="light"]{--ground:#faf5ef;--panel:#fff;--ink:#241d16;--ink-2:#6a5b4c;
    --ink-3:#9b8b7b;--rule:#e9dccc;--shot:#0d1117;--bad:#b8442f;--bad-bg:#fbeae6;
    --good:#2f7d54;--good-bg:#e8f4ec}
  :root[data-theme="dark"]{--ground:#0e0f12;--panel:#16181e;--ink:#f1e9df;--ink-2:#a99a89;
    --ink-3:#6d6255;--rule:#272b34;--shot:#080a0d;--bad:#ff8f78;--bad-bg:#2c1b17;
    --good:#7fd3a3;--good-bg:#16281e}

  .wrap{background:var(--ground);color:var(--ink);font-family:var(--sans);line-height:1.55;
    padding:clamp(20px,4vw,52px);min-height:100vh}
  .inner{max-width:1220px;margin:0 auto;display:flex;flex-direction:column;gap:clamp(24px,3.5vw,42px)}
  .eyebrow{font-family:var(--mono);font-size:11px;letter-spacing:.16em;text-transform:uppercase;
    color:var(--ink-3);margin:0 0 10px}
  h1{font-size:clamp(26px,4.4vw,40px);line-height:1.1;margin:0;font-weight:600;letter-spacing:-.015em;
    text-wrap:balance}
  .lede{margin:14px 0 0;max-width:66ch;color:var(--ink-2);font-size:clamp(15px,1.5vw,17px)}

  .warn{background:var(--bad-bg);border:1px solid var(--rule);border-left:3px solid var(--bad);
    border-radius:3px;padding:15px 20px}
  .warn p{margin:0;max-width:78ch;font-size:14.5px}
  .warn strong{color:var(--bad)}

  .tbl{overflow-x:auto;border:1px solid var(--rule);border-radius:3px;background:var(--panel)}
  table{width:100%;border-collapse:collapse;font-size:14.5px;min-width:640px}
  caption{text-align:left;font-family:var(--mono);font-size:11px;letter-spacing:.14em;
    text-transform:uppercase;color:var(--ink-3);padding:0 0 9px}
  th{text-align:left;font-family:var(--mono);font-size:10.5px;letter-spacing:.1em;
    text-transform:uppercase;color:var(--ink-3);font-weight:400;padding:11px 16px;
    border-bottom:1px solid var(--rule)}
  td{padding:11px 16px;border-bottom:1px solid var(--rule);vertical-align:middle}
  tr:last-child td{border-bottom:0}
  td.n{font-family:var(--mono);font-variant-numeric:tabular-nums;text-align:right;white-space:nowrap}
  td.n.bad{color:var(--bad);font-weight:600}
  td.n.good{color:var(--good);font-weight:600}
  .pill{font-family:var(--mono);font-size:10px;letter-spacing:.08em;padding:2px 7px;border-radius:2px;
    background:var(--bad-bg);color:var(--bad)}
  .pill.good{background:var(--good-bg);color:var(--good)}

  figure{margin:0;background:var(--panel);border:1px solid var(--rule);border-radius:3px;overflow:hidden}
  figure img{display:block;width:100%;height:auto;background:var(--shot)}
  figcaption{padding:15px 20px 19px}
  figcaption h2{margin:0 0 7px;font-size:17px;font-weight:600}
  figcaption p{margin:0;color:var(--ink-2);font-size:14px;max-width:78ch}
  .shots{display:flex;flex-direction:column;gap:22px}

  footer{border-top:1px solid var(--rule);padding-top:20px;color:var(--ink-3);font-size:13px;max-width:78ch}
  code{font-family:var(--mono);font-size:12.5px;color:var(--ink-2)}
  @media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
</style>

<div class="wrap"><div class="inner">
  <header>
    <p class="eyebrow">Swoobah Man · target look · wall 1.15 tiles</p>
    <h1>Your stone, on the real board</h1>
    <p class="lede">The real 25×50 board, the real camera, the real renderer, the real cast — with
      only the stone fill and the floor fill swapped for yours. The seam rule is applied as
      specified, so this is what the regenerated kit should give you, not what the current
      rib-shaped files give.</p>
  </header>

  <div class="warn">
    <p><strong>This is a mockup.</strong> Your wall kits are not wired into the game. The 18 kit
      shapes are not used here at all — only the <em>material</em> inside them, sampled and painted
      in board space. Using the pieces as pieces is exactly what produced the sugar-cube board, and
      it is why the stencil round exists.</p>
  </div>

  <div>
    <p class="eyebrow" style="margin-bottom:9px">Coin contrast, measured on the ink itself — 3:1 is this repo's structural floor</p>
    <div class="tbl"><table>
      <thead><tr><th></th><th>board</th><th style="text-align:right">coin ON STONE</th>
        <th style="text-align:right">coin on floor</th><th style="text-align:right">wall top : floor</th></tr></thead>
      <tbody>
        ${TABLE.map(([k, n, a, b, c, cls]) => `<tr><td><span class="pill ${cls === 'good' ? 'good' : ''}" ${cls ? '' : 'style="background:transparent;color:var(--ink-3)"'}>${k}</span></td><td>${n}</td><td class="n ${cls}">${a} : 1</td><td class="n">${b} : 1</td><td class="n">${c}</td></tr>`).join('\n        ')}
      </tbody>
    </table></div>
  </div>

  <section class="shots">
    ${SHOTS.map((s) => `<figure><img src="${s.src}" alt="${s.t}"><figcaption><h2>${s.t}</h2><p>${s.d}</p></figcaption></figure>`).join('\n    ')}
  </section>

  <footer>
    <p>Coins behind stone at wall 1.15: <strong>190 of 509</strong> — re-derived here from the
      shipped predicate and matched independently. Coin ink isolated by a coins-on / coins-off
      differential rather than a sample box, which is the method
      <code>_qa-xray.mjs</code> uses. Control: panel A rendered through the unpatched
      <code>js/game.js</code> is byte-identical to panel A here, so the material hooks are inert
      when nothing is attached. Instruments in <code>swoobah-man/output/target/</code>; nothing in
      <code>input/</code> was modified and <code>validate.mjs</code> is ALL GREEN.</p>
  </footer>
</div></div>
`

writeFileSync(OUT, html)
console.log('\nwrote', OUT, (html.length / 1024).toFixed(0) + ' KB')
