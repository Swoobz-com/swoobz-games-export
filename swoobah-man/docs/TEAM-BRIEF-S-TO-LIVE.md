# SWOOBAH MAN, korte brief voor het Swoobz-team: van nu tot live
Stand 21 september 2026. Auteur: de orchestrator, in opdracht van Tim.

## Wat er staat
De game is af en speelbaar: bord, engine, de hele cast, pellets (Tim heeft die vastgezet). Alle 72 gates groen.
Wat nog niet af is, is de laatste laag: de performance-patch en de "levende" afwerking. Die staat in vijf S-stappen. S = sessie-taak, één brok werk met eigen brief, bouwrondes en dubbele verificatie.

## De stappen, in volgorde

**S45, performance-patch** (nu bezig, ronde 18)
Doel: het grote bord tekent de figuren uit een cache in plaats van elke frame opnieuw. Eis: desktop en telefoon niet langzamer dan nu, cache op desktop onder 65 MB en nooit groter dan nu, telefoon voorlopig 25 MB (nog niet gemeten op een echte telefoon), het kleine bord pixel-identiek.
Zeventien rondes zijn afgekeurd. Sinds ronde 15 weten we waarom de meting steeds faalde: Tims pc draait twee schermen op verschillende snelheden (Parsec 60 Hz en de RTX 239 Hz), dus dezelfde code kreeg de ene keer een lat van 16,7 ms en de andere keer 4,4 ms. Ronde 16 meet daarom tellingen in plaats van tijd. De tijdmeting doen we één keer lokaal, zonder Parsec, met Chrome dicht.
Klaar wanneer: twee verificaties groen, één commit, en de referentie van het grote bord opnieuw opgenomen.

**S46, cast-idle** (goedgekeurd, opgegaan in S47 A)
Het cyan-figuur heeft zijn idle en de matte look. Tim heeft beide goedgekeurd. De rest van de cast volgt in S47 track A.

**S47 track C, de levende mat** (alleen de brief)
Lava-vonken, lava-ademhaling, shimmer, korstrand. Met een harde regel tegen motion sickness en een eigen gate. Wacht op S45.

**S47 track B, art-cohesie** (wacht op één keuze van Tim)
Wie draagt het licht: de lane of de lava? De vergelijking staat klaar in `output/for-tim-20260915/b0/B0.html`. Daarna palet, herstemmen van de plaat, warden brons of obsidiaan.

**S47 track A, cast-motion** (laatste)
Elke figuur op Mario Party-niveau, op het cyan-recept. Twee regels van Tim: de verhoudingen van alle zes figuren kloppen op het bord (hoogte-tabel plus line-up-preview voor elke rig), en elk character krijgt zijn eigen motions, geen recolour van cyan. Volgorde: violet, pink, white, thief, warden.


**S48, kwaliteitsladder** (laatste, na alles)
Per telefoon: hoe beter het toestel, hoe beter de graphics. Drie of vier vaste treden (cache, resolutie en frames van de figuren, mat-effecten). Een meter kijkt of het toestel bijhoudt; tijdens het spelen alleen omlaag, omhoog pas bij een nieuwe ronde. Alleen presentatie schaalt, geld en uitkomst nooit. Tim: eerst alles bouwen, dan de treden.

## Wat het team van Tim nodig heeft
1. Een lokaal moment: Parsec los, Chrome dicht, één scherm. Voor de tijdmeting van S45.
2. De B0-keuze: lane of lava.
3. Per figuur in track A: kijken naar de preview en ja of nee zeggen.

## Hoe we werken
Eén bouwer, twee onafhankelijke controleurs die elkaar niet zien. Beide groen of het gaat niet in git. Bij onenigheid beslist Tim. Geen enkele vervanging van model of agent bij storing: de ronde stopt en wordt als onvolledig gemeld.

## Waar alles staat
`swoobah-man/HANDOFF.md` bovenaan, dan `output/perf-s45-20260913/RESUME-2026-09-20.md`, dan `docs/S47-ALIVE-BRIEF.md`.
