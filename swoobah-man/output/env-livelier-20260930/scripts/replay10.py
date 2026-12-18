"""replay10.py -- deterministic replay: a FRESH process re-renders sample frames of one variant out of order and compares the
pixel md5 with evidence/<variant>-frames.json.   python scripts/replay10.py current|livelier [k ...]   -> evidence/replay-<v>.json"""
import os, sys
sys.dont_write_bytecode = True
if os.environ.get('PYTHONDONTWRITEBYTECODE') != '1':
    raise SystemExit('set PYTHONDONTWRITEBYTECODE=1')
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lv_common as L
import json, hashlib


def main(v, ks):
    I3 = L.load_candidate()
    C, M1, B2 = I3.C, I3.M1, I3.B2
    if v == 'livelier':
        import livelier as LVm
        LVm.install_livelier(I3)
    B2.globals2()
    amb = B2.Ambient2('desktop'); cast = M1.Cast('desktop'); pel = B2.Pellets('desktop', cast); cave = C.Cave('desktop')
    ref = json.loads((L.LV / 'evidence' / ('%s-frames.json' % v)).read_text(encoding='utf8'))['frames']
    res = {}
    for k in ks:
        L.stop_check('replay/%s/%d' % (v, k))
        clock = k * 1000.0 / 60
        ov = cast.overlay(k)
        b2, _ = cave.apply(amb.frame(clock), clock)
        full = M1.composite(pel.apply(b2, k), ov)
        red = M1.composite(pel.apply(amb.frame(clock, reduced=True), k), ov)
        a, b = hashlib.md5(full.tobytes()).hexdigest(), hashlib.md5(red.tobytes()).hexdigest()
        res['f%04d' % k] = {'full_identical': a == ref[k]['full'], 'reduced_identical': b == ref[k]['reduced'], 'full_md5': a}
    (L.LV / 'evidence' / ('replay-%s.json' % v)).write_text(json.dumps(res, indent=1), encoding='utf8')
    L.log('- replay %s (fresh process, order %s): %s' % (v, ks, {k: x['full_identical'] and x['reduced_identical'] for k, x in res.items()}))
    print(json.dumps(res, indent=1))


if __name__ == '__main__':
    ks = [int(a) for a in sys.argv[2:]] or [599, 0, 330, 186, 450]
    try:
        main(sys.argv[1], ks)
    except L.Stop as e:
        print('STOPPED', e); sys.exit(3)
