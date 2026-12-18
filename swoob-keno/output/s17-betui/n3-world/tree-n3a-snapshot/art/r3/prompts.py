"""Prompts of record for round 3. Five blocks, always in this order:
SUBJECT+ACTION / STYLE-LOCK (verbatim) / CONSISTENCY-LOCK (verbatim) / FRAMING+OUTPUT / NEGATIVE.

STYLE_LOCK is THEME-AND-GRAMMAR.md §8 AMENDED by §0 ruling 1 (the register moved from
"hand-painted 2D illustration" to "polished 3D-stylised render, Mario Party / Supercell register,
soft global illumination, one sun, midday"). The amendment is recorded here so every generation in
this round carries the same string and the diff against §8 is explicit:
  removed : "hand-painted 2D game illustration, digital gouache, painterly brush texture",
            and the negative terms "3D render" (contradicts §0) and the ambient-life refusals
            dolphin / kraken / tentacle / parrot / bird (withdrawn by §0 ruling 4).
  added   : the 3D-stylised register words, "one sun from the top right", "midday".
"""

STYLE_LOCK = (
    "polished 3D-stylised mobile game render, Supercell and Playrix and Mario Party register, "
    "chunky rounded stylised proportions, soft global illumination, one sun from the top right, "
    "midday, real value modelling inside every form, warm bounce light in the shadows, tropical "
    "pirate harbour, turquoise lagoon, sun-bleached timber fort and bastions, bronze cannons, "
    "cream canvas sails, clean readable silhouettes, no text, no UI, centred"
)

CONSISTENCY_LOCK = (
    "one world, one sun: every surface in this image is lit by the same midday sun from the top "
    "right, every shadow falls down-left, the timber is the same sun-bleached warm tan, the stone "
    "is the same warm grey, the metal is the same dark bronze, the water is the same turquoise "
    "family, nothing is outlined, nothing is faceted"
)

NEGATIVE_BASE = (
    "low-poly, flat shaded, faceted, polygon, photoreal, glossy plastic, cel outline, black "
    "outline, lens flare, bloom, god rays, confetti, particles, sparkles, dust motes, text, "
    "numbers, letters, logo, watermark, signature, UI, buttons, HUD, health bar, skull, jolly "
    "roger, person, face, hands, crowd, gore"
)

NEGATIVE_BACKDROP = NEGATIVE_BASE + (
    ", grid, game board, tiles, raft, deck, rectangle, panel, inset frame, border, vignette, "
    "boats in the middle of the water, ships in the middle of the water, foam in the middle, "
    "sun glitter on the dark water, specular highlight on the dark water, reflections in the "
    "dark water, bright water in the middle, island in the middle"
)


def backdrop_desktop(subject, framing_extra=""):
    return "\n".join([
        subject,
        STYLE_LOCK,
        CONSISTENCY_LOCK,
        ("FRAMING AND OUTPUT: top-down three-quarter camera looking down into the lagoon, "
         "horizon not visible. The entire central column of the image, from the top edge down to "
         "just below the middle, is ONE continuous unbroken expanse of very dark navy-teal deep "
         "ocean water: near black, matte, no highlights, no foam, no glitter, nothing floating on "
         "it, two to three stops darker than the bright turquoise shallows. All the built world, "
         "all bright colour and all detail sit along the left edge, the right edge and the bottom "
         "of the image. Fill the frame edge to edge, no border. " + framing_extra),
        "NEGATIVE: " + NEGATIVE_BACKDROP,
    ])


# ---- desktop candidates: ONE axis varied, the MOTIVATION of the dark centre ----------------
D_SUBJECT = (
    "A tropical pirate harbour seen from above at midday: a walled fort of sun-bleached timber "
    "planking and warm grey stone encloses a turquoise lagoon. Four heavy stone-and-timber "
    "bastions, one in each corner of the picture, each carrying one bronze cannon on a timber "
    "carriage aimed inward across the water. Palms, jetties, barrels and rope on the fort walks. "
    "Two tall wooden galleons with cream sails moored along the outer edges. "
)

CANDIDATES = {
    "A": D_SUBJECT + (
        "The middle of the harbour is the DEEP CHANNEL: the sandy turquoise shoal along the fort "
        "walls drops away in a visible shoal-to-channel transition into deep dark water in the "
        "centre."),
    "B": D_SUBJECT + (
        "The tall fort wall throws one long hard shadow that lies across the whole middle of the "
        "lagoon, so the centre water is in deep shade while the water at the edges is in full "
        "sun."),
    "C": D_SUBJECT + (
        "Under the middle of the lagoon lies a bed of black volcanic basalt, so the water over it "
        "reads almost black, while the water over the pale sand at the edges reads bright "
        "turquoise."),
}
