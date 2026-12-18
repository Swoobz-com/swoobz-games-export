"""B2: make hang-env.cjs (copy of the verifier's vv-m1d-env.cjs) able to resolve a bitmap LATE (600 ms, after a patched 200 ms watchdog) and count closes."""
s = open('hang-env.cjs').read()
a = "if (mode === 'never') return new Promise(() => {}); return Promise.resolve("
if s.count(a) == 1:
    s = s.replace(a, "if (mode === 'never') return new Promise(() => {}); if (mode === 'late') return new Promise((r) => setTimeout(() => r({ width: 1, height: 1, close() { root.__closed = (root.__closed || 0) + 1; }, _n: n, late: true }), 600)); return Promise.resolve(")
s = s.replace("require('./vv-m1d-env.cjs')", "require('./hang-env.cjs')")
open('hang-env.cjs', 'w').write(s)
z = open('vv-m1d-zones.cjs').read().replace("require('./vv-m1d-env.cjs')", "require('./hang-env.cjs')")
open('vv-m1d-zones.cjs', 'w').write(z)
print('late mode', "mode === 'late'" in s)
