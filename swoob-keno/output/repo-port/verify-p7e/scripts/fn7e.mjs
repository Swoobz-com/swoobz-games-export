import fs from "node:fs";
const S = "C:/Users/Erstr/AppData/Local/Temp/claude/a69e7365727ef6d6/4c455da7-964b-480d-a1df-2b4243622478/scratchpad/verify-7e";
const OUT = "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoob-keno/output/repo-port/verify-p7e";
const rd = (t, rel = "lib/casino/keno/presentation/keno-console.js") => fs.readFileSync(`${S}/${t}/app/platform/${rel}`, "utf8");
const N = rd("new");
const grab = (src, name) => {
	const at = src.search(new RegExp(`export (?:async )?function ${name}\\(`));
	if (at < 0) return null;
	let i = src.indexOf("{", src.indexOf(")", at)), d = 0;
	for (let j = i; j < src.length; j++) { if (src[j] === "{") d++; else if (src[j] === "}" && --d === 0) return src.slice(at, j + 1); }
};
const lines = [];
const FN = ["parseStakeMicro", "stakeRungFor", "fmtMicro", "wagerRequestOpen", "lossLimitMicro", "lossLimitReached", "parseRounds", "nextPace", "createPace", "paceFace", "paceNote", "createWheelSpin"];
for (const v of ["prev", "base"]) {
	const O = rd(v);
	lines.push(`== HEAD vs ${v}`);
	for (const f of FN) { const a = grab(O, f), b = grab(N, f); lines.push(`${f.padEnd(18)} ${a === null ? "MISSING(old)" : a === b ? "identical" : "DIFFERENT"}`); }
	// constants
	for (const c of ["MICRO_PER_UNIT", "BET_NOTE_MS", "AUTO_ROUNDS_MIN", "AUTO_ROUNDS_MAX", "AUTO_ROUNDS_DIGITS", "LOSS_OFF", "WHEEL_SPIN_MS", "WHEEL_RUN_TURN_MS", "WHEEL_COAST_MS", "WHEEL_REST_DEG"]) { const re = new RegExp(`export const ${c} = [^;]*;`); lines.push(`const ${c.padEnd(20)} ${(re.exec(O)?.[0] ?? "-") === (re.exec(N)?.[0] ?? "-") ? "identical" : `DIFFERENT: ${re.exec(O)?.[0]} -> ${re.exec(N)?.[0]}`}`); }
	// commit(): body diff
	const cut = (s) => s.slice(s.indexOf("const commit = () =>"), s.indexOf('betVal.addEventListener("click"'));
	const a = cut(O).split("\n"), b = cut(N).split("\n"), sa = new Set(a), sb = new Set(b);
	lines.push("commit() lines only in old: " + JSON.stringify(a.filter((x) => !sb.has(x))));
	lines.push("commit() lines only in new: " + JSON.stringify(b.filter((x) => !sa.has(x))));
	const cut2 = (s) => s.slice(s.indexOf("const range = () =>"), s.indexOf("const editing"));
	lines.push("range() identical: " + (cut2(O) === cut2(N)));
	// other files
	for (const rel of ["public/originals/keno/js/game.js", "public/originals/keno/js/round-host.js", "public/originals/keno/js/math.js", "lib/casino/keno/keno-math.ts", "lib/casino/keno/keno-constants.json", "lib/casino/keno/keno-draw.ts"]) {
		const f1 = `${S}/${v}/app/platform/${rel}`, f2 = `${S}/new/app/platform/${rel}`;
		lines.push(`${rel.padEnd(52)} ${fs.existsSync(f1) ? (fs.readFileSync(f1).equals(fs.readFileSync(f2)) ? "byte-identical" : "DIFFERENT") : "n/a"}`);
	}
}
const txt = lines.join("\n"); console.log(txt); fs.writeFileSync(`${OUT}/task7-function-diff.txt`, txt);
