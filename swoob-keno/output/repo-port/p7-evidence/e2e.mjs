// node e2e.mjs <outJson> : behaviour replay of items 1-6 on the live preview (practice credits)
import { writeFileSync } from "node:fs";
import { launch, open, pick, sleep } from "./lib.mjs";
const out = process.argv[2];
const R = {};
const b = await launch();
try {
	const { p, f } = await open(b, 390, 844);
	const errs = [];
	p.on("pageerror", (e) => errs.push(String(e)));
	p.on("console", (m) => { if (m.type() === "error") errs.push(m.text()); });
	await pick(f);
	// recorder in the frame: ui events, wheel turn samples (rotate of the painted wheel) per round
	await f.evaluate(() => {
		const fire = document.getElementById("v2Fire");
		window.__rec = { ev: [], rounds: [] };
		let cur = null;
		addEventListener("swoob:ui", (e) => {
			const d = e.detail; const t = performance.now();
			if (d.type === "state") return;
			window.__rec.ev.push([Math.round(t), d.type, d.k ?? "", document.documentElement.dataset.kenoPace]);
			if (d.type === "round-start") {
				cur = { start: t, pace: document.documentElement.dataset.kenoPace, auto: document.documentElement.hasAttribute("data-lkn-auto"), spinsBefore: Number(fire.dataset.spins || 0), shots: [], maxDeg: 0, firstTurnMs: null, ev: [] };
				window.__rec.rounds.push(cur);
				const t0 = t; const r = cur;
				const loop = () => { const a = getComputedStyle(fire, "::after").rotate; const deg = a === "none" ? 0 : parseFloat(a); if (deg > r.maxDeg) r.maxDeg = deg; if (deg > 0 && r.firstTurnMs === null) r.firstTurnMs = Math.round(performance.now() - t0); if (performance.now() - t0 < 900) requestAnimationFrame(loop); };
				requestAnimationFrame(loop);
			}
			if (cur) {
				cur.ev.push(d.type);
				if (d.type === "shot") cur.shots.push(Math.round(t - cur.start));
				if (d.type === "settle") { cur.won = BigInt(d.payout) >= BigInt(d.wager) && BigInt(d.payout) > 0n; cur.spinsAfter = Number(fire.dataset.spins || 0); cur.wager = d.wager; }
				if (d.type === "rearm") cur.ms = Math.round(t - cur.start);
			}
		});
	});
	const waitIdle = () => f.waitForFunction(() => document.documentElement.dataset.roundState !== "drawing" && !document.documentElement.hasAttribute("data-lkn-auto") && !document.getElementById("v2Fire").matches("[aria-disabled='true']") && document.getElementById("play") && !document.getElementById("play").disabled, { timeout: 120000, polling: 100 }).then(() => sleep(600));
	const fireOnce = async () => { await f.evaluate(() => document.getElementById("v2Fire").click()); await sleep(300); await waitIdle(); };
	const tapSpeed = () => f.evaluate(() => { document.getElementById("v2Turbo").click(); return [document.documentElement.dataset.kenoPace, document.documentElement.dataset.kenoPaceNext, document.getElementById("v2Turbo").textContent]; });
	const setSel = (id, v) => f.evaluate((i, val) => { const s = document.getElementById(i); s.value = val; s.dispatchEvent(new Event("change", { bubbles: true })); return s.value; }, id, v);

	// 1 + 6: manual fire in Normal, Turbo, Instant (one round each, twice)
	R.speedCycle = [];
	for (const pace of ["normal", "turbo", "instant"]) {
		for (let i = 0; i < 2; i++) await fireOnce();
		R.speedCycle.push(await tapSpeed());
	}
	// back at normal now. 2: autoplay 6 rounds, Normal; switch speed mid-run
	R.lossUnset = await f.evaluate(() => { const s = document.getElementById("autoLoss"); s.value = ""; s.dispatchEvent(new Event("change", { bubbles: true })); const r = document.getElementById("autoRounds"); r.value = "10"; r.dispatchEvent(new Event("change", { bubbles: true })); document.getElementById("v2Fire").click(); return [document.documentElement.hasAttribute("data-lkn-auto"), document.getElementById("status").textContent, document.getElementById("autoConfig").hidden]; });
	await sleep(500);
	await f.evaluate(() => { const c = document.getElementById("autoConfig"); if (!c.hidden) document.getElementById("auto").click(); });
	// 4: typed round count 6, 3: loss limit Off
	R.roundsTyped = await f.evaluate(() => { const i = document.getElementById("kenoRoundsIn"); const res = []; for (const v of ["abc", "0", "999", "6"]) { i.value = v; i.dispatchEvent(new Event("input", { bubbles: true })); res.push([v, i.value, document.getElementById("autoRounds").value, document.getElementById("kenoRoundsNote").textContent]); } return res; });
	R.lossOff = await setSel("autoLoss", "off");
	R.autoStartLabel = await f.evaluate(() => [document.getElementById("lknAutoGo").textContent, document.getElementById("lknAutoHint").textContent]);
	const autoFrom = await f.evaluate(() => window.__rec.rounds.length);
	await f.evaluate(() => document.getElementById("v2Fire").click());
	await f.waitForFunction((n) => window.__rec.rounds.length >= n + 1, { timeout: 60000 }, autoFrom);
	await sleep(200);
	R.tapDuringRound1 = await tapSpeed(); // Turbo, waits for round 2
	R.autoLeftLabel = await f.evaluate(() => document.getElementById("v2Auto").textContent);
	await f.waitForFunction((n) => window.__rec.rounds.length >= n + 3, { timeout: 60000 }, autoFrom);
	await sleep(200);
	R.tapDuringRound3 = await tapSpeed(); // Instant, waits for round 4
	await f.waitForFunction(() => !document.documentElement.hasAttribute("data-lkn-auto"), { timeout: 120000, polling: 200 });
	await sleep(800);
	R.autoEnd = await f.evaluate(() => [document.getElementById("status").textContent, document.getElementById("autoRounds").value]);
	R.rounds = await f.evaluate(() => window.__rec.rounds.map((r) => ({ pace: r.pace, auto: r.auto, spins: [r.spinsBefore, r.spinsAfter], maxDeg: Math.round(r.maxDeg), firstTurnMs: r.firstTurnMs, shotSpanMs: r.shots.length ? r.shots[r.shots.length - 1] - r.shots[0] : null, shots: r.shots.length, ms: r.ms, won: r.won, wager: r.wager, after: r.ev.slice(r.ev.indexOf("settle")).join(">") })));
	R.autoRounds = R.rounds.length - autoFrom;
	// 5: typed bet (practice: every rung open)
	R.bet = await f.evaluate(() => {
		const res = []; const val = document.querySelector("#v2Bet .v2-bet-val");
		for (const typed of ["7", "0.01", "1000", "abc", "2,5", "25", ""]) {
			val.click();
			const i = document.getElementById("kenoBetIn"); const before = document.getElementById("bet").textContent;
			i.value = typed; document.querySelector("#kenoBetCfg .lkn-autogo").click();
			res.push({ typed, before, after: document.getElementById("bet").textContent, field: i.value, note: document.getElementById("kenoBetNote").textContent, open: !document.getElementById("kenoBetCfg").hidden, inputMode: i.inputMode, fontPx: getComputedStyle(i).fontSize });
			document.querySelector("#kenoBetCfg .lkn-autoclose").click();
		}
		return res;
	});
	R.errors = errs;
} finally {
	writeFileSync(out, JSON.stringify(R, null, 1));
	await b.close();
}
console.log(JSON.stringify(R).slice(0, 4000));
