"""rc_page.py -- METRICS.json + sheets/ -> COMPARE.html (local page, relative paths, no network)."""
import os, json, html

RC = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
M = json.load(open(os.path.join(RC, 'METRICS.json')))
V = ('v0', 'v1', 'v2')
NAME = {'v0': 'V0 · HUIDIG', 'v1': 'V1 · TRIPO H3.1', 'v2': 'V2 · MESHY 7.1'}
KIND = {'v0': 'root-only (geen skelet) · de game zoals hij nu is',
        'v1': 'HAND-gerigd in Blender · Meshy auto-rig weigerde (422)',
        'v2': 'HAND-gerigd in Blender · Meshy auto-rig weigerde (422)'}
ROWS = [('walk', 'D'), ('walk', 'L'), ('walk', 'U'), ('idle', 'D'), ('idle', 'L')]
N = {'walk': 12, 'idle': 27}


def cv(v, clip, d, box):
    return ('<canvas class="anim" width="%d" height="%d" data-src="sheets/%s_%s_%s_%d.png" data-n="%d" data-box="%d"></canvas>'
            % (box, box, v, clip, d, box, N[clip], box))


def grid(box):
    out = ['<div class="grid" style="--box:%dpx">' % box, '<div class="h"></div>']
    out += ['<div class="h"><b>%s</b><span>%s</span></div>' % (NAME[v], KIND[v]) for v in V]
    for clip, d in ROWS:
        out.append('<div class="rl">%s %s</div>' % (clip, d))
        out += ['<div class="cell">%s</div>' % cv(v, clip, d, box) for v in V]
    out.append('</div>')
    return '\n'.join(out)


def f(x, n=2): return ('%.' + str(n) + 'f') % x


def table():
    S = {v: M[v]['summary'] for v in V}; O = {v: M[v]['on_model_D_rest'] for v in V}
    rows = [
        ('walk · max centroid-stap (px, game size)', lambda v: f(S[v]['walk_step_max']), 'lager = kleinere sprong per frame'),
        ('walk · max 2e verschil centroid (px)', lambda v: f(S[v]['walk_accel_max']), 'lager = gelijkmatiger tempo (minder schok)'),
        ('walk · IoU opeenvolgend min / gem', lambda v: f(S[v]['walk_iou_min'], 3) + ' / ' + f(S[v]['walk_iou_mean'], 3), 'hoger = minder vormverandering per frame'),
        ('walk · loopnaad (stap / buurstappen)', lambda v: f(S[v]['walk_seam_ratio_max']), '1.0 = naad beweegt als elk ander frame'),
        ('idle · max centroid-stap (px)', lambda v: f(S[v]['idle_step_max']), ''),
        ('idle · IoU min', lambda v: f(S[v]['idle_iou_min'], 3), ''),
        ('idle · loopnaad', lambda v: f(S[v]['idle_seam_ratio_max']), ''),
        ('scheur/zwart-vlak-scan (frames gevlagd / totaal)', lambda v: '%d / %d' % (S[v]['tear_frames_flagged'], S[v]['frames_total']), 'automatisch: gat in alpha >4 px @2x of zwart vlak'),
        ('on-model · b/h (goedgekeurd %s)' % f(O['v0']['wh_ratio_approved'], 3), lambda v: f(O[v]['wh_ratio'], 3), ''),
        ('on-model · mantel ΔE76 vs goedgekeurd', lambda v: f(O[v]['cloak_deltaE76'], 1), 'alle drie door dezelfde post, dus onderling vergelijkbaar'),
        ('on-model · cyaan visor aanwezig (px @128)', lambda v: ('ja' if O[v]['cyan_visor_present'] else 'NEE') + ' (%d)' % O[v]['cyan_visor_px_128'], ''),
        ('on-model · gezicht op de RUG', lambda v: {'v0': 'nee', 'v1': 'JA — Tripo Janus-defect', 'v2': 'nee'}[v], 'zie walk U'),
    ]
    out = ['<table><thead><tr><th>meting</th>' + ''.join('<th>%s</th>' % NAME[v] for v in V) + '<th>lezing</th></tr></thead><tbody>']
    for lab, fn, note in rows:
        out.append('<tr><td>%s</td>%s<td class="n">%s</td></tr>' % (html.escape(lab), ''.join('<td>%s</td>' % fn(v) for v in V), html.escape(note)))
    out.append('</tbody></table>')
    return '\n'.join(out)


PAGE = """<title>Thief Rig Compare</title>
<style>
:root{--bg:#f4f1ee;--ink:#1d1a1c;--mute:#6b6167;--line:#d9d0d4;--card:#ffffff;--lane:#612c41;--acc:#b06030;color-scheme:light}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){--bg:#17131a;--ink:#eee6ea;--mute:#a597a0;--line:#3a3038;--card:#211b23;color-scheme:dark}}
:root[data-theme="dark"]{--bg:#17131a;--ink:#eee6ea;--mute:#a597a0;--line:#3a3038;--card:#211b23;color-scheme:dark}
body{background:var(--bg);color:var(--ink);font:15px/1.5 system-ui,-apple-system,Segoe UI,sans-serif;margin:0;padding-block:24px 64px;padding-inline:max(16px,4vw)}
h1{font-size:26px;margin:0 0 4px}h2{font-size:18px;margin:36px 0 10px}p{max-width:78ch;margin:6px 0}.mute{color:var(--mute)}
.bar{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin:14px 0}
button{font:inherit;padding:6px 14px;border:1px solid var(--line);background:var(--card);color:var(--ink);border-radius:6px;cursor:pointer}
.wrap{overflow-x:auto}
.grid{display:grid;grid-template-columns:70px repeat(3,minmax(calc(var(--box) + 16px),1fr));gap:8px;min-width:max-content}
.h{display:flex;flex-direction:column;font-size:13px;padding:4px 2px}.h span{color:var(--mute);font-size:12px}
.rl{font:600 12px/1 ui-monospace,Consolas,monospace;color:var(--mute);align-self:center;text-transform:uppercase}
.cell{background:var(--lane);border-radius:6px;display:flex;justify-content:center;align-items:center;padding:8px}
canvas{display:block}
table{border-collapse:collapse;font-size:14px;min-width:720px}th,td{border-bottom:1px solid var(--line);padding:6px 10px;text-align:left;vertical-align:top}
th{font-weight:600}td.n{color:var(--mute);font-size:12px}
ul{max-width:82ch;padding-left:20px}li{margin:4px 0}code{font-size:13px}
</style>
<h1>THE LITTLE THIEF · soepelheidstest</h1>
<p class="mute">SWOOBAH MAN · 2026-09-23 · test, geen game-wijziging. Zelfde camera (35° zuid), zelfde lichtrig (S35/S37 uit output/blender/cast.blend), zelfde post op alle drie, zelfde sheet-regel (box 128 / fit 111), 24 fps. Walk = 12 frames, idle = 27 frames (één ademhaling op 0,9 Hz).</p>
<div class="bar"><button id="pp">pauze</button><span class="mute" id="fps">24 fps</span></div>
<h2>Game-formaat (128-box)</h2>
<div class="wrap">%(g1)s</div>
<h2>2× ter inspectie (256-box)</h2>
<div class="wrap">%(g2)s</div>
<h2>Metingen</h2>
<div class="wrap">%(tab)s</div>
<p class="mute">Alle cijfers staan per clip en per richting in <code>METRICS.json</code>. GIF's: <code>gif/v0.gif</code>, <code>gif/v1.gif</code>, <code>gif/v2.gif</code>, <code>gif/COMBINED_side_by_side.gif</code> (GIF speelt op 25 fps: 40 ms is de dichtstbijzijnde GIF-tijd bij 41,7 ms).</p>
<h2>Wat je moet weten voor je oordeelt</h2>
<ul>
<li><b>Niets is automatisch gerigd.</b> Meshy's auto-rig (fal-ai/meshy/rigging/multi-animation) weigerde beide meshes met 422: <i>"Pose estimation failed … must be a humanoid character with clearly defined limbs"</i>. De thief heeft geen benen. V1 en V2 zijn daarom met de hand gerigd in Blender: 8 botten (root, pelvis, chest, head, twee mantelhelften als "benen", twee armstompjes), zoneweights gemeten op de vertices, en op beide EXACT dezelfde keys. Verschil V1↔V2 = alleen de mesh.</li>
<li><b>V0 is root-only</b>: de glide van S36 (één mesh, zweven + squash + kanteling), zoals de game hem nu speelt. V0 idle = walk-frame 0 met de ademhaling van de engine (sy ×1+0,03·sin, sx ×1−0,018·sin, rond de voet).</li>
<li><b>V1 heeft een tweede gezicht op de rug</b> (Tripo H3.1 Janus-defect, niet door de rig): zichtbaar in walk U en als oog-vorm achter op het hoofd in L.</li>
<li><b>Grootte:</b> alle drie op dezelfde regel (gezamenlijke bbox van walk+idle per richting → 111 px). V0 staat daardoor iets groter dan in de game, waar zijn box ook ruimte houdt voor de sprong van idle_break.</li>
<li><b>Post:</b> lift 1,45 / gamma 1,00 / bloom 0,55 / radius 7 op alle drie. De brief noemde 1,22/0,88/0,4 (S32-waarde); die reproduceert de gedeployde V0-frames op 2,97/255, deze op 0,33/255.</li>
<li><b>Visor:</b> V1/V2 dragen V0's eigen visor-materiaal met V0's eigen sterkte per frame. Die puls loopt in V0 niet rond (2,97 → 2,27, dan terug naar 2,97): een kleine helderheidssprong op de loopnaad, bij alle drie gelijk.</li>
<li><b>Bekende artefacten van de hand-rig</b> (met het oog gezien in de 2×-frames): in walk L op de pasuitersten (f8–f10) een kreukel in het zijpaneel bij het armstompje en een inkeping waar de twee mantelhelften uit elkaar gaan; de L-pas is ongelijk (0,3 px vs 2,0 px stappen in de twee helften van de cyclus). Dat komt uit mijn keys, niet uit de generator.</li>
</ul>
<script>
(function(){
  var cs=[].slice.call(document.querySelectorAll('canvas.anim')),imgs={},t0=performance.now(),run=true,paused=0;
  cs.forEach(function(c){var s=c.dataset.src;if(!imgs[s]){imgs[s]=new Image();imgs[s].src=s;}c._img=imgs[s];c._ctx=c.getContext('2d');c._last=-1;});
  function tick(now){
    if(run){var fr=Math.floor((now-t0)/1000*24);
      cs.forEach(function(c){var n=+c.dataset.n,b=+c.dataset.box,i=fr%%n;if(i===c._last||!c._img.complete)return;c._last=i;
        c._ctx.clearRect(0,0,b,b);c._ctx.drawImage(c._img,i*b,0,b,b,0,0,b,b);});}
    requestAnimationFrame(tick);}
  requestAnimationFrame(tick);
  document.getElementById('pp').onclick=function(){run=!run;if(run){t0+=performance.now()-paused;}else{paused=performance.now();}this.textContent=run?'pauze':'speel';};
})();
</script>
"""

open(os.path.join(RC, 'COMPARE.html'), 'w', encoding='utf-8').write(PAGE % {'g1': grid(128), 'g2': grid(256), 'tab': table()})
print('COMPARE.html written')
