# SWOOBAH MAN · sessie 41 · Spine-rigs van de S40R-cast (Tim, 2026-09-09, verbatim — de wet voor de rigs)

## BRON
output/cast-s40r/final/ (zes tiles, volle resolutie, alpha), output/cast-s40r/eyes.json (oogboxen en mond per figuur, bord-px op 45/58 px). Geen nieuwe art. Geen Blender. Rig via de spine-MCP (spine_rig_from_parts), niet met de hand.

## 0. CUT PER FIGUUR (losse PNG-lagen uit de tile, zelfde canvas)
- ghosts (×4)   body, bottom-wave (de onderste ~25 % met de golvende rand, als eigen laag), eye-L, eye-R, eyelid-L, eyelid-R (uit body-kleur geschilderd), pupil-L, pupil-R, mouth, brow (alleen pink), highlight (de glinster op de kop)
- thief         hood, face, eye-L, eye-R, eyelid-L/R, mouth, cloak-front, cloak-back, boot-L, boot-R, coin
- warden        hood, face-dark, eye-L, eye-R, eyelid-L/R (traag), cloak, rim (de koele rand als eigen additieve laag zodat de engine hem kan dimmen)

Waar de tile een deel niet vrijgeeft (achter de cloak, onder de kap) inpainten met fal edit op de losse laag, silhouet mag daardoor niet veranderen: IoU-gate ≥ 0,98 tegen de tile na hersamenstelling in setup-pose.

## 1. FORMAAT EN ANKER
- Bordschaal ligt vast: 27,5 px per tegel, ghosts en thief 45 px, warden 58 px. Rig-maat in Spine: 90 px en 116 px (2×), engine schaalt 0,5 op desktop en de follow-camera-factor op telefoon.
- Root-bone op de grondlijn, midden onder de figuur. Voor ghosts is de grondlijn de onderkant van bottom-wave in setup-pose; ze zweven 3 px daarboven (zie idle), maar root blijft op de laan.
- Breedte-envelope in idle ≤ 2,5 tegel; in animatie ≤ 3 tegel. Niets onder de grondlijn. Schaduw is engine.
- Oogboxen: eye-slots in setup-pose exact op eyes.json, dan blijven de hit-visible- en camera-gates hermeetbaar. Blink = eyelid-slot visibility op track 1; de S38 engine-ellips vervalt.
- Kleur en alpha nooit in de rig: tint (power-mode), lava-bounce (5aad383a) en rim-dimmen zijn engine-lagen op de slots rim en body.

## 2. GEDEELD CONTRACT (exacte namen; alle zes tenzij anders vermeld)
| naam | spec |
|---|---|
| idle | loop, precies 1,0 s, tijd 0 = gemiddelde pose (reduced-motion-frame). Engine zet track-time = klok × freq + fase (b1d0dd76): ghosts en thief 0,9 Hz, warden 0,55 Hz. Rig kent geen fase. |
| blink | track 1, één keer, 120 ms dicht. Engine triggert per figuur (ebd18c7d): cyan 3,2 s, white 3,6 s, violet 4,0 s, pink 4,8 s. Thief: geen blink (lenzen-ruling S38 blijft). Warden: eigen blink van 300 ms dicht, engine triggert op 0,55 Hz-veelvoud. |
| move | loop, precies 2 tegels per cyclus zodat niets glijdt bij welke laan-snelheid dan ook. Richting via skins front / side / back; links = side + flipX. |
| turn | 0,12 s met kleine squash. |
| eat | thief alleen: 0,15 s hap, loopbaar op 6×/s zonder pop. |
| hit | thief: 0,4 s flat squash, ogen dicht, terug naar idle. |
| down | thief: 0,8 s knock-out, respawn-pop 0,3 s (scale 0 → 1,1 → 1). |
| power | ghosts: loop "bang": trillen, pupillen klein, mond naar O; kleur uit de engine. |
| cheer | thief: 0,6 s sprong met armen (cloak) omhoog, twee bounces bij landing. |
| spot | warden: 0,3 s, kap omhoog, ogen wijd. |
| plant | warden: loop, zwaar staan, langzaam om zijn as, adem op 0,55 Hz. |

## 3. BEWEGINGSKARAKTER (Pac-Man-eigen, geen loopgang voor ghosts)
- **alle ghosts** zweven: idle is een verticale bob van 3 px + bottom-wave die als een gordijn golft (3 control-bones, fase 120° uit elkaar, 1 golf per idle-loop). move is dezelfde bob met een lean van 6° in de bewegingsrichting en de wave iets sneller; geen voeten, geen stappen.
- **cyan (sloom)** bob half zo hoog, oogleden zakken elke loop nog een stukje verder, mond zucht.
- **violet (nerveus)** bob dubbel zo snel als de rest (2 per loop), pupillen schieten heen en weer, korte ruk elke 0,5 s.
- **pink (brutaal)** wenkbrauw wipt in de piek van elke bob, grijns rekt mee; move heeft een klein "dansje" (rotatie ±3°).
- **white (dom-vrolijk)** grootste squash & stretch (scaleY 1,08/0,94), mond altijd wijd, hoofd wiebelt.
- **thief** licht en snel. move = echte stapjes: boot-L/R 4 stappen per 0,4 s, hoofd stuitert 4 px, cloak wappert één frame na, coin zwaait. idle: rustige adem, coin tikt.
- **warden** log en zwaar. move = schrijden: 2 stappen per 0,9 s met een 3 px dip van de hele rig bij elke stap; cloak sleept. idle: schouders traag omhoog-omlaag, rim ademt mee (alleen scale, geen alpha).

## 4. NIET
- Geen particles, geen glow, geen kleur- of alpha-keys.
- Geen frame van idle mag de silhouet-test breken (herkenbaar als zwarte vlek op 32 px, ghosts onderling mogen gelijk blijven).
- S38-sheets en S40R-tiles niet aanraken; rigs ernaast met de bestaande switch.

## 5. OPLEVERING
- Per figuur: .spine-project, JSON-export (Spine 4.2), atlas op 2×, en per animatie een render-sheet op bordschaal (spine_render_sheet, 12 fps).
- Als de engine geen Spine-runtime draait: dezelfde render-sheets als fallback-sprites met de contract-namen, en dat expliciet melden.
- Eén artifact: de zes idle als GIF naast elkaar op een echte laan (spine_render_gif), move-cyclus per figuur over 2 tegels (bewijs: geen glijden), setup-pose tegen tile met IoU, oogbox-check tegen eyes.json, breedte-envelope per figuur in tegels, en de gate-stand na hermeten (play, camera, hit-visible, ghost-trace, warden-shadow, breath, blink).
- Volgorde: eerst één ghost (cyan) helemaal door het contract heen, artifact, mijn goedkeuring, dan pas de andere vijf. Geen zes rigs tegelijk.

---
*Orchestrator notes:* de engine draait geen Spine-runtime → render-sheets zijn de fallback-sprites (gemeld). Spine Trial: geen `.spine`-project mogelijk (CLI start de GUI en hangt, S40 recept §1) → JSON 4.2 + handgepakte 2× atlas + render-sheets. Recept van record: `docs/SPINE-S40-RECIPE.md` (gotchas: rig_from_parts laat x/y vallen → attachments via add_region; remove_attachment wist setup skeleton-wide; render_sheet bakt grijze rand → sheets uit render_sequence + PIL; fitSetupPose; 12 fps aliast > 5 Hz → per sheet echte fps vastleggen; baseline-uitlijning; render_sequence rendert het in-memory doc → reload na scriptedits). Cyan-ronde: rig + renders + artifact; gates worden hermeten zodra de set in de engine zit (na de zes).
