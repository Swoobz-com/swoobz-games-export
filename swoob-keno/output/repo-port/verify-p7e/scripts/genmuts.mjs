import fs from "node:fs";
const BASE = "C:/Users/Erstr/AppData/Local/Temp/claude/a69e7365727ef6d6/4c455da7-964b-480d-a1df-2b4243622478/scratchpad/verify-7d/mutbase/app/platform";
const M = [];
// commit(): two flow lines that are not anchors of the gate's own self-test
const cA = "const micro = parseStakeMicro(typed);";
const cB = "const r = stakeRungFor(micro, WAGER_LADDER, openRung);";
const rA = "const lo = stakeRungFor(0n, WAGER_LADDER, openRung);";
const expr = {
	"unary plus": (x) => `BigInt(+String(${x}))`,
	"Math.round": (x) => `Math.round(${x})`,
	"parseFloat": (x) => `parseFloat(${x})`,
	"/ 1": (x) => `(${x} / 1)`,
	"* 1": (x) => `(${x} * 1)`,
	"- 0": (x) => `(${x} - 0)`,
	"| 0": (x) => `(${x} | 0)`,
	"~~": (x) => `~~${x}`,
	">>> 0": (x) => `(${x} >>> 0)`,
	"Number()": (x) => `Number(${x})`,
	"parseInt": (x) => `parseInt(${x})`,
	"Math.floor": (x) => `Math.floor(${x})`,
	".toFixed": (x) => `(${x}).toFixed(2)`,
	"JSON.parse": (x) => `JSON.parse(String(${x}))`,
	"x * 1.5": (x) => `(${x} * 1.5)`,
	"1e6 * x": (x) => `(1e6 * ${x})`,
	"x % 1": (x) => `(${x} % 1)`,
	"x ** 1": (x) => `(${x} ** 1)`,
	"Math.max": (x) => `Math.max(${x}, 0)`,
	"BigInt(x)": (x) => `BigInt(${x})`,
};
let i = 0;
for (const [k, f] of Object.entries(expr)) {
	M.push([`C-micro[${k}]`, cA, `const micro = parseStakeMicro(${f("typed")});`]);
	M.push([`C-rung[${k}]`, cB, `const r = stakeRungFor(${f("micro")}, WAGER_LADDER, openRung);`]);
	M.push([`R-lo[${k}]`, rA, `const lo = stakeRungFor(${f("0n")}, WAGER_LADDER, openRung);`]);
}
fs.writeFileSync(BASE + "/gate-muts.json", JSON.stringify(M));
console.log(M.length, "gate mutants written");
