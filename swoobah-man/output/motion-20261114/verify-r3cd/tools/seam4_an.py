import json, sys, collections
sys.path.insert(0, ".")
import seam_an as A
for p in sys.argv[1:]:
    o = A.an(p); d = json.load(open(p, encoding="utf-8")); log = d["log"]; rows = d["rows"]
    print("##", o["tag"], "frames", o["frames"], "rounds", len(log["rounds"]), "L1(moving&enabled-or-NEWROUND)", o["L1_moving_but_enabled_or_newround"], "enabledNEWROUND_while_moving", o["enabledNEWROUND_while_moving"], "enabled->warden within 1 frame", o["enabled_then_warden_next_frames"], "hb_mismatch", o["hb_mismatch"], "errs", o["errs"])
    nap = sum(len(r["approaches"]) for r in o["rounds"])
    st = collections.Counter()
    for r in log["rounds"]:
        for s in r["stages"]: st[s] += 1
    print("   rounds with warden stages:", dict(st), "| warden approach sequences:", nap)
    for r, rr in zip(log["rounds"], o["rounds"]):
        extra = ""
        if "catch" in rr: extra = " catch enable +%s ms after caught" % rr["catch"]["ms_after_caught"]
        if "cashout" in rr: extra = " cash enable +%s ms after banner" % rr["cashout"]["ms_after_banner"]
        print("   r%d %s/%s seed %s start=%s okStart=%s combo=%s -> %s%s%s" % (r["r"], r["mode"], r["method"], r["seed"], r["startState"]["t"] + ("/dis" if r["startState"]["d"] else "/en"), r.get("okStart"), r.get("combo"), r.get("resType"), " CAPPED" if r.get("capped") else "", extra))
    cov = sorted(set(r["combo"] for r in log["rounds"] if r.get("okStart") and r.get("combo")))
    print("   covered start combos (button enabled NEW ROUND, round really started):", cov)
