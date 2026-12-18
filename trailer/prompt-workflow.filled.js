// trailergame · prompt-authoring workflow (3 drafts -> 3-lens judge panel -> synthesis -> preflight loop).
// This is a Workflow-tool script, not a Node module: top-level await/return are valid in that runtime
// (node --check will complain about the top-level return; ignore it). Date.now()/Math.random() are unavailable.
// Fill the four placeholders, then pass the whole script inline to the Workflow tool:
export const meta = {
  name: 'trailergame-prompts',
  description: 'Rewrite the Swoobz H3 Max hype-trailer prompt sheet for the current game: 3 drafts, 3-lens judges, synthesis, preflight loop',
  phases: [
    { title: 'Draft', detail: '3 independent rewrites from different angles' },
    { title: 'Judge', detail: '3 lenses score every draft and name grafts' },
    { title: 'Synthesize', detail: 'winner + grafts -> final md + JSON' },
    { title: 'Preflight', detail: 'mechanical checks, loop until clean' },
  ],
}

const SKILL = 'C:/Users/Erstr/.claude/skills/trailergame'
const CONTEXT = `
You are producing the hype INTRO VIDEO prompt sheet for a Swoobz game, using MiniMax H3 Max on fal.ai, in EXACTLY the
prompting grammar Tim measured on the Sentinel trailer. Read, in this order:
- ${SKILL}/templates/SOURCE-sentinel-sheet.md   (the grammar to preserve, verbatim rules at the bottom)
- ${SKILL}/templates/EXAMPLE-yureii-sheet.md    (a finished rewrite for another game: copy its SHAPE, never its content)
- C:/Users/Erstr/.claude/memory/motion-prompts-need-a-clock-not-adjectives.md and C:/Users/Erstr/.claude/memory/ai-video-clip-generation-craft.md
- C:/Users/Erstr/.claude/memory/fal-minimax-h3max-hype-trailer-grammar.md (measured lessons, including the scenery-ban glyph fix)

GAME CONTEXT (brief + reference map, written by the operator after looking at the art):
GAME: STANDOFF (Swoobz Original). Season brand on the map header: RONIN ZERO (not a character).

ONE-LINER: Rock-paper-scissors rebuilt as a Mortal Kombat / Street Fighter duel. Both fighters secretly pick
STRIKE, THROW or BLOCK on a three-second timer. Strike beats Throw, Throw beats Block, Block beats Strike, same
pick is a CLASH. The loser drops one health pip; rounds are best-of-three with full arcade presentation: "ROUND
ONE... FIGHT!", hit-stop on every landed blow, a K.O. slam, a victory pose. Never say rock, paper or scissors in
any prompt: the game's vocabulary is STRIKE / THROW / BLOCK only.

SIGNATURE MECHANIC: the secret pick. Two fighters square off, the timer runs, both commit at once, the triangle
resolves, one of them eats the hit. It is a stare-down that explodes.

FEATURE LADDER (player order): Versus CPU quick duel -> CONQUEST, the ten-stage campaign map. Ten hand-built
bosses, each with its own arena and its own animated clip kit; beat a boss and that boss becomes playable. The
ladder, in order (node name / boss / arena):
 1 KUROHAMA DOCKS / SORA YARI / LANTERN JETTY (docks)
 2 ASHEN TORII / ONI TETSUBO / ASH GARDEN COURT (torii)
 3 WHISPERING BAMBOO / THORN WARDEN / BAMBOO STREAM (bamboo)
 4 SNOWFANG PASS / HOLLOW PALE / TORCHLIT PASS (snowfang)
 5 KAWA CROSSING / SATOSHI ODACHI / RIVERBANK FORD (kawa)
 6 HOLLOW SHRINE / ECLIPSE OFUDA / HOLLOW BELL COURT (shrine)
 7 BURNED PAGODA / IR-37 PINK TESSEN / EMBER PAGODA (pagoda)
 8 RED MIST GORGE / IR-56 LION-SERPENT / RED MIST BASIN (gorge)
 9 CRIMSON GATES / LADY KUROTACHI / MOAT BRIDGE (moat)
10 ZERO CITADEL / IR-48 HEX PAPER LORD / SCARLET SANCTUM (sanctum)  <- THE FINAL BOSS. He closes the trailer.
Enemy defense reads as a SHIELD (deflection beat) or as BULK (a longer health bar). No bonus buys, no scatters,
no reels: this is a fighting-game story, not a jackpot machine. Bosses are season bosses, not loot pinatas.

THE LOOK (this is NOT the YUREII cel-shaded look; re-theme completely):
 AAA fighting-game cinematic. Realistic PBR game-render characters (the references ARE 3D renders: armour with
 real specular, leather, lacquer, wet stone), photographic dark-fantasy arenas, volumetric fog, embers. Think a
 modern Mortal Kombat character-reveal trailer, not anime, not ukiyo-e, not cartoon. So the negative tail for THIS
 game must NOT say "no photoreal" or "no 3D render"; instead it bans: cel-shading, anime line art, cartoon, flat
 ink, chibi, glossy corporate 3D, plastic toy look, film grain.
 Light sources (max two): (1) warm fire light: red paper-lantern strings, torches, embers, the crimson sanctum
 banners; (2) cold teal-cyan: the moat's mist, the shrine's blue lanterns, the snow pass, and the game's own
 accent, the STANDOFF cyan (#29e6ff, an ice-blue-to-cyan gradient). Accent hues: blood red, cyan, gold trim.
 Materials: black lacquered armour, wet cobbles and planks, iron chains and hanging iron cages, rope, banners.
 The transition device (this game's equivalent of the hitodama ring; ONE nameable object, no letterforms):
 "the strike flash": a single slash of ice-cyan blade-light that whips across the frame between cuts, leaving
 a cyan afterglow. It can also crack the black void open in the stings.
 Impact grammar: every landed hit is a hit-stop (one frozen frame of impact, then a white-cyan flash, then
 screen shake). A K.O. is a slam to black.

DO NOT PUBLISH (never in any prompt): RTP, house edge, multipliers, stake sizes, "96%", "casino", "gambling",
"bet", prices, node numbers as digits, "rock paper scissors", the package name "frozen-requiem", "Frozen
Requiem", "demo", "Vercel".

CANDIDATE HERO STATEMENTS (<= 3 words, ALL CAPS, all from the game's own copy: title screen, pick buttons,
round banners, map header, node names). Pick five for the text-slam shot:
 "STRIKE"  "THROW"  "BLOCK"  "STRIKE THROW BLOCK"  "FIGHT"  "K.O."  "CONQUEST"  "TEN BOSSES"
 "ZERO CITADEL"  "RONIN ZERO"  "FINAL BOSS"  "PRESS TO BEGIN"  "STANDOFF"  "CLASH"
Typography of record: Anton, ultra-condensed heavy sans, skewed 5 degrees, ice-blue-to-cyan vertical gradient
fill, hard black drop shadow (this is what the STANDOFF wordmark in Image fal-10-logo.jpg looks like).
Do not use "ROUND 1" (digit). Do not use "PLAY SAFE".

DELIVERABLE SHAPE OVERRIDE FOR THIS GAME (Tim: "use the coolest fitting characters and ALL the backgrounds,
and the final boss as the final boss"). There are TEN arenas and six chosen fighters, more than one montage can
hold on-model, so the montage is split into TWO reference-to-video shots, and the finished cut is
montage-A, montage-B, text slams, logo sting, Swoobz ident (about 38 s instead of 32 s):
 - shot-1 · montage A "THE LADDER" (reference-to-video, 10 s, "quality", max 9 references): the hero
   ECLIPSE OFUDA fighting up the first half of the ladder. References: fal-01 (hero), fal-05 (ONI TETSUBO),
   fal-06 (LADY KUROTACHI), fal-07 (LICH SCYTHE), and the arenas fal-02 docks, fal-12 torii, fal-13 bamboo,
   fal-14 snowfang, fal-15 kawa. Every arena gets at least one cut. Duels are one-on-one, never a crowd.
 - shot-2 · montage B "THE CITADEL" (reference-to-video, 10 s, "quality", max 9 references): the second half of
   the ladder building to the FINAL BOSS. References: fal-01 (hero), fal-08 (IR-56 LION-SERPENT),
   fal-09 (IR-48 HEX PAPER LORD, the final boss), and the arenas fal-16 shrine, fal-17 pagoda, fal-18 gorge,
   fal-03 moat, fal-04 sanctum. The LAST cuts are the boss in the SCARLET SANCTUM: he snaps the crimson war-fan
   open, the hero and the boss square off, a strike flash, a hit-stop, and the final frame is the boss's glowing
   red oni mask filling the frame. He is the climax; nobody appears after him.
 - shot-3 · text slams (text-to-video, 8 s, "balanced", zero references): five statements from the list.
 - shot-4 · STANDOFF logo sting (reference-to-video, 6 s, "balanced"): Image 1 = fal-10-logo.jpg.
 - shot-5 · Swoobz ident (reference-to-video, 6 s, "balanced"): Image 1 = fal-11-swoobz.jpg.
 Both montages carry no quoted words at all (pure action). The style block goes on every call.

GLYPH HAZARDS SPECIFIC TO THIS GAME (ban the OBJECTS that carry writing): the hero's and the boss's hats hang
paper talisman strips (call them "plain paper strips with no writing"); the docks carry strings of red paper
lanterns (in the montage say "plain red paper lanterns with no writing"); the sanctum hangs crimson banners
("plain crimson banners with no crest and no writing"); the torii court has stone lanterns and a torii gate.
In the two stings: the black void stays EMPTY of scenery: no lanterns, no banners, no paper strips, no
signboards, no torii, no fans, no masks, no faces, nothing with writing on it appears before the wordmark.

REFERENCE MAP (describe the FILE, what the picture shows; all cut-outs sit on pure black):
 Image fal-01-character.jpg = ECLIPSE OFUDA, the hero. Side profile facing right. A woman with pale skin, a long
   white ponytail with a green streak, a wide conical straw kasa hat with paper strips hanging from its brim,
   a long black coat with fine gold trim and a high collar, black trousers, black boots. She rests both hands on
   the pommel of a katana whose tip touches the ground in front of her. Calm guard stance.
 Image fal-02-scene-a.jpg = LANTERN JETTY (docks): a wooden pier at night under strings of glowing red paper
   lanterns, a circle drawn on the wet planks, red fog, a lighthouse far behind, boats and barrels at the sides.
 Image fal-03-scene-b.jpg = MOAT BRIDGE (moat): a stone bridge over a moat of glowing teal mist leading to a
   dark pagoda fortress with warm lit windows, hanging iron cages on chains left and right, night sky.
 Image fal-04-scene-c.jpg = SCARLET SANCTUM (sanctum): the inside of a wooden dojo hall, tall crimson banners
   hanging from the rafters, hard shafts of red light through slatted windows, a circular wooden fighting floor,
   weapon racks at the walls.
 Image fal-05-extra-1.jpg = ONI TETSUBO: a huge red-skinned oni with two ivory horns, fanged underbite, rope
   belt, bare torso, iron shin guards, swinging a long spiked iron club (tetsubo) two-handed. Facing right.
 Image fal-06-extra-2.jpg = LADY KUROTACHI: a slim woman in full black plate armour with thin blood-red light
   lines along every plate, a horned black helmet hiding her face, holding a katana point-down at her side.
   Facing right.
 Image fal-07-extra-3.jpg = LICH SCYTHE: a skeletal lich in torn purple robes and a bronze crown with a purple
   flame burning above the skull, glowing purple eyes, holding a long bone scythe, a chain hanging from one hand.
 Image fal-08-extra-4.jpg = IR-56 LION-SERPENT: a gold-and-green armoured mecha lion-man, a metal lion mane,
   green armour panels, a long serpent tail, a huge cleaver blade with a chain in his fists, low wide stance.
 Image fal-09-extra-5.jpg = IR-48 HEX PAPER LORD, the FINAL BOSS: a black-and-crimson armoured oni samurai, a
   wide black kasa hat with two horns and paper strips hanging from the brim, a glowing red oni mask with a
   fanged grin, a large open crimson war-fan rimmed with gold hexagons held up beside his head, a short blade
   at the hip. Facing right, red light-lines on the black armour.
 Image fal-10-logo.jpg = the STANDOFF wordmark: eight heavy condensed capitals, skewed, ice-blue-to-cyan
   vertical gradient, on black. Exactly "STANDOFF", nothing else.
 Image fal-11-swoobz.jpg = the Swoobz wordmark on black: white letters, the two O's replaced by an orange
   infinity-style link glyph.
 Image fal-12-scene-d.jpg = ASH GARDEN COURT (torii): a grey ash-covered courtyard, a large weathered stone
   torii gate at the far end, dead trees, stone lanterns, ash falling, everything desaturated grey.
 Image fal-13-scene-e.jpg = BAMBOO STREAM (bamboo): a dark bamboo forest lit teal-green, an old wooden torii
   and a stone lantern on the left, a mossy stone path, low mist.
 Image fal-14-scene-f.jpg = TORCHLIT PASS (snowfang): a snow-covered mountain pass at blue night, burning
   torches on both sides, stone steps, falling snow, ruined walls.
 Image fal-15-scene-g.jpg = RIVERBANK FORD (kawa): a muddy river crossing under an amber-and-grey storm sky,
   a broken wooden torii, torn banners on poles, reeds, wreckage.
 Image fal-16-scene-h.jpg = HOLLOW BELL COURT (shrine): a mossy shrine courtyard at blue night, a huge bronze
   temple bell hanging from a wooden frame in the centre, blue stone lanterns, overgrown ruins.
 Image fal-17-scene-i.jpg = EMBER PAGODA (pagoda): a burned-out pagoda skeleton still glowing with fire and
   embers, charred beams, ash ground, orange fire light.
 Image fal-18-scene-j.jpg = RED MIST BASIN (gorge): a canyon of red rock filled with blood-red mist, carved
   stone faces in the cliffs, a rope bridge high above, broken weapons in the dirt.


The reference images live in C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/streetfighter/trailer/refs (LOOK at every one with the Read tool before writing a single trait).

MODEL FACTS: minimax/h3-max/reference-to-video (reference_image_urls referred to as Image 1..N in order; fewer = more on-model)
and minimax/h3-max/text-to-video; duration int 6-10; resolution 768P; aspect_ratio 16:9; prompt_expansion_mode "balanced" | "quality";
enable_safety_checker false; native audio on every clip.

THE GRAMMAR TO PRESERVE:
1. Write the CUT LIST into the prompt: "SMASH CUT ...; CUT ...; CUT ...; final frame: ..." (~9 beats per 10 s).
2. "Image N is <5-6 traits that the PICTURE actually shows>" + "Keep all N exactly consistent with their references".
3. Every word that must be spelled is quoted, <= 3 words, ALL CAPS, on expansion "balanced"; "quality" only for the pure-action montage.
4. Never numeric / legal / paragraph copy. Hero words only.
5. ONE shared style block appended to every call, with a negative tail (no coins, no confetti, no crowd of faces, no UI, no watermark,
   no glossy corporate 3D, no slot reels/slot machine, no photoreal, no film grain) re-themed to this game's look.
6. Stings end with: "No letters, glyphs or symbols may appear before the logo/wordmark, and it is never assembled piece by piece."
   AND the measured scenery ban: "The black void stays empty of scenery: no lanterns, no signboards, no paper, no banners,
   nothing with writing on it appears before the logo" (adapt the object list to this game's world; ban the OBJECTS that carry writing).
7. Register: translate "bosses are season bosses, not loot pinatas" to this game: it is a <genre> story, not a jackpot machine.

MOTION LAWS: every beat = actor + transitive verb + distance as a fraction of frame + completion time; head beat "on the very first frame";
the ONLY tolerated slowness words are one "slow motion then speed-ramps to full speed" beat in the montage and "holds dead still and sharp
for the final second" as a sting close; no loop-contract language (nothing loops in a trailer); atmosphere written as scenery does not animate.

DELIVERABLE SHAPE: style block, then
- Shot 1 · montage (reference-to-video · 10 s · "quality"): Image 1 = the main character, Image 2 = base background, Image 3 = feature/bonus
  background (if present). Extras (secondary characters) only if the on-model risk is justified; max 5 references.
- Shot 2 · text slams (text-to-video · 8 s · "balanced"): five quoted statements <= 3 words in this game's typography, from the game's own copy.
- Shot 3 · game-logo sting (reference-to-video · 6 s · "balanced"): Image 1 = the logo of record.
- Shot 4 · Swoobz ident (reference-to-video · 6 s · "balanced"): Image 1 = the Swoobz wordmark, restyled to this game's look.
- A rewritten "Rules that made it work" section.
Each prompt is a complete ready-to-send string WITHOUT the style block pasted in (it is appended at generation time).
`

const DRAFT_SCHEMA = {
  type: 'object', required: ['style_block', 'shots', 'rules'],
  properties: {
    style_block: { type: 'string' },
    shots: { type: 'array', items: { type: 'object',
      required: ['id', 'title', 'endpoint', 'duration', 'expansion_mode', 'references', 'prompt', 'rationale'],
      properties: { id: { type: 'string' }, title: { type: 'string' }, endpoint: { type: 'string' }, duration: { type: 'integer' },
        expansion_mode: { type: 'string' },
        references: { type: 'array', items: { type: 'object', required: ['slot', 'file'], properties: { slot: { type: 'string' }, file: { type: 'string' } } } },
        prompt: { type: 'string' }, rationale: { type: 'string' } } } },
    rules: { type: 'array', items: { type: 'string' } },
  },
}
const JUDGE_SCHEMA = {
  type: 'object', required: ['scores', 'winner', 'grafts', 'defects'],
  properties: {
    scores: { type: 'array', items: { type: 'object', required: ['draft', 'total', 'notes'], properties: { draft: { type: 'string' }, total: { type: 'number' }, notes: { type: 'string' } } } },
    winner: { type: 'string' },
    grafts: { type: 'array', items: { type: 'object', required: ['from_draft', 'shot', 'what', 'why'], properties: { from_draft: { type: 'string' }, shot: { type: 'string' }, what: { type: 'string' }, why: { type: 'string' } } } },
    defects: { type: 'array', items: { type: 'object', required: ['draft', 'shot', 'issue', 'fix'], properties: { draft: { type: 'string' }, shot: { type: 'string' }, issue: { type: 'string' }, fix: { type: 'string' } } } },
  },
}
const PREFLIGHT_SCHEMA = {
  type: 'object', required: ['pass', 'issues', 'slowness_words_found', 'quoted_statements'],
  properties: {
    pass: { type: 'boolean' },
    issues: { type: 'array', items: { type: 'object', required: ['shot', 'severity', 'issue', 'fix'], properties: { shot: { type: 'string' }, severity: { type: 'string' }, issue: { type: 'string' }, fix: { type: 'string' } } } },
    slowness_words_found: { type: 'array', items: { type: 'string' } },
    quoted_statements: { type: 'array', items: { type: 'string' } },
  },
}

const ANGLES = [
  { key: 'lore', angle: 'THE LORE-FAITHFUL EDITOR. Every cut must come from something the game actually does (its signature mechanic, its feature ladder, its scatter/trigger, its bonus). Use the fact sheet\'s own words for the text slams. Prefer character + backgrounds only.' },
  { key: 'kinetic', angle: 'THE KINETIC TRAILER CUTTER. Maximise measurable motion per second: every cut names an actor, a transitive verb, a distance as a fraction of frame and a completion time. Zero slowness words except the single speed-ramp beat. You may add extras as Image 4/5 for ONE beat if it earns its place.' },
  { key: 'onmodel', angle: 'THE ON-MODEL REFERENCE DISCIPLINARIAN. The character in every cut must be unmistakably the reference and the world unmistakably the backgrounds. Write short precise visual identities for each Image N (only traits the picture shows), lock face/outfit/palette, keep the reference count minimal, make the stings bullet-proof against hallucinated glyphs and scenery.' },
]
const LENSES = [
  { key: 'grammar', lens: 'GRAMMAR FIDELITY TO THE SOURCE SHEET: cut-list chain (~9 beats), "Image N is" + consistency sentence, quoted <=3-word ALL-CAPS statements, expansion mode per shot, style block with negative tail, stings carry the glyph sentence AND the scenery ban, no numeric copy, durations 6-10. Score 0-10 per draft.' },
  { key: 'lore', lens: 'GAME LORE + ON-MODEL ACCURACY: LOOK at the reference images; every described trait must match the picture (no invented traits, no wrong colours); beats come from the real game; the look is this game\'s, not the Sentinel look; the five statements are the game\'s own language; nothing from a "do not publish" list. Score 0-10 per draft.' },
  { key: 'motion', lens: 'MOTION-PROMPT CRAFT: count slowness vs speed words (list them); every beat has actor+verb+distance+completion; no inert atmosphere; no loop-contract language; strong head beat; sting closes on a single held sharp image. Score 0-10 per draft.' },
]

phase('Draft')
const draftResults = await parallel(ANGLES.map(a => () =>
  agent(`${CONTEXT}\n\nYOUR ANGLE: ${a.angle}\n\nWrite the complete rewrite now: style block, the four shots, the rules section. Read the files and LOOK at the images before writing. Return only the structured object.`,
    { label: `draft:${a.key}`, phase: 'Draft', schema: DRAFT_SCHEMA })))
const drafts = draftResults.map((d, i) => d ? Object.assign({ key: ANGLES[i].key }, d) : null).filter(Boolean)
log(`${drafts.length}/3 drafts in`)
if (!drafts.length) return { error: 'no drafts' }

phase('Judge')
const draftsText = drafts.map(d => `=== DRAFT "${d.key}" ===\n${JSON.stringify(d, null, 1)}`).join('\n\n')
const verdicts = (await parallel(LENSES.map(l => () =>
  agent(`${CONTEXT}\n\nYOU ARE A JUDGE. Lens: ${l.lens}\n\nDrafts:\n\n${draftsText}\n\nScore each draft, pick a winner for your lens, list concrete grafts (quoted lines from non-winning drafts worth carrying) and concrete defects with the exact fix. Quote the offending words. Return only the structured object.`,
    { label: `judge:${l.key}`, phase: 'Judge', schema: JUDGE_SCHEMA })))).filter(Boolean)
log(`${verdicts.length}/3 verdicts in`)

const FINAL_MD = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/streetfighter/STANDOFF-h3max-hype-prompts.md'
const FINAL_JSON = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/streetfighter/trailer/prompts.json'
let notes = ''
let final = null
let preflight = null
for (let round = 1; round <= 3; round++) {
  phase('Synthesize')
  final = await agent(`${CONTEXT}\n\nYOU ARE THE SYNTHESIZER (round ${round}). Build the FINAL sheet from the winning material and the grafts; fix every defect the judges and the preflight named.\n\nDRAFTS:\n${draftsText}\n\nJUDGE VERDICTS:\n${JSON.stringify(verdicts, null, 1)}\n\n${notes}\n\nRULES FOR THE FINAL:\n- Same section layout as the SOURCE sheet (header with model + settings + reference list, "Shared style block", numbered shots each ending with the line "style block", "Rules that made it work").\n- Every prompt is a complete ready-to-send string; the style block stays SEPARATE.\n- The reference list maps Image N -> the fal-0N file in C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/streetfighter/trailer/refs for every shot.\n- Write the sheet to ${FINAL_MD} and the JSON to ${FINAL_JSON} with shape {"style_block": str, "shots": [{"id","title","endpoint","duration","expansion_mode","resolution":"768P","aspect_ratio":"16:9","references":[{"slot","file"}],"prompt"}]} using the Write tool, then return the same structured object.`,
    { label: `synth:r${round}`, phase: 'Synthesize', schema: DRAFT_SCHEMA })
  if (!final) return { error: 'synthesis failed', drafts, verdicts }

  phase('Preflight')
  preflight = await agent(`${CONTEXT}\n\nYOU ARE THE PREFLIGHT CHECKER. Read ${FINAL_MD} and ${FINAL_JSON} (both must exist and agree). Run these MECHANICAL checks and report every failure with the exact fix:\n1. Slowness-word census per prompt (slowly, slow, gently, drifts, drifting, barely, unhurried, faint, faintest, creeps, imperceptibly, quiet, hovering, hovers, suspended, still, frozen, lingers, calm, soft, subtle). Tolerated only: one "slow motion" inside a "drops into slow motion then speed-ramps to full speed" beat, and "holds dead still and sharp for the final second" as a sting close. Anything else FAILS (the style block counts: it lands in every call).\n2. Text-slam statements: list them; each <= 3 words, ALL CAPS, shot on "balanced". Stings "balanced". Montage "quality".\n3. Loop-contract language anywhere FAILS.\n4. Numeric copy (max-win multipliers, RTP, grid size, line counts, prices) anywhere FAILS.\n5. Each shot: duration 6-10; endpoint is minimax/h3-max/reference-to-video or minimax/h3-max/text-to-video; references map to files that exist in C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/streetfighter/trailer/refs; the text shot has zero references; every listed Image N is named in the prompt and vice versa.\n6. The style block's negative tail includes at least: coins, confetti, crowd, UI, watermark, glossy corporate 3D, slot reels/machine.\n7. Both stings contain the "No letters, glyphs or symbols may appear before" sentence AND the scenery ban.\n8. Every "Image N is ..." description matches the actual picture (LOOK at the files). Invented traits FAIL.\n9. The md and the JSON carry identical prompt strings.\nReturn pass=true only if every check is clean.`,
    { label: `preflight:r${round}`, phase: 'Preflight', schema: PREFLIGHT_SCHEMA })
  if (!preflight) break
  log(`preflight round ${round}: ${preflight.pass ? 'PASS' : 'FAIL (' + preflight.issues.length + ' issues)'}`)
  if (preflight.pass) break
  notes = `PREFLIGHT FAILED LAST ROUND. Fix ALL of these before returning:\n${JSON.stringify(preflight.issues, null, 1)}\nSlowness words found: ${preflight.slowness_words_found.join(', ')}`
}
return { final, preflight, judges: verdicts.map(v => ({ winner: v.winner, scores: v.scores })), final_md: FINAL_MD, final_json: FINAL_JSON }
