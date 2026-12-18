s = open("part5.txt", encoding="utf-8").read()
a = "the new build has 3 frames of 53-176 ms at about 1.6-2.1 s in 10 of 10 runs (def worst 123-176, env 105-141)."
assert a in s
b = "the new build has 3 frames (def) or 2 frames (env) of 53-176 ms at about 1.6-2.1 s in 10 of 10 runs (slice worst: def 123-176, env 105-141)."
s = s.replace(a, b)
open("part5.txt", "w", encoding="utf-8").write(s)
v = open("VERDICT.md", encoding="utf-8").read()
k = "## 6. Logic identical"
assert k in v
v = v.replace(k, open("part5.txt", encoding="utf-8").read().strip("\n") + "\n\n" + k, 1)
open("VERDICT.md", "w", encoding="utf-8").write(v)
print("assembled", len(v))
