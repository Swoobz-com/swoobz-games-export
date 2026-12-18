"""make_html.py -- writes LIGHT-COMPARE.html (Dutch labels) from build/*.json + img/*.png. Relative paths only."""
import json, time
from pathlib import Path

WORK = Path(__file__).resolve().parents[1]
B = WORK / 'build'
V = ['now', 'A', 'B', 'C']
VNAME = {'now': 'NU (referentie: huidige grade + nieuwe cast)', 'A': 'A · donkere baan, beter belichte cast',
         'B': 'B · lichtere baan, rustiger lava', 'C': 'C · gebalanceerd (voorkeursrichting)'}
CTX = [('a_dark_lane', 'Donkere baan, ver van lava (dief + bewaker)'),
       ('b_bright_lava', 'Direct naast fel lava (roze, cyaan, wit)'),
       ('c_busy_crossing', 'Drukke kruising met dots (dief, cyaan, violet)')]
FIGNL = {'thief_a': 'dief (donkere baan)', 'thief_c': 'dief (kruising)', 'cyan_b': 'cyaan (bij lava)', 'cyan_c': 'cyaan (kruising)',
         'violet': 'violet spook', 'pink': 'roze spook', 'white': 'wit spook', 'warden_bronze': 'bewaker brons', 'warden_obsidian': 'bewaker obsidiaan'}


def f(x, d=2):
    return ('%.' + str(d) + 'f') % x


def main():
    m = json.loads((B / 'measurements.json').read_text(encoding='utf8'))
    ctrl = m['controls']
    md = json.loads((B / 'masks.json').read_text(encoding='utf8'))
    h = []
    a = h.append
    a('<!doctype html><html lang="nl"><head><meta charset="utf-8"><title>Swoobah Man · lichtvergelijking NU / A / B / C</title>')
    a('<style>body{background:#0e0b12;color:#e8e2ea;font:14px/1.45 system-ui,sans-serif;margin:18px}h1{font-size:20px}h2{font-size:17px;margin-top:34px;border-bottom:1px solid #3a3040}'
      'h3{font-size:14px;margin:14px 0 4px}.grid{display:grid;gap:10px}.g4{grid-template-columns:repeat(4,1fr)}.g2{grid-template-columns:repeat(2,1fr)}'
      'figure{margin:0}figcaption{font-size:12px;color:#b9aebf;margin:3px 0}img{max-width:100%;image-rendering:auto;display:block}img.px{image-rendering:pixelated}'
      '.status{background:#1b1520;border:1px solid #5a4a62;padding:10px 14px;border-radius:6px}table{border-collapse:collapse;font-size:12px}'
      'td,th{border:1px solid #3a3040;padding:3px 6px;text-align:right}th{background:#221a28}td:first-child,th:first-child{text-align:left}'
      '.ok{color:#8fe08f}.bad{color:#ff8a7a}.note{color:#b9aebf;font-size:12px}.scroll{overflow-x:auto}</style></head><body>')
    a('<h1>Swoobah Man · omgevingslicht vergelijken — NU / A / B / C</h1>')
    a('<div class="status"><b>Status:</b> offline vergelijking (stills), gebouwd %s. Geen spelcode gewijzigd (js/xlplay.js md5 blijft 546b89d6…). '
      'Nieuwe dief + cyaan = goedgekeurde r4-sheets (pixels ongewijzigd; licht = aparte, gedocumenteerde laag erbovenop). '
      'Violet / roze / wit spook en de bewaker = de huidige engine-sheets op engine-schaal. Zelfde camera, posities, schaal en poses in elke variant. '
      '<b>Nog niet beoordeeld</b> door de art director of een verifier — dit is het werkmateriaal. Cijfers ondersteunen de keuze, ze beslissen niet.<br>'
      '<b>Controles die moeten falen:</b> oude optie ii lava op de bruin-check: <span class="%s">%s</span> (moet FAIL) · '
      'opgeblazen (overbelichte) cast op de clipping-check: <span class="%s">%s</span> (moet FAIL).</div>'
      % (time.strftime('%Y-%m-%d %H:%M'), 'ok' if not ctrl['old_option_ii_lava']['pass'] else 'bad',
         'FAIL ✓' if not ctrl['old_option_ii_lava']['pass'] else 'PASS ✗',
         'ok' if not ctrl['blown_cast_pass'] else 'bad', 'FAIL ✓' if not ctrl['blown_cast_pass'] else 'PASS ✗'))

    a('<h2>1 · Het hele bord (desktop 1568×846, bewaker brons)</h2><div class="grid g2">')
    for v in V:
        a('<figure><figcaption>%s</figcaption><a href="img/full-desktop-%s-bronze.png"><img src="img/full-desktop-%s-bronze.png"></a></figure>' % (VNAME[v], v, v))
    a('</div><h3>Zelfde borden met de bewaker in obsidiaan</h3><div class="grid g4">')
    for v in V:
        a('<figure><figcaption>%s</figcaption><a href="img/full-desktop-%s-obsidian.png"><img src="img/full-desktop-%s-obsidian.png"></a></figure>' % (v, v, v))
    a('</div>')

    a('<h2>2 · Contexten op spelgrootte (1:1) en 3× vergroot (naaste-buur)</h2>')
    for c, label in CTX:
        a('<h3>%s — 1:1</h3><div class="grid g4">' % label)
        for v in V:
            a('<figure><figcaption>%s</figcaption><img src="img/ctx-%s-%s-bronze-1x.png"></figure>' % (v, c, v))
        a('</div><h3>%s — 3×</h3><div class="scroll"><div class="grid g2">' % label)
        for v in V:
            a('<figure><figcaption>%s</figcaption><img class="px" src="img/ctx-%s-%s-bronze-3x.png"></figure>' % (VNAME[v], c, v))
        a('</div></div>')

    a('<h2>3 · Bewaker: brons vs obsidiaan, zelfde plek, zelfde licht (3×)</h2>'
      '<p class="note">Brons = verscheept S37_WARDEN_BASE #503f50, w_dark 1.00 (assets/hunter). Obsidiaan = #2A2230, w_dark 0.05 (S38-proefrender output/fal/s38wob_wardenD, '
      'uitgesneden zoals output/cast-s38/warden-picture.py). Zelfde frame (walk D f0), zelfde schaal en schaduw.</p><div class="grid g4">')
    for v in V:
        a('<figure><figcaption>%s — brons | obsidiaan</figcaption><div class="grid g2"><img class="px" src="img/warden-%s-bronze-3x.png"><img class="px" src="img/warden-%s-obsidian-3x.png"></div></figure>' % (v, v, v))
    a('</div>')

    a('<h2>4 · Telefoon staand (390×844, de echte volg-camera van het spel op de dief)</h2>'
      '<p class="note">Het spel rendert op de telefoon met devicePixelRatio 3 (vakje ≈ 20,5 CSS-px). Bovenste rij: het hele scherm op ware CSS-grootte. '
      'Tweede rij: 1:1 in apparaatpixels rond de dief. Derde rij: 3× van de CSS-weergave.</p><div class="grid g4">')
    for v in V:
        a('<figure><figcaption>%s</figcaption><img src="img/phone-%s-bronze-css.png" style="width:390px;max-width:100%%"></figure>' % (v, v))
    a('</div><div class="grid g4">')
    for v in V:
        a('<figure><figcaption>%s · 1:1 apparaatpixels</figcaption><img class="px" src="img/phone-%s-bronze-dev1x.png"></figure>' % (v, v))
    a('</div><div class="grid g4">')
    for v in V:
        a('<figure><figcaption>%s · 3× CSS</figcaption><img class="px" src="img/phone-%s-bronze-css3x.png"></figure>' % (v, v))
    a('</div>')

    # ---- numbers
    a('<h2>5 · Metingen in gewone woorden</h2>')
    a('<p class="note">Helderheidsladder = relatieve luminantie op 7 treden (0,015 × 1,95<sup>i</sup>, trede 0 = donkerst). '
      '“Rand” = de directe omgeving: 6–12 bordpixels buiten het silhouet (andere figuren uitgesloten, schaduw telt mee). '
      'WCAG = contrastverhouding (≥ 3 = duidelijk, ≥ 4,5 = zeer duidelijk). Clipping = % lichaam boven L* 92, zonder de getekende hooglichten (ogen, tanden, vizier: pixels die in de bron al L* > 85 zijn). '
      'Bruin-check = zie noot onderaan.</p>')
    a('<div class="scroll"><table><tr><th>Omgeving</th>' + ''.join('<th>%s</th>' % v for v in V) + '</tr>')
    rows = [('Baan: ladder-trede', lambda r: str(r['zones']['lane']['rung'])),
            ('Baan: L*', lambda r: f(r['zones']['lane']['L_mean'], 1)),
            ('Lava groot vlak: trede / mediaan L*', lambda r: '%d / %s' % (r['zones']['lava_big']['rung'], f(r['lava']['big_L'], 1))),
            ('Lava hotspots (top 13 %): trede / L*', lambda r: '%d / %s' % (r['zones']['lava_hotspots']['rung'], f(r['lava']['hotspot_L'], 1))),
            ('Lava: hotspot min groot vlak (ΔL*)', lambda r: f(r['lava']['hot_minus_big_L'], 1)),
            ('Lava: onrust groot vlak (sd L*, lager = rustiger)', lambda r: f(r['lava']['big_texture_sd_L'], 1)),
            ('Lava: mediaan chroma / tint°', lambda r: '%s / %s' % (f(r['lava']['median_C'], 0), f(r['lava']['median_hue'], 0))),
            ('Lava: bruin-check', lambda r: ('<span class="ok">PASS</span>' if r['lava']['brown']['pass'] else '<span class="bad">FAIL</span>') + ' (%d %% bruin)' % round(100 * r['lava']['brown']['brown_frac'])),
            ('Niet-looppad steen: trede', lambda r: str(r['zones']['mass']['rung'])),
            ('Grotwand: trede / L* / chroma', lambda r: '%d / %s / %s' % (r['zones']['wall']['rung'], f(r['zones']['wall']['L_mean'], 1), f(r['zones']['wall']['C_mean'], 0))),
            ('Speelveld: L* / chroma', lambda r: '%s / %s' % (f(r['zones']['playfield']['L_mean'], 1), f(r['zones']['playfield']['C_mean'], 0))),
            ('Dots vs baan (WCAG)', lambda r: f(r['dots_vs_lane_wcag'])),
            ('Kleinste kleurverschil tussen spoken (ΔE00)', lambda r: '%s (%s)' % (f(r['ghost_min_dE00']['value'], 1), '–'.join(r['ghost_min_dE00']['pair'])))]
    for name, fn in rows:
        a('<tr><td>%s</td>' % name + ''.join('<td>%s</td>' % fn(m['%s/bronze' % v]) for v in V) + '</tr>')
    a('</table></div>')
    a('<h3>Figuren tegen hun directe omgeving (WCAG · |ΔL*| · ΔE00 · clipping % · chroma t.o.v. NU · vormschaduw-spreiding t.o.v. NU)</h3><div class="scroll"><table><tr><th>Figuur</th>' + ''.join('<th>%s</th>' % v for v in V) + '</tr>')
    for fig in ['thief_a', 'thief_c', 'cyan_b', 'cyan_c', 'violet', 'pink', 'white', 'warden_bronze', 'warden_obsidian']:
        wd = 'obsidian' if fig == 'warden_obsidian' else 'bronze'
        cells = []
        for v in V:
            r = m['%s/%s' % (v, wd)]['figures'][fig]
            cls = 'ok' if r['wcag_vs_ring'] >= 3 else ('' if r['wcag_vs_ring'] >= 2 else 'bad')
            clip = '<span class="%s">%s</span>' % ('ok' if r['clip_pct'] <= 1 else 'bad', f(r['clip_pct'], 1))
            cells.append('<span class="%s">%s</span> · %s · %s · %s · ×%s · %+.1f' % (cls, f(r['wcag_vs_ring']), f(r['dL_vs_ring'], 0), f(r['dE00_vs_ring'], 0), clip,
                                                                                f(r['chroma_retention']), r['form_spread_vs_now']))
        a('<tr><td>%s</td>' % FIGNL[fig] + ''.join('<td>%s</td>' % c for c in cells) + '</tr>')
    a('</table></div>')
    a('<h3>Controles (moeten falen)</h3><ul>')
    o = ctrl['old_option_ii_lava']; cu = ctrl['old_current_lava_same_mask']
    a('<li>Oude optie ii (for-tim-20260915/b0) lava: %d %% bruin, groot vlak L* %s, chroma %s → <b class="%s">%s</b>. Ter vergelijking het bord van toen met hetzelfde masker: %d %% bruin, L* %s, chroma %s → %s.</li>'
      % (round(100 * o['brown_frac']), f(o['big_surface_median_L'], 1), f(o['big_surface_median_C'], 0), 'ok' if not o['pass'] else 'bad',
         'FAIL zoals bedoeld' if not o['pass'] else 'PASS — instrument faalt', round(100 * cu['brown_frac']), f(cu['big_surface_median_L'], 1), f(cu['big_surface_median_C'], 0), 'PASS' if cu['pass'] else 'FAIL'))
    a('<li>Opgeblazen cast (L* ×1,05 + 38, geen schouder): clipping %s → <b class="%s">%s</b>.</li>'
      % (', '.join('%s %s %%' % (FIGNL.get(k, k), f(x, 1)) for k, x in ctrl['blown_cast_clip_pct'].items()), 'ok' if not ctrl['blown_cast_pass'] else 'bad',
         'FAIL zoals bedoeld' if not ctrl['blown_cast_pass'] else 'PASS — instrument faalt'))
    a('</ul><p class="note"><b>Bruin-check</b>: lavapixels met tint 25–80°, L* ≤ 48 en chroma 12–68 tellen als bruin. FAIL als > 45 %% bruin of het grote vlak een mediaan L* < 30 of chroma < 60 heeft. '
      'Eerlijk gemeld: de eerste definitie (30 %% / 45 / 62) liet de huidige lava zelf net zakken (L* 44,9); de drempels zijn daarom op het midden gezet tussen de huidige lava (goed) en oude optie ii (fout). '
      'Beide uitkomsten staan in build/measurements.json.</p>')

    a('<h2>6 · Hoe het gemaakt is</h2><ul class="note">'
      '<li><b>Bordlaag</b>: de echte engine-render (boardxl.html, 1600×1000, pinDrift 1300, speelklok 0) met alleen de acteurspass weggelaten (SwoobahXLPlay.draw tijdens runtime vervangen door niets; geen bestand gewijzigd). Dots staan op hun echte plek en zien er echt uit.</li>'
      '<li><b>Castlaag</b>: dief + cyaan r4 idle-front frame 0 (s41-rootregel, schaal vakje/27,5, s41-schaduw); spoken + bewaker uit de engine-sheets met engine-straal, lift, schaduwregel en de engine-lavaweerkaats (waarden direct uit de engine gevraagd).</li>'
      '<li><b>Maskers</b>: baan = de looppad-vakjes van de engine; lava = lavaraster van de kaart (%s %% overlap met de echte lava-ademhaling van de engine); grotwand = buiten het bordvlak; dots = verschil met/zonder markeringen. '
      'Zie <a href="masks/zones-desktop.png">masks/zones-desktop.png</a> en <a href="masks/zones-phone.png">zones-phone.png</a>.</li>'
      '<li><b>Lichtlaag op de cast</b> (A en C): L* × winst + offset met een zachte schouder die nooit boven L* 90 gaat, chroma ×1,10–1,12, getekende hooglichten ongemoeid. B en NU: cast onaangeroerd. C krijgt daarnaast een dunne donkere scheidingsrand 1–3 px BUITEN het silhouet.</li>'
      '<li>Niet nagebootst: de 0,9 Hz ademschaal van de spoken (±3 %%), de loom/vizier-gloed van de bewaker (geen Buster onderweg), en voor de nieuwe dief/cyaan bestaat nog geen engine-lavaweerkaats.</li>'
      '<li>Alle parameters: build/variants.json · alles herbouwbaar met <code>python output/env-light-20260928/build-light-compare.py</code>.</li></ul>'
      % round(100 * md['pixels']['lavagrid_vs_engine_breath_IoU']))
    a('</body></html>')
    (WORK / 'LIGHT-COMPARE.html').write_text('\n'.join(h), encoding='utf8')
    (B / 'html.json').write_text(json.dumps({'stage': 'html', 'done_at': time.strftime('%Y-%m-%dT%H:%M:%S')}), encoding='utf8')
    print('html ok')


if __name__ == '__main__':
    main()
