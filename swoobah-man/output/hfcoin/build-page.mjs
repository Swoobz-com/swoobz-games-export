import { readFileSync, writeFileSync } from 'node:fs'
import puppeteer from 'puppeteer-core'

const OUT = 'C:/Users/Erstr/AppData/Local/Temp/claude/C--Users-Erstr-OneDrive-Bureaublad-swoobz-games-export/c10aac37-3448-4d10-a110-7827d722f858/scratchpad/hf-coins.html'

const SHOTS = [
  { f: '_v-sheet.png', w: 1180, q: 0.82,
    t: 'The seven that rendered',
    d: 'Recraft V4.1, with the registry gold and near-black pinned as the palette and a flat chroma plate requested. One of the eight — a gold sphere with a black band — failed to render and was not retried.' },
  { f: 'ATSIZE.png', w: 1180, q: 0.86,
    t: 'At the size they actually ship, on both of your grounds',
    d: 'Top row of each pair is 1:1 device pixels — 15 × 9 — and the bottom row is those same pixels at 6×. Judge from the small row; the big one only explains what you are looking at.' },
]

const br = await puppeteer.launch({ channel: 'chrome', headless: 'new', args: ['--no-sandbox'] })
const page = await br.newPage()
for (const s of SHOTS) {
  const raw = readFileSync('output/hfcoin/' + s.f).toString('base64')
  s.src = await page.evaluate(async (d, w, q) => {
    const img = new Image(); img.src = 'data:image/png;base64,' + d; await img.decode()
    const sc = Math.min(1, w / img.width)
    const c = document.createElement('canvas')
    c.width = Math.round(img.width * sc); c.height = Math.round(img.height * sc)
    const x = c.getContext('2d')
    x.fillStyle = '#12161a'; x.fillRect(0, 0, c.width, c.height)
    x.imageSmoothingQuality = 'high'
    x.drawImage(img, 0, 0, c.width, c.height)
    return c.toDataURL('image/jpeg', q)
  }, raw, s.w, s.q)
  console.log(s.f.padEnd(18), (s.src.length / 1024).toFixed(0) + ' KB')
}
await br.close()

const T = [
  ['8', 'standing coin, S struck', '6.01', '7.24', 'pick', 'The most unmistakably money of the set, and the S is on brand. Classic arcade coin.'],
  ['4', 'chip, inset disc', '8.49', '7.74', 'pick', 'Best numbers in the pack. Chunky, real cylinder thickness, dark centre that survives the shrink.'],
  ['2', 'standing ring, round hole', '5.12', '8.50', '', 'Clean and bold on the dark floor. Reads as a ring rather than a coin.'],
  ['6', 'octagonal medal', '6.24', '8.23', 'fringe', 'Bold silhouette, but its dark centre reads as a flat facet rather than a hole. Carries a green fringe.'],
  ['3', 'flat, struck emblem', '6.93', '7.31', 'fringe', 'Handsome at full size; the struck emblem disappears entirely at 15 px. Carries a green fringe.'],
  ['5', 'ring / torus', '7.40', '6.17', '', 'The hole does not read at shipped size — it fills in and becomes a blob.'],
  ['1', 'standing, square hole', '10.08', '5.44', 'out', 'Best contrast on stone of anything measured, and unusable: it rendered edge-on, so it reads as a small dark bar rather than a coin.'],
]

const html = `<title>SWOOBAH MAN — generated coins</title>
<style>
  :root{
    --gold:#c9922f;
    --ground:#fbf7f0; --panel:#fff; --ink:#231d13; --ink-2:#6b5d48; --ink-3:#9c8e77;
    --rule:#eae0ce; --shot:#12161a;
    --bad:#b8452f; --good:#2e7a51; --good-bg:#e7f3ec; --warn:#a6771f; --warn-bg:#faf0dc;
    --mono:ui-monospace,"SF Mono","Cascadia Mono","Roboto Mono",Menlo,Consolas,monospace;
    --sans:"Avenir Next","Segoe UI",Inter,system-ui,-apple-system,sans-serif;
  }
  @media (prefers-color-scheme:dark){
    :root{--ground:#100f0c;--panel:#191a15;--ink:#f2ece0;--ink-2:#a99c85;--ink-3:#6f6653;
      --rule:#2b2d25;--shot:#0a0c0e;--bad:#ff8f78;--good:#7ed3a2;--good-bg:#16281e;
      --warn:#e8bd63;--warn-bg:#2a2214}
  }
  :root[data-theme="light"]{--ground:#fbf7f0;--panel:#fff;--ink:#231d13;--ink-2:#6b5d48;
    --ink-3:#9c8e77;--rule:#eae0ce;--shot:#12161a;--bad:#b8452f;--good:#2e7a51;
    --good-bg:#e7f3ec;--warn:#a6771f;--warn-bg:#faf0dc}
  :root[data-theme="dark"]{--ground:#100f0c;--panel:#191a15;--ink:#f2ece0;--ink-2:#a99c85;
    --ink-3:#6f6653;--rule:#2b2d25;--shot:#0a0c0e;--bad:#ff8f78;--good:#7ed3a2;
    --good-bg:#16281e;--warn:#e8bd63;--warn-bg:#2a2214}

  .wrap{background:var(--ground);color:var(--ink);font-family:var(--sans);line-height:1.55;
    padding:clamp(20px,4vw,52px);min-height:100vh}
  .inner{max-width:1230px;margin:0 auto;display:flex;flex-direction:column;gap:clamp(24px,3.5vw,42px)}
  .eyebrow{font-family:var(--mono);font-size:11px;letter-spacing:.16em;text-transform:uppercase;
    color:var(--ink-3);margin:0 0 10px}
  h1{font-size:clamp(26px,4.4vw,40px);line-height:1.1;margin:0;font-weight:600;letter-spacing:-.015em}
  .lede{margin:14px 0 0;max-width:66ch;color:var(--ink-2);font-size:clamp(15px,1.5vw,17px)}

  .key{background:var(--good-bg);border:1px solid var(--rule);border-left:3px solid var(--good);
    border-radius:3px;padding:17px 22px}
  .key h2{margin:0 0 9px;font-size:18px;font-weight:600}
  .key p{margin:0;max-width:78ch;font-size:15px;color:var(--ink-2)}
  .key p + p{margin-top:9px}
  .key b{color:var(--ink)}

  .tbl{overflow-x:auto;border:1px solid var(--rule);border-radius:3px;background:var(--panel)}
  table{width:100%;border-collapse:collapse;font-size:14px;min-width:680px}
  th{text-align:left;font-family:var(--mono);font-size:10px;letter-spacing:.1em;text-transform:uppercase;
    color:var(--ink-3);font-weight:400;padding:11px 14px;border-bottom:1px solid var(--rule)}
  td{padding:10px 14px;border-bottom:1px solid var(--rule);vertical-align:middle}
  tr:last-child td{border-bottom:0}
  tr.pick{background:var(--good-bg)}
  td.n{font-family:var(--mono);font-variant-numeric:tabular-nums;text-align:right;white-space:nowrap}
  td.note{color:var(--ink-2);font-size:13px}
  .tag{font-family:var(--mono);font-size:9.5px;letter-spacing:.08em;padding:2px 6px;border-radius:2px;
    text-transform:uppercase}
  .tag.pick{background:var(--good);color:var(--ground)}
  .tag.fringe{background:var(--warn-bg);color:var(--warn)}
  .tag.out{background:transparent;color:var(--ink-3);border:1px solid var(--rule)}

  figure{margin:0;background:var(--panel);border:1px solid var(--rule);border-radius:3px;overflow:hidden}
  figure img{display:block;width:100%;height:auto;background:var(--shot)}
  figcaption{padding:15px 20px 19px}
  figcaption h2{margin:0 0 7px;font-size:17px;font-weight:600}
  figcaption p{margin:0;color:var(--ink-2);font-size:14px;max-width:78ch}
  .shots{display:flex;flex-direction:column;gap:22px}

  .todo{border:1px solid var(--rule);border-left:3px solid var(--warn);background:var(--panel);
    border-radius:3px;padding:16px 22px}
  .todo h2{margin:0 0 10px;font-size:16px;font-weight:600}
  .todo ol{margin:0;padding-left:20px;color:var(--ink-2);font-size:14px}
  .todo li{margin-bottom:7px;max-width:76ch}
  .todo li:last-child{margin-bottom:0}
  .todo b{color:var(--ink)}

  footer{border-top:1px solid var(--rule);padding-top:20px;color:var(--ink-3);font-size:13px;max-width:78ch}
  code{font-family:var(--mono);font-size:12.5px;color:var(--ink-2)}
</style>

<div class="wrap"><div class="inner">
  <header>
    <p class="eyebrow">Swoobah Man · generated coins · Recraft V4.1 · 8 submitted, 7 returned</p>
    <h1>Rendered coins clear the bar the drawn ones could not</h1>
    <p class="lede">Eight designs generated with the registry gold and near-black pinned as the
      palette. Measured the same way as every drawn candidate, at the size they actually ship.</p>
  </header>

  <div class="key">
    <h2>All seven pass both gates — and that is not luck</h2>
    <p>The bake-off proved a coin must carry <b>gold AND near-black on its own face</b>, because the
      registry gold and your sandstone are the same brightness. <b>A real 3D render carries a full
      value range by construction</b> — a deep shadow terminator at one end, a blown specular at the
      other — so it satisfies that requirement without anyone designing for it.</p>
    <p>Every drawn candidate had to choose: gold enough to read on the dark floor, or dark enough to
      read on the stone. These do both. The worst of the seven still measures <b>5.12:1</b> on stone
      against a 3:1 floor.</p>
  </div>

  <div>
    <p class="eyebrow" style="margin-bottom:9px">Measured at 15 × 9 device px — the shipped size, not the render</p>
    <div class="tbl"><table>
      <thead><tr><th></th><th>design</th><th style="text-align:right">vs stone</th>
        <th style="text-align:right">vs floor</th><th>read at 15 px</th></tr></thead>
      <tbody>${T.map(([k, n, a, b, tag, note]) => `<tr class="${tag === 'pick' ? 'pick' : ''}"><td><b>${k}</b></td><td>${n}${tag ? ` <span class="tag ${tag}">${tag === 'pick' ? 'pick' : tag === 'out' ? 'unusable' : 'green fringe'}</span>` : ''}</td><td class="n">${a} : 1</td><td class="n">${b} : 1</td><td class="note">${note}</td></tr>`).join('')}</tbody>
    </table></div>
  </div>

  <section class="shots">
    ${SHOTS.map((s) => `<figure><img src="${s.src}" alt="${s.t}"><figcaption><h2>${s.t}</h2><p>${s.d}</p></figcaption></figure>`).join('\n    ')}
  </section>

  <div class="todo">
    <h2>What still has to happen before one of these is in the game</h2>
    <ol>
      <li><b>A dead variant.</b> From the frame a run locks, no dot on the board can be counted, so
        the field stops wearing money's hue — the handoff calls this "the largest signal this game
        has". A photographic gold coin needs a rendered grey twin, or the lock signal dies.</li>
      <li><b>Clean the green.</b> Two of them carry a green fringe from a cast shadow the prompt
        asked for and did not get. Keying on hue removed most of it, not all.</li>
      <li><b>Bake per depth band.</b> The board draws 509 coins a frame in 3 calls per row. A sprite
        is cheaper than the gradient alternative, but it needs pre-scaling per row band rather than
        one <code>drawImage</code> per coin at an arbitrary size.</li>
      <li><b>Angle.</b> None of these is rendered at the board's camera. At 15 px I cannot see that
        it matters — but it is unverified, and it is cheap to re-render at the right angle if you
        pick one.</li>
    </ol>
  </div>

  <footer>
    <p>Contrast measured off the keyed, downsampled sprite rather than the 1024 px render — the
      shipped size is the only one that counts. Grounds are your own: sandbrick wall top and the
      corridor floor, both derived from measurements taken on your kits earlier today. Files in
      <code>swoobah-man/output/hfcoin/</code>.</p>
  </footer>
</div></div>
`

writeFileSync(OUT, html)
console.log('\nwrote', OUT, (html.length / 1024).toFixed(0) + ' KB')
