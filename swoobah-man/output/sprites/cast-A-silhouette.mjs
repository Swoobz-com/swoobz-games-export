/* CAST A — SILHOUETTE-LED.
 *
 * Five hunters differentiated by OUTLINE and MASS DISTRIBUTION first. The bar
 * this set is designed against: cut every hunter out as pure black, with zero
 * interior detail, and all five are still nameable. Value and the coal visor
 * are support, not the carrier.
 *
 * The five mass archetypes, deliberately chosen to be mutually exclusive:
 *   chaser    DENSE + FRONT-HEAVY   convex ram, no concavity anywhere
 *   ambusher  TALL + TOP-HEAVY      narrow stalk under a forward cantilever
 *   flanker   FORKED                thin crescent split around a deep frontal notch
 *   erratic   SPIKY                 the only jagged outline; six spikes, no clean axis
 *   stalker   LOW + LONG            7 rows tall, 14 wide; the only flat one
 *
 * Ink legend (fixed, shared by all three designers):
 *   '.' transparent   '#' body   '+' light   '-' shade   'o' dark (coal / visor)
 *
 * Lighting grammar: the board lights from above (contactShadow drops its ellipse
 * below every object), so '+' lives on the top-facing edge and '-' on the
 * bottom-facing edge of every character. One rule, six characters — that is what
 * keeps them one cast instead of six stickers.
 *
 * NO chromatic accent is spent. See meta.oneLine and notes.palette below.
 */

export const CAST = {
  meta: {
    author: 'A',
    strategy: 'silhouette-led',
    oneLine: 'Five mutually exclusive mass archetypes — dense-front-heavy, tall-top-heavy, forked, spiky, low-and-long — so the five are named from a black cutout before any value or visor is read.',
  },

  /* Value ramp only. Five steps of luminance across the two locked neutral
   * families (warm porcelain/greige, cool grey), each with its own light and
   * shade so every character carries its own top rim and its own underside.
   * Coal is the shared visor ink — the one thing all six have in common, which
   * is what makes them read as one cast.
   *
   * Nothing here is gold (#f0b542), volt (#00F0FF), blood (#FF5D5D), orange or
   * purple. The player owns volt alone. */
  palette: {
    player:   { body: '#00F0FF', light: '#7CFBFF', shade: '#00848C', dark: '#0D0F15' },
    chaser:   { body: '#F2EEE4', light: '#FBF8F2', shade: '#A79E8C', dark: '#0D0F15' },
    ambusher: { body: '#D7DCE3', light: '#EDF1F6', shade: '#7E8794', dark: '#0D0F15' },
    flanker:  { body: '#A7B0BC', light: '#C9D0D9', shade: '#6E7783', dark: '#0D0F15' },
    erratic:  { body: '#C9C2B0', light: '#E4DECB', shade: '#8A8471', dark: '#0D0F15' },
    stalker:  { body: '#8F97A3', light: '#B9C0CA', shade: '#6B7380', dark: '#0D0F15' },
  },

  notes: {
    palette:
      'NO chromatic accent spent, on purpose. A hue on one of five differentiates ' +
      'exactly one character and does nothing for the other four, and it would let ' +
      'this set be judged on the hue rather than on the shapes — which is the one ' +
      'thing the mandate is testing. Every hunter is a step on a five-stop value ' +
      'ramp: porcelain (chaser, brightest/warmest) > cool light (ambusher) > warm ' +
      'greige (erratic) > cool mid (flanker) > cool dark (stalker). Measured on the ' +
      'corridor floor #081a23 every body sits between 6:1 and 14:1. Against the ' +
      'mid-teal slab #17727d the four brightest sit 2.6:1-4.9:1; stalker\'s body is ' +
      '1.9:1 there, which is why its whole top half is the light tone (3.1:1) — the ' +
      'lit rim is what carries its edge where it overlaps a wall.',

    player:
      'Kept as the rounded 12x12 core the engine already collides with and already ' +
      'winds down from at death — but the intake slot now CUTS the outline instead ' +
      'of being painted on it. Rows 4-7 of the leading edge are gone entirely, three ' +
      'deep, with one column of coal behind them as the throat. In pure cutout that ' +
      'is a solid rounded block with a rectangular bite taken out of its front: no ' +
      'hunter is a rounded block, and the bite alone states the heading. Volt is the ' +
      'registry colour and is not shared.',

    chaser:
      'THE WEDGE. The only fully convex hunter — no notch, no spike, no concavity ' +
      'anywhere — and by a wide margin the densest (63% of its 14x14 cell against ' +
      '34-49% for the rest), ' +
      'for the rest), so it is the one that reads as a solid weight even at a glance. ' +
      'Tall flat back, one continuous taper to a point that is always aimed at your ' +
      'tile, which is literally its whole AI (entities.js: `{col: player.col, row: ' +
      'player.row}` — no offset, no pivot, no trail). A wedge is the shape of no ' +
      'cleverness. First draft of this one came back a right-leaning diamond, which ' +
      'was both the old placeholder and heading-ambiguous; the flat back is what ' +
      'fixes the heading, because a taper only points one way once the other end is ' +
      'a wall. Its visor is the only VERTICAL one in the cast: a 2x6 coal slot ' +
      'standing across the direction of travel, like a blade going in.',

    ambusher:
      'THE OVERHANG. Tall (all 14 rows) and narrow (five columns for eight of them), ' +
      'with the entire upper mass cantilevered FORWARD six pixels past the stalk it ' +
      'stands on — a hood about to break over a point ahead of you. That is ' +
      '`offsetAhead(player, 4)` drawn as a body: the thing is not above you, it is ' +
      'above where you are going. It is the only silhouette whose weight is at the ' +
      'top, and the only one narrower than it is tall. The visor is a slit tucked ' +
      'under the overhang, so the head reads as looking down at the tile it has ' +
      'already claimed.',

    flanker:
      'THE PINCER. The only FORKED silhouette: a thin spine at the back throwing two ' +
      'arms forward around a deep empty notch that opens to the right. Its target is ' +
      'the chaser\'s position mirrored through a pivot two tiles ahead of you ' +
      '(entities.js `2*pivot - chaser`), i.e. it is structurally the far side of a ' +
      'pair — so its body is a shape with two sides and nothing in the middle. It is ' +
      'also the lightest-mass hunter; where chaser is a solid block of the same bbox, ' +
      'this is four pixels of thickness bent around a hole. Top arm lit, bottom arm ' +
      'body-tone, one small coal eye at the back of the notch looking out through it.',

    erratic:
      'THE BURST. The only JAGGED outline — six spikes off an off-centre core, no two ' +
      'the same length, top and bottom deliberately not mirrored. Nothing else in the ' +
      'cast has a spike, so it is named from a cutout instantly. Its AI flips between ' +
      'charging your tile and running to a fixed patrol corner depending on an ' +
      'eight-tile radius (entities.js `far ? player : hunter.patrol`), which is a body ' +
      'with no settled axis. Heading is carried by the one spike that is longer than ' +
      'the rest, driven straight forward, plus a visor that is STAGGERED across two ' +
      'rows rather than level — the only broken visor in the set.',

    stalker:
      'THE LOW ONE. Seven rows tall and all fourteen wide — a 2:1 slab where every ' +
      'other hunter is roughly square or taller than wide. It hugs the floor, points ' +
      'its snout up at the front and drags a tapered tail off the back edge, because ' +
      'it is chasing `hunter.trail` — the tile you were on, not the tile you are on. ' +
      'It should read as something following the ground rather than following you. ' +
      'Darkest value in the cast, which is also the lurking one. Visor is a 3x2 coal ' +
      'slit set into the snout and held down on the body line — lying flat, where ' +
      'chaser\'s stands upright. Honest weakness: at 1.9:1 its body is the lowest ' +
      'contrast in the set against the mid-teal wall slab, so its lit top half (3.1:1) ' +
      'is doing the work wherever it clips a wall. On the corridor floor it lives on ' +
      'it is 6.0:1 and fine.',
  },

  sprites: {
    /* PLAYER 12x12. Rounded block, jaw cut open three deep on the leading edge. */
    player: [
      '..++++++++..',
      '.++++++++++.',
      '############',
      '############',
      '########o...',
      '########o...',
      '########o...',
      '########o...',
      '############',
      '------------',
      '.----------.',
      '..--------..',
    ],

    /* CHASER 14x14. Solid convex wedge, tall flat back, point aimed forward. */
    chaser: [
      '..............',
      '.+++++........',
      '.++++++++.....',
      '+#####++++....',
      '+#######oo++..',
      '########oo+++.',
      '########oo###+',
      '########oo###-',
      '########oo---.',
      '-#######oo--..',
      '-#####----....',
      '.--------.....',
      '.-----........',
      '..............',
    ],

    /* AMBUSHER 14x14. Narrow stalk, hood cantilevered forward over the top. */
    ambusher: [
      '.....++++++++.',
      '....++++++++++',
      '...###########',
      '...####oooo##.',
      '...####oooo...',
      '...######.....',
      '...#####......',
      '...#####......',
      '...#####......',
      '...#####......',
      '...#####......',
      '..------......',
      '..------......',
      '.-------......',
    ],

    /* FLANKER 14x14. Thin crescent forked around a deep frontal notch. */
    flanker: [
      '.......+++++++',
      '....+++++++++.',
      '...+++++++....',
      '..#####.......',
      '.#####........',
      '.####.........',
      '###oo.........',
      '###oo.........',
      '.####.........',
      '.#####........',
      '..#####.......',
      '...#######....',
      '....#########.',
      '.......-------',
    ],

    /* ERRATIC 14x14. Six-spike burst, staggered visor, no settled axis. */
    erratic: [
      '.......++.....',
      '....+..++.....',
      '....++.+++....',
      '....++++++....',
      '...########...',
      '..#####oooo#..',
      '######oooo####',
      '...##########.',
      '...########...',
      '....------....',
      '...--...---...',
      '...--....--...',
      '...-.....--...',
      '...-..........',
    ],

    /* STALKER 14x14. Seven-row slab, snout up at the front, tail off the back. */
    stalker: [
      '..............',
      '..............',
      '..............',
      '..............',
      '.........+++++',
      '.......+++++++',
      '.#########ooo#',
      '##########ooo#',
      '.#############',
      '...----------.',
      '.....-----....',
      '..............',
      '..............',
      '..............',
    ],
  },
};
