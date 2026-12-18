# S47 track A — THIEF WALK brief (user, 2026-09-23, verbatim)

**When to use:** S47 track A ("cast motion to Mario Party quality", `docs/S47-ALIVE-BRIEF.md` § 2), when the thief's
motion is on the table. NOT before: the recorded order is S45 → S47 C → B → A → S48. The user said: "onthou dit voor
wanneer we in de juiste taak zitten om te smooth te maken".

**References:** `output/rig-compare-thief/gif/NAAST-ELKAAR-lopen.gif` and `NAAST-ELKAAR-stilstaan.gif`
(V0 = the current thief on the left, V1 Tripo, V2 Meshy). Full test + judge verdict: `output/rig-compare-thief/`
(`JUDGE-ANIMOTTY.md`, `METRICS.json`, `thief-rigtest.html`), page https://claude.ai/artifact/SHpQjRNQhPBUnypF9PZTH7.

## Orchestrator notes (read before dispatching)
- **Conflict to put to the user at execution time, not to resolve silently:** Tim's earlier direction was a one-pulse
  "squid" glide (jet, then coast) and he rejected a bouncy walk; animotty's judge verdict 2026-09-23 therefore ruled
  V0's lumpy pace as intended and the V1/V2 two-step trot as contradicting Tim. This brief (from the user logged in as
  erwin@luckysledger.com) explicitly asks for the left-right step rhythm of V1/V2. Ask which direction wins
  (or whether it is a glide WITH a left-right sway) before building.
- V0 today = `output/skins-3d/thief.glb` (trellis-2), animated in Blender at the ROOT only (hover cosine, squash,
  tilt, emissive pulse; `tools/blender-glb-cast.py`, `tools/blender-clips.py`), NO skeleton, `hem=None` (the ghosts
  have a trailing hem shape key, the thief has it switched off). Rendered to `assets/player/walk_{L,R,U,D}.png`
  (see `assets/player/manifest.json`). Post that reproduces the game frames: lift 1.45 / gamma 1.0 / bloom 0.55.
- Known defect to fix in the same pass: the visor-pulse does not loop within the 12 walk frames (seam jump
  D -8.8 / L -7.2 / R -8.4 vs ≤ 1.6 elsewhere; likely a leftover 30-frame emission curve).
- Lessons from the V1/V2 hand rig (8 bones, same keys): side view limped (0.3 vs 2.0 px halves) because the cloak
  halves and arms were keyed for the front view; the arm stub poked out with a see-through gap; the cloak flared and
  notched where the halves part. Key the pass for EVERY view, and read `~/.claude/memory/rig-fused-ai-mesh.md`
  (fused AI mesh: zone weights, never swing limbs fused to the body).
- Law A0 from `docs/S47-ALIVE-BRIEF.md` applies (proportions table + own motions per character).

## The brief (verbatim)

Pas de loopanimatie van ons eigen model (V0, links in de vergelijking) aan. Gebruik NAAST-ELKAAR-lopen.gif en NAAST-ELKAAR-stilstaan.gif als referentie.

Probleem:
V0 beweegt vooral als één geheel op en neer. Hoofd, romp, armen en mantel volgen grotendeels dezelfde beweging. Daardoor voelt het als één herhaald hupje. Tripo en Meshy hebben een herkenbaar links-rechtsritme en voelen alsof ze echt een loopje doen.

Doel:
Geef ons bestaande karakter een vloeiend, speels loopje met dezelfde overtuigende afwisseling als de referenties. Behoud het uiterlijk, de proporties, het gezicht, de materialen en de herkenbaarheid van V0.

Aanpak:
1. Onderzoek eerst hoe V0 nu wordt geanimeerd en welke delen onafhankelijk kunnen bewegen.
2. Maak een duidelijke cyclus met een linker- en rechterpas. Laat beide kanten van het onderlichaam/de mantel afwisselend naar voren en terug bewegen.
3. Laat de armen tegengesteld meezwaaien en voeg een subtiele draai en gewichtsverplaatsing van de romp toe.
4. Geef hoofd en capuchon een kleine, vertraagde reactie. Laat de mantel licht nabewegen.
5. Koppel het op-en-neer bewegen aan de passen, met zachte versnelling en vertraging.
6. Zorg voor een naadloze herhaling en een vloeiende overgang tussen stilstaan en lopen.

Randvoorwaarden:
- Meer beweging van het hele model is onvoldoende: lichaamsdelen moeten zichtbaar ten opzichte van elkaar bewegen.
- Houd het subtiel en samenhangend; voorkom overdreven gewiebel en rubberachtige vervorming.
- Behoud de bestaande lichaamsvorm zonder zichtbare benen of voeten toe te voegen.
- Als onafhankelijke beweging nu ontbreekt, voeg een passende eenvoudige rig of lokale vervorming toe.
- Houd de rustanimatie kalm, zodat lopen duidelijk een andere actie wordt.
- Gebruik Meshy vooral als bewegingsreferentie. Neem het gezicht op de achterkant van Tripo niet over.

Implementeer de aanpassing en maak daarna een voor/na-GIF vanuit voor-, zij- en achteraanzicht. Bewaar de oorspronkelijke versie voor vergelijking. Controleer op zichtbare links-rechtsafwisseling, vervormingsfouten en een sprong bij het herhalen van de animatie.
