"""make_html.py -- stills strip + MOTION-PREVIEW.html (Dutch, f-strings only)."""
import json, time
from pathlib import Path
from PIL import Image

WORK = Path(__file__).resolve().parents[1]
B, F, I = WORK / 'build', WORK / 'frames', WORK / 'img'


def crop3(k, box, name, src='desktop-full'):
    im = Image.open(F / src / f'f{k:04d}.png').crop(box)
    im.save(I / f'{name}-1x.png', optimize=True)
    im.resize((im.width * 3, im.height * 3), Image.NEAREST).save(I / f'{name}-3x.png', optimize=True)
    return name


def main():
    g = json.loads((B / 'gates.json').read_text(encoding='utf8'))
    s = json.loads((B / 'setup.json').read_text(encoding='utf8'))
    I.mkdir(exist_ok=True)
    stills = []
    ev = s['sparks']['events']; sites = s['sparks']['sites']
    for e in ev[:4]:
        k = int(round((e['t0'] + (0.3 if e['kind'] == 'spark' else 0.5) * s['sparks']['dur_ms']) * 60 / 1000))
        x, y = sites[e['site']]
        box = (int(x) - 45, int(y) - 30, int(x) + 45, int(y) + 30)
        stills.append((crop3(k, box, f'spark-{e["i"]}-k{k}'), f'{"vonk" if e["kind"] == "spark" else "bel"} op {e["t0"] / 1000:.2f} s (frame {k})'))
    for k, box, lab in ((110, (1150, 290, 1290, 420), 'dief naast fel lava (frame 110)'), (190, (1220, 250, 1340, 380), 'dief op donkere baan, bewaker obsidiaan ernaast (frame 190)'),
                        (620, (960, 150, 1110, 280), 'dief op de kruising, idle-break (frame 620)'), (300, (720, 520, 880, 660), 'bewaker obsidiaan naast lava, dunne rand (frame 300)')):
        stills.append((crop3(k, box, f'cast-k{k}'), lab))
    full = ['desktop-full', 'phone-full']
    h = []; a = h.append
    ok = lambda b: '<span class="ok">gehaald</span>' if b else '<span class="bad">NIET gehaald</span>'
    a('<!doctype html><html lang="nl"><head><meta charset="utf-8"><title>Swoobah Man · levende omgeving (licht C r3)</title><style>'
      'body{background:#0e0b12;color:#e8e2ea;font:14px/1.45 system-ui,sans-serif;margin:18px}h1{font-size:20px}h2{font-size:17px;margin-top:30px;border-bottom:1px solid #3a3040}'
      '.grid{display:grid;gap:12px}.g2{grid-template-columns:repeat(2,1fr)}.g4{grid-template-columns:repeat(4,1fr)}figure{margin:0}figcaption{font-size:12px;color:#b9aebf;margin:3px 0}'
      'video,img{max-width:100%;display:block}img.px{image-rendering:pixelated}.status{background:#1b1520;border:1px solid #5a4a62;padding:10px 14px;border-radius:6px}'
      'table{border-collapse:collapse;font-size:12px}td,th{border:1px solid #3a3040;padding:3px 6px;text-align:left}th{background:#221a28}.ok{color:#8fe08f}.bad{color:#ff8a7a}'
      '.note{color:#b9aebf;font-size:12px}</style></head><body>')
    a('<h1>Swoobah Man · levende omgeving — licht C (ronde 3) + obsidiaan bewaker</h1>')
    a(f'<div class="status"><b>Status:</b> voorvertoning, gebouwd {time.strftime("%Y-%m-%d %H:%M")}; nog niet geverifieerd of beoordeeld. Geen spelcode gewijzigd. '
      'Kleuren bevroren: elke frame is de C r3-still met beweging ALLEEN in de lavapoelen; het gemiddelde over de lus is de still. '
      f'Lus 12 s, 60 fps, naadloos. <b>Eigen controle:</b> alle wetten {ok(g["all_laws_pass"])}, alle moet-falen-controles falen: {ok(g["all_controls_fail"])} '
      '(build/gates.json).</div>')
    a('<h2>1 · Desktop (bord 1:1) — volledig vs verminderde beweging</h2><div class="grid g2">')
    for m, lab in (('full', 'volledige beweging'), ('reduced', 'verminderde beweging (lava stil = C-still, cast beweegt)')):
        a(f'<figure><figcaption>{lab}</figcaption><video src="video/desktop-{m}.mp4" autoplay loop muted playsinline></video></figure>')
    a('</div><h2>2 · Telefoon staand (390×844, vaste camera op de kruising zoals r3)</h2><div class="grid g4">')
    for m, lab in (('full', 'volledig'), ('reduced', 'verminderd')):
        a(f'<figure><figcaption>{lab}</figcaption><video src="video/phone-{m}.mp4" autoplay loop muted playsinline style="width:390px;max-width:100%"></video></figure>')
    a('</div><h2>3 · Inspectie (3× naaste-buur)</h2><div class="grid g2">'
      '<figure><figcaption>één lavapoel (met een bel rond 3,1 s)</figcaption><video class="px" src="video/inspect-pool-3x.mp4" autoplay loop muted playsinline></video></figure>'
      '<figure><figcaption>karakterpassage: dief langs lava (≈1,7–2,1 s) en over de donkere baan langs de bewaker</figcaption><video class="px" src="video/inspect-pass-3x.mp4" autoplay loop muted playsinline></video></figure></div>')
    a('<h2>4 · Stills: piekmomenten (1:1 en 3×)</h2><div class="grid g4">')
    for name, lab in stills:
        a(f'<figure><figcaption>{lab}</figcaption><img src="img/{name}-1x.png"><img class="px" src="img/{name}-3x.png"></figure>')
    a('</div>')
    sp, hs, ar, spd, bp, ve, fl, cf = (g['sparks'], g['hotspot'], g['area_in_motion'], g['speed'], g['board_pulse'], g['vestibular_0.5_3Hz'], g['flash_wcag'], g['colours_frozen'])
    rows = [
        ('Camera', 'staat stil (geen zoom, geen zwaai)', True),
        ('Beweging alleen lokaal: deel van het scherm dat binnen 250 ms zichtbaar (> 1 L*) verandert', f'{ar["max_pct"]} % (max; grens 4 %) · ter info: de poelen zijn {ar["context_pool_share_of_canvas_pct"]} % van het scherm', ar['pass']),
        ('Snelheid van het golfpatroon', f'{spd["max_px_per_s_desktop"]} px/s = {spd["pct_viewport_height_per_s_desktop"]} % schermhoogte/s desktop, {spd["phone_equiv_pct_per_s"]} % telefoon (grens 1,5 %)', spd['pass']),
        ('Geen bordbrede puls', f'samenhang tussen poelen {bp["coherence_shared_over_individual"]} (in fase = 1,0; grens 0,5); helderheid hele beeld schommelt {bp["frame_mean_luminance_swing_pct"]} % (grens 6,8 %); kleinste faseverschil tussen poelen met dezelfde periode {bp["min_phase_gap_deg_same_period"]}°', bp['pass']),
        ('Looppaden stil', f'grootste verandering op de baan {g["lane_max_dL"]["value"]} L* (grens 3); dots staan stil zoals in de still', g['lane_max_dL']['pass']),
        ('Felste lavaplekken nooit feller, niet knipperen', f'piek {hs["max_peak_over_still_L"]} L* boven de still (grens 1,0); schommeling boven 0,3 Hz {hs["max_amplitude_above_0.3Hz_L"]} L*; totale schommeling {hs["max_range_L_over_loop"]} L*', hs['pass']),
        ('Vonken en bellen', f'{sp["events_per_loop"]} per 12 s (gemiddeld één per {sp["mean_interval_s"]} s) op {sp["sites"]} vaste plekken; {sp["duration_ms"]:.0f} ms; kleinste tussenpoos {sp["min_gap_ms"]:.0f} ms; max {sp["max_visible_at_once"]} tegelijk; alfa ≤ {sp["alpha_max"]}; ≥ {sp["min_site_distance_to_lane_px"]} px van een pad', sp['pass']),
        ('Niets tussen 0,5 en 3 Hz op > 4 % van het scherm', f'{ve["screen_share_pct_with_band_amp_gt_0.5L"]} % (de korte vonken zelf)', ve['pass']),
        ('Geen flitsen > 3 per seconde (WCAG 2.3.1)', f'max {fl["max_flashes_in_any_1s"]} per seconde', fl['pass']),
        ('Verminderde beweging = statische still, byte-gelijk op twee klokken', f'{g["reduced_bytes_equal_across_clocks"]}; cast identiek in beide versies: {g["cast_identical_full_vs_reduced"]}', g['reduced_bytes_equal_across_clocks'] and g['cast_identical_full_vs_reduced']),
        ('Zelfde klok = zelfde bytes; naadloze lus', f'{g["determinism_same_clock_bytes_equal"]} / {g["loop_seam_bytes_equal_clock0_vs_12000"]}', g['determinism_same_clock_bytes_equal'] and g['loop_seam_bytes_equal_clock0_vs_12000']),
        ('Kleuren bevroren', f'gemiddelde over de lus wijkt {cf["loop_mean_minus_still_mean_abs_dL"]} L* af van de still; chroma per frame {cf["frame_pool_mean_C_range"][0]}…{cf["frame_pool_mean_C_range"][1]} (iets minder verzadigd, nooit meer); tint ±{max(abs(x) for x in cf["frame_pool_mean_hue_range_deg"])}°', True)]
    a('<h2>5 · De wetten, in gewone woorden</h2><table><tr><th>Wet</th><th>Gemeten</th><th>Uitslag</th></tr>')
    for w, m, p in rows:
        a(f'<tr><td>{w}</td><td>{m}</td><td>{ok(p)}</td></tr>')
    a('</table><p class="note"><b>Moet-falen-controles</b> (het meetinstrument moet ze afkeuren): '
      f'vonk op een pad → {g["control_spark_on_lane"]["lane_max_dL"]} L* · vonken te dicht op elkaar → {g["control_sparks_too_dense"]["max_visible"]} tegelijk · '
      f'hotspots +5 L* → piek {g["control_hotspot_plus5"]["max_peak_over_still_L"]} · amplitude ×4 → {g["control_area_amp_x4"]["max_pct"]} % in beweging · '
      f'snelheid ×4 → {g["control_speed_x4"]["pct_viewport_height_per_s"]} %/s · alle poelen in fase → samenhang {g["control_all_pools_in_phase"]["coherence"]} · '
      f'2 Hz-flikkering op 6 % → {g["control_2Hz_flicker_6pct"]["screen_share_pct"]} % · 5 Hz-knipper → {g["control_5Hz_blink"]["max_flashes_in_any_1s"]} flitsen/s. Alle afgekeurd: {ok(g["all_controls_fail"])}.</p>')
    a('<h2>6 · Wat beweegt er, en hoe de engine het goedkoop kan doen (notitie, geen code)</h2><ul class="note">'
      '<li><b>Lavavlak</b>: per poel twee langzame lopende golven van ±2,5 L* (periodes 4, 6 of 12 s, elk poel een eigen combinatie en fase, eigen richting); '
      'op de hotspots maar ±0,9 L* en afgekapt op still + 0,6. Engine: één voorgebakken golf-/ruistextuur als ctx.createPattern, per frame met setTransform verschoven, '
      'over het lavamasker getekend met "soft-light" — 1–2 drawImage/fill-aanroepen per frame voor alle poelen samen (fase per poel zit in de textuur).</li>'
      '<li><b>Aders</b>: de eigen scheurtjes schuiven hooguit 0,8 px heen en weer (periode van het poel), nooit op of vlak onder een hotspot. '
      'Engine: dezelfde gebakken detailtextuur twee keer met een halve-periode kruisfade (klassieke flow-map) — 2 aanroepen.</li>'
      '<li><b>Vonken/bellen</b>: sparkAt(site, clockMs) als pure klokfunctie; ≤ 1 tegelijk zichtbaar → ≤ 1 drawImage van een 3-frame sprite met "lighter" per frame.</li>'
      '<li><b>Hotspot-regel</b>: een gebakken hotspotmasker als "destination-out" over de golflaag — 1 aanroep. Totaal ≈ 4–5 extra Canvas2D-aanroepen per frame.</li>'
      '<li><b>Cast</b>: dief en cyaan met hun goedgekeurde r4-clips, gestuurd door de r4-engine-emulator (walk, turn, start, stop, idle, idle-break, cyaan-knipper); '
      'dief 7,2 vakjes/s, cyaan 3,6 vakjes/s, zoals de engine. Violet, roze, wit en de twee bewakers staan stil (hun eigen animaties zijn een apart spoor). '
      'Bewaker naast lava = de VOORGESTELDE dunne rand (geen huidige engine). Dots: stil zoals in de still, niet opgegeten (voorvertoning van de omgeving, geen ronde).</li></ul>')
    a('</body></html>')
    (WORK / 'MOTION-PREVIEW.html').write_text('\n'.join(h), encoding='utf8')
    print('html ok')


if __name__ == '__main__':
    main()
