import json

HERO = ("the hero, a real pale-skinned woman: a wide conical dark woven kasa hat with black tassels and blank "
        "unprinted cream paper strips hanging from its brim (plain paper, no ink, no writing), a long white ponytail "
        "with green-glowing ends, a long black lacquered-leather coat of layered plates with fine gold trim and a high "
        "collar, black trousers and gold-trimmed boots, a katana whose blade glows ice-cyan when she strikes")
ONI = ("a huge red-skinned oni with two ivory horns and a fanged underbite, a black rope harness across a bare muscled "
       "torso, a rope belt over an iron-plated loincloth, rope-and-iron shin guards, bare clawed feet, a long spiked "
       "iron club swung two-handed")
KURO = ("a slim woman in full black plate armour traced with thin glowing red-pink light lines, a horned black helmet "
        "with a visor hiding her whole face, a katana in a black scabbard with orange rings")
LICH = ("a skeletal lich in a torn purple hooded robe with gold trim, a bronze crown with a purple-green flame burning "
        "above the skull, glowing purple eyes, a purple gem on the chest, a long bone scythe with a short chain on its "
        "lower end")
LION = ("a gold-and-green armoured mecha lion-man: a green-visored gold helmet, a metal lion head and mane over one "
        "shoulder, green armour panels with gold edges, a long segmented serpent tail, clawed feet, a huge cleaver "
        "blade with a lion-head guard and an iron chain on its hilt")
BOSS = ("the final boss, a black-and-crimson armoured oni samurai: a wide black kasa hat with two red horns and blank "
        "unprinted cream paper strips hanging from the brim (plain paper, no ink, no writing), a glowing red oni mask "
        "with a white fanged grin and red eyes, glowing red light lines on the black armour, a large crimson war-fan "
        "rimmed with gold hexagons, a short blade at the hip")

ARENA = {
 'docks': "a wooden pier at night under strings of plain red paper lanterns with no writing, a circle painted on the wet planks, red fog over dark water, a lighthouse far behind",
 'torii': "a grey ash-covered courtyard, a large weathered stone torii gate at the far end, dead trees, stone lanterns, ash falling, everything desaturated grey",
 'bamboo': "a dark bamboo forest lit teal-green, an old wooden torii on the left with a plain straw rope and no paper, one warm-lit stone lantern, flat stepping stones crossing a shallow stream, low mist",
 'snow': "a snow-covered mountain pass at blue night, iron braziers burning on stone pillars on both sides of an ice floor, stone steps, ruined walls, plain tattered pale banners, falling snow",
 'kawa': "a muddy river ford under an amber-and-grey storm sky, a broken wooden bridge arch, a small wooden torii far left, plain torn dark banners with no crest, reeds, wreckage",
 'shrine': "a mossy shrine courtyard at blue night, a huge green-bronze temple bell hanging from a red-brown wooden frame in the centre, blue-glowing stone lanterns, carved stone demon faces, rusted chains",
 'pagoda': "a burned-out pagoda gate skeleton glowing with fire at its core, charred black beams, burning dead trees, ash ground, orange-red fire light",
 'gorge': "a canyon of red stone cliffs filled with blood-red mist, carved stone demon figures with no carved writing, iron chains strung high above, broken spears and skulls in the dirt, a flat stone fighting floor",
 'moat': "a carved stone bridge over a moat of glowing teal mist leading to a dark pagoda fortress gate with warm lit windows and torches, hanging iron cages on chains left and right, plain dark banners with no crest",
 'sanctum': "the inside of a wooden dojo hall, tall tattered plain crimson banners with no crest and no writing hanging from the rafters, hard shafts of red light through slatted windows, a circular fighting ring on the wooden floor, weapon racks",
}
FILE = {'hero':'fal-01-character.jpg','oni':'fal-05-extra-1.jpg','kuro':'fal-06-extra-2.jpg','lich':'fal-07-extra-3.jpg',
        'lion':'fal-08-extra-4.jpg','boss':'fal-09-extra-5.jpg','docks':'fal-02-scene-a.jpg','moat':'fal-03-scene-b.jpg',
        'sanctum':'fal-04-scene-c.jpg','torii':'fal-12-scene-d.jpg','bamboo':'fal-13-scene-e.jpg','snow':'fal-14-scene-f.jpg',
        'kawa':'fal-15-scene-g.jpg','shrine':'fal-16-scene-h.jpg','pagoda':'fal-17-scene-i.jpg','gorge':'fal-18-scene-j.jpg'}
DESC = {'hero':HERO,'oni':ONI,'kuro':KURO,'lich':LICH,'lion':LION,'boss':BOSS}

STYLE = ("Look: an EPIC HYPER-REALISTIC live-action fighting-film cinematic, photographed on a cinema camera with anamorphic "
 "lenses: the fighters are real human actors and practical-effects creatures in real built costumes with real skin pores, "
 "sweat, real hair strands, real fabric weave, real worn leather and scratched lacquered steel with true specular; the arenas "
 "are real film sets with real weathered stone, wet planks, rust, moss, volumetric fog, real fire and real embers; shallow "
 "depth of field, natural motion blur, crushed black shadows, bloom on every flame, photographic exposure, filmic colour grade. "
 "Fight choreography, flashy and readable: two fighters only, one on one, every exchange a full-body move (a leaping strike, a "
 "spinning throw, a shoulder-first block, a parry), steel meeting steel with a burst of white sparks, a hard speed-ramp freezing time for one beat on the "
 "biggest impact, a single-frame hit-stop on every landed blow followed by a white-cyan flash and camera shake, debris, dust, "
 "water, ash or embers thrown by every impact, the camera whip-panning and crash-zooming with the action. Real weather and "
 "atmosphere always moving. Only two light sources: warm fire light (red paper lanterns, torches, embers, crimson banners) and "
 "cold teal-cyan (moat mist, blue stone lanterns, snow, and the ice-cyan glow of the hero's blade). Accents: blood red, cyan, "
 "gold trim. Nothing looks rendered, painted or animated. No text, no letters, no glyphs, no kanji, no calligraphy, no crests, "
 "no coins, no confetti, no crowd, no UI, no health bars, no timers, no watermark, no CGI look, no video-game render look, no "
 "smooth plastic skin, no cel-shading, no anime, no cartoon, no glossy corporate 3D, no slot reels, no slot machine, no film grain. The paper strips are blank.")

def shot(i, title, cast, arena, action):
    refs = [FILE[c] for c in cast] + [FILE[arena]]
    parts = [f"Image {k+1} is {DESC[c]}." for k, c in enumerate(cast)]
    parts.append(f"Image {len(cast)+1} is {ARENA[arena]}.")
    prompt = " ".join(parts) + " " + action
    return {"id": f"cine-{i:02d}", "title": title, "endpoint": "minimax/h3-max/reference-to-video", "duration": 6,
            "expansion_mode": "quality", "resolution": "768P", "aspect_ratio": "16:9",
            "references": [{"slot": f"Image {k+1}", "file": f} for k, f in enumerate(refs)], "prompt": prompt}

S = [
 shot(1, "LANTERN JETTY - hero vs black knight", ['hero','kuro'], 'docks',
  "Night rain, lanterns swaying. The hero and the black knight sprint at each other down the jetty from opposite ends, planks splashing; they meet in the painted circle in a time-freeze speed-ramp clash of blades, white sparks and rain droplets hanging in the air, hit-stop, white-cyan flash. The hero spins under the knight's guard and throws her over the hip; the knight crashes through a stack of crates in a burst of splinters. Hold on the hero standing in the rain, blade glowing, for the final second."),
 shot(2, "ASH GARDEN COURT - hero vs oni", ['hero','oni'], 'torii',
  "Ash falls thick. The oni charges through the ash cloud swinging the spiked club in a huge overhead arc; the hero drops into a shoulder-first block, the club slams down onto her raised blade with a hit-stop, a white-cyan flash and a shockwave ring of ash blasting outward, flagstones cracking under her boots. Speed-ramp as she slides back on her heels, then explodes forward and slashes across the oni's chest, sparks off his iron. He roars and staggers. Hold on the two of them, ash swirling, for the final second."),
 shot(3, "BAMBOO STREAM - hero vs black knight rematch", ['hero','kuro'], 'bamboo',
  "Teal mist between bamboo stalks. The black knight leaps from the torii beam, katana raised, red lines blazing; the hero parries mid-air in a time-freeze burst of sparks, hit-stop, flash. They land on the stepping stones and trade three lightning-fast strikes, water exploding upward with every step, bamboo stalks sliced and toppling around them. The hero's final spinning strike sends the knight skidding across the stream in a fan of spray. Hold on the hero in the mist for the final second."),
 shot(4, "TORCHLIT PASS - hero vs lich", ['hero','lich'], 'snow',
  "Heavy snowfall, braziers blazing. The lich sweeps the bone scythe in a wide arc across the ice, a wave of snow and ice shards flying at camera; the hero vaults over the blade in a time-freeze speed-ramp, snow hanging in the air, and comes down with a two-handed strike on the scythe shaft, hit-stop, white-cyan flash, the ice floor shattering into a spiderweb of cracks under them both. The lich's purple flame flares; the hero kicks off his chest and lands in a crouch, blade glowing. Hold on the two of them in the falling snow for the final second."),
 shot(5, "RIVERBANK FORD - hero vs oni in the storm", ['hero','oni'], 'kawa',
  "Storm wind, driving rain, lightning. Knee-deep in the river, the oni swings the spiked club horizontally, throwing a wall of water; the hero ducks under it in a time-freeze speed-ramp, water sheeting off her hat, and drives her shoulder into his knee; the oni topples and slams into the river with a geyser of mud and water, hit-stop, white-cyan flash. Lightning cracks behind the broken bridge as she stands over him, katana levelled. Hold on her in the rain for the final second."),
 shot(6, "HOLLOW BELL COURT - hero vs lich at the bell", ['hero','lich'], 'shrine',
  "Cold blue night, ground mist. The lich hurls the scythe's chain and wraps the hero's blade; she is yanked forward and uses the pull to sprint straight at him, leaps, and slams both boots into his chest, hit-stop, white-cyan flash. He crashes backward into the giant bronze bell, which tolls with a visible pressure ring rippling the mist across the courtyard and bowing every blue lantern flame. Speed-ramp as the hero lands in a crouch and the bell keeps swinging above the fallen lich. Hold for the final second."),
 shot(7, "EMBER PAGODA - hero vs lion-serpent in the fire", ['hero','lion'], 'pagoda',
  "Embers streaming, heat shimmer. The lion-serpent brings the huge cleaver down through a burning beam, splitting it in a shower of sparks; the hero rolls under the falling halves and strikes the cleaver's flat with a ringing hit-stop and white-cyan flash. The serpent tail whips around and she leaps over it in a time-freeze speed-ramp, embers swirling around her, and lands a spinning slash across the green armour that throws sparks. Hold on the two of them in the burning gate for the final second."),
 shot(8, "RED MIST BASIN - hero vs lion-serpent rematch", ['hero','lion'], 'gorge',
  "Blood-red mist. The lion-serpent hurls the cleaver on its chain in a huge whirling arc; the hero deflects it in a time-freeze speed-ramp, sparks bursting, the cleaver embedding in the red cliff behind her with a crack of stone. She sprints up the taut chain toward him, hit-stop as her blade meets his raised gauntlet in a white-cyan flash, dust and skulls scattering across the stone floor. She flips off his shoulder and lands facing him. Hold on the two of them in the red mist for the final second."),
 shot(9, "MOAT BRIDGE - the boss appears", ['hero','boss'], 'moat',
  "Teal mist rolling over the parapets, iron cages swinging. The hero sprints down the long stone bridge toward the fortress gate as it grinds open spilling red light; the final boss steps out of the red light onto the bridge, snaps the crimson war-fan open with a crack, and with a single flick of the fan sends a shockwave that stops her sprint dead, hit-stop, white-cyan flash, her boots sliding on the stone, the cages swinging wildly. Speed-ramp as she raises her blade and he stands motionless behind the fan. Hold for the final second."),
 shot(10, "SCARLET SANCTUM - the final duel", ['hero','boss'], 'sanctum',
  "Dust swirling in red light shafts, banners rippling. The hero and the final boss circle the ring, then explode at each other: three exchanges in a single unbroken move, her katana against his short blade and the steel-rimmed fan, every clash a burst of white sparks, the biggest one in a time-freeze speed-ramp with a hit-stop and white-cyan flash that ripples every banner. He catches her blade on the fan, shoves her back across the ring, and the camera crash-zooms past her shoulder onto his glowing red oni mask as it ignites, eyes blazing, until the mask fills the frame. Hold on the mask for the final second. Nobody appears after him."),
]
json.dump({"style_block": STYLE, "tag": "cine", "shots": S}, open('prompts-cine.json', 'w'), indent=1)
print(len(S), 'shots written')
