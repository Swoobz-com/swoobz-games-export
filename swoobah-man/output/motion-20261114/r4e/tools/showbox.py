import json, sys, os
# python showbox.py <tag> <key>  -> print every box of data/layout_<tag>.json
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data')
d = json.load(open(os.path.join(D, 'layout_' + sys.argv[1] + '.json')))
r = d[sys.argv[2]]
for k, v in r['boxes'].items():
    print(k, v)
print('view', r['view'], 'canvas', r['canvas'])
