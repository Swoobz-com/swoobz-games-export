# Spine-licentie audit — SWOOB KENO cannon-rig (S9)

Dit is GEEN juridisch advies. Research op publieke Esoteric Software-pagina's, gelezen
2026-09-24. Bij twijfel: vraag het rechtstreeks aan Esoteric Software voordat je hierop
een bedrijfsbeslissing baseert.

## Conclusie (eerst)

- **Minimaal benodigde editie: Spine Essential.** De vier gevonden rigs gebruiken alleen
  bones, slots, region-attachments, blend modes en user-events — geen Professional-only
  feature (mesh, weighted mesh, IK/transform/path/physics-constraint, clipping). Zie
  feature-audit hieronder voor regelnummers.
- **Licentie-conclusie:** iedereen die meewerkt aan het integreren van de Spine Runtime in
  dit product — ook wie alleen de geëxporteerde JSON/atlas verwerkt of de export-pipeline
  draait, niet alleen wie de Editor-GUI opent — moet volgens de Spine Runtimes License
  Agreement zelf een geldige Spine Editor-licentie hebben [1][2]. Spelers/eindgebruikers
  hebben zelf niets nodig (afgeleid: geen bron noemt een plicht voor spelers) [1][2][4].
- **Kostenrange:** $69–$99/seat (Essential) tot $379–$449/seat (Professional), oplopend
  naar $2.499 basis + $379/gebruiker/jaar (Enterprise) zodra de bedrijfsomzet boven
  $500.000/jaar komt [3].

## Editie-tabel (bron: spine-purchase, gelezen 2026-09-24 [3])

| Editie | Prijs | Per-seat/bedrijf | Omzetgrens | Mesh/weighted mesh | IK/transform/path/physics | Clipping | Skins/audio |
|---|---|---|---|---|---|---|---|
| Essential | $69 (v. $99) | per seat | geen | nee | nee | nee | ja |
| Professional | $379 (v. $449) | per seat | geen | ja | ja | ja | ja |
| Enterprise | $2.499 + $379/gebr./jr | per seat, jaarlijks | verplicht ≥ $500.000 jaaromzet (incl. VC-financiering) | ja | ja | ja | ja |
| Education | $850–$2.900 (10/25/50 pc) | per instelling | n.v.t. (alleen erkende scholen) | — | — | — | — |

Let op: deze tabel komt uit een geautomatiseerde pagina-samenvatting, niet letterlijk
gekopieerd. **Markeer als "afgeleid"** — verifieer prijzen/features zelf op [3] voor
inkoop; prijzen kunnen wijzigen.

## Wie heeft een seat nodig?

Spine Runtimes License Agreement, letterlijk (vendored + pagina [2]):

> "it is permitted to integrate the Spine Runtimes into software ... provided that each
> user of the Products must obtain their own Spine Editor license"

De Spine Editor License Agreement §2 werkt dit uit: elke ontwikkelaar die de Runtimes
integreert of afgeleide werken maakt, moet op het moment van integratie een geldige
licentie hebben; ook wie een SDK/toolkit bouwt die de Runtimes bevat — "each user of such
an SDK ... must obtain a Spine Editor license" [1]. Dus niet beperkt tot wie de Editor-GUI
opent, maar iedereen die met de Spine-data/runtime-integratie werkt.

**Onzeker:** of de Spine CLI in een geautomatiseerde/headless export-pipeline
(`spine_cli_export`, hier in gebruik) onder een normale seat valt. De CLI-docs noemen
geen licentievoorwaarden [4]; de algemene regel [1][2] dekt dit vermoedelijk, maar dat
staat nergens letterlijk. **Actie voor de eigenaar: navragen bij Esoteric Software.**

## Feature-audit van de rig (grep, niet gedumpt)

Alle vier in `art/r3/rig/v2/`.

- **Bones/slots:** `cannon_bl.json:13` (bones), `:58` (slots) — 7 bones/8 slots in
  `cannon_bl.json`/`cannon_br.json`, 8 bones/8 slots in `cannon_phone.json`;
  `impact.json`: 4 bones/5 slots.
- **Attachments:** uitsluitend type `region` (geen `"type": "mesh"` in de set), bv.
  `cannon_bl.json:123` (`basepatch_bl`), `:135` (`shadow_bl`), `:147` (`carriage_bl`),
  `:159` (`barrel_bl`), `:171` (`occluder_bl`). Geen mesh/weighted mesh/linked mesh.
- **Blend modes:** `cannon_bl.json:63,69,75,81,87,93,99,104` — allemaal `normal`.
  `impact.json:62` heeft één `additive`-slot (enige afwijking).
- **Constraints:** geen `ik`/`transform`/`path`/`physics`-secties met inhoud in geen van
  de vier bestanden (bevestigd via JSON-parse).
- **Clipping:** afwezig (geen `"type": "clipping"`).
- **Skins:** precies 1 skin (`default`) per bestand, bv. `cannon_bl.json:107`.
- **Events:** custom event `shot`, gedefinieerd `cannon_bl.json:704-706`, getriggerd in
  `fire` (`:370-373`), `fire_turbo` (`:484-487`), `fire_reduced` (`:554-557`).
  `impact.json` heeft geen events.
- **Animaties:** `idle, fire, fire_turbo, fire_reduced, muzzle_a, muzzle_b`
  (`cannon_bl.json:236` e.v.); `impact.json`: `hit, splash`.

**Audit-conclusie:** eenvoudige region-attachment-rig zonder Professional-features →
**Spine Essential voldoende**, mits events/blend-modes (niet expliciet in de gevonden
Essential/Professional-tabel) inderdaad in Essential zitten — **afgeleid**, niet
letterlijk bevestigd; kort navragen bij Esoteric als zekerheid nodig is.

## Vendored LICENSE (kern-clausule)

Uit `vendor/spine-canvas-4.3.13/LICENSE:11-15` (Spine Runtimes License Agreement,
laatst bijgewerkt 5 april 2025):

> "it is permitted to integrate the Spine Runtimes into software or otherwise create
> derivative works of the Spine Runtimes (collectively, 'Products'), provided that each
> user of the Products must obtain their own Spine Editor license and redistribution of
> the Products in any form must include this license and copyright notice."

## Alternatief: geen Spine runtime

De cannon heeft 6 clips: `idle, fire, fire_turbo, fire_reduced, muzzle_a, muzzle_b`
(`preview-s8/rig.js:9`). Twee realistische vervangingen:

1. **Pre-rendered sprite-strips** (PNG-sequence per clip, canvas `drawImage`). Effort:
   laag-middel. Geheugen: ruw geschat enkele MB tot ~10-20 MB PNG (of ~2-5 MB als
   WebP/atlas) voor 6 korte clips × 3 varianten + impact — **afgeleide schatting, geen
   meting**.
2. **Klein canvas/CSS-transform rig** (eigen bone-tree, alleen translate/rotate/scale op
   region-plaatjes — wat deze rig nu al doet, zonder Spine-runtime/Editor-workflow).
   Effort: middel-hoog (bone-hiërarchie + keyframes zelf bouwen; geen mesh/constraint
   nodig, want de rig gebruikt die toch niet). Geheugen: laag, vergelijkbaar met nu.

Optie 2 ligt dicht bij de huidige rig (alleen region-attachments) en is vermoedelijk het
makkelijkst 1-op-1 te vervangen zonder visueel verlies. Niet gebouwd — alleen geschetst.

## Bronnen (gelezen 2026-09-24)

1. [Spine Editor License Agreement](https://esotericsoftware.com/spine-editor-license) — Esoteric Software LLC
2. [Spine Runtimes License Agreement](http://us.esotericsoftware.com/spine-runtimes-license) — Esoteric Software LLC (vendored kopie `vendor/spine-canvas-4.3.13/LICENSE`, bijgewerkt 5 april 2025)
3. [Spine: Purchase Spine](https://esotericsoftware.com/spine-purchase) — editie/prijs/omzetgrens; zelf verifiëren voor inkoop
4. [Command line interface - Spine User Guide](http://en.esotericsoftware.com/spine-command-line-interface) — geen expliciete licentieclausule voor headless/CLI gevonden
