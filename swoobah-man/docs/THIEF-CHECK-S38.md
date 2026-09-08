# THIEF-CHECK S38 (2026-09-08) — is de thief het helderste / meest verzadigde punt op het bord? NEE. Beslissing bij Tim.

Vraag (Tim): "maak een uitgezoomde screenshot van de plate met de hele cast en vertel me of de thief het helderste/meest verzadigde punt op
het bord is. Zo niet, stel een kleurcorrectie op de thief voor (geen outline, geen glow-laag), dan beslis ik."
Meting: `output/cohesion-s38/board-full.png` (1600x900) op 1/4 schaal in Lab; blobs boven p99 van L* resp. C*, ruimtelijk uitgedund; identiteit
via `_meta.json` (template-match thief ssd 0). Beeld: `output/thief-check-s38/board-zoomed-out.png` (squint 800 px + L*-map + C*-map).
Ruwe cijfers: `output/thief-check-s38/REPORT.txt`, `saliency.json`, `blobs-*.json`.

## Verdict
Helderheid: thief 5e (piek L* 90.5) achter drie 4x4-px ghost-speculars (violet 99.6, cream 97.4, green 92.0) en twee power pellets (91.7, 87.9).
Hij is wel de grootste heldere MASSA (416 px; squint-percentiel 95.4, hoger dan elk ander castlid: green 91.6, violet 85.2, magenta 79.3,
cream 76.1, rope 57.1, warden 54.5). Verzadiging: thief C* 48-54 komt de top-10 niet in; tien lava-aders op C* 100-102 (10.4 % van het bord).
Tegen de lava heeft hij alleen waarde-verschil: WCAG 2.30:1, dC* 44 in het voordeel van de lava. Oorzaak: cloak-albedo `#cc7a3e` = hue 59, C* 53;
lava = hue 42, C* 92-102 -> dezelfde familie met de helft van de chroma, een doffe sintel (dE00 albedo<->lava 12.1). Mobiel: zelfde diagnose
(thief wint daar de helderheidslijst door de uitvergroting, verzadiging identiek).

## Het ene voorstel (niet gebouwd — Tim beslist)
`MAT['thief']['cloak']` in `tools/blender-cast.py:26`: `#cc7a3e` -> `#f2b45c` (L* 59.1 -> 77.5, C* 52.8 -> 54.5, hue 59 -> 76; `cloak_dark #9a4e22`
blijft, dus de ramp wordt breder). Verzadiging is niet te winnen (lava zit tegen de sRGB-gamutrand op hue 42; meer chroma = een tweede lava) —
de separatie komt uit WAARDE + HUE-AFSTAND (dE00 albedo<->lava 12.1 -> 25.6). Voorspeld: drawn L p50 0.69 -> ~0.88; vs lava WCAG p90 1.95 -> ~2.75;
gate 1a 2.25:1 -> ~3.6-3.9:1; hierarchie blijft strikt (helderst marge 0.15 -> ~0.34; verzadigdst drawn S 0.83 -> ~0.73-0.75 tegen runner-up 0.50 —
het ENIGE getal dat na de re-render hermeten moet; < 0.55 = afgekeurd); zes ghost-paar dE00 onaangeroerd (controle: de ghost-assertie moet
byte-identiek printen); `PLAYER_FILL` (`js/xlplay.js:213`) moet opnieuw gemeten en gedeclareerd worden van de nieuwe D-sheet-annulus.
Bovengrens: `#f6c463` (L* 81.8) clipt de S37-specular naar wit; `#f2b45c` houdt 24 % headroom. Schaal 1.2x NIET nodig als dit landt (Tim: alleen
als hij na de kleurcheck niet te vinden is).
