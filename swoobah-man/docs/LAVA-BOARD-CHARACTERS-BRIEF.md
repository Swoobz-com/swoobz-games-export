# Lava Board — Characters, Look & Animatie (Tim, 2026-09-08, verbatim)

*Tim plakte deze brief in de sessie na SESSION 38, zonder opdracht erbij. Hij is hier woordelijk bewaard.
Open vraag aan Tim (zie HANDOFF SESSION 38b): geldt dit als de nieuwe cast/ambience-standaard voor SWOOBAH MAN
(thief / warden / vier ghosts), of is dit een NIEUW dobbelsteen-bordspel op dezelfde lava-map?*

Referentie: het lava-bordspel met kruisvormig centraal plein, stenen paden, lantaarntjes en lava-vakken. Doel: characters die dezelfde wereld delen als de map, zoals in Mario Party.

## 1. Prompts

### 1a. Character-in-map prompt (render / concept)
```
Stylized 3D game render, top-down isometric board game level inside a volcanic cave.
Cracked dark basalt stone paths forming a maze grid, glowing molten lava pools between the paths,
a raised cross-shaped stone plaza in the center, tiny warm lanterns lining every path edge.
Four small round chibi player characters standing on the paths: green, purple, red and white,
each with a simple egg-shaped body, big expressive eyes and a distinct accessory (hat, scarf, antenna, goggles).
The characters are lit by the environment: strong orange bounce light from the lava below,
warm rim light on their edges, soft contact shadow under their feet, subtle heat shimmer around them.
Slightly oversized characters for readability, thin dark outline, saturated toy-like colors that pop
against the dark stone. Hand-painted textures, soft ambient occlusion, floating embers and drifting smoke,
gentle bloom on the lava. Mario Party-style party game, cozy and playful, not scary.
Cinematic but readable, PBR stylized shading, high detail, 16:9.
```

### 1b. Losse character sheet prompt (voor consistente characters)
```
Character sheet, stylized 3D party-game mascot, small round egg-shaped body, stubby legs, no arms,
big glossy eyes, cheerful expression, [COLOR] body with a [ACCESSORY],
front / side / back / three-quarter views, neutral grey background, soft studio lighting
plus a warm orange fill light from below to match a lava environment,
clean toy-like materials, slight subsurface scattering, thin dark outline, Mario Party-inspired,
readable silhouette at small scale.
```

Vul in per speler:

| Speler | COLOR | ACCESSORY | Persoonlijkheid |
|---|---|---|---|
| P1 | leaf green | little leaf sprout on head | nieuwsgierig, springerig |
| P2 | deep purple | tiny wizard hat | sluw, dramatisch |
| P3 | cherry red | round goggles | druk, ongeduldig |
| P4 | cream white | knitted scarf | rustig, koel (letterlijk, mooi contrast met lava) |

### 1c. Negatieve prompt (indien ondersteund)
```
flat lighting, characters without shadows, characters floating above ground, cold neutral lighting on characters,
realistic human proportions, horror, gore, blurry, low contrast, washed out colors, text, watermark
```

## 2. Integratie-checklist (waarom characters "landen" in de map)
- Warm bounce light van onderen (oranje, ±30% intensiteit van key light) op elk character.
- Rim light aan de zijkant richting dichtstbijzijnde lava.
- Contact shadow / blob shadow onder de voeten, iets donkerder dan de omgeving.
- Silhouet duidelijk: outline of sterk kleurcontrast tegen de grijze stenen.
- Schaal iets groter dan realistisch (character ≈ 1,2× padbreedte).
- Lokale emissive: ogen en accessoire mogen een klein beetje licht vangen/geven.
- Heat shimmer / embers die ook vóór de characters langs bewegen, zodat ze in dezelfde luchtlaag zitten.

## 3. Animatie — bewegingsbeschrijving voor de rig
Uitgangspunt: egg-body met wortelbot, spine/body-bot, hoofd-bot, twee been-botten en één bot per accessoire. Alles hieronder werkt ook met een simpelere rig.

### 3.1 Idle (loop, 2–3 sec)
Het character staat nooit stil. Denk aan een ballon die zachtjes op zijn plek zweeft.
- Ademhaling: body schaalt 2–3% in Y op een sinus, tegengesteld in X/Z (squash & stretch). Periode ±2,4 s.
- Gewichtsverplaatsing: elke 2–3 loops verplaatst het gewicht subtiel van linker- naar rechtervoet; heup kantelt 3–4°.
- Hoofd: langzame micro-rotaties (±4° yaw, ±2° pitch) met een ruis-curve, niet symmetrisch met de ademhaling.
- Ogen: knipperen elke 3–5 s met random offset per character. Af en toe een dubbele knipper.
- Accessoire: 1 frame vertraging op het hoofd (overlap). Sjaal/hoed wiebelt na met damping.
- Hitte-reactie (ambient touch): staat het character naast lava, dan wappert de accessoire zachtjes omhoog en de ogen worden af en toe smaller ("het is warm hier"). Kleine zweetdruppel-particle optioneel.

### 3.2 Idle-variaties (random elke 8–15 s)
Kies willekeurig één:
- Kijk om: hoofd draait 25° naar een buurspeler of naar de lava, wacht 0,6 s, draait terug.
- Stamp: één voet tikt twee keer op de grond, body zakt 5% mee.
- Stretch: body rekt 8% omhoog, houdt 0,3 s vast, ploft terug met kleine overshoot.
- Schrik: kleine lava-bubbel plopt naast het character → body springt 10% omhoog, ogen wijd, landt met squash.

### 3.3 Hop / verplaatsing over het bord (Mario Party-stap)
Per veld één hop van ±0,45 s. Geen loopcyclus, maar een sprongetje.
- Anticipatie (0–0,08 s): body squasht 15% naar beneden, hoofd kantelt licht naar achteren, accessoire zakt.
- Afzet (0,08–0,15 s): stretch 12% in Y, benen strekken, body lift-off. Kleine stofwolk/as-puff op de grond.
- Vlucht (0,15–0,35 s): boog van ±0,6× characterhoogte. Hoofd kijkt naar landingsplek. Accessoire hangt achter (drag).
- Landing (0,35–0,45 s): squash 20%, direct gevolgd door een kleine stuiter (5%). Blob shadow wordt groter/donkerder bij landing.

Meerdere velden: elke hop iets hoger dan de vorige tot een max, laatste hop landt met een extra "plof" en een 0,3 s pauze waarin het character kort om zich heen kijkt.

Timing-tip: laat de accessoire altijd 2–3 frames later bewegen dan het hoofd. Dat ene detail geeft meteen "leven".

### 3.4 Dobbelsteen slaan / actie
- Character springt recht omhoog (1,2× hoogte), draait 360° yaw in de lucht (hoed blijft één frame achter), raakt de dobbelsteen boven zich, landt met squash en een korte trilling van de camera.
- Bij een hoog getal: een overwinningshopje (twee kleine hops) + ogen als halve maantjes.
- Bij een laag getal: body zakt 8% in, hoofd kantelt naar voren, accessoire hangt slap. 1 s vasthouden.

### 3.5 Reacties op andere spelers
- Passeren: beide characters draaien het hoofd kort naar elkaar (0,4 s), de "sluwe" paarse doet een langzame knijpoog.
- Gestolen / geraakt: body schudt 3× links-rechts (±6°), ogen dicht, kleine sterretjes.
- Winst: repeterende hop met arm-loze "jump for joy": body stretch, hoofd omhoog, accessoire vliegt bijna los en ploft terug.

### 3.6 Rustige "map-ambient" bewegingen (wanneer camera overzicht toont)
Hier voelt de map als een levende diorama:
- Alle vier characters idlen met verschillende fasen (offset 0 / 0,6 / 1,3 / 1,9 s), zodat ze nooit synchroon ademen.
- Eén character per 10–20 s doet een idle-variatie; nooit twee tegelijk.
- Characters die dicht bij lava staan krijgen een lichte, langzame oranje flicker op hun rim light (sinus + ruis, 1–2 Hz).
- Bij een lava-bubbel binnen 2 velden: character kijkt ernaar.

## 4. Ambience van de map zelf (naast de characters)
- Lava: emissive texture met twee lagen scrollende ruis (0,02 en 0,05 UV/s), pulserende bloom met periode 4–6 s, af en toe een bubbel-popje met kleine ember-particles.
- Embers: langzaam opstijgende oranje puntjes, random spawn boven de lava, licht zijwaartse drift, 3–6 s levensduur.
- Heat haze: subtiele screen-space distortion boven lava-vakken, sterker rond het centrale plein.
- Lantaarntjes: elk flikkert met een eigen random seed (intensiteit ±10%), zodat het pad "ademt".
- Rook / as: dunne, trage rooksluiers die over het bord drijven, half-transparant, 20–40 s per doorloop.
- Stenen: af en toe een klein steentje dat van een rand valt en in de lava plonst (1× per 15–30 s, random locatie).
- Geluid (voor het gevoel): laag borrelend lava-loop, sporadische pop, zachte wind, heel subtiele knetter bij de lantaarns.
- Camera: minimale idle-drift (0,5% zoom-sinus, 15 s) + heel lichte hand-shake, zodat het beeld nooit "bevroren" voelt.

## 5. Snelle timing-cheatsheet

| Actie | Duur | Ease | Squash/Stretch |
|---|---|---|---|
| Idle-adem | 2,4 s loop | sinus | 2–3% |
| Knipperen | 0,12 s | linear | – |
| Hop per veld | 0,45 s | ease-out omhoog, ease-in omlaag | 15% / 12% / 20% |
| Landing-stuiter | 0,15 s | overshoot | 5% |
| Dobbel-sprong | 0,8 s | ease-in-out | 20% |
| Schrik | 0,3 s | snap | 10% |
| Accessoire-overlap | +2–3 frames | damped | – |
