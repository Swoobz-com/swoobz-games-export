import fs from "node:fs";
for (const l of fs.readFileSync(process.argv[2], "utf8").split("\n")) {
  const i = l.indexOf(" ");
  if (i < 0) continue;
  let r;
  try { r = JSON.parse(l.slice(i + 1)); } catch { console.log(l.slice(0, 200)); continue; }
  for (const s of r) console.log(l.slice(0, i), s.n, JSON.stringify(s.text), s.css, s.ink,
    "median", s.medianVsMedian, "worst5", s.coreVsBgWorst5, "dis", s.dis);
}
