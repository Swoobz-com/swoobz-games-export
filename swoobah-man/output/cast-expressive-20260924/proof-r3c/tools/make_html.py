"""R3c: Write proof-r3c/PROOF.html (lanes R2 | R3c; same layout as r3b + the R3c change note and the gateotty-instrument table) (relative paths only) from build/videos.json, selfcheck.json, deviations.json, production-candidates.json."""
import json, html
from pathlib import Path

HERE = Path(__file__).resolve().parent
PROOF = HERE.parent
B = PROOF / 'build'
V = json.loads((B / 'videos.json').read_text())
SC = json.loads((B / 'selfcheck.json').read_text())
DEV = json.loads((B / 'deviations.json').read_text())
PC = json.loads((B / 'production-candidates.json').read_text())
FC = json.loads((B / 'focus-cloak-edge.json').read_text())
TAG = 'GRADE C · CYAN 45 px REST · WALK 556 ms · R2 | R3c'
RID = json.loads((B / 'render-identity.json').read_text())
SY3 = json.loads((B / 'sync-r3.json').read_text())
GV = json.loads((B / 'gv-rerun.json').read_text()) if (B / 'gv-rerun.json').exists() else None
DF = json.loads((B / 'diff-vs-r3b.json').read_text()) if (B / 'diff-vs-r3b.json').exists() else None
CI = json.loads((B / 'cyan-identity.json').read_text())


def esc(s):
    return html.escape(str(s))


def vid(name, label, rate=None, only3=False):
    m = V.get(name, {})
    if m.get('reused_from_R2'):
        return (f'<figure class="v"><video muted loop playsinline preload="auto" data-x1="../proof-r2/video/{name}-1x.mp4" data-x3="../proof-r2/video/{name}-3x.mp4" '
                f'src="../proof-r2/video/{name}-3x.mp4"></video><figcaption><b>{esc(label)}</b> · R2 files (this strip is pose-for-pose identical in R3c: same pose ids, '
                f'same cyan unit 0.5, no grin frame, so it was not re-rendered, spec §3) · frame <span class="fn">0</span></figcaption></figure>')
    x1 = f'video/{name}-3x.mp4' if only3 else f'video/{name}-1x.mp4'
    lanes = ' | '.join(' | '.join(m.get('titles', {}).get(p, p) for p in row) for row in m.get('layout', [])) or 'R2 | R3c'
    leads = '; '.join(f'{p}: {", ".join(v)}' for p, v in (m.get('leads') or {}).items() if v)
    links = (f'<a href="video/{name}-3x.mp4">3x mp4 (native)</a>' if only3 else
             f'<a href="video/{name}-1x.mp4">1x mp4</a> · <a href="video/{name}-1x.gif">1x gif (30 fps)</a> · <a href="video/{name}-3x.mp4">3x mp4 (native)</a>')
    return f'''<figure class="v{' only3' if only3 else ''}" data-name="{name}"{f' data-rate="{rate}"' if rate else ''}>
  <video muted loop playsinline preload="auto" data-x1="{x1}" data-x3="video/{name}-3x.mp4" src="video/{name}-3x.mp4"></video>
  <figcaption><b>{esc(label)}</b> · lanes (left to right, top to bottom): <b>{esc(lanes)}</b>{f' · {m.get("frames")} frames = {m.get("seconds")} s @ 60 fps' if m.get('frames') else ''}
  · frame <span class="fn">0</span> · {links}{f' · default playback {rate}x' if rate else ''}
  {f'<br><small>look-ahead lead printed in the frame: {esc(leads)}</small>' if leads else ''}
  <br><small>R2 and R3c are panels of the same frame: one clock, one camera, synced by construction (build/sync-r2.json).</small></figcaption></figure>'''


def status(p):
    return "<td class='ok'>PASS</td>" if p is True else ("<td class='bad'>FAIL</td>" if p is False else "<td class='note'>reported</td>")


def num(x):
    s = json.dumps(x, default=str)
    return esc(s if len(s) < 420 else s[:420] + ' …')


def main():
    hard = ''.join(f"<tr><td>{esc(h['id'])}</td><td>{esc(h['what'])}</td><td class='n'>{num(h['number'])}</td><td>{esc(h['layer'])}</td>"
                   f"<td>{esc(h['threshold'])}</td><td>{esc(h['window'])}</td><td>{esc(h['denominator'])}</td>{status(h['PASS'])}</tr>" for h in SC['hard'])
    tgt = ''.join(f"<tr><td>{esc(t['id'])}</td><td>{esc(t['what'])}</td><td class='n'>{num(t['number'])}</td><td>{esc(t['threshold'])}</td><td>{esc(t['window'])}</td>"
                  f"<td class='{'ok' if t['result'] == 'PASS' else 'bad'}'>{t['result']}</td><td>{esc(t.get('note', ''))}</td></tr>" for t in SC['target'])
    D = SC['diag']
    diag_keys = ['half_cycle_silhouette_energy_1x', 'half_cycle_silhouette_energy_4x', 'outline_HD_W1_vs_W3_game_px', 'tip_px_behind_hood_per_wf',
                 'T3_tip_point_peak_to_peak_px', 'arm_clearance_per_wf_px', 'R12_turn_f2_f3_near_arm', 'A7_r3b_maker_construction', 'L2_R11_rim_per_hidden_run', 'A3_near_tip_travel_W1_W3_px', 'drape_rear_hem_trail_W1',
                 'E_onboard_full_composite_eye_1x', 'Z5_cyan_main_height_by_state', 'Z6_side_back_rest_heights', 'mouth_1x', 'R2_grin_contrast_1x',
                 'L2_runs_per_pose', 'L2_top_runs_per_pose', 'L2_visibility_set', 'L1_island_poses',
                 'ground_raw', 'walk_top_a64_per_wf', 'walk_lowest_a64_per_wf']
    diag = ''.join(f"<tr><td>{esc(k)}</td><td class='n'>{num(D[k])}</td></tr>" for k in diag_keys if k in D)
    devs = ''.join(f"<li><b>{esc(d['id'])}</b> {esc(d['what'])} <i>Why:</i> {esc(d['why'])}</li>" for d in DEV)
    s = SC['summary']
    real = ''.join(f'<li>{esc(x)}</li>' for x in (
        'G1 60 fps on mobile portrait with both rigs, the other ghosts, board and HUD (frame time, sheet swaps, draw calls, GC)',
        'G2 the S45 display-cache budget and eviction (needs a QUIET-BOX S45 run; excluded by this GO)',
        'G3 real input latency (touch / key -> first changed frame) with rAF phase and display latency',
        'G4 the look-ahead rule on a real clock: on 90/120 Hz or with dropped frames the lead must stay <= 133 ms (the 0.96-cell distance form)',
        'G5 engine switch-offs: no engine bob / squash / tilt / rim / FX on these rigs, and NO engine ground offset on top of the json (double lift or sink)',
        'G6 reduced-motion: which motions drop (tip flick, arm pump, drape, look-ahead, perk) and whether the rest stays readable',
        'G7 board lighting, vignette, walls, pellets, overlapping sprites and a moving camera against the 3 px eye, the 2 px arm and the 3-4 px tip',
        'G8 the S41 size relation to red, pink, orange, violet and the warden at their live sizes',
        'G9 device scaling and filtering (DPR, CSS scale, linear vs nearest, mipmaps, premultiplied edges) on 1-2 px features and the eroded cloak edge',
        'G10 bake fidelity: codotty\'s sheet bake (packing, padding, premultiplied alpha) against these raw-json frames, as sampled at runtime',
        'G11 long sessions: idle cadence, variant repetition, the celebrate\'s sameness (RG-C5) over minutes of play'))
    files = ''.join(f"<tr><td><code>export/{esc(k)}</code></td><td><code>{v['md5']}</code></td><td>{v['bytes']}</td></tr>"
                    for k, v in PC['files'].items() if k.endswith('.json'))
    fc = FC
    rp = PROOF / 'focus' / 'repair-r3-vs-r3c.png'
    REPAIR = ('<h3>What this round repaired: R3 | R3c at the same pose (1x ×8 and 12x; red = detached island, orange = straight cut run on a rest+idle-hidden edge)</h3>'
              '<p><img class="full" src="focus/repair-r3-vs-r3c.png" loading="lazy"></p>') if rp.exists() else ''
    page = f'''<!doctype html><html><head><meta charset="utf-8"><title>Swoobah Man · expressive cast · PROOF ROUND 3c</title>
<style>
body{{background:#141016;color:#e8e0d8;font:14px/1.45 system-ui,Segoe UI,Arial;margin:18px;max-width:2400px}}
h1{{font-size:20px}} h2{{margin-top:34px;border-top:1px solid #444;padding-top:14px}} h3{{font-size:15px;margin:18px 0 6px}}
.bar{{position:sticky;top:0;background:#1d1720;padding:8px;border:1px solid #3a3040;z-index:9;display:flex;gap:10px;flex-wrap:wrap;align-items:center}}
button{{background:#2d2533;color:#eee;border:1px solid #5a4a60;padding:4px 10px;cursor:pointer}} button.on{{background:#6a3a2a}}
figure.v{{margin:6px 0}} video{{background:#000;max-width:100%}} .x1 video{{image-rendering:pixelated}}
figcaption{{font-size:12px;color:#bbb}} table{{border-collapse:collapse;font-size:12px;margin:8px 0}} td,th{{border:1px solid #444;padding:3px 7px;vertical-align:top}}
td.n{{font-family:Consolas,monospace;font-size:11px;max-width:520px;word-break:break-word}}
td.ok{{color:#8fd08f}} td.bad{{color:#ff8a7a}} td.note{{color:#d9c79a}} .tag{{background:#6a3a2a;padding:1px 6px;border-radius:3px}}
details img, img.full{{max-width:100%}} li{{margin:4px 0}} .note{{color:#d9c79a}}
</style></head><body>
<h1>Swoobah Man · expressive cast · PROOF ROUND 3c (thief + cyan) · round 2 next to round 3c</h1>
<p><span class="tag">{esc(TAG)}</span> rigotty, 2026-09-25 · the closing micro-pass on proof round 3b · spec KEY-POSES-THIEF-CYAN-v4.md (md5 5c1d708f…) as amended by
ORCHESTRATOR-RULINGS-R3B-2026-09-25.md (md5 7902f248…, R1-R12) · plates-v4 + plates-v4b + <b>plates-v4c</b> (front/stub-L) · GO: USER-DIRECTION-ROUND4-2026-09-25.md ·
real board plate, <b>22.5 game px per tile</b> at 1x · 60 fps engine frame selection · every R2 lane = proof-r2's own files and post-pass; every R3c lane = the
<b>export json</b> (<code>export/</code>, the files the game will load) rendered RAW with no post-pass. Inputs, events, root path and look-ahead rows are
<b>identical to round 3</b> ({sum(1 for v in SY3['lanes'].values() if v['identical_to_r3'])} / {len(SY3['lanes'])} lanes, {sum(1 for v in SY3['look_ahead'].values() if v['identical_to_r3'])} / {len(SY3['look_ahead'])} look-ahead runs; build/sync-r3.json).</p>
<p><b>What changed since round 3b (this round, and nothing else):</b> (1) the front sleeve plate <code>front/stub-L</code> carries the painted light rim on its
underside (plates-v4c; alpha, size and pivot identical; R11) · (2) the side turn's near-arm Q2 key eased from −3° to <b>{DF['q2_key_rf_r3c'] if DF else '?'}°</b> so the arm no longer
grazes the cloak front edge at turn f2 or f3 (A7 measured by gateotty's method; R12). <b class='bad'>Trade, reported for a ruling:</b> at this value turn f1 + walk wf1 fails A7 literally (a wide crossing, main run 5.75 px, whose upper tip thins to a 1-hi-res-px sliver touching the cloak edge in two more short places, 0.58 / 0.33 px; repair sheet, last row), and the knob sweep (BUILD-LOG, build/q2-sweep.json) shows that <b>no single value of this key passes A7 on every side pose</b>: the graze moves between turn f1, f2 and f3 · the cyan rig is <b>byte-identical to round 3b</b> (cyan-proof.json {CI['cyan_json_md5'][:8]}…, {CI['files']} files).
Everything round 3b changed against round 3 stays: the far arm is gone (R1), the grin teeth strip (R2), the cleaned cloak specks and halo (L1 / L2), the cyan side-taunt eye inward (R5),
and every tear / cut-edge / containment gate runs over <b>every pose in the export json</b> (R3, R9).
<b>Taste call for you (R7):</b> the side walk keeps round 3's level cloak drape instead of round 2's hem flutter (the judge's advice); say if you want the flutter back.</p>
<p>Markers: <b>▲</b> input / event · <b>◆ LA n f = m ms</b> look-ahead with its lead ·
<b>●</b> turn frame. <b>Self-check only; awaiting gateotty. The numbers are diagnostics; judge the motion.</b></p>
<div class="bar"><span>speed</span><button data-rate-btn="0.25">0.25x</button><button data-rate-btn="0.5">0.5x</button><button data-rate-btn="1" class="on">1x</button>
<span>|</span><button id="play">play all</button><button id="pause">pause all</button><button id="back">◀ 1 frame</button><button id="fwd">1 frame ▶</button><button id="rew">⏮ start</button>
<span>|</span><span>scale</span><button data-scale="3" class="on">3x native</button><button data-scale="1">1x game size</button><button data-scale="1z">1x shown 3x (nearest)</button>
<span class="note">speed / frame step act on every video; the stop section starts at 0.5x</span></div>
<p>Self-check summary: <b>{s['hard_pass']} HARD rows pass</b>; <b class="{'bad' if s['hard_fail'] else ''}">HARD FAIL: {esc(', '.join(s['hard_fail']) or 'none')}</b>;
reported (plate rows / gateotty's cross-check): {esc(', '.join(s['hard_reported_plate']))}. Targets: {esc(', '.join(f'{k} {v}' for k, v in s['targets'].items()))}. Full table in §8.</p>
<h2>1 · THIEF main: R2 | R3c, same script, same frames</h2>
<p>idle → ▲ k68 input L → walk L 10 cells (the side walk: hood tip flick, near arm on step 1 and back-swing on step 2, level drape, profile eye) → ▲ k142 want D →
◆ look-ahead from k143 (lead 8 f = 133 ms; R2 started at k142 = 9 f) → ● k151 turn L→D → walk D → ▲ k201 release: 9 f stop (c) → idle → ▲ k284 cash-out: celebrate → idle.</p>
{vid('thief-main', 'THIEF main')}
<h2>2 · CYAN main: R2 | R3c (perk grin: the teeth plate at 1.10 held 333 ms vs R2's plain grin at 1.00; the calm smile unchanged)</h2>
{vid('cyan-main', 'CYAN main')}
<h2>3 · FOCUS (a) · the repaired cloak edge</h2>
<p>Every thief-main frame where R2 shows a detached island (my instrument on R2's own frames: {fc['frames_with_R2_island']} side-view frames, {fc['frames_R2_a64']} at alpha ≥ 64,
{fc['frames_R2_a128']} at alpha ≥ 128; gateotty counted 109 / 71 over all views). The same frames in R3c: <b>{fc['same_frames_R3c_a64']} at ≥ 64, {fc['same_frames_R3c_a128']} at ≥ 128</b>.
Stills: per row R2 1x ×8 nearest | R3c 1x ×8 nearest | R2 12x chest crop | R3c 12x chest crop, every alpha ≥ 64 island filled red with a red ring.</p>
<p><img class="full" src="focus/cloak-edge-stills.png" loading="lazy"></p>
{vid('focus-cloak-3x', 'side walk, chest crop, native 3x shown ×4 nearest (R2 | R3c)', only3=True)}
{REPAIR}
<h2>4 · FOCUS (b) · the stop (default 0.5x)</h2>
{vid('focus-stop-main', 'thief-main stop (release k201)', rate=0.5)}
{vid('I-8', 'I-8 · walk W2 → stop, (c) mix', rate=0.5)}
{vid('I-6', 'I-6 · stop during the turn', rate=0.5)}
<h2>5 · FOCUS (c) · the turn with the look-ahead (lead printed in the frame)</h2>
{vid('focus-turn-main', 'thief-main k130-k165: ◆ LA 8 f in R3c (9 f in R2), ● turn at k151; the lead is printed in the frame while the look-ahead plays')}
{vid('I-5', 'I-5 · zig-zag: the second want lands inside the first turn clip → no look-ahead (k_free after k_turn - 2)')}
{vid('I-15', 'I-15 · want L at k39 (lead 7 f), changed to R / cancelled at k43; bottom row = look-ahead OFF (body identical)')}
<h2>6 · FACE CARD (calm smile | R2 grin | R3c grin, front and side) and SIDE-PROFILE EYE CARD</h2>
<p>Front grin = the perk hold (f18). Side grin = the side taunt U2 (f27), the side grin the game can reach (the perk plays only in front view). The R2 grin tiles are the
export doc with the plates-v3 grin swapped back in and the R2 keys (scale 1.00; side eye 0.7 rig units further out), rendered in scratch.</p>
<p><img class="full" src="face-card-3x.png" loading="lazy"><br><a href="face-card-1x.png">face card 1x (game size)</a> · <a href="face-card-3x.png">face card 3x (native)</a> ·
<img src="face-card-1x.png" style="image-rendering:pixelated" loading="lazy"></p>
<p><img class="full" src="focus/eye-card.png" loading="lazy"></p>
<h2>7 · INTERRUPTION STRIPS (R2 | R3c)</h2>
{''.join(f'<section><h3>{esc(n)} · {esc(V.get(n, {}).get("note", ""))}</h3>{vid(n, n)}' + (f'<details><summary>contact strip (3x): per lane per event k-2 … k+24, event frame framed red</summary><img src="strips/{V[n]["contact"]}" loading="lazy"></details>' if V.get(n, {}).get('contact') else '') + '</section>' for n in ('I-4', 'I-7', 'I-9', 'I-16'))}
<p>I-5, I-6, I-8 and I-15 play in §4 / §5 above. Cyan strips (I-12 and I-13 are pose-for-pose identical to R2 with no grin frame, so they play R2's files;
I-14 shows the taunt grin, so it is re-rendered with the new plate):</p>
{vid('I-12', 'I-12 · cyan stop at the corner cell')}{vid('I-13', 'I-13 · cyan float → stop')}{vid('I-14', 'I-14 · cyan junction during a taunt')}
<h2>8 · SELF-CHECK (rigotty's instrument on the export json; awaiting gateotty)</h2>
<p><b>Proof frame vs export (R8):</b> every R3c lane frame is the render of the export json by tools/render_frames.mjs (stock pose(), no bone write),
box-averaged and placed by compose.py. Determinism: {RID['export_determinism_png_bytes']['ex_thief']['poses']} thief + {RID['export_determinism_png_bytes']['ex_cyan']['poses']} cyan
poses re-rendered in a second process from a second byte copy of export/ differ in {len(RID['export_determinism_png_bytes']['ex_thief']['png_bytes_differ']) + len(RID['export_determinism_png_bytes']['ex_cyan']['png_bytes_differ'])} PNGs.
That is determinism of ONE renderer, not a tolerance: against an independent renderer (gateotty's render_r3v.mjs, round 3) the frames agree to <b>≤ 6/255 alpha on 10-23
hi-res AA seam px, ≤ 0.06/255 at 1x</b>. The r3 wording "byte-identical" is withdrawn.</p>
<h3>HARD rows (spec v4 §1.0-§2.2 + the approved base)</h3>
<table><tr><th>id</th><th>what</th><th>number</th><th>layer</th><th>threshold</th><th>window</th><th>denominator</th><th>result</th></tr>{hard}</table>
<h3>The changed rows on gateotty's own r3b instrument (byte copies in gvtools/, run on this export)</h3>
{('<table><tr><th>row</th><th>reading</th></tr>' + ''.join(f"<tr><td>{esc(k)}</td><td class='n'>{num(v)}</td></tr>" for k, v in GV['rows'].items()) + '</table>') if GV else '<p>not run</p>'}
<h3>TARGET rows (PASS / MISS; a MISS goes to the judge, never cleared by adding motion)</h3>
<table><tr><th>id</th><th>what</th><th>number</th><th>threshold</th><th>window</th><th>result</th><th>note</th></tr>{tgt}</table>
<h3>Diagnostics</h3><table>{diag}</table>
<h2>9 · DEVIATIONS FROM v4 + RULINGS (and why)</h2><ol>{devs}</ol>
<h2>10 · THE EXPORT (the files the game will use)</h2>
<table><tr><th>file</th><th>md5</th><th>bytes</th></tr>{files}</table>
<p>cyan_px_per_rig = <b>{PC['cyan_px_per_rig']}</b> game px per rig unit (pinned once from the REST pose, H_rest {PC['cyan_pin']['H_rest_rig_units_alpha128']} rig units);
thief 45/55. <a href="export/MANIFEST.md">export/MANIFEST.md</a> · <a href="BUILD-LOG.txt">BUILD-LOG.txt</a></p>
<h2>11 · ONLY IN THE REAL GAME (next step, behind the flag, aligned with S45)</h2><ul>{real}</ul>
<script>
const vids=[...document.querySelectorAll('video')];
let rate=1;
const rateOf=v=>{{const f=v.closest('figure');return f&&f.dataset.rate?+f.dataset.rate:rate;}};
vids.forEach(v=>v.addEventListener('loadedmetadata',()=>{{v.playbackRate=rateOf(v);}}));
document.querySelectorAll('[data-rate-btn]').forEach(b=>b.onclick=()=>{{rate=+b.dataset.rateBtn;document.querySelectorAll('figure[data-rate]').forEach(f=>delete f.dataset.rate);
 vids.forEach(v=>v.playbackRate=rate);document.querySelectorAll('[data-rate-btn]').forEach(x=>x.classList.toggle('on',x===b));}});
document.querySelectorAll('[data-scale]').forEach(b=>b.onclick=()=>{{const s=b.dataset.scale;vids.forEach(v=>{{const t=v.currentTime;const src=s==='3'?v.dataset.x3:v.dataset.x1;
 if(v.getAttribute('src')!==src)v.src=src;v.style.width='';
 v.onloadedmetadata=()=>{{v.currentTime=t;v.playbackRate=rateOf(v);if(s==='1z'&&src!==v.dataset.x3)v.style.width=(v.videoWidth*3)+'px';}};v.closest('figure').classList.toggle('x1',s!=='3');}});
 document.querySelectorAll('[data-scale]').forEach(x=>x.classList.toggle('on',x===b));}});
document.getElementById('play').onclick=()=>vids.forEach(v=>{{v.playbackRate=rateOf(v);v.play();}});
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
