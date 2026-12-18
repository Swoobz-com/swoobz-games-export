"""Write proof-r2/PROOF.html (relative paths only) from build/videos.json, selfcheck.json and deviations.json."""
import json, html
from pathlib import Path

HERE = Path(__file__).resolve().parent
PROOF = HERE.parent
B = PROOF / 'build'
V = json.loads((B / 'videos.json').read_text())
SC = json.loads((B / 'selfcheck.json').read_text())
DEV = json.loads((B / 'deviations.json').read_text())
PROV = json.loads((B / 'provenance-v1.json').read_text()) if (B / 'provenance-v1.json').exists() else {}
TAG = 'GRADE C · CYAN 2.00 t · WALK 556 ms (DECIDED)'


def esc(s):
    return html.escape(str(s))


def vid(name, label):
    m = V[name]
    lanes = ' | '.join(m['titles'].get(p, p) for row in m['layout'] for p in row)
    return f'''<figure class="v" data-name="{name}">
  <video muted loop playsinline preload="auto" data-x1="video/{name}-1x.mp4" data-x3="video/{name}-3x.mp4" src="video/{name}-3x.mp4"></video>
  <figcaption><b>{esc(label)}</b> · lanes left to right: <b>{esc(lanes)}</b> · {m["frames"]} frames = {m["seconds"]} s @ 60 fps · frame <span class="fn">0</span>
  · files: <a href="video/{name}-1x.mp4">1x mp4</a> · <a href="video/{name}-1x.gif">1x gif (30 fps)</a> · <a href="video/{name}-3x.mp4">3x mp4 (native)</a>
  <br><small>All lanes of one video share one clock and one camera (they are panels of the same frame), so v1 / R2 / live are frame-synced by construction.
  Lane cellPx at 1x {m["lane_cellpx_1x_range"][0]}–{m["lane_cellpx_1x_range"][1]} (median 22.5 by construction).</small></figcaption></figure>'''


def yes(b):
    return f"<td class='{'ok' if b else 'bad'}'>{'yes' if b else 'NO'}</td>"


def main():
    rows = []
    for r in SC['clips']:
        inp = r.get('input_rows', [])
        ok = all((i['first_changed_frame'] == i['input_frame']) or str(i['first_changed_frame']).startswith('n/a') for i in inp)
        itxt = '; '.join(f"{i['event']} {i['input_frame']}→{i['first_changed_frame'] if not str(i['first_changed_frame']).startswith('n/a') else 'n/a (LA blocked by design)'}" for i in inp) or '—'
        rows.append(f"<tr><td>{esc(r['clip'])}</td><td>{esc(r['panel'])}</td><td>{r['distinct_poses']}</td>"
                    f"<td class='{'ok' if r['tears_max_hole_game_px2'] <= 0.5 else 'bad'}'>{r['tears_max_hole_game_px2']}</td>"
                    f"<td class='{'ok' if r['below_ground_max_game_px'] <= 0.5 else 'bad'}'>{r['below_ground_max_game_px']}</td>"
                    f"<td class='{'ok' if r['cell_clip_max_game_px2'] == 0 else 'bad'}'>{r['cell_clip_max_game_px2']}</td><td>{r.get('pupil_off_eye_max_game_px2', '—')}</td>"
                    f"<td>{r.get('eye_off_dome_max_game_px2', '—')}</td><td class='{'ok' if ok else 'bad'}'>{esc(itxt)}</td>"
                    f"<td>{r['ground_postpass_lifted_poses']} / {r['ground_postpass_cloak_reduced_poses']}</td></tr>")
    la = ''.join(f"<tr><td>{esc(k)}</td><td>{v['la_frames']}</td><td>{v['frames_with_a_different_pose']}</td>{yes(v['body_channels_identical_every_frame'])}"
                 f"<td>{v['body_only_render_max_abs_diff_0_255']}</td>{yes(v['PASS'])}</tr>" for k, v in SC['la_identity'].items())
    def runs_txt(v):
        return ' → '.join(f"{(x['mouth'][6:] or x['mouth'])} {x['ms']:.0f} ms ({x['clip_at_start']})" for x in v['runs'])
    mo = ''.join(f"<tr><td>{esc(k)}</td><td>{esc(runs_txt(v))}</td><td>{v['taunt_mouth_scale_range']}</td>{yes(v['PASS'])}"
                 f"<td>{esc('; '.join(v['fails']) or '—')}</td></tr>" for k, v in SC['mouths'].items())
    pin = ''.join(f"<tr><td>{esc(k)}</td><td>{v['rest_height_game_px']}</td><td>{v['tiles']}</td><td class='{'ok' if v['pass_0.03'] else 'bad'}'>{v['delta_tiles_vs_2.00']:+.4f}</td></tr>"
                  for k, v in SC['size_pin'].items())
    D = SC['diagnostics']

    def g(d, *ks):
        for k in ks:
            if d is None:
                return '—'
            d = d.get(k) if isinstance(d, dict) else None
        return '—' if d is None else d
    diag = ''.join(f"<tr><td>{esc(k)}</td><td>{g(v, 'share game size (1x)', 'whole_body_share')}</td><td>{g(v, 'share 4x', 'whole_body_share')}</td>"
                   f"<td>{g(v, 'outline_HD_W1_vs_W3_game_px')}</td><td>{g(v, 'outline_HD_W1_vs_W3_centroid_aligned_game_px')}</td>"
                   f"<td>{g(v, 'half_cycle_silhouette_energy_1x', 'ratio')} / {g(v, 'half_cycle_silhouette_energy_4x', 'ratio')}</td>"
                   f"<td>{g(v, 'silhouette_axis_deg_mean')}</td><td>{g(v, 'rear_hem_corner_above_ground_game_px_max')}</td></tr>" for k, v in D.items())
    S = D['R2 side walk (L)']
    lags = ''.join(f"<tr><td>{esc(p)}</td><td>{x['spec_walk_frames']} f = {round(x['spec_walk_frames'] * 556 / 16, 1)} ms</td><td>{x['measured_walk_frames']} f = {x['measured_ms']} ms</td>{yes(x['match'])}</tr>"
                   for p, x in S['part_lags_rendered_bones'].items())
    ev = ''.join(f"<tr><td>{esc(k)}</td><td>{esc(', '.join(f'{a}: {b}' for a, b in v.items() if a != 'note'))}</td></tr>" for k, v in SC['events'].items())
    devs = ''.join(f"<li><b>{esc(d['id'])}</b> {esc(d['what'])} <i>Why:</i> {esc(d['why'])}</li>" for d in DEV)
    order = ['I-4', 'I-5', 'I-6', 'I-7', 'I-8', 'I-9', 'I-15', 'I-16', 'I-12', 'I-13', 'I-14']
    strips = []
    for n in order:
        if n not in V:
            continue
        c = V[n].get('contact')
        strips.append(f'<section class="strip"><h3>{esc(n)} · {esc(V[n]["note"])}</h3>{vid(n, n)}'
                      + (f'<details><summary>contact strip (3x): one row per lane per event, k-2 … k+7, k+12, k+18, k+24 (the 9 f settle); the event frame is framed red and prints ▲ event + the first changed frame</summary><img src="strips/{c}" loading="lazy"></details>' if c else '') + '</section>')
    prov = ''
    if PROV:
        prov = '<p><b>v1 lane provenance:</b> ' + esc('; '.join(f"{k}: {v}" for k, v in PROV.items())) + '</p>'
    page = f'''<!doctype html><html><head><meta charset="utf-8"><title>Swoobah Man · expressive cast · PROOF ROUND 2</title>
<style>
body{{background:#141016;color:#e8e0d8;font:14px/1.45 system-ui,Segoe UI,Arial;margin:18px;max-width:2400px}}
h1{{font-size:20px}} h2{{margin-top:34px;border-top:1px solid #444;padding-top:14px}} h3{{font-size:15px;margin:18px 0 6px}}
.bar{{position:sticky;top:0;background:#1d1720;padding:8px;border:1px solid #3a3040;z-index:9;display:flex;gap:10px;flex-wrap:wrap;align-items:center}}
button{{background:#2d2533;color:#eee;border:1px solid #5a4a60;padding:4px 10px;cursor:pointer}} button.on{{background:#6a3a2a}}
figure.v{{margin:6px 0}} video{{background:#000;max-width:100%}} .x1 video{{image-rendering:pixelated}}
figcaption{{font-size:12px;color:#bbb}} table{{border-collapse:collapse;font-size:12px;margin:8px 0}} td,th{{border:1px solid #444;padding:3px 7px;vertical-align:top}}
td.ok{{color:#8fd08f}} td.bad{{color:#ff8a7a}} .tag{{background:#6a3a2a;padding:1px 6px;border-radius:3px}}
details img{{max-width:100%}} li{{margin:4px 0}} .note{{color:#d9c79a}}
</style></head><body>
<h1>Swoobah Man · expressive cast · PROOF ROUND 2 (thief + cyan)</h1>
<p><span class="tag">{esc(TAG)}</span> rigotty, 2026-09-24 · spec KEY-POSES-THIEF-CYAN-v3.md (delta on v2, v1 where v2 is silent) · plates-v3 wired (3/4 heads, hood tip, cloak patch, cyan mouths) ·
real board plate, <b>22.5 game px per tile</b> at 1x for both figures · 60 fps, engine frame selection · inputs on the SAME 60 fps frames as proof v1.
Markers in every lane's label bar: <b>▲</b> input / event frame · <b>◆ LA</b> look-ahead start (◆ LA swap = the head changes variant) · <b>● turn cell</b> = the turn-cell frame.
<b>Self-check only; awaiting gateotty. Judge walk feel, personality and readability; the numbers are diagnostics.</b></p>
<div class="bar"><span>speed</span><button data-rate="0.25">0.25x</button><button data-rate="0.5">0.5x</button><button data-rate="1" class="on">1x</button>
<span>|</span><button id="play">play all</button><button id="pause">pause all</button><button id="back">◀ 1 frame</button><button id="fwd">1 frame ▶</button><button id="rew">⏮ start</button>
<span>|</span><span>scale</span><button data-scale="3" class="on">3x native</button><button data-scale="1">1x game size</button><button data-scale="1z">1x shown 3x (nearest)</button>
<span class="note">frame stepping and speed act on every video; play all starts every video from its current frame together</span></div>
<h2>1 · THIEF: proof v1 lane B | ROUND 2 | live lane C, same path, same script, 7.2 cells/s</h2>
<p>Script (v1 §6.2 lane B, events on v1's frames): idle → ▲ k68 input L → walk L 10 cells (new side walk) → ▲ k142 want D = ◆ look-ahead LA-S-cam (the 3/4 head, 139 ms)
→ ● k151 turn L→D → walk D 6 cells → ▲ k201 release: 9 f stop (c) → idle (clock reset at 375 ms) → ▲ k284 cash-out: celebrate (front take on the event frame,
83 ms back view, 708 ms grin hold) → idle. The live lane at 3x is an upscale of today's 128 px sheet (labelled in the frame).</p>
{prov}
{vid('thief-main', 'THIEF main')}
<h2>2 · CYAN: proof v1 | ROUND 2 | live Blender ghost, 45 px (2.00 tiles)</h2>
<p>Script (v1 §6.3): idle + perk → ▲ start → float R 6 → turn R→D (c) → float D 3 → taunt → float → stop → idle. Round 2 mouths: smile (idle) → "o" 100 ms (perk snap) → grin 300 ms (perk hold)
→ smile → grin 1167 ms (taunt) → smile. Stop = wide alert eyes + smile.</p>
{vid('cyan-main', 'CYAN main')}
<h2>3 · FACE CARD (still, on the plate)</h2>
<p><img src="face-card-3x.png" style="max-width:100%"><br><a href="face-card-1x.png">1x (game size)</a> · <a href="face-card-3x.png">3x (native)</a> ·
<img src="face-card-1x.png" style="image-rendering:pixelated"></p>
<h2>4 · INTERRUPTION STRIPS (only the changed ones + the new I-15, I-16)</h2>
<p>Each strip plays the proof-v1 lane next to the round-2 lane where a v1 strip exists. I-1, I-2, I-3, I-10 and I-11 are unchanged in motion and are not re-rendered
(see <a href="../proof-v1/PROOF.html">proof v1</a>; cyan's new mouth for I-10/I-11 shows in the cyan main lane).</p>
{''.join(strips)}
<h2>5 · SELF-CHECK (rigotty's instrument; awaiting gateotty)</h2>
<h3>Hard defects per round-2 lane (every distinct pose shown)</h3>
<p>tears = largest enclosed uncovered hole (game px², bound 0.5); below ground = lowest alpha≥128 row under the root (game px, bound 0.5; negative = above);
cell clip = alpha≥26 outside the bake cell; pupil/eye = cyan isolation masks (game px²); input = counterfactual run without the event, first frame whose pose or root differs,
pixel-confirmed; last column = poses the ground post-pass lifted / poses whose cloak rotation it reduced.</p>
<table><tr><th>clip</th><th>lane</th><th>poses</th><th>tears max hole</th><th>below ground max</th><th>cell clip</th><th>pupil off eye</th><th>eye off dome</th><th>▲ input frame → first changed frame</th><th>ground post-pass</th></tr>{''.join(rows)}</table>
<h3>Look-ahead OFF: body identity (hard, v3 §1.2)</h3>
<p>Every round-2 thief run is re-simulated with the look-ahead switched off. Per frame: root position, walk index, turn frame and every non-head bone and slot must be identical
(pose channels), and the body-only renders (hood, hood tip, visor and visor clip hidden) of each LA-on pose and its LA-off twin must be byte-identical.</p>
<table><tr><th>run</th><th>LA frames</th><th>frames with a different pose</th><th>non-head channels identical</th><th>body-only render max |Δ| (0-255)</th><th>PASS</th></tr>{la}</table>
<h3>Cyan mouths M1–M5 (hard script check on every round-2 cyan timeline) and hold times</h3>
<table><tr><th>timeline</th><th>mouth runs (shape, held ms, clip at start)</th><th>taunt mouth scale</th><th>PASS</th><th>fails</th></tr>{mo}</table>
<h3>Size pin (rest = setup pose, 22.5 px/tile)</h3>
<table><tr><th>figure / view</th><th>rest height px</th><th>tiles</th><th>Δ tiles</th></tr>{pin}</table>
<h3>Diagnostics (never gated)</h3>
<table><tr><th>cycle</th><th>whole-body share 1x</th><th>share 4x</th><th>outline HD W1 vs W3 (px)</th><th>same, centroid-aligned</th><th>half-cycle silhouette energy ratio 1x / 4x (0.85–1.15)</th><th>silhouette axis mean (°, + = into travel)</th><th>rear hem corner max (px off ground)</th></tr>{diag}</table>
<p>Round-2 side walk: axis range {S.get('silhouette_axis_deg_range')}, rest axis/rear corner {S.get('REST_setup_side_axis_deg_and_rear_corner_px')}, attitude vs rest {S.get('attitude_vs_rest_deg')}°;
rear hem corner per walk frame {S.get('rear_hem_corner_per_wf')}; near stub tip peak-to-peak {S.get('near_stub_tip_peak_to_peak_game_px')} px; hood-tip tip peak-to-peak {S.get('hood_tip_tip_peak_to_peak_game_px')} px.</p>
<table><tr><th>side-walk part</th><th>spec lag</th><th>measured on the rendered bone locals (circular cross-correlation)</th><th>match</th></tr>{lags}</table>
<table><tr><th>stop / celebrate</th><th>measured</th></tr>{ev}</table>
<h2>6 · DEVIATIONS FROM v3 (and why)</h2><ol>{devs}</ol>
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
