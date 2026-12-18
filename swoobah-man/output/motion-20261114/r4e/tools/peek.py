import json, os, sys
# python peek.py <tagA> <tagB> <frame>  : show the fields that differ at one frame
V = 'C:/Users/Erstr/AppData/Local/Temp/claude/a69e7365727ef6d6/8b38abea-4d54-49bd-8169-316b1976c758/scratchpad/r4e/vdata'
def load(t):
    return [json.loads(l) for l in open(os.path.join(V, t + '.ndjson')) if l.strip()]
a, b, i = load(sys.argv[1]), load(sys.argv[2]), int(sys.argv[3])
x, y = a[i], b[i]
for k in sorted(set(x) | set(y)):
    if x.get(k) != y.get(k): print(k, str(x.get(k))[:160], '|', str(y.get(k))[:160])
