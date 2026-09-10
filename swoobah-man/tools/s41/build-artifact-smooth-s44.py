import base64, os, io, json
from PIL import Image
# S44: the smoothness page (same artifact URL). cyan + violet, OLD (12 fps / 1x) against NEW (30 fps / 2x),
# live on the board, plus the curves and the violet +12 L*. Run from swoobah-man/.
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
            f'<figcaption>{cap}<br><code>{k}</code> · {w}×{h} · {getattr(im, "n_frames", 1)} frames · {im.info.get("duration", 0)} ms/frame</figcaption></figure>')
def pic(rel, alt, scale=2, pixel=True, cap=''):
    if not exists(rel): return ''
    w = Image.open(os.path.join(SM, rel)).width * scale
    ir = 'image-rendering:pixelated;' if pixel else ''
    c = f'<figcaption style="font-size:13px;color:var(--muted);margin-top:6px">{cap}</figcaption>' if cap else ''
    return f'<figure style="margin:14px 0 0"><img src="{png_uri(rel)}" alt="{alt}" style="display:block;max-width:100%;width:{w}px;{ir}border-radius:4px">{c}</figure>'

def gates(fig):
    p = f'output/spine-s41/{fig}/_gates.json'
    return json.load(open(p)) if exists(p) else {}
def contrast(fig):
    p = f'output/spine-s41/{fig}/_contrast.json'
    return json.load(open(p)) if exists(p) else {}
cfg = json.load(open('output/spine-s41/cast-config.json'))
cur = cfg['defaults'].get('curves', {})
def figcur(fig, k):
    return cfg['figures'].get(fig, {}).get('curves', {}).get(k, cur.get(k))
gc, gv = gates('cyan'), gates('violet'); cc, cv = contrast('cyan'), contrast('violet')
def ms(g, k):
    v = g.get(k, 0)
    if isinstance(v, dict):
        for kk in ('measured_ms', 'ms', 'lag_ms', 'measured'):
            if kk in v: return float(v[kk])
        for vv in v.values():
            if isinstance(vv, (int, float)): return float(vv)
        return 0.0
    return float(v or 0)

def ovn(fig):
    """old-vs-new block for one figure: side-by-side gif + 4x crop strip, live and posed."""
    out = ''
    g = f'live-{fig}-old-vs-new.gif'
    if exists(L + g):
        out += gif(L, g, f'{fig} live, 3 s: links OUD (12 fps, 1×), rechts NIEUW (30 fps, 2× via de cache met smoothing). Dezelfde trace, dezelfde klok, dezelfde frames.', 1)
    for pose in ('', '-posed'):
        c = f'old-vs-new-{fig}{pose}-crop4x.png'
        if exists(L + c):
            out += pic(L + c, f'{fig} crop 4x', 1, True, f'Uitsnede rond {fig} op 4×, acht gelijke frames: boven oud, onder nieuw.')
    return out

html = f"""<title>Swoobah Man · Cyan rig</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,500;12..96,700&family=IBM+Plex+Sans:wght@400;600&family=IBM+Plex+Mono:wght@400;500&display=swap">
<style>{STYLE}</style>
<div class="wrap">
<header>
  <div class="eyebrow">Swoobah Man · sessie 44 · de smoothness-ronde · cyan en violet, oud tegen nieuw · 10 september 2026</div>
  <h1>Zelfde rigs, nieuwe bake: 30 fps, 2×, en curves.</h1>
  <p class="lead">Jouw bake-regel, op cyan en violet: alle clips op 30 fps, gebakken op 2× en in de engine met smoothing naar canvas geschaald via een cache op weergavegrootte, en de curves als constanten in de cast-config (golfrand loopt achter de bob, ogen achter het hoofd, squash bij elke bob-omkeer, ease-out op darts en ruk, move_in en move_out bij vertrek en aankomst). Violet is goedgekeurd met +12 L* op body en zoom en haalt nu de nieuwe regel: elke figuur ≥ 2,0 tegen laansteen. Hover 3, bob ±2, darts op het oog. Gates onveranderd en groen. Hieronder oud naast nieuw, levend op het bord.</p>
  <div class="pills"><span class="pill">30 fps · 2×</span><span class="pill">cache op weergavegrootte</span><span class="pill">contrast cyan {n(cc.get('ratio',0),3)} · violet {n(cv.get('ratio',0),3)}</span><span class="pill">hover 3 · bob ±2</span><span class="pill">?cast=s38 byte-identiek</span></div>
</header>

<section>
  <div class="eyebrow">Oud tegen nieuw · levend op het bord · dezelfde traces en klok</div>
  <h2>Cyan</h2>
  <div class="gifs">{ovn('cyan')}</div>
</section>

<section>
  <div class="eyebrow">Oud tegen nieuw · levend op het bord</div>
  <h2>Violet, nu +12 L*</h2>
  <div class="gifs">{ovn('violet')}</div>
</section>

<section>
  <div class="eyebrow">De sheets zelf · 30 fps op 2× · oude bake ernaast</div>
  <h2>Idle en de nieuwe move_in / move_out</h2>
  <div class="gifs">
    {gif(CY, 'idle-front-90px.gif', 'Cyan idle NIEUW: 30 cellen; golfrand 100 ms achter de bob, ogen 60 ms achter het hoofd, squash op de omkeer.', 2)}
    {gif(VI, 'idle-front-90px.gif', 'Violet idle NIEUW: golf 80 ms, ogen 40 ms, darts en ruk met ease-out, +12 L*.', 2)}
    {gif(CY, 'move-inout-90px.gif', 'Cyan: move_in (anticipatie: 3° terug + 1,03/0,97) → move → move_out (overshoot 2° en afremmen), elk 3 cellen op 30 fps.', 2)}
    {gif(VI, 'move-inout-90px.gif', 'Violet: dezelfde clips.', 2)}
  </div>
</section>

<section>
  <div class="eyebrow">Curves · constanten in de cast-config · gemeten op de sheets</div>
  <div class="scroll"><table>
  <tr><th>curve</th><th>config</th><th>cyan gemeten</th><th>violet gemeten</th></tr>
  <tr><td>wave_lag_ms (golfrand achter de bob)</td><td>cyan {figcur('cyan','wave_lag_ms')} · violet {figcur('violet','wave_lag_ms')}</td><td>{n(ms(gc,'wave_lag'),1)} ms</td><td>{n(ms(gv,'wave_lag'),1)} ms</td></tr>
  <tr><td>eye_drag_ms (ogen achter het hoofd)</td><td>cyan {figcur('cyan','eye_drag_ms')} · violet {figcur('violet','eye_drag_ms')}</td><td>{n(ms(gc,'eye_drag'),1)} ms</td><td>{n(ms(gv,'eye_drag'),1)} ms</td></tr>
  <tr><td>squash bij bob-omkeer</td><td>scaleX 1,04 / scaleY 0,96 · 2 cellen</td><td>dip 3,6 rig-px op de omkeercellen</td><td>dip 3,6 rig-px</td></tr>
  <tr><td>ease-out</td><td>bezier [0, 0,7, 0,3, 1] op darts, ruk, brow</td><td>—</td><td>darts en ruk zonder stap</td></tr>
  <tr><td>move_in / move_out</td><td>3 cellen @ 30 fps</td><td colspan="2">engine speelt ze bij vertrek uit stilstand en bij aankomst; tijdens doorlopend rijden niet</td></tr>
  <tr><td>fps per sheet</td><td>idle 30 · move 30 (24 cellen op de 0,8 s loop) · power 30 · turn/blink 25</td><td colspan="2">"move 40 cellen" over 0,8 s is 50 fps; die variant is óók gebakken (sheets-move50) — zeg welke</td></tr>
  <tr><td>bake</td><td>2× (cyan cel 120×112, violet 120×124)</td><td colspan="2">engine schaalt met smoothing naar weergavegrootte, één keer per maat, gecached</td></tr>
  </table></div>
</section>

<section>
  <div class="eyebrow">Gates · onveranderd · eigen instrument</div>
  <div class="scroll"><table>
  <tr><th>gate</th><th>cyan</th><th>violet</th></tr>
  <tr><td>idle exact 1,0 s · t=0 gemiddelde</td><td>30 cellen @ 30 fps = 1,000 s · ja</td><td>1,000 s · ja</td></tr>
  <tr><td>hover</td><td>6,0 rig-px = 3 bordpx</td><td>6,0 rig-px = 3 bordpx (was 4,5)</td></tr>
  <tr><td>bob</td><td>±1,5 bordpx (goedgekeurde halve bob)</td><td>±2 bordpx</td></tr>
  <tr><td>onder de grondlijn</td><td>0 rijen op 20 sheets</td><td>0 rijen op 20 sheets (laagste 0,15 rig-px boven de laan)</td></tr>
  <tr><td>silhouet elke cel op 32 px</td><td>30/30 × 3 skins</td><td>30/30 × 3 skins</td></tr>
  <tr><td>setup vs tile</td><td>0,9984</td><td>0,9967</td></tr>
  <tr><td>contrast vs laansteen (≥ 2,0)</td><td>{n(cc.get('ratio',0),3)} (donkere plate {n(cc.get('ratio_vs_darker',0),3)})</td><td>{n(cv.get('ratio',0),3)} (donkere plate {n(cv.get('ratio_vs_darker',0),3)})</td></tr>
  <tr><td>rig</td><td colspan="2">validate 0/0 · close_loop 0 bone-keys · blink 3 cellen · alpha van violets body en zoom byte-identiek na +12 L*</td></tr>
  </table></div>
  <p>Eén ding om te weten: violet haalt de 2,0 met 0,04 marge op de lichtere laansteen (op de donkere 2,66). +14 zou 2,11 geven; +12 is jouw getal en staat.</p>
</section>
</div>
"""
open(OUT, 'w', encoding='utf-8', newline='\n').write(html)
print('written', len(html) // 1024, 'KB')
