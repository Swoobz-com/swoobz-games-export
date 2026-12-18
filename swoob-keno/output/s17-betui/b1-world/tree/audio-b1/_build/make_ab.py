"""SWOOB KENO B1: write b1-world/audio-b1/AB.html (standalone, opens from disk) from evidence-b1-audio/loudness-peak.json.
python make_ab.py"""
import json, os
HERE = os.path.dirname(os.path.abspath(__file__)); TREE = os.path.dirname(os.path.dirname(HERE)); W = os.path.dirname(TREE)
D = json.load(open(os.path.join(W, 'evidence-b1-audio', 'loudness-peak.json')))
NL = {'sfx_01_raft_press': 'Tik (vlot kiezen)', 'sfx_02_raft_break': 'Vlot breekt', 'sfx_03_boat_land': 'Bootje landt / plons', 'sfx_04_cannon': 'Kanon',
      'sfx_05_boat_hit': 'Raak (inslag)', 'sfx_06_boat_sink': 'Bootje zinkt', 'sfx_07_chest_surface': 'Kist komt boven', 'sfx_08a_lid_hinge': 'Deksel (scharnier)',
      'sfx_08b_coin_jingle': 'Muntjes (winst)', 'sfx_08c_lid_hinge_turbo': 'Deksel turbo (kort)', 'mus_a_cozy_harbour_loop': 'Muziek A (cozy harbour)',
      'mus_b_playful_adventure_loop': 'Muziek B (playful adventure)', 'amb_harbour_loop': 'Haven-geluid (ambience)'}
LISTEN = {'sfx_04_cannon': 'let op de klap: geen voor-echo', 'sfx_08b_coin_jingle': 'let op de muntjes: geen uitsmeren', 'amb_harbour_loop': 'let op het water: geen gekolk of zoemen',
          'mus_a_cozy_harbour_loop': 'let op de hoge tonen en de overgang van de lus', 'mus_b_playful_adventure_loop': 'let op de hoge tonen (meetbaar iets minder boven 15,6 kHz) en de lus'}
SMALL = {('mus_a_cozy_harbour_loop', 'opus'): ('smaller/mus_a_cozy_harbour_loop.o64.opus', 'Opus 64k, 348 KB: piek +0,28 dB boven het oude bestand, dus afgekeurd'),
         ('mus_b_playful_adventure_loop', 'opus'): ('smaller/mus_b_playful_adventure_loop.g56c.opus', 'Opus 56k, 311 KB: piek +0,18 dB, afgekeurd'),
         ('amb_harbour_loop', 'opus'): ('smaller/amb_harbour_loop.g56o.opus', 'Opus 56k, 126 KB: haalt alle meetregels, niet gekozen omdat ruis bij weinig bits kan gaan kolken. Jouw oor beslist'),
         ('mus_a_cozy_harbour_loop', 'aac'): ('smaller/mus_a_cozy_harbour_loop.a88.m4a', 'AAC 88k, 495 KB: tik bij de lus-overgang (naad 1,66), afgekeurd'),
         ('amb_harbour_loop', 'aac'): ('smaller/amb_harbour_loop.a96.m4a', 'AAC 96k, 251 KB: piek +0,81 dB, afgekeurd')}
kb = lambda b: f'{b / 1024:.0f} KB'
def num(x): return f'{x:+.2f}'.replace('.', ',')
def n2(x): return f'{x:.2f}'.replace('.', ',')
rows = []
for r in D['rows']:
    c, f = r['cue'], r['format']
    if f == 'both':
        old = new = f'../tree/audio-b1/sfx/{c}.wav'; fmt = 'beide'
    else:
        old = f'old/{f}/{c}.' + ('ogg' if f == 'opus' else 'm4a'); new = f'../tree/audio-b1/{f}/{c}.' + ('opus' if f == 'opus' else 'm4a'); fmt = 'Opus (Android, Chrome)' if f == 'opus' else 'AAC (iPhone, Safari)'
    same = f == 'both'
    sm = SMALL.get((c, f))
    rows.append(f"""<tr><td><b>{NL[c]}</b><br><span class=s>{fmt}{' · ' + LISTEN[c] if c in LISTEN else ''}</span></td>
<td><audio controls preload=none src="{old}"></audio><br><span class=s>{kb(r['bytes_current'])}</span></td>
<td>{'<span class=s>zelfde bestand, bit voor bit (verliesvrij)</span>' if same else f'<audio controls preload=none src="{new}"></audio>'}<br><span class=s>{kb(r['bytes_b1'])} · {r['step']}</span></td>
<td>{n2(r['lufs_current'])} → {n2(r['lufs_b1'])}<br><span class=s>verschil {num(r['d_lufs'])} LU (mag ±0,50)</span></td>
<td>{n2(r['dbtp_current'])} → {n2(r['dbtp_b1'])}<br><span class=s>verschil {num(r['d_dbtp'])} dB (mag max +0,10)</span></td>
<td>{'' if same else ('naad ' + n2(r['seam_b1']) + ' (onder 1 = geen tik)')}</td>
<td>{'' if not sm else f'<audio controls preload=none src="{sm[0]}"></audio><br><span class=s>{sm[1]}</span>'}</td></tr>""")
T = D['totals_bytes']
html = f"""<!doctype html><html lang=nl><meta charset=utf-8><title>SWOOB KENO · geluid oud tegen nieuw (B1)</title>
<style>body{{font:15px/1.45 system-ui,sans-serif;background:#10161c;color:#e8eef2;margin:24px}}table{{border-collapse:collapse;width:100%}}td,th{{border-bottom:1px solid #2a3640;padding:8px;vertical-align:top;text-align:left}}
th{{color:#9fb3c2;font-weight:600}}.s{{color:#9fb3c2;font-size:13px}}audio{{width:230px;height:32px}}h1{{font-size:22px}}.box{{background:#18222b;padding:12px 16px;border-radius:8px;max-width:900px}}</style>
<h1>Geluid: oud tegen nieuw</h1>
<div class=box>
<p>Dezelfde goedgekeurde geluiden, alleen kleiner opgeslagen. Geen nieuw geluid, geen andere mix, geen ander volume.</p>
<p><b>Downloadgrootte geluid</b>: Android/Chrome {T['opus']['current_js_pack'] / 1e6:.2f} MB → {T['opus']['b1'] / 1e6:.2f} MB · iPhone/Safari {T['aac']['current_js_pack'] / 1e6:.2f} MB → {T['aac']['b1'] / 1e6:.2f} MB.
Het geluid laadt pas na de eerste tik, dus niets ervan telt mee in de eerste paginalading.</p>
<p>Luister met oordopjes. Klik op oud en dan op nieuw. Hoor je verschil, noteer de regel. De kolom rechts laat de volgende kleinere stap horen. Die staat er alleen ter vergelijking; de reden van afkeuren staat eronder.</p>
<p class=s>De 10 effecten zijn bit voor bit hetzelfde gebleven. Kleiner maken gaf bij een paar effecten een hogere piek (scharnier tot +0,8 dB), en die piek telt mee in de geluidsruimte bij volle bursts. Muziek en haven: oud = het bestand dat nu in het spel zit. Bij iPhone (AAC) hoor je aan het begin 0,2 s die het spel overslaat (lus-marge).</p>
</div>
<table><tr><th>Geluid</th><th>Oud</th><th>Nieuw</th><th>Luidheid (LUFS)</th><th>Piek (dBTP)</th><th>Lus</th><th>Nog kleiner (niet gekozen)</th></tr>
{''.join(rows)}
</table>
<p class=s>Meetmethode: luidheid BS.1770 (effecten zonder gating, ze zijn korter dan 0,4 s), piek 4x overbemonsterd, naad = sprong bij de lusovergang gedeeld door de grootste normale sprong in het signaal. Cijfers: evidence-b1-audio/loudness-peak.json.</p>
</html>"""
os.makedirs(os.path.join(W, 'audio-b1'), exist_ok=True)
open(os.path.join(W, 'audio-b1', 'AB.html'), 'w', encoding='utf-8').write(html)
print('AB.html', len(html))
