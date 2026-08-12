/* SWOOBAH MAN — CAST D · THE SWOOBZ PLUSH ROSTER
 *
 * Six characters as pixel grids, one canonical pose each, FACING RIGHT, drawn
 * in the codebase's existing pixel grammar (drawAvatarPixels, js/game.js
 * ~1520-1560): one 1x1 fillRect per lit cell on integer coordinates.
 *
 * INK LEGEND (fixed, shared with casts A/B/C):
 *   '.' transparent · '#' body · '+' light · '-' shade · 'o' dark (coal ink)
 *
 * ── WHAT CHANGED FROM CAST C, AND WHY ──────────────────────────────────────
 * Cast C derived every silhouette from the hunter's TARGET RULE. It measures
 * well and it ships, but it is five abstract proportions — nobody's characters.
 * Cast D derives every silhouette from the ANIMAL in `characterpacman/`, and
 * keeps the behaviour reading as a second-order constraint on the POSE: which
 * way the animal is crouched, where it carries its tail, which way it leans.
 * The rule did not stop mattering; it stopped being the whole drawing.
 *
 * ── THE FAILURE THIS CAST IS DESIGNED AROUND ───────────────────────────────
 * output/sprites/README.md documents a paid test: the photoreal plush at the
 * real tile size resolves to "an orange dot on a white dot", and "the orange
 * beanie reads as a gold coin". Root cause: at a 200:1 downscale only the
 * LARGEST COLOUR MASS survives, and on all sixteen references the largest mass
 * is the SHARED UNIFORM — orange beanie, orange shades, white SWOOBZ hoodie.
 * Render that faithfully and six characters become one character six times.
 *
 * So the uniform is inverted from a colour mass into a GESTURE, and the species
 * takes the mass:
 *   · the beanie is a 2-3 cell band of the character's OWN light ink across the
 *     crown — never a shared hue, because a shared hue is the failure restated;
 *   · the sunglasses are one fully-enclosed coal band directly under it, which
 *     doubles as the visor every hunter in this game already wears;
 *   · the hoodie is implied by the light block on the chest — which on four of
 *     the six is also where the real animal is white, so it costs nothing;
 *   · the SWOOBZ wordmark is DROPPED, per the brief. It lives on the cabinet.
 * Every character wears the same THING (bright cap, dark bar, light front)
 * while no two share a colour, and the largest mass on each is its own fur.
 *
 * ── COLOUR: FOUR HUES + ONE NEUTRAL, ON A VALUE LADDER ─────────────────────
 * Cast C took no chromatic accent at all and said so honestly: every surviving
 * hue sat next to something it would be confused with. That was the right call
 * for abstract shapes and the wrong one for a roster, because "Tim's characters
 * repainted grey" is not the brief. Cast D spends hue, but only where the hue's
 * LUMINANCE puts it out of reach of what it could collide with. Measured
 * relative luminance of every body ink, against the four spoken-for colours:
 *
 *     gold  #f0b542  0.520     volt  #00F0FF  0.695
 *     blood #FF5D5D  0.299     wall  #17727d  0.137  (hue 186)
 *
 *   fox     ginger  #BF6A42  0.218  hue  20  — 2.4x darker than gold
 *   cat     grey    #ADB6C2  0.462  hue 213  — the deliberate neutral anchor
 *   panda   white   #F8F6F0  0.922  + charcoal #3F444E 0.057 — its own contrast
 *   monster blue    #6180DA  0.230  hue 225  — 3.0x darker than volt, +41 deg
 *   lizard  jade    #2E6644  0.105  hue 144  — 6.6x darker than volt, -40 deg
 *                                              and -42 deg off the wall's teal
 *
 * Nothing here is gold, light orange, volt, blood, purple, or the wall's teal.
 * Coal is used ONLY fully enclosed inside a body (validate.mjs gates this on
 * the five hunters) because a coal cell on the outline sits at 1.08:1 over
 * corridor floor #081a23 and eats the silhouette there.
 *
 * ── THE SIZE BUDGET, restated ──────────────────────────────────────────────
 * The shipped Pixel-7 tile is 14.0px and a sprite spans 1.75 tiles, so ONE CELL
 * IS 1.75 CSS PX. No feature anywhere in this cast is thinner than 2 cells.
 *
 * ── MEASURED, on the shipped instruments, against cast C ───────────────────
 *                                     cast C     cast D
 *   mean pairwise silhouette IoU       0.328      0.346    (D is 5% worse)
 *   worst (most alike) pair            0.52       0.45     (D is 13% better)
 *   worst player-vs-hunter pair        0.52       0.45     (D is 13% better)
 *   value spread across the five       0.472      0.588    (D is 25% better)
 *   closest hunter value pair          0.099      0.111    (D is 12% better)
 *   closest hunter to the PLAYER       0.058      0.104    (D is 79% better)
 * Read the trade plainly: cast C's abstract shapes were free to be a dart, an
 * I-beam and a ramp, and they win the MEAN by a hair. Six real animals are all
 * "a body with things attached", so the average pair is slightly more alike —
 * but the WORST pair, which is the one that decides whether two hunters can be
 * confused in a corridor, is meaningfully better, and so is every value number.
 */

export const CAST = {
  meta: {
    author: 'D',
    strategy: 'swoobz-plush-roster',
    oneLine:
      "Tim's six plush mascots as species silhouettes — rabbit ears, fox brush, cat pounce, panda " +
      'barrel, monster lean, lizard sprawl — with the shared orange uniform inverted from a colour ' +
      'mass (the documented "orange dot on a white dot" failure) into a 3-cell gesture in each ' +
      "character's OWN light ink, so the fur carries the mass and no two characters share a hue.",
  },

  palette: {
    /* Fixed registry colour, per Tim: the player must stay the only volt object
     * on the board. body === PAL.player and shade === PAL.playerDim, so the
     * existing stun dim-flash keeps the exact colour it has always used. */
    player:   { body: '#00F0FF', light: '#7CFBFF', shade: '#00848C', dark: '#0D0F15' },

    /* FOX. Dark ginger + the real animal's porcelain markings. See notes. */
    chaser:   { body: '#BF6A42', light: '#F2EEE4', shade: '#6B3320', dark: '#0D0F15' },
    /* GREY TABBY CAT. The one deliberate neutral — see notes.ambusher. */
    ambusher: { body: '#ADB6C2', light: '#E2E7ED', shade: '#7B848F', dark: '#0D0F15' },
    /* PANDA. Its shade IS its black, five stops under its body — the only
     * character in the cast whose two main inks are that far apart, which is
     * the whole reason a panda is worth casting at 14px. */
    flanker:  { body: '#F8F6F0', light: '#FFFFFF', shade: '#3F444E', dark: '#0D0F15' },
    /* SHAGGY BLUE MONSTER. Royal blue, deliberately far below volt. */
    erratic:  { body: '#6180DA', light: '#A6B9EE', shade: '#33478F', dark: '#0D0F15' },
    /* GECKO. Deep jade — the darkest mark in the cast, per its rule. */
    stalker:  { body: '#2E6644', light: '#8CC79E', shade: '#1B4229', dark: '#0D0F15' },
  },

  notes: {
    player:
      'THE WHITE RABBIT (characterpacman/photo_2026-05-11_21-02-46 (2)), tinted VOLT CYAN. Tim\'s ' +
      'call and it is the right one: two tall ears are the only silhouette in the folder that ' +
      'survives being drawn 2 cells wide, and the player must stay the sole volt object so a ' +
      'player can always find themselves. HOW IT READS AT 14px: two 2x4 vertical bars with a ' +
      '2-cell gap, set BACK over a fat plush body whose mass runs forward and down — the ears say ' +
      'rabbit, the back-sweep says "moving right". The beanie is the light-volt band across the ' +
      'crown between the ears (exactly where the reference plush wears it), the sunglasses are ' +
      'the enclosed coal band under it, the hoodie is the light chest. ' +
      'TWO WIRING COUPLINGS, STATED PLAINLY BECAUSE THEY ARE REAL AND NOT ART PREFERENCES. ' +
      '(1) This grid lights 84 of 144 cells where cast C\'s rounded box lit 132. validate.mjs\'s ' +
      '`seize === body` identity still holds automatically — both sides derive from this art via ' +
      'PLAYER_MASK / PLAYER_PX — but the SANITY FLOOR beside it, `seize - rest >= 130`, demands ' +
      '90% fill, and NO animal with two separated ears can reach it: a readable ear gap is 6 ' +
      'cells and the two shoulders outside the ears are 12 more, against a total budget of 14. ' +
      'That constant must be re-derived to 84 at wire time. (2) PLAYER_SLOT works today because ' +
      "cast C's body is exactly 4-fold symmetric, so only the aperture turns and the board's " +
      'fixed overhead light stays pinned. A rabbit is not 4-fold symmetric, so that trick stops ' +
      'being free: the slot rectangle {x1:11,y0:4,y1:7} maps onto the ear gap when the heading is ' +
      "'up'. Either move the aperture down to the muzzle rows and give the player left/up/down " +
      'poses, or keep the body world-fixed and carry heading on the slot for left/right only.',

    chaser:
      'THE FOX (photo_2026-05-11_21-02-45 (2)). Pointed snout forward, pure direct drive: the ' +
      'chaser targets the tile you are standing on, recomputed every tile centre, and it is the ' +
      'only hunter that goes ELROY and stops honouring patrol at all — so the rule that never ' +
      'deviates gets the animal built to run in a straight line. HOW IT READS AT 14px: the ' +
      'flattest quadruped in the cast, aspect 1.7, head and two wide-based TRIANGULAR ears at the ' +
      'top right, and a thick brush TAIL sweeping down and back to column 0 with a porcelain tip. ' +
      'Fox and cat are the classic confusion, so they are separated on the one axis that cannot ' +
      'be misread: the fox carries its tail LOW AND BEHIND at body height, the cat carries its ' +
      'HIGH AND ABOVE its back. Ears too — fox ears are 4 cells wide at the base tapering to 2, ' +
      "the rabbit's are parallel 2-wide bars. THE ORANGE PROBLEM, solved in value as instructed: " +
      'the fur is #BF6A42 at relative luminance 0.218. Gold #f0b542 is 0.520, so the fox is 2.4x ' +
      'DARKER than the coin it must not be, and the README failure was a LIGHT saturated orange ' +
      "sitting at gold's own luminance in a field of gold dots. There is no light orange anywhere " +
      'in this cast. Against blood #FF5D5D (0.299) the margin is thinner in luminance but wide in ' +
      'chroma — blood is a light desaturated pink-red at value 100%, this is a dark saturated ' +
      'earth at 75% — and the Warden is an instant scripted event, not a wandering hunter. The ' +
      'rest of the fox is the real animal: porcelain muzzle, throat, chest, belly and tail tip at ' +
      '32% of its cells, umber socks at 11%. So the mark is a dark warm wedge with a bright nose ' +
      'and a bright tail tip — a TWO-value animal, where a coin is one flat light value. STATED ' +
      'HONESTLY: ginger is still its largest single ink at 49%. That is the point of casting a ' +
      'fox, and it is why the luminance rather than the hue is doing the work.',

    ambusher:
      'THE GREY TABBY CAT (photo_2026-05-11_21-14-28 (2)). It never targets you — it targets four ' +
      'tiles ahead of your heading, so it is already where you are going. Therefore: THE POUNCE. ' +
      'HOW IT READS AT 14px: a crouch with a DIPPED BACK. Rows 2-6 between the haunches and the ' +
      'shoulders are empty, which is the largest hole in the cast and the thing that makes it ' +
      'unmistakable when a one-tile corridor crops it; the head is thrown forward-right carrying ' +
      'two triangle ears and the visor, and the TAIL IS RAISED at the back-left, a thick bar ' +
      'climbing to row 0. Head above the body line at one end, tail above the body line at the ' +
      'other, low mass between: that is a cat about to jump and it is nothing else. THE HUE: this ' +
      'is the ONE deliberate neutral, and it is a choice not a fallback. The roster only offers ' +
      'ginger (orange, banned), bengal (gold, banned), black (1.1:1 on corridor floor, invisible) ' +
      'and grey tabby — and next to a rust fox, a black-and-white panda, a blue monster and a ' +
      'jade lizard, one cool grey is the anchor that makes the other four read as hues instead of ' +
      "as a paint chart. #ADB6C2 is off AUTOMAT's locked cool-grey map. Literal tabby stripes are " +
      'deliberately NOT drawn: they are 1-cell features and 1-cell features do not exist at ' +
      '1.75px per cell — the coat is carried by value instead.',

    flanker:
      'THE PANDA (photo_2026-05-11_21-15-27). The only hunter that reads another hunter\'s tile ' +
      'and reflects through you to arrive on the side opposite the chaser — it arrives WIDE. HOW ' +
      'IT READS AT 14px: the widest mark in the cast, a barrel spanning all 14 columns at the ' +
      'shoulders, with a NARROWER head stepped in above it so the head reads as a head, two round ' +
      'dark ears on top, and two dark legs with a 5-cell gap between them under it. Dark banding ' +
      'top and bottom on a near-white body is a value signature nothing else here has, and it ' +
      'survives cropping: even a fragment is "the pale wide one with the dark ears". HEADING: ' +
      'ears set left of centre, muzzle and visor pushed right, mass tapering off the back-left. ' +
      'THE LIGHT-RIMMED EARS ARE DELIBERATE, not a stylisation: the panda\'s black #3F444E sits ' +
      'at 1.82:1 over corridor floor #081a23, so a solid black ear would dissolve exactly where ' +
      "the ear matters most. Each ear carries a light top row — which is what the board's fixed " +
      'overhead light would do to it anyway, and cast C already established that every sprite ' +
      'carries a light rim on its top edge. Its black stays OUT of the coal slot (it is `-`, not ' +
      '`o`) precisely so it is allowed to sit on the silhouette edge at all. The feet are light, ' +
      'not black — every plush in the reference folder wears white sneakers.',

    erratic:
      'THE SHAGGY BLUE MONSTER (photo_2026-05-11_21-04-55 (2) / (3)). Its rule is a binary flip ' +
      'at eight tiles: far away it charges you, close up it drops the chase and runs for its ' +
      'patrol corner off the bottom-left. The reference is the only character in the folder with ' +
      'no clear front — no snout, no ear line, just shag — so it is the one that should read as ' +
      'unstable. HOW IT READS AT 14px: that contradiction held still. The head is at the TOP ' +
      'RIGHT with the visor still pointed down the corridor at you, while the whole body is ' +
      'already toppling BACK AND DOWN-LEFT toward the corner it flees to, on the opposite ' +
      'diagonal to every other character; a shaggy arm juts out at the back over rows 6-8 and the ' +
      'left edge steps in and out rather than running clean. Two stubby legs at the bottom, no ' +
      'ears — a single raised limb, never a pair, because a pair at the top of a head is what ' +
      'every other animal here uses. THE BLUE PROBLEM: #6180DA is luminance 0.230 at hue 225. ' +
      'Volt #00F0FF is 0.695 at hue 184. So it is 3.0x DARKER and 41 degrees round from the ' +
      'colour that means "this is me", and it is a moderate-chroma royal blue against volt\'s ' +
      'maximum-chroma cyan: on the board the player GLOWS and this sits back. A bright cyan-blue ' +
      'would have been the "is that me?" failure, the worst one available; a navy would have been ' +
      '1.7:1 on the corridor floor and invisible. This sits between them at 4.7:1 on the floor. ' +
      'It is the closest hue call in the cast and it is stated as such rather than asserted away.',

    stalker:
      'THE GREEN LIZARD / GECKO (photo_2026-05-11_21-04-37). It hunts the tile you occupied ' +
      'twenty frames ago, so it cuts the corner you just turned instead of following you round ' +
      'it — it reads the floor, not the corridor. The reference is already the right shape: low, ' +
      'long, and the only character in the folder with its tail on the ground. HOW IT READS AT ' +
      '14px: it is the only sprite that never touches the top half of its box. Aspect 2.0, ' +
      'bottom-aligned against the corridor floor, with a broad flat head and a WIDE LOW VISOR at ' +
      'the front right, a body that tapers back, a tail running all the way out to column 0 and ' +
      'splayed feet under it. Nothing else in the cast lives down there, so it is identified by ' +
      'WHERE IT SITS before its shape has even resolved — which is why it posts the lowest IoU ' +
      'against every other character in the cast (0.08 to 0.39). THE HUE: #2E6644 is a jade at ' +
      'hue 144, luminance 0.105 — 5.0x darker than gold, 6.6x darker than volt, and 42 degrees ' +
      "off the wall's teal (#17727d, hue 186) on the opposite side from volt. THE HONEST WEAK " +
      'NUMBER IN THIS CAST: that body ink is only 2.6:1 over the corridor floor and 1.2:1 over ' +
      'the lit slab, and the whole mark averages 3.5:1 / 1.1:1 — the darkest and lowest-contrast ' +
      'character here. It is deliberate (it is the bottom of the value ladder and the thing that ' +
      'should read as a shadow on the floor) and it is carried by a light jade crown and tail-top ' +
      'at 9.1:1 on the floor and 2.9:1 on the slab, running the full length of its back as one ' +
      "unbroken lit edge. That is the same device cast C's stalker used, and cast C's version was " +
      'worse: its shade ink was coal at 1.08:1 along its entire ground line.',
  },

  sprites: {
    /* PLAYER 12x12 — THE WHITE RABBIT, volt. Ears back-swept (2 wide, 4 tall,
     * 2-cell gap), plush body, beanie band across the crown, enclosed coal
     * shades under it, light chest = the hoodie, shaded lower-right.
     * 84 lit cells of 144 — see notes.player for the wiring consequence. */
    player: [
      '..++..++....',
      '..##..##....',
      '..##..##....',
      '..##..##....',
      '..+######+..',
      '..++++++++..',
      '..##oooo###.',
      '..########+.',
      '..########--',
      '..#######---',
      '...####----.',
      '...--##--...',
    ],

    /* CHASER 14x14 — THE FOX. Aspect 1.7, the flattest quadruped here. Wide-
     * based triangular ears top right, porcelain muzzle at the leading edge,
     * brush tail sweeping down-back to column 0 with a porcelain tip, umber
     * socks. 63 cells: the leanest hunter, for the hunter that wastes nothing. */
    chaser: [
      '..............',
      '..............',
      '..............',
      '..............',
      '.........++.++',
      '.........##.##',
      '++......######',
      '+++.....++++++',
      '.++++..#ooooo#',
      '..###########+',
      '...########--.',
      '...--...---...',
      '..............',
      '..............',
    ],

    /* AMBUSHER 14x14 — THE GREY TABBY CAT, mid-pounce. Tail raised at the
     * back-left, head thrown forward-right with triangle ears, and the dipped
     * back between them: rows 2-6, columns 5-8, the largest hole in the cast. */
    ambusher: [
      '...+++........',
      '...###........',
      '...##....++.++',
      '...##....#####',
      '...##....+++++',
      '...###...#ooo#',
      '...####..#####',
      '..##########+.',
      '..#########-..',
      '...##...###...',
      '...##...###...',
      '..............',
      '..............',
      '..............',
    ],

    /* FLANKER 14x14 — THE PANDA. Widest mark in the cast: the shoulders span
     * all 14 columns, with a narrower head stepped in above so the head reads.
     * Light-rimmed dark ears on top, dark legs with a 5-cell gap under, white
     * sneakers. Ears left of centre + muzzle right = heading. */
    flanker: [
      '..............',
      '..............',
      '..............',
      '..............',
      '..+++...+++...',
      '..---...---...',
      '..++++++++++..',
      '..#oooooooo#..',
      '-############+',
      '-###########-.',
      '.###.....###..',
      '.###.....###..',
      '.++.......++..',
      '..............',
    ],

    /* ERRATIC 14x14 — THE SHAGGY BLUE MONSTER. Head and visor at the top right
     * still facing you; the whole body toppling back and down-left toward the
     * corner it flees to, on the opposite diagonal to everything else. Shaggy
     * arm out at the back, stepped left edge, two stubby legs, no ears. */
    erratic: [
      '.....+++++....',
      '....#######...',
      '....+++++++...',
      '....#oooooo#..',
      '...########+..',
      '..#########...',
      '++########....',
      '.+#######-....',
      '++######-.....',
      '..+##..##.....',
      '..-##..##-....',
      '..............',
      '..............',
      '..............',
    ],

    /* STALKER 14x14 — THE GECKO. Bottom-aligned, top seven rows unused, aspect
     * 2.0. Broad flat head and wide low visor at the front, tail out to column
     * 0, splayed feet. One unbroken lit top edge is its signature. */
    stalker: [
      '..............',
      '..............',
      '..............',
      '..............',
      '..............',
      '..............',
      '..............',
      '........+++++.',
      '.......#######',
      '.......#ooooo#',
      '...##########.',
      '.++########--.',
      '++########---.',
      '.++##---..--..',
    ],
  },
};
