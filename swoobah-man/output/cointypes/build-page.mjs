/* Builds the coin-type picker page. Images inlined — the Artifact CSP blocks
 * every external host. */
import { readFileSync, writeFileSync } from 'node:fs'
import puppeteer from 'puppeteer-core'

const OUT = 'C:/Users/Erstr/AppData/Local/Temp/claude/C--Users-Erstr-OneDrive-Bureaublad-swoobz-games-export/c10aac37-3448-4d10-a110-7827d722f858/scratchpad/coin-types.html'

/* the ZOOM sheet is 10706 px wide — eight panels. Slice it into two halves so
 * each is legible instead of a 1200px smear. */
const SLICES = [
  { src: 'COINTYPES-ZOOM.png', x0: 0.000, x1: 0.500, w: 1180, q: 0.84,
    t: 'Types 1 – 3, magnified 7×',
    d: '<strong>1</strong> flat disc as it ships · <strong>1b</strong> the same disc with the x-ray dimming switched OFF · <strong>2</strong> flat ring with a dark core · <strong>3</strong> floating sphere. Look at what happens on the pale stone versus the dark corridor.' },
  { src: 'COINTYPES-ZOOM.png', x0: 0.500, x1: 1.000, w: 1180, q: 0.84,
    t: 'Types 4 – 6 and the diagnostic that won',
    d: '<strong>4</strong> coin on edge · <strong>5</strong> faceted gem · <strong>6</strong> thick token · <strong>4c</strong> type 4 with one single change — its struck face marked near-black instead of dark gold.' },
  { src: 'COINTYPES-ACTUAL-SIZE.png', x0: 0, x1: 1, w: 1180, q: 0.86,
    t: 'Actual size — 1:1 device pixels, no zoom',
    d: 'A coin is 14.9 × 8.9 device px at the near row and 11.4 × 6.0 at the far row. This is the only picture that tells the truth about legibility; a design that only works magnified does not work.' },
]

const br = await puppeteer.launch({ channel: 'chrome', headless: 'new', args: ['--no-sandbox'] })
const page = await br.newPage()
for (const s of SLICES) {
  const raw = readFileSync('output/cointypes/' + s.src).toString('base64')
  s.out = await page.evaluate(async (d, x0, x1, w, q) => {
    const img = new Image(); img.src = 'data:image/png;base64,' + d; await img.decode()
    const sx = Math.round(img.width * x0), sw = Math.round(img.width * (x1 - x0))
    const sc = w / sw
    const c = document.createElement('canvas')
    c.width = w; c.height = Math.round(img.height * sc)
    const x = c.getContext('2d')
    x.fillStyle = '#0d1117'; x.fillRect(0, 0, c.width, c.height)
    x.imageSmoothingQuality = 'high'
    x.drawImage(img, sx, 0, sw, img.height, 0, 0, c.width, c.height)
    return c.toDataURL('image/jpeg', q)
  }, raw, s.x0, s.x1, s.w, s.q)
  console.log(`${s.src} [${s.x0}-${s.x1}]`.padEnd(38), (s.out.length / 1024).toFixed(0) + ' KB')
}
await br.close()

const INK = [
  ['orb', '#f0b542', '0.520', '1.05', '1.07', '5.69', 'bad'],
  ['orbHi', '#ffdc91', '0.745', '1.46', '1.30', '7.94', 'bad'],
  ['orbLo', '#8a6320', '0.144', '2.80', '3.14', '1.94', ''],
  ['core', '#1e1403', '0.008', '9.39', '10.55', '1.73', 'good'],
]

const RANK = [
  ['2', 'flat ring + dark core', '4.38', '8.68', '0', 'Most legible everywhere. Becomes a holed token rather than a minted disc.', 'good'],
  ['4c', 'coin on edge + black hole', '3.44', '8.77', '0', 'Strongest "this is money" read in the pack, and it stands up. 2.5× taller, so columns get denser.', 'good'],
  ['6', 'thick token / chip', '2.70', '2.70', '142', 'Tidy and clearly a token, but its dark element is underneath the coin, not on its face.', ''],
  ['4', 'coin on edge', '2.70', '2.70', '190', 'Reads as currency, but its hole is dark gold rather than near-black.', ''],
  ['5', 'faceted gem', '2.19', '2.50', '176', 'Mushy at real size, and reads as rubble or treasure rather than money.', 'bad'],
  ['3', 'floating sphere', '2.03', '1.83', '124', 'Bold on the dark floor, weak on stone. Reads as a marble or a bubble. Its shadow reads as a second dead coin.', 'bad'],
  ['1', 'flat disc (ships today)', '1.35', '1.35', '190', 'On pale stone the coins are faint watermarks — whole regions read as having no money in them.', 'bad'],
]

const html = `<title>SWOOBAH MAN — pick a coin</title>
<style>
  :root{
    --gold:#c9922f; --ink-gold:#f0b542;
    --ground:#fbf6ee; --panel:#fff; --ink:#231c12; --ink-2:#6b5c47; --ink-3:#9c8c76;
    --rule:#eadfcd; --shot:#0d1117;
    --bad:#b8452f; --bad-bg:#fbeae6; --good:#2e7a51; --good-bg:#e7f3ec;
    --mono:ui-monospace,"SF Mono","Cascadia Mono","Roboto Mono",Menlo,Consolas,monospace;
    --sans:"Avenir Next","Segoe UI",Inter,system-ui,-apple-system,sans-serif;
  }
  @media (prefers-color-scheme:dark){
    :root{--ground:#0f100d;--panel:#181a16;--ink:#f2ece0;--ink-2:#a99b85;--ink-3:#6f6553;
      --rule:#2a2d26;--shot:#080a0d;--bad:#ff8f78;--bad-bg:#2b1a17;--good:#7ed3a2;--good-bg:#16281e}
  }
  :root[data-theme="light"]{--ground:#fbf6ee;--panel:#fff;--ink:#231c12;--ink-2:#6b5c47;
    --ink-3:#9c8c76;--rule:#eadfcd;--shot:#0d1117;--bad:#b8452f;--bad-bg:#fbeae6;
    --good:#2e7a51;--good-bg:#e7f3ec}
  :root[data-theme="dark"]{--ground:#0f100d;--panel:#181a16;--ink:#f2ece0;--ink-2:#a99b85;
    --ink-3:#6f6553;--rule:#2a2d26;--shot:#080a0d;--bad:#ff8f78;--bad-bg:#2b1a17;
    --good:#7ed3a2;--good-bg:#16281e}

  .wrap{background:var(--ground);color:var(--ink);font-family:var(--sans);line-height:1.55;
    padding:clamp(20px,4vw,52px);min-height:100vh}
  .inner{max-width:1230px;margin:0 auto;display:flex;flex-direction:column;gap:clamp(24px,3.5vw,42px)}
  .eyebrow{font-family:var(--mono);font-size:11px;letter-spacing:.16em;text-transform:uppercase;
    color:var(--ink-3);margin:0 0 10px}
  h1{font-size:clamp(26px,4.4vw,40px);line-height:1.1;margin:0;font-weight:600;letter-spacing:-.015em;
    text-wrap:balance}
  .lede{margin:14px 0 0;max-width:66ch;color:var(--ink-2);font-size:clamp(15px,1.5vw,17px)}

  .key{background:var(--panel);border:1px solid var(--rule);border-left:3px solid var(--gold);
    border-radius:3px;padding:17px 22px}
  .key h2{margin:0 0 9px;font-size:18px;font-weight:600}
  .key p{margin:0;max-width:78ch;color:var(--ink-2);font-size:15px}
  .key p + p{margin-top:9px}
  .key b{color:var(--ink)}

  .tbl{overflow-x:auto;border:1px solid var(--rule);border-radius:3px;background:var(--panel)}
  table{width:100%;border-collapse:collapse;font-size:14px;min-width:660px}
  th{text-align:left;font-family:var(--mono);font-size:10px;letter-spacing:.1em;text-transform:uppercase;
    color:var(--ink-3);font-weight:400;padding:11px 14px;border-bottom:1px solid var(--rule)}
  td{padding:10px 14px;border-bottom:1px solid var(--rule);vertical-align:middle}
  tr:last-child td{border-bottom:0}
  td.n{font-family:var(--mono);font-variant-numeric:tabular-nums;text-align:right;white-space:nowrap}
  td.n.bad{color:var(--bad);font-weight:600}
  td.n.good{color:var(--good);font-weight:600}
  td.sw{white-space:nowrap;font-family:var(--mono);font-size:12.5px}
  .chip{display:inline-block;width:12px;height:12px;border-radius:2px;vertical-align:-2px;
    margin-right:7px;border:1px solid rgba(128,128,128,.35)}
  td.note{color:var(--ink-2);font-size:13px}
  .rk{font-family:var(--mono);font-size:12px;color:var(--ink-3)}
  .pick{background:var(--good-bg)}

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
    <p class="eyebrow">Swoobah Man · coin bake-off · real board, sandbrick, wall 1.15</p>
    <h1>Pick a coin</h1>
    <p class="lede">Eight designs on the real board, measured the same way, judged at the size they
      actually ship. The shape turned out not to be the deciding factor — one property is, and it
      cuts across every design here.</p>
  </header>

  <div class="key">
    <h2>The registry gold and your sandstone are the same brightness</h2>
    <p>Measured before any coin is drawn: <b>#f0b542 against your sandbrick wall top is 1.05:1</b>.
      Against a 3:1 floor. That is not a design that failed — it is a ceiling. <b>No shape made only
      of gold can be seen on that stone</b>, however it is lit or shaded.</p>
    <p>Your floor is the mirror image: dark, so gold blazes on it at 5.69:1 while near-black dies at
      1.73:1. <b>A coin legible on both surfaces has to carry gold AND near-black on its own face.</b></p>
    <p>Proved by changing one thing: type 4 with its struck face marked <code>#1e1403</code> instead
      of dark gold goes <b>2.70 → 8.77</b> on stone and <b>190 failures → 0</b>. Same silhouette,
      same size, same hue family. You can have any shape you like; you cannot have a coin with no
      near-black on it.</p>
  </div>

  <div>
    <p class="eyebrow" style="margin-bottom:9px">Why — the ink, measured against your own stone</p>
    <div class="tbl"><table>
      <thead><tr><th>ink</th><th>hex</th><th style="text-align:right">rel. lum</th>
        <th style="text-align:right">vs sandbrick</th><th style="text-align:right">vs Carrara</th>
        <th style="text-align:right">vs floor</th></tr></thead>
      <tbody>${INK.map(([n, h, l, a, b, c, cls]) => `<tr><td>${n}</td><td class="sw"><span class="chip" style="background:${h}"></span>${h}</td><td class="n">${l}</td><td class="n ${cls}">${a} : 1</td><td class="n ${cls}">${b} : 1</td><td class="n">${c} : 1</td></tr>`).join('')}</tbody>
    </table></div>
  </div>

  <div>
    <p class="eyebrow" style="margin-bottom:9px">The ranking — contrast on stone, and how many of the 509 coins fall under 3:1</p>
    <div class="tbl"><table>
      <thead><tr><th></th><th>type</th><th style="text-align:right">as drawn</th>
        <th style="text-align:right">body only</th><th style="text-align:right">under 3:1</th><th>the trade</th></tr></thead>
      <tbody>${RANK.map(([k, n, a, b, u, note, cls], i) => `<tr class="${i < 2 ? 'pick' : ''}"><td class="rk">${i + 1}</td><td><b>${k}</b> ${n}</td><td class="n ${cls}">${a}</td><td class="n ${cls}">${b}</td><td class="n ${u === '0' ? 'good' : 'bad'}">${u}</td><td class="note">${note}</td></tr>`).join('')}</tbody>
    </table></div>
  </div>

  <section class="shots">
    ${SLICES.map((s) => `<figure><img src="${s.out}" alt="${s.t}"><figcaption><h2>${s.t}</h2><p>${s.d}</p></figcaption></figure>`).join('\n    ')}
  </section>

  <footer>
    <p>All eight rendered through the real renderer on the real 25×50 board at Pixel 7 scale, coin
      ink isolated by a coins-on / coins-off differential rather than a sample box. Two controls
      passed: the material hooks are byte-identical to unpatched <code>HEAD</code> when nothing is
      attached, and the transcribed shipped coin renders byte-identical to the real one, so panel 1
      really is what ships. Instruments in <code>swoobah-man/output/cointypes/</code>; nothing in
      <code>input/</code> was modified.</p>
  </footer>
</div></div>
`

writeFileSync(OUT, html)
console.log('\nwrote', OUT, (html.length / 1024).toFixed(0) + ' KB')
