import json, os
# E3: desktop boxes + board view newca vs base; phone HUD boxes newca vs oldca; switch overlap on desktop
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data')
L = lambda t: json.load(open(os.path.join(D, 'layout_' + t + '.json')))
new, base, old = L('newca'), L('base'), L('oldca')
def cmp(a, b, keys, skip):
    bad = []
    for k in keys:
        if k in skip: continue
        if a['boxes'].get(k) != b['boxes'].get(k): bad.append((k, a['boxes'].get(k), b['boxes'].get(k)))
    return bad
for pg in ('def', 'env'):
    for vk in ('d1280', 'd1920'):
        k = pg + '-' + vk; a, b = new[k], base[k]
        bad = cmp(a, b, a['boxes'].keys(), {'#sfxbtn'})
        sv = a['view'] == b['view'] and a['canvas'] == b['canvas']
        sb = a['boxes']['#sfxbtn']
        ov = [c for c, v in a['boxes'].items() if c not in ('#sfxbtn', 'footer', '.hud', '#stage') and v and v[2] > 0 and not (sb[0] >= v[0] + v[2] or sb[0] + sb[2] <= v[0] or sb[1] >= v[1] + v[3] or sb[1] + sb[3] <= v[1])]
        print('E3 desktop', k, 'view+canvas newCA==BASE', sv, a['view']['scale'], b['view']['scale'], 'x', a['view']['x'], b['view']['x'],
              '| boxes differing (excl. switch):', len(bad), bad[:3], '| switch box', sb, 'overlaps', ov)
    for vk in ('p390', 'p360'):
        k = pg + '-' + vk; a, b = new[k], old[k]
        bad = cmp(a, b, a['boxes'].keys(), set())
        print('E3 phone', k, 'HUD boxes newCA vs oldCA differing:', len(bad), bad[:3], '| switch', a['sfx'])
print('DCL (before load) newCA:', {k: v['dcl'] for k, v in new.items()})
