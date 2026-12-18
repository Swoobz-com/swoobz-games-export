# vsumc.py (verotty): one-line-per-scenario summary of l4c json outputs
import json, glob, os, sys
for f in sorted(glob.glob(sys.argv[1] + '/*.json')):
    j = json.load(open(f)); st = j.get('state') or {}; a = (st.get('art') or {})
    tier = j.get('tier') or {}; det = j.get('det') or {}; srv = j.get('server') or {}
    notready = [k for k, v in a.items() if v is False] if isinstance(a, dict) else a
    print(os.path.basename(f)[:-5].ljust(22), 'ready', str(j.get('readyMs')).rjust(6), '| board', st.get('board'), '| art', json.dumps(a)[:110], '| ship', srv.get('ship'), 'png', srv.get('png'), 'faulted', srv.get('nFaulted'),
          '| fb', len(tier.get('fallback', [])) if isinstance(tier, dict) else None, '| badDraw', len(det.get('badDraw', [])), 'badBm', len(det.get('badBm', [])), '| pageErr', len(j.get('pageErrors', [])))
