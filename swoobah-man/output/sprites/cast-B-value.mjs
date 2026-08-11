/* SWOOBAH MAN — CAST B · VALUE-LED
 *
 * Six characters as pixel grids, drawn in the codebase's existing pixel grammar
 * (drawAvatarPixels: one 1x1 fillRect per lit pixel, integer coordinates, a
 * small ramp of named colours). Player 12x12, hunters 14x14, one canonical pose
 * each, FACING RIGHT.
 *
 * THE MANDATE, AND THE ONE DECISION THAT FOLLOWS FROM IT
 * -----------------------------------------------------
 * The five hunters are told apart by INTERNAL VALUE STRUCTURE and DENSITY, not
 * by outline. To prove that rather than assert it, ALL FIVE SHARE ONE IDENTICAL
 * 14x14 FOOTPRINT — the same chamfered block, pixel for pixel. Silhouette
 * contributes exactly zero. Every bit of the differentiation lives inside.
 *
 * Five mutually orthogonal interior ORGANISATIONS:
 *   chaser    UNIFORM        one bright mass, one sunk dark eye
 *   flanker   HORIZONTAL     two lit slabs, dark seam, front rake
 *   erratic   DIAGONAL       one mid mass split by a LIT seam
 *   ambusher  CONCENTRIC     lit ring, big dark hole, hole opens forward
 *   stalker   FRONT/BACK     dark void carrying one lit head
 *
 * ...on a descending MEAN-VALUE ladder (measured, not asserted — relative
 * luminance of every non-transparent cell, averaged):
 *   chaser .48 > flanker .37 > erratic .34 > ambusher .23 > stalker .17
 * Three tiers separate cleanly (bright / mid / dark); flanker and erratic share
 * the mid tier and are separated by structure axis (row-variance .048 vs .019,
 * diagonal-variance .016 vs .041 — cleanly inverted) and by temperature.
 * That is the honest limit of five hunters on one 8-step ramp, and it is
 * recorded here rather than papered over.
 *
 * THE BOTH-BACKGROUNDS SOLVE
 * --------------------------
 * A hunter crosses a corridor whose floor is #081a23 (L .0035) while its outer
 * ~3px overlaps wall face #17727d (L .14) and lit rim #42a8b0 (L .323). A
 * mid-value sprite dies on the rim; a dark sprite dies on the floor. So EVERY
 * character carries BOTH ends of the ramp internally, adjacent:
 *   - an ink at L >= 0.60 somewhere (13:1+ against the floor), and
 *   - coal #0D0F15 somewhere (6.7:1 against the lit rim).
 * The self-carrying coal<->light edge is what you actually see; the background
 * only decides WHICH half of that edge does the work. Concretely: the light
 * hunters wear a 1px coal keyline (invisible on the floor, a hard line on the
 * rim); the dark hunters wear lit marks inside a coal mass (the mass reads on
 * the rim, the marks read on the floor). Nobody's legibility is on loan from
 * the background.
 *
 * COLOUR
 * ------
 * NO chromatic accent is proposed. Gold, volt, blood, orange and purple are all
 * spent or banned, and the honest reading of what's left is that it is a VALUE
 * RAMP, not a hue set — which is the material this mandate is made of. Adding
 * one blue-ish hunter would buy one weak separator and spend the rule that "any
 * saturated colour on this board means something". Temperature is used instead,
 * free and un-bannable: chaser/erratic/stalker warm (porcelain-greige-taupe),
 * ambusher/flanker cool (the grey family). It separates the two hunters that
 * sit closest on the value ladder.
 */

export const CAST = {
  meta: {
    author: 'B',
    strategy: 'value-led',
    oneLine: 'All five wear ONE identical 14x14 footprint and are told apart purely by interior: five orthogonal value organisations (uniform / horizontal / diagonal / concentric / front-back) laid on a descending mean-value ladder, with every hunter carrying both a >=0.60 ink and coal so it never borrows an edge from the board.',
  },

  palette: {
    /* volt is the registry colour that says "this is you" — fixed, untouched. */
    player:   { body: '#00F0FF', light: '#7CFBFF', shade: '#00848C', dark: '#0D0F15' },
    /* WARM, and the top of the ramp. Porcelain is the brand's own light; it is
     * 1.4x lighter than the power orb #f5d98a and carries no yellow, so a large
     * porcelain mass cannot be read as money. */
    chaser:   { body: '#C9C2B0', light: '#F2EEE4', shade: '#C2B8A6', dark: '#0D0F15' },
    /* COOL and dim: the ring is bounded by coal on BOTH sides (keyline outside,
     * hole inside), so it never touches the board and is free to be dark. */
    ambusher: { body: '#a7b0bc', light: '#d7dce3', shade: '#8f97a3', dark: '#0D0F15' },
    /* COOL and bright: the slabs must survive being cut by a coal seam, so they
     * sit in the top half of the cool family. */
    flanker:  { body: '#c9d0d9', light: '#d7dce3', shade: '#a7b0bc', dark: '#0D0F15' },
    /* WARM mid mass + one porcelain lip. The lip is the only bright ink and it
     * lives on the fissure, so the fissure is what the eye catches. */
    erratic:  { body: '#C2B8A6', light: '#F2EEE4', shade: '#8f97a3', dark: '#0D0F15' },
    /* WARM, and the bottom of the ramp: 75% coal. Everything it spends on light
     * is spent in one place, at the front. */
    stalker:  { body: '#C9C2B0', light: '#F2EEE4', shade: '#8f97a3', dark: '#0D0F15' },
  },

  notes: {
    player:
      'Not a hunter and not a coin: the only saturated thing on the board, a 12x12 ' +
      'rounded CORE (smaller than every hunter) with a leading INTAKE SLOT cut clean ' +
      'out of its right edge — the one silhouette on the board that is OPEN. Top-lit ' +
      '(#7CFBFF) into body volt into a dim #00848C floor band so it sits on the slab ' +
      'rather than on top of it. Volt is L .695: 13:1 on the corridor floor and 2.15x ' +
      'above the lit rim, which is the gap game.js names as protected.',

    chaser:
      'UNIFORM, and the brightest thing in the cast. Mean value .48 — 1.3x the next ' +
      'hunter and 2.9x the stalker, 66% lit — because it is the one that comes ' +
      'straight down the corridor at you and must be the first thing you find. The ' +
      'interior has no structure at all: a solid porcelain mass, greige/taupe only as ' +
      'a two-step floor shadow along the bottom, and ONE sunk 3x6 coal slot set just ' +
      'behind the leading edge. Nothing hollow, nothing banded, nothing broken — it ' +
      'is the reference solid the other four are read against. Heading: the dark eye ' +
      'is forward, with two porcelain columns still ahead of it.',

    ambusher:
      'CONCENTRIC and hollow — the only hunter whose middle is EMPTY. A 1px coal ' +
      'keyline, then a 2px lit ring, then an 8x8 coal void that occupies a third of ' +
      'the body. Mean value .23, and it is the ONLY hunter whose lit pixels sit at ' +
      'the edge rather than the middle (edge-lit minus core-lit = +60 points; every ' +
      'other hunter is negative). The light is all at the perimeter, so it reads ' +
      'as an outline rather than a mass: this is the one that is not where you are, ' +
      'it is where you are going, and its body is mostly the space it has already ' +
      'claimed. Heading: the void BREAKS THE RING at the leading edge — the hole ' +
      'leaks forward across rows 6-7 — so the aperture always points where it will ' +
      'cut in. Because the ring is sandwiched between coal on both sides it never ' +
      'touches the board, which is why it can afford to be this dim.',

    flanker:
      'HORIZONTAL. Two lit slabs with a hard coal seam between them, joined at the ' +
      'rear by a 2px spine so it stays one object rather than two bars. Mean value ' +
      '.37 — the second-brightest, and the highest ROW-variance in the cast (.048: ' +
      'value swings hardest along the vertical, which IS the banded read). Its AI ' +
      'reflects the player through a pivot, so its ' +
      'body is a doubled structure. Heading: the slabs are RAKED — the top slab runs ' +
      'the full length, the bottom slab stops four columns short — so the lit mass ' +
      'leans forward and reads as something coming in at an angle rather than head ' +
      'on. Deliberately two fat bands, not four thin ones: 2px banding is exactly ' +
      'what dies at 14px, so the whole idea is spent on one seam that survives.',

    erratic:
      'DIAGONAL, and the only diagonal in the cast — nothing else here and nothing in ' +
      'the maze runs at 45 degrees. A dense mid taupe mass (mean .34, no hollow, no ' +
      'bands) split corner to corner by a LIT seam: 2px porcelain with a 1px coal ' +
      'edge on each side, so the split carries the highest local contrast on the ' +
      'board (coal | .856 | coal) in the one place nothing else puts anything. Dense ' +
      'but coming apart is the behaviour: it patrols its own corner until you are ' +
      'inside eight tiles, then it breaks and comes at you. The seam is LIT rather ' +
      'than dark on purpose — a dark crack put a void through its middle, which is ' +
      'exactly where the ambusher has ITS void, and the two collapsed together in the ' +
      'squint test (RMS .233, the closest pair in the cast). Inverting the seam moved ' +
      'them apart (.249) and made this the brightest-centred hunter facing the only ' +
      'empty-centred one. Heading: a 2x4 coal gill inside the leading edge, at the ' +
      'same eye height the chaser uses, plus the forward-leaning seam itself. This is ' +
      'the WEAKEST of the five and is flagged as such: it sits in the middle of the ' +
      'value ladder, it is the least far from every other hunter in the squint test ' +
      '(.244 to .327), and its identity rests on one geometric feature rather than on ' +
      'its value position.',

    stalker:
      'FRONT/BACK, and the darkest — 73% coal, mean value .17, a hole in the corridor ' +
      'that happens to have a face. All of its light is spent in ONE place: a 4x6 ' +
      'porcelain head at the leading edge, a short greige brow running into it, and a ' +
      'small greige nub at the trailing bottom corner so the rear of the body is ' +
      'anchored and it does not read as a free-floating tile. On the dark floor you ' +
      'see the lit head and a lean; on the lit wall rim you see the whole black mass. ' +
      'That is the behaviour: it hunts the tile you were on a moment ago, it cuts the ' +
      'corner you just turned, and it is half-seen until it is not. Heading is ' +
      'unambiguous — the light is the front.',
  },

  sprites: {
    /* 12x12. Rounded core, top-lit, intake slot open through the leading edge. */
    player: [
      '..++++++++..',
      '.++++++++++.',
      '############',
      '############',
      '############',
      '######oooooo',
      '######oooooo',
      '######oooooo',
      '############',
      '------------',
      '.----------.',
      '..--------..',
    ],

    /* ── The ONE shared footprint. 14x14, 2px chamfer at each corner. ───────
     * Every hunter below uses exactly these masked cells. Nothing about the
     * outline distinguishes any of them.                                    */

    /* UNIFORM — solid porcelain, one sunk dark eye forward, floor shading. */
    chaser: [
      '..oooooooooo..',
      '.o++++++++++o.',
      'o++++++++++++o',
      'o+++++++ooo++o',
      'o+++++++ooo++o',
      'o+++++++ooo++o',
      'o+++++++ooo++o',
      'o+++++++ooo++o',
      'o+++++++ooo++o',
      'o############o',
      'o############o',
      'o------------o',
      '.o----------o.',
      '..oooooooooo..',
    ],

    /* CONCENTRIC — coal keyline, 2px lit ring, 8x8 void, void opens forward. */
    ambusher: [
      '..oooooooooo..',
      '.o++++++++++o.',
      'o++++++++++++o',
      'o++oooooooo++o',
      'o++oooooooo++o',
      'o++oooooooo++o',
      'o++ooooooooooo',
      'o++ooooooooooo',
      'o++oooooooo++o',
      'o##oooooooo##o',
      'o##oooooooo##o',
      'o############o',
      '.o----------o.',
      '..oooooooooo..',
    ],

    /* HORIZONTAL — two lit slabs, coal seam, rear spine, raked front. */
    flanker: [
      '..oooooooooo..',
      '.o++++++++++o.',
      'o++++++++++++o',
      'o++++++++++++o',
      'o############o',
      'o############o',
      'o--ooooooooooo',
      'o--ooooooooooo',
      'o########ooooo',
      'o########ooooo',
      'o++++++++ooooo',
      'o++++++++ooooo',
      '.o+++++++oooo.',
      '..oooooooooo..',
    ],

    /* DIAGONAL — dense mid mass, one lit fissure corner to corner, front gill. */
    erratic: [
      '..oooooooooo..',
      '.o##########o.',
      'oo++o-#######o',
      'o#o++o-####ooo',
      'o##o++o-###ooo',
      'o###o++o-##ooo',
      'o####o++o-#ooo',
      'o#####o++o-##o',
      'o######o++o-#o',
      'o#######o++o-o',
      'o########o++oo',
      'o#########o++o',
      '.o#########o+.',
      '..oooooooooo..',
    ],

    /* FRONT/BACK — coal void, one lit head at the leading edge, rear nub. */
    stalker: [
      '..oooooooooo..',
      '.oooooo#####o.',
      'ooooooo-----oo',
      'ooooooo-++++oo',
      'ooooooo-++++oo',
      'ooooooo-++++oo',
      'ooooooo-++++oo',
      'ooooooo-++++oo',
      'ooooooo-####oo',
      'ooooooo-####oo',
      'o###oooooooooo',
      'o##ooooooooooo',
      '.oooooooooooo.',
      '..oooooooooo..',
    ],
  },
};
