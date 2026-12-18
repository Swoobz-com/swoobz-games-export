"""INT-C3 ROUND 2 builder (rigotty). JSON only, atlas unchanged, live rig read-only. Reuses reparent() / bez() from build_muzzle.py.
Round-2 items (orchestrator, from VERIFY-gateotty.md):
  (a) fireball 2 frames (0 .. 0.034 s), still on the re-parented (frame) muzzle bones;
  (b) no one-frame smoke pop: the smoke ramps in over 2-3 frames and/or peaks below 0.8, one peak per shot, smooth decay;
  (c) re-parent kept.
Two structures:
  MODE "single": one slot per shot as in round 1 (fireball, then smoke on the same slot). The smoke can only start AFTER the fireball.
  MODE "two":    the fireball gets its OWN slot per shot (fireball_a / fireball_b, new slots on the existing muzzle_a / muzzle_b bones,
                 drawn above both smoke slots; the skin entry is a copy of the muzzle_flash_0 entry = same region, same offset).
                 The smoke slot ramps in UNDER the fireball from t = 0, so the fireball -> smoke hand-over is a crossfade, not a swap.
                 The slot names match the verifier's /^(muzzle|fireball)_/ muzzle-layer rule. js/cannon-rig.js draws any slot by name
                 and computes its canvas bounds from every clip, so nothing in js changes.
   python art/s10-muzzle/build_muzzle2.py <name> ['<json overrides of D2>']     (cwd = swoob-keno/)"""
import json, copy, os, sys, hashlib
sys.path.insert(0, os.path.dirname(__file__))
from build_muzzle import reparent, bez, r5, dump, LIVE, OUT, GUNS

D2 = dict(
    MODE="two",
    FB_ORDER="r2",           # r3: "r2" (as shipped in new2) | "below" | "above" (fireball slots vs smoke slots)
    FB_PEAK=1,               # r3: fireball alpha at t=0 (FB_A_END is relative to it)
    FB_SX=1.0, FB_SY=1.0, FB_DX=0.0,   # r3: constant fireball attachment stretch (along / across the barrel) + x shift (units)
    FB_HOLD=0.0,             # r3: fireball held at its peak until this time, then the fade (0 = fade from t=0, as r2)
    FB_IN_FIRE=False,        # r3: fireball alpha keyed in fire / fire_turbo (track 0) instead of the muzzle clips
    TURBO_PEAK=1,            # r3: fireball peak alpha in fire_turbo (FB_IN_FIRE only)
    FB_ON_TOP=False,         # two: fireball slots drawn BELOW both smoke slots (the ramping smoke veils the fireball, so its exit at
                             # FB_END is hidden instead of revealing the smoke underneath in one frame); True = above
    FB_END=0.032,            # (a) fireball visible 0 .. 0.032 s: at most 2 frames at ANY 60 Hz phase (0.034 shows a 3rd frame
                             #     when a shot lands on a frame boundary: measured gap 5.0 px at +33.3 ms)
    FB_A_END=0.5,            # fireball alpha reached at FB_END (linear from 1; 1 = held): it crossfades into the rising smoke
    SMOKE_ON=0.0,            # two: smoke attachment on at t=0 (alpha 0), under the fireball
    RAMP_END=0.05,           # smoke reaches its peak here
    PEAK=0.6,                # smoke peak alpha (round 1: 0.8 in one frame)
    RAMP_EASE=(0.33, 0.33, 0.67, 0.67),   # linear ramp-in (3 frames)
    A_ON=0.0,                # single: smoke alpha at FB_END (then ramps to PEAK at RAMP_END)
    END=0.34,                # smoke gone (null) - inside the 340 ms cadence
    SMOKE_EASE=(0.55, 0.0, 0.85, 0.6),   # decay: holds, then dissipates (round-1 shape)
    # phone bastion: its fireball DARKENS the bright background under it (added light < 0), so a fading fireball uncovers the smoke
    # in one frame there; the phone rig keeps the fireball held and ramps the smoke ease-out (candidate r2m; r2n/r2p measured worse)
    PER_RIG={"cannon_phone": {"FB_A_END": 1.0, "RAMP_EASE": (0.3, 0.6, 0.6, 1.0)}},
)


def fb_alpha(d, peak, t0=0.0):
    """fireball alpha keys (absolute clip time t0 + ...): peak held until FB_HOLD, then linear to FB_A_END * peak at FB_END."""
    S, H = d["FB_END"], d["FB_HOLD"]
    if d["FB_A_END"] == 1:
        return [{"time": r5(t0), "value": peak, "curve": "stepped"}, {"time": r5(t0 + S), "value": r5(peak * 1.0) if isinstance(peak, float) else peak}]
    keys = [{"time": r5(t0), "value": peak}] if not H else [{"time": r5(t0), "value": peak, "curve": "stepped"}, {"time": r5(t0 + H), "value": peak}]
    return keys + [{"time": r5(t0 + S), "value": r5(d["FB_A_END"] * peak)}]


def clip(m, d):
    fb_slot = "fireball_" + m[-1]
    S, E, P, R = d["FB_END"], d["END"], d["PEAK"], d["RAMP_END"]
    if d["MODE"] == "two":
        on = d["SMOKE_ON"]
        smoke_att = [{"time": r5(on), "name": "muzzle_flash_2", "curve": "stepped"}, {"time": r5(E), "name": None, "curve": "stepped"}]
        smoke_a = [{"time": r5(on), "value": 0.0, "curve": bez(on, 0.0, R, P, d["RAMP_EASE"])},
                   {"time": r5(R), "value": P, "curve": bez(R, P, E, 0.0, d["SMOKE_EASE"])},
                   {"time": r5(E), "value": 0.0}]
        if on > 0:   # attachment null before the smoke starts
            smoke_att.insert(0, {"time": 0, "name": None, "curve": "stepped"})
        fbs = {"attachment": [{"time": 0, "name": "muzzle_flash_0", "curve": "stepped"}, {"time": r5(S), "name": None, "curve": "stepped"}]}
        if not d["FB_IN_FIRE"]:   # r2: alpha keyed here; r3 FB_IN_FIRE: alpha keyed in fire / fire_turbo (track 0) so turbo can differ
            if d["FB_HOLD"]:
                fbs["alpha"] = fb_alpha(d, d["FB_PEAK"])
            else:
                fbs["alpha"] = [{"time": 0, "value": d["FB_PEAK"], "curve": "stepped"} if d["FB_A_END"] == 1 else {"time": 0, "value": d["FB_PEAK"]},
                                {"time": r5(S), "value": r5(d["FB_A_END"] * d["FB_PEAK"])}]   # FB_A_END < 1: the fireball fades linearly while the smoke ramps in
        return {"slots": {fb_slot: fbs, m: {"attachment": smoke_att, "alpha": smoke_a}}}
    # single slot: fireball, then smoke on the same slot
    att = [{"time": 0, "name": "muzzle_flash_0", "curve": "stepped"}, {"time": r5(S), "name": "muzzle_flash_2", "curve": "stepped"}, {"time": r5(E), "name": None, "curve": "stepped"}]
    A0 = d["A_ON"]
    if R > S:
        a = [{"time": 0, "value": 1, "curve": "stepped"}, {"time": r5(S), "value": A0, "curve": bez(S, A0, R, P, d["RAMP_EASE"])},
             {"time": r5(R), "value": P, "curve": bez(R, P, E, 0.0, d["SMOKE_EASE"])}, {"time": r5(E), "value": 0.0}]
    else:
        a = [{"time": 0, "value": 1, "curve": "stepped"}, {"time": r5(S), "value": P, "curve": bez(S, P, E, 0.0, d["SMOKE_EASE"])}, {"time": r5(E), "value": 0.0}]
    return {"slots": {m: {"attachment": att, "alpha": a}}}


def build(name, d0):
    files = {}
    for g in GUNS:
        d = dict(d0); d.update(d0.get("PER_RIG", {}).get(g, {}))   # per-rig key tables (each rig sits on its own background)
        live = json.load(open(f"{LIVE}/{g}.json", encoding="utf-8"))
        new = copy.deepcopy(live)
        reparent(new)
        if d["MODE"] == "two":
            i = [s["name"] for s in new["slots"]].index("muzzle_b")
            for k, m in enumerate(("muzzle_a", "muzzle_b")):
                if d["FB_ORDER"] == "r2":      # round-2 order as shipped: fireball_a, muzzle_a, fireball_b, muzzle_b (gateotty r2 R4)
                    at = i + 1 + k if d["FB_ON_TOP"] else [s["name"] for s in new["slots"]].index("muzzle_a") + k
                elif d["FB_ORDER"] == "below":  # fireball_a, fireball_b, muzzle_a, muzzle_b
                    at = [s["name"] for s in new["slots"]].index("muzzle_a")
                else:                           # "above": muzzle_a, muzzle_b, fireball_a, fireball_b
                    at = [s["name"] for s in new["slots"]].index("muzzle_b") + 1 + k
                new["slots"].insert(at, {"name": "fireball_" + m[-1], "bone": m, "blend": "normal"})
                sk = new["skins"][0]["attachments"]
                e = copy.deepcopy(sk[m]["muzzle_flash_0"])
                if d["FB_SX"] != 1 or d["FB_SY"] != 1:   # constant stretch of the fireball ATTACHMENT only (the bone also carries the smoke)
                    e["scaleX"] = round(e["scaleX"] * d["FB_SX"], 6); e["scaleY"] = round(e["scaleY"] * d["FB_SY"], 6)
                    e["x"] = round(e["x"] + d["FB_DX"], 6)
                sk["fireball_" + m[-1]] = {"muzzle_flash_0": e}
        for m in ("muzzle_a", "muzzle_b"):
            new["animations"][m] = clip(m, d)
        if d["MODE"] == "two" and d["FB_IN_FIRE"]:
            # fireball ALPHA on track 0: fire starts at fireAt - 0.060 (normal), fire_turbo at fireAt - 0.040 (js/cannon-rig.js LEAD_MS /
            # TURBO_START_MS), so muzzle time t = fire time - lead. Only slot timelines are ADDED; the bone (recoil) timelines stay byte-identical.
            for clipname, lead, peak in (("fire", 0.060, d["FB_PEAK"]), ("fire_turbo", 0.040, d["TURBO_PEAK"])):
                a = new["animations"][clipname]
                a.setdefault("slots", {})
                for m in ("a", "b"):
                    a["slots"]["fireball_" + m] = {"alpha": fb_alpha(d, peak, lead)}
        # everything else identical to live
        for k in live:
            if k not in ("animations", "bones", "slots", "skins"):
                assert live[k] == new[k], (g, k)
        for a in live["animations"]:
            if a not in ("muzzle_a", "muzzle_b"):
                if d["FB_IN_FIRE"] and a in ("fire", "fire_turbo"):
                    assert {k: v for k, v in new["animations"][a].items() if k != "slots"} == live["animations"][a], (g, a)   # recoil untouched
                    assert "slots" not in live["animations"][a]
                else:
                    assert live["animations"][a] == new["animations"][a], (g, a)
        assert [s for s in new["slots"] if not s["name"].startswith("fireball_")] == live["slots"], g
        if d["MODE"] == "two":
            order = [s["name"] for s in new["slots"]][-4:]
            want = {"r2": ["fireball_a", "muzzle_a", "fireball_b", "muzzle_b"], "below": ["fireball_a", "fireball_b", "muzzle_a", "muzzle_b"],
                    "above": ["muzzle_a", "muzzle_b", "fireball_a", "fireball_b"]}[d["FB_ORDER"]]
            assert order == want, (g, order, want)
        lsk, nsk = live["skins"][0]["attachments"], new["skins"][0]["attachments"]
        assert {k: v for k, v in nsk.items() if not k.startswith("fireball_")} == lsk, g
        for a, b in zip(live["bones"], new["bones"]):
            assert a == b or a["name"] in ("muzzle_a", "muzzle_b"), (g, a["name"])
        files[f"{name}/{g}.json"] = dump(new, f"{OUT}/{name}/{g}.json")
    open(f"{OUT}/{name}/impact.json", "wb").write(open(f"{LIVE}/impact.json", "rb").read())
    json.dump({"name": name, "design": d0, "files": files}, open(f"{OUT}/numbers/r2/build_{name}.json", "w"), indent=1)
    return files


# ROUND 3 choice (candidate r3h): fireball ABOVE the smoke, stretched 1.2 x 0.95 along the barrel (closes the barrel gap), held at its
# peak for the first 16 ms then fading to half by 32 ms; its alpha lives in fire / fire_turbo (track 0) so turbo gets a lower peak;
# peak 0.90 (normal) / 0.85 (turbo): 0.92+ puts desktop red back to 7 per window (measured r3g 0.92, r3j 0.95, r3e 1.0).
# Phone: fireball held, smoke ramp ease-out reaching 0.6 when the fireball leaves (0.032).
D3 = dict(D2, FB_ORDER="above", FB_SX=1.2, FB_SY=0.95, FB_HOLD=0.016, FB_IN_FIRE=True, FB_PEAK=0.9, TURBO_PEAK=0.85,
          PER_RIG={"cannon_phone": {"FB_A_END": 1.0, "RAMP_EASE": (0.3, 0.6, 0.6, 1.0), "FB_ORDER": "above", "RAMP_END": 0.032, "FB_PEAK": 0.9}})

if __name__ == "__main__":
    name = sys.argv[1] if len(sys.argv) > 1 else "new2"
    d = dict(D3 if name == "new3" else D2)
    if len(sys.argv) > 2:
        d.update(json.loads(sys.argv[2]))
    os.makedirs(f"{OUT}/numbers/r2", exist_ok=True)
    print(build(name, d))
