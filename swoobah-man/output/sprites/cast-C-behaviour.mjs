/* SWOOBAH MAN — CAST C · BEHAVIOUR-LED
 *
 * Six characters as pixel grids, one canonical pose each, FACING RIGHT.
 * Drawn in the codebase's existing pixel grammar (drawAvatarPixels, game.js
 * ~1521-1560): one 1x1 fillRect per lit cell on integer coordinates.
 *
 * INK LEGEND (fixed, shared across all three designers):
 *   '.' transparent · '#' body · '+' light · '-' shade · 'o' dark (coal ink)
 *
 * THE MANDATE. Every silhouette here is derived from the hunter's ACTUAL target
 * rule in js/entities.js targetFor(), not from a wish to look different. The bar
 * is: having been caught once, does the shape tell you what it will do next?
 *
 * THE SIZE BUDGET, stated honestly. The shipped tile is 14.0px on a Pixel 7 and
 * sprites span ~1.75 tiles, so a 14-cell grid is ~24.5 device px: about 1.75
 * device px PER CELL. Therefore, hard rule applied throughout: no feature is
 * thinner than 2 cells in its smallest dimension, and every behavioural cue is a
 * WHOLE-BODY proportion (aspect, axis, where the mass sits, where the gap is) —
 * never an appendage. A 1px flourish does not exist at this size, so none was
 * drawn.
 *
 * COLOUR. Gold (money), volt (player + GATE), blood (Warden), orange and purple
 * are all unavailable, which leaves a VALUE RAMP, not five hues. The five hunter
 * bodies are therefore spread evenly down that ramp (0.85 / 0.71 / 0.56 / 0.44 /
 * 0.31 relative luminance) and alternate warm/cool, so value separates any two
 * that a corridor might crop to a similar blob.
 *
 * NO CHROMATIC ACCENT WAS TAKEN, and that is a decision, not an omission. The
 * brief allows one. Every hue that survives the bans lands next to something it
 * would be confused with at 14px: greens and mints sit beside volt #00F0FF (the
 * "is that me?" failure, the worst one available); yellow-greens and olives sit
 * beside gold #f0b542 in a field of gold dots — the exact failure README.md
 * already documents twice; teals collide with the wall face #17727d the sprite
 * is standing on. One safe-looking hue is not worth re-opening a failure this
 * board has already paid for. Silhouette and value carry it.
 *
 * CONTRAST ON BOTH GROUNDS. Bodies sit at 5.9:1 or better over corridor floor
 * #081a23. Over the mid-teal slab #17727d the darker two bodies fall to ~1.9:1,
 * which is why EVERY sprite carries a light rim along its top/left edge: that rim
 * is >=3.5:1 on the slab and is what keeps the silhouette closed when a hunter
 * crosses a lit wall. Coal 'o' is used ONLY inside the body (visor / intake), it
 * never touches the outer boundary — a coal edge would dissolve into the dark
 * floor and eat the silhouette.
 */

export const CAST = {
  meta: {
    author: 'C',
    strategy: 'behaviour-led',
    oneLine:
      'Each hunter is its target rule drawn as a whole-body proportion — where the mass sits, ' +
      'which diagonal it runs on, and how far its eye is from its body — so the five differ by ' +
      'gross silhouette axis (symmetric dart / reach-ahead / lateral I-beam / back-leaning tower / ' +
      'low ramp) before value is even considered.',
  },

  palette: {
    /* Fixed registry colour. Volt says "this is you". */
    player:   { body: '#00F0FF', light: '#7CFBFF', shade: '#00848C', dark: '#0D0F15' },

    /* Value ramp, brightest to darkest, alternating warm/cool.
     * chaser is the top of the ramp on purpose: it is the only hunter that goes
     * ELROY (game.js 356-367) and stops patrolling entirely, so it is the one
     * that must always be findable. It is flat — light === body — because there
     * is nothing above porcelain in the locked palette and, fittingly for the
     * hunter that wastes nothing, it spends only two inks plus its visor. */
    chaser:   { body: '#F2EEE4', light: '#F2EEE4', shade: '#C2B8A6', dark: '#0D0F15' },
    ambusher: { body: '#d7dce3', light: '#F2EEE4', shade: '#a7b0bc', dark: '#0D0F15' },
    flanker:  { body: '#C9C2B0', light: '#F2EEE4', shade: '#8f97a3', dark: '#0D0F15' },
    erratic:  { body: '#a7b0bc', light: '#d7dce3', shade: '#8f97a3', dark: '#0D0F15' },
    /* stalker is the bottom of the ramp — it hunts your past from behind and
     * low, so it is the one that should read as a shadow on the floor. It is
     * also the only hunter whose `shade` has to be coal: the locked palette has
     * no value between #8f97a3 and #0D0F15. That is fine HERE and nowhere else,
     * because the stalker's shaded cells are its ground line, which is exactly
     * where contactShadow() already darkens the slab; the same coal shade on a
     * mid-air body would crop its lower rim against the dark corridor floor.
     * Its legibility is carried by the long unbroken #c9d0d9 top edge (3.6:1
     * even over the lit teal slab). */
    stalker:  { body: '#8f97a3', light: '#c9d0d9', shade: '#0D0F15', dark: '#0D0F15' },
  },

  notes: {
    player:
      'js/entities.js updatePlayer() §7.2 CORNERING: "the player may begin turning BEFORE the ' +
      'tile centre and finish AFTER it... Hunters cannot do this; they turn only on tile centres, ' +
      'at 90 degrees." The player is therefore the only ROUNDED body in the cast — every hunter ' +
      'is cut on hard orthogonal or diagonal edges because every hunter turns on a square. The ' +
      '12x12 rounded core is the exact mask drawAvatarPixels already computes (qa^2+qb^2 <= 16), ' +
      'so this pose lands pixel-for-pixel on the silhouette the death-wind already inherits, and ' +
      'the coal INTAKE SLOT is cut open at the leading edge (game.js drawAvatar) rather than ' +
      'being a mouth about the centre. Volt, per registry.',

    chaser:
      "entities.js:57 — `case 'chaser': return { col: player.col, row: player.row };` It targets " +
      'the tile you are standing on, recomputed at every tile centre, and (game.js 364-367) it is ' +
      'the only hunter that goes ELROY: faster, and it stops honouring patrol at all. So it is ' +
      'drawn as the leanest thing in the cast — a dart that is perfectly symmetric about its own ' +
      'travel axis (no lateral mass anywhere, because it never deviates), tapering to a single ' +
      'point with ONE coal visor sitting dead on the centre line right behind that point: its ' +
      'eye is on the axis because its target is on the axis. The tail is notched forward like ' +
      'fletching so the mass reads as thrust rather than as a pyramid. PREDICTION FROM SHAPE: ' +
      'this one takes the shortest line to me and does not stop.',

    ambusher:
      "entities.js:59 — `case 'ambusher': return offsetAhead(player, 4);` It never targets you; " +
      'it targets a tile four ahead of your heading. That is the whole character, so the design ' +
      'is one gesture: the mass is dumped at the BACK of the box and a small head is thrown ' +
      'forward and up on a long neck, with the only coal visor in the entire sprite sitting in ' +
      'that far head — its eye is nowhere near its body. The raised, forward-thrown head also ' +
      'carries the up-quirk on line 38 (`case \'up\': return { col: player.col - n, row: ' +
      'player.row - n }`), which throws the aim diagonally up-and-back rather than straight up. ' +
      'PREDICTION FROM SHAPE: it is not coming to where I am, it is already at where I am going ' +
      '— turn early or it closes the corridor in front of me.',

    flanker:
      'entities.js:61-62 — `var pivot = offsetAhead(player, 2); return { col: 2 * pivot.col - ' +
      'chaser.col, row: 2 * pivot.row - chaser.row };` It is the only hunter that reads another ' +
      "hunter's tile, and it reflects through you to arrive on the side OPPOSITE the chaser. It " +
      'is drawn as the only laterally-massed hunter: two wide arms swept forward at the outer ' +
      'tips, above and below, with a thin waist and only a stub of nose on the travel axis, so ' +
      'nearly all of its area sits OFF the line it is moving along. It carries TWO visors, one ' +
      'per arm, because it is one half of a pincer and it is watching the flank, not the ' +
      'corridor. The waist gap is the largest hole in the cast and is what makes it unmistakable ' +
      'in a crowd. PREDICTION FROM SHAPE: this one does not arrive down the corridor I can see — ' +
      'it comes round the side, and it comes with the chaser.',

    erratic:
      'entities.js:65-66 — `var far = dist2({ col: hunter.col, row: hunter.row }, player) >= 64; ' +
      'return far ? { col: player.col, row: player.row } : hunter.patrol;` Not random: a BINARY ' +
      'flip at eight tiles. Far away it charges you; close up it abandons the chase and runs for ' +
      'its patrol corner (maze.js:88 — col 1, row 33, off the bottom-left). The shape is that ' +
      'contradiction held still: a top-heavy head-mass displaced BACKWARD over a narrow foot at ' +
      'the front, i.e. the body is already tipping away along the corner it flees to, while a ' +
      'short nose still points down the corridor at you. Two visors, deliberately misaligned in ' +
      'both height and depth, so the two halves of it are looking at different things. It runs ' +
      'on the opposite diagonal to the ambusher, which is what keeps those two apart in ' +
      'silhouette. PREDICTION FROM SHAPE: its heading is not a promise — get close and it drops ' +
      'me and leaves.',

    stalker:
      'entities.js:71 — `return hunter.trail || { col: player.col, row: player.row };` with ' +
      'game.js:302 `var trailTile = s.trail.length >= 20 ? s.trail[s.trail.length - 20] : null;` ' +
      'It hunts the tile you occupied twenty frames ago, so it cuts the corner you just turned ' +
      'instead of following you round it. The existing art note asks for LOW AND LONG and that ' +
      'is exactly right for a thing that reads the floor: it is the only sprite that does not ' +
      'use the top half of its box at all — a long ramp bottom-aligned against the corridor ' +
      'floor, tapering to a tail behind it (the trail it is standing in) and rising to a blunt ' +
      'head at the front. Its visor is the only WIDE, low, horizontal slit in the cast, set just ' +
      'above the ground line: it is scanning the floor, not the corridor. A single unbroken lit ' +
      'top edge runs the full length, which is its silhouette signature at 14px. PREDICTION FROM ' +
      'SHAPE: it is behind me and low, and it will be at the corner before I have finished ' +
      'turning it.',
  },

  sprites: {
    /* PLAYER 12x12 — rounded core (the cornering body) + coal intake slot cut
     * open on the leading edge. Lit top-left, shaded bottom-right, matching the
     * board light that contactShadow() already assumes. */
    player: [
      '..++++++++..',
      '.+########+.',
      '+##########-',
      '+##########-',
      '+########ooo',
      '+########ooo',
      '+########ooo',
      '-########ooo',
      '-##########-',
      '-##########-',
      '.-########-.',
      '..--------..',
    ],

    /* CHASER 14x14 — symmetric dart on the travel axis, one centred visor,
     * notched tail. Two inks plus coal: nothing wasted. */
    chaser: [
      '..............',
      '..............',
      '.###..........',
      '.#####........',
      '.#########....',
      '.###########..',
      '...#####oo####',
      '...#####oo##--',
      '.#########--..',
      '.#####----....',
      '.###--........',
      '.---..........',
      '..............',
      '..............',
    ],

    /* AMBUSHER 14x14 — mass at the back, head thrown forward and up, visor in
     * the head. It is not where it is looking. */
    ambusher: [
      '..............',
      '..........++++',
      '.........+#oo#',
      '.........##oo-',
      '.........----.',
      '.++++++++#....',
      '+#######-.....',
      '#######-......',
      '#######.......',
      '-######.......',
      '.-#####.......',
      '..-----.......',
      '..............',
      '..............',
    ],

    /* FLANKER 14x14 — lateral I-beam: two forward-swept arms, thin waist, stub
     * nose, one visor per arm. Almost all of its area is off the travel axis.
     *
     * POST-REVIEW CORRECTION (round 2 of the wiring review), 2 cells, applied
     * here and in the wired copy in js/game.js at the same time so the two stay
     * ink-for-ink identical. As authored, (10,2) and (10,11) were coal with a
     * TRANSPARENT neighbour each — (10,3) and (10,10) — which is the one thing
     * the header above says the cast never does. Coal #0D0F15 sits at 1.08:1 on
     * corridor floor #081a23, so a coal cell on the silhouette EDGE is a hole in
     * the outline rather than a visor: both arms lost a cell of their own
     * boundary on the dark floor, and this is the only sprite in the cast where
     * that happened. Corrected to the ink the board's fixed overhead light
     * implies for the edge each one sits on:
     *     (10,2)  'o' -> '-'   bottom edge of the upper arm  (shade)
     *     (10,11) 'o' -> '+'   top edge of the lower arm     (light)
     * Occupancy is unchanged at 100 lit cells — only the ink moved — so the
     * silhouette, the size test and the value ramp are all exactly as reviewed.
     * The visors become 3-cell L shapes and stay each other's 180-degree
     * partner, so the "two wide-set arm eyes" read (and the eaten state that
     * shows only them) survives; the flanker's eaten count is 6, not 8. */
    flanker: [
      '.....+++++++++',
      '...######oo##.',
      '..-------o--..',
      '.....+####....',
      '......+##-....',
      '......+##-....',
      '......+#####++',
      '......-#####--',
      '......-##-....',
      '......-##-....',
      '.....#####....',
      '..+++++++o++..',
      '...######oo##.',
      '.....---------',
    ],

    /* ERRATIC 14x14 — top-heavy, tipping backward over a narrow front foot,
     * nose still pointing at you, two misaligned visors. */
    erratic: [
      '.+++++++......',
      '.+####oo#.....',
      '.+####oo-.....',
      '..+######-....',
      '...+######-...',
      '....+####oo-..',
      '.....+###oo#-.',
      '......+######-',
      '......-####-..',
      '.......+##-...',
      '.......###-...',
      '........+#-...',
      '........##-...',
      '........--....',
    ],

    /* STALKER 14x14 — bottom half of the box only. Long low ramp, tail behind,
     * wide low visor scanning the floor, one unbroken lit top edge. */
    stalker: [
      '..............',
      '..............',
      '..............',
      '..............',
      '..............',
      '..............',
      '..............',
      '..........++++',
      '........++####',
      '......++#oooo#',
      '...+++###oooo#',
      '.++###########',
      '+############-',
      '.------------.',
    ],
  },
};
