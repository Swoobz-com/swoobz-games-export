const fs = require("fs");
let s = fs.readFileSync("a4c-vero.mjs", "utf8");
const rep = (a, b) => { if (!s.includes(a)) throw new Error("anchor " + a); s = s.split(a).join(b); };
rep("const ALLOWED = [\"\",\"cA4\",\"budgetup\"];", "const ALLOWED = [\"\",\"cA4\",\"budgetup\",\"budgetdown\"];");
rep("  if(CONTROL==='budgetup')", "  if(CONTROL==='budgetdown')rep('var S41_DISP_LATE_BYTES_PER_FIGURE = 12 * 1024 * 1024;','var S41_DISP_LATE_BYTES_PER_FIGURE = ' + (process.env.VBUD || '10.5') + ' * 1024 * 1024;');\n  if(CONTROL==='budgetup')");
rep("['nocache','cA1','cA2','cA2rim','budgetup',", "['nocache','cA1','cA2','cA2rim','budgetup','budgetdown',");
fs.writeFileSync("a4c-vero-bud.mjs", "/* VEROTTY R19 VARIANT of a4c-vero.mjs: adds served product mutation budgetdown (S41_DISP_LATE_BYTES_PER_FIGURE -> VBUD MiB) for the ESC-5 option-b cost arm only. Not a gate. */\n" + s);
