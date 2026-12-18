"""selfcheck-table.txt + POSEBOARDS.html from selfcheck.json, the manifests and the changes lists (relative image paths)."""
import json, html
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
SC = json.loads((ROOT / 'selfcheck.json').read_text())
VIEWN = {'F': 'front', 'S': 'side', 'B': 'back'}

# tear flags (thresholds are rigotty's, chosen from the 4x look; every raw number is printed next to the flag)
def flags(rig, key, f):
    v = key.split('__')[1]
    out = []
    if f['holes'] >= 16:
        out.append(f"hole {f['holes']/16:.1f}px2")
    if rig == 'thief':
        e = f['expo_d']
        if e['stub'] >= 30: out.append(f"stub cut edge shows (jagged socket) {e['stub']:.1f}px2")
        elif e['stub'] >= 5: out.append(f"stub hidden fill shows {e['stub']:.1f}px2 (smooth at 4x)")
        if v in 'SB' and e['body'] >= 0.5: out.append(f"dark under-robe {e['body']:.1f}px2")
        if v == 'B' and e['cloak'] >= 10: out.append(f"collar cloak-fill flap {e['cloak']:.1f}px2")
    else:
        if f.get('eyecross_d') and f['eyecross_d'] >= 8: out.append(f"eye corner outside dome {f['eyecross_d']/16:.1f}px2")
        ew = f.get('eyewhite')
        if ew and ew['pupil_out'] >= 2: out.append(f"pupil off the eye white {ew['pupil_out']:.1f}px2")
        if f.get('overflow', 0) > 0: out.append(f"overflows 60x56 cell by {f['overflow']:.1f}px")
    return out


def rows_by_pose():
    checks = {}
    for c in SC['checks']:
        checks.setdefault((c['rig'], c['pose'], c['view']), []).append(c)
    out = []
    for rig in ('thief', 'cyan'):
        man = json.loads((ROOT / rig / 'poses.json').read_text())
        for m in man:
            if m['anim'] in ('setup', 's46idle.f0'):
                continue
            for v in m['views']:
                key = f"{m['anim']}__{v}"
                f = SC['features'][rig][key]
                cs = checks.get((rig, m['anim'], v), [])
                must = [c for c in cs if c['kind'] == 'must']
                verdict = 'FAIL' if any(c['verdict'] == 'FAIL' for c in must) else ('PASS' if must else '-')
                reads = '; '.join(f"{c['metric']} vs {c['ref'].split('.')[-1]} = {c['value_game']} game px"
                                  + (f" ({c['value_board']} board)" if rig == 'thief' else '')
                                  + f" [spec {c['spec']}] {c['verdict']}" + (f" dir {'ok' if c.get('direction_ok') else 'WRONG'}" if 'direction_ok' in c else '')
                                  for c in cs)
                tear = dict(holes_4x=f['holes'], notch_4x=f['notch'], seam_4x=f['seam'])
                if rig == 'thief':
                    tear.update({f'expo_{k}': v2 for k, v2 in f['expo_d'].items()})
                else:
                    tear.update(eye_out_dome_4x=f.get('eyecross_d'), pupil_off_eye=(f.get('eyewhite') or {}).get('pupil_out'),
                                overflow=f.get('overflow'))
                out.append(dict(rig=rig, action=m['action'], pose=m['pose'], label=m['label'], view=VIEWN[v], tear=tear,
                                flags=flags(rig, key, f), reads=reads, verdict=verdict))
    return out


def write_table(rows):
    L = ['# Self-check at the KEYED values (rigotty instrument; gateotty re-measures). Units: tears in px at 4x (1 game px = 16 px at 4x)',
         '# unless marked px2 (game px^2); expo_* = hidden-at-rest texels the pose uncovers (game px^2, minus rest); must-read in GAME px',
         '# (thief figure 45 px tall; board px = game x 55/45); pass = >= 2.0 game px (thief target 2.5 board), handoff <= 1 px.',
         'rig\taction\tpose\tview\tholes_4x\tnotch_4x\tseam_4x\texposure / face\tflags\tmust-reads\tverdict']
    for r in rows:
        t = r['tear']
        ex = ' '.join(f"{k.replace('expo_', '')}={v}" for k, v in t.items() if k.startswith('expo_')) if r['rig'] == 'thief' else \
             f"eye_out_dome={t['eye_out_dome_4x']} pupil_off_eye={t['pupil_off_eye']} overflow={t['overflow']}"
        L.append('\t'.join([r['rig'], r['action'], r['pose'], r['view'], str(t['holes_4x']), str(t['notch_4x']), str(t['seam_4x']), ex,
                            ', '.join(r['flags']) or '-', r['reads'] or '-', r['verdict']]))
    (ROOT / 'selfcheck-table.txt').write_text('\n'.join(L) + '\n', encoding='utf-8')


def page(rows):
    ch_t = json.loads((ROOT / 'thief' / 'changes.json').read_text())
    ch_c = json.loads((ROOT / 'cyan' / 'changes.json').read_text())
    e = html.escape
    def boards(rig):
        cols = ''.join(f'''<figure><figcaption>{VIEWN[v]}</figcaption>
<img class="b" data-rig="{rig}" data-view="{VIEWN[v]}" src="boards/{rig}-{VIEWN[v]}-4x-clean.png" alt="{rig} {VIEWN[v]} pose board"></figure>''' for v in 'FSB')
        return f'<div class="row">{cols}</div>'
    trs = []
    for r in rows:
        cls = 'fail' if r['verdict'] == 'FAIL' else ('flag' if r['flags'] else '')
        t = r['tear']
        trs.append(f"<tr class='{cls}'><td>{r['rig']}</td><td>{e(r['action'])}</td><td>{e(r['label'])}</td><td>{r['view']}</td>"
                   f"<td>{t['holes_4x']}</td><td>{t['notch_4x']}</td><td>{e(', '.join(r['flags']) or '-')}</td>"
                   f"<td class='small'>{e(r['reads'] or '-')}</td><td>{r['verdict']}</td></tr>")
    chg = ''.join(f"<li><b>{e(str(c['part']))}</b> ({e(str(c['view']))}, {e(str(c['what']))}): {e(str(c['frm']))} &rarr; {e(str(c['to']))}. {e(c['why'])}</li>" for c in ch_t + ch_c)
    n = {k: sum(1 for c in SC['checks'] if c['verdict'] == k) for k in ('PASS', 'FAIL')}
    doc = f'''<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Swoobah Man - key-pose boards: thief + cyan</title>
<style>
:root{{--bg:#17131a;--ink:#eee6ea;--mute:#a597a0;--line:#3a3038;--card:#211b23;--lane:#612c41}}
body{{background:var(--bg);color:var(--ink);font:14px/1.5 system-ui,Segoe UI,sans-serif;margin:0;padding:20px 3vw 60px}}
h1{{font-size:20px}} h2{{font-size:17px;margin-top:34px;border-bottom:1px solid var(--line);padding-bottom:4px}}
.row{{display:flex;gap:14px;align-items:flex-start;overflow-x:auto}} figure{{margin:0;background:var(--card);padding:8px;border-radius:6px}}
figcaption{{color:var(--mute);margin-bottom:4px}} img{{image-rendering:pixelated;display:block}}
.bar button{{background:var(--card);color:var(--ink);border:1px solid var(--line);padding:5px 12px;border-radius:5px;cursor:pointer;margin-right:6px}}
.bar button.on{{border-color:#d9a441;color:#ffd27a}}
table{{border-collapse:collapse;font-size:12px;margin-top:8px}} td,th{{border:1px solid var(--line);padding:3px 6px;vertical-align:top}}
tr.fail td{{background:#3a1c22}} tr.flag td{{background:#2d2a1a}} td.small{{font-size:11px;color:#cfc3ca;max-width:620px}}
.note{{color:var(--mute);max-width:1100px}} li{{margin:3px 0}}
</style></head><body>
<h1>Swoobah Man cast proof, key poses only: THIEF + CYAN (2026-09-24)</h1>
<p class="note">These are the still key poses from KEY-POSES-THIEF-CYAN.md Part A, keyed in Spine and rendered one pose per cell. There is
no in-betweening and no animation yet. Game size means the figure is 45 px tall: the thief is drawn 45 px tall and cyan uses its
60&times;56 board cell. "4&times; nearest" is the game-size render blown up with nearest-neighbour; "4&times; clean" is rendered at 4&times;. Each pose has
three rows: the board's dark lane stone (#612c41), mid-grey (#808080) and a black silhouette for the 45 px read. The yellow box
on the cyan cells is the 60&times;56 sheet cell; the renders have 6 px of headroom above it because the taunt hop goes higher than the cell.
Thief side = game L (faces screen-left), and game R is the mirror. Cyan side = game R, and game L is the mirror.</p>
<div class="bar">Size: <button data-m="1x">game size (1&times;)</button><button data-m="4x-nearest">4&times; nearest</button><button data-m="4x-clean" class="on">4&times; clean</button>
&nbsp; Zoom 1&times; boards: <button data-z="1">1:1</button><button data-z="2" class="on">2&times;</button></div>
<h2>THIEF: front | side | back</h2>{boards('thief')}
<h2>THIEF: celebrate by entry facing (the spin swaps views, A2.8)</h2><figure><img src="boards/thief-celebrate-by-entry-4x.png" alt="celebrate by entry"></figure>
<h2>THIEF side mirrored (game R)</h2><div class="row"><figure><img class="m" data-base="boards/thief-side-mirrored-" src="boards/thief-side-mirrored-4x-clean.png" alt="thief side mirrored"></figure></div>
<h2>CYAN: front | side | back</h2>{boards('cyan')}
<h2>CYAN side mirrored (game L)</h2><div class="row"><figure><img class="m" data-base="boards/cyan-side-mirrored-" src="boards/cyan-side-mirrored-4x-clean.png" alt="cyan side mirrored"></figure></div>
<h2>Old vs new at rest</h2><p class="note">Old = the live sheet frame 0 (thief assets/player/walk_*.png scaled to 45 px; cyan assets/cast-s41/cyan idle cell 0).
New = the rest pose of the new rig (thief idle I1, cyan idle C1). Per the brief, the thief keeps its approved clay plates, so its grade differs from the live sheet.</p>
<figure><img src="boards/old-vs-new-rest.png" alt="old vs new at rest"></figure>
<h2>Self-check at the keyed values: {n['PASS']} rows pass, {n['FAIL']} fail (must-read rows plus hand-off); full table in selfcheck-table.txt</h2>
<p class="note">Red = a must-read row fails. Amber = a tear flag. Holes and notches are counted in px at 4&times;; 16 px at 4&times; = 1 game px&sup2;.
Must-reads are in game px (the thief also in spec board px). The pass line is 2.0 game px.</p>
<table><tr><th>rig</th><th>action</th><th>pose</th><th>view</th><th>holes 4&times;</th><th>notch 4&times;</th><th>tear flags</th><th>must-reads</th><th>verdict</th></tr>
{''.join(trs)}</table>
<h2>Values changed from the spec, and why</h2><ul>{chg}</ul>
<script>
const imgs=[...document.querySelectorAll('img.b')], mims=[...document.querySelectorAll('img.m')];let mode='4x-clean',zoom=2;
function upd(){{imgs.forEach(i=>{{i.src=`boards/${{i.dataset.rig}}-${{i.dataset.view}}-${{mode}}.png`;}});
 mims.forEach(i=>{{i.src=i.dataset.base+(mode==='4x-nearest'?'4x-clean':mode)+'.png';}});
 [...imgs,...mims].forEach(i=>{{i.onload=()=>{{i.style.width=(mode==='1x'?i.naturalWidth*zoom:i.naturalWidth)+'px';}};}});}}
document.querySelectorAll('button[data-m]').forEach(b=>b.onclick=()=>{{mode=b.dataset.m;document.querySelectorAll('button[data-m]').forEach(x=>x.classList.toggle('on',x===b));upd();}});
document.querySelectorAll('button[data-z]').forEach(b=>b.onclick=()=>{{zoom=+b.dataset.z;document.querySelectorAll('button[data-z]').forEach(x=>x.classList.toggle('on',x===b));upd();}});
upd();
</script></body></html>'''
    (ROOT / 'POSEBOARDS.html').write_text(doc, encoding='utf-8')


if __name__ == '__main__':
    R = rows_by_pose()
    write_table(R)
    page(R)
    print('rows', len(R), 'fail', sum(r['verdict'] == 'FAIL' for r in R), 'flagged', sum(bool(r['flags']) for r in R))
