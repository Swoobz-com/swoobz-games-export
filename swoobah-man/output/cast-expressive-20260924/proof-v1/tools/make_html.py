"""Write proof-v1/PROOF.html (relative paths only) from build/videos.json, selfcheck.json, size-card.json and the deviations."""
import json, html
from pathlib import Path

HERE = Path(__file__).resolve().parent
PROOF = HERE.parent
B = PROOF / 'build'
V = json.loads((B / 'videos.json').read_text())
SC = json.loads((B / 'selfcheck.json').read_text())
SZ = json.loads((B / 'size-card.json').read_text())
DEV = json.loads((B / 'deviations.json').read_text())

ORDER = ['thief-main', 'cyan-main'] + [f'I-{i}' for i in range(1, 15)]


def esc(s):
    return html.escape(str(s))


def vid(name, label):
    m = V[name]
    return f'''<figure class="v" data-name="{name}">
  <video muted loop playsinline preload="auto" data-x1="video/{name}-1x.mp4" data-x3="video/{name}-3x.mp4" src="video/{name}-3x.mp4"></video>
  <figcaption><b>{esc(label)}</b> · {m["frames"]} frames = {m["seconds"]} s @ 60 fps · frame <span class="fn">0</span>
  · files: <a href="video/{name}-1x.mp4">1x mp4</a> · <a href="video/{name}-1x.gif">1x gif (30 fps)</a> · <a href="video/{name}-3x.mp4">3x mp4 (native)</a>
  <br><small>panels: {esc(" | ".join(m["titles"].get(p, p) for row in m["layout"] for p in row))}. Lane cellPx at 1x {m["lane_cellpx_1x_range"][0]}–{m["lane_cellpx_1x_range"][1]}
  (median = 22.5 by construction), view scale {m["view_scale_game_px_per_plate_px"]} game px per plate px.</small></figcaption></figure>'''


def main():
    rows = []
    for r in SC['clips']:
        inp = r.get('input_rows', [])
        ok = all((i['first_changed_frame'] == i['input_frame']) or str(i['first_changed_frame']).startswith('n/a') for i in inp)
        itxt = '; '.join(f"{i['event']} {i['input_frame']}→{i['first_changed_frame'] if not str(i['first_changed_frame']).startswith('n/a') else 'n/a'}" for i in inp) or '—'
        rows.append(f"<tr><td>{esc(r['clip'])}</td><td>{esc(r['panel'])}</td><td>{r['distinct_poses']}</td><td>{r['tears_max_hole_game_px2']}</td>"
                    f"<td>{r['below_ground_max_game_px']}</td><td>{r['cell_clip_max_game_px2']}</td><td>{r.get('pupil_off_eye_max_game_px2', '—')}</td>"
                    f"<td>{r.get('eye_off_dome_max_game_px2', '—')}</td><td class='{'ok' if ok else 'bad'}'>{esc(itxt)}</td>"
                    f"<td>{r['ground_postpass_lifted_poses']} / {r['ground_postpass_cloak_reduced_poses']}</td></tr>")
    pin = ''.join(f"<tr><td>{esc(k)}</td><td>{v['rest_height_game_px']}</td><td>{v['tiles']}</td><td class='{'ok' if v['pass_0.03'] else 'bad'}'>{v['delta_tiles_vs_2.00']:+.4f}</td></tr>"
                  for k, v in SC['size_pin'].items())
    diag = ''.join(f"<tr><td>{esc(k)}</td><td>{v['share game size (1x)']['whole_body_share']}</td><td>{v['share 4x']['whole_body_share']}</td>"
                   f"<td>{v.get('outline_HD_W1_vs_W3_game_px', v.get('outline_HD_F1_vs_F3_game_px', '—'))}</td><td>{v.get('outline_HD_W1_vs_W3_centroid_aligned_game_px', '—')}</td></tr>"
                   for k, v in SC['diagnostics'].items())
    sz = ''.join(f"<tr><td>{esc(k)}</td><td>{v['height_game_px']}</td><td>{v['tiles']}</td></tr>" for k, v in SZ.items())
    strips = []
    for n in ORDER[2:]:
        if n not in V:
            continue
        c = V[n].get('contact')
        strips.append(f'<section class="strip"><h3>{esc(n)} · {esc(V[n]["note"])}</h3>{vid(n, n)}'
                      + (f'<details><summary>contact strip (3x): k-2 … k+7 around every event; ▲ = the event frame</summary><img src="strips/{c}" loading="lazy"></details>' if c else '') + '</section>')
    devs = ''.join(f"<li><b>{esc(d['id'])}</b> {esc(d['what'])} <i>Why:</i> {esc(d['why'])}</li>" for d in DEV)
    page = f'''<!doctype html><html><head><meta charset="utf-8"><title>Swoobah Man · expressive cast · ROUGH MOVING PROOF v1</title>
<style>
body{{background:#141016;color:#e8e0d8;font:14px/1.45 system-ui,Segoe UI,Arial;margin:18px;max-width:2200px}}
h1{{font-size:20px}} h2{{margin-top:34px;border-top:1px solid #444;padding-top:14px}} h3{{font-size:15px;margin:18px 0 6px}}
.bar{{position:sticky;top:0;background:#1d1720;padding:8px;border:1px solid #3a3040;z-index:9;display:flex;gap:10px;flex-wrap:wrap;align-items:center}}
button{{background:#2d2533;color:#eee;border:1px solid #5a4a60;padding:4px 10px;cursor:pointer}} button.on{{background:#6a3a2a}}
figure.v{{margin:6px 0}} video{{background:#000;max-width:100%}} .x1 video{{image-rendering:pixelated}}
figcaption{{font-size:12px;color:#bbb}} table{{border-collapse:collapse;font-size:12px;margin:8px 0}} td,th{{border:1px solid #444;padding:3px 7px}}
td.ok{{color:#8fd08f}} td.bad{{color:#ff8a7a}} .tag{{background:#6a3a2a;padding:1px 6px;border-radius:3px}}
details img{{max-width:100%}} li{{margin:4px 0}} .note{{color:#d9c79a}}
</style></head><body>
<h1>Swoobah Man · expressive cast · ROUGH MOVING PROOF v1 (thief + cyan)</h1>
<p><span class="tag">GRADE PROPOSED (C)</span> <span class="tag">SIZE PROPOSED 2.00 tiles = 45 px, NOT DECIDED</span>
rigotty, 2026-09-24 · spec KEY-POSES-THIEF-CYAN-v2.md §6 (+ v1 for everything v2 leaves unchanged) · real board plate characterpacman/board-plate-XL.png ·
<b>22.5 game px per tile</b> at 1x (both figures, one scale) · 60 fps, engine frame selection (distance-driven walk/float phase, clips at 24/30 fps from entry) ·
contact shadow on, no spotlight/rim/FX. <b>Rough proof: judge tempo, energy, personality and transitions; numbers below are self-check only (awaiting gateotty).</b></p>
<div class="bar"><span>speed</span><button data-rate="0.25">0.25x</button><button data-rate="0.5">0.5x</button><button data-rate="1" class="on">1x</button>
<span>|</span><button id="play">play all</button><button id="pause">pause all</button><button id="back">◀ 1 frame</button><button id="fwd">1 frame ▶</button><button id="rew">⏮ start</button>
<span>|</span><span>scale</span><button data-scale="3" class="on">3x native</button><button data-scale="1">1x game size</button><button data-scale="1z">1x shown 3x (nearest)</button>
<span class="note">frame stepping acts on every video; ▲ in the label bar = input / event frame</span></div>
<h2>1 · THIEF: lanes at the same travel speed, 7.2 cells/s</h2>
<p>Script: idle → ▲ input L (start overlay on the walk) → walk L 10 cells → ▲ want D (Q0 visor lead, last 139 ms) → turn L→D on the corner cell → walk D 6 cells →
▲ release: stop (c) soft-bone mix, bucket nearest → idle (clock reset) → ▲ cash-out: celebrate E = D (D → side L → back → side R → front) → idle.
Lane A walks 694 ms per cycle (5 cells), lane B 556 ms (4 cells): same poses, only distance-to-phase differs. Lane C is today's live sheet on the same path (sheet frames only; the engine's squash / lean / breath are not emulated).</p>
{vid('thief-main', 'THIEF main: A 694 ms | B 556 ms | C live sheet')}
<h2>2 · CYAN: idle with perk → start → float R 6 → turn R→D (c) → float D 3 → taunt 4.5 → float 1.5 → stop → idle</h2>
<p>Float phase is continuous on distance from the move edge (v2 §4.4); the turn enters at phase {esc('0.839')} (6 squares). The taunt enters on a float seam (9 squares) and exits on one (13.5).
The thief is off-frame screen-right. The right panel is today's live Blender ghost on the same path (12 frames per 1.5 squares).</p>
{vid('cyan-main', 'CYAN main: new | live Blender ghost')}
<h2>3 · SIZE CARD (still)</h2>
<p><img src="size-card-3x.png" style="max-width:100%"><br><a href="size-card-1x.png">1x</a> · <a href="size-card-3x.png">3x</a></p>
<table><tr><th>figure</th><th>measured height (game px)</th><th>tiles</th></tr>{sz}</table>
<h2>4 · INTERRUPTION STRIPS I-1 … I-14</h2>
<p>Every strip prints the event frame (▲) in its label bar; the contact strip shows k-2 … k+7. For I-2, I-8 and I-11 the (a) cut and the (c) baked mix run side by side.</p>
{''.join(strips)}
<h2>5 · SELF-CHECK (rigotty's instrument; awaiting gateotty)</h2>
<p>Hard defects per clip over every distinct pose shown: tears = largest enclosed uncovered hole (game px², bound 0.5); below ground = lowest alpha≥128 row under the root (game px, bound 0.5; negative = above);
cell clip = alpha≥26 outside the bake cell (thief 56×58; cyan 120×112 rig at the pinned size + 4 px top headroom); pupil / eye = cyan isolation masks; input = counterfactual run without the event, first frame whose pose or root differs
(pose-level, confirmed by a pixel diff of the two renders). Last column = poses the ground post-pass lifted / poses whose cloak rotation it had to reduce.</p>
<table><tr><th>clip</th><th>panel</th><th>poses</th><th>tears max hole</th><th>below ground max</th><th>cell clip</th><th>pupil off eye</th><th>eye off dome</th><th>input frame → first changed</th><th>ground post-pass</th></tr>{''.join(rows)}</table>
<h3>Size pin (rest = setup pose, alpha ≥ 128, 22.5 px/tile; FAIL if |Δ| &gt; 0.03 tiles)</h3>
<table><tr><th>figure / view</th><th>rest height px</th><th>tiles</th><th>Δ tiles</th></tr>{pin}</table>
<h3>Diagnostics (never gated)</h3>
<table><tr><th>cycle</th><th>whole-body share, game size</th><th>whole-body share, 4x</th><th>outline Hausdorff between extremes (px)</th><th>same, centroid-aligned</th></tr>{diag}</table>
<p>Share = audit method (rigid_audit.py: moments fit of frame 0 onto every frame, 1 − mean residual / mean raw change) over the FULL cycle (thief 16 walk frames, cyan 12 float frames). It is resolution-sensitive (compare the two columns).</p>
<h2>6 · DEVIATIONS FROM THE SPEC (and why)</h2><ol>{devs}</ol>
<script>
const vids=[...document.querySelectorAll('video')];
let rate=1;
document.querySelectorAll('[data-rate]').forEach(b=>b.onclick=()=>{{rate=+b.dataset.rate;vids.forEach(v=>v.playbackRate=rate);document.querySelectorAll('[data-rate]').forEach(x=>x.classList.toggle('on',x===b));}});
document.querySelectorAll('[data-scale]').forEach(b=>b.onclick=()=>{{const s=b.dataset.scale;vids.forEach(v=>{{const t=v.currentTime;v.src=s==='3'?v.dataset.x3:v.dataset.x1;v.style.width='';
 v.onloadedmetadata=()=>{{v.currentTime=t;v.playbackRate=rate;if(s==='1z')v.style.width=(v.videoWidth*3)+'px';}};v.closest('figure').classList.toggle('x1',s!=='3');}});
 document.querySelectorAll('[data-scale]').forEach(x=>x.classList.toggle('on',x===b));}});
document.getElementById('play').onclick=()=>vids.forEach(v=>{{v.playbackRate=rate;v.play();}});
document.getElementById('pause').onclick=()=>vids.forEach(v=>v.pause());
const step=d=>vids.forEach(v=>{{v.pause();v.currentTime=Math.max(0,(Math.round(v.currentTime*60)+d+0.5)/60);}});
document.getElementById('back').onclick=()=>step(-1);document.getElementById('fwd').onclick=()=>step(1);
document.getElementById('rew').onclick=()=>vids.forEach(v=>{{v.pause();v.currentTime=0;}});
setInterval(()=>vids.forEach(v=>{{const s=v.closest('figure').querySelector('.fn');if(s)s.textContent=Math.floor(v.currentTime*60+1e-3);}}),50);
</script></body></html>'''
    (PROOF / 'PROOF.html').write_text(page, encoding='utf-8')
    print('PROOF.html', len(page))


if __name__ == '__main__':
    main()
