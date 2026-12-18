s = open("seam4.mjs", encoding="utf-8").read()
a = "    if (st.ph === 'settled') { if (settledAt < 0) settledAt = i; if (i - settledAt > 90) break; }\n  }\n  if (st.ph !== 'settled')"
assert a in s, "a"
b = "    if (st.ph === 'settled' && (!st.hs || st.hs === 'caught')) { if (settledAt < 0) settledAt = i; if (i - settledAt > 90) break; }\n  }\n  if (st.ph !== 'settled' || (st.hs && st.hs !== 'caught'))"
s = s.replace(a, b)
a2 = "if (st.ph === 'settled') { if (settledAt < 0) settledAt = i; if (i - settledAt > 90) break; } } }"
assert a2 in s, "a2"
b2 = "if (st.ph === 'settled' && (!st.hs || st.hs === 'caught')) { if (settledAt < 0) settledAt = i; if (i - settledAt > 90) break; } } }"
s = s.replace(a2, b2)
open("seam4.mjs", "w", encoding="utf-8").write(s)
print("ok")
