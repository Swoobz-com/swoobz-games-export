import base64, os, io
from PIL import Image
SM = r'C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man'
# S41: builds the approval page for the cyan rig. Run from swoobah-man/. Publish OUT with the Artifact tool (url = the existing artifact, redeploy in place).
OUT = os.path.join('output', 'spine-s41', 'artifact-cyan.html')
C = 'output/spine-s41/cyan/'

def raw_uri(rel, mime):
    return f'data:{mime};base64,' + base64.b64encode(open(os.path.join(SM, rel), 'rb').read()).decode()
def jpg_uri(rel, w=None, q=88):
    im = Image.open(os.path.join(SM, rel)).convert('RGB')
    if w and im.width > w:
        im = im.resize((w, int(im.height * w / im.width)), Image.LANCZOS)
    b = io.BytesIO(); im.save(b, 'JPEG', quality=q, optimize=True)
    return 'data:image/jpeg;base64,' + base64.b64encode(b.getvalue()).decode()

G = {k: raw_uri(C + k, 'image/gif') for k in ['idle-front-45px.gif', 'idle-side-45px.gif', 'idle-front-90px.gif', 'move-ruler-2tiles.gif', 'power-45px.gif', 'blink-45px.gif']}
setup = jpg_uri(C + 'setup-vs-tile.png', 900)
sil = {k: raw_uri(C + f'silhouette-idle-{k}-32px.png', 'image/png') for k in ['front', 'side', 'back']}
contact = jpg_uri('output/spine-s41/contact-cyan.png', 1100)

def gif(k, cap, scale=3):
    im = Image.open(os.path.join(SM, C + k)); w, h = im.size
    return f'<figure><img src="{G[k]}" width="{w*scale}" height="{h*scale}" alt="{k}" style="image-rendering:pixelated"><figcaption>{cap}<br><code>{k}</code> · {w}×{h} · {getattr(im, "n_frames", 1)} frames</figcaption></figure>'

html = f"""<title>Swoobah Man · Cyan rig</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,500;12..96,700&family=IBM+Plex+Sans:wght@400;600&family=IBM+Plex+Mono:wght@400;500&display=swap">
<style>
:root{{--bg:#f3ece4;--surface:#faf6f1;--ink:#1d1520;--muted:#6b5c66;--line:#d9cdc4;--accent:#1f7a8c;--accent-soft:#d6ebef;--warn:#8a5a10;--warn-soft:#f4e6c6}}
@media (prefers-color-scheme: dark){{:root:not([data-theme="light"]){{--bg:#14101a;--surface:#1f1826;--ink:#ece2d6;--muted:#a3929c;--line:#3a2f3f;--accent:#5ed3e6;--accent-soft:#163038;--warn:#e8b45a;--warn-soft:#3a2d14}}}}
:root[data-theme="dark"]{{--bg:#14101a;--surface:#1f1826;--ink:#ece2d6;--muted:#a3929c;--line:#3a2f3f;--accent:#5ed3e6;--accent-soft:#163038;--warn:#e8b45a;--warn-soft:#3a2d14}}
*{{box-sizing:border-box}}
body{{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 "IBM Plex Sans",system-ui,sans-serif}}
.wrap{{max-width:1080px;margin:0 auto;padding:40px 24px 80px}}
h1,h2{{font-family:"Bricolage Grotesque","IBM Plex Sans",sans-serif;text-wrap:balance;margin:0}}
h1{{font-size:clamp(30px,4.5vw,44px);font-weight:700;line-height:1.05}}
h2{{font-size:22px;font-weight:700}}
.eyebrow{{font:500 12px/1 "IBM Plex Mono",monospace;letter-spacing:.14em;text-transform:uppercase;color:var(--accent)}}
.lead{{max-width:68ch;color:var(--muted);font-size:17px;margin:14px 0 0}}
header{{display:grid;gap:12px;padding-bottom:24px;border-bottom:1px solid var(--line)}}
.pills{{display:flex;flex-wrap:wrap;gap:8px}}
.pill{{font:500 13px/1 "IBM Plex Mono",monospace;padding:7px 10px;border-radius:999px;background:var(--accent-soft);color:var(--accent);white-space:nowrap}}
.pill.warn{{background:var(--warn-soft);color:var(--warn)}}
section{{padding:28px 0;border-bottom:1px solid var(--line)}}
.gifs{{display:flex;flex-wrap:wrap;gap:22px;margin-top:14px;align-items:flex-start}}
.gifs figure{{margin:0;display:grid;gap:6px}}
.gifs img{{display:block;border-radius:4px;background:#000;max-width:100%;height:auto}}
.gifs figcaption{{font-size:13px;color:var(--muted);max-width:36ch}}
.wide img{{width:100%;display:block;border-radius:4px;margin-top:12px}}
table{{border-collapse:collapse;font:13px/1.45 "IBM Plex Mono",monospace;font-variant-numeric:tabular-nums;margin-top:12px}}
th,td{{text-align:left;padding:6px 10px;border-bottom:1px solid var(--line);vertical-align:top}}
.scroll{{overflow-x:auto}}
code{{font:500 .92em "IBM Plex Mono",monospace;background:var(--surface);border:1px solid var(--line);border-radius:3px;padding:1px 5px}}
p{{max-width:70ch}}
ol{{max-width:70ch;padding-left:22px}}
li{{margin:6px 0}}
</style>
<div class="wrap">
<header>
  <div class="eyebrow">Swoobah Man · sessie 41 · cyan als padvinder · 9 september 2026</div>
  <h1>Cyan door het hele contract, ter goedkeuring</h1>
  <p class="lead">Eén ghost helemaal: cut in tien lagen uit de S40R-tile, Spine-rig via de MCP met root op de grondlijn en de golvende onderrand als mesh op drie control-bones, alle contract-animaties, render-sheets op bordschaal. Niets in de engine. Jij keurt goed, dan pas de andere vijf.</p>
  <div class="pills"><span class="pill">setup vs tile IoU 0,998</span><span class="pill">idle exact 1,000 s, t=0 = gemiddelde</span><span class="pill">breedte 1,67 tegel</span><span class="pill">0 px onder de grondlijn</span><span class="pill">silhouet 36/36</span><span class="pill warn">2 beslissingen onderaan</span></div>
</header>

<section>
  <div class="eyebrow">Bewegen · op een echte laan, 3× vergroot</div>
  <h2>Idle, move, power, blink</h2>
  <div class="gifs">
    {gif('idle-front-45px.gif', 'Idle front op bordschaal: bob ±1,5 bordpx (cyan = half), gordijngolf één cyclus per loop, oogleden zakken 40 tot 60 %, mond zucht.')}
    {gif('idle-side-45px.gif', 'Idle side: hetzelfde lichaam, het verre oog weg; de engine spiegelt voor links.')}
    {gif('idle-front-90px.gif', 'Idle op 2× rig-maat (90 px) om de golf en de oogleden te zien.', 2)}
    {gif('move-ruler-2tiles.gif', 'Move: de cyaan liniaal is exact 2 tegels; de ghost steekt hem over in precies één loop. Twee bobs per loop, dus één bob per tegel. Niets glijdt want de rig verplaatst niets; de engine doet dat.')}
    {gif('power-45px.gif', 'Power: trillen ±1,5 rig-px, pupillen op 0,6, mond naar O. Kleur komt uit de engine.')}
    {gif('blink-45px.gif', 'Blink: eyelid-slots 120 ms zichtbaar op track 1.')}
  </div>
</section>

<section class="wide">
  <div class="eyebrow">Setup-pose tegen de tile</div>
  <h2>IoU 0,9984</h2>
  <img src="{setup}" alt="Tile links, setup-pose rechts">
  <p>Links de S40R-tile, rechts de rig in setup-pose op tile-schaal. De eye-slots staan op de pixel op de gesneden oogboxen; de mond op 0,004 bordpx van eyes.json. Het oogverschil met eyes.json is precies de outline (ongeveer 1 bordpx), die de cut meeneemt en eyes.json niet.</p>
</section>

<section class="wide">
  <div class="eyebrow">Silhouet-test</div>
  <h2>Elke idle-frame op 32 px, drie skins</h2>
  <img src="{sil['front']}" alt="Silhouet idle front"><img src="{sil['side']}" alt="Silhouet idle side"><img src="{sil['back']}" alt="Silhouet idle back">
</section>

<section class="wide">
  <div class="eyebrow">De cut</div>
  <h2>Tien lagen, hersamenstelling exact</h2>
  <img src="{contact}" alt="Contact sheet cyan: tile, hersamengesteld, diff, lagen">
  <p>Body, bottom-wave (6 px gevederde overlap), eye-L/R met outline, pupil-L/R, mond, glinster, eyelid-L/R geschilderd uit de body-kleur. IoU 1,000, RGB-diff 0. Geen fal-generatie nodig.</p>
</section>

<section>
  <div class="eyebrow">Cijfers</div>
  <div class="scroll"><table>
  <tr><th>wet</th><th>eis</th><th>cyan</th></tr>
  <tr><td>rig-hoogte / hover</td><td>90 rig-px / 3 bordpx</td><td>90,0 / 6,0 rig-px = 3,0 bordpx</td></tr>
  <tr><td>idle loop</td><td>exact 1,0 s, t=0 gemiddelde</td><td>1,000 s, 12 cellen @ 12 fps, close_loop voegt 0 keys toe</td></tr>
  <tr><td>bob</td><td>cyan half</td><td>±1,5 rig-px (vol zou ±3,0 zijn)</td></tr>
  <tr><td>breedte idle / animatie</td><td>≤ 2,5 / ≤ 3 tegel</td><td>1,673 / 1,673 tegel</td></tr>
  <tr><td>onder de grondlijn</td><td>niets</td><td>0 rijen op 14 sheets, bij alpha ≥ 1</td></tr>
  <tr><td>speling boven de grond</td><td>—</td><td>idle 2,65 · move 5,40 · power 4,15 · turn 6,03 rig-px</td></tr>
  <tr><td>setup vs tile</td><td>≥ 0,98</td><td>0,9984</td></tr>
  <tr><td>sheets</td><td>12 fps</td><td>cel 60×56 bordpx, root (30,52); idle 12@12 · move 16@20 · power 12@30 · turn 3@25 · blink 3@25 (sneller dan 5 Hz aliast op 12 fps; echte fps per sheet vastgelegd)</td></tr>
  <tr><td>atlas</td><td>2×</td><td>256×128, handgepakt, render-bewezen</td></tr>
  <tr><td>.spine-project</td><td>—</td><td>niet mogelijk met Spine Trial; JSON 4.2 + atlas + sheets zijn de oplevering; de engine draait geen Spine-runtime, de sheets zijn de fallback-sprites</td></tr>
  </table></div>
</section>

<section>
  <div class="eyebrow">Twee beslissingen, gelden voor alle zes</div>
  <h2>Voordat de andere vijf gebouwd worden</h2>
  <ol>
    <li><b>Oogkassen en mond zitten in de body-laag gebakken.</b> De cut is exact als hersamenstelling, maar als rig laat de body-laag de kassen zien zodra een oog verplaatst; daarom is side gebouwd door het verre oog weg te laten, en toont back twee kas-koepels en een donker mondpuntje van ~2 px. Laten (leest prima op 45 px), of de kassen uit de body-PNG inpainten onder de §0-gate van 0,98.</li>
    <li><b>Eén move kan geen lean per skin dragen.</b> De 6° lean is een eigen bone; op side klopt hij, op front en back leest een Z-rotatie als een scheve hover, want "het scherm in" bestaat niet in 2D. Accepteren, of buiten het contract move-front en move-back zonder lean.</li>
  </ol>
  <p>Eén bewuste afwijking: cyan's zakkende oogleden zijn tijdens idle zichtbaar (40 tot 60 % dicht), want zichtbaarheid alleen kan "zakken" niet uitdrukken. Setup houdt ze verborgen, dus de IoU-gate is onaangeraakt; blink op track 1 sluit ze 120 ms volledig.</p>
  <p>Recept-toevoeging voor de andere vijf: de MCP-renderer clipt per driehoek en laat op elke gedeelde mesh-rand een gat van 1 px; opgelost door de driehoeken 0,25 rig-px om hun zwaartepunt te groeien.</p>
</section>
</div>
"""
open(OUT, 'w', encoding='utf-8', newline='\n').write(html)
print('written', len(html) // 1024, 'KB')
