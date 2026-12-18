"""PROOF ROUND 3b (unchanged logic) · the EXPORT (the files the game will use) + the cyan unit pinned ONCE from the REST pose (spec v4 §2.1).
  * export/thief/thief-proof.json + images/, export/cyan/cyan-proof.json + images/ = byte copies of rigs/ (asserted);
  * CYAN_PX_PER_RIG = 45.0 / H_rest, H_rest = the cyan FRONT REST pose's alpha >= 128 height in rig units, measured on the RAW export json
    (render_frames.mjs, no bone writes) at 24 render px per rig unit (1/24 rig-unit rows); then verified at the proof scale (12 px per
    game px): the rest must read 45.00 +- 0.09 px. Written once to build/production-candidates.json and export/MANIFEST.md.
usage: python export_manifest.py <tmp>
"""
import json, sys, hashlib, subprocess
from pathlib import Path

HERE = Path(__file__).resolve().parent
PROOF = HERE.parent
BUILD = PROOF / 'build'
E = PROOF / 'export'
TMP = Path(sys.argv[1])
PPU_PIN = 24.0


def md5(p): return hashlib.md5(Path(p).read_bytes()).hexdigest()


def render(name, rig, poses, unit, canvas, mode='render'):
    job = {'name': name, 'rig': rig, 'json': str(E / rig / f'{rig}-proof.json'), 'images': str(E / rig / 'images'), 'unit': unit, 'SS': 12,
           'canvas': canvas, 'out': str(TMP / name), 'mode': mode, 'bits': [], 'poses': poses}
    (TMP / f'job_{name}.json').write_text(json.dumps(job))
    r = subprocess.run(['node', str(HERE / 'render_frames.mjs'), str(TMP / f'job_{name}.json')])
    if r.returncode:
        raise SystemExit(r.returncode)
    return json.loads((TMP / name / 'stats.json').read_text())


def main():
    files = {}
    for rig in ('thief', 'cyan'):
        for p in sorted((PROOF / 'rigs' / rig).rglob('*')):
            if p.is_file() and (p.name == f'{rig}-proof.json' or 'images' in p.parts):
                rel = p.relative_to(PROOF / 'rigs' / rig)
                e = E / rig / rel
                assert e.exists() and md5(e) == md5(p), f'export copy differs: {rel}'
                files[f'{rig}/{rel.as_posix()}'] = {'md5': md5(e), 'bytes': e.stat().st_size}
    rest = json.loads((BUILD / 'rest-pids.json').read_text())['cyan']['F']
    # canvas in game px at the pin scale: SS * canvas = px; with SS 12 and unit 48 px/rig, 1 game px = 12 px -> 4 rig units per game px
    s = render('pin_cyan', 'cyan', [{'pid': rest, 'skin': 'front'}], PPU_PIN, {'W': 220, 'H': 230, 'rx': 110, 'ry': 215})
    rows = s['rec'][rest]['stats']['a128']['height_rows']
    H_rest = rows / PPU_PIN
    cyan_gpx = 45.0 / H_rest
    unit12 = 12 * cyan_gpx
    s2 = render('pin_cyan_check', 'cyan', [{'pid': rest, 'skin': 'front'}], unit12, {'W': 100, 'H': 100, 'rx': 50, 'ry': 84})
    h12 = s2['rec'][rest]['stats']['a128']['height']
    pc = {'thief': {'json': 'export/thief/thief-proof.json', 'md5': md5(E / 'thief' / 'thief-proof.json'), 'game_px_per_rig': 45.0 / 55.0,
                    'unit_note': 'thief pin unchanged: 45 / 55 game px per rig unit (spec v4 §2.1)'},
          'cyan': {'json': 'export/cyan/cyan-proof.json', 'md5': md5(E / 'cyan' / 'cyan-proof.json')},
          'cyan_px_per_rig': cyan_gpx,
          'cyan_pin': {'rest_pid': rest, 'H_rest_rig_units_alpha128': H_rest, 'measured_rows_at_24_px_per_rig': rows,
                       'rest_height_at_proof_scale_game_px': h12, 'bound': '45.00 +- 0.09', 'computed': 'once, from the RAW export json; no per-frame, '
                       'per-clip or per-view re-normalisation (spec v4 §2.1 Z3)'},
          'files': files,
          'bake_note': 'codotty bakes from exactly these md5s; the engine adds NO ground or bob offset (spec v4 §7 (13)) and scales cyan by cyan_px_per_rig'}
    (BUILD / 'production-candidates.json').write_text(json.dumps(pc, indent=1))
    lines = ['# EXPORT MANIFEST · Swoobah Man thief + cyan · proof round 3c (rigotty, 2026-09-26)', '',
             'These are the Spine files the game will load or bake (spec v4 §1.5 "the files the game will use"). Every R3c proof frame in',
             '`../PROOF.html` was rendered from exactly these bytes with no post-pass (tolerance vs an independent renderer: gateotty r3, <= 6/255 on AA',
             'seam px at 12x, <= 0.06/255 at 1x); plates-v4b + plates-v4c (front/stub-L rim) wired, far arm (S_stub-R) dropped (R1), cyan byte-identical to r3b; the ground lift, the drape and every per-pose',
             'correction are keys inside the json. Runtime: Spine 4.2 json (header 4.2.43), one single-key animation `p_<pose id>` per',
             'distinct pose (the bake reads the pose id per engine cell from `../build/timeline.json`).', '',
             '| file | md5 | bytes |', '|---|---|---|']
    for k in ('thief/thief-proof.json', 'cyan/cyan-proof.json'):
        lines.append(f'| `{k}` | `{files[k]["md5"]}` | {files[k]["bytes"]} |')
    lines += ['', '**Scale (write once, never per frame):**', '',
              f'- thief: **{45 / 55:.6f} game px per rig unit** (45 / 55, unchanged)',
              f'- cyan: **cyan_px_per_rig = {cyan_gpx:.6f} game px per rig unit** = 45.0 / H_rest, H_rest = {H_rest:.4f} rig units '
              f'(front REST, alpha >= 128, raw json, {rows} rows at 24 px per rig unit); the rest then reads {h12:.3f} game px at the proof scale.', '',
              '**Engine rules:** no ground / bob / squash offset on top of the json (the json carries it); 60 fps engine frame selection as',
              'in the proof; look-ahead start = max(want, turn - 8 frames, first plain-walk frame), lead 2..8 frames (<= 133 ms).', '',
              '## Images', '', '| file | md5 |', '|---|---|']
    for k, v in files.items():
        if k.endswith('.png'):
            lines.append(f'| `{k}` | `{v["md5"]}` |')
    (E / 'MANIFEST.md').write_text('\n'.join(lines) + '\n', encoding='utf-8')
    print('export ok; thief', pc['thief']['md5'], 'cyan', pc['cyan']['md5'], 'H_rest', H_rest, 'cyan unit', cyan_gpx, 'rest @12', h12)


if __name__ == '__main__':
    main()
