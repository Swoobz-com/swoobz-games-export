import { readFileSync, writeFileSync } from 'node:fs'

const OUT = 'C:/Users/Erstr/AppData/Local/Temp/claude/C--Users-Erstr-OneDrive-Bureaublad-swoobz-games-export/c10aac37-3448-4d10-a110-7827d722f858/scratchpad/the-coin.html'
const live = 'data:image/png;base64,' + readFileSync('output/hfcoin/SHEET-21.png').toString('base64')
const dead = 'data:image/png;base64,' + readFileSync('output/hfcoin/SHEET-21-DEAD.png').toString('base64')

const N = 10
const sizes = [[15, 'on the phone'], [48, '3x'], [110, '7x']]

const strip = (cls, g) => '<div class="row">' + sizes.map(([px, lab]) =>
  '<div class="one"><div class="stage ' + g + '" style="height:' + (Math.max(px, 34) + 24) + 'px">' +
  '<i class="spin ' + cls + '" style="width:' + px + 'px;height:' + px + 'px;background-size:' +
  (px * N) + 'px ' + px + 'px;animation-name:sp' + px + '"></i></div>' +
  '<div class="lab">' + lab + '</div></div>').join('') + '</div>'

const html = `<title>SWOOBAH MAN — the coin</title>
<style>
:root{--ground:#fbf7f0;--panel:#fff;--ink:#231d13;--ink-2:#6b5d48;--ink-3:#9c8e77;--rule:#eae0ce;
 --stone:#c8a878;--floor:#2a1d14;--good:#2e7a51;--good-bg:#e7f3ec;--warn:#a6771f;--warn-bg:#faf0dc;
 --mono:ui-monospace,"SF Mono","Cascadia Mono",Menlo,Consolas,monospace;
 --sans:"Avenir Next","Segoe UI",Inter,system-ui,sans-serif}
@media (prefers-color-scheme:dark){:root{--ground:#100f0c;--panel:#191a15;--ink:#f2ece0;--ink-2:#a99c85;
 --ink-3:#6f6653;--rule:#2b2d25;--good:#7ed3a2;--good-bg:#16281e;--warn:#e8bd63;--warn-bg:#2a2214}}
:root[data-theme="light"]{--ground:#fbf7f0;--panel:#fff;--ink:#231d13;--ink-2:#6b5d48;--ink-3:#9c8e77;
 --rule:#eae0ce;--good:#2e7a51;--good-bg:#e7f3ec;--warn:#a6771f;--warn-bg:#faf0dc}
:root[data-theme="dark"]{--ground:#100f0c;--panel:#191a15;--ink:#f2ece0;--ink-2:#a99c85;--ink-3:#6f6653;
 --rule:#2b2d25;--good:#7ed3a2;--good-bg:#16281e;--warn:#e8bd63;--warn-bg:#2a2214}
.wrap{background:var(--ground);color:var(--ink);font-family:var(--sans);line-height:1.55;
 padding:clamp(20px,4vw,52px);min-height:100vh}
.inner{max-width:1000px;margin:0 auto;display:flex;flex-direction:column;gap:clamp(22px,3vw,38px)}
.eyebrow{font-family:var(--mono);font-size:11px;letter-spacing:.16em;text-transform:uppercase;
 color:var(--ink-3);margin:0 0 10px}
h1{font-size:clamp(26px,4.4vw,40px);line-height:1.1;margin:0;font-weight:600;letter-spacing:-.015em}
.lede{margin:14px 0 0;max-width:66ch;color:var(--ink-2);font-size:clamp(15px,1.5vw,17px)}
.card{background:var(--panel);border:1px solid var(--rule);border-radius:3px;overflow:hidden}
.card h2{margin:0;padding:15px 20px 0;font-size:17px;font-weight:600}
.card > p{margin:8px 20px 14px;color:var(--ink-2);font-size:14px;max-width:76ch}
.grounds{display:flex;flex-wrap:wrap;border-top:1px solid var(--rule)}
.gcol{flex:1 1 300px;padding:14px 20px 18px}.gcol+.gcol{border-left:1px solid var(--rule)}
.gname{font-family:var(--mono);font-size:10px;letter-spacing:.12em;text-transform:uppercase;
 color:var(--ink-3);margin-bottom:10px}
.row{display:flex;align-items:flex-end;gap:18px}.one{text-align:center}
.stage{display:flex;align-items:center;justify-content:center;border-radius:2px;padding:0 14px}
.stage.stone{background:var(--stone)}.stage.floor{background:var(--floor)}
.spin{display:block;background-repeat:no-repeat;animation-duration:1.1s;
 animation-timing-function:steps(${N});animation-iteration-count:infinite}
.lv{background-image:url('${live}')}.dd{background-image:url('${dead}')}
.lab{font-family:var(--mono);font-size:10px;color:var(--ink-3);padding-top:6px}
${sizes.map(([px]) => '@keyframes sp' + px + '{from{background-position:0 0}to{background-position:-' + (px * N) + 'px 0}}').join('\n')}
@media (prefers-reduced-motion:reduce){.spin{animation:none}}
table{width:100%;border-collapse:collapse;font-size:14px}
td{padding:10px 14px;border-bottom:1px solid var(--rule)}tr:last-child td{border-bottom:0}
td.n{font-family:var(--mono);font-variant-numeric:tabular-nums;text-align:right;white-space:nowrap}
td.n.g{color:var(--good);font-weight:600}td.n.w{color:var(--warn);font-weight:600}
.flag{background:var(--warn-bg);border:1px solid var(--rule);border-left:3px solid var(--warn);
 border-radius:3px;padding:17px 22px}
.flag h2{margin:0 0 9px;font-size:18px;font-weight:600}
.flag p{margin:0;max-width:78ch;font-size:15px;color:var(--ink-2)}
.flag p+p{margin-top:9px}.flag b{color:var(--ink)}
footer{border-top:1px solid var(--rule);padding-top:20px;color:var(--ink-3);font-size:13px;max-width:76ch}
code{font-family:var(--mono);font-size:12.5px;color:var(--ink-2)}
</style>
<div class="wrap"><div class="inner">
<header>
  <p class="eyebrow">Swoobah Man &middot; the chosen coin &middot; generated, sliced, measured</p>
  <h1>The S coin, spinning</h1>
  <p class="lede">Six rotation frames in one generation, so the gold and the lighting are identical
    across the turn. Sliced, normalised on height, played as a ten-frame cycle. Its frame widths
    scored <strong>0.054 rms</strong> against the cosine curve a real spinning coin follows &mdash;
    best of nine strips, and eight times closer than the first attempt.</p>
</header>

<div class="card">
  <h2>LIVE &mdash; the money</h2>
  <p>What a player walks through. The near-black S is what lets it survive on your sandstone, which
    is the same brightness as the gold itself.</p>
  <div class="grounds">
    <div class="gcol"><div class="gname">on your sandstone</div>${strip('lv', 'stone')}</div>
    <div class="gcol"><div class="gname">on the dark corridor</div>${strip('lv', 'floor')}</div>
  </div>
</div>

<div class="card">
  <h2>DEAD &mdash; the frame the run locks</h2>
  <p>Derived from the live sheet in code rather than generated separately, by mapping each pixel's
    luminance onto the game's own dead ramp. Same geometry, same frame widths, same highlights, hue
    gone. Generated as its own render it would drift, and the field going grey would read as the
    coins being swapped out rather than dying.</p>
  <div class="grounds">
    <div class="gcol"><div class="gname">on your sandstone</div>${strip('dd', 'stone')}</div>
    <div class="gcol"><div class="gname">on the dark corridor</div>${strip('dd', 'floor')}</div>
  </div>
</div>

<div class="card">
  <h2>Measured at fifteen pixels</h2>
  <table><tbody>
    <tr><td>LIVE, dark ink against your sandstone</td><td class="n g">7.79 : 1</td></tr>
    <tr><td>LIVE, bright ink against the floor</td><td class="n g">7.18 : 1</td></tr>
    <tr><td>the lock signal, live against dead</td><td class="n g">3.48 : 1</td></tr>
    <tr><td>DEAD against the sand floor</td><td class="n w">1.63 : 1</td></tr>
  </tbody></table>
</div>

<div class="flag">
  <h2>The dead coin was tuned against a floor you are replacing</h2>
  <p>The shipped dead slate <code>#4d5a66</code> measures <b>2.51:1</b> on the old near-black teal
    floor &mdash; which reproduces the figure written in the source exactly. On your sand floor the
    same ink is <b>1.30:1</b>. It nearly vanishes, so the lock would read as the coins being
    <em>collected</em> rather than dying.</p>
  <p>And it cannot be fixed by lightening it. To clear 3:1 on sand a dead coin needs luminance
    0.292; the live coin's median is 0.437, which puts them <b>1.42:1</b> apart. <b>On a light floor
    the dead state cannot be carried by value at all</b> &mdash; it has to be carried by chroma.
    Which also means this repo's 3:1 rule is the wrong instrument for this one signal: a luminance
    ratio cannot see the difference between gold and grey of the same brightness.</p>
</div>

<footer><p>Sheets, the slicer and the dead-derivation are in
  <code>swoobah-man/output/hfcoin/</code>. The dead ramp is the game's own <code>orbDead</code> /
  <code>orbDeadHi</code> / <code>orbDeadLo</code>. Contrast measured off the keyed sprite downsampled
  to shipped size, never off the 1024px render.</p></footer>
</div></div>`

writeFileSync(OUT, html)
console.log('wrote', OUT, (html.length / 1024).toFixed(0) + ' KB')
