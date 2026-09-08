# SWOOBAH MAN · sessie 40 · rig + animatie van de S39-cast in Spine (Tim, 2026-09-09, verbatim — de wet voor de rigs)

Beslissing fase B: route 1 (thief cape +10 L*, C ×1,10; Nip ongewijzigd). Eerst dat toepassen op de thief-sheet, dan deze sessie.

## DOEL
De zes finals (thief, warden, Doze, Twitch, Nip, Blob) als Spine-rigs met een gedeeld animatie-contract en een eigen bewegingskarakter per figuur, geëxporteerd op een formaat dat exact op het bord past. Mario Party-gevoel: alles beweegt met squash & stretch, overshoot en een duidelijke pose per state. Geen figuur staat ooit stil.

## 0. INPUT DIE JE EERST MAAKT
Per figuur drie views uit fal, in dezelfde stijl en op dezelfde canvas: front, 3/4-side (kijkend naar rechts), back. Cut daarna elke view in losse delen op transparante PNG, minimaal: body, head, eyes-open, eyes-closed (ooglid), mouth, arm-L, arm-R, leg-L, leg-R, plus de figuur-specifieke delen (thief: hood, cape, buidel; warden: helmet, lock, lantern; Twitch: antenna-L/R; Nip: cap; Blob: geen ledematen, wel cheeks). Gebruik de spine-MCP (spine_rig_from_parts / spine_rig_from_folder) om te rigge, niet met de hand.

## 1. FORMAAT EN ANKER (zodat het op de map past)
- Referentiegrootte: 27,5 px per tegel (XL-bord, desktop). Rig-maat in Spine: figuur 100 px hoog (= 2× bordschaal 50 px), warden 128 px. Export dus altijd op 2× en de engine schaalt naar 0,5 voor desktop en naar de follow-camera-factor op telefoon.
- Root-bone op de grondlijn, midden onder de voeten. Dat is het enige anker; de engine zet root op het laan-middelpunt.
- Breedte-envelope: niets van de body-rust-pose breder dan 2,5 tegel (69 px op bordschaal). Cape, antennes en armen mogen tijdens een animatie tot 3 tegels uitzwaaien, maar niet in idle.
- Niets onder de grondlijn. Schaduw komt uit de engine, niet uit de rig.
- Oogboxen: de eyes-slots staan in idle op een vaste positie ten opzichte van head; geen ooggedrag in de idle-timeline behalve via de blink-slot. De S38 blink-laag (engine-ellips) vervalt: blink wordt een slot-visibility-key in Spine op een eigen track. Lever per figuur de oogbox-coördinaten in setup-pose mee, dan kunnen de hit-visible- en camera-gates hermeten worden.
- Warden 1,3× blijft; zijn root staat op dezelfde grondlijn.

## 2. GEDEELD ANIMATIE-CONTRACT (alle zes, exact deze namen)
| naam | spec |
|---|---|
| idle | loop, exact één ademcyclus per loop. Tijd 0 = gemiddelde pose (de reduced-motion-frame). De engine zet track-time = klok × frequentie + fase, dus de loop-lengte is precies 1,0 s en de engine schaalt de snelheid: ghosts 0,9 Hz, thief 0,9 Hz, warden 0,55 Hz. Fase-offsets uit commit b1d0dd76 blijven in de engine; de rig kent geen fase. |
| blink | track 1, additief, 120 ms dicht, één keer. Engine triggert: cyan 3,2 s, white 3,6 s, violet 4,0 s, pink 4,8 s (ebd18c7d). Thief en warden: geen blink-animatie (ruling S38). |
| walk | loop, 4 stappen, exact 2 tegels per cyclus, zodat de voeten niet glijden bij welke laan-snelheid dan ook. Richting: side-skin voor links/rechts (flipX voor links), back-skin voor omhoog, front-skin voor omlaag. Skins heten front / side / back. |
| turn | 0,12 s, van de ene skin naar de andere met een klein squash. |
| eat | thief: 0,15 s hap bij elke dot (mond + kleine head-dip), moet 6× per seconde kunnen loopen zonder pop. Ghosts: geen eat. |
| hit | 0,4 s, thief geraakt door warden of ghost: flat squash, eyes-closed, terug naar idle. |
| down | 0,8 s, thief uit: knock-out pose, daarna respawn-pop van 0,3 s (scale 0→1,1→1). |
| power | ghosts: loop, "bang"-idle als de thief een power pellet heeft: trillen, eyes wijd, kleur komt uit de engine (tint), niet uit de rig. |
| cheer | 0,6 s, thief bij cashout: sprong met armen omhoog, twee bounces bij landing. |
| spot | warden: 0,3 s, ziet de thief: helm omhoog, lantaarn schuin. |
| plant | warden: loop, de S38 search-adem: zwaar staan, langzaam draaien, lantaarn zwaait 0,55 Hz. |

## 3. BEWEGINGSKARAKTER PER FIGUUR (dit is het Mario Party-deel)
- **thief** licht en snel. Walk 4 stappen per 0,4 s, hoofd stuitert 6 px, cape wappert één frame achter. Idle: rustige adem, buidel zwaait na.
- **warden** log en zwaar. Walk 4 stappen per 0,9 s, elke stap een 4 px dip van de hele rig (de grond voelt hem). Idle: schouders omhoog-omlaag, lantaarn slingert traag na.
- **Doze** traag en rond. Adem 1,5× amplitude van de rest, een gaap elke idle-loop (mond open, ogen half dicht). Walk: rolt meer dan hij stapt, body-rotatie ±4°.
- **Twitch** snel en schokkerig. Idle: kleine ruk elke 0,5 s, antennes trillen na. Walk: 4 stappen per 0,3 s, hoofd kijkt heen en weer.
- **Nip** stuiterend. Idle: hupje elke loop (8 px), dop wipt mee. Walk: springt van tegel naar tegel, geen loopgang.
- **Blob** wobbelend. Geen ledematen, alles is body-squash: idle een jelly-wobble (scaleX 1,05/scaleY 0,95 om en om), walk een schuif-wobble, mond altijd open.

## 4. WAT NIET MAG
- Geen particles, geen glow, geen kleur-keys in de rig; tint en alpha zijn engine-lagen (lava-bounce 5aad383a).
- Geen animatie die de silhouet-test breekt: elke figuur op elk frame van idle nog herkenbaar als zwarte vlek op 32 px.
- Geen sheets van S39 overschrijven; rigs komen ernaast met dezelfde switch als de S38-set.

## 5. OPLEVERING
- Per figuur: .spine-project, JSON-export (Spine 4.2), atlas op 2×, en een render-sheet per animatie (spine_render_sheet) op bordschaal 50 px, 12 fps.
- Als de engine geen Spine-runtime draait: lever daarnaast de render-sheets als fallback-sprites, zelfde bestandsnamen als het contract, en zeg dat expliciet.
- Eén artifact met: alle zes idle als GIF op bordschaal naast elkaar op een echte laan (spine_render_gif), de walk-cyclus per figuur op 2 tegels (bewijs dat de voeten niet glijden), de oogbox-tabel, de breedte-envelope per figuur in tegels, en de gate-stand na hermeten (play, camera, hit-visible, ghost-trace, warden-shadow, breath, blink).
- Open vraag voor mij, geen code: speler-marker boven de thief ja of nee, als hij op het echte bord niet wint op de squint-test.

---
*Orchestrator notes:* de engine (`js/xlplay.js`) draait GEEN Spine-runtime — hij tekent sprite-sheets. De rigs zijn de bron van waarheid; de engine krijgt de render-sheets als fallback-sprites (contract-namen), naast de S38-set met een switch. Regel "Tijd 0 = gemiddelde pose" is de reduced-motion-frame en de 13k-pin-frame. Regel "walk = exact 2 tegels per cyclus" vervangt `WALK_CELLS_PER_CYCLE 4.0` / `HUNTER 8.0` uit S36 voor de nieuwe set. Blink-laag S38 (`drawGhostLids`) wordt uitgeschakeld voor de nieuwe set; oogboxen komen uit de rig-setup-pose.
