import re
n = 0
bad = 0
for line in open("C:/Users/Erstr/swoobz-work/m4/verify-r4c/logs/probe-before-e1.log", encoding="utf8"):
    m = re.match(r"before (e1-\S+) paints.*?new-round paints (\d+) \| punch\(imp\)!=1: (\d+)", line)
    if not m:
        continue
    n += 1
    if int(m.group(3)) > 0:
        bad += 1
    print(m.group(1), "new-round paints", m.group(2), "punch!=1", m.group(3))
print("scenarios", n, "with a carried punch on a new-round paint", bad)
