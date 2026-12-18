# B2 run 2 fix F-OWN (gate 3 zone-2 faults, case "zone 2 claims pool P03 (owned by zone 1)"): a pool id declared by two zones was accepted; zone 2 drew a second
# pool under zone 1's id (44,066 px vs the reference) and census().pools listed P03 twice. A pool id belongs to ONE zone: a global step, in index order, drops whole
# (dropReady) a zone that declares a pool id an earlier kept zone already owns. python fix_ownpools.py <in.js> <out.js>
import sys
p = sys.argv[1]; s = open(p, encoding='utf8', newline='').read()
def rep(a, b):
    global s
    assert s.count(a) == 1, ('anchor', a[:90]); s = s.replace(a, b)
rep("""      okZ = deriveTransientWindow(okZ);
      okZ = capEvents(okZ);""",
    """      okZ = ownPools(okZ);
      okZ = deriveTransientWindow(okZ);
      okZ = capEvents(okZ);""")
rep("""  /* B2 (M1d second opinion on m-1): the planner's input is bounded by the events of ALL zones.""",
    """  /* B2 run 2 (zone-2 fault gate): a pool id belongs to ONE zone (census pools, innerAlpha and the ownership of the old breath read pools by id). Zones are taken in
   * index order; a zone that declares a pool id an earlier kept zone already owns is dropped whole, the earlier zone keeps it. */
  function ownPools(okZ) {
    var owner = {}, keep = [];
    okZ.forEach(function (Z) {
      var clash = Object.keys(Z.pools).filter(function (id) { return owner[id]; });
      if (clash.length) { dropReady(Z, 'pool ' + clash.join(', ') + ' already belongs to ' + owner[clash[0]]); return; }
      Object.keys(Z.pools).forEach(function (id) { owner[id] = Z.id; }); keep.push(Z);
    });
    return keep;
  }
  /* B2 (M1d second opinion on m-1): the planner's input is bounded by the events of ALL zones.""")
open(sys.argv[2], 'w', encoding='utf8', newline='').write(s)
