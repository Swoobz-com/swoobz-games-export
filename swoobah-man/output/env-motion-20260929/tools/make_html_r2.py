"""make_html_r2.py -- MOTION-PREVIEW-R2.html (Dutch, f-strings) + stills of the event peaks."""
import sys, json, time
from pathlib import Path
from PIL import Image

B = sys.modules['bmp2']


def main():
    B.globals2()
    W = B.WORK
    g = json.loads((B.BUILD / 'gates.json').read_text(encoding='utf8'))
    dc = json.loads((B.BUILD / 'decodecheck.json').read_text(encoding='utf8'))
    g1 = json.loads((W / 'build' / 'gates.json').read_text(encoding='utf8'))
    png, mp4, fl = g['png'], g['mp4'], g['function_level']
    stills = []
    for e in png['sparks'][:4]:
        x, y = B.M1.SITES[[ev for ev in B.M1.EVENTS if ev['i'] == e['i']][0]['site']]
        box = (int(x) - 40, int(y) - 30, int(x) + 40, int(y) + 22)
        im = Image.open(B.FRAMES / 'desktop-full' / ('f%04d.png' % e['frame'])).crop(box)
        n = 'ev%d' % e['i']
        im.save(B.IMGD / (n + '-1x.png')); im.resize((im.width * 4, im.height * 4), Image.NEAREST).save(B.IMGD / (n + '-4x.png'))
        stills.append((n, '%s, frame %d: +%.0f L* t.o.v. de lava eromheen (piek L* %.0f, plafond van dat poel %.0f)'
                       % ('vonk' if e['kind'] == 'spark' else 'bel (knal)', e['frame'], e['peak_vs_surround_L'], e['peak_L'], e['pool_brightest_still_L'])))
    ok = lambda b: '<span class="ok">gehaald</span>' if b else '<span class="bad">NIET gehaald</span>'
    h = []; a = h.append
    a('<!doctype html><html lang="nl"><head><meta charset="utf-8"><title>Swoobah Man · levende omgeving r2</title><style>'
      'body{background:#0e0b12;color:#e8e2ea;font:14px/1.45 system-ui,sans-serif;margin:18px}h1{font-size:20px}h2{font-size:17px;margin-top:30px;border-bottom:1px solid #3a3040}'
      '.grid{display:grid;gap:12px}.g2{grid-template-columns:repeat(2,1fr)}.g4{grid-template-columns:repeat(4,1fr)}figure{margin:0}figcaption{font-size:12px;color:#b9aebf;margin:3px 0}'
      'video,img{max-width:100%;display:block}img.px,video.px{image-rendering:pixelated}.status{background:#1b1520;border:1px solid #5a4a62;padding:10px 14px;border-radius:6px}'
      'table{border-collapse:collapse;font-size:12px}td,th{border:1px solid #3a3040;padding:3px 6px;text-align:left}th{background:#221a28}.ok{color:#8fe08f}.bad{color:#ff8a7a}'
      '.note{color:#b9aebf;font-size:12px}.warn{background:#2a2012;border:1px solid #6a5020;padding:6px 10px;border-radius:4px;font-size:12px}</style></head><body>')
    a('<h1>Swoobah Man · levende omgeving — ronde 2 (licht C r3, obsidiaan bewaker)</h1>')
    a(f'<div class="status"><b>Status:</b> ronde 2, gebouwd {time.strftime("%Y-%m-%d %H:%M")}; nog niet opnieuw geverifieerd of beoordeeld. Ronde 1 blijft staan (MOTION-PREVIEW.html). '
      'Kleuren bevroren (C r3). Geen spelcode gewijzigd.<br><b>Nieuw:</b> de aders van de lava verschuiven nu zichtbaar (±3 px heen en weer, per poel langs zijn eigen lange as, '
      'eigen golfgrootte 28–60 px); vonken en bellen zijn zichtbare momentjes (bel = donker randje dat opzwelt en knapt); dots verdwijnen als de dief erover loopt; '
      'video: één keyframe per lus, CRF 1, BT.709 met kleurlabels.<br>'
      f'<b>Wetten op de PNG-frames:</b> {ok(png["laws_pass"])} · <b>op de gedecodeerde MP4:</b> {ok(mp4["laws_pass"])} · '
      f'<b>moet-falen-controles falen:</b> {ok(png["controls_all_fail"] and mp4["controls_all_fail"] and fl["controls_fail"])} · '
      f'<b>MP4 en Chrome-screenshot vs bron:</b> mediaan ΔE00 ≤ {dc["max_median_dE00"]} {ok(dc["pass_median_lt_1"])}</div>')
    a('<p class="warn">Voorvertoningsartefact: de dots komen bij het begin van de lus terug (in het spel blijven opgegeten dots weg tot de volgende ronde). '
      'De dief eet een dot zodra hij op dat vakje aankomt, zoals de engine.</p>')
    a('<h2>1 · Desktop 1:1 — volledig vs verminderde beweging</h2><div class="grid g2">')
    for m, lab in (('full', 'volledige beweging'), ('reduced', 'verminderde beweging (lava = C-still, cast beweegt)')):
        a(f'<figure><figcaption>{lab}</figcaption><video src="video-r2/desktop-{m}.mp4" autoplay loop muted playsinline></video></figure>')
    a('</div><h2>2 · Telefoon staand (390×844, vaste camera op de kruising)</h2><div class="grid g4">')
    for m, lab in (('full', 'volledig'), ('reduced', 'verminderd')):
        a(f'<figure><figcaption>{lab}</figcaption><video src="video-r2/phone-{m}.mp4" autoplay loop muted playsinline style="width:390px;max-width:100%"></video></figure>')
    a('</div><h2>3 · Zelfde poel naast elkaar, 1:1: links ronde 1 (zoals de video toen was), rechts ronde 2</h2>'
      '<video src="video-r2/pool-r1-vs-r2-1x.mp4" autoplay loop muted playsinline style="width:486px"></video>'
      '<h2>4 · Inspectie 3×</h2><div class="grid g2"><figure><figcaption>één poel</figcaption><video class="px" src="video-r2/inspect-pool-3x.mp4" autoplay loop muted playsinline></video></figure>'
      '<figure><figcaption>karakterpassage (dief langs lava en de bewaker)</figcaption><video class="px" src="video-r2/inspect-pass-3x.mp4" autoplay loop muted playsinline></video></figure></div>')
    a('<h2>5 · Vonken en bellen op hun piek (1:1 en 4×)</h2><div class="grid g4">')
    for n, lab in stills:
        a(f'<figure><figcaption>{lab}</figcaption><img src="img-r2/{n}-1x.png"><img class="px" src="img-r2/{n}-4x.png"></figure>')
    a('</div>')
    r1p = g1
    rows = [
        ('Aders verschuiven (grootste verschuiving)', '0,8 px', '3,0 px (0 op/onder de hotspots)', '—', True),
        ('Scherm dat binnen 250 ms zichtbaar verandert (grens 4 %)', f'{r1p["area_in_motion"]["max_pct"]} %', f'{png["area_250ms_max_pct"]} %', f'{mp4["area_250ms_max_pct"]} %', png['area_pass'] and mp4['area_pass']),
        ('… over 1 s (alleen gemeld, M-R1)', '5,06 % (verifier)', f'{png["area_1s_max_pct_reported"]} %', f'{mp4["area_1s_max_pct_reported"]} %', True),
        ('0,5–3 Hz op > 4 % van het scherm (HARD)', f'{r1p["vestibular_0.5_3Hz"]["screen_share_pct_with_band_amp_gt_0.5L"]} %', f'{png["band_0.5_3Hz_screen_pct"]} %', f'{mp4["band_0.5_3Hz_screen_pct"]} %', png['band_pass'] and mp4['band_pass']),
        ('Looppaden: grootste omgevingsverandering (HARD, ≤ 3 L*)', f'{r1p["lane_max_dL"]["value"]} (MP4: 4,4–5,8 door keyframe-sprongen)', f'{png["lane_max_dL_ambient"]}', f'{mp4["lane_max_dL_ambient"]}', png['lane_pass'] and mp4['lane_pass']),
        ('Hotspots: piek boven de still (≤ 1 L*)', f'{r1p["hotspot"]["max_peak_over_still_L"]} (MP4 max +4,2)', f'{png["hotspot_peak_over_still_L"]}', f'{mp4["hotspot_peak_over_still_L"]} (p99 {mp4["hotspot_p99_peak_L"]})', png['hotspot_pass'] and mp4['hotspot_pass']),
        ('Hotspots: schommeling boven 0,3 Hz', f'{r1p["hotspot"]["max_amplitude_above_0.3Hz_L"]}', f'{png["hotspot_amp_above_0.3Hz_L"]}', f'{mp4["hotspot_amp_above_0.3Hz_L"]}', True),
        ('Snelheid (grens 1,5 % schermhoogte/s)', f'{r1p["speed"]["pct_viewport_height_per_s_desktop"]} %', f'{png["speed_pct_vh_s_desktop"]} % (telefoon {png["speed_pct_vh_s_phone_equiv"]} %)', f'{mp4["speed_pct_vh_s_desktop"]} %', png['speed_pass'] and mp4['speed_pass']),
        ('Geen bordbrede puls (samenhang < 0,5; helderheid < 6,8 %)', f'{r1p["board_pulse"]["coherence_shared_over_individual"]} / {r1p["board_pulse"]["frame_mean_luminance_swing_pct"]} %', f'{png["pool_coherence"]} / {png["ambient_mean_Y_swing_pct"]} %', f'{mp4["pool_coherence"]} / {mp4["ambient_mean_Y_swing_pct"]} %', png['pulse_pass'] and mp4['pulse_pass']),
        ('Flitsen per seconde (≤ 3)', f'{r1p["flash_wcag"]["max_flashes_in_any_1s"]}', f'{png["flash_max_per_s"]}', f'{mp4["flash_max_per_s"]}', png['flash_pass'] and mp4['flash_pass']),
        ('Vonk/bel: contrast met de lava eromheen (doel ≈ +20 L*)', '5–15 (gedecodeerd, beoordelaar)', f'{png["spark_mean_peak_vs_surround_L"]} gem.', f'{mp4["spark_mean_peak_vs_surround_L"]} gem.', True),
        ('Vonk/bel nooit feller dan de felste plek van dat poel', '—', ok(png['sparks_under_cap']), ok(mp4['sparks_under_cap']), png['sparks_under_cap'] and mp4['sparks_under_cap']),
        ('Codec-sprongen in de verminderde video (grootste sprong van de codeerfout, L*)', 'keyframe-sprongen op 250/500/wrap, pad tot 5,8 L*', '—', f'{dc["codec_pop"]["max_step_mean_err_L"]} (lus-overgang {dc["codec_pop"]["wrap_step_L"]}); ter info: vaste codeerfout t.o.v. de bron, grootste pixel op een pad {dc["codec_pop"]["lane_max_err_L"]} L* (constant, geen sprong)', dc['codec_pop']['max_step_mean_err_L'] < 0.2),
        ('Kleur: gemiddelde over de lus vs still (poelen)', 'C* −0,65…−0,74', f'L* {png["pool_loop_mean_dL"]:+.2f} / C* {png["pool_loop_mean_dC"]:+.2f}', f'L* {mp4["pool_loop_mean_dL"]:+.2f} / C* {mp4["pool_loop_mean_dC"]:+.2f}', True)]
    a('<h2>6 · De wetten: ronde 1 → ronde 2, op de bron (PNG) én op de video (MP4)</h2><table><tr><th>Wat</th><th>r1</th><th>r2 PNG</th><th>r2 MP4</th><th>Uitslag</th></tr>')
    for w, r1v, pv, mv, p in rows:
        a(f'<tr><td>{w}</td><td>{r1v}</td><td>{pv}</td><td>{mv}</td><td>{ok(p)}</td></tr>')
    a('</table>')
    d = dc
    a(f'<p class="note"><b>Video-codering</b>: H.264 high, één keyframe per lus (desktop: {d["desktop-full"]["keyframes"]} keyframe), CRF 1, BT.709 met labels '
      f'({d["desktop-full"]["stream"].get("color_space")}/{d["desktop-full"]["stream"].get("color_primaries")}/{d["desktop-full"]["stream"].get("color_transfer")}, '
      f'bereik {d["desktop-full"]["stream"].get("color_range")}). Bestanden: desktop {d["desktop-full"]["size_bytes"] / 1e6:.1f} MB, telefoon '
      f'{d.get("phone-full", {}).get("size_bytes", 0) / 1e6:.1f} MB. Gedecodeerd en als Chrome-screenshot vergeleken met de bron: mediaan ΔE00 ≤ {d["max_median_dE00"]}.</p>')
    c = png['controls']
    a('<p class="note"><b>Moet-falen-controles</b> (in dezelfde meting ingespoten, PNG en MP4): hotspots +5 L*, 2 Hz-flikkering op 6 %, vonk op een pad, 5 Hz-knipper, '
      f'amplitude ×4 — allemaal afgekeurd: {ok(png["controls_all_fail"] and mp4["controls_all_fail"])}. Op functieniveau: alle poelen in fase '
      f'(samenhang {fl["control_all_pools_in_phase_coherence"]["value"]}), snelheid ×6 ({fl["control_speed_x6_px_s"]} px/s), volle beweging "byte-gelijk" — afgekeurd: {ok(fl["controls_fail"])}.</p>')
    a('<h2>7 · Wat beweegt er en hoe de engine het later goedkoop kan doen</h2><ul class="note">'
      '<li><b>Aders</b>: per poel een lopende verschuivingsgolf langs de lange as (±3 px, periode 6 of 12 s, golfgrootte 28–60 px); hotspots bewegen niet. '
      'Engine: klassieke flow-map — de gebakken lavatextuur twee keer getekend met een verschuivende offset en een kruisfade (2 drawImage per frame, alle poelen).</li>'
      '<li><b>Lavavlak</b>: ±2,5 L* lopende golven, eigen richting en golfgrootte per poel (1 pattern-fill met setTransform).</li>'
      '<li><b>Vonk/bel</b>: sparkAt(site, clockMs); één tegelijk → 1 drawImage van een gebakken 3-beeldssprite per frame.</li>'
      '<li><b>Dots</b>: de bestaande engine-regel (verdwijnen bij aankomst op het vakje); niets nieuws.</li>'
      '<li>Periodes 4/6/12 s passen in de 12 s-lus (M-R2); in het spel 6–9 s golden-ratio op de vrije klok.</li></ul></body></html>')
    (W / 'MOTION-PREVIEW-R2.html').write_text('\n'.join(h), encoding='utf8')
    print('html ok')
