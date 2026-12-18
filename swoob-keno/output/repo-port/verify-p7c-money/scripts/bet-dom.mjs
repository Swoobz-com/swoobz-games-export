// Task 1 (browser part): the typed bet in the real built page, real keyboard and mouse, every commit trigger,
// Escape, the 15k+ sweep through the real DOM field -> built listener -> built round machine, and leads (ii) and (iii).
import fs from "node:fs";
import path from "node:path";
import { launch, openGame, hostLog, rec, state, pick, sleep, save, setSelect, setPace } from "./lib.mjs";
const S = path.dirname(new URL(import.meta.url).pathname.slice(1));
const out = { steps: [], fails: [] };
const step = (name, ok, detail) => { out.steps.push({ name, ok, detail }); if (!ok) out.fails.push(name); console.log(ok ? "ok  " : "FAIL", name, JSON.stringify(detail ?? "").slice(0, 300)); };
const browser = await launch();
try {
	const { page, frame, errors } = await openGame(browser, "seed=3&lat=20");
	await pick(frame, 3);
	const VAL = "#v2Bet .v2-bet-val";
	const typeBet = async (text) => { await frame.click(VAL); await sleep(60); const ed = (await state(frame)).editing; await page.keyboard.type(text, { delay: 5 }); return ed; };
	const st = () => state(frame);
	const events = async () => (await rec(frame)).wagerEvents.map((e) => `${e.type}:${e.micro}`);
	// a. Enter
	let ed = await typeBet("7.3"); let noteWhileOpen = (await st()).note; await page.keyboard.press("Enter"); let s = await st();
	step("a Enter: 7.3 -> 5.00, rounded down", ed && s.wager === "5000000" && s.bet === "5.00" && !s.editing && /Rounded down to 5\.00/.test(s.note), { ed, noteWhileOpen, wager: s.wager, note: s.note, ev: await events() });
	// b. blur (click elsewhere)
	ed = await typeBet("0.01"); await page.mouse.click(200, 120); await sleep(80); s = await st();
	step("b blur: 0.01 -> 0.10, lowest bet", ed && s.wager === "100000" && !s.editing && /Lowest bet is 0\.10/.test(s.note), { wager: s.wager, note: s.note });
	// b2. blur by Tab key
	ed = await typeBet("2,50"); await page.keyboard.press("Tab"); await sleep(80); s = await st();
	step("b2 Tab blur: 2,50 -> 2.00", ed && s.wager === "2000000" && !s.editing, { wager: s.wager, note: s.note });
	// c. stepper tap + : commits typed 55 -> 50.00, then the step takes it to 100.00
	let n0 = (await events()).length; ed = await typeBet("55"); await frame.click("#v2Inc"); await sleep(120); s = await st(); let ev = (await events()).slice(n0);
	step("c stepper +: typed 55 commits to 50.00 first, then one step to 100.00", ed && ev.join() === "bigint:50000000" && s.wager === "100000000" && !s.editing, { ev, wager: s.wager, note: s.note });
	n0 = (await events()).length; ed = await typeBet("55"); await frame.click("#v2Dec"); await sleep(120); s = await st(); ev = (await events()).slice(n0);
	step("c2 stepper -: typed 55 commits to 50.00 first, then one step to 25.00", ed && ev.join() === "bigint:50000000" && s.wager === "25000000", { ev, wager: s.wager });
	// d. Escape
	n0 = (await events()).length; ed = await typeBet("100000"); await page.keyboard.press("Escape"); await sleep(60); s = await st();
	step("d Escape: nothing asked, last bet stays", ed && s.wager === "25000000" && !s.editing && (await events()).length === n0 && s.noteHidden, { wager: s.wager, note: s.note });
	// e. invalid
	for (const bad of ["abc", "1e2", "-5", "1.2.3", "", "0x10", "٥"]) { n0 = (await events()).length; ed = await typeBet(bad); if (bad === "") await page.keyboard.press("Backspace"); await page.keyboard.press("Enter"); await sleep(40); s = await st(); step(`e invalid ${JSON.stringify(bad)}: refused, bet unchanged`, ed && s.wager === "25000000" && (await events()).length === n0 && /Type an amount/.test(s.note), { wager: s.wager, note: s.note, value: bad }); }
	// maxLength 12 on real typing: a long number is cut by the field, then parsed
	ed = await typeBet("1234567890123456"); const typedValue = await frame.evaluate(() => document.getElementById("kenoBetIn").value); await page.keyboard.press("Enter"); s = await st();
	step("e2 long typed number: field cuts at 12 chars, parse refuses more than 7 whole digits", typedValue.length === 12 && s.wager === "25000000", { typedValue, wager: s.wager, note: s.note });
	// f. host money table (cap 25.00): 100 -> 25.00
	await page.evaluate(() => window.H.setCap("5000000")); await sleep(80); s = await st(); const fitted = s.wager;
	ed = await typeBet("100"); const rangeNote = (await st()).note; await page.keyboard.press("Enter"); s = await st();
	step("f host cap 5.00: bet lowered by host fit, typed 100 -> 5.00, 'Highest here'", fitted === "5000000" && s.wager === "5000000" && /Highest here is 5\.00/.test(s.note) && /0\.10 to 5\.00/.test(rangeNote), { fitted, rangeNote, wager: s.wager, note: s.note });
	// direct set-wager events (as an attacker script in the frame could send): closed rung, off-ladder, number, string
	const direct = await frame.evaluate(() => { const r = []; for (const m of [100000000n, 25000000n, 3000000n, 1500000n, 0n, -1000000n, 2000000, "2000000", null, 1.5]) { dispatchEvent(new CustomEvent("swoob:set-wager", { detail: { micro: m } })); r.push(`${typeof m}:${String(m)}=>${window.REC.last.wager}`); } return r; });
	s = await st();
	step("f2 direct set-wager events under cap 5.00: closed, off-ladder and non-bigint all refused", direct.every((x) => x.endsWith("=>5000000")) && s.wager === "5000000", direct);
	// lead (iii): a refusal for the host's own limit. Forced: the console is told (stale state event) that no numbers are picked, so it thinks every rung is open; the round machine has 3 picks and the 5.00 cap and refuses.
	const iii = await frame.evaluate(async () => { dispatchEvent(new CustomEvent("swoob:ui", { detail: { type: "state", picks: [], risk: "classic", wager: "5000000", canStep: true, auto: false } })); document.querySelector("#v2Bet .v2-bet-val").click(); const i = document.getElementById("kenoBetIn"); i.value = "100"; i.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })); return { note: document.getElementById("kenoBetNote").textContent, bet: document.getElementById("bet").textContent }; });
	step("lead iii (forced host-limit refusal): bet stays 5.00", iii.bet === "5.00", iii);
	out.leadIII = { forcedHostLimitRefusalNote: iii.note, reachableThroughRealBridge: "not reached in any unforced run of this script (see sweep: refusedCount)" };
	await page.evaluate(() => window.H.setCap(null)); await sleep(80);
	await frame.evaluate(() => document.getElementById("clear").click()); await pick(frame, 3);

	/* ---- the sweep through the real DOM field ---- */
	const inputs = JSON.parse(fs.readFileSync(`${S}/inputs.json`, "utf8"));
	const segments = [{ name: "picks3 no table, Enter", cap: null, picks: 3, how: "enter" }, { name: "picks3 cap 25.00, blur", cap: "25000000", picks: 3, how: "blur" }, { name: "picks3 cap 0.30, stepper pointerdown", cap: "300000", picks: 3, how: "stepper" }, { name: "no picks, cap 1.00 (cap not applied without picks), Enter", cap: "1000000", picks: 0, how: "enter" }];
	out.sweep = [];
	for (const [k, seg] of segments.entries()) {
		await page.evaluate((c) => window.H.setCap(c), seg.cap); await sleep(60);
		await frame.evaluate(() => document.getElementById("clear").click()); if (seg.picks) await pick(frame, seg.picks); await sleep(60);
		const slice = inputs.filter((_, i) => i % segments.length === k || i % 5 === 0);
		const r = await frame.evaluate((slice, seg) => {
			const LADDER = [100000n, 250000n, 500000n, 1000000n, 2000000n, 5000000n, 10000000n, 25000000n, 50000000n, 100000000n];
			const cap = seg.cap === null || seg.picks === 0 ? null : BigInt(seg.cap);
			const open = LADDER.filter((r) => cap === null || r <= cap);
			const oracle = (s) => { const t = s.trim(); let sep = false, w = "", f = ""; for (const ch of t) { if (ch >= "0" && ch <= "9" && ch.length === 1) { if (sep) f += ch; else w += ch; } else if ((ch === "." || ch === ",") && !sep) sep = true; else return null; } if (w.length > 7 || f.length > 6 || (w === "" && f === "")) return null; return BigInt(w || "0") * 1000000n + BigInt((f + "000000").slice(0, 6)); };
			const rung = (m) => (m <= open[0] ? open[0] : m >= open[open.length - 1] ? open[open.length - 1] : open.filter((r) => r <= m).pop());
			const fmt = (m) => `${m / 1000000n}.${String((m % 1000000n) / 10000n).padStart(2, "0")}`;
			const val = document.querySelector("#v2Bet .v2-bet-val"), input = document.getElementById("kenoBetIn"), note = document.getElementById("kenoBetNote"), bet = document.getElementById("bet");
			const res = { n: 0, set: 0, kept: 0, invalid: 0, refusedNote: 0, notOpened: 0, mismatch: [], offLadder: [], notes: {}, eventTypes: {} };
			let lastEv = null; addEventListener("swoob:set-wager", (e) => { lastEv = e.detail?.micro; }, true);
			for (const s of slice) {
				res.n++; const before = BigInt(window.REC.last.wager); lastEv = null;
				val.click(); if (input.hidden) { res.notOpened++; continue; }
				input.value = s;
				if (seg.how === "enter") input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
				else if (seg.how === "blur") input.blur();
				else document.getElementById(res.n % 2 ? "v2Dec" : "v2Inc").dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
				const after = BigInt(window.REC.last.wager), m = oracle(s), want = m === null ? before : rung(m);
				if (!input.hidden) res.mismatch.push({ s: s.slice(0, 30), why: "field still open" });
				if (after !== want || bet.textContent !== fmt(want)) { if (res.mismatch.length < 20) res.mismatch.push({ s: s.slice(0, 30), before: String(before), after: String(after), want: String(want), bet: bet.textContent }); }
				if (!LADDER.includes(after) || !open.includes(after)) res.offLadder.push({ s: s.slice(0, 30), after: String(after) });
				if (lastEv !== null) { res.eventTypes[typeof lastEv] = (res.eventTypes[typeof lastEv] ?? 0) + 1; if (typeof lastEv !== "bigint" || !open.includes(lastEv)) res.offLadder.push({ s: s.slice(0, 30), event: String(lastEv) }); }
				if (m === null) res.invalid++; else if (after !== before) res.set++; else res.kept++;
				if (/between rounds/.test(note.textContent)) res.refusedNote++;
				const key = note.textContent.replace(/[\d.]+/g, "N"); res.notes[key] = (res.notes[key] ?? 0) + 1;
			}
			return res;
		}, slice, seg);
		out.sweep.push({ segment: seg.name, ...r });
		step(`sweep ${seg.name}: ${r.n} inputs`, r.mismatch.length === 0 && r.offLadder.length === 0 && r.notOpened === 0, { n: r.n, set: r.set, kept: r.kept, invalid: r.invalid, refusedNote: r.refusedNote, mismatch: r.mismatch.slice(0, 3), offLadder: r.offLadder.slice(0, 3), eventTypes: r.eventTypes });
	}
	out.sweepTotal = out.sweep.reduce((a, r) => a + r.n, 0);
	await page.evaluate(() => window.H.setCap(null)); await sleep(60);
	await frame.evaluate(() => document.getElementById("clear").click()); await pick(frame, 3);

	/* ---- lead (ii): the bet field and the wager during a round and in the autoplay gap ---- */
	await typeBet("1"); await page.keyboard.press("Enter"); s = await st();
	await frame.evaluate(() => {
		const now = () => performance.timeOrigin + performance.now(); const dec = document.getElementById("dec"), input = document.getElementById("kenoBetIn"), val = document.querySelector("#v2Bet .v2-bet-val");
		const P = (window.PROBE = { samples: 0, decEnabledWhileAuto: 0, decEnabledWhileAutoGap: 0, editingWhileAuto: 0, opens: 0, openTries: 0, directTries: 0, wagerChanges: [], gapSamples: 0, phases: {} });
		let lastW = window.REC.last.wager;
		P.timer = setInterval(() => {
			const L = window.REC.last; if (!L.auto) return; P.samples++;
			const gap = L.phase === "pick" && document.documentElement.dataset.roundState !== "draw";
			P.phases[L.phase] = (P.phases[L.phase] ?? 0) + 1;
			if (L.phase === "pick") P.gapSamples++;
			if (!dec.disabled) { P.decEnabledWhileAuto++; if (L.phase === "pick") P.decEnabledWhileAutoGap++; }
			P.openTries++; val.click(); if (!input.hidden) { P.opens++; P.editingWhileAuto++; input.value = "50"; input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })); }
			P.directTries++; dispatchEvent(new CustomEvent("swoob:set-wager", { detail: { micro: 50000000n } }));
			document.getElementById("inc").click(); document.getElementById("v2Inc").click();
			if (window.REC.last.wager !== lastW) { P.wagerChanges.push({ t: now(), from: lastW, to: window.REC.last.wager, phase: L.phase }); lastW = window.REC.last.wager; }
		}, 4);
	});
	await setPace(frame, "instant"); await setSelect(frame, "autoRounds", "25");
	await frame.evaluate(() => document.getElementById("play").click());
	await frame.waitForFunction(() => /^AUTO /.test(document.getElementById("status").textContent), { timeout: 120000, polling: 100 });
	const probe = await frame.evaluate(() => { clearInterval(window.PROBE.timer); return window.PROBE; });
	const log = await hostLog(page); const reqs = log.filter((e) => e.type === "request").slice(-25);
	s = await st();
	step("lead ii: during a 25-round Instant run the bet cannot be opened or changed (gap included)", probe.opens === 0 && probe.decEnabledWhileAuto === 0 && probe.wagerChanges.length === 0 && reqs.length === 25 && reqs.every((r) => r.stake === "1000000") && probe.gapSamples > 20, { samples: probe.samples, gapSamples: probe.gapSamples, phases: probe.phases, opens: probe.opens, decEnabledWhileAuto: probe.decEnabledWhileAuto, wagerChanges: probe.wagerChanges, stakes: [...new Set(reqs.map((r) => r.stake))], status: s.status });
	out.leadII = probe;
	// the same during one manual round (busy)
	const manual = await frame.evaluate(async () => { const input = document.getElementById("kenoBetIn"), val = document.querySelector("#v2Bet .v2-bet-val"); document.getElementById("play").click(); let opens = 0, tries = 0; const w0 = window.REC.last.wager; const t = setInterval(() => { if (window.REC.last.phase === "pick" && !document.getElementById("dec").disabled) return; tries++; val.click(); if (!input.hidden) opens++; dispatchEvent(new CustomEvent("swoob:set-wager", { detail: { micro: 50000000n } })); }, 4); await new Promise((r) => addEventListener("swoob:round-settled", r, { once: true })); await new Promise((r) => setTimeout(r, 1500)); clearInterval(t); return { opens, tries, w0, w1: window.REC.last.wager }; });
	step("lead ii b: during a manual round the field does not open and the wager does not change", manual.opens === 0 && manual.w0 === manual.w1 && manual.tries > 20, manual);
	// a field left open when a round starts is cancelled (Enter on FIRE with the field open)
	await typeBet("50"); const openBefore = (await st()).editing; await frame.evaluate(() => document.getElementById("play").click()); await sleep(50); s = await st(); const lastReq = (await hostLog(page)).filter((e) => e.type === "request").pop();
	step("field open when FIRE is pressed: the round runs at the old bet, the typed 50 is dropped", openBefore && !s.editing && lastReq.stake === "1000000", { editingAfter: s.editing, stake: lastReq.stake, note: s.note });
	out.pageErrors = errors;
	await page.screenshot({ path: "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoob-keno/output/repo-port/verify-p7c-money/task1-bet-dom.png" });
} catch (e) { out.crash = String(e?.stack ?? e); console.log("CRASH", out.crash); } finally { save("task1-bet-dom.json", out); await browser.close(); }
console.log("FAILS", JSON.stringify(out.fails), "sweepTotal", out.sweepTotal);
