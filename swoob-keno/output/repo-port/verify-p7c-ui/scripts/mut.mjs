// Claim 9: one-line mutants in a scratch copy; each is rebuilt from the frozen source, then keno-console.test.ts runs against the result
import { execFileSync as X } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
const S = "C:/Users/Erstr/AppData/Local/Temp/claude/a69e7365727ef6d6/4c455da7-964b-480d-a1df-2b4243622478/scratchpad/verify-7c-ui";
const P = `${S}/repo/app/platform`;
const K = `${P}/lib/casino/keno`;
const SRC = "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoob-keno/output/s17-betui/b1-world/tree";
const OUT = "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoob-keno/output/repo-port/verify-p7c-ui/mut";
fs.mkdirSync(OUT, { recursive: true });
const FILES = { js: "presentation/keno-console.js", css: "presentation/keno-console.css", build: "build-presentation.mjs" };
const pristine = Object.fromEntries(Object.entries(FILES).map(([k, f]) => [k, fs.readFileSync(`${K}/${f}`, "utf8")]));
const restore = () => { for (const [k, f] of Object.entries(FILES)) fs.writeFileSync(`${K}/${f}`, pristine[k]); };
const M = [
	["C-must-kill-parse-plus1", "js", 'BigInt(frac.padEnd(6, "0"))', 'BigInt(frac.padEnd(6, "0")) + 1n'],
	["M01-rung-round-down-strict", "js", "for (const rung of open) if (rung <= micro) stake = rung;", "for (const rung of open) if (rung < micro) stake = rung;"],
	["M02-loss-reached-gt", "js", 'return typeof limit === "bigint" && wagered - returned >= limit;', 'return typeof limit === "bigint" && wagered - returned > limit;'],
	["M03-loss-limit-times2", "js", "return wager * BigInt(setting);", "return wager * BigInt(setting) * 2n;"],
	["M04-autoplay-term-off", "js", "!busy && !autoplayActive && phase", "!busy && phase"],
	["M05-load-fallback-to-1", "js", "lossSel.value = LOSS_OFF;", 'lossSel.value = "1";'],
	["M06-comma-dropped", "js", '.replace(",", ".")', '.replace(",", "")'],
	["M07-roundstart-keeps-field", "js", 'if (d.type === "round-start") cancel();', 'if (d.type === "round-start") void 0;'],
	["M08-blur-discards", "js", "if (editing()) commit();", "if (editing()) cancel();"],
	["M09-field-opens-in-round", "js", "if (!S.canStep || editing()) return;", "if (editing()) return;"],
	["M10-stepper-discards-typed", "js", '$(id)?.addEventListener("pointerdown", () => commit(), true);', '$(id)?.addEventListener("pointerdown", () => cancel(), true);'],
	["M11-nextpace-skips-instant", "js", "PACES[(PACES.indexOf(pace) + 1) % PACES.length]", "PACES[(PACES.indexOf(pace) + 1) % 2]"],
	["M12-rounds-min-zero", "js", "if (n < AUTO_ROUNDS_MIN) return null;", "if (n < 0) return null;"],
	["M13-note-24s", "js", "export const BET_NOTE_MS = 2400;", "export const BET_NOTE_MS = 24000;"],
	["M14-wheel-640-to-64", "js", "export const WHEEL_SPIN_MS = 640;", "export const WHEEL_SPIN_MS = 64;"],
	["M15-next-label-shows-chosen", "js", '<span class="keno-next">next: ${PACE_LABEL[nextPace(chosen)]}</span>', '<span class="keno-next">next: ${PACE_LABEL[chosen]}</span>'],
	["M16-css-instant-floor-1800", "css", "--round-floor-ms: 500ms;", "--round-floor-ms: 1800ms;"],
	["M17-css-instant-gap-450", "css", "--autoplay-gap-ms: 150ms;", "--autoplay-gap-ms: 450ms;"],
	["M18-build-hint-no-STOP", "build", " Tap STOP to end it.`", "`"],
	["M19-build-plural-1-rounds", "build", "`Runs ${rounds} round${rounds === 1 ? '' : 's'}. FIRE turns into STOP.`", "`Runs ${rounds} rounds. FIRE turns into STOP.`"],
	["M20-build-loss-default-1-bet", "build", '<option value="off" selected>OFF</option><option value="1">1 BET</option>', '<option value="off">OFF</option><option value="1" selected>1 BET</option>'],
	["M21-build-instant-names-turbo", "build", "chosenPace !== 'normal' ? `${chosenPace} · presentation only` : ''", "chosenPace !== 'normal' ? `turbo · presentation only` : ''"],
	["M22-build-aria-1-rounds", "build", "`auto · ${S.plannedRounds} round${S.plannedRounds === 1 ? '' : 's'}`", "`auto · ${S.plannedRounds} rounds`"],
];
const only = process.env.ONLY ? process.env.ONLY.split(",") : null;
const run = (id) => {
	const env = { ...process.env, SOURCE_DIR: SRC };
	delete env.KENO_BUILD_OUT; delete env.KENO_DOC_OUT;
	try { X(process.execPath, [`${K}/build-presentation.mjs`], { env, stdio: "pipe" }); } catch (e) { return { id, status: "BUILD FAILED: " + String(e.stderr).split("\n").find((l) => /Error/.test(l)) }; }
	const json = `${OUT}/mut-${id}.json`;
	fs.rmSync(json, { force: true });
	let exit = 0;
	try { X(process.execPath, [`${P}/node_modules/vitest/vitest.mjs`, "run", "lib/casino/keno/keno-console.test.ts", "--reporter=json", `--outputFile=${json}`], { cwd: P, stdio: "pipe", env: { ...env, KENO_SOURCE_DIR: SRC } }); } catch (e) { exit = e.status; }
	if (!fs.existsSync(json)) return { id, exit, status: "INVALID (no report)" };
	const r = JSON.parse(fs.readFileSync(json, "utf8"));
	if (!r.numTotalTests) return { id, exit, status: "INVALID (0 tests)" };
	const failed = r.testResults.flatMap((t) => t.assertionResults).filter((a) => a.status === "failed").map((a) => a.title);
	return { id, exit, total: r.numTotalTests, passed: r.numPassedTests, killed: failed.length > 0, failed };
};
const res = [];
try {
	for (const [id, which, a, b] of [["B0-baseline", null], ...M]) {
		if (only && !only.includes(id) && id !== "B0-baseline") continue;
		restore();
		let r;
		try {
			if (which) { const s = pristine[which]; const n = s.split(a).length - 1; if (n !== 1) throw new Error(`anchor count ${n}: ${a}`); fs.writeFileSync(`${K}/${FILES[which]}`, s.replace(a, () => b)); }
			r = run(id);
		} catch (e) { r = { id, status: "HARNESS: " + e.message }; }
		res.push(r);
		console.log(JSON.stringify(r).slice(0, 400));
		if (id === "B0-baseline" && !(r.total > 0 && r.failed.length === 0)) throw new Error("baseline not green");
	}
} finally {
	restore();
	try { X(process.execPath, [`${K}/build-presentation.mjs`], { env: { ...process.env, SOURCE_DIR: SRC }, stdio: "pipe" }); } catch (e) { console.log("final rebuild failed"); }
	fs.writeFileSync(`${OUT}/mutants.json`, JSON.stringify(res, null, 1));
}
