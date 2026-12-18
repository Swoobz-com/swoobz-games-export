# r4d: peek at the first rows of one F4 run in two builds (diagnostics only)
import json, os, sys
D = os.path.join(os.path.dirname(__file__), '..', 'data')
a, b, run = sys.argv[1], sys.argv[2], sys.argv[3]
A, B = json.load(open(os.path.join(D, f'f4_{a}.json')))['out'][run], json.load(open(os.path.join(D, f'f4_{b}.json')))['out'][run]
for i in (0, 1, 2, 20):
    la, lb = A[i]['lan'].split(','), B[i]['lan'].split(',')
    print(i, A[i]['st'], A[i]['kOld'], B[i]['kNew'], 'a', la[:3], 'b', lb[:3], 'ratio', [round(float(x) / float(y), 6) for x, y in zip(la[:3], lb[:3])])
