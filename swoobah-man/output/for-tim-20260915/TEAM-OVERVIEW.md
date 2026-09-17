# SWOOBAH MAN — werkbord voor het team
Stand 15 september 2026, avond. Bron van waarheid: swoobah-man/HANDOFF.md + docs/S47-ALIVE-BRIEF.md.

## In één alinea
De engine en het bord zijn af en speelbaar, de hele cast staat in het spel. Wat nu loopt is één ding:
de performance-patch (S45) groen krijgen. Daarna begint de "maak het echt levend"-opdracht (S47).
Alles van S47 wacht daarop. Dat is Tim's regel: bakken vóór S45 groen is weggegooid werk.

## De volgorde
1. S45  performance            LOOPT (ronde 13, achtste bouwpoging)
2. S47 C  levende mat          WACHT op S45
3. S47 B  licht en cohesie     KEUZE TIM (B0), daarna na C
4. S47 A  cast-motion          WACHT op C en B

## Per taak
S45 — perf-patch (s41 display-cache, eviction-klok, resident touch)
  Gesloten: pixelwet (cache = direct tekenen, 0 verschil op elke cel), s38 byte-gepind, decode-retry,
  rim-bake, cache 5 MB records.
  Open: de lazy cell-fills landen nog in de paint → P95 +3 ms desktop-4x, +5,6 ms phone-4x t.o.v. HEAD.
  Ronde 12: FAIL, beide verifiers (opus + fable) eens. Ronde 13 loopt op opus.
  Blokkeert op: niets van Tim. Na groen: één commit, s41-referentie opnieuw opnemen.

S46 — cast-idle naar referentiekwaliteit
  Cyan idle GOEDGEKEURD, matte GOEDGEKEURD. Rest opgegaan in S47 track A.

S47 C — de levende mat
  Lava-vonken, lava-ademhaling, shimmer, korst-rand, motion-sickness-wet, nieuwe gate _qa-alive-mat.mjs.
  Geen particle-laag (embers en haze eerder afgekeurd). Alleen de brief bestaat, nul gebouwd.

S47 B — art-cohesie, wie draagt het licht
  Gemeten gat: de referentie geeft de looproute het licht (3,8x de muur), wij geven de lava het licht
  (15x de vloer). Cast-vs-ondergrond 1,36:1 tegen 2,78:1 in de referentie.
  B0-vergelijking wordt nu gerenderd: NU | (i) lane donker, cast lichter | (ii) lane draagt het licht.
  Komt in output/for-tim-20260915/b0/B0.html.

S47 A — cast-motion op Mario Party-niveau
  Op het cyan-recept, matte plates, volgorde violet → pink → white → thief → warden.
  rigotty + gateotty op opus, engine-crossfade 100–150 ms. Niet gestart.

Pellets — KLAAR, LOCKED
  Dots zweven op hun vakje en verdwijnen als de thief eroverheen gaat. Geen pickup-animatie,
  geen magneet, geen trail. Alleen bewaken via de play-gate.

## Beslissingen van Tim vandaag
- Cyan idle is goed (de motion; de rest komt later).
- Matte is goed: de S43-gloss is weg, elke figuur krijgt de matte-behandeling.
- Pellets locked.
- s41 12-frame delta goedgekeurd: de nieuwe tekening van de twee spoken (scherper, dunnere warmere rand,
  1 px naar rechts) wordt de referentie zodra S45 landt.
- Fleet herverdeeld: Astra draagt het technische werk, Luna het mechanische. Alle acht QA-gates naar haiku,
  bouwwerk naar sonnet, opus schaars voor geld/RNG/rigging/verificatie. Validator groen in native/mix/fleet.

## Nog open voor Tim
- B0: wie draagt het licht op de mat. Nodig voor track B, niet voor C.
- Pass-criterium S45 bij de commit: de oude regel "hoogstens 1 herbouw per seconde" meet na ronde 12 het
  verkeerde ding (een herbouw is nu bijna gratis). De verifier vervangt hem door: geen leeswerk naar de CPU,
  geen PNG-exports, en P95 desktop-4x + phone-4x niet slechter dan nu. We gaan door op die opvolgers.

## Staande wetten die elke track moet houden
- s38 byte-gepind: de huidige cast tekent byte-identiek, wat we ook aan de nieuwe cast doen.
- Cache = direct: gecachte en direct getekende sprite verschillen 0 pixels (_probe-dispagree.mjs + 4 controls).
- Geen particle-laag: vaste, geauthorde one-shots (≤ 3 zichtbaar); geen embers, haze, twinkle-dots.
- Geen motion sickness: het bord staat 92–95 % van de tijd stil in rust (Mario Party-referentie).
- Frame-budget: P95 ≤ 16,7 ms op desktop-4x en phone-4x, gemeten op een stille machine.
- Dubbele verificatie: elke bouwronde verotty op opus + fable diff-only. Onenigheid gaat naar Tim.

## Wie doet wat
- Orchestrator (sessiemodel): plant, briefs, integreert, commit. Codeert niet in bulk.
- Bouwer S45: codotty op opus, geëscaleerd omdat de klasse zeven rondes weerstond.
- Verificatie: verotty op opus (eigen instrument, eigen renders) + second-opinion op fable (alleen de diff).
- Track A straks: rigotty + gateotty op opus; artotty / autisk / jesse gepind op Claude voor de oordelen.
- Track B straks: game-art-director + color-palette-curator (gepind) schrijven de palet-delta;
  swoobz-cohesion-gate keurt.

Bewijs per ronde: output/perf-s45-20260913/verify-r<N>/VERDICT.md. Previews: output/for-tim-20260915/.
