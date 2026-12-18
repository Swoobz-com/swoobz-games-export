import json, sys
for page in ("def", "env"):
    D = json.load(open("C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/thief-anchor-20261113/verify-r6/logs/dmap-%s.json" % page))
    at, ref = D[2], D[3]
    w, h = at["w"], at["h"]
    def stats(d):
        px = [x for x in d if x > 6]
        return len(px), sum(px)
    n_at, e_at = stats(at["d"]); n_ref, e_ref = stats(ref["d"])
    print(page, "at: px", n_at, "energy", e_at, "| ref: px", n_ref, "energy", e_ref, "| count ratio %.3f energy ratio %.3f" % (n_at / n_ref, e_at / e_ref))
    # share of energy per box row band (thirds), to see where the ink lives
    rows = [sum(x for x in ref["d"][r*w:(r+1)*w] if x > 6) for r in range(h)]
    thirds = [sum(rows[:h//3]), sum(rows[h//3:2*h//3]), sum(rows[2*h//3:])]
    print("  undisturbed energy share by box thirds (top/mid/bottom): %.2f %.2f %.2f" % tuple(t / e_ref for t in thirds))
    half = [sum(rows[:h//2 + 1]), sum(rows[h//2 + 1:])]
    print("  top/bottom half share %.2f %.2f" % (half[0] / e_ref, half[1] / e_ref))
    # heavy tail: keep only the highest-d px, drop the rest (extreme bound for 'low-contrast ink removed')
    srt = sorted([x for x in at["d"] if x > 6], reverse=True)
    tot = sum(srt)
    for keepfrac in (0.30, 0.40, 0.50, 0.55, 0.60):
        k = int(keepfrac * n_ref)
        print("  keep the %.0f%% highest-d px of the undisturbed count -> count ratio %.3f energy ratio %.3f (at-instant px sorted by d)" % (keepfrac * 100, min(k, len(srt)) / n_ref, sum(srt[:k]) / e_ref))
