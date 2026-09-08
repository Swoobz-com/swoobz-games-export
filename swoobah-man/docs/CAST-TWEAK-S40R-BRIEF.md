# SWOOBAH MAN · sessie 40 · REVERSE: terug naar de S38-cast, alleen art-tweak (Tim, 2026-09-09, verbatim — dit is de wet)

Beslissing na het zien van de S39-finals op het bord: afgekeurd. De nieuwe cast (Doze, Twitch, Nip, Blob, thief A, warden A) gaat NIET de engine in. Zet de S39-sheets en rigs in het archief en de switch terug op de S38-set. De Pac-Man-ghost was goed; het probleem was de uitvoering, niet het ontwerp.

## WAT BLIJFT (dit is de wet)
- De vier ghosts houden hun S38-silhouet: de klokvorm/spookvorm met de golvende onderrand. Zelfde vorm voor alle vier, alleen kleur en gezicht verschillen. Dat is Pac-Man-taal en die willen we.
- De thief blijft de hooded figuur uit S38, de warden blijft de gepantserde schim uit S38. Geen nieuwe karakters, geen kind met bril, geen cipier met hangslot.
- Bordschaal, klokfuncties (adem b1d0dd76, blink ebd18c7d, rim-flikker 5aad383a) en gates blijven zoals ze waren.

## WAT VERANDERT (alleen art en stijl)
1. Maat: ghosts en thief van ~30 px naar 45 px op de XL-laan (27,5 px/tegel), warden 58 px. Hermeten van radius en gates hoort erbij.
2. Outline: elke figuur krijgt een donkere outline van 2 px op bordschaal (4 px op de 2×-sheet), of een koele rim-light aan de kant van de thief. Nu komen ze niet los van de steen.
3. Gezicht: twee grote ogen met pupil in plaats van één oogje, plus een mond. Per ghost één eigen uitdrukking die vast op de sheet staat: cyan sloom (halve oogleden), violet nerveus (grote pupillen, mond open), pink brutaal (grijns, één wenkbrauw), white dom-vrolijk (brede lach). De blink-laag moet blijven werken, dus lever de nieuwe oogboxen mee.
4. Kleur: nul transparantie op de body (nu semi-transparant), volle verzadigde tinten die buiten de lava-band (0–40°) blijven: cyan, violet, pink, wit/crème, en de thief houdt zijn cloak in de S38-tint maar lichter (#f2b45c, het voorstel uit S38c). Ghost-glinster op de kop mag blijven, geen glow op de body.
5. Rendering: dezelfde geschilderde, volumineuze stijl als het bord (zachte 3D-shading, warm belicht van de lava-kant), geen platte vector-look. Genereer met fal vanaf de S38-sprite als image-input (edit-modus), niet vanaf een tekstprompt, zodat de vorm blijft staan. Prompt expliciet: "keep the exact silhouette, add outline, two eyes and a mouth, no lava, no fire, no glow".
6. Stijlanker: één bord-crop als referentie, net als in S39.

## REGELS
- Silhouet-test: de vier ghosts mogen onderling IoU 1,000 hebben, dat is nu de bedoeling. Thief en warden moeten wel van de ghosts verschillen.
- Squint-test op de kale plate zoals S39 ronde 2: thief tegen laan ≥ 3,5:1.
- Geen nieuw karakter, hoe goed de generatie ook uitvalt. Als het model een andere vorm teruggeeft, weggooien en opnieuw.

## OPLEVERING
Eén artifact: per figuur S38 links, nieuw rechts, op 4× en op bordschaal op een echte laan; de zes op de kale plate in compositie; silhouet- en squint-test; oogbox-tabel. Ik kies per figuur goed of opnieuw. Niets in de engine voordat ik gekozen heb. Twee generaties per figuur max, dus rond de twaalf totaal.

---
*Orchestrator notes:* S39/S40 art + rigs → `output/archive-s39-s40/` (committed history stays); the S40 engine edits were never committed and are reverted. The S38 cast is BLENDER-rendered (27 clip sets, `tools/blender-cast.py`); a fal-restyled STILL cannot be re-animated by Blender, so after Tim's pick the production path is either (a) re-create the picked look in the Blender materials (outline shader, opaque body, two eyes + mouth + expression as geometry/texture, colours) and re-render every clip, or (b) restyle every clip frame via fal edit (~600 frames). Phase A (this) is the pick plate only; the path is decided after the pick.
