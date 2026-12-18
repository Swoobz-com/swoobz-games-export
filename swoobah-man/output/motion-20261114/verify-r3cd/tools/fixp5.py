s = open("part5.txt", encoding="utf-8").read()
a = "no such cluster in the phone emulation (1.5-4 s slice worst 18.5-19.1 ms in 9 of 10 def runs, 18.5-18.9 in 10 of 10 env runs)."
assert a in s
b = "no 100 ms cluster in the phone emulation. 1.5-4 s slice worst, now vs before: def 7 of 10 runs at 18.5-19.1 ms and 3 of 10 at 36-90 ms, vs 7 of 10 at 18.5-18.9 and 3 of 10 at 35-87; env 10 of 10 at 18.5-18.9, vs 7 of 10 and 3 of 10 at 35-36."
s = s.replace(a, b)
open("part5.txt", "w", encoding="utf-8").write(s)
print("fixed")
