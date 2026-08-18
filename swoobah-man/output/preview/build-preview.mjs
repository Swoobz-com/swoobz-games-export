/* Builds the wall-height preview page with the board renders inlined as data
 * URIs — the Artifact CSP blocks every external host, so nothing may be linked. */
import { readFileSync, writeFileSync } from 'node:fs'
import puppeteer from 'puppeteer-core'

const ROOT = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man'
const OUT = 'C:/Users/Erstr/AppData/Local/Temp/claude/C--Users-Erstr-OneDrive-Bureaublad-swoobz-games-export/c10aac37-3448-4d10-a110-7827d722f858/scratchpad/wall-height.html'

const OPTS = [
  {
    h: '0.50', tag: 'shipping today',
    verdict: 'reads as a floorplan',
    note: 'Every coin visible, zero occlusion, but the stone has no mass — the board reads as a drawing of a maze rather than a place with walls in it. This is what is in the build right now.',
    state: 'now',
  },
  {
    h: '1.15', tag: 'your template',
    verdict: 'the value your own drawing measures',
    note: 'Derived from input/template how dimenson work.png — the wall face over the row ratio, 2.3, which at the 0.50 squash is 1.15 tiles. Stone gains real volume and the corridor network still reads end to end.',
    state: 'pick',
  },
  {
    h: '1.53', tag: "your kit's own proportion",
    verdict: 'chunkier, more physical',
    note: 'The ratio baked into the marble and sandbrick drops: an 85px bar against a 130px side face. Choosing this means the masonry courses in the generated art land at exactly the proportion they were drawn for.',
    state: 'alt',
  },
  {
    h: '2.10', tag: 'you rejected this once',
    verdict: 'too high — your own call',
    note: 'Shown for the bracket only. After seeing this height in session 6 you said "little bit to high dont you think all dots have to be seen". Kept in the ladder so the range is honest, not because it is a candidate.',
    state: 'out',
  },
]

const br = await puppeteer.launch({ channel: 'chrome', headless: 'new', args: ['--no-sandbox'] })
const page = await br.newPage()
for (const o of OPTS) {
  const raw = readFileSync(`${ROOT}/output/preview/HERO-${o.h}.jpg`).toString('base64')
  o.src = await page.evaluate(async (d) => {
    const img = new Image(); img.src = 'data:image/jpeg;base64,' + d; await img.decode()
    const w = 620, s = w / img.width
    const c = document.createElement('canvas')
    c.width = w; c.height = Math.round(img.height * s)
    const x = c.getContext('2d')
    x.imageSmoothingQuality = 'high'
    x.drawImage(img, 0, 0, c.width, c.height)
    return c.toDataURL('image/jpeg', 0.82)
  }, raw)
  console.log(`HERO-${o.h}  ${(o.src.length / 1024).toFixed(0)} KB inlined`)
}
await br.close()

const card = (o) => `
      <figure class="opt opt--${o.state}">
        <div class="opt__shot"><img src="${o.src}" alt="The 25 by 50 board rendered with walls ${o.h} tiles tall, seen under the game camera." loading="lazy"></div>
        <figcaption>
          <div class="opt__head">
            <span class="opt__h">${o.h}<span class="opt__u">tiles</span></span>
            <span class="opt__tag">${o.tag}</span>
          </div>
          <p class="opt__verdict">${o.verdict}</p>
          <p class="opt__note">${o.note}</p>
        </figcaption>
      </figure>`

const html = `<title>SWOOBAH MAN — wall height</title>
<style>
  :root{
    --sand:#e4ac72; --crown:#f4d3ad; --shade:#8a5334; --gold:#f0b542; --volt:#00d8e6;
    --ground:#fbf4ec; --panel:#ffffff; --ink:#231a13; --ink-2:#6d5947; --ink-3:#9a8672;
    --rule:#e6d7c6; --shot-bg:#efe2d2;
    --pick:#7a5a1f; --pick-bg:#f6e7c8;
    --mono:ui-monospace,"SF Mono","Cascadia Mono","Roboto Mono",Menlo,Consolas,monospace;
    --sans:"Avenir Next","Segoe UI",Inter,system-ui,-apple-system,sans-serif;
  }
  @media (prefers-color-scheme:dark){
    :root{
      --ground:#0b0d11; --panel:#141821; --ink:#f0e6da; --ink-2:#a89985; --ink-3:#6f6455;
      --rule:#262c38; --shot-bg:#080a0d;
      --pick:#f4d3ad; --pick-bg:#2a2216;
    }
  }
  :root[data-theme="light"]{
    --ground:#fbf4ec; --panel:#ffffff; --ink:#231a13; --ink-2:#6d5947; --ink-3:#9a8672;
    --rule:#e6d7c6; --shot-bg:#efe2d2; --pick:#7a5a1f; --pick-bg:#f6e7c8;
  }
  :root[data-theme="dark"]{
    --ground:#0b0d11; --panel:#141821; --ink:#f0e6da; --ink-2:#a89985; --ink-3:#6f6455;
    --rule:#262c38; --shot-bg:#080a0d; --pick:#f4d3ad; --pick-bg:#2a2216;
  }

  .wrap{background:var(--ground);color:var(--ink);font-family:var(--sans);
    line-height:1.55;padding:clamp(20px,4vw,52px);min-height:100vh}
  .inner{max-width:1180px;margin:0 auto;display:flex;flex-direction:column;gap:clamp(24px,3.5vw,44px)}

  .eyebrow{font-family:var(--mono);font-size:11px;letter-spacing:.16em;text-transform:uppercase;
    color:var(--ink-3);margin:0 0 10px}
  h1{font-size:clamp(26px,4.4vw,42px);line-height:1.1;margin:0;text-wrap:balance;font-weight:600;
    letter-spacing:-.015em}
  .lede{margin:14px 0 0;max-width:62ch;color:var(--ink-2);font-size:clamp(15px,1.5vw,17px)}

  .facts{display:flex;flex-wrap:wrap;gap:0;border:1px solid var(--rule);border-radius:3px;
    overflow:hidden;background:var(--panel)}
  .fact{flex:1 1 150px;padding:14px 18px;border-right:1px solid var(--rule)}
  .fact:last-child{border-right:0}
  .fact dt{font-family:var(--mono);font-size:10.5px;letter-spacing:.13em;text-transform:uppercase;
    color:var(--ink-3);margin:0 0 5px}
  .fact dd{margin:0;font-family:var(--mono);font-size:19px;font-variant-numeric:tabular-nums;
    color:var(--ink)}

  .flag{border:1px solid var(--rule);border-left:3px solid var(--gold);background:var(--panel);
    border-radius:3px;padding:16px 20px}
  .flag h2{font-family:var(--mono);font-size:11px;letter-spacing:.14em;text-transform:uppercase;
    margin:0 0 8px;color:var(--gold)}
  .flag p{margin:0;color:var(--ink-2);max-width:76ch;font-size:15px}
  .flag p + p{margin-top:9px}

  .grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(290px,1fr));gap:22px}
  .opt{margin:0;background:var(--panel);border:1px solid var(--rule);border-radius:3px;
    overflow:hidden;display:flex;flex-direction:column}
  .opt--pick{border-color:var(--gold);box-shadow:0 0 0 1px var(--gold)}
  .opt__shot{background:var(--shot-bg);display:block}
  .opt__shot img{display:block;width:100%;height:auto}
  figcaption{padding:15px 18px 19px;display:flex;flex-direction:column;gap:8px}
  .opt__head{display:flex;align-items:baseline;gap:10px;flex-wrap:wrap}
  .opt__h{font-family:var(--mono);font-size:25px;font-variant-numeric:tabular-nums;
    letter-spacing:-.02em}
  .opt__u{font-size:11px;color:var(--ink-3);margin-left:5px;letter-spacing:.08em}
  .opt__tag{font-family:var(--mono);font-size:10.5px;letter-spacing:.1em;text-transform:uppercase;
    color:var(--pick);background:var(--pick-bg);padding:3px 8px;border-radius:2px}
  .opt--out .opt__tag{color:var(--ink-3);background:transparent;border:1px solid var(--rule)}
  .opt__verdict{margin:0;font-size:16px;color:var(--ink)}
  .opt__note{margin:0;font-size:13.5px;color:var(--ink-2);line-height:1.5}

  footer{border-top:1px solid var(--rule);padding-top:20px;color:var(--ink-3);font-size:13px;
    max-width:76ch}
  footer code{font-family:var(--mono);font-size:12.5px;color:var(--ink-2)}
  @media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
</style>

<div class="wrap"><div class="inner">

  <header>
    <p class="eyebrow">Swoobah Man · board 25 × 50 · one decision</p>
    <h1>How tall is the wall?</h1>
    <p class="lede">The same board, the same camera, four wall heights. Nothing else changes between
      these four pictures. This is the last thing blocking the art pass, and it is now a free choice —
      since the never-occlude rule landed, no part of the board's legibility depends on it.</p>
  </header>

  <dl class="facts">
    <div class="fact"><dt>open tiles</dt><dd>526</dd></div>
    <div class="fact"><dt>coins</dt><dd>509</dd></div>
    <div class="fact"><dt>wall tiles</dt><dd>724</dd></div>
    <div class="fact"><dt>spawn → gate</dt><dd>57</dd></div>
    <div class="fact"><dt>wall classes</dt><dd>25</dd></div>
  </dl>

  <div class="flag">
    <h2>Read the pictures with this in mind</h2>
    <p>This preview renderer does <strong>not</strong> implement the never-occlude rule that the real
      game has. In the build, a coin behind stone is x-rayed through it — dimmed fill, dark ring — so
      every coin reaches the screen at any wall height. The taller options below therefore lose
      <em>less</em> money in the real game than these pictures show.</p>
    <p>The stone colour here is the preview palette, not the shipped build and not your marble or
      sandbrick kits. Judge the <strong>height</strong> in these, not the material.</p>
  </div>

  <section class="grid">${OPTS.map(card).join('')}
  </section>

  <footer>
    <p>Rendered from the real generated board with <code>HERO_WALL=&lt;h&gt; node _qa-pacshot.mjs 25 50</code>.
      Board re-derived from <code>js/maze.js</code>; the 25 wall classes and 724 wall tiles were
      counted from that layout, not quoted from a document. Whichever height you pick sets the side-face
      proportion the stencil is authored at, so the masonry courses in the generated art land undistorted —
      which is why this decision comes before the art round, not after it.</p>
  </footer>

</div></div>
`

writeFileSync(OUT, html)
console.log('\nwrote', OUT, (html.length / 1024).toFixed(0) + ' KB')
