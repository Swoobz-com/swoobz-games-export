import re, glob, os, sys
d = sys.argv[1]
for f in sorted(glob.glob(d + '/*.log')):
    t = open(f, encoding='utf8', errors='replace').read()
    m = re.search(r'near-third b\* swing ([0-9.]+) \(floor 0.60\) . far-third swing ([0-9.]+)', t)
    rows = re.findall(r't=(\d+) mul ([0-9.]+)(?: \[CLIP\])?\s+near db\* ([+-][0-9.]+)\s+far db\* ([+-][0-9.]+)\s+\((\d+)px\)', t)
    fails = len(re.findall(r'  FAIL ', t))
    print(os.path.basename(f)[:-4].ljust(14), 'swing', m.group(1) if m else None, 'far', m.group(2) if m else None, 'FAIL', fails, '| near', [r[2] for r in rows], 'px', [r[4] for r in rows])
