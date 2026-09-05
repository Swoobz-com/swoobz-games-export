# BLENDER 3D BRIEF — de cast van SWOOBAH MAN als gerigde 3D-modellen

Geschreven 2026-09-05 door de orchestrator (Claude Code, Fable 5.1) voor een **Claude-app sessie met
Blender MCP**. Dit document is zelfstandig leesbaar: alle paden zijn absoluut, alle prompts staan
erin of zijn per bestand aangewezen. Lees eerst §0 (het antwoord op Tims vraag), dan §1 (wat de game
van een character verwacht — dit is het contract), dan per character §3.

Projectmap: `C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man\`
(hieronder afgekort als `<SM>\`). Wettekst voor alle art op dit bord:
`<SM>\docs\STYLE-FORMULA.md`. Volledige geschiedenis: `<SM>\HANDOFF.md` (blok 🟥 SESSION 31 CLOSE).

---

## 0 · Helpt Blender (riggen / 3D-model) hier? — JA, en waarom

**UPDATE 2026-09-05 (nacht): GEDAAN vanuit Claude Code.** De cast is gebouwd (HANDOFF 🟩 SESSION 32): `tools/blender-mcp.py` praat rechtstreeks met de Blender-MCP-socket (127.0.0.1:9876), `tools/blender-glb-cast.py` maakt de fal-trellis-meshes van de goedgekeurde sprites game-ready, `tools/blender-cast.py` rendert headless naar de sheets, de thief zit in de game (13/13 camera-gate). De rest van dit document blijft de referentie voor contract, refs en materialen.

De cast is beslist (Tim, 2026-09-04): **hero = THE LITTLE THIEF · Buster = THE OBSIDIAN WARDEN ·
vier ghosts (monsters) = template v4**. Van elk bestaat precies ÉÉN goedgekeurde stilstaande
sprite, frontaal, 256×256 RGBA. De game heeft per character VIER kijkrichtingen nodig (U/D/L/R)
en per richting een 30-frame zweef-loop. Tot nu toe werd dat gemaakt met fal.ai: per richting een
apart beeld (nano-banana/edit) en per richting een i2v-clip (Kling 2.1 pro, ≈ $0,50 per clip), dan
keyen, slicen, sheets bouwen. Dat werkte, maar met drie bekende pijnpunten:

1. **Identiteit drijft per richting** — elke view is een nieuwe generatie; de kap, de visor, de
   basis komen niet gegarandeerd gelijk terug.
2. **De loop moet exact sluiten** (frame 30 == frame 0), wat alleen lukt met de tail-image-truc en
   soms een tweede poging kost.
3. **Elke aanpassing is opnieuw betalen** — een andere bob, een kleur, een grotere warden = alles
   opnieuw genereren.

Een 3D-model met een minimale rig lost alle drie op: één mesh, camera vast op Tims hoek, vier
richtingen = het model draaien, de loop = keyframes die per definitie sluiten, her-renderen is
gratis. De ghosts en de warden komen dan in dezelfde pipeline mee (die hebben nu nog helemaal geen
richtingen). Dat is de aanbeveling: **doe het in Blender.**

Het risico, en het enige echte: **het render-register.** Het bord is "stylised hand-painted 3D":
mat, zachte AO, geschilderde gradiënten, geen micro-textuur, geen specular, bloom op emissie,
koud zwak keylicht van linksboven, dominant warm licht van ONDER. Een Blender-render die er als
een glanzend vinyl-speeltje of als een clean CG-render uitziet is off-register (template v3 werd
precies daarop afgekeurd). Eevee met matte materialen, een warm arealight onder het character,
bloom aan, en een lichte painterly-softening haalt dit. De test is dezelfde als voor elke kandidaat
(§7) — en Tims oog op het bord.

Wat een 3D-route NIET verandert: het sprite-sheet-contract van de engine (§1). De engine tekent
sheets, geen meshes. Blender levert dus frames die in dezelfde sheets terechtkomen.

---

## 1 · HET CONTRACT — wat de game van een character verwacht

Bron van waarheid: `<SM>\js\xlplay.js` (constanten `PLAYER_ART_*`, regels ~206–314) en het
voorbeeld-manifest `<SM>\assets\player\manifest.json`.

| item | waarde | opmerking |
|---|---|---|
| per character | 4 sheets: `walk_U.png` `walk_D.png` `walk_L.png` `walk_R.png` | U = weg van camera (rug), D = naar camera (gezicht), L/R = profiel |
| sheet-grid | 6 kolommen × 5 rijen = **30 frames** | `PLAYER_ART_COLS 6`, `PLAYER_ART_FRAMES 30` |
| frame-box | **256×256 px**, RGBA, transparant | `PLAYER_ART_BOX 256` |
| fit | max(breedte, hoogte) van de GEMEENSCHAPPELIJKE bbox van alle 30 frames = **221 px** | één bbox per richting, zodat de bob echt is en de sprite nooit per frame hercentreert |
| afspeelsnelheid | **24 fps**, 30 frames = 1,25 s loop | `PLAYER_ART_FPS 24`; frame = `floor(clockMs/1000·24) % 30` tijdens lopen, frame 0 geparkeerd |
| loop | frame 30 → frame 0 naadloos; **frame 0 = de rustpose** (want geparkeerd = frame 0 bevroren) | |
| R | horizontale spiegel van L (het licht komt van onder, dus symmetrisch) | `build-sheets.py` doet dit zelf als je geen R geeft |
| wat NIET in de frames | geen schaduw, geen grondgloed, geen vloer — de engine tekent zelf een contactschaduw (`0.62/0.26` cel, 0.30 cel ONDER het vakje) | een gebakken gloed-plas wordt als los alpha-component weggegooid |
| tekengrootte | het 256-box wordt `2 × 0.91` vakjes breed getekend (`PLAYER_ART_RADIUS_CELLS 0.91`), zweeft `0.22` vakje boven zijn vakje, engine-bob `0.09·r` op `2.6 Hz` | de bob in de frames mag klein zijn (de lava-bal had 7 px op 256); de engine bobt er nog overheen. Of: zet de engine-bob later op 0 en doe alle bob in de frames — Tims smoothness-keuze (A–E) staat nog open |
| op scherm | een character is **26–38 px** hoog op mobiel — er overleven 3–4 vormen: lichaam, kap, visor, één accent | detail als VORMEN, niet als textuur |
| warden | `HUNTER_RADIUS_CELLS 0.78` is de hit-radius; er komt een `HUNTER_ART_RADIUS_CELLS ≈ 1.0` zodat hij zichtbaar groter is dan de thief | zelfde sheet-formaat |
| ghosts | hebben NOG GEEN entity in de engine; ze VLIEGEN (Tims ruling S26). Sheets in hetzelfde formaat maken kan, inbouwen wacht op Tim | |

**Camera (Tims lock):** hoge hoek, frontaal, one-point perspectief, **~60° van boven**, camera ten
ZUIDEN van het bord. De bovenkant van het character is zichtbaar en het zuidgezicht; geen zijvlakken.
Voor de vier richtingen blijft de camera staan en draait het MODEL (0° / 90° / 180° / 270° om Z).
Kalibreer de hoek op het oog tegen de bordplaat-crops (§2) — de lava-bal-sheets in
`<SM>\assets\player-raw\` zijn de geaccepteerde referentie voor "hoeveel bovenkant zie je".

**Licht (STYLE-FORMULA §2):** zwak koel keylicht van linksboven; het dominante licht is een
**warme ember-gloed van onder en opzij**, met een zachte warme rim aan de onderkant; zachte bloom
op alles wat emissief is; lichte haze. Geen harde slagschaduwen.

**Wat de engine daarna nog doet:** elke sheet wordt bij laden één keer "gescreend" met
`PLAYER_ART_LIGHT '#8e9ab4'` op `PLAYER_ART_LIGHT_ALPHA 0.46`. Dat was voor de DONKERE lava-bal
(die was 1.18:1 op de lane, onder de 2.0-vloer). De thief is fel oranje — zet die alpha op 0 en
meet opnieuw. Het contrast-gate (annulus-inkt vs. bordsteen rgb(80,47,63) ≥ **2.0:1**) blijft staan;
`<SM>\tools\relight-sheets.py` meet dit in seconden vóór de 10-minuten gate.

---

## 2 · WAAR ALLES STAAT (absolute paden)

### 2.1 Het bord (het register waar alles tegen wordt gehouden)
- **Bordplaat, native 2752×1536:** `<SM>\characterpacman\board-plate-XL.png`
- Plaat-crops op 1:1 om het register te zien: `<SM>\output\template-v3\_plate-*.png`
- Blueprint / mapspec (vakjesgrid): `<SM>\characterpacman\board-blueprint-XL.png`, `<SM>\characterpacman\mapspec-xl-tim-40x22.json`, route `<SM>\characterpacman\route-xl-tim-57x29.json`
- Stijl-cijfers van de plaat: `python <SM>\output\cast-proc\_stylecompare.py "label=<keyed sprite>"`

### 2.1b DE SKINS-MAP — begin hier voor het model: `<SM>\assets\skins\` (lees `README-SKINS.md`)
Per character (`thief\`, `warden\`, `ghost\`): de canon-front, een gekeyde turnaround (front / left /
back / right, native + 512), een contact-sheet, `material_card.png` + `material.json` (de vlakke
kleuren, emissie-hex, roughness/specular). Rechts = spiegel van links. De README zegt ook precies in
welk formaat wij nieuwe skins aanleveren als deze niet om het model passen (ortho-turnaround /
UV-atlas / startmesh) — de Claude-app kan zelf niet bij fal, Claude Code wel.

### 2.2 De GOEDGEKEURDE sprites (dit zijn de modelreferenties — één per character, frontaal, 256 RGBA)
| character | rol | bestand | 96-px versie |
|---|---|---|---|
| **THE LITTLE THIEF** | speler (loopt) | `<SM>\output\template-v7\sprites\hero_thief.png` | — |
| **THE OBSIDIAN WARDEN** | Buster / hunter (loopt de lanes naar je toe) | `<SM>\output\template-v6\sprites\buster_warden.png` | `buster_warden_96.png` |
| ghost CYAN | monster (vliegt) | `<SM>\output\template-v4\sprites\mon_cyan.png` | `mon_cyan_96.png` |
| ghost VIOLET | monster | `<SM>\output\template-v4\sprites\mon_violet.png` | `mon_violet_96.png` |
| ghost PINK | monster | `<SM>\output\template-v4\sprites\mon_pink.png` | `mon_pink_96.png` |
| ghost WHITE | monster | `<SM>\output\template-v4\sprites\mon_white.png` | `mon_white_96.png` |

Op het bord, op gamegrootte (om te zien hoe ze samen lezen):
`<SM>\output\template-v4\TEMPLATE-V4.png`, `<SM>\output\template-v6\TEMPLATE-V6.png`,
`<SM>\output\template-v7\TEMPLATE-V7.png` (v7 heeft de `pair_strip`: elke hero naast de warden).
De ongekeyde sheets (met de andere, afgekeurde kandidaten) staan ernaast als `*-nb.png` / `*-rgba.png`.
Warden als "sibling"-stijlreferentie voor de thief: `<SM>\output\template-v7\ref-warden.jpg`.

### 2.3 Formaat-voorbeeld: de lava-bal (gepensioneerd als identiteit, geldig als FORMAAT)
- Gerenderde sheets zoals de engine ze speelt: `<SM>\assets\player\walk_{U,D,L,R}.png` + `manifest.json`
- Ongelichte originelen: `<SM>\assets\player-raw\`
- Het gerenderde resultaat in de echte game: `<SM>\output\player-art\walk.gif`, `desktop.png`, `stills-quad.png`
- De fal-loops waar die sheets uit kwamen (mp4 + gekeyde frames `fNNN-k.png`): `<SM>\output\fal\mapstyle{D,L,U}-klingpro-tail\`
- Vijf bewegingsrecepten (A huidig · B sheet 12 fps · C bevroren · D geen bob · E trage bob) uit de live engine: `<SM>\output\smooth\*.gif` — **Tim heeft nog niet gekozen**
- De engine-getekende cast van S30c (schaduw/lift/bob-grammatica als referentie): `<SM>\js\castdraw.js`, `<SM>\output\cast-proc\`

### 2.4 NIET gebruiken als identiteit
`<SM>\input\charcater\main_{F,B,L,R}.png` en `chaser_*.png` zijn Tims oorspronkelijke top-down
plates van de swoob (bruin, roze beanie, paarse bril) en de chaser. Die identiteit is voor deze game
**gepensioneerd** (Tim: "creëer een nieuwe stijl … het hoeft niet dezelfde stijl te zijn met
zonnebril"). Ze zijn alleen nog nuttig om te zien hoe Tim een 4-richtingen-plate leest.

### 2.5 Tools (Python 3.10, in `<SM>\tools\`)
- `build-sheets.py` — gekeyde loop-frames → `walk_<DIR>.png` 6×5 + manifest. Leest
  `output/fal/<tag>/f[0-9][0-9][0-9]-k.png` (elke 4e, 30 stuks). **Blender-frames dus daar
  neerzetten** (§6), of de glob aanpassen.
- `keygreen.py` — chroma-key; `slicesheet.py --byorder` — sheet slicen op centroid-grid
- `relight-sheets.py` — het gate-contrast meten vóór de lange run
- `fal-gen.py`, `fal-view.py`, `fal-walk.py` — de fal-route (§5)

### 2.6 Gates (Node)
- `node <SM>\_qa-player-art.mjs` — 13-assertie camera-gate op de speler-sheets (schrijft `output\player-art\REPORT.json`)
- `node <SM>\_qa-xl-play.mjs` — 68/68 play-gate, ~10 min, 1a = zichtbaarheid ≥ 2.0:1
- De zes beschermde geldbestanden (`js\xlmath.js`, `js\xlround.js`, …) mogen byte-identiek blijven: `git status` vóór en na.

---

## 3 · PER CHARACTER — model, rig, materiaal

Alle drie de typen zijn **zonder ledematen** (dat is een ontwerpkeuze: geen voeten = niets om
een loopcyclus mee te verzinnen). Ze ZWEVEN of eindigen in een afgeronde basis. Rig-eisen zijn
daardoor minimaal. Doel-polycount is onbelangrijk (het wordt op 256 px gerenderd, nooit realtime),
maar houd de silhouetten CHUNKY: grote simpele vormen, zachte bevels, geen kleine details.

### 3.1 THE LITTLE THIEF (speler)
**Beschrijving (van `hero_thief.png`):** klein, rond, compact figuurtje in een warm-oranje kap-mantel.
De kap valt in een zachte, dikke rand om een pikzwart "gezicht" waarin een **cyaan visor-glimlach
gloeit**: twee ronde cyaan ogen en een brede cyaan boog-mond, licht bloomend. De mantel hangt in
een paar brede, zachte plooien en eindigt in een afgeronde basis (geen voeten). Geen armen. Cheeky,
snel, de "drager van licht in een donkere grot" — in alles het spiegelbeeld van de warden
(licht vs donker, rond vs hoog, warm vs koud), maar in exact dezelfde geschilderde stijl.

**Mesh:** één gesloten body (bolvormig, iets zwaarder onderin), een kap-schil die het hoofd omsluit
met een dikke afgeronde rand, een mantel-rok met 4–5 zachte verticale plooien, een concaaf zwart
gezichtsvlak, en de visor-elementen als losse gladde platte vormen net vóór het gezichtsvlak.

**Rig (Armature, 6–8 bones):**
- `root` — positie/hover/bob, lean in de looprichting (±6°)
- `body` — squash & stretch (bob-beat: 1,04 breed op het laagste punt, 0,97 op het hoogste)
- `hood` — child van body; kleine vertraagde tegen-beweging (1–2 frames later dan body)
- `hem_L`, `hem_R`, `hem_B` — 3 korte bones onderin de mantel voor het zwaaien van de zoom (of één shape key `hem_sway` op een sinus)
- `visor` — schaal 0,95↔1,05 op de bob-beat; emissie-sterkte via driver (pulse, §4)

**Loop (30 fr @ 24 fps, sluit op frame 0 = rustpose):** zweef-float: root Z sinus, amplitude
≈ 1/10 van de lichaamshoogte (op 256-box ≈ 7–12 px), één volledige periode per 30 frames;
mantelzoom zwaait tegen de fase in; visor pulst helderder op de neerwaartse beat.
Vier richtingen = model roteren 0/90/180/270 om Z, camera vast. Voor **U** (rug): we zien de
achterkant van de kap, GEEN visor. Voor **D**: visor symmetrisch, beide ogen zichtbaar.

### 3.2 THE OBSIDIAN WARDEN (Buster / hunter)
**Beschrijving (van `buster_warden.png`):** een hoge, dreigende, gekapte gestalte van glad donker
glas (bijna zwart, vage paarsblauwe reflecties in de vlakken), één **gloeiend rode horizontale
visor-spleet** waar het gezicht zou zitten, de kap loopt naar een punt, de mantel valt in lange
gladde plooien en eindigt in een afgeronde basis. Geen armen, geen voeten. Zwaar, langzaam,
geplant. Moet op 45 px als DE dreiging lezen: donkerder, breder, hoger dan de thief. Bewegen:
loopt de lanes af naar de speler toe (dezelfde U/D/L/R-sheets; hij "glijdt").

**Mesh:** één hoge druppel/kegel-body, kap met scherpe maar afgeronde punt, gezichtsholte donker,
visor-spleet als een dunne afgeronde balk met emissie, mantelplooien als 5–6 lange zachte ribbels.

**Rig (5–6 bones):** `root` (glijden, minimaal bob: 1/20 hoogte), `body` (bijna geen squash: hij is
glas), `hood_tip` (lichte nasleep), `hem_L/R` (traag), `visor` (emissie-driver: langzame dreigende
puls + één korte flare op frame 0 zodat de loop een "beat" heeft).
**Loop:** trage zweef, 30 fr = één periode, mantel iets achterlopend. Hij zweeft LAGER dan de thief.

### 3.3 DE VIER GHOSTS (monsters, vliegen)
**Beschrijving (van `mon_*.png`):** klassieke chunky arcade-ghost: dikke afgeronde koepel, rechte
volle zijkanten, een vette golvende zoom met 4–5 diepe zachte plooien, onderkant een lichtere
"binnenzoom" die als een zachte gloed van onder leest. Twee grote ronde witte ogen met donkere
pupillen die naar RECHTS kijken. Geen mond, armen, voeten, barsten. Vier kleuren (§4), verder
identiek — dus **één mesh, één rig, vier materialen**.

**Rig (4–5 bones + 1 shape key):** `root` (vlieg-bob, groter dan de thief: 1/8 hoogte, iets
traag/zwevend), `body` (squash), `pupils` (kijkrichting: één bone die beide pupillen verschuift —
per richting U/D/L/R de pupillen mee laten kijken), shape key `hem_wave` (de zoomplooien golven
rond; fase loopt één keer rond per 30 frames zodat het sluit). Voor **U** zien we de rug: geen ogen.

---

## 4 · MATERIALEN EN TEXTUREN

**Er zijn geen image-textures nodig, en ze zijn ongewenst.** De STYLE-FORMULA verbiedt
micro-textuur, grain, stof, vacht, poriën, glans. Alles is: vlakke kleurvulling + zachte
geschilderde gradiënt + zachte AO + emissie met bloom. In Blender:

- **Principled BSDF:** Roughness 0,85–1,0, Specular ≈ 0,1 (warden: roughness 0,45, specular 0,3
  — hij is glas, maar de reflecties blijven vaag, geen scherpe highlight), Metallic 0, Coat 0.
- **Gradiënt** via Color Ramp op een Object-coördinaat Z (lichter boven, dustier onder) of vertex
  colour; **AO** via Eevee AO of een gebakken AO-node gemengd op 0,3.
- **Emissie** (visor, ogen-binnenzoom van ghosts): Emission Strength 3–6, Bloom aan (Eevee Legacy)
  of Glare-node in de compositor (Fog Glow, threshold 0,8, size 6–7). Driver op Strength voor de puls.
- **Freestyle / outline: UIT.** Geen inktlijnen. Randen zacht.
- **Een lichte painterly-soften** mag in de compositor (bilateral blur 1–2 px op 256, of render op
  512 en downsample), niet meer.

**Palet (gemeten op de goedgekeurde sprites, dominante tinten; midtonen dusty, accent verzadigd):**

| character | body mid | body shadow | accent (emissie) |
|---|---|---|---|
| thief | `#b06030` / `#c07040` (warm oranje) | `#a05020` | visor **cyaan** ≈ `#40e0e0`, gezicht `#0a0a0f` |
| warden | `#202020` / `#201020` | `#101010` / `#000000` | visor **rood** ≈ `#ff3030`, vage koude reflecties `#101020` |
| ghost cyan | `#60a0a0` | `#408080` | binnenzoom licht mint |
| ghost violet | `#907080` / `#907090` | `#706070` | binnenzoom lila |
| ghost pink | `#b07080` / `#c08090` | `#703040` | binnenzoom zachtroze |
| ghost white | `#a09090` / `#b0a090` | `#908080` | binnenzoom crème |
| ogen ghosts | wit `#f0ece0`, pupil `#202020` | | |

Bordkleuren waar het op moet lezen: basalt mid `#4a3a4a`, schaduw `#2a2230`, lane-steen rgb(80,47,63),
lava rood-oranje verzadigd, warme oranje bloom.

**Lichtopstelling (één keer bouwen, voor alle characters hergebruiken):**
- Key: Area light, koel `#9aa4c0`, zwak (≈ 30 % van de fill), van linksboven, zacht (grote radius)
- Fill/rim: Area light ONDER en iets vóór het character, warm `#ff9040`, dominant, groot — dit
  geeft de warme rim aan de onderkant
- World: donker, licht koel, sterkte laag; lichte haze mag via volumetric of compositor mist
- Film: Transparent aan. Geen grondvlak in de render (geen schaduwvanger, geen gloedplas).

---

## 5 · DE PROMPTS DIE GEBRUIKT ZIJN (en fal.ai mag)

**Generator-status:** Higgsfield is leeg (0,13 credits) — niet op plannen. **fal.ai mag gebruikt
worden** (user-scope MCP `fal-ai`, `FAL_KEY` in de omgeving). Kosten: nano-banana/edit ≈ $0,04 per
beeld, bria background-remove ≈ $0,02, Kling 2.1 pro i2v 5 s ≈ $0,50 per clip. Tims staande regel:
*"zorg dat je niet te veel credits uitgeeft aan kansen"* — één poging, beoordelen, dan de volgende.

### 5.1 Het STYLE-LOCK-blok (verbatim, uit `<SM>\docs\STYLE-FORMULA.md` §4 — gebruik dit in ELKE prompt)
> Stylised hand-painted 3D game art, exactly the render style of the reference maze: smooth matte
> surfaces with soft ambient occlusion and gentle painted gradients, chunky rounded forms with soft
> bevelled edges, detail drawn as a few clean shapes, no micro-texture, no grain, no fabric or fur
> texture, no glossy specular highlights, no photorealism. Dim cool key light from the top-left,
> the dominant light a warm glow from below with a soft rim on the underside and a soft bloom on any
> bright accent, slight atmospheric haze. High-angle front-on camera about 60 degrees from above.
> Soft 3D. Soft 3D.

Negatief: `photoreal, glossy, plastic sheen, fur, knit texture, fabric weave, pores, grain, hard
outline, side view, eye-level, text, ground glow, dark green background`.

### 5.2 De identiteits-regels waarmee de goedgekeurde sprites zijn gemaakt (nano-banana/edit, refs = bordplaat + ghosts-sheet [+ warden])
Volledige prompts: `<SM>\output\template-v4\prompt-monsters.txt`, `<SM>\output\template-v6\prompt-buster.txt`,
`<SM>\output\template-v7\prompt-hero.txt`. De kern:

- **Ghosts (v4):** *"CHUNKY and HEAVY arcade-ghost silhouettes: a thick rounded dome head, straight
  full sides, a fat wavy hem with four or five deep soft folds, real volume and weight. Two big round
  white eyes with dark pupils looking to the RIGHT, drawn as clean shapes; no mouth, no arms, no feet,
  no cracks."* Kleuren ICE CYAN, VIOLET, HOT PINK, BONE WHITE, midtonen dusty, accent verzadigd.
- **Warden (v6, cel linksonder):** *"OBSIDIAN WARDEN - a tall looming hooded figure of smooth dark
  glass, a single glowing red slit visor where the face would be, the cloak ending in a rounded
  base."* Plus: *"The Buster is heavy, slow, menacing, and must read at 45 pixels as THE danger,
  clearly different from the four cute ghost monsters: darker, broader, planted, glowing eyes."*
- **Thief (v7, cel rechtsboven):** *"THE LITTLE THIEF - a small round figure in a bright warm-orange
  hooded cloak, the mirror of the warden: inside the hood a glowing cyan visor-smile instead of the
  red slit, the cloak ending in a rounded base, cheeky."* Plus: *"the hero is its counterpart and its
  prey: small, quick, bright, a carrier of LIGHT in a dark cavern, the opposite of the warden in
  every way (light vs dark, round vs tall, warm vs cold) but drawn in exactly the same painted
  style so they belong to one game."*
- Gemeenschappelijk: *"No arms, no legs, no feet: every character is a compact body that ends in a
  soft rounded base or hovers. Each character has its OWN colours (not the maze's magma), with
  dusty mid-tones and one or two fully saturated accents."*

### 5.3 De i2v-loop-prompt (Kling 2.1 pro, tail image == start image) — als je tóch fal-loops wilt
`<SM>\output\fal\mapstyle-prompt.txt` (L), `-D.txt`, `-U.txt`. Recept: *hovers and travels-in-place,
rises and sinks about a tenth of its height, tilts a little into the direction it faces, [accent]
pulses on the down-beat, no feet/legs/arms, faces the same way the whole clip, never rotates,
camera LOCKED, flat green background unchanged, returns to the exact starting pose so the clip
loops.* Vervang de lava-bal-beschrijving door de thief/warden-beschrijving uit 5.2.

### 5.4 fal image-to-3D als startpunt voor de mesh (aanrader — bespaart modelleren)
Eén goedgekeurde sprite → een basismesh in één call, dan opschonen in Blender (retopo/decimate,
plooien bijwerken, materialen vervangen door §4). Beschikbaar in de catalogus (id's, 2026-09-05):
`fal-ai/trellis-2` (getagd stylized), `fal-ai/hunyuan-3d/v3.1/pro/image-to-3d`,
`tripo3d/h3.1/image-to-3d`, `meshy/v7/image-to-3d` (game-ready topologie op een polycount),
`fal-ai/hyper3d/rodin/v2.5` (Rodin zit ook rechtstreeks in de Blender-MCP-addon).
Werkwijze: `get_model_schema` → één run op `hero_thief.png` (achtergrond is al transparant) →
GLB downloaden → importeren. Prijs per run eerst met `get_pricing` checken; verwacht enkele
dollarcenten tot ≈ $0,50. Eén character eerst, beoordelen, dan de rest. De gegenereerde
**textures weggooien** — het materiaal komt uit §4, niet uit de generator.

---

## 6 · VAN BLENDER NAAR DE GAME (de render-pipeline)

1. Scene: camera vast (§1), lichtset (§4), Film Transparent, resolutie **512×512** (wordt door
   `build-sheets.py` op de gemeenschappelijke bbox naar 221-in-256 geschaald; 512 geeft ruimte voor
   de painterly-soften en Lanczos-downsample). Character gecentreerd, ruime marge, bob binnen beeld.
2. Per character, per richting (model op 0/90/180/270°): render 30 frames als
   `<SM>\output\fal\<tag>\f000-k.png … f029-k.png` (RGBA). Met `--every 1 --frames 30`
   pakt `build-sheets.py` ze direct. Tags bv. `thiefD`, `thiefU`, `thiefL`, `wardenD`, …
   (het bestandspatroon `f%03d-k.png` is wat de glob in `build-sheets.py` zoekt.)
3. `python <SM>\tools\build-sheets.py --out <SM>\assets\player --L thiefL --U thiefU --D thiefD --every 1 --frames 30`
   → `walk_*.png` + `manifest.json`. Bewaar de lava-bal eerst: `assets\player` → `assets\player-lavaball`.
4. In `<SM>\js\xlplay.js`: `PLAYER_ART_LIGHT_ALPHA` → 0 (fel character; zet erbij waarom),
   `PLAYER_FILL` → de gemeten annulus-inkt van de D-sheet (de gate print 'm in 1a), de "purple
   present"-test in `_qa-player-art.mjs` → een cyaan-visor-test (r<120, g>160, b>160).
5. `node --check js\xlplay.js` → `node _qa-player-art.mjs` (13/13) → `node _qa-xl-play.mjs`
   (68/68, ~10 min) → `git status` (geldbestanden onaangeraakt) → GIF via `_preview-smooth.mjs`.
6. Warden: zelfde sheets, dan `drawHunter` bedraden zoals `drawPlayer` (HANDOFF S31 CLOSE stap D):
   facing uit het hunter-segment, frame uit `play.clockMs` ALLEEN (nooit wall-time — gates 6a/6e/13k
   vergelijken echte en nep-Buster byte-voor-byte).
7. Ghosts: sheets maken mag; inbouwen wacht op Tims beslissing (§8).

Live bekijken: `node <SM>\serve.mjs 5188` → `http://127.0.0.1:5188/boardxl.html`, WASD.
(Controleer eerst of er al een server op 5188 draait — één server per game.)

---

## 7 · ACCEPTATIE — wanneer is een render "in register"

1. `python <SM>\output\cast-proc\_stylecompare.py "thief=<keyed frame>"` — sat/lum/edge/lichtrichting
   naast die van de plaat; en het oog: de frame naast een plaat-crop op DEZELFDE pixelschaal.
2. Op 40 px (thief) / 45 px (warden) blijven de 3–4 vormen leesbaar: kap, visor-glimlach, mantelbasis, accent.
3. Geen gloss-highlight nodig om te lezen, geen textuur nodig om te lezen — anders off-register per definitie.
4. Contrast op de lane ≥ 2.0:1 (`relight-sheets.py` eerst, dan de gate).
5. Frame 30 == frame 0 (loop-curve op ~0,00× aan het eind), L == mirror(R), U ≠ D, geparkeerde frames identiek.
6. Tims oog op het bord — de composites van v4/v6/v7 zijn het niveau waar hij ja op zei.

Wat eerdere rondes fout deden (niet herhalen): plush/fur (S30), vector-flat zonder gradiënt/bloom
(S30c), bord-materiaal op het bord = onzichtbaar (S30d), lava-kleurig (v2), fotoreal puimsteen
(seedream), **glanzend vinyl-speelgoed (v3)** — dat laatste is de valkuil voor een Blender-render.

---

## 8 · OPEN BIJ TIM (niet op blokkeren, wel vragen als het relevant wordt)
1. Welk bewegingsrecept voelt goed (`<SM>\output\smooth\A..E.gif`) — bepaalt of de bob in de frames of in de engine zit.
2. Krijgen de ghosts deze ronde een entity, en hoe vliegen ze (los van de lanes? over muren?).
3. Licht op het character: a) gescreend zoals de bal, b) raw met een andere 1a-scope, c) een lichtere lane op de volgende plaat. Met een felle thief is dit waarschijnlijk moot — meten.
4. Nieuw met deze brief: **mag de cast in Blender** (mesh + rig, render naar dezelfde sheets) in plaats van fal-loops? Aanbeveling: ja, thief eerst, één richting, op het bord laten zien, dan pas de rest.
