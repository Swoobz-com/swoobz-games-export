# best axis-aligned rectangle (clip rect) of the thief box maximising ENERGY ratio while the r5 COUNT ratio stays under 0.50
import json
for page in ("def", "env"):
    D = json.load(open("C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/thief-anchor-20261113/verify-r6/logs/dmap-%s.json" % page))
    at, ref = D[2], D[3]
    w, h = at["w"], at["h"]
    a = [[(x if x > 6 else 0) for x in at["d"][r*w:(r+1)*w]] for r in range(h)]
    c = [[1 if x > 6 else 0 for x in at["d"][r*w:(r+1)*w]] for r in range(h)]
    n_ref = sum(1 for x in ref["d"] if x > 6); e_ref = sum(x for x in ref["d"] if x > 6)
    # 2-D prefix sums
    def pref(g):
        P = [[0]*(w+1) for _ in range(h+1)]
        for i in range(h):
            for j in range(w):
                P[i+1][j+1] = g[i][j] + P[i][j+1] + P[i+1][j] - P[i][j]
        return P
    PE, PC = pref(a), pref(c)
    def rs(P, y0, x0, y1, x1): return P[y1][x1] - P[y0][x1] - P[y1][x0] + P[y0][x0]
    best = None
    for y0 in range(0, h, 2):
        for y1 in range(y0 + 2, h + 1, 2):
            for x0 in range(0, w, 2):
                for x1 in range(x0 + 2, w + 1, 2):
                    cr = rs(PC, y0, x0, y1, x1) / n_ref
                    if cr < 0.495:
                        er = rs(PE, y0, x0, y1, x1) / e_ref
                        if best is None or er > best[0]: best = (er, cr, y0, x0, y1, x1)
    print(page, "best rect with count ratio < 0.495: energy ratio %.3f count ratio %.3f rect rows %d-%d cols %d-%d (box %dx%d)" % (best[0], best[1], best[2], best[4], best[3], best[5], w, h))
