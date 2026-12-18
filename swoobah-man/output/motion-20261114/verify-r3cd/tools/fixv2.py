v = open("VERDICT.md", encoding="utf-8").read()
a = "  - After 10 taps the go key and pad keys differ from idle only because a round is running (phone def: 21,221 and 15,956 px); the key boxes did not move."
assert a in v
b = "  - After 10 taps the key class is back to plain k dn (no prs) and the transform is none. The go and pad crops differ from idle by 21,221 / 15,956 px on W and by 21,235 / 15,956 px on the older 9079abde page (a round is running after the go tap); same size on both, so not a stuck press."
v = v.replace(a, b)
open("VERDICT.md", "w", encoding="utf-8").write(v)
print("ok")
