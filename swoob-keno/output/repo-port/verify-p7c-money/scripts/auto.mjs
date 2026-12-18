// Tasks 2, 3 and 6 in the browser: loss limit Off and every other stop, Instant timing, sequencing, exposure.
import { launch, openGame, hostLog, rec, state, pick, sleep, save, setSelect, setPace, micro } from "./lib.mjs";
const ONLY = (process.env.ONLY ?? "").split(",").filter(Boolean);
const OUTFILE = process.env.OUTFILE ?? "task23-auto.json";
const out = { tests: {}, fails: [] };
const flush = () => save(OUTFILE, out);
const browser = await launch();
const uniq = (a) => [...new Set(a)];
const med = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : null; };
const r1 = (x) => (x == null ? null : Math.round(x * 10) / 10);
function analyze(log, R) {
	const req = log.filter((e) => e.type === "request"), res = log.filter((e) => e.type === "result"), refd = log.filter((e) => e.type === "refused"), rev = log.filter((e) => e.type === "revealed");
	const starts = R.ui.filter((u) => u.type === "round-start"), rearms = R.ui.filter((u) => u.type === "rearm");
	const a = { requests: req.length, results: res.length, refused: refd.length, revealed: rev.length, roundStarts: starts.length, rearms: rearms.length, settledEvents: R.settled.length, maxInflight: Math.max(0, ...req.map((r) => r.inflight)), requestsBeforePrevRevealed: 0, requestsBeforePrevSettled: 0, idsStrictlyIncreasing: req.every((r, i) => i === 0 || Number(r.id) > Number(req[i - 1].id)), stakes: uniq(req.map((r) => r.stake)), picks: uniq(req.map((r) => r.picks)), diagnostics: log.filter((e) => e.type === "diagnostic").length, balanceShownMismatchAtRearm: 0, balanceShownMismatchAtSettle: 0, v2BalanceMismatchAtRearm: 0 };
	const gaps = [], lens = [], periods = [], sig = [];
	req.forEach((q, i) => {
		const done = res.find((x) => x.id === q.id), ref = refd.find((x) => x.id === q.id), rv = rev.find((x) => x.id === q.id);
		const nxt = req[i + 1];
		if (nxt) { periods.push(nxt.t - q.t); if (done && (!rv || nxt.t < rv.t)) a.requestsBeforePrevRevealed++; if (ref && nxt.t < ref.t) a.requestsBeforePrevRevealed++; }
		if (q.unrevealed !== null) a.requestsBeforePrevRevealed++;
		if (!done) { sig.push(`refused|${q.stake}|${q.picks}`); return; }
		const start = [...starts].reverse().find((s) => s.t <= q.t + 1), rearm = rearms.find((u) => u.t >= done.t), settled = R.settled.find((s) => s.t >= done.t);
		if (nxt && settled && nxt.t < settled.t) a.requestsBeforePrevSettled++;
		if (!rearm || micro(rearm.balance) !== BigInt(done.balance)) a.balanceShownMismatchAtRearm++;
		if (!rearm || micro(rearm.v2bal) !== BigInt(done.balance)) a.v2BalanceMismatchAtRearm++;
		if (!settled || micro(settled.balance) !== BigInt(done.balance)) a.balanceShownMismatchAtSettle++;
		if (rearm && nxt) gaps.push(nxt.t - rearm.t);
		if (rearm && start) lens.push(rearm.t - start.t);
		sig.push(`${q.stake}|${q.picks}|${done.drawn}|${done.hits}|${done.payout}|${done.balance}|${rearm?.balance}|${rearm?.win}`);
	});
	a.gapMs = { min: r1(Math.min(...gaps)), median: r1(med(gaps)), max: r1(Math.max(...gaps)), n: gaps.length };
	a.roundMs = { min: r1(Math.min(...lens)), median: r1(med(lens)), max: r1(Math.max(...lens)), n: lens.length };
	a.periodMs = { min: r1(Math.min(...periods)), median: r1(med(periods)), max: r1(Math.max(...periods)), n: periods.length };
	a.elapsedMs = req.length ? r1((rearms.at(-1)?.t ?? req.at(-1).t) - req[0].t) : 0;
	a.paces = uniq(starts.map((s) => s.pace));
	return { a, sig, res, req };
}
const sequentialOk = (a) => a.maxInflight <= 1 && a.requestsBeforePrevRevealed === 0 && a.requestsBeforePrevSettled === 0 && a.idsStrictlyIncreasing && a.diagnostics === 0;
const balancesOk = (a) => a.balanceShownMismatchAtRearm === 0 && a.balanceShownMismatchAtSettle === 0 && a.v2BalanceMismatchAtRearm === 0;
async function setup(query, { pace = "instant", rounds = "0", loss, stopWin, stopBal, picks = 3, bet } = {}) {
	const g = await openGame(browser, query);
	await g.frame.evaluate(() => { const st = document.getElementById("status"); window.AUTOEND = []; new MutationObserver(() => { const t = st.textContent; if (/^AUTO /.test(t) && window.AUTOEND.at(-1) !== t) window.AUTOEND.push(t); }).observe(st, { childList: true, characterData: true, subtree: true }); });
	await pick(g.frame, picks);
	if (bet) { await g.frame.click("#v2Bet .v2-bet-val"); await sleep(50); await g.page.keyboard.type(bet); await g.page.keyboard.press("Enter"); await sleep(50); }
	g.paceOk = await setPace(g.frame, pace);
	if (loss !== undefined) await setSelect(g.frame, "autoLoss", loss);
	if (stopWin) await setSelect(g.frame, "autoStopWin", stopWin);
	if (stopBal) await g.frame.evaluate(() => { const c = document.getElementById("autoStopBalance"); c.checked = true; c.dispatchEvent(new Event("change", { bubbles: true })); });
	if (rounds !== "0") await setSelect(g.frame, "autoRounds", rounds);
	return g;
}
const fire = (frame) => frame.evaluate(() => { const b = document.getElementById("play"); if (b.disabled) return false; b.click(); return true; });
const tapFire = async (g) => { try { await g.frame.click("#v2Fire"); return "v2Fire mouse click"; } catch { await fire(g.frame); return "#play click"; } };
const autoEnd = async (frame, ms) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await frame.evaluate(() => window.AUTOEND.length > 0 && window.REC.last.auto === false).catch(() => false)) return true; await sleep(150); } return false; };
async function collect(g) { const log = await hostLog(g.page), R = await rec(g.frame), s = await state(g.frame), ends = await g.frame.evaluate(() => window.AUTOEND), hostBal = await g.page.evaluate(() => String(window.H.balance)); return { ...analyze(log, R), s, ends, hostBal, errors: g.errors.filter((e) => !/404|setPointerCapture/.test(e)) }; }
const reasonOf = (ends) => (/^AUTO (.+?) · /.exec(ends.at(-1) ?? "") ?? [])[1] ?? null;
const totals = (ends) => { const m = /· (\d+) rounds? · wagered ([\d.,]+) · returned ([\d.,]+) · net (\S+)/.exec(ends.at(-1) ?? ""); return m ? { played: Number(m[1]), wagered: m[2], returned: m[3], net: m[4] } : null; };
async function test(name, fn) {
	if (ONLY.length && !ONLY.some((o) => name.startsWith(o))) return;
	const t0 = Date.now();
	try { const r = await fn(); out.tests[name] = { ...r, ms: Date.now() - t0 }; if (!r.ok) out.fails.push(name); console.log(r.ok ? "ok  " : "FAIL", name, JSON.stringify({ ...r, sig: undefined }).slice(0, 900)); }
	catch (e) { out.tests[name] = { ok: false, crash: String(e?.stack ?? e).slice(0, 600) }; out.fails.push(name); console.log("CRASH", name, String(e).slice(0, 300)); }
	flush();
	for (const p of await browser.pages()) if (p.url() !== "about:blank") await p.close().catch(() => {});
}
const SEED = Number(process.env.SEED ?? 5), BAL = "100000000000";
let ref = null;   // the Off / Instant / 100-round reference sequence for this seed

await test("2-default: loss limit select starts on Off, no unset option", async () => {
	const g = await openGame(browser, `seed=${SEED}`);
	const v = await g.frame.evaluate(() => ({ value: document.getElementById("autoLoss").value, options: [...document.getElementById("autoLoss").options].map((o) => o.value), hint: document.querySelector("#autoConfig")?.textContent.replace(/\s+/g, " ").slice(0, 400) }));
	return { ok: v.value === "off" && !v.options.includes(""), ...v };
});
await test("1-fire-with-open-field: a real mouse tap on FIRE while the bet field is open", async () => {
	const g = await setup(`seed=${SEED}&bal=${BAL}`, { pace: "instant" });
	await g.frame.click("#v2Bet .v2-bet-val"); await sleep(60); await g.page.keyboard.type("55"); const open = (await state(g.frame)).editing;
	await g.frame.click("#v2Fire"); await sleep(4000); const log = await hostLog(g.page); const req = log.filter((e) => e.type === "request"); const R = await rec(g.frame); const s = await state(g.frame);
	// either outcome is on the ladder; which one happens is reported
	return { ok: open && req.length === 1 && ["1000000", "50000000"].includes(req[0].stake) && s.wager === req[0].stake, stakeOfTheRound: req[0]?.stake, setWagerEvents: R.wagerEvents.map((e) => e.micro), betShownAfter: s.bet, note: s.note };
});
await test("1-enter-does-not-fire: Enter, Escape and Space around the bet field never start a round", async () => {
	const g = await setup(`seed=${SEED}&bal=${BAL}`, { pace: "instant" });
	for (const [text, key] of [["5", "Enter"], ["25", "Enter"], ["7", "Escape"], ["0.5", "Tab"]]) { await g.frame.click("#v2Bet .v2-bet-val"); await sleep(50); await g.page.keyboard.type(text); await g.page.keyboard.press(key); await sleep(80); }
	await g.frame.click("#v2Bet .v2-bet-val"); await sleep(50); await g.page.keyboard.type("10"); await g.page.keyboard.press("Enter"); await sleep(60);
	const afterEnter = await state(g.frame); await g.page.keyboard.press("Enter"); await sleep(60); const reopened = (await state(g.frame)).editing; await g.page.keyboard.press("Escape"); await sleep(60); await g.page.keyboard.press("Space"); await sleep(60); const reopened2 = (await state(g.frame)).editing; await g.page.keyboard.press("Escape");
	await sleep(1500); const req = (await hostLog(g.page)).filter((e) => e.type === "request"); const s = await state(g.frame);
	return { ok: req.length === 0 && s.wager === "10000000" && afterEnter.wager === "10000000", requests: req.length, wager: s.wager, enterOnValueReopensField: reopened, spaceOnValueReopensField: reopened2 };
});
await test("3A-instant: 100 rounds, Off (reference)", async () => {
	const g = await setup(`seed=${SEED}&bal=${BAL}`, { pace: "instant", rounds: "100", loss: "off" });
	await fire(g.frame); const ended = await autoEnd(g.frame, 600000); const c = await collect(g); ref = c;
	return { ok: ended && c.a.requests === 100 && c.a.results === 100 && sequentialOk(c.a) && balancesOk(c.a) && c.a.paces.join() === "instant" && reasonOf(c.ends) === "COMPLETE" && c.a.gapMs.min >= 150 && c.a.roundMs.min >= 500, paceOk: g.paceOk, a: c.a, end: c.ends.at(-1), totals: totals(c.ends), hostBal: c.hostBal, shownBal: c.s.balance, errors: c.errors, sig: c.sig };
});
const expectStop = (pred) => { if (!ref) return null; let w = 0n, r = 0n, bal = BigInt(BAL); for (let i = 0; i < ref.res.length; i++) { const stake = BigInt(ref.req[i].stake), pay = BigInt(ref.res[i].payout); w += stake; r += pay; bal = BigInt(ref.res[i].balance); if (pred({ w, r, stake, pay, bal, i })) return i + 1; } return ref.res.length; };
for (const L of ["1", "5", "10", "25"]) await test(`2-limit-${L}: a numeric loss limit stops exactly as the frozen rule`, async () => {
	const want = expectStop(({ w, r, stake }) => w - r >= stake * BigInt(L));
	const g = await setup(`seed=${SEED}&bal=${BAL}`, { rounds: "100", loss: L });
	await fire(g.frame); const ended = await autoEnd(g.frame, 300000); const c = await collect(g);
	return { ok: ended && c.a.requests === want && want < 100 && reasonOf(c.ends) === "LOSS LIMIT REACHED" && sequentialOk(c.a) && balancesOk(c.a) && c.sig.join("~") === ref.sig.slice(0, want).join("~"), wantRounds: want, requests: c.a.requests, end: c.ends.at(-1) };
});
for (const W of ["1", "5"]) await test(`2-off-stopwin-${W}x: Off still stops on a single win`, async () => {
	const want = expectStop(({ stake, pay }) => pay >= stake * BigInt(W));
	const g = await setup(`seed=${SEED}&bal=${BAL}`, { rounds: "100", loss: "off", stopWin: W });
	await fire(g.frame); const ended = await autoEnd(g.frame, 300000); const c = await collect(g);
	return { ok: ended && c.a.requests === want && want < 100 && reasonOf(c.ends) === "STOP ON WIN" && sequentialOk(c.a) && balancesOk(c.a), wantRounds: want, requests: c.a.requests, end: c.ends.at(-1) };
});
await test("2-off-stop-above-start: Off still stops above the start balance", async () => {
	const want = expectStop(({ bal }) => bal > BigInt(BAL));
	const g = await setup(`seed=${SEED}&bal=${BAL}`, { rounds: "100", loss: "off", stopBal: true });
	await fire(g.frame); const ended = await autoEnd(g.frame, 300000); const c = await collect(g);
	return { ok: ended && c.a.requests === want && want < 100 && reasonOf(c.ends) === "BALANCE TARGET REACHED" && sequentialOk(c.a), wantRounds: want, requests: c.a.requests, end: c.ends.at(-1) };
});
await test("2-off-low-balance: Off still stops when the balance is below the bet", async () => {
	let bal = 3500000n, want = 0; for (let i = 0; i < ref.res.length; i++) { if (bal < 1000000n) break; bal = bal - 1000000n + BigInt(ref.res[i].payout); want++; }
	const g = await setup(`seed=${SEED}&bal=3500000`, { rounds: "100", loss: "off" });
	await fire(g.frame); const ended = await autoEnd(g.frame, 300000); await sleep(2500); const c = await collect(g);
	return { ok: ended && c.a.requests === want && want < 100 && c.a.refused === 0 && reasonOf(c.ends) === "BALANCE BELOW BET" && BigInt(c.hostBal) >= 0n && BigInt(c.hostBal) === bal && sequentialOk(c.a) && balancesOk(c.a), wantRounds: want, requests: c.a.requests, hostBal: c.hostBal, wantBal: String(bal), end: c.ends.at(-1) };
});
await test("2-off-count-10: Off runs exactly the round count", async () => {
	const g = await setup(`seed=${SEED}&bal=${BAL}`, { rounds: "10", loss: "off" });
	await fire(g.frame); const ended = await autoEnd(g.frame, 120000); await sleep(2500); const c = await collect(g);
	return { ok: ended && c.a.requests === 10 && reasonOf(c.ends) === "COMPLETE" && sequentialOk(c.a) && balancesOk(c.a) && c.s.autoRounds === "0", requests: c.a.requests, end: c.ends.at(-1), autoRoundsAfter: c.s.autoRounds };
});
await test("23-off-refused-round: a refused round stops the run, no retry, balance restored (Instant)", async () => {
	const g = await setup(`seed=${SEED}&bal=${BAL}&refuse=4`, { rounds: "50", loss: "off" });
	await fire(g.frame); const ended = await autoEnd(g.frame, 120000); await sleep(3000); const c = await collect(g);
	return { ok: ended && c.a.requests === 4 && c.a.results === 3 && c.a.refused === 1 && /UNAVAILABLE|ERROR/.test(reasonOf(c.ends) ?? "") && micro(c.s.balance) === BigInt(c.hostBal) && sequentialOk(c.a) && c.s.auto === false && c.s.phase === "pick", requests: c.a.requests, results: c.a.results, end: c.ends.at(-1), shownBal: c.s.balance, hostBal: c.hostBal, totals: totals(c.ends), status: c.s.status };
});
await test("23-off-stop-mid-round: STOP tapped while a round shows ends the run after that round (Instant)", async () => {
	const g = await setup(`seed=${SEED}&bal=${BAL}`, { rounds: "50", loss: "off" });
	await fire(g.frame); await g.page.waitForFunction(() => window.H.requests === 5, { polling: 5, timeout: 60000 });
	const how = await tapFire(g); const ended = await autoEnd(g.frame, 60000); await sleep(3000); const c = await collect(g);
	return { ok: ended && c.a.requests === 5 && c.a.results === 5 && reasonOf(c.ends) === "PLAYER STOP" && sequentialOk(c.a) && balancesOk(c.a) && totals(c.ends)?.played === 5, how, requests: c.a.requests, end: c.ends.at(-1) };
});
await test("23-off-stop-in-gap: STOP tapped in the 150 ms gap sends no further wager (Instant)", async () => {
	const g = await setup(`seed=${SEED}&bal=${BAL}`, { rounds: "50", loss: "off" });
	await fire(g.frame);
	const tapped = await g.frame.evaluate(() => new Promise((resolve) => { let n = 0; addEventListener("swoob:ui", (e) => { if (e.detail?.type !== "rearm" || ++n !== 3) return; setTimeout(() => { document.getElementById("play").click(); resolve({ at: performance.timeOrigin + performance.now(), phase: window.REC.last.phase, auto: window.REC.last.auto }); }, 40); }); }));
	const ended = await autoEnd(g.frame, 60000); await sleep(3000); const c = await collect(g);
	return { ok: ended && c.a.requests === 3 && reasonOf(c.ends) === "PLAYER STOP" && sequentialOk(c.a) && balancesOk(c.a), tapped, requests: c.a.requests, end: c.ends.at(-1) };
});
await test("3-spam: FIRE/STOP tapped every 12 ms for 12 s on Instant never overlaps two wagers", async () => {
	const g = await setup(`seed=${SEED}&bal=${BAL}&lat=60`, { rounds: "50", loss: "off" });
	await fire(g.frame);
	const taps = await g.frame.evaluate(() => new Promise((resolve) => { let n = 0; const b = document.getElementById("play"); const t = setInterval(() => { if (!b.disabled) { b.click(); n++; } b.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })); }, 12); setTimeout(() => { clearInterval(t); resolve(n); }, 12000); }));
	await sleep(8000); const c = await collect(g);
	return { ok: c.a.requests >= 3 && c.a.results === c.a.requests && sequentialOk(c.a) && balancesOk(c.a) && micro(c.s.balance) === BigInt(c.hostBal), taps, a: c.a, ends: c.ends.length, shownBal: c.s.balance, hostBal: c.hostBal };
});
await test("3-slow-host: with a 1500 ms host the next wager still waits for the settle (Instant)", async () => {
	const g = await setup(`seed=${SEED}&bal=${BAL}&lat=1500`, { rounds: "10", loss: "off" });
	await fire(g.frame); const ended = await autoEnd(g.frame, 120000); const c = await collect(g);
	return { ok: ended && c.a.requests === 10 && sequentialOk(c.a) && balancesOk(c.a) && c.sig.join("~") === ref.sig.slice(0, 10).join("~"), a: c.a, end: c.ends.at(-1) };
});
await test("2-off-hidden-tab: a hidden tab stops the run", async () => {
	const g = await setup(`seed=${SEED}&bal=${BAL}`, { rounds: "50", loss: "off" });
	await fire(g.frame); await g.page.waitForFunction(() => window.H.requests === 3, { polling: 5, timeout: 60000 });
	const p2 = await browser.newPage(); await p2.bringToFront(); await sleep(1200);
	let hidden = await g.frame.evaluate(() => document.hidden); let how = "real: another tab brought to front";
	if (!hidden) { how = "simulated: document.hidden overridden and visibilitychange dispatched (headless Chrome kept the tab visible)"; await g.frame.evaluate(() => { Object.defineProperty(document, "hidden", { configurable: true, get: () => true }); document.dispatchEvent(new Event("visibilitychange")); }); }
	await sleep(6000); const whileHidden = await g.page.evaluate(() => window.H.requests); const statusHidden = (await state(g.frame)).status;
	await g.page.bringToFront();   // a hidden tab pauses the frame clock, so the round in flight finishes showing when the tab is back
	const ended = await autoEnd(g.frame, 60000); await sleep(2500); const c = await collect(g);
	return { ok: ended && reasonOf(c.ends) === "TAB HIDDEN" && whileHidden <= 4 && c.a.requests === whileHidden && sequentialOk(c.a) && balancesOk(c.a), how, requestsWhenHidden: 3, requestsAfter6sHidden: whileHidden, statusWhileHidden: statusHidden, requestsAfterReturn: c.a.requests, end: c.ends.at(-1) };
});
await test("2-malformed: a malformed loss-limit value never starts a run", async () => {
	const g = await setup(`seed=${SEED}&bal=${BAL}`, { rounds: "0" }); const rows = [];
	for (const v of ["", "abc", "0", "-5", "1e3", "99999", " off", "OFF", "off ", "1.5", "01", "NaN", "Infinity", "null", "undefined", "5 ", "+5", "0x5", "٥"]) {
		const before = await g.page.evaluate(() => window.H.requests);
		const got = await setSelect(g.frame, "autoLoss", v); await setSelect(g.frame, "autoRounds", "10");
		const fired = await fire(g.frame); await sleep(900);
		const s = await state(g.frame); const after = await g.page.evaluate(() => window.H.requests);
		rows.push({ v, selectValue: got, fired, started: after - before, auto: s.auto, status: s.status });
		if (s.auto || after !== before) { await fire(g.frame); await autoEnd(g.frame, 30000); }
	}
	await setSelect(g.frame, "autoLoss", "off"); await setSelect(g.frame, "autoRounds", "10"); await fire(g.frame); const ended = await autoEnd(g.frame, 60000); const c = await collect(g);
	return { ok: rows.every((r) => r.started === 0 && !r.auto) && ended && c.a.requests === 10, rows, thenOffRuns: c.a.requests };
});
for (const variant of ["unset-with-off", "unset-no-off", "bad-selected"]) await test(`2-malformed-at-load-${variant}`, async () => {
	const g = await setup(`seed=${SEED}&bal=${BAL}&loss=${variant}`, { rounds: "0" });
	const v0 = await g.frame.evaluate(() => ({ value: document.getElementById("autoLoss").value, options: [...document.getElementById("autoLoss").options].map((o) => o.value) }));
	await setSelect(g.frame, "autoRounds", "10"); await fire(g.frame); await sleep(1200); const s = await state(g.frame);
	let c;
	if (s.auto) { await autoEnd(g.frame, 60000); c = await collect(g); } else c = await collect(g);
	// with Off as fallback the run must still obey the count; with no valid value it must not start
	const ok = v0.value === "off" ? c.a.requests === 10 && reasonOf(c.ends) === "COMPLETE" && sequentialOk(c.a) : c.a.requests === 0 && !s.auto;
	return { ok, atLoad: v0, requests: c.a.requests, end: c.ends.at(-1) ?? null, status: s.status };
});
for (const pace of ["turbo", "normal"]) await test(`3A-${pace}: 100 rounds, Off, same seed`, async () => {
	const g = await setup(`seed=${SEED}&bal=${BAL}`, { pace, rounds: "100", loss: "off" });
	await fire(g.frame); const ended = await autoEnd(g.frame, 1500000); const c = await collect(g);
	const same = c.sig.join("~") === ref.sig.join("~"); const firstDiff = same ? null : c.sig.findIndex((x, i) => x !== ref.sig[i]);
	return { ok: ended && c.a.requests === 100 && same && sequentialOk(c.a) && balancesOk(c.a) && c.a.paces.join() === pace && c.ends.at(-1) === ref.ends.at(-1) && c.hostBal === ref.hostBal && c.a.gapMs.min >= 450 && c.a.roundMs.min >= 1800, sameSequenceAsInstant: same, firstDiff, sameSummaryLine: c.ends.at(-1) === ref.ends.at(-1), a: c.a, end: c.ends.at(-1), hostBal: c.hostBal, errors: c.errors };
});
await test("6-exposure: Instant, bet 100.00, 500 rounds typed as 5000", async () => {
	const g = await setup(`seed=${SEED}&bal=100000000000000`, { pace: "instant", loss: "off", bet: "100" });
	const typed = await g.frame.evaluate(() => { const i = document.getElementById("kenoRoundsIn"); i.value = "5000"; i.dispatchEvent(new Event("input", { bubbles: true })); return { field: i.value, select: document.getElementById("autoRounds").value, note: document.getElementById("kenoRoundsNote").textContent }; });
	const s0 = await state(g.frame);
	await fire(g.frame); const ended = await autoEnd(g.frame, 1500000); const c = await collect(g);
	const minutes = c.a.elapsedMs / 60000, perMin = c.a.requests / minutes;
	const wins = c.res.filter((r) => BigInt(r.payout) > 0n).length;
	return { ok: ended && typed.select === "500" && c.a.requests === 500 && s0.wager === "100000000" && c.a.stakes.join() === "100000000" && sequentialOk(c.a) && balancesOk(c.a), typed, a: c.a, end: c.ends.at(-1), totals: totals(c.ends), elapsedSec: r1(c.a.elapsedMs / 1000), roundsPerMinute: r1(perMin), stakePerMinute: r1(perMin * 100), fastestPossiblePerMinute: r1(60000 / c.a.periodMs.min), roundsWithAPayout: wins };
});
await test("6-held-key: Enter held down for 30 s on Instant at 100.00 (manual play, no autoplay)", async () => {
	const g = await setup(`seed=${SEED}&bal=100000000000000`, { pace: "instant", bet: "100" });
	await g.frame.evaluate(() => { document.activeElement?.blur?.(); window.focus(); });
	await g.page.mouse.click(206, 60); await sleep(100);
	const active = await g.frame.evaluate(() => document.activeElement?.tagName + "#" + (document.activeElement?.id ?? ""));
	const t0 = Date.now(); while (Date.now() - t0 < 30000) { await g.page.keyboard.down("Enter"); await sleep(33); } await g.page.keyboard.up("Enter");
	await sleep(4000); const c = await collect(g);
	const perMin = c.a.requests / (c.a.elapsedMs / 60000);
	return { ok: sequentialOk(c.a) && balancesOk(c.a), focusWas: active, requestsIn30s: c.a.requests, a: c.a, roundsPerMinute: r1(perMin), stakePerMinute: r1(perMin * 100), note: "informative: ok only asserts sequencing and balance" };
});
flush(); await browser.close();
console.log("FAILS", JSON.stringify(out.fails));
