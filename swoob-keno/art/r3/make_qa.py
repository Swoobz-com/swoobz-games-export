"""Build r3/qa_montage.png: one row per class, numbers in the labels, keyed plates over a
checkerboard, and the two assembled frames. Everything read from the measure.json files the
class scripts wrote, so the montage cannot disagree with the tables.
"""
import sys, json, os
sys.dont_write_bytecode = True
import numpy as np
from PIL import Image, ImageDraw
import key as K

W = 2400
PAD = 10


def txt(d, x, y, s, fill=(255, 235, 120)):
    d.text((x, y), s, fill=fill)


def fit(im, w, h):
    im = im.copy()
    im.thumbnail((w, h), Image.LANCZOS)
    return im


def band(title, tiles, labels, h=300, bg=None):
    """tiles: list of PIL images; returns one strip."""
    strip = (bg or K.checkerboard((W, h + 46))).convert("RGBA")
    d = ImageDraw.Draw(strip)
    txt(d, PAD, 4, title, (140, 255, 200))
    x = PAD
    for im, lab in zip(tiles, labels):
        t = fit(im.convert("RGBA"), (W - 2 * PAD) // max(1, len(tiles)) - PAD, h)
        strip.alpha_composite(t, (x, 20))
        for i, line in enumerate(lab.split("\n")):
            txt(d, x, 22 + h + i * 12, line)
        x += t.width + PAD
    return strip


def main():
    rows = []
    bandj = json.load(open("_qa/band_desktop.json")) if os.path.exists("_qa/band_desktop.json") else []
    shipped = json.load(open("_qa/shipped_desktop.json"))
    shipped_p = json.load(open("_qa/shipped_phone.json"))
    asm = {r["key"]: r for r in json.load(open("_qa/assemble.json"))}
    boats = json.load(open("boats/measure.json"))
    guns = json.load(open("gun/measure.json"))
    deckm = json.load(open("deck/measure.json"))
    fxm = json.load(open("fx/manifest.json"))

    # 1 backdrop candidates
    cands, labs = [], []
    for f, name in [("_raw/dA.png", "A depth"), ("_raw/dB.png", "B shadow"), ("_raw/dC.png", "C basalt")]:
        r = next((x for x in bandj if x["file"] == f), None)
        cands.append(Image.open(f))
        labs.append(f"cand {name}\nmean {r['band_mean_L']} max {r['band_max_L']}\nstd {r['band_std_L']} PASS {r['PASS']}"
                    if r else name)
    cands.append(Image.open("backdrop/desktop.png"))
    b = shipped["band"]
    labs.append(f"SHIPPED A @ox160\nmean {b['band_mean_L']} max {b['band_max_L']}\nstd {b['band_std_L']} obj {b['worst_cell_object_pct']}%\nPASS {b['PASS']}")
    rows.append(band("1. BACKDROP 16:9 - band gate on the desktop rect (390,62)-(1027,454) of 1440x900", cands, labs, 290))

    # 2 phone
    bp = shipped_p["band"]
    rows.append(band("2. BACKDROP 9:16 - phone, band = top 78.1 % of 1082x2402",
                     [Image.open("_raw/pA.png"), Image.open("_raw/pB.png"), Image.open("backdrop/phone.png")],
                     ["cand A 2 guns", "cand B 3 guns\nrejected: deck reaches into the band",
                      f"SHIPPED A zoom1.09\nmean {bp['band_mean_L']} max {bp['band_max_L']} std {bp['band_std_L']}\nPASS {bp['PASS']}"],
                     330))

    # 3 deck
    dd, dp = deckm
    rows.append(band("3. RAFT DECK - 40 cells punched on a 4 px inset, gutter gate 60-90 mean / 130 max",
                     [Image.open("deck/raft_deck.png"), Image.open("deck/raft_deck_phone.png")],
                     [f"desktop gutter mean {dd['gutter_mean_L']} max {dd['gutter_max_L']}\nscale {dd['deck_rgb_scale']} PASS {dd['gutter_PASS']}",
                      f"phone gutter mean {dp['gutter_mean_L']} max {dp['gutter_max_L']}\nscale {dp['deck_rgb_scale']} PASS {dp['gutter_PASS']}"],
                     260))

    # 4 boats
    tiles, labs = [], []
    for r in boats:
        for st in ("idle", "lit"):
            tiles.append(Image.open(f"boats/{r['tier']}_{st}.png"))
            labs.append(f"{r['tier']} {st}\nhullL {r[st]['mean_L_hull']} br {r[st]['bright_mean_hull']}\nS {r[st]['sat_mean_hull']} IoU {r['lit_vs_idle_IoU']}")
    rows.append(band("4. BOATS - three tiers, idle + derived lit, headroom br<=148 S>=0.45, ladder hull 70-110",
                     tiles, labs, 250))

    # 4b at cell size
    tiles, labs = [], []
    for r in boats:
        im = Image.open(f"boats/{r['tier']}_idle.png").convert("RGBA")
        for (cw, ch, nm) in [(58, 51, "desktop 58x51"), (72, 62, "phone 72x62 CSS")]:
            s = min(cw / im.width, ch / im.height)
            sm = im.resize((max(1, int(im.width * s)), max(1, int(im.height * s))), Image.LANCZOS)
            tiles.append(sm.resize((sm.width * 4, sm.height * 4), Image.NEAREST))
            labs.append(f"{r['tier']}\n{nm} (4x nearest)")
    rows.append(band("4b. BOATS at the real cell size", tiles, labs, 260))

    # 5 guns
    tiles = [Image.open(f"gun/gun_{g['corner']}.png") for g in guns]
    labs = [f"{g['corner']} {g['cut_px']}px\notsu {g['otsu_threshold_L']} sep {g['separation_L']}\nrecoil headroom {g['recoil_headroom_plate_px']}px PASS {g['headroom_PASS']}" for g in guns]
    rows.append(band("5. CUT GUNS - each corner's own cannon, hole inpainted, headroom >= 8 plate px", tiles, labs, 210))

    # 6 life
    tiles = [Image.open(p) for p in ["life/dolphin_rise.png", "life/dolphin_apex.png",
                                     "life/dolphin_reentry.png", "life/tentacle.png"]]
    lm = json.load(open("life/measure.json"))
    NL = chr(10)
    labs = [NL.join([n, str(lm[n]['size']) + ' partial ' + str(lm[n]['partial_share_of_support']),
                     'residue ' + str(lm[n]['residue_pct']) + '% orphans cut ' + str(lm[n].get('orphan_px_removed', 0))])
            for n in ['dolphin_rise', 'dolphin_apex', 'dolphin_reentry']]
    labs.append(NL.join(['tentacle ' + str(lm['tentacle']['size']),
                         '10 segments, suckers to camera',
                         'partial ' + str(lm['tentacle']['partial_share_of_support']) +
                         ' residue ' + str(lm['tentacle']['residue_pct']) + '%']))
    rows.append(band("6. AMBIENT LIFE - outer frame only", tiles, labs, 300))

    # 7 fx
    tiles, labs = [], []
    for name in ["muzzle", "shell", "splash", "wake", "dolphin_splash"]:
        for i, f in enumerate(fxm[name]):
            tiles.append(Image.open(f["file"]))
            labs.append(f"{name}_{i}\npeak L {f['additive_peak_L']}\nshoulder {f['shoulder_px']}px")
    rows.append(band("7. FX ATLAS - procedural, additive peak capped at 190", tiles, labs, 150))

    # 8 assembled
    tiles = [Image.open("_qa/full_desktop.png"), Image.open("_qa/full_phone.png")]
    ad, ap = asm["desktop"], asm["phone"]
    labs = [f"desktop composite  band water mean {ad['band_water_mean_L']} max {ad['band_water_max_L']} std {ad['band_water_std_L']} PASS {ad['band_water_PASS']}\n"
            f"band deck mean {ad['band_deck_mean_L']} max {ad['band_deck_max_L']} PASS {ad['band_deck_PASS']}  reassembly {ad['reassembly_error_pct']}%  art visible {ad['art_visible_share_of_screen']}",
            f"phone composite  band water mean {ap['band_water_mean_L']} max {ap['band_water_max_L']} std {ap['band_water_std_L']} PASS {ap['band_water_PASS']}\n"
            f"band deck mean {ap['band_deck_mean_L']} max {ap['band_deck_max_L']} PASS {ap['band_deck_PASS']}  reassembly {ap['reassembly_error_pct']}%  art visible {ap['art_visible_share_of_screen']}"]
    rows.append(band("8. ASSEMBLED FRAMES - backdrop + cut guns + raft deck + real chassis + 6 boats + muzzle flash",
                     tiles, labs, 620))

    H = sum(r.height for r in rows)
    out = Image.new("RGB", (W, H), (24, 26, 30))
    y = 0
    for r in rows:
        out.paste(r.convert("RGB"), (0, y))
        y += r.height
    out.save("qa_montage.png")
    print("qa_montage.png", out.size)


if __name__ == "__main__":
    main()
