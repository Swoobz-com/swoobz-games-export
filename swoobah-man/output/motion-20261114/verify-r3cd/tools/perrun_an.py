import json, glob, os, sys
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data")
dev = sys.argv[1]; ph_list = ["run", "celebrate", "warden-approach", "warden-withdraw", "ghost-strike"]
for pg in ("def", "env"):
    for b in ("before", "after"):
        print("==", dev, pg, b)
        for f in sorted(glob.glob(os.path.join(D, "ft4_%s_%s_%s_*.json" % (b, dev, pg)))):
            d = json.load(open(f)); F = d["F"]; out = []
            for ph in ph_list:
                a = [x[1] for x in F if x[2] == ph and x[0] > 6000]
                out.append("%s %s/%d" % (ph[:9], ("%.1f" % max(a)) if a else "-", len(a)))
            print("  ", d["label"], " | ".join(out), "| errs", len([e for e in d["errs"] if "404" not in e]))
