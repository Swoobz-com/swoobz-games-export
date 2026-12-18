"""make_html_r3.py -- LIGHT-COMPARE-R3.html (Dutch). f-strings only."""
import json, time
from pathlib import Path

WORK = Path(__file__).resolve().parents[1]
B = WORK / 'build-r3'
MAIN = ['now', 'A', 'C']
NAME = {'now': 'NU (referentie)', 'A': 'A · donkere baan, cast opgelicht', 'C': 'C ronde 3 · aanbeveling art director (wacht op verificatie)',
        'B': 'B · afgewezen (ter vergelijking, klein)'}
CTX = [('a_dark_lane', 'Donkere baan (dief + bewaker)'), ('b_bright_lava', 'Naast fel lava (roze, cyaan, wit)'),
       ('c_busy_crossing', 'Drukke kruising (dief, cyaan, violet)'), ('d_warden_lava', 'Bewaker naast fel lava')]
FIG = {'thief_a': 'dief (donkere baan)', 'thief_c': 'dief (kruising)', 'cyan_b': 'cyaan (bij lava)', 'cyan_c': 'cyaan (kruising)', 'violet': 'violet spook',
       'pink': 'roze spook', 'white': 'wit spook', 'warden_bronze': 'bewaker brons (baan)', 'wardenlava_bronze': 'bewaker brons (naast lava)',
       'warden_obsidian': 'bewaker obsidiaan (baan)', 'wardenlava_obsidian': 'bewaker obsidiaan (naast lava)'}


def n(x, d=1):
    return f'{x:.{d}f}'


def ok(b, y='gehaald', no='NIET gehaald'):
    return f'<span class="{"ok" if b else "bad"}">{y if b else no}</span>'


def main():
    m = json.loads((B / 'measurements.json').read_text(encoding='utf8'))
    su = json.loads((B / 'setup.json').read_text(encoding='utf8'))['obsidian_bounce']['desktop']
    now, r2c, r3c = m['r3/now/bronze'], m['r2/C/bronze'], m['r3/C/bronze']
    h = []; a = h.append
    a('<!doctype html><html lang="nl"><head><meta charset="utf-8"><title>Swoobah Man · licht ronde 3</title><style>'
      'body{background:#0e0b12;color:#e8e2ea;font:14px/1.45 system-ui,sans-serif;margin:18px}h1{font-size:20px}h2{font-size:17px;margin-top:32px;border-bottom:1px solid #3a3040}'
      'h3{font-size:14px;margin:12px 0 4px}.grid{display:grid;gap:10px}.g3{grid-template-columns:repeat(3,1fr)}.g2{grid-template-columns:repeat(2,1fr)}'
      'figure{margin:0;padding:4px;border:2px solid transparent}figure.pick{border-color:#ffb347;background:#231a14}figcaption{font-size:12px;color:#b9aebf;margin:3px 0}'
      'img{max-width:100%;display:block}img.px{image-rendering:pixelated}.small{max-width:420px}.status{background:#1b1520;border:1px solid #5a4a62;padding:10px 14px;border-radius:6px}'
      'table{border-collapse:collapse;font-size:12px}td,th{border:1px solid #3a3040;padding:3px 6px;text-align:right}th{background:#221a28}td:first-child,th:first-child{text-align:left}'
      '.ok{color:#8fe08f}.bad{color:#ff8a7a}.warn{color:#ffd27a}.note{color:#b9aebf;font-size:12px}.scroll{overflow-x:auto}</style></head><body>')
    a('<h1>Swoobah Man · omgevingslicht — ronde 3: één gerichte duw op C</h1>')
    gates = [r3c['lavacol_band1_3_pct'] <= now['lavacol_band1_3_pct'] + 1, r3c['lavacol_band4_7_pct'] <= now['lavacol_band4_7_pct'] + 1,
             r3c['lava_IoU_vs_now'] >= 0.97, r3c['crack_corr_vs_now'] >= 0.95, r3c['boulder_median_L'] <= now['boulder_median_L'] + 1,
             r3c['brown_first_def']['pass']]
    a(f'<div class="status"><b>Status:</b> ronde 3, gebouwd {time.strftime("%Y-%m-%d %H:%M")}. Ronde 2 was geverifieerd (PASS) en C gekozen, maar C leek op 1:1 te veel op NU. '
      'Alleen C is opnieuw gemaakt; NU, A en B zijn byte-gelijk overgenomen uit ronde 2. <b>Nog niet geverifieerd of beoordeeld.</b> Geen spelcode gewijzigd.<br>'
      '<b>Wat C nu doet:</b> twee lagen lava — het grote vlak dieper rood-oranje (L* ' + n(now['broad_median_L']) + ' → ' + n(r3c['broad_median_L'])
      + '), de hotspots zijn de eigen felste scheurcellen van het schilderij midden in de poelen, als gloed naar geel-oranje (verschil hotspot–vlak ' + n(now['gap_top10_vs_rest'])
      + ' → ' + n(r3c['gap_top10_vs_rest']) + ' L*). Alleen het looppad is donkerder (L* ' + n(r2c['lane_median_L']) + ' → ' + n(r3c['lane_median_L'])
      + '). De rand naast de lava volgt nu de baan zonder naad. <b>Voorstel (geen huidige engine):</b> de warme lava-weerkaatsing op de obsidiaan bewaker '
      f'wordt een dunne rand aan de lavakant (~{round(100 * su["warm_coverage_vs_engine"])} % van de huidige vulling), goudrand en vizier ongemoeid.<br>'
      f'<b>Poorten voor C (steen blijft steen, lava blijft geschilderd, keien donker, niet bruin):</b> {ok(all(gates))}.</div>')

    a('<h2>1 · Het hele bord: NU · A · C (bewaker obsidiaan)</h2><div class="grid g3">')
    for v in MAIN:
        a(f'<figure class="{"pick" if v == "C" else ""}"><figcaption>{NAME[v]}</figcaption><a href="img-r3/full-desktop-{v}-obsidian.png"><img src="img-r3/full-desktop-{v}-obsidian.png"></a></figure>')
    a(f'</div><figure class="small"><figcaption>{NAME["B"]}</figcaption><img src="img-r3/full-desktop-B-obsidian.png"></figure>')

    a('<h2>2 · Contexten op spelgrootte (1:1) en 3×</h2>')
    for c, lab in CTX:
        a(f'<h3>{lab} — 1:1</h3><div class="grid g3">')
        for v in MAIN:
            a(f'<figure class="{"pick" if v == "C" else ""}"><figcaption>{v}</figcaption><img src="img-r3/ctx-{c}-{v}-obsidian-1x.png"></figure>')
        a(f'</div><h3>{lab} — 3×</h3><div class="scroll"><div class="grid g3">')
        for v in MAIN:
            a(f'<figure class="{"pick" if v == "C" else ""}"><figcaption>{v}</figcaption><img class="px" src="img-r3/ctx-{c}-{v}-obsidian-3x.png"></figure>')
        a('</div></div>')

    a('<h2>3 · Bewaker brons vs obsidiaan (3×), beide plekken</h2><p class="note">In C ronde 3 is de obsidiaan bewaker naast lava getekend met de VOORGESTELDE '
      f'dunne lava-rand (rand {su["rim_px"]} px, {round(100 * su["warm_coverage_vs_engine"])} % van de huidige warme vulling; goudrand en rood vizier uitgezonderd). '
      'NU, A en B tonen de huidige engine-regel (drie banden, onderste derde volledig warm). Dit is een voorstel voor een engine-wijziging, niet wat het spel nu doet.</p>')
    for spot, lab in (('warden', 'donkere baan'), ('wardenlava', 'naast fel lava')):
        a(f'<h3>{lab}: brons | obsidiaan</h3><div class="grid g3">')
        for v in MAIN:
            a(f'<figure class="{"pick" if v == "C" else ""}"><figcaption>{v}</figcaption><div class="grid g2"><img class="px" src="img-r3/{spot}-{v}-bronze-3x.png">'
              f'<img class="px" src="img-r3/{spot}-{v}-obsidian-3x.png"></div></figure>')
        a('</div>')

    a('<h2>4 · Telefoon (390×844)</h2><div class="grid g3">')
    for v in MAIN:
        a(f'<figure class="{"pick" if v == "C" else ""}"><figcaption>{v}</figcaption><img src="img-r3/phone-{v}-obsidian-css.png" style="width:390px;max-width:100%"></figure>')
    a('</div><div class="grid g3">')
    for v in MAIN:
        a(f'<figure class="{"pick" if v == "C" else ""}"><figcaption>{v} · 1:1 apparaatpixels</figcaption><img class="px" src="img-r3/phone-{v}-obsidian-dev1x.png"></figure>')
    a('</div>')

    a('<h2>5 · De poorten in gewone woorden (NU · C ronde 2 → C ronde 3)</h2><div class="scroll"><table><tr><th>Wat we meten</th><th>Doel</th><th>NU</th><th>C r2</th><th>C r3</th></tr>')
    rows = [('Steen 1–3 px naast de lava die lavakleurig wordt (%)', 'max NU + 1', 'lavacol_band1_3_pct', 2),
            ('Steen 4–7 px naast de lava die lavakleurig wordt (%)', 'max NU + 1', 'lavacol_band4_7_pct', 2),
            ('Lava-oppervlak gelijk aan NU (overlap)', '≥ 0,97', 'lava_IoU_vs_now', 3),
            ('Fijne scheurtjes gelijk aan NU (correlatie)', '≥ 0,95', 'crack_corr_vs_now', 3),
            ('Groot lavavlak: mediaan L*', '≈ NU − 5', 'broad_median_L', 1),
            ('Groot lavavlak: chroma', '≥ 95 gevraagd', 'broad_median_C', 1),
            ('Groot lavavlak: tint°', '≈ 38', 'broad_median_hue', 1),
            ('Hotspots: tint°', '60–65', 'hot_median_hue', 1),
            ('Verschil felste 10 % (≥ 1 vakje van een pad) vs rest, L*', '≥ 25', 'gap_top10_vs_rest', 1),
            ('Hetzelfde op de r3-hotspotpixels zelf, L*', '≥ 25', 'gap_r3_hotspots_vs_rest', 1),
            ('Hotspotpixels binnen 1 vakje van een pad (%)', 'laag', 'hot_within_1_tile_of_lane_pct', 1),
            ('Looppad mediaan L*', '≈ 24–25', 'lane_median_L', 1),
            ('Keien mediaan L* (donker blijven)', '≈ NU', 'boulder_median_L', 1),
            ('Grotwand / tunnel mediaan L*', 'als r2', None, 1)]
    for lab, goal, key, d in rows:
        if key is None:
            vals = [f'{n(x["wall_median_L"])} / {n(x["tunnel_median_L"])}' for x in (now, r2c, r3c)]
        else:
            vals = [n(x[key], d) if x.get(key) is not None else '–' for x in (now, r2c, r3c)]
        a(f'<tr><td>{lab}</td><td>{goal}</td>' + ''.join(f'<td>{x}</td>' for x in vals) + '</tr>')
    for lab, fn in (('Naad in de overgangsband 5–9 px naast lava t.o.v. NU (ΔL* / ΔC*)', lambda x: f'{n(x["rim_seam"]["seam_L"],2)} / {n(x["rim_seam"]["seam_C"],2)}'),
                    ('Bruin-check (eerste definitie)', lambda x: ('PASS' if x['brown_first_def']['pass'] else 'FAIL') + f' ({round(100 * x["brown_first_def"]["brown_frac"])} % bruin, L* {n(x["brown_first_def"]["big_median_L"])})')):
        a(f'<tr><td>{lab}</td><td>0 / PASS</td>' + ''.join(f'<td>{fn(x)}</td>' for x in (now, r2c, r3c)) + '</tr>')
    a('</table></div><p class="note"><b>Wat niet samen kan (eerlijk):</b> sRGB kan bij L* ≈ 48 geen chroma 95 tonen bij deze tint (max ≈ 90–93): het grote vlak haalt '
      + n(r3c['broad_median_C']) + '. En een verzadigd geel-oranje boven L* ≈ 77 bestaat niet op een scherm (bij tint 62: max chroma 58 bij L* 75, 43 bij L* 80), dus de hotspots '
      'worden een zachte gloed (6 px) rond de eigen felste scheurcellen, afgetopt op de lage band. Alle vier de lava-poorten halen hun doel samen alleen net: '
      'overlap ' + n(r3c['lava_IoU_vs_now'], 3) + ', scheurtjes ' + n(r3c['crack_corr_vs_now'], 3) + ', verschil ' + n(r3c['gap_top10_vs_rest']) + ' (op de r3-hotspotpixels zelf '
      + n(r3c['gap_r3_hotspots_vs_rest']) + '). Ronde 1 en 2 hadden bovendien een fout in de kleurruimte-omzetting: buiten-gamut kleuren werden per kanaal afgekapt '
      'in plaats van in chroma teruggebracht. Ronde 3 doet het goed; ronde 1/2-beelden zijn niet opnieuw gemaakt.</p>')

    a('<h3>Figuren tegen hun directe omgeving (WCAG, lichaamsmediaan, rand 6–12 px; rood &lt; 2:1)</h3><div class="scroll"><table><tr><th>Figuur</th><th>NU</th><th>A</th><th>C r2</th><th>C r3</th></tr>')
    for f in FIG:
        wd = 'obsidian' if 'obsidian' in f else 'bronze'
        cells = []
        for key in (f'r3/now/{wd}', f'r3/A/{wd}', f'r2/C/{wd}', f'r3/C/{wd}'):
            v = m[key]['figures'][f]['ring6_12']['wcag_median']
            cells.append(f'<span class="{"bad" if v < 2 else ("warn" if v < 3 else "ok")}">{n(v, 2)}</span>')
        a(f'<tr><td>{FIG[f]}</td>' + ''.join(f'<td>{c}</td>' for c in cells) + '</tr>')
    rb, rp = m['obsidian_lava_robe_r2_engine_bounce'], m['obsidian_lava_robe_r3_proposed']
    a(f'</table></div><p class="note">Obsidiaan bewaker naast lava: de huidige engine-weerkaatsing maakt het gewaad warm (mediaan L* {n(rb["body_median_L"])}, {n(rb["warm_share_pct"])} % warme pixels); '
      f'met de voorgestelde dunne rand: L* {n(rp["body_median_L"])}, {n(rp["warm_share_pct"])} % warm. Zijn contrast met de grond blijft onder 2:1 (hij is donker op een donkere baan); '
      'hij leest via silhouet, goudrand en rood vizier.</p>')
    a('<h2>6 · Herbouwen</h2><p class="note"><code>python output/env-light-20260928/build-light-compare-r3.py</code> · parameters en afwegingen: BUILD-LOG-R3.md, build-r3/variants-C.json · '
      'metingen: build-r3/measurements.json.</p></body></html>')
    (WORK / 'LIGHT-COMPARE-R3.html').write_text('\n'.join(h), encoding='utf8')
    (B / 'html.json').write_text(json.dumps({'stage': 'html', 'done_at': time.strftime('%Y-%m-%dT%H:%M:%S')}), encoding='utf8')
    print('html ok')


if __name__ == '__main__':
    main()
