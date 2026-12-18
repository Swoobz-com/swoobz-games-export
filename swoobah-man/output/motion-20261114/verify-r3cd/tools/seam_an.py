import json, sys, collections
MOVING = {'approach', 'search', 'approach2', 'lunge', 'withdraw'}
def first_enabled(rr, k0):
    en = [r for r in rr if r['k'] >= k0 and r['t'] == 'NEW ROUND' and not r['d']]
    return en[0]['k'] if en else None
def approaches(rr):
    aps = []; cur = None
    for r in rr:
        if r['hs'] and cur is None: cur = {'k0': r['k'], 'stages': [], 'px': collections.OrderedDict()}
        if cur is not None:
            if r['hs'] and (not cur['stages'] or cur['stages'][-1] != r['hs']): cur['stages'].append(r['hs'])
            if r['hs'] in ('approach', 'search') and 'px' in r: cur['px'][r['px']] = cur['px'].get(r['px'], 0) + 1
            cur['k1'] = r['k']
            if not r['hs']: aps.append(cur); cur = None
    if cur: aps.append(cur)
    return [{'stages': a['stages'], 'kind': 'fake' if 'withdraw' in a['stages'] else ('real' if 'caught' in a['stages'] else '?'), 'frames': a['k1'] - a['k0'] + 1, 'prereveal_px': dict(a['px'])} for a in aps]
def breath(rr):
    bbf = [r['k'] for r in rr if r['bb']]
    if not bbf: return None
    seg = 1
    while seg < len(bbf) and bbf[seg] == bbf[seg - 1] + 1: seg += 1
    fr = [r for r in rr if bbf[0] <= r['k'] < bbf[0] + seg]
    return {'frames': seg, 'ms': round(seg * 16.667, 1), 'first_k_rel': bbf[0] - rr[0]['k'], 'total_bb_frames': len(bbf),
            'btn': sorted(set((r['t'], r['d'], r['up'], r['dn'], r['ph']) for r in fr)), 'clock': [fr[0]['c'], fr[-1]['c']]}
def round_rec(info, rr):
    rec = {'r': info['r'], 'seed': info.get('seed'), 'mode': info['mode'], 'method': info['method'], 'start': info['startState']['t'] + '/' + ('dis' if info['startState']['d'] else 'en'),
           'afterPress': info['afterPress'], 'frames': len(rr), 'stages': info['stages'], 'strikes': len(info['events']), 'final': info['final'], 'breath': breath(rr)}
    ca = [r for r in rr if r['hs'] == 'caught']
    if ca:
        k0 = ca[0]['k']; ban = [r for r in rr if r['ban'] == 'THE BUSTER GOT YOU']; ek = first_enabled(rr, k0)
        rec['catch'] = {'caught_k': k0, 'banner_k': ban[0]['k'] if ban else None, 'enabled_k': ek, 'ms_after_caught': round((ek - k0) * 16.667, 1) if ek else None,
                        'ms_after_banner': round((ek - ban[0]['k']) * 16.667, 1) if ek and ban else None}
    cb = [r for r in rr if r['ban'] == 'CASHED OUT' or r['ban'].startswith('CAP')]
    if cb and not ca:
        ek = first_enabled(rr, cb[0]['k']); rec['cashout'] = {'banner_k': cb[0]['k'], 'enabled_k': ek, 'ms_after_banner': round((ek - cb[0]['k']) * 16.667, 1) if ek else None}
    rec['approaches'] = approaches(rr)
    return rec
def an(path):
    d = json.load(open(path)); rows = d['rows']; log = d['log']
    out = {'tag': log['tag'], 'frames': len(rows), 'errs': [e for e in log['errs'] if 'favicon' not in e]}
    viol = [r for r in rows if r['hs'] in MOVING and not (r['d'] and r['t'] == 'PLAY')]
    out['L1_moving_but_enabled_or_newround'] = len(viol); out['L1_examples'] = [(r['k'], r['hs'], r['t'], r['d']) for r in viol[:3]]
    out['hb_mismatch'] = len([r for r in rows if r['hb'] != (r['hs'] != '' and r['hs'] != 'caught')])
    out['enabledNEWROUND_while_moving'] = len([r for r in rows if r['t'] == 'NEW ROUND' and not r['d'] and r['hs'] in MOVING])
    out['enabled_then_warden_next_frames'] = len([i for i in range(len(rows) - 3) if rows[i]['t'] == 'NEW ROUND' and not rows[i]['d'] and rows[i]['ph'] == 'settled' and rows[i]['hs'] == '' and rows[i + 1]['hs'] in MOVING])
    out['rounds'] = [round_rec(info, [r for r in rows if r['rid'] == info['r']]) for info in log['rounds']]
    allpx = collections.Counter(); kinds = collections.defaultdict(set)
    for rec in out['rounds']:
        for a in rec['approaches']:
            for h, n in a['prereveal_px'].items(): allpx[h] += n; kinds[h].add(a['kind'])
    out['prereveal_px_hashes'] = {h: [allpx[h], sorted(kinds[h])] for h in allpx}
    return out
def show(o):
    for k, v in o.items():
        if k != 'rounds': print(k, v)
    for r in o['rounds']:
        print(json.dumps({k: v for k, v in r.items() if k != 'approaches'}, default=str))
        print('   approaches', [(a['kind'], a['frames'], a['prereveal_px']) for a in r['approaches']])
if __name__ == '__main__':
    for p in sys.argv[1:]: show(an(p))
