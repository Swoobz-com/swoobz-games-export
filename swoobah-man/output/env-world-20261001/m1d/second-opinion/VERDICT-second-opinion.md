# M1d second opinion (second-opinion-xhi on Sonnet 5.5, Jev d-20261107T073718-66ae94), diff-only, v7c 2779e7d6 -> v7d bec92b17
VERDICT: DISAGREE. 0 BLOCKER, 0 MAJOR, 2 MINOR, 6 INFO.
(Opgeslagen door de orchestrator uit het antwoord van de agent; de second-opinion-rol heeft geen schrijf- of shelltool.)

De code wordt geaccepteerd. De onenigheid: acceptatieregel 2 ("de header-comment komt overeen met de code") is niet gehaald zoals geschreven, en één fail-closed-claim is alleen met state-bewijs onderbouwd. Beide fixes zijn klein.

Hunk-verwijzingen zijn `V:<regel>` in `m1d/source-snapshot/envworld.v7c-to-v7d.diff`. De repo is niet geopend en niets is opnieuw gedraaid. De m1c-diff is alleen gelezen rond hunks die het vorige verdict noemde, om open vragen te beslechten: `MASK_KINDS` (m1c-diff 367 en 449), `buildStatic` (1036-1047), `var active` (409), `evs: []` (580) en `SPARK_R` (297).

## Akkoord met de primaire pass
- **Criterium 1 (geen limbo), voor throws en rejections.** Elke laadstap uit het criterium is gedekt.
  - **buildStatic:** een sync throw wordt gevangen (V:204-205). Een eigen bitmap-rejection roept al `then()` aan (m1c-diff 1047), dus daar was nooit een limbo.
  - **Plate-waiters:** elk draait in een eigen try (V:132-134). Een waiter die throwt laat alleen zijn eigen zone vallen, via `fail` (V:207).
  - **Bitmap-, assembly- en manifeststappen:** verpakt in `guard` (V:171-173, 182, 192-196).
  - **Zone-teardown en abort:** `fail` en `abort` geven zones vrij binnen een try, dus `end()` en `cb(false)` draaien altijd (V:125, V:165-166).
  - **Globale stappen:** `settle` verpakt `settleSteps` (V:143-146). Het sprite-pad roept `failed` één keer aan (V:260-283, V:156).
  - **Aantal callbacks:** `abort` wordt begrensd door `S.aborted || S.ready` en `fail` door `finished`. Er is geen pad gevonden waarop de callback twee keer vuurt. De sprite-`lost`-vlag voorkomt ook dat een late bitmap `done` aanroept na `failed`.
- **Criterium 2, de caps.**
  - Het zijn module-consts met redenen (V:22-26).
  - Elke cap wordt gecontroleerd vóór de lijst wordt doorlopen (V:38, 45, 55, 59, 67), dus een lijst boven de cap laat de zone in zijn geheel vallen.
  - `MASK_KINDS = ['lava']` (m1c-diff 367), dus "masks worden begrensd door pools" klopt. De test `m.kind === 'lava'` op V:43 is overbodig maar onschadelijk.
- **Criterium 3, draw-loop.**
  - **Allocaties:** geen van de genoemde allocaties of closures is over (V:294-311, 328-339, 364-452).
  - **Volgorde en klok:** elke stap draait nog steeds over alle zones vóór de volgende, in v7c-volgorde, op dezelfde klokken (`fr.t`, `fr.mt`).
  - **Aliasing:** `active` is gedeclareerd als `[]` (m1c-diff 409). `Z.evs` bestaat bij het aanmaken van de zone (m1c-diff 580). `c.run` is per event en `poses()` krijgt verse wrappers (V:458). Er wordt dus niets opnieuw betreden over zones of passes heen.
- **Criterium 4, lantern guard.** De export-check draait vóór de aanroep (V:93-99). Elke uitkomst behalve pending is definitief en logt één keer. Het bewijs van `ok` op een niet-gereduceerd bord op desktop en phone is geaccepteerd.
- **Criterium 5, zoneReach.** De geometrie op V:234-238 klopt: beide zijden gebruiken `min(0, dxMin)` en `max(0, dxMax)`, de bovenkant gebruikt `riseMax` en de onderkant de ring. `SPARK_R = 5.6` is vóór gebruik gedefinieerd (m1c-diff 297) en de gemeten extents dekken het.
- **Criterium 6, zone 1 en de default-URL.** Verplaatste waarden zijn ongewijzigd. `BUBBLE_REACH_PAD_PX` is nog 11 (alleen witruimte verschoof, V:21 naar V:30). De event-box-regel laat het echte manifest van zone 1 door.

## Waar de primaire pass zichzelf langs heen praatte
1. **Acceptatieregel 2 werd gehaald terwijl het eigen verdict twee header/code-mismatches als B2 noemt** (m-2 en m-3). De regel zegt dat de header met de code overeenkomt. Zie MINOR 1.
2. **"Fails closed naar het oude bord" is alleen met state aangetoond.** i-6 laat zien dat 10 van 14 fail-closed pixelrijen afwijken van het oude bord. Dat is terzijde gelegd met "reproduceert op de v7c-control". Dat is een regressie-oordeel, terwijl het criterium het oude bord zelf noemt. Zie MINOR 2.
3. **Criterium 3 is beoordeeld tegen v7c, maar de baseline is v6.** De v6-bytetelling staat als MISSING, toch is as 4 PASS. Zie INFO 3.

## BEVINDINGEN

### MINOR 1: header en comments komen op drie plekken niet overeen met de code (acceptatieregel 2)
a. **V:10-11 en V:142-143 beweren meer dan de code doet.**
   - V:10-11: "No load step can leave the env neither ready nor failed."
   - V:142-143: "a sprite bitmap that never lands".
   - De code dekt alleen throws en rejections. Een promise die nooit settelt, een hangende XHR of een plate die nooit laadt laat de env nog steeds noch ready noch failed. De 9 info-rijen van de verifier laten dit zien, net als op v7c.
   - Fix: herformuleer beide naar "throws en rejections". Hangs gaan naar B2.
b. **V:13, V:54 en V:225 lezen als een onvoorwaardelijke "event ligt in zijn zone-box"-check.**
   - Met een manifest-`box` werkt het (V:54).
   - Zonder `box` leidt `zoneBox` de box af uit de events zelf (verifier m-3), dus de check kan niet falen.
   - V:225 is in beide gevallen dood. Met een box herhaalt het V:54. Zonder box is het circulair.
   - Fix: schrijf "wanneer het manifest een `box` heeft" in de header en bij V:54. Herformuleer V:225 naar "overbodig t.o.v. validatie, leeg zonder box". V:225 verwijderen mag ook, maar dan moeten de box-rijen opnieuw draaien.
c. **V:9-12 zegt "every list a manifest can carry has a length cap".**
   - Voor de genoemde lijsten klopt het. De masks-claim houdt stand (`MASK_KINDS = ['lava']`).
   - De claim "every list" is bewezen door opsomming, dezelfde methode die de onjuiste v7c-zin opleverde.
   - Fix: noem de lijsten en laat "every" vallen, of voeg een eenregelige opsomming toe van de array-paden in `zone1/manifest.json` en de validator, elk begrensd of van vaste lengte.
   - Voeg ook toe: "(zones.json, de meegeleverde index, is niet begrensd)".

Niets hiervan verandert gedrag. Elke fix is alleen een comment, behalve het optionele verwijderen van V:225.

### MINOR 2: "fails closed naar het oude bord" heeft alleen state-bewijs (V:128, V:145, V:156)
- Van de 14 fail-closed pixelrijen wijken er 10 af van het oude bord bij de eerste repaint. De verifier mat 108.990 px, max level 29, alleen bij pin 1.
- Het mechanisme is niet benoemd. Het reproduceert op de v7c-control zonder enige callback, dus cb(false) is de oorzaak niet. Akkoord dat het geen v7d-regressie is.
- Maar de acceptatiezin noemt het oude bord. Wat bewezen is, is "mode=old, cbs=[false]", niet "ziet eruit als het oude bord".
- B2, met een genoemde eigenaar. De gok van de verifier is één `needPaint()` in `abort` forceren. Formuleer de PASS tot dan als state-bewijs.

### INFO
1. **Een geplande fix voor i-2 zou limbo heropenen (V:136, plus de loader-`try { cb(...) } catch { cb(e) }` die de verifier noemt).**
   - De `zones.json`-index-callback heeft geen guard. Nu eindigt een throw daarin, of in een synchrone `loadZone`-start, alleen in `abort` doordat `loadJSON` de callback een tweede keer met de fout aanroept.
   - De verifier stelt voor i-2 voor "eerst parsen, cb buiten de try aanroepen". Als dat landt zonder guard of try op de index-callback, wordt zo'n throw uncaught en is de env weer noch ready noch failed. Doe de twee samen in B2.
2. **zoneReach-pads kopiëren literals uit de draw-code zonder guard in de repo, en twee ervan mengen eenheden (V:27-29, V:236-237).**
   - De literals zijn 1.2, 3.75, 1.4, 44, 2.4 en 0.7. De enige controle is een recording-tool buiten de repo. Een latere aanpassing van `drawSparks` of `drawE1Back` krimpt de dekking stilzwijgend. F3 kreeg voor dezelfde soort kopie wel een runtime-zelfcheck.
   - "1 px of the 0.8 canvas-px minimum stroke" en "1 px anti-alias" zijn hoeveelheden in canvas-pixels. In plate-px zijn ze 0.4/s en 1/s, dus de pad is te kort met (0.4/s - 1) + (1/s - 1) onder s = 0.4. Bij s = 0.13 (voorbeeld; de diff geeft de phone-schaal niet) is dat ongeveer 8.8, tegen een gemeten minimale speling van 9.71.
   - Zone 1 is niet geraakt: de reach is 87 en de floors zijn 160 en 640. Het speelt alleen bij een zone met reach boven ongeveer 150.
   - B2: deel de consts tussen draw-code en zoneReach, en meet de speling op de phone-schaal.
3. **Criterium 3 is gesloten zoals M1c MINOR 2 het schreef (de genoemde allocaties zijn weg).**
   - "Geen nieuwe allocaties ten opzichte van v6" is niet gemeten. Alleen v7d tegen v7c is gemeten, met 11,8 KB per frame tegen 13,3 KB.
   - De resterende 11,8 KB wordt toegeschreven aan "gemeenschappelijk render-pad-werk" zonder uitsplitsing. Een v6-telling op paginaniveau zou het beslechten.
4. **De pending lantern guard draait nog elke frame, en een vastgelopen pending is stil.**
   - V:78-80 zegt dat de retry per frame "one boolean test" is. Dat geldt pas na een definitieve uitkomst. Zolang het bord bij het laden gereduceerd is, draait V:319 de hele guard elke frame: een typeof, een isNum en een `B.lanternAlpha(0,0)`-aanroep, zonder allocatie. Een gebruiker met reduced motion blijft de hele sessie in die toestand.
   - Als boardxl ooit de ademfase wijzigt zodat de probe op een niet-gereduceerd bord gelijk is aan het gemiddelde, blijft de guard voor altijd pending zonder log. Corrigeer de comment nu (het is een comment). Het stille pending-geval is B2.
5. **`manageZones` leegt `active` nu vóór de loop (V:299), dus de faalvorm is veranderd.**
   - Een throw uit `buildCache` of `evictZone` midden in de loop laat een afgekapte `active` achter voor drawMid en drawFront. In v7c bleef de volledige lijst van het vorige frame staan.
   - Draw-time canvasfalen (getContext null onder geheugendruk) is in beide versies onbewaakt. Het hoort bij het open phone-budgetbesluit.
6. **Een sprite-bitmap die oplost na een synchrone throw wordt nooit gesloten.**
   - Als een sync throw `lost` ongezet laat, schrijven later oplossende sprite-bitmaps nog steeds `S.sprites` en roepen `addSurface` aan na de abort (V:263-272). Dit is i-4 van de verifier en hetzelfde kleine lek.
   - `put` dupliceert ook het succespad van `bmpOf` ("the same order as bmpOf"). Twee kopieën moeten gelijk blijven.

## Eerdere bevindingen

| Bevinding | Status | Hunks |
|---|---|---|
| M1c second opinion, MAJOR 1 (limbo) | GESLOTEN voor throws en rejections. DOORGEDRAGEN voor hangs (MINOR 1a). | V:93-99, 125, 128, 132-134, 143-146, 156, 165-166, 171-173, 182, 192-207, 260-283 |
| MINOR 2 (allocaties per frame) | GESLOTEN zoals geschreven. v6-baseline niet gemeten (INFO 3). | V:247-249, 294-311, 326-339, 353-356, 364-452 |
| MINOR 3 (header claimt dat elke lijst begrensd is) | GESLOTEN voor de vijf genoemde lijsten. De header claimt opnieuw "every list" (MINOR 1c). | V:22-26, 38, 45, 55, 59, 67 |
| MINOR 4 (lantern guard blijft in pending) | GESLOTEN met bewijs: `ok` op desktop en phone, probe 0,05 tegen een gemiddelde van 0,10. Stil pending is INFO 4. | V:91-114, 319 |
| MINOR 5 (zoneReach telt het event te laag) | GESLOTEN voor het event zoals getekend. De box-check is alleen echt met een manifest-`box` (MINOR 1b). Literal-koppeling is INFO 2. | V:27-29, 54, 225, 234-238 |
| Verotty m-1 (flash spots onbegrensd) | GESLOTEN | V:24, 67 |
| Verotty m-2 (cleanPatches, flowExclude onbegrensd) | GESLOTEN. `sigs` en `reactsWith` zijn ook begrensd. | V:22-23, 26, 38, 45, 55, 59 |

## Oordeel over de drie nieuwe minors van de verifier
- **m-1, MAX_ZONES: B2.**
  - De index wordt met de build meegeleverd en het falen is begrensd en fail-closed.
  - Dimensioneer de cap op het totaal aantal events, niet alleen op zones. MAX_EVENTS is 12 per zone, maar de planner-kosten die het noemt (ongeveer E^2.2, 224 ms bij 16 events, 857 ms bij 32) gelden over alle geplande events. N zones geven tot 12 x N events.
  - Voeg nu "(zones.json is niet begrensd)" aan de header toe (MINOR 1c).
- **m-2, hang of header-formulering: nu herformuleren, watchdog in B2.**
  - De herformulering is MINOR 1a en is alleen een comment.
  - De watchdog heeft een afgeleide timeout nodig. Hij kan een trage maar gezonde phone-load afbreken, en een late ready na een abort moet een no-op blijven.
- **m-3, lege event-box-check: nu de comment fixen, `box` verplicht maken in B2.**
  - De comment-fix is MINOR 1b.
  - `box` verplicht maken kost niets zolang het manifest van zone 2 nog niet bestaat.

## Aanbeveling
Eerst fixen, daarna M1 committen. De fixes zijn alleen comments: herformuleer V:10-11, V:13, V:54, V:78-80, V:142-143 en V:225, en maak de claim "every list" waar of smaller. Er is geen gate-herrun nodig.

Controleer opnieuw:
- `node --check` slaagt.
- Het nieuwe bestand zonder comments is identiek aan bec92b17.
- De `?env=new`-pagina laadt nog, als smoke-check.

Zet MINOR 2 en INFO 1, 2, 3, 4, 5 en 6 op de B2-lijst.
