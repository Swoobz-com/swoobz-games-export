# Writes tiles/prompts-concepts.json: three alternative tile concepts per game in Tim's direction,
# reusing format, style, negatives and title template from prompts-platform.json.
#   python tiles/make-concepts-config.py
#   node tiles/generate-tiles.mjs --config prompts-concepts.json --all
import json
from pathlib import Path

TILES = Path(__file__).resolve().parent
P = json.loads((TILES / 'prompts-platform.json').read_text(encoding='utf8'))
by = {g['slug']: g for g in P['games']}
HANDS = "No people unless described. Anatomically correct hands with five fingers where hands appear."
games = []


def add(game, n, concept, prompt, refs=None, title_refs=None, title_style=None):
    src = by[game]
    g = {k: src[k] for k in ('name', 'folder', 'built', 'theme', 'palette', 'key_elements', 'title_style')}
    g.update(slug=f'{game}-c{n}', concept=f'Concept {n}: {concept}', variant_of=game, prompt=f'{prompt} {HANDS}')
    if refs:
        g['refs'] = refs
    if title_refs:
        g['title_refs'] = title_refs
    if title_style:
        g['title_style'] = title_style
    games.append(g)


def assay_title(where):
    return by['assay']['title_style'].replace(", the kraken's tentacles curling around the plaque and the hanging lantern just above it", f', {where}')


# ── Standoff ──
SO = ['tiles/standoff/standoff-no-name.png']
add('standoff', 1, 'De driehoek',
    "Fighting-game key art of the rock-paper-scissors triangle. Three fighters clash at one point in the centre of the frame, seen from a low heroic angle in a dark gothic cathedral arena: on the left a masked street fighter throws a blazing straight PUNCH wrapped in amber-red fire; on the right an armored ronin in a black horned samurai helmet reaches in for a GRAB, his gauntlet crackling with violet energy; at the top centre a third fighter in steel armor raises a round glowing BLOCK shield of icy blue light. Where the three meet, a triangular shockwave of three colours (amber-red, violet, ice blue) explodes outward with sparks. Wet stone floor reflecting all three lights, stained glass behind.")
add('standoff', 2, 'De ladder',
    "Fighting-game key art: a lone masked street fighter in a dark wrapped gi stands, seen from behind, at the bottom centre of a huge stone staircase that climbs up a dark Japanese pagoda tower into storm clouds. On the landings up the stairs stand ten boss fighters as dark silhouettes, each with a different shape (a giant, a twin-blade dancer, a monk, a masked oni and more), getting bigger toward the top. At the very top, framed by lightning, the armored ronin boss in a black horned samurai helmet, his eyes glowing red. Amber torchlight on the stairs, cold blue moonlight, rain, drama.",
    refs=SO)
add('standoff', 3, 'Duel in de regen',
    "Fighting-game key art, western-style standoff: two fighters face each other in a rain-soaked neon-lit Japanese street at night, a few metres apart, the instant before the first blow. Left: a masked street fighter in a dark wrapped gi in a low fighting stance, fists raised. Right: an armored ronin boss in a black lacquered horned samurai helmet, hand on his katana hilt. A bolt of lightning splits the sky exactly between them, lighting the falling rain; puddles reflect amber-red lanterns and blue lightning. Wind blowing their sashes, cinematic tension.",
    refs=SO)

# ── Vault ──
VS = ['tiles/_refs/platform/vault-safe-open.png']
VT = ['tiles/_refs/tim/vault.jpg']  # logo style only — as a scene ref its big VAULT lettering leaks into the image
VTS = "Style the letters like the VAULT logo in the extra reference image: massive polished gold 3D capitals with deep bevels, rivets and a dark green outline. Take only the logo style from that reference, nothing else."
add('vault', 1, 'De diepte in',
    "Key art looking straight DOWN a deep vertical vault shaft: a tunnel of round gold vault doors stacked one below the other into the depth, each open door revealing the next. The deeper the door, the brighter it glows, the deepest ones blazing emerald green and gold light at the centre of the frame. Gold bars and emeralds float in the shaft, dark steel walls with gold trim, strong perspective pulling the eye into the centre. Dramatic, rich, glossy.",
    refs=VS, title_refs=VT, title_style=VTS)
add('vault', 2, 'Het tegelveld',
    "Key art of a glossy black and gold tile floor inside a dark luxurious vault, seen from a low angle, a grid of large square tiles stretching back. Several tiles have flipped up and glow, revealing piles of gold bars and green emeralds bursting with light. In the centre one tile has flipped, revealing a red-brown Persian rug being yanked away into a dark pit with tumbling gold coins. Warm golden light, emerald sparkles, dark steel walls, a giant round vault door glowing in the background.",
    refs=VS, title_refs=VT, title_style=VTS)
add('vault', 3, 'De kraak',
    "Key art close-up of a gigantic round vault combination dial filling the centre of the frame, polished gold and black steel, its tumblers and ring glowing emerald green from within as it clicks open, sparks and gold dust flying from the mechanism, gears visible behind glass. Emerald light rays spill out from the cracks of the opening door around it, gold bars glint in the dark background.",
    refs=VS, title_refs=VT, title_style=VTS)

# ── Strikeline ──
ST = ['tiles/_refs/tim/strikeline.jpg']
STS = by['strikeline']['title_style']
add('strikeline', 1, 'Het moment ervoor',
    "Key art: an ultraviolet thunderstorm over a vast glowing neon-violet grid floor. In the centre of the grid ONE single square cell glows bright white-violet like a target, a pulsing ring around it. Directly above it a jagged white-hot lightning bolt shaped like a zig-zag stock-chart line descends from the clouds, its tip only a hair above the glowing cell, the frozen instant before impact. Electricity crackles in the air between them, the other cells dim. Dark purple storm clouds, jagged violet mountains, magenta and white highlights, glossy reflections. No cyan.",
    title_refs=ST, title_style=STS)
add('strikeline', 2, 'De koerslijn als bergkam',
    "Key art: a gigantic neon mountain ridge shaped like a zig-zag price chart, rising and falling across the whole frame, made of glowing white-hot and violet light lines over dark rock, on a vast neon-violet grid plain. At its highest peak in the centre a massive lightning bolt has split the ridge, a glowing crack of white-hot energy running down to the grid with sparks and shards flying. Ultraviolet storm clouds, magenta glow, glossy reflections. No cyan.",
    title_refs=ST, title_style=STS)
add('strikeline', 3, 'De vanger',
    "Key art: a large polished chrome sphere sits in the centre of a vast glowing neon-violet grid floor and catches a jagged white-hot lightning bolt shaped like a zig-zag stock-chart line coming down from an ultraviolet storm. On impact the sphere bursts open with light: violet and white energy, spinning gold coins and crystal shards flying outward, the grid rippling with a ring of light. Dark purple storm clouds, magenta highlights, mirror reflections in the chrome. No cyan.",
    title_refs=ST, title_style=STS)

# ── Automat ──
AU = ['tiles/automat/automat-no-name.png']
add('automat', 1, 'Close-up van het gouden pakje',
    "Extreme macro key art inside a vending machine: a small pack wrapped in gleaming crinkled gold foil drops off a chrome spiral coil in the centre of the frame, frozen in mid-fall, radiating warm golden light and sparkles. Around it rows of silver and pearl foil packs on spiral coils, a cyan neon glow reflecting on the glass front, beautiful shallow depth of field with bokeh, porcelain-white machine interior with thin black ink lines. Premium, glossy, inviting.",
    refs=AU)
add('automat', 2, 'De straat',
    "Key art: a narrow Tokyo back alley at night in light rain, both sides lined with rows of vending machines glowing in cool white and cyan. In the centre at the end of the alley one tall warm-white porcelain vending machine covered in a continuous black ink doodle line glows bright GOLD, its light spilling over the wet pavement toward the viewer. Lanterns, cables overhead, puddles reflecting neon and gold, inviting and mysterious.",
    refs=AU)
add('automat', 3, 'De opening',
    "Key art: a pack wrapped in gold foil tears open in mid-air in the centre of the frame, an explosion of golden light, spinning gold coins and glittering foil flakes bursting out of it toward the viewer. Behind it, slightly out of focus, a warm-white porcelain vending machine covered in a continuous black ink doodle line with a cyan neon header, in a dim cosy room. Cyan glow on a glossy floor, rich gold highlights.",
    refs=AU)

# ── Abyss Line ──
AB = ['tiles/_refs/tim/assay.jpg']
add('assay', 1, 'Doorsnede van de diepte',
    "Key art, ONE single continuous wide image (not a triptych, no panels, no split screen): a side cut-away view of the ocean where the depth layers are stacked from top to bottom across the full width of the frame. Top strip: a bright turquoise coral reef in sunlight with tropical fish. Middle: a sunken pirate shipwreck with spilled gold coins in deep blue water, glowing jellyfish drifting. Bottom: the black abyss where one gigantic glowing amber kraken eye opens among curling red tentacles. A brass lantern on a thin glowing line hangs down through the centre of the frame from the reef toward the eye. Rich, dense, glossy.",
    title_refs=AB, title_style=assay_title('sitting in the middle of the frame across the line'))
add('assay', 2, 'Van bovenaf',
    "Key art looking straight down from just under the ocean surface into the deep blue abyss: a thin glowing line with a warm brass lantern on the end descends from the viewer into the darkness, the lantern lighting a small circle of drifting particles. Far below, in the black depth at the centre of the frame, one gigantic glowing amber eye of a kraken is opening, with the faint shapes of huge red tentacles curling around it. Light rays from above fading into the depth, bubbles, tense and beautiful.",
    title_refs=AB, title_style=assay_title('in the middle of the frame, the line passing behind it'))
add('assay', 3, 'Bijna knappen',
    "Key art in a deep blue underwater abyss: a taut fishing line runs down from above to a heavy treasure chest overflowing with gold coins hooked on its end in the centre of the frame. The line is visibly fraying, glowing strands snapping. From the dark below a huge crimson-red kraken tentacle with glowing suckers curls up and grabs at the chest, coins spilling into the water. A brass lantern on the line throws warm gold light, light shafts from above, bubbles, tension.",
    title_refs=AB, title_style=assay_title('in the lower-middle of the frame below the chest'))

# seeds whose title edit was refused (HTTP 422 three times)
for g in games:
    if g['slug'] in ('standoff-c2', 'assay-c3', 'automat-c3', 'assay-c1'):
        g['title_seed'] = 77
    if g['slug'] == 'strikeline-c1':  # with Tim's tile as title ref the edit swapped in Tim's whole scene
        g.pop('title_refs')
        g['title_seed'] = 77

cfg = {k: P[k] for k in ('format', 'style_block', 'negative_block', 'title_edit_template')}
cfg.update(set="concepts: three alternative concepts per game in Tim's direction (2026-10-12)",
           out_dir='concepts', manifest='manifest-concepts.json', games=games)
(TILES / 'prompts-concepts.json').write_text(json.dumps(cfg, indent=2, ensure_ascii=False) + '\n', encoding='utf8')
print(len(games), 'concepts:', ', '.join(g['slug'] for g in games))
