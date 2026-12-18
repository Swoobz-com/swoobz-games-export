// node sumbet.mjs <log>: item 8 summary per size
import fs from "node:fs";
for (const line of fs.readFileSync(process.argv[2], "utf8").split("\n")) {
  const m = /^(\d+x\d+) (\{.*\})\s*$/.exec(line);
  if (!m) { if (line.trim()) console.log(line.slice(0, 300)); continue; }
  const r = JSON.parse(m[2]);
  console.log(`\n## ${m[1]}`);
  console.log(`steppers ${r.idle.steppers.join(", ")}; input font ${r.editing.inputFont}; note font ${r.editing.noteFont}`);
  console.log(`bar gap (px) to: ${Object.entries(r.idle.barVs).map(([k, v]) => `${k} ${v}`).join(", ")}`);
  for (const k of ["idle", "editing", "editing100", "enter7", "noteCleared", "escape50", "blur2", "typed10ThenPlus", "min", "max", "invalid", "keyboard"]) {
    const s = r[k];
    if (!s) continue;
    const nv = s.note ? Object.entries(s.noteVs).map(([a, v]) => `${a} ${v}`).join(", ") : "-";
    const inp = s.input ? ` input ${JSON.stringify(s.input.box)} visible ${s.input.fullyVisible} onTop ${s.input.onTop} textFits ${s.input.textFits} value "${s.input.value}"` : "";
    console.log(`- ${k}: bet ${s.bet}, editing ${s.editing}, note "${s.note}"${inp}; vh ${s.vh}; note gap to: ${nv}`);
  }
  console.log(`- round start while typing: ${JSON.stringify(r.roundStart)}`);
}
