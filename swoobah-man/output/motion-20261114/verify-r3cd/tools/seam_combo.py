import json, sys, glob, collections
sys.path.insert(0, ".")
import seam_an as A
tot = collections.Counter()
for p in sys.argv[1:]:
    o = A.an(p)
    R = o["rounds"]
    nrs = 0; combos = []
    for i, r in enumerate(R):
        ap = sum(1 for a in r["approaches"])
        tot["approaches"] += ap
        tot["rounds"] += 1
        if r["start"].startswith("NEW ROUND") and i > 0:
            prev = R[i-1]["final"]
            kind = "catch" if prev.get("ban") == "THE BUSTER GOT YOU" else ("cash" if prev.get("ban") == "CASHED OUT" else prev.get("ban") or "capped")
            combos.append((kind, r["method"]))
            tot[(kind, r["method"])] += 1
        if "catch" in r: tot["catch_rounds"] += 1
        if "cashout" in r: tot["cash_rounds"] += 1
    print(o["tag"], "frames", o["frames"], "rounds", len(R), "L1", o["L1_moving_but_enabled_or_newround"], "enabledWhileMoving", o["enabledNEWROUND_while_moving"], "hb_mismatch", o["hb_mismatch"], "errs", len(o["errs"]), "approaches", sum(len(r["approaches"]) for r in R))
    print("   started-from-NEWROUND combos:", combos)
    cs = [(r["catch"]["ms_after_caught"], r["catch"]["ms_after_banner"]) for r in R if "catch" in r]
    co = [r["cashout"]["ms_after_banner"] for r in R if "cashout" in r]
    print("   catch enable delay (ms after caught, after banner):", cs, " cash enable delay after banner:", co)
print("TOTAL", dict((str(k), v) for k, v in tot.items()))
