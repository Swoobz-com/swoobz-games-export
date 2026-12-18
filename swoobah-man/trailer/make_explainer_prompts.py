"""Build trailer/prompts-explainer.json: five single-statement title cards (turbo text-to-video) + five gameplay demo
shots (reference-to-video) that show each statement literally. Reuses the style block and the Image N identity clauses
from prompts.json so the look and the on-model lock stay identical."""
import json, os

G = os.path.dirname(os.path.abspath(__file__))
P = json.load(open(os.path.join(G, "prompts.json"), encoding="utf-8"))
style = P["style_block"]
m = P["shots"][0]["prompt"]
i1 = m[m.find("Image 1 is"):m.find("Image 2 is")].strip()
i2 = m[m.find("Image 2 is"):m.find("Image 3 is")].strip()
i3 = m[m.find("Image 3 is"):m.find("Image 4 is")].strip()
lock2 = ("Keep both exactly consistent with their references: the thief's cream hood, brown face and small smile from "
         "Image 1, the board layout with its lava channels, purple ghost house, two tunnel mouths and mushroom corners from "
         "Image 2. The thief stays cream-yellow; the cloak covers him entirely, he has no hands. The thief is the only "
         "character on screen; no other characters appear. ")
lock3 = ("Keep all three exactly consistent with their references: the thief's cream hood, brown face and small smile from "
         "Image 1, the board layout from Image 2, the four ghost colours and their four expressions from Image 3. The thief "
         "stays cream-yellow; the cloak covers him entirely, he has no hands; the ghosts' only limbs are their two side "
         "nubs. No other characters appear. ")
tail = " No letters, glyphs, numbers or symbols anywhere."

demos = [
    ("demo1", "Demo - place a bet (the thief steps onto the board)", [1, 2, 3], i1 + " " + i2 + " " + i3 + " " + lock3 +
     "A short cheerful gameplay moment, one continuous high-angle shot of the lava board of Image 2, the camera holding its "
     "angle: on the very first frame gold dots POP up along every stone corridor from the far edge to the near edge in 0.5 "
     "seconds, each dot squashing flat as it lands then stretching tall and settling into a bob, every dot bobbing on its own "
     "phase, the lava bubbling in every channel; the Little Thief of Image 1 DROPS from the top of frame onto the near corridor "
     "in 0.3 seconds, landing squashed a fifth shorter and wider, springing back a fifth taller, overshooting and settling into "
     "a hood-up ready pose looking straight at camera, cloak hem keeps swaying, a warm spotlight ring pulsing on the stone under "
     "him; the four ghosts of Image 3 POP up out of the purple ghost house one after another in 0.6 seconds, cyan-teal then "
     "violet then hot-pink then white, each squashing wide then stretching tall, nubs raised, all four bobbing on different "
     "phases and looking at camera; the thief BOUNCES twice on the spot, eyes on the lens, cloak flaps flung out, ready to go, "
     "not one dot eaten yet." + tail),
    ("demo2", "Demo - eat the dots (the thief eats dots along a corridor)", [1, 2], i1 + " " + i2 + " " + lock2 +
     "A short cheerful gameplay moment, one continuous shot, camera low and close behind a stone corridor of the lava board of "
     "Image 2 lined with gold dots bobbing on their own phases, lava glowing in the channels either side: on the very first "
     "frame the Little Thief of Image 1 HOPS into frame from the left and along the corridor toward camera, covering half the "
     "frame width in 0.8 seconds, landing on one gold dot after another, each dot BURSTING into gold sparks as he lands on it "
     "and vanishing, six dots eaten one after another, his body squashing a fifth on every landing and stretching a fifth on "
     "every hop, his cloak hem swinging one beat behind his body, his eyes wide and happy on the lens, the next dot ahead of him "
     "glowing brighter than the rest, ember sparks popping off the lava on every landing; he lands on the last dot in the "
     "foreground, it BURSTS, and he locks into a proud pose looking at camera, cloak hem keeps swaying." + tail),
    ("demo3", "Demo - the meter climbs (each dot makes the glow grow)", [1, 2], i1 + " " + i2 + " " + lock2 +
     "A short cheerful gameplay moment, one continuous high-angle shot of one stone corridor of the lava board of Image 2, gold "
     "dots bobbing along it: on the very first frame the Little Thief of Image 1 HOPS along the corridor away from camera a "
     "third of the frame in 0.6 seconds, eating a gold dot on every landing, each dot BURSTING into gold sparks; with every dot "
     "eaten the lava in the channels beside him FLARES brighter and higher in a single beat, the warm spotlight ring under him "
     "SWELLS a fifth wider in a single beat, and a column of gold sparks RISES from the eaten dot a quarter of the frame height "
     "and fades; by the fourth dot the whole corridor is blazing warm gold, the spotlight ring is twice its starting size, gold "
     "sparks fountaining around him; he lands on the fifth dot, it BURSTS, he turns to camera and BOUNCES once, cloak flaps "
     "flung out, eyes on the lens, the blazing glow pulsing around him." + tail),
    ("demo4", "Demo - grab the rope (the rope drops, the thief grabs it)", [1, 2], i1 + " " + i2 + " " + lock2 +
     "A short cheerful gameplay moment, one continuous shot, camera close on an edge cell of the lava board of Image 2, the "
     "dark red cave wall behind, gold dots bobbing on the corridor, lava glowing beside it: on the very first frame a thick "
     "coiled rope DROPS from the top of frame straight down onto the edge cell in 0.3 seconds, its end bouncing once on the "
     "stone with a puff of ember sparks, the rope hanging taut from above and swaying, a gold glow pulsing on the cell under "
     "it; the Little Thief of Image 1 HOPS in from the right a third of the frame in 0.5 seconds, squashing and stretching on "
     "every hop, eyes wide on the rope; he LEAPS at the rope in 0.3 seconds and GRABS it, wrapping his whole cloak-covered body "
     "around the rope and clinging to it, the rope swinging a quarter of the frame width with him and settling, his hooded "
     "face turning to camera with a big grin, cloak hem keeps swaying under him, gold dots FOUNTAINING up from the cell "
     "beneath him and orbiting." + tail),
    ("demo5", "Demo - bank your haul (the rope hoists the thief up)", [1, 2, 3], i1 + " " + i2 + " " + i3 + " " + lock3 +
     "A short cheerful gameplay moment, one continuous shot, camera at the edge of the lava board of Image 2 looking slightly "
     "up, the dark red cave wall behind: on the very first frame the Little Thief of Image 1 is clinging to a thick rope that "
     "hangs from the top of frame, his whole cloak-covered body wrapped around it, grinning at camera; the rope HOISTS him "
     "straight up in a single beat, lifting him a full body height with a bounce, gold dots FOUNTAINING up from the cell "
     "beneath him and orbiting him as he rises; the four ghosts of Image 3 POP up along the corridor below him one after "
     "another in 0.5 seconds, cyan-teal, violet, hot-pink and white, nubs raised, bobbing on different phases and looking up "
     "at him, the pink one squashing wide with its angry brow; the rope keeps HOISTING the thief up and out of the top of "
     "frame in 0.8 seconds, his cloak hem streaming below him and swaying, a spray of gold dots and ember sparks trailing him "
     "up, the spotlight ring on the cell below flaring gold on the beat he leaves frame; final frame: the four ghosts bouncing "
     "on the corridor looking up, the rope end swinging above them." + tail),
]
cards = [("card1", "PLACE A BET"), ("card2", "EAT THE DOTS"), ("card3", "THE METER CLIMBS"),
         ("card4", "GRAB THE ROPE"), ("card5", "BANK YOUR HAUL")]
CARD = ('A cheerful party board-game title card on a black void lit from below by a warm orange ember glow: fat, chunky, '
        'rounded, bouncy three-dimensional capital letters in ember-white with a warm orange rim BOUNCE into frame as one '
        'statement, landing on the very first frame: "{st}". The statement springs up from the bottom edge to the centre of '
        'frame in a third of a second, covering half the frame width, lands squashed a fifth shorter and wider, springs back a '
        'fifth taller, overshoots once and settles, then holds its pose with the letters bobbing on their own phases while gold '
        'dots and orange ember sparks pop up from the bottom edge and a warm spotlight ring pulses on the void behind it; near '
        'the end the statement HOPS up off the top of frame in a quarter of a second, popping into a burst of gold dots, and '
        'the void holds dark with the last sparks fading. Latin capital letters only. The statement must be spelled exactly. '
        'No other letters, glyphs, numbers or symbols may appear besides the one quoted statement. The black void stays empty '
        'of scenery: no signboards, no banners, no plaques, no carved stones, no scoreboards, nothing with writing on it appears.')
files = {1: "fal-01-character.jpg", 2: "fal-02-scene-a.jpg", 3: "fal-03-extra-1.jpg"}
shots = []
for cid, st in cards:
    shots.append({"id": cid, "title": f"Single title card - {st}", "endpoint": "minimax/h3-max-turbo/text-to-video",
                  "duration": 6, "expansion_mode": "balanced", "resolution": "768P", "aspect_ratio": "16:9",
                  "references": [], "single_statement": True, "prompt": CARD.format(st=st)})
for did, title, refs, pr in demos:
    shots.append({"id": did, "title": title, "endpoint": "minimax/h3-max/reference-to-video", "duration": 6,
                  "expansion_mode": "quality", "resolution": "768P", "aspect_ratio": "16:9",
                  "references": [{"slot": f"Image {i}", "file": files[i]} for i in refs], "prompt": pr})
out = os.path.join(G, "prompts-explainer.json")
json.dump({"style_block": style, "shots": shots}, open(out, "w", encoding="utf-8"), indent=1, ensure_ascii=False)
print("wrote", out, len(shots), "shots")
