# SKINS — de huid van de cast, klaar om om een Blender-model te wikkelen

Gemaakt 2026-09-05 (`tools/fal-turnaround.py` → `tools/build-skins.py`). Hoort bij
`..\..\docs\BLENDER-3D-BRIEF.md` (lees die eerst: contract, camera, licht, rig).
Absolute map: `C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man\assets\skins\`

## Wat er per character in zit

```
<who>/
  front_approved_256.png   de CANON — de sprite die Tim goedkeurde (256 RGBA, frontaal, bordcamera)
  turnaround_raw_1024.png  de gegenereerde turnaround-rij (front · links · rug · rug) op chroma-groen
  views/
    front_native.png  front_512.png     gekeyd, transparant
    left_native.png   left_512.png
    back_native.png   back_512.png
    right_native.png  right_512.png     = spiegel van left (zie hieronder)
  views_contact.png        canon + de vier views naast elkaar op donker (om identiteit te checken)
  material_card.png        de vlakke kleuren + emissie-hex, als swatch-kaart
  material.json            dezelfde waarden machine-leesbaar + roughness/specular/emission_strength
```
`ghost/` heeft daarbij `front_{cyaan,violet,pink,white}_256.png`: één mesh, vier materialen.

## Hoe je dit om het model wikkelt

Deze characters hebben **géén image-texture nodig** — het register (STYLE-FORMULA) is vlakke
kleur + geschilderde gradiënt + zachte AO + emissie met bloom. De bedoelde werkwijze:

1. **Materialen uit `material.json`** — elk onderdeel (mantel, gezichtsholte, visor, ogen, zoom) een
   Principled BSDF in de opgegeven hex, roughness/specular uit het bestand, emissie op de
   `*_emissive`-kleur met de opgegeven strength. Gradiënt lichter boven / dustier onder via een
   Color Ramp op object-Z. Dat IS de skin.
2. **De views als projectie-/vormreferentie** — zet `views/front_512.png`, `left_512.png`,
   `back_512.png` als Reference/Background-images in front/left/back (let op: ze zijn vanuit de
   bordcamera ~60° van boven, niet orthografisch op ooghoogte, dus gebruik ze voor silhouet en
   verdeling van plooien, niet als exacte ortho-blauwdruk). Wil je tóch texture-projectie:
   Texture Paint → *Image from View* / *Project from View* met front_512 vanuit een camera op 60°,
   daarna de naden met de vlakke kleur bijwerken.
3. **Identiteit checken** tegen `front_approved_256.png` op 40 px (thief) / 45 px (warden):
   kap, visor-glimlach, mantelbasis, één accent moeten overleven.

## Wat je moet weten over deze views (eerlijk)

- De generator gaf bij alle drie als vierde view een tweede RUG in plaats van rechts-profiel.
  `right_*` is daarom de **spiegel van left**. Het bordlicht komt van onder, dus spiegelen is
  symmetrisch; de engine doet hetzelfde (R = mirror L).
- **Thief, profiel:** er zit een klein ovaal "mouw-knobbeltje" op de zijkant van de mantel. Dat is
  drift — de thief heeft GEEN armen. Niet modelleren.
- **Ghost:** de rug/zijkanten zijn iets grijzer dan de goedgekeurde cyaan. De `material.json`-hex
  (`#60a0a0` mid / `#408080` schaduw) is leidend, niet de pixelkleur van de view.
- Native resolutie van een view is ~200–300 px (uit een 1024-rij); de `_512` is een Lanczos-upscale.
  Voor vorm en verdeling ruim genoeg; voor een echte texture-atlas niet (zie hieronder).

## PASSEN DE SKINS NIET? — dit is het formaat dat wij dan aanleveren

De Claude-app kan niet bij fal.ai; Claude Code (deze kant) wel. Zeg precies WAT niet past en in
welk van deze drie formaten je het wilt; wij genereren het en zetten het in deze map:

**A · Ortho-turnaround op hogere resolutie (voor blueprint-modelleren)**
- één PNG per view: `front`, `left`, `back`, `right` (en `top` als je wilt)
- 1024×1024 per view, character gecentreerd op ~70 % van de hoogte, zelfde schaal in elke view,
  zelfde ooglijn-hoogte
- camera: geef aan `ortho op ooghoogte` OF `bordcamera 60°` (default: bordcamera, want dat is wat
  de game laat zien)
- neutraal licht (of het bordlicht), chroma-groen `#00FF00` of al gekeyd RGBA — zeg welke
- kosten: ~$0,04 per view (nano-banana/edit) of ~$0,1 op seedream 2048

**B · Texture-atlas op jouw UV-layout (voor echte texture-wrap)**
- jij exporteert uit Blender: `UV > Export UV Layout` als PNG (2048×2048, met de eilanden
  gelabeld: hood / cloak / face / visor / base) + één render van het ongetextureerde model vanuit
  de bordcamera
- wij schilderen de atlas op die layout (img2img met de canon als stijlreferentie) en leveren
  `<who>_albedo_2048.png` + `<who>_emissive_2048.png` (visor/ogen/zoom apart, zwart = uit)
- NB: dit is de dure, minst voorspelbare route en in dit register meestal onnodig — vlakke
  materialen (hierboven) zijn het doel. Vraag dit alleen als de vlakke route zichtbaar tekortschiet.

**C · Een startmesh uit fal image-to-3D (als het modelleren zelf de bottleneck is)**
- wij draaien `fal-ai/trellis-2` of `fal-ai/hunyuan-3d/v3.1/pro/image-to-3d` op de canon-sprite en
  leveren `<who>_base.glb` in deze map (met de generator-texture; gooi die weg en gebruik de
  materialen uit `material.json`)
- jij doet retopo/decimate, plooien, rig

Leg de vraag in `docs/BLENDER-3D-BRIEF.md` §8 of gewoon in de chat: "skins passen niet: formaat A,
views front+left+back, 1024, bordcamera, gekeyd" is genoeg.

## Wat hier NIET in zit, en waarom
- Geen sprite-sheets: die maakt de Blender-render zelf (BRIEF §6).
- Geen bord-textures: het bord is een plaat, geen mesh (`characterpacman\board-plate-XL.png`).
- Geen oude swoob-plates: die identiteit is gepensioneerd (BRIEF §2.4).
