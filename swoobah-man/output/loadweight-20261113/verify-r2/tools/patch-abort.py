s = open('vfault.mjs', encoding='utf8').read()
k = "      if (m === 'wrongtype')"
add = "      if (m === 'abort') { const half = body.subarray(0, Math.floor(body.length * (arg ? +arg : 0.5))); rec.status = 200; res.writeHead(200, { 'content-type': type, 'content-length': body.length }); res.write(half); setTimeout(() => res.socket && res.socket.destroy(), 50); return; }\n"
assert k in s and "m === 'abort'" not in s
open('vfault.mjs', 'w', encoding='utf8').write(s.replace(k, add + k, 1))
print('patched')
