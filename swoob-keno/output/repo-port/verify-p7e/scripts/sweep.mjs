// Task 1 + 2 (node part): typed-bet parse/rung sweep against the BUILT console, old (4c84ccb3f) vs new (00982d426),
// the built set-wager listener extracted from game.js and run over a case grid, and the loss-limit functions.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
const S = path.dirname(new URL(import.meta.url).pathname.slice(1));
const NEW = process.env.NEWDIR, OLD = process.env.OLDDIR, LABEL = process.env.LABEL;
const EVID = "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoob-keno/output/repo-port/verify-p7e";
const load = async (dir) => ({ K: await import(pathToFileURL(`${dir}/js/keno-console.js`).href), R: await import(pathToFileURL(`${dir}/js/round-host.js`).href), M: await import(pathToFileURL(`${dir}/js/math.js`).href), game: fs.readFileSync(`${dir}/js/game.js`, "utf8") });
const N = await load(NEW), O = await load(OLD);
const LADDER = [100000n, 250000n, 500000n, 1000000n, 2000000n, 5000000n, 10000000n, 25000000n, 50000000n, 100000000n];
const out = { findings: [] };
const bad = (what, detail) => { if (out.findings.length < 60) out.findings.push({ what, detail }); out.bad = (out.bad ?? 0) + 1; };
out.ladderNew = N.R.WAGER_LADDER.map(String).join(",") === LADDER.map(String).join(",");
out.ladderOld = O.R.WAGER_LADDER.map(String).join(",") === LADDER.map(String).join(",");

/* ---------- inputs ---------- */
let seed = 0x7c7c7c7c;
const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const ri = (n) => Math.floor(rnd() * n);
const digits = (n) => Array.from({ length: n }, () => ri(10)).join("");
const inputs = new Set();
const add = (...xs) => { for (const x of xs) inputs.add(x); };
// every cent 0.00..100.99 with dot and comma, plus one above/below each rung in micro steps
for (let c = 0; c <= 10099; c++) { const s = `${Math.floor(c / 100)}.${String(c % 100).padStart(2, "0")}`; add(s); if (c % 7 === 0) add(s.replace(".", ",")); }
for (const r of LADDER) for (const d of [-2n, -1n, 0n, 1n, 2n, 9999n, 10000n, -10000n]) { const v = r + d; if (v < 0n) continue; add(`${v / 1000000n}.${String(v % 1000000n).padStart(6, "0")}`); }
// random decimals of every shape
for (let i = 0; i < 2500; i++) { const w = digits(ri(9)), f = digits(ri(8)); add(`${w}.${f}`, `${w},${f}`, w, `.${f}`, ` ${w}.${f} `, `${w}.${f}\n`, `\t${w}`); }
const WS = [" ", "\t", "\n", "\r", "\u00a0", "\u2003", "\u200b", "\ufeff", "\u3000", "\u2028", "\u180e", "\u202f"];
const SIGNS = ["+", "-", "âˆ’", "â€“", "--", "+-", "~", "Â±"];
const base = ["1", "2.5", "0.10", "100", "100.00", "99.99", "0.1", "5", "25", "0", "0.0", "1000", "9999999", "10000000", "0.000001", "0.0000001", "50,00", "1.000.000", "1,000.00", "1,000,000", "1 000", "1_000", "1'000"];
for (const b of base) { add(b); for (const s of SIGNS) add(s + b, b + s, `${s} ${b}`); for (const w of WS) add(w + b, b + w, w + b + w, b.slice(0, 1) + w + b.slice(1)); for (const e of ["e1", "E1", "e-1", "e+2", "e", "e0", "e308", "E999"]) add(b + e); }
add("", " ", ".", ",", "..", ",,", ".,", "1.", "1,", ".5", ",5", "1..5", "1,,5", "1.5.", "1.5,", "1,5.", "5.,", "NaN", "nan", "Infinity", "-Infinity", "+Infinity", "infinity", "inf", "null", "undefined", "true", "false", "[object Object]", "0x10", "0X1F", "0b11", "0o17", "1n", "100n", "1e2", "1E2", "2e-1", "Ù¡Ù¢Ù£", "ï¼‘ï¼ï¼", "à¥§à¥¦à¥¦", "ï¼‘.ï¼•", "Â²", "Â½", "â…§", "ðŸðŸŽðŸŽ", "Ù£.Ù¥", "1Ù«5", "1Ù¬000", "$1", "1$", "â‚¬5", "5 USDC", "5usdc", "1/2", "1+1", "2*3", "(5)", "5%", "#5", "'5'", "\"5\"", "5\u0000", "\u00005", "5;", "<b>5</b>", "javascript:1", "${5}", "5e", "e5", "++5", "--5", "5-", "5+", "00000001", "0000000.1", "000000100", "0100", "007", "1.0000000", "1.000000", "1.00000", "100.000000", "100.0000001", "0.099999", "0.100000", "0.100001", "99.999999", "100.000001", "9999999.999999", "10000000.0");
for (const n of [50, 100, 1000, 10000, 100000, 1000000]) add("9".repeat(n), "1" + "0".repeat(n), "0." + "0".repeat(n) + "1", " ".repeat(n) + "5" + " ".repeat(n), "0".repeat(n) + "5", "5." + "0".repeat(n), "1e" + "9".repeat(n), "-".repeat(n) + "5");
for (let i = 0; i < 1500; i++) { const alphabet = "0123456789.,-+eE xn\tÙ Ù¡ï¼’"; add(Array.from({ length: 1 + ri(12) }, () => alphabet[ri(alphabet.length)]).join("")); }
add("\u2212" + "5", "\u2013" + "5", "\u00b1" + "5", "\u0661\u0662\u0663", "\uff11\uff10\uff10", "\uff11.\uff15", "\u0967\u0966\u0966", "\u00b2", "\u00bd", "\u2167", "\ud835\udfcf\ud835\udfce\ud835\udfce", "\u0663.\u0665", "1\u066b5", "1\u066c000", "\u20ac5", "\u00a05\u00a0", "\u20035", "5\u200b", "\ufeff5", "5\u2028", "1\u00b7" + "5", "1\u2024" + "5", "1\uff0e5", "1\u3002" + "5", "1\ufe52" + "5", "\u06f1\u06f0", "\u0e51\u0e50", "5\u0301", "\u202e5");
const NONSTR = [null, undefined, 5, 5.5, 5n, 100000n, NaN, Infinity, true, {}, [], ["5"], { toString: () => "5" }, Symbol.iterator, () => "5", new String("5")];
out.inputCount = inputs.size;
fs.writeFileSync(`${S}/inputs-${LABEL}.json`, JSON.stringify([...inputs].filter((x) => x.length <= 1200)));

/* ---------- independent oracle ---------- */
function oracle(s) {
	if (typeof s !== "string") return null;
	const t = s.trim(); let sep = false, w = "", f = "";
	for (const ch of t) { if (ch >= "0" && ch <= "9" && ch.length === 1) { if (sep) f += ch; else w += ch; } else if ((ch === "." || ch === ",") && !sep) sep = true; else return null; }
	if (w.length > 7 || f.length > 6 || (w === "" && f === "")) return null;
	return BigInt(w || "0") * 1000000n + BigInt((f + "000000").slice(0, 6));
}
function rungOracle(micro, open) {
	const o = LADDER.filter(open); if (o.length === 0) return null;
	if (micro <= o[0]) return o[0]; if (micro >= o[o.length - 1]) return o[o.length - 1];
	return o.filter((r) => r <= micro).pop();
}
const OPENS = { all: () => true, cap25: (r) => r <= 25000000n, cap1: (r) => r <= 1000000n, cap0_3: (r) => r <= 300000n, onlyMin: (r) => r === 100000n, none: () => false, holes: (r) => [250000n, 5000000n, 50000000n].includes(r), midOnly: (r) => r === 2000000n, weirdCap: (r) => r <= 7300000n };
let accepted = 0, rejected = 0, rungChecks = 0, t0 = Date.now(), maxParseMs = 0;
for (const s of [...inputs, ...NONSTR]) {
	const a = Date.now();
	let n, o;
	try { n = N.K.parseStakeMicro(s); } catch (e) { bad("new parse threw", String(s).slice(0, 40) + " " + e.message); continue; }
	try { o = O.K.parseStakeMicro(s); } catch (e) { o = `threw ${e.message}`; }
	maxParseMs = Math.max(maxParseMs, Date.now() - a);
	const want = oracle(s);
	if (n !== want) bad("parse differs from oracle", { s: String(s).slice(0, 40), got: String(n), want: String(want) });
	if (n !== o) bad("parse differs old vs new", { s: String(s).slice(0, 40), new: String(n), old: String(o) });
	if (n !== null && o === null) bad("accepted by new, refused by old", String(s).slice(0, 40));
	if (n !== null && typeof n !== "bigint") bad("non-bigint amount", typeof n);
	if (n === null) { rejected++; continue; }
	accepted++;
	if (n < 0n) bad("negative amount", String(s));
	for (const [name, open] of Object.entries(OPENS)) {
		rungChecks++;
		const r = N.K.stakeRungFor(n, N.R.WAGER_LADDER, open), ro = O.K.stakeRungFor(n, O.R.WAGER_LADDER, open), want = rungOracle(n, open);
		if ((r?.stake ?? null) !== want) bad("rung differs from oracle", { s, name, got: String(r?.stake), want: String(want) });
		if ((r?.stake ?? null) !== (ro?.stake ?? null) || r?.how !== ro?.how) bad("rung differs old vs new", { s, name });
		if (r) {
			if (typeof r.stake !== "bigint" || !LADDER.includes(r.stake) || !open(r.stake)) bad("OFF-LADDER or closed rung", { s, name, stake: String(r.stake) });
			if (r.stake > n && r.how !== "min") bad("bet set above typed", { s, name });
			if (r.how === "min" && !(n < r.stake)) bad("how=min wrong", { s, name }); if (r.how === "exact" && r.stake !== n) bad("how=exact wrong", { s, name });
		}
	}
}
Object.assign(out, { accepted, rejected, rungChecks, sweepMs: Date.now() - t0, maxParseMs });
// stakeRungFor with non-bigint micro
for (const m of [5, "5", null, undefined, 5.5, NaN, {}, 1000000]) if (N.K.stakeRungFor(m, LADDER, () => true) !== null) bad("stakeRungFor took a non-bigint", String(m));
out.fmt = LADDER.map((r) => N.K.fmtMicro(r)).join(" ");

/* ---------- the built set-wager listener, extracted and run ---------- */
function extract(game) {
	const at = game.indexOf('addEventListener("swoob:set-wager",'); const start = at + 'addEventListener("swoob:set-wager",'.length;
	let depth = 1, i = start; let str = null;
	for (; i < game.length; i++) { const c = game[i]; if (str) { if (c === "\\") i++; else if (c === str) str = null; continue; } if (c === '"' || c === "'" || c === "`") str = c; else if (c === "(") depth++; else if (c === ")" && --depth === 0) break; }
	const text = game.slice(start, i);
	const m = /(\w+)\(\{micro:\w+,busy:(\w+),autoplayActive:(\w+)\.active,phase:(\w+)\.get\(\)\.phase\}\)/.exec(text);
	const s = /(\w+)\.set\("wager",\w+\.toString\(\)\),(\w+)\.bump\((\w+)\)/.exec(text);
	return { text, names: { open: m[1], busy: m[2], autoplay: m[3], round: m[4], store: s[1], C: s[2], betV: s[3] }, count: game.split("swoob:set-wager").length - 1 };
}
async function mkRound(B, { picks, cap, phase }) {
	globalThis.window = { kenoHost: { ready: async () => 10n ** 12n, onBalance() {}, onLimits() {}, wagerOpen: (_r, _p, micro) => typeof micro === "bigint" && micro > 0n && (cap === null || micro <= cap), row() {}, diagnostic() {}, revealed() {},
		requestRound: async (risk, pk, stake) => { const drawn = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]; const hits = B.M.countHits(pk, drawn); return { drawn, risk, picks: pk, stakeMicro: stake.toString(), hits, multiplierBps: B.M.multiplierBps(pk.length, hits, risk).toString(), payoutMicro: B.M.settlePayout(stake, pk.length, hits, risk).toString(), openingBalanceMicro: (10n ** 12n - stake).toString(), balanceMicro: (10n ** 12n).toString(), nonce: 1 }; } } };
	const round = B.R.createRound(); await round.ready();
	if (picks) round.setPicks([11, 12, 13].slice(0, picks));
	if (phase !== "pick") { const keep = cap; cap = null; if (!picks) round.setPicks([11]); await round.commit(); if (phase === "settled") await round.settle(); cap = keep; }
	return round;
}
const MICROS = [...LADDER, 0n, 1n, -100000n, 99999n, 100001n, 300000n, 1500000n, 7300000n, 99999999n, 100000001n, 200000000n, 10n ** 30n, 1000000, 1e6, "1000000", 1.5, NaN, null, undefined, {}, [1000000n], true, { valueOf: () => 1000000n }];
const grid = [];
for (const micro of MICROS) for (const busy of [false, true]) for (const auto of [false, true]) for (const phase of ["pick", "draw", "settled"]) for (const picks of [0, 3]) for (const cap of [null, 1000000n, 25000000n, 0n]) grid.push({ micro, busy, auto, phase, picks, cap });
async function runGrid(B) {
	const ex = extract(B.game); const res = [];
	for (const c of grid) {
		const round = await mkRound(B, c); const before = round.get().wager; const stored = []; let bumps = 0;
		const roles = { [ex.names.open]: B.K.wagerRequestOpen, [ex.names.busy]: c.busy, [ex.names.autoplay]: { active: c.auto }, [ex.names.round]: round, [ex.names.store]: { set: (k, v) => stored.push(`${k}=${v}`) }, [ex.names.C]: { bump: () => bumps++ }, [ex.names.betV]: {} };
		const fn = new Function("S", `with(S){return (${ex.text})}`)(new Proxy(roles, { has: (t, k) => typeof k === "string" && k in t }));
		let threw = null; try { fn({ detail: { micro: c.micro } }); } catch (e) { threw = e.message; }
		const after = round.get().wager;
		res.push({ before, after, stored: stored.join("|"), bumps, threw });
	}
	return { ex, res };
}
const gN = await runGrid(N), gO = await runGrid(O);
out.listener = { newText: gN.ex.text, sameTextAsOld: gN.ex.text === gO.ex.text, listenersInNewGame: gN.ex.count, listenersInOldGame: gO.ex.count, cases: grid.length, changedWager: 0, diffsOldNew: 0, violations: 0, threw: 0 };
grid.forEach((c, i) => {
	const a = gN.res[i], b = gO.res[i];
	if (a.after !== b.after || a.stored !== b.stored || a.bumps !== b.bumps || a.threw !== b.threw) { out.listener.diffsOldNew++; bad("listener differs old vs new", { i }); }
	if (a.threw) { out.listener.threw++; bad("listener threw", { c: String(c.micro), e: a.threw }); }
	const changed = a.after !== a.before; if (changed) out.listener.changedWager++;
	const mayChange = typeof c.micro === "bigint" && LADDER.includes(c.micro) && !c.busy && !c.auto && c.phase === "pick" && (c.picks === 0 || c.cap === null || (c.micro <= c.cap));
	if (changed && !mayChange) { out.listener.violations++; bad("listener changed the wager where it must not", { micro: String(c.micro), busy: c.busy, auto: c.auto, phase: c.phase, picks: c.picks, cap: String(c.cap) }); }
	if (changed && (a.after !== c.micro || a.stored !== `wager=${c.micro}`)) { out.listener.violations++; bad("listener set another amount", { micro: String(c.micro), after: String(a.after) }); }
	if (!changed && mayChange && c.micro !== a.before) { out.listener.violations++; bad("listener refused an allowed rung", { micro: String(c.micro) }); }
	if (!LADDER.includes(a.after)) { out.listener.violations++; bad("OFF-LADDER wager after listener", String(a.after)); }
});

/* ---------- loss limit: old vs new vs the frozen rule ---------- */
const SETTINGS = ["off", "", "0", "1", "5", "10", "25", "9999", "10000", "01", "1.5", "-1", " 1", "1 ", "1e2", "OFF", "Off", "off ", "null", "undefined", "NaN", "Infinity", null, undefined, 5, 5n, 0, NaN, {}, [], ["5"], true];
const WAGERS = [...LADDER, 0n, -1n, 1, "1000000", null, undefined];
let ll = 0, llDiff = 0;
for (const s of SETTINGS) for (const w of WAGERS) {
	ll++; let a, b; try { a = N.K.lossLimitMicro(s, w); } catch (e) { a = `threw`; bad("lossLimitMicro threw", String(s)); } try { b = O.K.lossLimitMicro(s, w); } catch { b = "threw"; }
	if (a !== b) { llDiff++; bad("lossLimitMicro differs old vs new", { s: String(s), w: String(w) }); }
	const numeric = typeof s === "string" && /^[1-9][0-9]{0,3}$/.test(s) && typeof w === "bigint" && w > 0n;
	const want = s === "off" ? null : numeric ? w * BigInt(s) : undefined;
	if (a !== want) bad("lossLimitMicro differs from the rule", { s: String(s), w: String(w), got: String(a) });
	if (a !== null && a !== undefined && typeof a !== "bigint") bad("loss limit is not a bigint", typeof a);
}
const LIMITS = [null, undefined, 0n, 1n, 100000n, 1000000n, 25000000n, 2500000000n, 5, "5", NaN, {}, true];
const AMTS = [0n, 1n, 99999n, 100000n, 100001n, 999999n, 1000000n, 1000001n, 25000000n, 2500000000n, 10n ** 15n];
let lr = 0;
for (const L of LIMITS) for (const w of AMTS) for (const r of AMTS) {
	lr++; let a, b; try { a = N.K.lossLimitReached(L, w, r); } catch (e) { a = "threw"; bad("lossLimitReached threw", String(L)); } try { b = O.K.lossLimitReached(L, w, r); } catch { b = "threw"; }
	if (a !== b) bad("lossLimitReached differs old vs new", { L: String(L) });
	const want = typeof L === "bigint" ? w - r >= L : false;   // the frozen rule for a numeric limit: wagered - returned >= limit
	if (a !== want) bad("lossLimitReached differs from the frozen rule", { L: String(L), w: String(w), r: String(r) });
}
out.loss = { lossLimitMicroCases: ll, oldNewDiffs: llDiff, lossLimitReachedCases: lr };
// rounds
const RIN = ["", "0", "1", "2", "10", "499", "500", "501", "1000", "5000", "999999", "1000000", "01", "007", " 5 ", "5.0", "5,0", "-5", "+5", "1e2", "NaN", "Infinity", "Ù¥", "ï¼•", "0x10", null, undefined, 5, 500.5, 501, 0, -1, 1e9];
out.rounds = RIN.map((x) => [String(x), N.K.parseRounds(x)]); out.roundsMax = Math.max(...out.rounds.map((x) => x[1] ?? 0));
for (const x of RIN) { const a = N.K.parseRounds(x), b = O.K.parseRounds(x); if (a !== b) bad("parseRounds differs old vs new", String(x)); if (a !== null && !(Number.isInteger(a) && a >= 1 && a <= 500)) bad("parseRounds out of 1..500", String(x)); }
out.bad = out.bad ?? 0;
fs.writeFileSync(`${EVID}/task7-sweep-${LABEL}.json`, JSON.stringify(out, (k, v) => (typeof v === "bigint" ? v.toString() : v), 1));
console.log(JSON.stringify({ ...out, rounds: undefined, findings: out.findings.slice(0, 12) }, (k, v) => (typeof v === "bigint" ? v.toString() : v), 1));

