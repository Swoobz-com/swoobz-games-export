// node sumhint.mjs <log>... -> markdown table: per size and hint variant, the gaps (px) between the hint and the typed rounds field
import fs from "node:fs";
const rows = [];
let worst = Infinity;
const extra = [];
for (const file of process.argv.slice(2)) {
  for (const line of fs.readFileSync(file, "utf8").split("\n")) {
    const m = /^(\d+x\d+) (\{.*\})\s*$/.exec(line);
    if (!m) continue;
    const r = JSON.parse(m[2]);
    for (const [k, v] of Object.entries(r)) {
      if (k === "targets") {
        extra.push(`| ${m[1]} | ${v.n} | ${v.bad.length ? JSON.stringify(v.bad) : "none"} | ${v.inputFont} | ${v.inputH} | ${v.body} | ${v.more} | ${v.law} |`);
        continue;
      }
      if (!m[1].startsWith("1440")) worst = Math.min(worst, v.boxVsField, v.textVsRing, v.textVsNote ?? Infinity);
      rows.push(`| ${m[1]} | ${k} | ${v.hint}${v.note ? ` [note: ${v.note}]` : ""} | ${v.lines} | ${v.boxVsField} | ${v.textVsField} | ${v.textVsRing} | ${v.textVsNote ?? "-"} | ${v.textVsTitle} | ${v.focused ? "yes" : "no"} | ${v.innerScroll} |`);
    }
  }
}
console.log("| size | variant | hint text | lines | hint box vs field | hint text vs field | hint text vs focus ring | hint text vs note | hint text vs title | field focused | inner scroll px |");
console.log("|---|---|---|---|---|---|---|---|---|---|---|");
console.log(rows.join("\n"));
console.log(`\nSmallest phone gap (hint box vs field, hint text vs ring, hint text vs note): ${worst} px\n`);
console.log("| size | controls | under 44 px or not tappable | input font | input height | body scroll/client/overflow | scroll cue | footnote |");
console.log("|---|---|---|---|---|---|---|---|");
console.log(extra.join("\n"));
