import { readFileSync, writeFileSync } from 'node:fs'

const OUT = 'C:/Users/Erstr/AppData/Local/Temp/claude/C--Users-Erstr-OneDrive-Bureaublad-swoobz-games-export/c10aac37-3448-4d10-a110-7827d722f858/scratchpad/spin-coins.html'

const DESIGNS = [
  { id: 12, name: 'ring with a punched hole', w: '252 / 126 / 96 / 29 / 21 / 21', v: 'good',
    note: 'The smoothest turn in the set — 100% down to 8% in even steps, so the spin reads as rotation rather than as a cut. Its black hole is the strongest dark mark of any candidate, which is exactly what your sandstone needs.' },
  { id: 11, name: 'coin with an S struck in', w: '236 / 62 / 52 / 44 / 20 / 20', v: 'good',
    note: 'On brand and unmistakably a coin. The turn is usable but front-loaded — frame 2 is already down to 26%, so the face flashes past quicker than the edge lingers. Re-rollable.' },
  { id: 13, name: 'heavy milled doubloon', w: '170 / 143 / 118 / 83 / 63 / 56', v: 'ok',
    note: 'Smooth and chunky, but it never reaches edge-on — the narrowest frame is still a third of the widest, so it reads as a coin rocking rather than spinning.' },
  { id: 14, name: 'flat token, ring mark', w: '175 / 174 / 176 / 177 / 172 / 28', v: 'bad',
    note: 'Five frames at the same width and then a snap to a sliver. It would read as a coin sitting still that suddenly flips. Not usable as rendered.' },
  { id: 15, name: 'star coin, from above', w: '143 / 141 / 139 / 140 / 141 / 61', v: 'bad',
    note: 'Same defect as 14, and the star is the nicest face mark in the batch — worth re-rolling for the turn rather than discarding the design.' },
]

for (const d of DESIGNS) {
  d.src = 'data:image/png;base64,' + readFileSync(`output/hfcoin/SHEET-${d.id}.png`).toString('base64')
  console.log(`SHEET-${d.id}.png`, (d.src.length / 1024).toFixed(0) + ' KB')
}

const CELLS = 10
const sizes = [[15, 'on the phone'], [48, '3×'], [110, '7×']]

/* the sheet is referenced by a CLASS, not inlined per instance — each design is
 * shown at three sizes on two grounds, so inlining the data URI six times over
 * made the page 2.2 MB instead of 400 KB */
const strip = (d, ground) => `
  <div class="row">
    ${sizes.map(([px, lab]) => `
      <div class="one">
        <div class="stage ${ground}" style="height:${Math.max(px, 34) + 24}px">
          <i class="spin d${d.id}" style="width:${px}px;height:${px}px;
             background-size:${px * CELLS}px ${px}px;
             animation-name:sp${px}"></i>
        </div>
        <div class="lab">${lab}</div>
      </div>`).join('')}
  </div>`

const html = `<title>SWOOBAH MAN — the spinning coin</title>
<style>
  :root{
    --ground:#fbf7f0; --panel:#fff; --ink:#231d13; --ink-2:#6b5d48; --ink-3:#9c8e77;
    --rule:#eae0ce; --stone:#c8a878; --floor:#2a1d14;
    --good:#2e7a51; --good-bg:#e7f3ec; --bad:#b8452f; --bad-bg:#fbeae6; --ok:#a6771f; --ok-bg:#faf0dc;
    --mono:ui-monospace,"SF Mono","Cascadia Mono","Roboto Mono",Menlo,Consolas,monospace;
    --sans:"Avenir Next","Segoe UI",Inter,system-ui,-apple-system,sans-serif;
  }
  @media (prefers-color-scheme:dark){
    :root{--ground:#100f0c;--panel:#191a15;--ink:#f2ece0;--ink-2:#a99c85;--ink-3:#6f6653;
      --rule:#2b2d25;--good:#7ed3a2;--good-bg:#16281e;--bad:#ff8f78;--bad-bg:#2b1a17;
      --ok:#e8bd63;--ok-bg:#2a2214}
  }
  :root[data-theme="light"]{--ground:#fbf7f0;--panel:#fff;--ink:#231d13;--ink-2:#6b5d48;
    --ink-3:#9c8e77;--rule:#eae0ce;--good:#2e7a51;--good-bg:#e7f3ec;--bad:#b8452f;
    --bad-bg:#fbeae6;--ok:#a6771f;--ok-bg:#faf0dc}
  :root[data-theme="dark"]{--ground:#100f0c;--panel:#191a15;--ink:#f2ece0;--ink-2:#a99c85;
    --ink-3:#6f6653;--rule:#2b2d25;--good:#7ed3a2;--good-bg:#16281e;--bad:#ff8f78;
    --bad-bg:#2b1a17;--ok:#e8bd63;--ok-bg:#2a2214}

  .wrap{background:var(--ground);color:var(--ink);font-family:var(--sans);line-height:1.55;
    padding:clamp(20px,4vw,52px);min-height:100vh}
  .inner{max-width:1000px;margin:0 auto;display:flex;flex-direction:column;gap:clamp(22px,3vw,38px)}
  .eyebrow{font-family:var(--mono);font-size:11px;letter-spacing:.16em;text-transform:uppercase;
    color:var(--ink-3);margin:0 0 10px}
  h1{font-size:clamp(26px,4.4vw,40px);line-height:1.1;margin:0;font-weight:600;letter-spacing:-.015em}
  .lede{margin:14px 0 0;max-width:66ch;color:var(--ink-2);font-size:clamp(15px,1.5vw,17px)}

  .card{background:var(--panel);border:1px solid var(--rule);border-radius:3px;overflow:hidden}
  .card.good{border-left:3px solid var(--good)}
  .card.ok{border-left:3px solid var(--ok)}
  .card.bad{border-left:3px solid var(--bad)}
  .hd{padding:15px 20px 0;display:flex;align-items:baseline;gap:11px;flex-wrap:wrap}
  .hd h2{margin:0;font-size:17px;font-weight:600}
  .tag{font-family:var(--mono);font-size:9.5px;letter-spacing:.09em;text-transform:uppercase;
    padding:2px 7px;border-radius:2px}
  .tag.good{background:var(--good-bg);color:var(--good)}
  .tag.ok{background:var(--ok-bg);color:var(--ok)}
  .tag.bad{background:var(--bad-bg);color:var(--bad)}
  .wid{font-family:var(--mono);font-size:11.5px;color:var(--ink-3);margin-left:auto}
  .card > p{margin:8px 20px 0;color:var(--ink-2);font-size:14px;max-width:76ch}
  .grounds{display:flex;flex-wrap:wrap;gap:0;margin-top:14px;border-top:1px solid var(--rule)}
  .gcol{flex:1 1 300px;padding:14px 20px 18px}
  .gcol + .gcol{border-left:1px solid var(--rule)}
  .gname{font-family:var(--mono);font-size:10px;letter-spacing:.12em;text-transform:uppercase;
    color:var(--ink-3);margin-bottom:10px}
  .row{display:flex;align-items:flex-end;gap:18px}
  .one{text-align:center}
  .stage{display:flex;align-items:center;justify-content:center;border-radius:2px;padding:0 14px}
  .stage.stone{background:var(--stone)} .stage.floor{background:var(--floor)}
  .spin{display:block;background-repeat:no-repeat;image-rendering:auto;
    animation-duration:1.1s;animation-timing-function:steps(${CELLS});animation-iteration-count:infinite}
  .lab{font-family:var(--mono);font-size:10px;color:var(--ink-3);padding-top:6px}
  ${sizes.map(([px]) => `@keyframes sp${px}{from{background-position:0 0}to{background-position:-${px * CELLS}px 0}}`).join('\n  ')}
  ${DESIGNS.map((d) => `.d${d.id}{background-image:url('${d.src}')}`).join('\n  ')}
  @media (prefers-reduced-motion:reduce){.spin{animation:none}}

  footer{border-top:1px solid var(--rule);padding-top:20px;color:var(--ink-3);font-size:13px;max-width:76ch}
  code{font-family:var(--mono);font-size:12.5px;color:var(--ink-2)}
</style>

<div class="wrap"><div class="inner">
  <header>
    <p class="eyebrow">Swoobah Man · spinning coin · five rotation strips, sliced and normalised</p>
    <h1>The coin that spins</h1>
    <p class="lede">Each design was generated as a single strip of six rotation frames, so the
      lighting and material are identical across the turn. Sliced, normalised on <em>height</em>
      (the width has to change — that is the spin) and played as a ten-frame cycle: six frames out,
      four back. These are actually animating, at the size they would ship and magnified.</p>
  </header>

  ${DESIGNS.map((d) => `
  <div class="card ${d.v}">
    <div class="hd">
      <h2>${d.name}</h2>
      <span class="tag ${d.v}">${d.v === 'good' ? 'usable' : d.v === 'ok' ? 'rocks, does not spin' : 're-roll'}</span>
      <span class="wid">${d.w}</span>
    </div>
    <p>${d.note}</p>
    <div class="grounds">
      <div class="gcol"><div class="gname">on your sandstone</div>${strip(d, 'stone')}</div>
      <div class="gcol"><div class="gname">on the dark corridor</div>${strip(d, 'floor')}</div>
    </div>
  </div>`).join('\n')}

  <footer>
    <p>Frame widths are measured off the keyed sprite, not eyeballed — they are the honest test of
      whether a strip turns. A design whose frames are all the same width does not spin, it flips.
      Note the cycle is a ping-pong: a coin's two faces are treated as matching, which is exact for
      the ring and an approximation for the struck face. Sheets and the slicer are in
      <code>swoobah-man/output/hfcoin/</code>.</p>
  </footer>
</div></div>
`

writeFileSync(OUT, html)
console.log('\nwrote', OUT, (html.length / 1024).toFixed(0) + ' KB')
