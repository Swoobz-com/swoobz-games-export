import json
import os
from PIL import Image, ImageDraw

EV = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W = [320, 340, 360, 375, 390]
LABS = ["ref", "practice", "usdc"]
out = {}
for lab in LABS:
    rows = json.load(open(os.path.join(EV, f"strip-{lab}.json"), encoding="utf-8"))
    out[lab] = {}
    for w in W:
        mine = [r for r in rows if r["w"] == w]
        d = [r for r in mine if r["bal"] == "1000.00" and r["win"] == "0.00"][0]
        worst = min(mine, key=lambda r: (r["minGap"], r["rightSpare"]))
        out[lab][w] = {
            "default_1000.00_0.00": {"minGap": d["minGap"], "pair": d["pair"], "rightSpare": d["rightSpare"]},
            "allCases": {
                "n": len(mine),
                "minGap": min(r["minGap"] for r in mine),
                "minRightSpare": min(r["rightSpare"] for r in mine),
                "minOuterSpare": min(r["outerSpare"] for r in mine),
                "gapOk_ge8": all(r["gapOk"] for r in mine),
                "insideEndCaps": all(r["inside"] for r in mine),
                "worstCase": [worst["bal"], worst["win"], worst["pair"]],
            },
        }
json.dump(out, open(os.path.join(EV, "strip-summary.json"), "w", encoding="utf-8"), indent=1, ensure_ascii=False)
for lab in out:
    for w in out[lab]:
        a = out[lab][w]["allCases"]
        print(lab, w, "default gap", out[lab][w]["default_1000.00_0.00"]["minGap"], "all-cases gap", a["minGap"], "rightSpare", a["minRightSpare"], "ok", a["gapOk_ge8"] and a["insideEndCaps"])

tiles = []
for kind in ["default", "worst"]:
    for w in W:
        tiles.append((kind, w, [Image.open(os.path.join(EV, "strips", f"{lab}-{w}-{kind}.png")) for lab in LABS]))
H = sum(r[0].height for _, _, r in tiles) + len(tiles) * 22
img = Image.new("RGB", (3 * 790, H), (20, 20, 20))
dr = ImageDraw.Draw(img)
y = 0
for kind, w, row in tiles:
    vals = "1000.00 / 0.00" if kind == "default" else "99999.99 / +99999.99"
    dr.text((4, y + 4), f"{w}px  {vals}   columns: reference (Demo credits) | practice mount | USDC mount", fill=(255, 255, 255))
    y += 22
    x = 0
    for im in row:
        img.paste(im, (x, y))
        x += 790
    y += row[0].height
img.save(os.path.join(EV, "compare-stack.png"))
print(img.size)
