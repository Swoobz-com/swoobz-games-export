"""gateotty measure-only knob k_fbmouth: the fireball rides the barrel (new slots fireball_a/b on the existing `mouth` bone, which is a
   child of the barrel at the muzzle's original rest transform), the smoke stays on the frame-parented muzzle bones. JSON only.
   python art/s10-muzzle/verify/make_knob_fbmouth.py   (cwd = swoob-keno/)"""
import json, copy, os, shutil
SRC = "art/s10-muzzle/new"; D = "art/s10-muzzle/verify/variants/k_fbmouth"; os.makedirs(D, exist_ok=True)
for g in ["cannon_bl", "cannon_br", "cannon_phone"]:
    j = json.load(open(f"{SRC}/{g}.json"))
    slots = j["slots"]; i = next(k for k, s in enumerate(slots) if s["name"] == "muzzle_a")
    slots[i:i] = [{"name": "fireball_a", "bone": "mouth", "blend": "normal"}, {"name": "fireball_b", "bone": "mouth", "blend": "normal"}]
    sk = j["skins"][0]["attachments"]
    for x in "ab": sk[f"fireball_{x}"] = {"muzzle_flash_0": copy.deepcopy(sk[f"muzzle_{x}"]["muzzle_flash_0"])}
    for x in "ab":
        a = j["animations"][f"muzzle_{x}"]; s = a["slots"][f"muzzle_{x}"]
        s["attachment"][0]["name"] = None                       # the muzzle slot now carries the smoke only (0.05 .. 0.36)
        s["alpha"][0]["value"] = 0.0
        a["slots"][f"fireball_{x}"] = {"attachment": [{"time": 0, "name": "muzzle_flash_0", "curve": "stepped"}, {"time": 0.05, "name": None}],
                                       "alpha": [{"time": 0, "value": 1, "curve": "stepped"}, {"time": 0.05, "value": 1}]}
    json.dump(j, open(f"{D}/{g}.json", "w"))
shutil.copy(f"{SRC}/impact.json", f"{D}/impact.json"); print("wrote", D)
