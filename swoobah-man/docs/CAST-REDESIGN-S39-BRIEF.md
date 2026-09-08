# SWOOBAH MAN · sessie 39 · cast-herontwerp (Tim, 2026-09-08, verbatim — dit is de wet voor de cast)

Stop met de klokfuncties-lijst (lantaarn-swing, warden-adem, thief-knipper, LB3/LB4 blijven open). Deze sessie gaat alleen over de cast. Het bord is af en klopt; de karakters passen er niet bij. Doel: een echte Mario Party-vibe.

## WAT ER MIS IS
- De vier ghosts zijn identieke klokvormige blobs met één oogje, ~30 px op bordschaal, semi-transparant. Ze verschillen alleen in kleur. Ze lezen als UI-markers, niet als bewoners van het bord.
- De thief is een klein bruin plukje in de hue-familie van de lava, zonder outline.
- De warden is een half-transparante grijze schim die je nauwelijks ziet.
- Stijlbreuk: het bord is een geschilderd 3D-diorama, de cast zijn vlakke sprites met alpha.

## WAT HET MOET WORDEN
Vijf karakters (thief, warden, vier ghosts) in dezelfde render-taal als het bord: geschilderd, volumineus, zachte 3D-shading, warm belicht. Denk Mario Party / Nintendo-cast: dik leesbaar silhouet, grote expressieve ogen, een mond, een houding. Elke ghost krijgt een eigen silhouet en persoonlijkheid, niet alleen een andere kleur. Voorbeeldrichting: één rond en sloom, één lang en nerveus, één klein en brutaal, één breed en dom-vrolijk. De thief is de speler: sympathiek, herkenbaar, de held. De warden is de dreiging: groter dan de rest, zwaar, duidelijk aanwezig.

## HARDE REGELS
1. GEEN LAVA-MONSTERS. De cast mag niet oranje, rood, magma, vuur, rook, gloeiend of gesmolten zijn. Geen lava-hue (0–40°) als hoofdkleur, geen emissive glow op de body. De cast moet juist loskomen van het bord: koele of neutrale hoofdkleuren (cyaan, violet, groen, wit/crème, blauw), warme accenten alleen klein (ogen, buik, één detail). Het bord is de warmte; de cast is het contrast.
2. Elke figuur krijgt een donkere outline of een rim-light aan de koele kant, zodat hij op steen én naast lava loskomt.
3. Schaal: 1,5–2 tegels hoog op het XL-bord (nu ~1). Ghosts en thief ongeveer gelijk, warden 1,3× groter.
4. Geen transparantie op de body. Alleen de warden mag een subtiele schim-rand hebben.
5. Silhouet-test: elke figuur moet als zwarte vlek op 32 px herkenbaar zijn en van de andere vier te onderscheiden. Lever dat plaatje mee.
6. Squint-test: op 800 px moet de thief het duidelijkste figuur op het bord zijn (gate 1a ≥ 3,5:1).

## WERKWIJZE
- Je mag fal.ai gebruiken voor het genereren van de karakter-art (character sheets, turnarounds, expressies). Genereer eerst per karakter een sheet met front/side/back en drie expressies, op transparante achtergrond, consistent in stijl. Gebruik voor stijl-consistentie één referentie-crop van het bord als stijlanker, maar prompt expliciet "geen lava, geen vuur, geen gloed op het karakter".
- Laat mij eerst de vijf front-views naast elkaar zien op één plaat, vóór je iets in de engine zet. Ik kies per karakter goed/opnieuw.
- Daarna pas: sheets stencilen, oogboxen opnieuw bepalen (de blink-laag uit S38 moet blijven werken), idle-fases uit commit b1d0dd76 hergebruiken, gates hermeten.
- Sheets van S38 niet overschrijven; nieuwe set naast de oude, met een switch.

## OPLEVERING
Eén artifact met: de vijf-cast-plaat op bordschaal, de silhouet-test, de squint-test (L*/C*), het bord op desktop en telefoon met nieuwe cast, en de gate-stand. Geen dubbele afbeeldingen in het rapport: elke figuur die "A boven, B onder" belooft moet ook echt twee verschillende beelden bevatten (in S38c stonden er twee keer twee identieke strips in).

---
*Orchestrator notes:* regel 2 (outline / koele rim) OVERSCHRIJFT `docs/STYLE-FORMULA.md` §2 "never an ink outline". Regel 1 overschrijft het S37 "één zon uit de magma"-recept voor de cast: de warme kant blijft klein (accent, bounce), de hoofdkleur is koel. Regel 3 raakt collision + gate-afstanden (radius/lift/box-constanten) — pas in fase B, met hermeten. De S38 sheets blijven staan; de nieuwe set komt ernaast met een switch. Fase A = alleen art + keuzeplaat; fase B pas na Tim's keuze per figuur.
