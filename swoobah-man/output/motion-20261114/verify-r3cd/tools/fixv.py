v = open("VERDICT.md", encoding="utf-8").read()
a = "at 90-160 ms after the celebrate start, 53-158 ms long (data/ft4-celebrate-phone.txt)"
assert a in v
v = v.replace(a, "at 70-160 ms after the celebrate start (one run also at 0 and 477 ms), 53-158 ms long (data/ft4-celebrate-phone.txt, pooled Fisher two-sided 0.105; def alone 0.17, env alone 0.65)")
open("VERDICT.md", "w", encoding="utf-8").write(v)
print("ok")
