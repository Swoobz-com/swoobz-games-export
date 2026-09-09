import base64, os, io, json
from PIL import Image
# S43: the cast approval page (same artifact URL as S41/S42). Top: violet for approval + the lava-bounce
# rim proof. Below: cyan as approved. Run from swoobah-man/. Reuses the S41 builder's style block.
SM = os.getcwd()
OUT = os.path.join('output', 'spine-s41', 'artifact-cyan.html')
CY, VI, L = 'output/spine-s41/cyan/', 'output/spine-s41/violet/', 'output/live-s41/'
STYLE = open('tools/s41/build-artifact-cyan.py', encoding='utf-8').read().split('<style>')[1].split('</style>')[0].replace('{{', '{').replace('}}', '}')

def raw_uri(rel, mime):
    return f'data:{mime};base64,' + base64.b64encode(open(os.path.join(SM, rel), 'rb').read()).decode()
def png_uri(rel): return raw_uri(rel, 'image/png')
def jpg_uri(rel, w=None, q=88):
    im = Image.open(os.path.join(SM, rel)).convert('RGB')
    if w and im.width > w:
        im = im.resize((w, int(im.height * w / im.width)), Image.LANCZOS)
    b = io.BytesIO(); im.save(b, 'JPEG', quality=q, optimize=True)
    return 'data:image/jpeg;base64,' + base64.b64encode(b.getvalue()).decode()
def exists(rel): return os.path.exists(os.path.join(SM, rel))
def n(x, d=2): return ('%.*f' % (d, x)).replace('.', ',')

def gif(folder, k, cap, scale=3):
    if not exists(folder + k): return ''
    im = Image.open(os.path.join(SM, folder + k)); w, h = im.size
    return (f'<figure><img src="{raw_uri(folder + k, "image/gif")}" width="{w*scale}" height="{h*scale}" alt="{k}" style="image-rendering:pixelated">'
            f'<figcaption>{cap}<br><code>{k}</code> · {w}×{h} · {getattr(im, "n_frames", 1)} frames</figcaption></figure>')
def pic(rel, alt, scale=2, pixel=True):
    if not exists(rel): return ''
    w = Image.open(os.path.join(SM, rel)).width * scale
    ir = 'image-rendering:pixelated;' if pixel else ''
    return f'<figure style="margin:14px 0 0"><img src="{png_uri(rel)}" alt="{alt}" style="display:block;max-width:100%;width:{w}px;{ir}border-radius:4px"></figure>'

vs = json.load(open(VI + 'sheets/sheets.json'))['sheets']
vm = json.load(open(VI + '_measure.json')) if exists(VI + '_measure.json') else {}
viou = json.load(open(VI + 'setup-vs-tile.json'))['iou_alpha32']
hl = json.load(open(L + 'head-lstar.json')) if exists(L + 'head-lstar.json') else None

def head_rows():
    if not hl: return ''
    S = hl['summary']; out = ''
    for label, b, a in (('L*', 'before_fill', 'after_rim'), ('chroma C*', 'before_chroma', 'after_chroma'),
                        ('hoekafstand tot de ember (°)', 'before_hue_from_ember', 'after_hue_from_ember')):
        B, A = S[b], S[a]
        out += f"<tr><td>{label}</td><td>{n(B['min'])} / {n(B['mean'])} / {n(B['max'])}</td><td>{n(A['min'])} / {n(A['mean'])} / {n(A['max'])}</td></tr>"
    return out

html = f"""<title>Swoobah Man · Cyan rig</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,500;12..96,700&family=IBM+Plex+Sans:wght@400;600&family=IBM+Plex+Mono:wght@400;500&display=swap">
<style>{STYLE}</style>
<div class="wrap">
<header>
  <div class="eyebrow">Swoobah Man · sessie 43 · cyan goedgekeurd, origineel · violet ter goedkeuring · 9 september 2026</div>
  <h1>Violet door het contract, en de lava-bounce als rand.</h1>
  <p class="lead">Jouw keuze origineel staat; gloss is weg. Cyan is de goedgekeurde rig en leest nu, net als de andere vijf straks, uit één cast-config. Vóór violet zit de engine-fix erin die alle zes raakt: de lava-bounce is een rand op de lava-kant, geen vulling meer, en gate 6a meet tegen laansteen. Daaronder violet, helemaal door het contract, met twee beslissingen die ik heb moeten nemen en die jij bezit.</p>
  <div class="pills"><span class="pill">origineel</span><span class="pill">één cast-config, cyan byte-identiek</span><span class="pill">bounce = rand · LB1–LB6 groen</span><span class="pill">6a tegen steen</span><span class="pill">violet IoU {n(viou,4)}</span><span class="pill warn">3 beslissingen bij violet</span></div>
</header>

<section>
  <div class="eyebrow">Engine-fix · lava-bounce op dekkende sprites · dezelfde 3 s, dezelfde klok</div>
  <h2>Vulling (vóór) naast rand (na)</h2>
  <div class="gifs">
    {gif(L, 'live-cyan-bounce-before-after.gif', 'Links VÓÓR: de oude bounce vult de hele kop en trekt hem rond frame 45–60 bruin-grijs. Rechts NA: een rand op de lava-kant, buitenste 30 % van de straal, warm van tint maar met de chroma begrensd; het midden van de body verschuift 0,1 L*.', 2)}
  </div>
  <div class="scroll"><table>
  <tr><th>kop van cyan, 90 frames, min / gem. / max</th><th>vóór (vulling)</th><th>na (rand)</th></tr>
  {head_rows()}
  </table></div>
  <p>De twee getallen die de klacht waren: de vulling trok de kop tot 7° van de ember-tint met een chroma die instortte tot 4,6. De rand komt nooit binnen 133° en zakt nooit onder 11,5. Gate <code>_qa-lavabounce --cast=s41</code> is herschreven voor een rand op zijn eigen inkt: LB3 db* +10,8 (vloer +5), LB4 db* +0,6 en tint draait 4° naar de ember, LB5 flikker, LB6 nieuw: midden ≤ 3 L* en tintdrift ≤ 25°. Beide must-fail-controles bijten. Op s38 meet de gate nog exact de S37h-stand. Gate 6a sluit magma uit de noemer (Lab a* ≥ 40 en b* ≥ 35, 24 van 15.876 plate-pixels): s38 13/13 onveranderd, live-frames onder 2,0 van 23 naar 7, en die 7 staan voor 88 tot 91 % op magma.</p>
</section>

<section>
  <div class="eyebrow">Violet · nerveus · uit dezelfde cast-config als cyan</div>
  <h2>Idle, darts en ruk, move, power, blink</h2>
  <div class="gifs">
    {gif(VI, 'idle-front-90px.gif', 'Idle op 2×: bob ±3 bordpx, twee cycli per seconde; de ogen schieten in stappen naar links en rechts (0,15 / 0,40 / 0,65 / 0,90 s); elke halve seconde een ruk van 1,5 bordpx omhoog waarbij de wenkbrauwen meeliften.', 2)}
    {gif(VI, 'dart-jerk-90px.gif', 'Dezelfde loop, getimed om de darts en de twee rukken te laten zien.', 2)}
    {gif(VI, 'idle-side-45px.gif', 'Idle side: gezicht 1,9 bordpx naar voren geschoven, beide wenkbrauwen mee (met één wenkbrauw leest hij als een eenwenkbrauwige uitdrukking).')}
    {gif(VI, 'move-ruler-2tiles.gif', 'Move: 2 tegels per loop, twee bobs, 6° lean alleen op side; move-front en move-back zonder lean.')}
    {gif(VI, 'power-45px.gif', 'Power: wenkbrauwen 1 bordpx omhoog, pupillen 0,6, mond O, oogleden verborgen.')}
    {gif(VI, 'blink-45px.gif', 'Blink: drie echte cellen, 120 ms. Trigger 4,0 s zit in de engine.')}
  </div>
</section>

<section>
  <div class="eyebrow">Violet · levend op het bord · zelfde opzet als cyan</div>
  <h2>3 s op het bord en op de kale plate, en geposeerd</h2>
  <div class="gifs">
    {gif(L, 'live-violet-30fps.gif', 'Violet 3 s op het levende bord: alle S38-lagen aan, rand-bounce, blink op 4,0 s.', 2)}
    {gif(L, 'live-violet-posed-30fps.gif', 'Geposeerd: 2 s idle met blink, 1 s power.', 2)}
  </div>
  <p>De rand-bounce gedraagt zich ook op violet: kop-chroma minimaal 26,8, nooit binnen 85° van de ember. Maar violet haalt de zichtbaarheidsvloer van 2,0 niet, en dat ligt aan de figuur, niet aan de lava: zijn inkt is L* 41 op een laan van L* 32; geposeerd op gewone laansteen leest hij 1,70 tot 1,80 waar cyan 2,10 tot 2,29 leest. Zie beslissing 3.</p>
</section>

<section class="wide">
  <div class="eyebrow">Violet · setup tegen tile, silhouet, inpaint</div>
  <h2>IoU {n(viou,4)} · silhouet 48/48 · kassen en mond eruit</h2>
  <img src="{jpg_uri(VI + 'setup-vs-tile.png', 900)}" alt="Violet tile links, setup-pose rechts">
  {pic(VI + 'silhouette-idle-front-32px.png', 'Silhouet idle front', 1)}
  {pic(VI + 'silhouette-idle-side-32px.png', 'Silhouet idle side', 1)}
  {pic(VI + 'silhouette-idle-back-32px.png', 'Silhouet idle back', 1)}
  <img src="{jpg_uri(VI + '_inpaint/compare-v3.png', 1000)}" alt="Violet inpaint: origineel, geleverd, contrast-gestrekt">
  <p>Violet heeft wenkbrauwen: twaalf lagen in plaats van tien. De cut moest opnieuw afgeleid worden (inktdrempel, sclera-vloer, oogbol als convex hull om een iris van 91 px, wenkbrauwen gescheiden op overlap): hersamenstelling IoU 1,000, RGB-verschil 0. Inpaint met de cyan-v3-methode, alpha byte-identiek; de kassen lezen op de back-skin nu binnen ±0,8 L* van hun omgeving. Rest: de lichte glansstreepjes van de wenkbrauwen blijven in de body, ~2×1,5 bordpx.</p>
</section>

<section>
  <div class="eyebrow">Violet · cijfers</div>
  <div class="scroll"><table>
  <tr><th>wet</th><th>eis</th><th>violet</th></tr>
  <tr><td>bob</td><td>3 bordpx, vol</td><td>±3,0 bordpx = ±6 rig-px, 2 cycli per idle én per move; hoofd-top reist 6 bordpx piek-piek op de sheet</td></tr>
  <tr><td>hover</td><td>3 bordpx</td><td><b>4,5 bordpx gemiddeld</b> (9 rig-px) — zie beslissing 1</td></tr>
  <tr><td>onder de grondlijn</td><td>niets</td><td>0 rijen op 14 sheets; laagste speling idle 0,83 · move-side 2,51 · power 3,58 bordpx</td></tr>
  <tr><td>setup vs tile</td><td>≥ 0,98</td><td>{n(viou,4)}</td></tr>
  <tr><td>breedte</td><td>≤ 2,5 / 3 tegel</td><td>1,664 / 1,664</td></tr>
  <tr><td>sheets</td><td>bordschaal</td><td>cel 60×62, root (30,58); idle 16@16 (een 2 Hz bob op 12 fps mist zijn pieken) · move 16@20 · power 12@30 · turn 3@25 · blink 3@25</td></tr>
  <tr><td>oogboxen</td><td>eyes.json</td><td>eye-L +0,32/+0,11/−0,75/−1,33 · eye-R +0,48/+0,05/−0,85/−1,44 · mond 0,00 — violet heeft geen donkere oogring, de cut is de sclera-hull en landt net binnen de box</td></tr>
  <tr><td>lean</td><td>6° in bewegingsrichting</td><td>alleen move-side; front/back 0°; comp 3,6</td></tr>
  <tr><td>rig</td><td>—</td><td>close_loop 0 bone-keys · validate 0/0 · silhouet 48/48 · cyan.json onveranderd door elke config-wijziging</td></tr>
  </table></div>
</section>

<section>
  <div class="eyebrow">Drie beslissingen bij violet · jij bezit ze</div>
  <h2>Hover van een volle ghost, waar de darts zitten, en violets waarde</h2>
  <ol>
    <li><b>Hover 4,5 bordpx in plaats van 3.</b> Een volle bob van ±3 bordpx plus de zoomgolf van ±1 bordpx zakt bij een gemiddelde hover van 3 tot 1,1 bordpx ONDER de laan. De enige manier om op 3 te blijven is de bob halveren, en dan is een volle ghost gelijk aan cyan. Gebouwd op 4,5 (dezelfde speling als cyan). Alternatief: hover 3 en de bob op ±2 bordpx.</li>
    <li><b>Darts op het oog, niet op de pupil.</b> Violets iris vult zijn oogwit: 0,32 rig-px vrije ruimte. Een pupil-dart van ±2,5 rig-px hangt een derde van de iris buiten het oog. Nu beweegt het hele oog (wit, iris, ooglid) als één stuk; op 45 px leest het als dezelfde flits. Om dezelfde reden is cyans side-pupilvoorsprong nul geworden.</li>
    <li><b>Violet is te donker voor de laan.</b> Inkt L* 41 tegen laan L* 32: ratio 1,7 tot 1,8 op steen, onder de 2,0 die de thief-gate hanteert (cyan 2,1 tot 2,3). Opties: de body-laag ongeveer +8 L* lichter (een levels-pas op de laag, zoals de inpaint: geen generatie, alpha blijft), of een lichte outline, of de vloer geldt niet voor ghosts. Jouw keuze; niets gedaan.</li>
  </ol>
  <p>Kleiner, zonder vraag: violet heeft op side beide wenkbrauwen (jouw brief zei alleen de nabije); de ooglid-droop van 40–60 % is geërfd en leest slaperig op een nerveuze ghost, niet eigenhandig veranderd.</p>
</section>

<section>
  <div class="eyebrow">Cyan · goedgekeurd · origineel</div>
  <h2>Ter referentie</h2>
  <div class="gifs">
    {gif(CY, 'idle-front-45px.gif', 'Cyan idle, de goedgekeurde rig, nu uit de cast-config (byte-identiek aan de goedkeuring).')}
    {gif(L, 'live-cyan-30fps.gif', 'Cyan 3 s op het levende bord, met de rand-bounce.', 2)}
  </div>
</section>
</div>
"""
open(OUT, 'w', encoding='utf-8', newline='\n').write(html)
print('written', len(html) // 1024, 'KB')
