# lwtable.py - the tier x measurement table from the captures + encode metrics.
# usage: python lwtable.py <cap dir>
import json, os, sys
cap = sys.argv[1]
TIERS = ['png', 'webp90', 'webp80', 'webp70', 'sd90', 'sd80']
summ = json.load(open(os.path.join(cap, 'metrics-summary.json')))
rows = []
for t in TIERS:
    for url, d_case, p_case, s in (('default', 'desktop-default', 'phone-default', 'default'), ('env=new', 'desktop-env', 'phone-env', 'env')):
        n = json.load(open(os.path.join(cap, f'tier-{t}-none.json')))['cases']
        g = json.load(open(os.path.join(cap, f'tier-{t}-4g.json')))['cases'] if os.path.exists(os.path.join(cap, f'tier-{t}-4g.json')) else None
        def ms(c):
            # first playable = the plate is on (BOARD_XL_READY), every sheet is in and lit (__artReady().all),
            # and with ?env=new every zone has settled: the latest of the three, from navigation start
            m = c['marks']; v = [m['board'], m['art']] + ([m['envSettled']] if 'env=new' in c['url'] else [])
            return round(max(v)) if None not in v else None
        dec = summ['decoded'][s]['full_res_MiB']
        w = summ['worst'].get(t) if t != 'png' else None
        rows.append({
            'tier': t, 'url': url,
            'desk_MiB': n[d_case]['totalMiB'], 'phone_MiB': n[p_case]['totalMiB'],
            'files': n[d_case]['imageRequests'], 'requests': n[d_case]['requests'],
            'desk_ms': ms(n[d_case]), 'phone_ms': ms(n[p_case]),
            'desk_4g_ms': ms(g[d_case]) if g else None, 'phone_4g_ms': ms(g[p_case]) if g else None,
            'decoded_MiB': dec,
            'worst': w,
            'fallbacks': sum(len((n[c].get('tierStats') or {}).get('fallback', [])) for c in (d_case, p_case)),
            'failed': len(n[d_case]['failed']) + len(n[p_case]['failed']),
        })
json.dump(rows, open(os.path.join(cap, 'table.json'), 'w'), indent=1)
print('| tier | URL | desktop MiB | phone MiB | image files | first playable ms desk/phone (no throttle) | first playable ms desk/phone (4g) | decoded MiB | worst delta: max / p99 / mean |')
print('|---|---|---|---|---|---|---|---|---|')
for r in rows:
    w = r['worst']
    wd = '0 (reference)' if not w else f"{w['rgb_max']:.0f} / {w['rgb_p99_worst']:.0f} / {w['rgb_mean_weighted']:.1f}"
    print(f"| {r['tier']} | {r['url']} | {r['desk_MiB']} | {r['phone_MiB']} | {r['files']} | {r['desk_ms']} / {r['phone_ms']} | {r['desk_4g_ms']} / {r['phone_4g_ms']} | {r['decoded_MiB']} | {wd} | fb {r['fallbacks']} failed {r['failed']}")
