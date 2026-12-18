# r4d: print a probe json one case per line.  python show.py <file in ../data>
import json, os, sys
d = json.load(open(os.path.join(os.path.dirname(__file__), '..', 'data', sys.argv[1])))
for k, v in d.get('cases', d).items():
    print(k, json.dumps(v))
