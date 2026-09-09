import base64, os, io, json
from PIL import Image
# S42: rebuilds the cyan approval page (same artifact URL as S41) with the round-2 rig, the live test
# and the original-vs-gloss pick. Run from swoobah-man/. Reuses the S41 builder's style block.
SM = os.getcwd()
OUT = os.path.join('output', 'spine-s41', 'artifact-cyan.html')
C = 'output/spine-s41/cyan/'
L = 'output/live-s41/'
STYLE = open('tools/s41/build-artifact-cyan.py', encoding='utf-8').read().split('<style>')[1].split('</style>')[0].replace('{{', '{').replace('}}', '}')

def raw_uri(rel, mime):
    return f'data:{mime};base64,' + base64.b64encode(open(os.path.join(SM, rel), 'rb').read()).decode()
def jpg_uri(rel, w=None, q=88):
    im = Image.open(os.path.join(SM, rel)).convert('RGB')
    if w and im.width > w:
        im = im.resize((w, int(im.height * w / im.width)), Image.LANCZOS)
    b = io.BytesIO(); im.save(b, 'JPEG', quality=q, optimize=True)
    return 'data:image/jpeg;base64,' + base64.b64encode(b.getvalue()).decode()

RIG_GIFS = ['idle-front-45px.gif', 'idle-side-45px.gif', 'idle-front-90px.gif', 'idle-front-90px-gloss.gif',
            'move-ruler-2tiles.gif', 'power-45px.gif', 'blink-45px.gif']
LIVE_GIFS = ['live-cyan-orig-vs-gloss.gif', 'live-cyan-orig-vs-gloss-bare.gif', 'live-cyan-posed-30fps.gif']
G = {k: raw_uri(C + k, 'image/gif') for k in RIG_GIFS}
LG = {k: raw_uri(L + k, 'image/gif') for k in LIVE_GIFS}
glosschk = raw_uri(C + '_chk-gloss-vs-orig.png', 'image/png'); glosschk_w = Image.open(C + '_chk-gloss-vs-orig.png').width * 2
inpaint = jpg_uri(C + '_inpaint/compare.png', 1000)
MEAS = {'orig': 'measure.json', 'orig_bare': 'measure-bare.json', 'gloss': 'measure-gloss.json',
        'gloss_bare': 'measure-gloss-bare.json', 'posed': 'measure-posed.json'}
M = {k: json.load(open(L + f)) for k, f in MEAS.items()}

def gif(k, cap, scale=3):
    im = Image.open(os.path.join(SM, C + k)); w, h = im.size
    return (f'<figure><img src="{G[k]}" width="{w*scale}" height="{h*scale}" alt="{k}" style="image-rendering:pixelated">'
            f'<figcaption>{cap}<br><code>{k}</code> · {w}×{h} · {getattr(im, "n_frames", 1)} frames</figcaption></figure>')
def lgif(k, cap, scale=2):
    im = Image.open(os.path.join(SM, L + k)); w, h = im.size
    return (f'<figure><img src="{LG[k]}" width="{w*scale}" height="{h*scale}" alt="{k}" style="image-rendering:pixelated">'
            f'<figcaption>{cap}<br><code>{k}</code> · {im.n_frames} frames · 3,0 s</figcaption></figure>')
def n(x, d=2): return ('%.*f' % (d, x)).replace('.', ',')
def row(label, k):
    s = M[k]['summary']; c = s['contrast_vs_plate']
    under = sum(1 for f in M[k]['frames'] if f['contrast_vs_plate'] < 2.0)
    return (f"<tr><td>{label}</td><td>{n(s['specular_peak_L']['mean'])}</td><td>{n(s['body_L_mean']['mean'])}</td>"
            f"<td>{n(s['lane_ring_L_mean']['mean'])}</td><td>{n(s['specular_over_lane_L']['mean'])}</td>"
            f"<td>{n(c['min'],3)} / {n(c['mean'],3)}</td><td>{under}/90</td></tr>")

html = f"""<title>Swoobah Man · Cyan rig</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,500;12..96,700&family=IBM+Plex+Sans:wght@400;600&family=IBM+Plex+Mono:wght@400;500&display=swap">
<style>{STYLE}</style>
<div class="wrap">
<header>
  <div class="eyebrow">Swoobah Man · sessie 42 · cyan, tweede ronde op jouw vier fixes · 9 september 2026</div>
  <h1>Cyan opnieuw, nu ook levend op het bord. Kies: origineel of gloss.</h1>
  <p class="lead">Je vier fixes zitten erin (amplitude in bordpx, hover als gemiddelde met niets onder de grond, power met ogen open, blink in drie frames), plus je drie antwoorden: kassen en mond uit de body geïnpaint, move-front en move-back zonder lean, oogleden alleen in idle. Daarna de live-test die je vroeg: cyan 3 s op het echte bord naast dezelfde 3 s op de kale plate, in twee varianten. Eén keuze onderaan, die geldt voor alle zes.</p>
  <div class="pills"><span class="pill">bob ±1,5 bordpx</span><span class="pill">hover 3 bordpx gemiddeld · 0 px onder de grond</span><span class="pill">IoU 0,998</span><span class="pill">silhouet 36/36</span><span class="pill">?cast=s38 byte-identiek</span><span class="pill warn">1 keuze onderaan</span></div>
</header>

<section>
  <div class="eyebrow">Live-test · desktop 1600×900 · dezelfde 3,0 s, dezelfde klok, dezelfde staat</div>
  <h2>Origineel naast gloss, op het levende bord en op de kale plate</h2>
  <div class="gifs">
    {lgif('live-cyan-orig-vs-gloss.gif', 'Links ORIGINEEL, rechts GLOSS. Alle S38-lagen aan: lava-bounce, lantaarns, schaduw, pellets, engine-licht. Frame-identiek: zelfde clip, skin, cel en positie op alle 90 frames; alleen de sheet verschilt.')}
    {lgif('live-cyan-orig-vs-gloss-bare.gif', 'Dezelfde 90 frames op de KALE PLATE: geen lava-bounce, lantaarns, schaduw, pellets of engine-licht.')}
    {lgif('live-cyan-posed-30fps.gif', 'Geposeerd: 2 s idle (met blink) en 1 s power, origineel, alle lagen aan. Idle en power kwamen in de 3 s loop-opname niet voor.')}
  </div>
  <p>Uitsnede 160×120 bordpx rond cyan, 3× vergroot, camera volgt zijn root. Het bord tekent een tegel op 16,6 canvas-px, dus cyan staat op de desktop op ongeveer 27 canvas-px hoog: de sheet van 45 bordpx wordt 0,6× geschaald voordat hij op het glas komt.</p>
</section>

<section>
  <div class="eyebrow">Meting per variant · 90 frames · L* op de body-pixels van cyan</div>
  <h2>Speculaire piek tegen de laan</h2>
  <div class="scroll"><table>
  <tr><th>variant</th><th>piek L* (gem.)</th><th>body L* (gem.)</th><th>laan-ring L*</th><th>piek − laan</th><th>thief-tegen-laan min / gem.</th><th>frames &lt; 2,0</th></tr>
  {row('origineel · levend', 'orig')}
  {row('origineel · kale plate', 'orig_bare')}
  {row('gloss · levend', 'gloss')}
  {row('gloss · kale plate', 'gloss_bare')}
  {row('origineel · geposeerd idle+power', 'posed')}
  </table></div>
  <p>Gloss = een post-op op dezelfde lagen, geen generatie: highlight-slot alpha 0,4 en een levels-pas op de body waarbij de lichtste 10 % naar L* 85 gaat (in Lab, met een zachte schouder, zodat de cyaan niet clipt naar grijs). Alpha van alle 14 sheets byte-identiek aan het origineel. Effect op identieke frames: piek +1,4 L*, body gemiddeld +0,7, P90 van de body 77,7 naar 83,9. Klein en echt: een fellere glansband en een scherpere rand.</p>
  <p>De thief-tegen-laan-ratio (formule van gate 6a) zakt in 25 tot 30 van de 90 frames onder de 2,0-vloer, in beide varianten, met als dieptepunt 1,05:1. Dat is de noemer, niet de sprite: de geposeerde opname op gewone laansteen leest 2,02 tot 2,20 met 0 frames onder de vloer. Op open magma haalt geen van beide varianten de vloer; gloss sluit dat gat niet.</p>
</section>

<section>
  <div class="eyebrow">Origineel tegen gloss · stil</div>
  <h2>De sheets naast elkaar</h2>
  <div class="gifs">
    {gif('idle-front-90px.gif', 'Origineel, idle front op 90 px.', 2)}
    {gif('idle-front-90px-gloss.gif', 'Gloss, idle front op 90 px.', 2)}
  </div>
  <figure style="margin:14px 0 0"><img src="{glosschk}" alt="Origineel en gloss op 45 en 90 px op de laan" style="display:block;max-width:100%;width:{glosschk_w}px;image-rendering:pixelated;border-radius:4px"></figure>
</section>

<section>
  <div class="eyebrow">Je vier fixes · wat er veranderd is, met de maat</div>
  <h2>Idle, move, power, blink, tweede ronde</h2>
  <div class="gifs">
    {gif('idle-front-45px.gif', 'Idle front: bob ±1,5 BORDpx (was ±1,5 rig-px, de helft). Hover 3 bordpx gemiddeld; laagste rij 0,58 bordpx boven de grond.')}
    {gif('idle-side-45px.gif', 'Idle side, nu met de geïnpainte body: het hele gezicht 1,75 bordpx naar de voorkant geschoven, beide pupillen leiden. Leest als "die kant op kijken", geen 3/4-kop.')}
    {gif('move-ruler-2tiles.gif', 'Move (side, met de 6° lean): liniaal exact 2 tegels, nu OP de grondlijn getekend. Move-front en move-back zijn aparte clips zonder lean. In move rijdt hij 1,8 bordpx hoger dan in idle: de prijs van 6° op een zoom van 74 rig-px.')}
    {gif('power-45px.gif', 'Power: ogen open, oogleden verborgen, pupillen 0,6, mond O.')}
    {gif('blink-45px.gif', 'Blink: drie echte cellen (dicht 70 %, dicht 100 %, open 85 %) in idle-context. 0,75 als derde cel rendert identiek aan de eerste, vandaar 0,85.')}
  </div>
</section>

<section class="wide">
  <div class="eyebrow">Kassen en mond uit de body · onder de 0,98-gate</div>
  <h2>Inpaint zonder generatie</h2>
  <img src="{inpaint}" alt="Origineel, afgekeurde v1, geleverde v2 op 45 px en als back-skin">
  <p>Twee fal-fills afgekeurd (allebei verzonnen nieuwe glansvlekken, $0,08 besteed). Geleverd: per kas een kleurveld gefit op de onaangeraakte ring eromheen plus een harmonische rest. Alpha byte-identiek, hersamenstelling IoU 1,000, ΔE00 tegen de ring 3,9. Rest: waar de kassen zaten ligt op de back-skin een zachte schaduw van ongeveer 2 L*, op 45 px onzichtbaar bij normaal contrast.</p>
</section>

<section>
  <div class="eyebrow">Cijfers</div>
  <div class="scroll"><table>
  <tr><th>wet</th><th>eis</th><th>cyan, ronde 2</th></tr>
  <tr><td>bob</td><td>3 bordpx, cyan half</td><td>±1,5 bordpx = ±3,0 rig-px</td></tr>
  <tr><td>hover</td><td>3 bordpx, root op de laan</td><td>6,0 rig-px gemiddeld, t=0 = gemiddelde pose</td></tr>
  <tr><td>onder de grondlijn</td><td>niets</td><td>0 rijen op 14 sheets; laagste speling idle 0,58 · move-front/back 0,83 · power 2,08 · move-side 2,51 · turn/blink 3,01 bordpx</td></tr>
  <tr><td>lean</td><td>6° in de bewegingsrichting</td><td>alleen op move-side; move-front / move-back 0°</td></tr>
  <tr><td>oogleden</td><td>idle 40–60 % · power verborgen</td><td>zo gebouwd; blink 3 cellen @ 25 fps</td></tr>
  <tr><td>setup vs tile</td><td>≥ 0,98</td><td>0,9984</td></tr>
  <tr><td>breedte</td><td>≤ 2,5 / 3 tegel</td><td>1,673 / 1,673 (move-side 1,636)</td></tr>
  <tr><td>sheets</td><td>bordschaal</td><td>cel 60×56, root (30,52); idle 12@12 · move 16@20 · power 12@30 · turn 3@25 · blink 3@25; gloss: 14/14 alpha-identiek</td></tr>
  <tr><td>engine</td><td>naast S38 op de switch</td><td><code>?cast=s41</code> (alleen cyan), <code>&amp;variant=gloss</code>; <code>?cast=s38</code> byte-identiek aan HEAD, 6/6 runs + eigen run, 0 van 4.678.912 bytes</td></tr>
  </table></div>
</section>

<section>
  <div class="eyebrow">Eén keuze · geldt voor alle zes</div>
  <h2>Origineel of gloss?</h2>
  <ol>
    <li><b>Origineel</b>: de S40R-tile zoals hij is, alleen kassen en mond geïnpaint.</li>
    <li><b>Gloss</b>: dezelfde lagen met highlight op 0,4 en de lichtste 10 % van de body naar L* 85.</li>
  </ol>
  <p>Twee dingen om te weten, geen vragen: op de desktop staat cyan op ~27 canvas-px (de follow-camera op de telefoon schaalt anders), en de side-skin is met de geïnpainte body een verschuiving, geen draai; een echte 3/4-kop is een face-scaleX in de skin, drie regels, als je dat wilt.</p>
</section>
</div>
"""
open(OUT, 'w', encoding='utf-8', newline='\n').write(html)
print('written', len(html) // 1024, 'KB')
