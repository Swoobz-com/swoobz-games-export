import json, sys
MOVING = {'approach', 'search', 'approach2', 'lunge', 'withdraw'}
for path in sys.argv[1:]:
    d = json.load(open(path)); print('==', d['tag'], 'errs', [e for e in d['errs'] if 'favicon' not in e])
    for r in d['rounds']:
        rec = r['rec']  # [kind, t, phase, hs, hb, bb, text, dis, banner]
        leak = [x for x in rec if x[6] == 'NEW ROUND' and x[7] == 0 and x[3] in MOVING]
        hbm = [x for x in rec if x[4] != (x[3] != '' and x[3] != 'caught')]
        ca = [x for x in rec if x[3] == 'caught']; ban = [x for x in rec if x[0] in ('b',) and x[8] == 'THE BUSTER GOT YOU']
        en = [x for x in rec if x[6] == 'NEW ROUND' and x[7] == 0 and x[2] == 'settled']
        o = {'r': r['r'], 'method': r['method'], 'mode': r['mode'], 'pre': r['pre'], 'recs': len(rec), 'leak_enabled_while_moving': len(leak), 'hb_mismatch': len(hbm)}
        if ca:
            t0 = ca[0][1]; e = [x for x in en if x[1] >= t0 - 1]
            o['catch'] = {'caught_poll_t': t0, 'banner_t': ban[0][1] if ban else None, 'enabled_t': e[0][1] if e else None, 'ms_caught_to_enabled': round(e[0][1] - t0, 1) if e else None}
        cb = [x for x in rec if x[0] == 'b' and (x[8] == 'CASHED OUT' or x[8].startswith('CAP'))]
        if cb:
            e = [x for x in en if x[1] >= cb[0][1] - 1]; o['cash'] = {'banner_t': cb[0][1], 'ms_banner_to_enabled': round(e[0][1] - cb[0][1], 1) if e else None}
        lat = r['lat']; o['click_to_commit_ms'] = round(lat['commit'] - lat['t0'], 1) if lat and lat.get('commit') else None
        bb = [x for x in rec if x[5]]; o['breath_poll_span_ms'] = round(bb[-1][1] - bb[0][1], 1) if bb else None
        # states of the button while the breath is on
        o['breath_btn'] = sorted(set((x[6], x[7], x[2]) for x in bb))
        print(json.dumps(o))
