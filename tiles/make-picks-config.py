# Writes tiles/prompts-picks.json: revisions of the concepts the user picked (2026-10-12 feedback).
#   python tiles/make-picks-config.py
#   node tiles/generate-tiles.mjs --config prompts-picks.json --all
# Edits start from the concept image the user liked, so only the named flaw changes.
import json
from pathlib import Path

TILES = Path(__file__).resolve().parent
C = json.loads((TILES / 'prompts-concepts.json').read_text(encoding='utf8'))
by = {g['slug']: g for g in C['games']}

PLACEMENT_DEFAULT = ("placed in the middle-to-lower part of the frame in front of the hero, overlapping it slightly the way a key-art logo does, "
                     "while the hero's face and eyes stay fully visible above it.")
template = C['title_edit_template'].replace(PLACEMENT_DEFAULT, '{PLACEMENT}')
assert '{PLACEMENT}' in template

KEEP = "Keep everything else in Image 1 exactly the same: camera, framing, lighting, colours and every other object."
games = []


def revise(concept, note, prompt, refs, **extra):
    g = {k: v for k, v in by[concept].items() if k not in ('refs', 'title_seed', 'seed')}
    g.update(slug=f'{concept}r', concept=by[concept]['concept'] + ' · revisie', revision_of=concept, note=note, prompt=prompt, refs=refs)
    g.update(extra)
    if not refs:
        del g['refs']  # text-to-image
    games.append(g)


revise('standoff-c2', 'schoner, minder AI: ontworpen bazen, rechte trap, held linksonder',
       "Image 1 is a rough composition sketch to redo: keep its idea (a lone hero at the bottom looking up a grand staircase lined with ten bosses, the ronin boss at the top), but redraw it as clean, polished, premium stylised 3D slot key art, NOT gritty photo-realism. Image 2 shows the designs of the two main fighters. Composition: a straight, symmetrical grand stone staircase rises up the centre to a pagoda temple gate. The masked hero in a dark wrapped gi stands at the foot of the stairs, seen from behind, in the lower-LEFT of the frame. Five bosses stand on each side of the stairs, ten clearly designed boss fighters, each a distinct readable silhouette with one coloured accent light: a sumo giant, a twin-blade kunoichi, a monk with prayer beads, a red oni with a club, a winged tengu, a fan dancer, a chain-sickle assassin, a lion-dance warrior, an archer, a heavy armored general. They all face the hero and get larger toward the top. At the top, framed by the temple gate and one bold lightning bolt, the armored ronin boss in a black lacquered horned samurai helmet, eyes glowing red, a drawn steel katana (a real blade, not a glowing laser). Clean shapes, crisp rim light, amber torches along the stairs, cold blue storm sky, light rain. No muddy textures, no random extra figures, no melted or smeared details. Anatomically correct hands with five fingers.",
       ['tiles/concepts/standoff-c2/standoff-c2-no-name.png', 'tiles/standoff/standoff-no-name.png'],
       title_placement="placed in the lower-middle of the frame, on the stairs below the bosses, without covering the hero at the lower left or the ronin boss at the top.")

revise('vault-c2', 'luik even groot als het gat',
       "Edit Image 1 and fix one thing only: the hinged tile lid that has flipped open above the pit in the centre is far too small for the hole. Make that open lid exactly the same size and shape as the square hole it came from: a thick black-and-gold floor tile, hinged on the back edge of the hole, standing open at about 100 degrees, so it is clearly the cover of that hole. " + KEEP,
       ['tiles/concepts/vault-c2/vault-c2-no-name.png'],
       title_placement="placed in the upper-middle of the frame, over the dark back wall, so the pit, its lid and the rug stay fully visible below it.")

revise('automat-c1', 'booster-pakjes in plaats van zachte zakjes (vanaf nul; de edit hield de zakjes en kreeg oogjes)',
       "Extreme close-up product shot inside a vending machine, looking through the glass front. In the centre of the frame one trading-card booster pack in gleaming gold foil: a portrait rectangle about 1.8 times as tall as it is wide, like a collectible card-game booster pack, flat and stiff, with crimped serrated seal strips across the top and bottom edges and a simple embossed star emblem in the middle. It tips forward off the end of a chrome spiral wire coil, frozen mid-fall, with a warm golden glow and sparkles around it. Left and right, slightly out of focus, rows of the same booster packs in silver and pearl foil standing upright in chrome spiral wire coils. Warm-white porcelain interior with thin black ink-line doodles, a cyan neon light strip at the top, shallow depth of field with bokeh. The packs are plain objects: no faces, no eyes, no text.",
       [],
       title_style="Large glossy 3D capital letters in cyan neon glass with a chrome rim, a dark outline and a soft cyan glow, in front of the lower part of the image. Do not change the gold pack and do not add faces or eyes to anything.",
       title_seed=77)

revise('assay-c1', 'kraken vrij in open water, niet onder het zand',
       "Edit Image 1: right now the kraken looks buried under the sandy sea floor. Change the bottom of the image so the sandy seabed with the shipwreck is a ledge that ends in a steep rocky cliff edge, and below it the water drops into an open, dark-blue abyss. The giant kraken floats freely in that open water: its huge glowing amber eye and its curling red tentacles rise out of the darkness toward the lantern, with no sand, rock or ground covering or cutting off any part of it. Keep the reef, the wreck, the jellyfish, the lantern line and the colours the same.",
       ['tiles/concepts/assay-c1/assay-c1-no-name.png'])

cfg = {k: C[k] for k in ('format', 'style_block', 'negative_block')}
cfg.update(title_edit_template=template, title_placement_default=PLACEMENT_DEFAULT,
           set="picks: revisions of the chosen concepts (2026-10-12)", out_dir='picks', manifest='manifest-picks.json', games=games)
(TILES / 'prompts-picks.json').write_text(json.dumps(cfg, indent=2, ensure_ascii=False) + '\n', encoding='utf8')
print(len(games), 'revisions:', ', '.join(g['slug'] for g in games))
