// Task 4 lead (i) and task 5: one-line mutants in the scratch copy. Each mutant: mutate the scratch source, rebuild the scratch
// output with the scratch build script (as a maker would), run the keno lib tests in the scratch platform, restore.
import fs from "node:fs";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
const S = path.dirname(new URL(import.meta.url).pathname.slice(1)).replace(/\//g, "\\");
const P = `${S}\\repo\\app\\platform`, K = `${P}\\lib\\casino\\keno`;
const EVID = "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoob-keno/output/repo-port/verify-p7c-money";
const SOURCE = "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoob-keno/output/s17-betui/b1-world/tree";
const F = { console: `${K}\\presentation\\keno-console.js`, css: `${K}\\presentation\\keno-console.css`, host: `${K}\\presentation\\round-host.js`, build: `${K}\\build-presentation.mjs` };
const pristine = Object.fromEntries(Object.entries(F).map(([k, f]) => [k, fs.readFileSync(f, "utf8")]));
const TESTS = fs.readdirSync(K).filter((f) => /\.test\.ts$/.test(f)).map((f) => `lib/casino/keno/${f}`);
const env = { ...process.env, SOURCE_DIR: SOURCE, KENO_SOURCE_DIR: SOURCE, KENO_BUILD_OUT: `${P}\\public\\originals\\keno`, KENO_DOC_OUT: `${P}\\components\\casino\\keno\\keno-document.ts` };
function rebuild() { try { execFileSync(process.execPath, [F.build], { cwd: P, env, stdio: "pipe" }); return null; } catch (e) { return String(e.stderr ?? e.message).split("\n").find((l) => /Error/.test(l))?.slice(0, 240) ?? "build failed"; } }
function runTests() {
	const r = spawnSync("cmd", ["/c", "node_modules\\.bin\\vitest.cmd", "run", ...TESTS, "--reporter=json", `--outputFile=${S}\\vitest-mutant.json`], { cwd: P, env, encoding: "utf8", maxBuffer: 1 << 28 });
	let j = null; try { j = JSON.parse(fs.readFileSync(`${S}\\vitest-mutant.json`, "utf8")); } catch {}
	const failed = j ? j.testResults.flatMap((t) => t.assertionResults.filter((a) => a.status === "failed").map((a) => `${path.basename(t.name)} > ${a.fullName}`.slice(0, 230))) : [];
	const suiteErrors = j ? j.testResults.filter((t) => t.status === "failed" && t.assertionResults.every((a) => a.status !== "failed")).map((t) => `${path.basename(t.name)}: ${String(t.message).slice(0, 160)}`) : [];
	return { exit: r.status, passed: j?.numPassedTests ?? null, failedCount: j?.numFailedTests ?? null, failed: failed.slice(0, 6), suiteErrors };
}
const MUTANTS = [
	["CONTROL must-kill: MICRO_PER_UNIT 1_000_000n -> 100_000n", "console", "export const MICRO_PER_UNIT = 1_000_000n;", "export const MICRO_PER_UNIT = 100_000n;"],
	["M1 parse: decimals padded to 5, not 6", "console", 'BigInt(frac.padEnd(6, "0"))', 'BigInt(frac.padEnd(5, "0"))'],
	["M2 rung: an exact in-between rung rounds one rung down (<= -> <)", "console", "for (const rung of open) if (rung <= micro) stake = rung;", "for (const rung of open) if (rung < micro) stake = rung;"],
	["M3 rung: host-closed rungs are not filtered out", "console", '.filter((rung) => typeof rung === "bigint" && isOpen(rung))', '.filter((rung) => typeof rung === "bigint")'],
	["M4 guard: wagerRequestOpen ignores an active autoplay run", "console", 'typeof micro === "bigint" && !busy && !autoplayActive && phase === "pick"', 'typeof micro === "bigint" && !busy && phase === "pick"'],
	["M5 loss limit: reached only when strictly over (>= -> >)", "console", 'return typeof limit === "bigint" && wagered - returned >= limit;', 'return typeof limit === "bigint" && wagered - returned > limit;'],
	["M6 loss limit: a malformed select value counts as Off", "console", "if (typeof setting !== \"string\" || !/^[1-9]\\d{0,3}$/.test(setting))\n\t\treturn undefined;", "if (typeof setting !== \"string\" || !/^[1-9]\\d{0,3}$/.test(setting))\n\t\treturn null;"],
	["M7a LEAD (i): float on the stake inside commit() (unary plus, value-preserving)", "console", "detail: { micro: r.stake },", "detail: { micro: BigInt(+String(r.stake)) },"],
	["M7b LEAD (i): float on the stake inside commit(), lossy (cents truncated through a double)", "console", "detail: { micro: r.stake },", "detail: { micro: BigInt(Math.max(1, +String(r.stake) / 1e6 | 0)) * MICRO_PER_UNIT },"],
	["M7c LEAD (i): float on the amounts inside range() (unary plus + Math.max, display)", "console", "? `${fmtMicro(lo.stake)} to ${fmtMicro(hi.stake)}`", "? `${fmtMicro(BigInt(Math.max(0, +String(lo.stake))))} to ${fmtMicro(hi.stake)}`"],
	["M7d LEAD (i): commit() compares the stake as a double", "console", "if (r.stake !== S.wager)\n", "if (+String(r.stake) !== +String(S.wager))\n"],
	["M8 game.js edit: the set-wager listener loses its guard", "build", "if (!wagerRequestOpen({ micro, busy, autoplayActive: autoplay.active, phase: round.get().phase })) return;", "if (false) return;"],
	["M9 css: Instant autoplay gap 150ms -> 0ms", "css", "--autoplay-gap-ms: 150ms;", "--autoplay-gap-ms: 0ms;"],
	["M10 game.js edit: a set loss limit never stops the run", "build", '"if (lossLimitReached(lossLimit, autoplay.wagered, autoplay.returned)) {",', '"if (false && lossLimitReached(lossLimit, autoplay.wagered, autoplay.returned)) {",'],
	["M11 game.js edit: an unset loss limit starts a run anyway (the refusal is removed)", "build", "if (lossLimit === undefined) { setAutoConfig(true);", "if (false) { setAutoConfig(true);"],
	["M12 round-host: setWager takes any bigint, on the ladder or not", "host", 'if (typeof micro !== "bigint" || !WAGER_LADDER.includes(micro))', 'if (typeof micro !== "bigint")'],
	["M13 rounds: cap 500 -> 5000", "console", "export const AUTO_ROUNDS_MAX = 500;", "export const AUTO_ROUNDS_MAX = 5000;"],
	["M14 css: Instant round floor 500ms -> 0ms", "css", "--round-floor-ms: 500ms;", "--round-floor-ms: 0ms;"],
	["M15 console: the typed bet opens while the steppers are locked", "console", "if (!S.canStep || editing()) return;", "if (editing()) return;"],
	["M16 console: a round start no longer cancels an open bet field", "console", 'if (d.type === "round-start") cancel();', 'if (d.type === "round-start-x") cancel();'],
	["M17 game.js edit: loss limit taken from a fixed 1.00 bet, not the bet in play", "build", "const lossLimit = lossLimitMicro(autoLoss.value, round.get().wager);", "const lossLimit = lossLimitMicro(autoLoss.value, 1000000n);"],
];
const only = (process.env.ONLY ?? "").split(",").filter(Boolean);
const results = [];
const restore = () => { for (const [k, f] of Object.entries(F)) fs.writeFileSync(f, pristine[k]); };
// baseline: pristine scratch must rebuild identically and be green
let b = rebuild(); const base = runTests();
results.push({ name: "BASELINE (pristine scratch copy)", buildError: b, ...base });
console.log("BASELINE", JSON.stringify(results[0]).slice(0, 400));
if (base.failedCount !== 0 || base.exit !== 0) { fs.writeFileSync(`${EVID}/task5-mutants.json`, JSON.stringify(results, null, 1)); console.log("baseline not green, stop"); process.exit(1); }
for (const [name, file, before, after] of MUTANTS) {
	if (only.length && !only.some((o) => name.startsWith(o))) continue;
	const src = pristine[file].replace(/\r\n/g, "\n"); const n = src.split(before).length - 1;
	if (n !== 1) { results.push({ name, error: `anchor found ${n} times` }); console.log("SKIP", name, n); continue; }
	fs.writeFileSync(F[file], src.replace(before, () => after));
	const buildError = rebuild();
	const t = buildError ? { exit: null, failedCount: null, failed: [], suiteErrors: [] } : runTests();
	const killedBy = buildError ? "build" : t.failedCount > 0 || t.suiteErrors.length || t.exit !== 0 ? "tests" : null;
	results.push({ name, file, killed: !!killedBy, killedBy, buildError, ...t });
	console.log(killedBy ? "KILLED  " : "SURVIVED", name, killedBy === "build" ? buildError : JSON.stringify(t.failed.slice(0, 2)).slice(0, 330));
	restore();
	fs.writeFileSync(`${EVID}/task5-mutants.json`, JSON.stringify(results, null, 1));
}
restore(); const br = rebuild(); console.log("restored, rebuild:", br ?? "ok");
fs.writeFileSync(`${EVID}/task5-mutants.json`, JSON.stringify(results, null, 1));
console.log("SURVIVORS", JSON.stringify(results.filter((r) => r.killed === false).map((r) => r.name), null, 1));
