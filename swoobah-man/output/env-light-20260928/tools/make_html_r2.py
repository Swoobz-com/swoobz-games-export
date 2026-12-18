"""make_html_r2.py -- LIGHT-COMPARE-R2.html (Dutch) from build-r2/*.json + img-r2/*.png. f-strings only (no %-format leaks)."""
import json, time
from pathlib import Path

WORK = Path(__file__).resolve().parents[1]
B = WORK / 'build-r2'
V = ['now', 'A', 'B', 'C']
VNAME = {'now': 'NU (referentie)', 'A': 'A · donkere baan, cast opgelicht', 'B': 'B · lichtere baan, rustiger lava',
         'C': 'C · gebalanceerd — aanbeveling art director, wacht op verificatie'}
CTX = [('a_dark_lane', 'Donkere baan, ver van lava (dief + bewaker)'), ('b_bright_lava', 'Direct naast fel lava (roze, cyaan, wit)'),
       ('c_busy_crossing', 'Drukke kruising met dots (dief, cyaan, violet)'), ('d_warden_lava', 'NIEUW: bewaker direct naast fel lava')]
FIG = {'thief_a': 'dief (donkere baan)', 'thief_c': 'dief (kruising)', 'cyan_b': 'cyaan (bij lava)', 'cyan_c': 'cyaan (kruising)',
       'violet': 'violet spook', 'pink': 'roze spook', 'white': 'wit spook', 'warden_bronze': 'bewaker brons (donkere baan)',
       'warden_obsidian': 'bewaker obsidiaan (donkere baan)', 'wardenlava_bronze': 'bewaker brons (naast lava)', 'wardenlava_obsidian': 'bewaker obsidiaan (naast lava)'}


def ok(b, yes='gehaald', no='NIET gehaald'):
    return f'<span class="{"ok" if b else "bad"}">{yes if b else no}</span>'


def n(x, d=2):
    return f'{x:.{d}f}'


def main():
    m = json.loads((B / 'measurements.json').read_text(encoding='utf8'))
    r2 = {v: m[f'r2/{v}/bronze'] for v in V}
    r2o = {v: m[f'r2/{v}/obsidian'] for v in V}
    r1 = {v: m.get(f'r1/{v}/bronze') for v in ('A', 'B', 'C')}
    gates_ok = all(r2[v]['lavacol_band1_3_pct'] - r2['now']['lavacol_band1_3_pct'] <= 1 and r2[v]['lavacol_band4_7_pct'] - r2['now']['lavacol_band4_7_pct'] <= 1
                   and r2[v]['lava_IoU_vs_now'] >= 0.97 and r2[v]['crack_corr_vs_now'] >= 0.85 for v in ('B', 'C'))
    h = []; a = h.append
    a('<!doctype html><html lang="nl"><head><meta charset="utf-8"><title>Swoobah Man · lichtvergelijking ronde 2</title><style>'
      'body{background:#0e0b12;color:#e8e2ea;font:14px/1.45 system-ui,sans-serif;margin:18px}h1{font-size:20px}h2{font-size:17px;margin-top:34px;border-bottom:1px solid #3a3040}'
      'h3{font-size:14px;margin:14px 0 4px}.grid{display:grid;gap:10px}.g4{grid-template-columns:repeat(4,1fr)}.g2{grid-template-columns:repeat(2,1fr)}'
      'figure{margin:0;padding:4px;border:2px solid transparent}figure.pick{border-color:#ffb347;background:#231a14}figcaption{font-size:12px;color:#b9aebf;margin:3px 0}'
      'img{max-width:100%;display:block}img.px{image-rendering:pixelated}.status{background:#1b1520;border:1px solid #5a4a62;padding:10px 14px;border-radius:6px}'
      'table{border-collapse:collapse;font-size:12px}td,th{border:1px solid #3a3040;padding:3px 6px;text-align:right}th{background:#221a28}'
      'td:first-child,th:first-child{text-align:left}.ok{color:#8fe08f}.bad{color:#ff8a7a}.warn{color:#ffd27a}.note{color:#b9aebf;font-size:12px}.scroll{overflow-x:auto}'
      '</style></head><body>')
    a('<h1>Swoobah Man · omgevingslicht — ronde 2 (na verificatie en art-oordeel)</h1>')
    a(f'<div class="status"><b>Status:</b> fix-ronde r2, gebouwd {time.strftime("%Y-%m-%d %H:%M")}. Ronde 1 blijft staan (LIGHT-COMPARE.html). '
      'Verificatie r1 = FAIL (verotty), art director koos C mits gerepareerd. Deze pagina is <b>nog niet opnieuw geverifieerd of beoordeeld</b>. '
      'Geen spelcode gewijzigd (js/xlplay.js md5 546b89d6… begin en eind gelijk).<br>'
      '<b>Wat is er veranderd:</b> lava wordt alleen nog op het GESCHILDERDE gesmolten oppervlak bijgewerkt; de stenen randen, bevels en blokzijden houden hun NU-kleur. '
      'Het lava-schilderwerk blijft: alleen de grove helderheidsgolven worden rustiger, de scheurtjes blijven. Hotspots zijn de eigen felste aders van het schilderij, alleen midden in de poelen. '
      'Keien blijven donker. Grotwanden donkerder in waarde, maar mauve blijft mauve en de paddenstoelen blijven oranje. Tunnelmonden horen bij het speelveld. '
      'Cast-licht in C is kleiner en zonder knik in de curve. Een tweede bewakerplek naast fel lava.<br>'
      f'<b>Lava-randpoorten voor B en C</b> (steen blijft steen, lava blijft geschilderd): {ok(gates_ok)}. '
      f'<b>Controles die moeten falen:</b> oude optie ii op de bruin-check: {ok(not m["brown_controls"]["old_option_ii"]["pass"], "faalt ✓", "slaagt ✗")} · '
      f'oude r1-castcurve en een opgeblazen cast op de belichtingscheck: {ok(not any(v["pass"] for v in m["exposure_controls"].values()), "falen allemaal ✓", "één slaagt ✗")} · '
      f'r1-lava van B en C op de randpoort: {ok(r1["C"]["lavacol_band1_3_pct"] > 1 and r1["B"]["lavacol_band1_3_pct"] > 1, "faalt ✓", "slaagt ✗")}.</div>')

    a('<h2>1 · Het hele bord (desktop, bewaker brons)</h2><div class="grid g2">')
    for v in V:
        a(f'<figure class="{"pick" if v == "C" else ""}"><figcaption>{VNAME[v]}</figcaption><a href="img-r2/full-desktop-{v}-bronze.png"><img src="img-r2/full-desktop-{v}-bronze.png"></a></figure>')
    a('</div><h3>Zelfde borden, bewaker obsidiaan</h3><div class="grid g4">')
    for v in V:
        a(f'<figure class="{"pick" if v == "C" else ""}"><figcaption>{v}</figcaption><a href="img-r2/full-desktop-{v}-obsidian.png"><img src="img-r2/full-desktop-{v}-obsidian.png"></a></figure>')
    a('</div>')

    a('<h2>2 · Contexten op spelgrootte (1:1) en 3× (naaste-buur)</h2>')
    for c, label in CTX:
        a(f'<h3>{label} — 1:1</h3><div class="grid g4">')
        for v in V:
            a(f'<figure class="{"pick" if v == "C" else ""}"><figcaption>{v}</figcaption><img src="img-r2/ctx-{c}-{v}-bronze-1x.png"></figure>')
        a(f'</div><h3>{label} — 3×</h3><div class="scroll"><div class="grid g2">')
        for v in V:
            a(f'<figure class="{"pick" if v == "C" else ""}"><figcaption>{VNAME[v]}</figcaption><img class="px" src="img-r2/ctx-{c}-{v}-bronze-3x.png"></figure>')
        a('</div></div>')

    a('<h2>3 · Bewaker brons vs obsidiaan — zelfde plek, zelfde licht (3×)</h2>'
      '<p class="note">Twee plekken: de donkere baan (ronde 1) en NIEUW direct naast fel lava. Naast lava legt de engine zijn eigen warme weerkaatsing '
      'op de onderkant van de bewaker (dezelfde regel als in het spel); daardoor lijken brons en obsidiaan daar meer op elkaar.</p>')
    for spot, lab in (('warden', 'donkere baan'), ('wardenlava', 'naast fel lava')):
        a(f'<h3>{lab}: brons | obsidiaan</h3><div class="grid g4">')
        for v in V:
            a(f'<figure class="{"pick" if v == "C" else ""}"><figcaption>{v}</figcaption><div class="grid g2"><img class="px" src="img-r2/{spot}-{v}-bronze-3x.png">'
              f'<img class="px" src="img-r2/{spot}-{v}-obsidian-3x.png"></div></figure>')
        a('</div>')

    a('<h2>4 · Telefoon staand (390×844, volg-camera op de dief)</h2><div class="grid g4">')
    for v in V:
        a(f'<figure class="{"pick" if v == "C" else ""}"><figcaption>{v}</figcaption><img src="img-r2/phone-{v}-bronze-css.png" style="width:390px;max-width:100%"></figure>')
    a('</div><div class="grid g4">')
    for v in V:
        a(f'<figure class="{"pick" if v == "C" else ""}"><figcaption>{v} · 1:1 apparaatpixels</figcaption><img class="px" src="img-r2/phone-{v}-bronze-dev1x.png"></figure>')
    a('</div>')

    # ---------------- numbers
    a('<h2>5 · De cijfers in gewone woorden</h2>')
    a('<h3>Blijft steen steen, en blijft de lava geschilderd? (ronde 1 → ronde 2)</h3><div class="scroll"><table>'
      '<tr><th>Meting (poort)</th><th>NU</th><th>A r1 → r2</th><th>B r1 → r2</th><th>C r1 → r2</th></tr>')
    rows = [('Steen 1–3 px naast de lava die lavakleurig wordt, % (max NU + 1)', 'lavacol_band1_3_pct', 1),
            ('Steen 4–7 px naast de lava die lavakleurig wordt, % (max NU + 1)', 'lavacol_band4_7_pct', 1),
            ('Lava-oppervlak gelijk aan NU (overlap, min 0,97)', 'lava_IoU_vs_now', 3),
            ('Fijne scheurtjes zelfde als NU (correlatie, min 0,85)', 'crack_corr_vs_now', 3),
            ('Sterkte van de scheurtjes t.o.v. NU (×)', 'crack_gain_vs_now', 2),
            ('Onrust van de grote lavavlakken (sd L*, lager = rustiger)', 'lava_lowband_sd', 2),
            ('Hotspot-pixels (op of boven de felste 2 % van NU)', 'hot_px', 0),
            ('… daarvan binnen 1 vakje van een looppad, %', 'hot_within_1_tile_of_lane_pct', 1),
            ('Keien: mediaan L* (donker = goed)', 'boulder_median_L', 1)]
    for label, key, d in rows:
        cells = [n(r2['now'][key], d)] + [f'{n(r1[v][key], d)} → <b>{n(r2[v][key], d)}</b>' for v in ('A', 'B', 'C')]
        a(f'<tr><td>{label}</td>' + ''.join(f'<td>{c}</td>' for c in cells) + '</tr>')
    a('</table></div><p class="note">Eerlijk gemeld: in de eerste r2-meting telden de donkere aders BINNEN de lavapoelen als "steen" (C 1,56 / B 1,28 punten); '
      'die aders horen bij het schilderij en zijn uit de randmeting gehaald. A komt uit op overlap 0,975: A maakt alle steen donkerder, ook door lava verlichte randen — dat is geen lava die uitloopt.</p>')

    a('<h3>Lava, wanden, baan</h3><div class="scroll"><table><tr><th>Meting</th>' + ''.join(f'<th>{v}</th>' for v in V) + '</tr>')
    rows = [('Lava mediaan L* / chroma / tint°', lambda r: f'{n(r["lava_median_L"],1)} / {n(r["lava_median_C"],0)} / {n(r["lava_median_hue"],0)}'),
            ('Bruin-check (eerste definitie, geschilderd lavamasker)', lambda r: ok(r['brown_first_def']['pass'], 'PASS', 'FAIL') + f' ({round(100 * r["brown_first_def"]["brown_frac"])} % bruin, groot vlak L* {n(r["brown_first_def"]["big_median_L"],1)})'),
            ('Looppad mediaan L*', lambda r: n(r['lane_median_L'], 1)),
            ('Grotwand mediaan L* / chroma / tint°', lambda r: f'{n(r["wall_median_L"],1)} / {n(r["wall_median_C"],0)} / {n(r["wall_median_hue"],0)}'),
            ('Grotwand olijf/sepia-pixels, %', lambda r: n(r['wall_olive_pct'], 2)),
            ('Paddenstoelen + scheuren in de wand: tint° / chroma', lambda r: f'{n(r["accent_median_hue"],0)} / {n(r["accent_median_C"],0)}'),
            ('Tunnelmonden mediaan L* (NU = niet donkerder)', lambda r: n(r['tunnel_median_L'], 1)),
            ('Kleinste kleurverschil tussen spoken (ΔE00)', lambda r: f'{n(r["ghost_min_dE00"]["value"],1)} ({"–".join(r["ghost_min_dE00"]["pair"])})')]
    for label, fn in rows:
        a(f'<tr><td>{label}</td>' + ''.join(f'<td>{fn(r2[v])}</td>' for v in V) + '</tr>')
    a('</table></div>')
    probe = m['brown_darkening_probe']
    a('<p class="note"><b>Bruin-check met een donkerder-wordende proef</b> (de huidige lava stap voor stap donkerder en valer gemaakt): '
      + ' · '.join(f'{k}: {"PASS" if v["pass"] else "FAIL"}' for k, v in probe.items())
      + f'. Oude optie ii: {round(100 * m["brown_controls"]["old_option_ii"]["brown_frac"])} % bruin, groot vlak L* {n(m["brown_controls"]["old_option_ii"]["big_median_L"],1)} → '
      + ok(not m['brown_controls']['old_option_ii']['pass'], 'FAIL zoals bedoeld', 'PASS — instrument faalt') + '. De check slaat dus al aan vanaf ongeveer 15 % donkerder.</p>')

    a('<h3>Figuren tegen hun directe omgeving</h3><p class="note">WCAG uit de MEDIAAN van het lichaam tegen de mediaan van de rand (rand 6–12 px, tussen haakjes rand 3–9 px zoals de verifier meet), '
      'daarnaast het getrimde gemiddelde van ronde 1. <span class="bad">Rood = onder 2:1</span>, geel = 2–3, groen ≥ 3. '
      'Het getrimde gemiddelde overschat de obsidiaan bewaker: de goudrand en het vizier trekken het omhoog, het lichaam zelf is bijna even licht als de grond.</p>'
      '<div class="scroll"><table><tr><th>Figuur</th>' + ''.join(f'<th>{v}: mediaan (3–9) · gemiddelde</th>' for v in V) + '</tr>')
    for fig in FIG:
        src = r2o if 'obsidian' in fig else r2
        cells = []
        for v in V:
            f = src[v]['figures'][fig]
            wm = f['ring6_12']['wcag_median']
            cls = 'bad' if wm < 2 else ('warn' if wm < 3 else 'ok')
            cells.append(f'<span class="{cls}">{n(wm)}</span> ({n(f["ring3_9"]["wcag_median"])}) · {n(f["ring6_12"]["wcag_trimmed_mean"])}')
        a(f'<tr><td>{FIG[fig]}</td>' + ''.join(f'<td>{c}</td>' for c in cells) + '</tr>')
    a('</table></div>')
    below = [f'{FIG[fg]} in {v}' for fg in ('warden_obsidian', 'wardenlava_obsidian', 'warden_bronze', 'wardenlava_bronze')
             for v in V if (r2o if 'obsidian' in fg else r2)[v]['figures'][fg]['ring6_12']['wcag_median'] < 2]
    a(f'<p><b>Onder 2:1 (lichaamsmediaan):</b> {", ".join(below) if below else "geen"}. De obsidiaan bewaker zit in ELKE variant en op BEIDE plekken onder 2:1; hij leest alleen via de goudrand, het rode vizier en zijn silhouet.</p>')

    a('<h3>Belichting van de cast (A en C): een check die kan falen</h3><p class="note">Per figuur, alle lichaamspixels: het aandeel boven L* 80 mag hooguit 5 punten groeien, '
      'en de vormschaduw-spreiding (L* p90 − p10) moet minstens 90 % van NU houden. De curve is nu L + A·sin(π L/95): stijgt overal, geen knik bij L* 85 (A = 9 voor variant A, 4 voor C).</p>'
      '<div class="scroll"><table><tr><th>Figuur</th><th>NU: boven L* 80</th><th>A: boven L* 80 · spreiding</th><th>C: boven L* 80 · spreiding</th></tr>')
    ex = m['exposure']
    for fig in [k for k in FIG]:
        ea, ec = ex[f'A/{fig}'], ex[f'C/{fig}']
        a(f'<tr><td>{FIG[fig]}</td><td>{n(ea["L80_now"],1)} %</td><td>{ok(ea["pass"], n(ea["L80"],1) + " % · " + n(100*ea["spread_ratio"],0) + " %", n(ea["L80"],1) + " % · " + n(100*ea["spread_ratio"],0) + " %")}</td>'
          f'<td>{ok(ec["pass"], n(ec["L80"],1) + " % · " + n(100*ec["spread_ratio"],0) + " %", n(ec["L80"],1) + " % · " + n(100*ec["spread_ratio"],0) + " %")}</td></tr>')
    a('</table></div><p class="note">Moeten-falen: ' + ' · '.join(f'{k}: ' + ok(not v['pass'], 'faalt ✓', 'slaagt ✗') for k, v in m['exposure_controls'].items()) + '</p>')

    a('<h2>6 · Hoe het gemaakt is (ronde 2)</h2><ul class="note">'
      '<li>Zelfde engine-bordopname als ronde 1 (build/), zelfde camera, posities en frames; nieuwe bewakerplek (28,23). De warme lava-weerkaatsing van de engine voor die plek is in Python nagebouwd en '
      'geeft op de 8 oude plekken exact de antwoorden van de engine zelf.</li>'
      '<li>Lavamasker = het geschilderde oppervlak (chroma ≥ 50, L* ≥ 25, warme tint, binnen het lavaraster), aders in de poel horen erbij, keien niet. Alleen de kern (≈ 2 px van de rand af) krijgt de lava-bewerking. '
      'Zie <a href="masks-r2/zones-over-desktop.png">masks-r2/zones-over-desktop.png</a>.</li>'
      '<li>Alle parameters: build-r2/variants.json · metingen: build-r2/measurements.json · herbouwen: <code>python output/env-light-20260928/build-light-compare-r2.py</code>.</li>'
      '<li>Niet nagebootst (zoals r1): de ademschaal van de spoken, de loom/vizier-gloed van de bewaker, een lava-weerkaatsing voor de nieuwe dief/cyaan (die bestaat in de engine nog niet).</li></ul>')
    a('</body></html>')
    (WORK / 'LIGHT-COMPARE-R2.html').write_text('\n'.join(h), encoding='utf8')
    (B / 'html.json').write_text(json.dumps({'stage': 'html', 'done_at': time.strftime('%Y-%m-%dT%H:%M:%S')}), encoding='utf8')
    print('html ok')


if __name__ == '__main__':
    main()
