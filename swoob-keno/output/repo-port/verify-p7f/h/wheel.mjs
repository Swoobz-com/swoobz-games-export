// Item 3: the wheel (#v2Fire::after) after a single shot, a finished run, STOP mid-run, STOP in the speed-up, and reduced motion mid-run.
// Pixel compare of the wheel alone (everything else hidden) against the untouched rest; angle sampled each frame while it coasts.
import fs from "node:fs";
import { launch, open, pick, sleep, OUT } from "./lib.mjs";
const W = Number(process.env.W || 360), H = Number(process.env.H || 664);
const SPEEDS = (process.env.SPEEDS || "normal,turbo,instant").split(",");
const b = await launch();
const res = { W, H, cases: [] }; const file = `${OUT}/wheel-${W}x${H}.json`;
try {
	const { p, f, el, errs } = await open(b, W, H, () => { try { localStorage.clear(); } catch {} });
	await f.evaluate(() => {
		const S = (window.__R = { auto: false, starts: 0 });
		addEventListener("swoob:ui", (e) => { const d = e.detail || {}; if (d.type === "state") S.auto = !!d.auto; else if (d.type === "round-start") S.starts++; });
		// angle trace: rotate per animation frame
		const fire = document.getElementById("v2Fire"); window.__trace = [];
		const tick = () => { if (window.__tracing) { const cs = getComputedStyle(fire, "::after").rotate; window.__trace.push([Math.round(performance.now()), cs]); } requestAnimationFrame(tick); }; requestAnimationFrame(tick);
	});
	const wheelState = () => f.evaluate(() => {
		const fire = document.getElementById("v2Fire");
		const anims = document.getAnimations().filter((a) => a.effect && a.effect.target === fire && a.effect.pseudoElement === "::after");
		return { running: anims.filter((a) => a.playState === "running").length, kept: anims.length, rotate: getComputedStyle(fire, "::after").rotate, transform: getComputedStyle(fire, "::after").transform, state: document.documentElement.dataset.roundState, auto: window.__R.auto };
	});
	const fr = async () => (await el.boundingBox());
	const clipOf = async () => { const b0 = await fr(); const r = await f.evaluate(() => { const x = document.getElementById("v2Fire").getBoundingClientRect(); return { x: x.left, y: x.top, w: x.width, h: x.height }; }); return { x: b0.x + r.x - 4, y: b0.y + r.y - 4, width: r.w + 8, height: r.h + 8 }; };
	const C = await clipOf();
	await f.evaluate(() => { const s = document.createElement("style"); s.textContent = "html.__px body *{visibility:hidden!important}html.__px #v2Fire{visibility:visible!important;color:transparent!important}html.__px #v2Fire>*,html.__px #v2Fire::before{visibility:hidden!important}"; document.head.append(s); });
	const shot = async (name) => {
		await f.evaluate(() => new Promise((ok) => { document.documentElement.classList.add("__px"); requestAnimationFrame(() => requestAnimationFrame(ok)); }));
		const buf = await p.screenshot({ clip: C, type: "png" });
		await f.evaluate(() => document.documentElement.classList.remove("__px"));
		fs.writeFileSync(`${OUT}/wheel-${W}x${H}-${name}.png`, buf); return buf.toString("base64");
	};
	const diff = (a, z) => p.evaluate(async (a, z) => {
		const load = (s) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = "data:image/png;base64," + s; });
		const [A, Z] = await Promise.all([load(a), load(z)]);
		const px = (img) => { const c = document.createElement("canvas"); c.width = img.width; c.height = img.height; const x = c.getContext("2d"); x.drawImage(img, 0, 0); return x.getImageData(0, 0, c.width, c.height).data; };
		const da = px(A), dz = px(Z); let n = 0, max = 0;
		for (let i = 0; i < da.length; i += 4) { let m = 0; for (let k = 0; k < 4; k++) m = Math.max(m, Math.abs(da[i + k] - dz[i + k])); if (m) n++; max = Math.max(max, m); }
		return { w: A.width, h: A.height, totalPx: da.length / 4, diffPx: n, maxDelta: max };
	}, a, z);
	const settle = async () => { const end = Date.now() + 60000; while (Date.now() < end) { const s = await wheelState(); if (!s.running && !s.auto) break; await sleep(100); } await sleep(300); return wheelState(); };
	const rest0 = await shot("rest-untouched"); const rest0b = await shot("rest-untouched-again");
	res.restRepeat = await diff(rest0, rest0b); console.log("rest repeat", JSON.stringify(res.restRepeat));
	await pick(f); await sleep(500); const restPicked = await shot("rest-picked"); res.pickedVsUntouched = await diff(rest0, restPicked); console.log("picked vs untouched", JSON.stringify(res.pickedVsUntouched));
	res.controls = {};
	for (const deg of [36, 360]) { await f.evaluate((deg) => { window.__ctl = document.getElementById("v2Fire").animate([{ rotate: deg + "deg" }, { rotate: deg + "deg" }], { pseudoElement: "::after", duration: 1e7 }); }, deg); res.controls[deg] = await diff(restPicked, await shot(`control-rot${deg}`)); await f.evaluate(() => window.__ctl.cancel()); console.log("control rot", deg, JSON.stringify(res.controls[deg])); }
	const starts = () => f.evaluate(() => window.__R.starts);
	const rounds = async (n) => { await f.evaluate((n) => { const i = document.getElementById("kenoRoundsIn"); i.value = String(n); i.dispatchEvent(new Event("input", { bubbles: true })); }, n); await sleep(200); };
	const openAuto = async () => { await f.evaluate(() => { const c = document.getElementById("autoConfig"); if (c.hidden) document.getElementById("auto").click(); }); await sleep(350); };
	const go = () => f.evaluate(() => document.getElementById("lknAutoGo").click());
	const fire = () => f.evaluate(() => document.getElementById("v2Fire").click());
	// after the action: sample the wheel at 250 ms steps until nothing runs, then the final shot at settle+0.3 s, +2.5 s
	const record = async (speed, kind, extra = {}) => {
		const timeline = []; const t0 = Date.now(); let s;
		for (;;) { s = await wheelState(); timeline.push({ ms: Date.now() - t0, running: s.running, kept: s.kept, rotate: s.rotate, auto: s.auto }); if (!s.running && !s.auto) break; if (Date.now() - t0 > 60000) break; await sleep(250); }
		await sleep(300); s = await wheelState();
		const d = await diff(restPicked, await shot(`${speed}-${kind}`));
		await sleep(2500); const s2 = await wheelState(); const d2 = await diff(restPicked, await shot(`${speed}-${kind}-late`));
		const c = { speed, kind, ...extra, final: s, vsRest: d, late: { wheel: s2, vsRest: d2 }, timelineTail: timeline.slice(-3) };
		res.cases.push(c); fs.writeFileSync(file, JSON.stringify(res, null, 1));
		console.log(W, H, speed, kind, "diffPx", d.diffPx, "max", d.maxDelta, "| running", s.running, "kept", s.kept, "rotate", s.rotate, "| late diffPx", d2.diffPx);
	};
	let taps = 0;
	for (const speed of SPEEDS) {
		const want = speed === "instant" ? 2 : speed === "turbo" ? 1 : 0;
		while (taps % 3 !== want) { await f.evaluate(() => document.querySelector(".keno-pace").closest("button").click()); taps++; await sleep(300); }
		await settle();
		await fire(); await sleep(150); await record(speed, "shot");
		await openAuto(); await rounds(3); await go(); await sleep(300); await record(speed, "run-end");
		// STOP mid-run, with an angle trace across the stop
		await openAuto(); await rounds(10); const s0 = await starts(); await go();
		{ const end = Date.now() + 60000; while (Date.now() < end && (await starts()) < s0 + 2) await sleep(100); }
		await sleep(250); await f.evaluate(() => { window.__trace.length = 0; window.__tracing = true; }); await fire();
		await record(speed, "stop-mid-run"); await f.evaluate(() => { window.__tracing = false; });
		const tr = await f.evaluate(() => window.__trace.map(([t, r]) => [t, r === "none" ? 0 : parseFloat(r)]));
		const angs = tr.map((x) => x[1]); let back = 0; for (let i = 1; i < angs.length; i++) if (angs[i] < angs[i - 1] - 0.01 && angs[i] !== 0) back++;
		const lastNonZero = [...angs].reverse().find((a) => a !== 0);
		res.cases.at(-1).trace = { frames: angs.length, backwardSteps: back, lastNonZeroAngle: lastNonZero, lastNonZeroMod360: lastNonZero === undefined ? null : ((lastNonZero % 360) + 360) % 360, maxStepDeg: Math.max(...angs.slice(1).map((a, i) => Math.abs(a - angs[i]))).toFixed(2), tailAngles: angs.slice(-6) };
		console.log("  trace", JSON.stringify(res.cases.at(-1).trace));
		// STOP during the speed-up
		await openAuto(); await rounds(10); const s1 = await starts(); await go(); await sleep(120); await fire(); await record(speed, "stop-in-spinup", { roundsPlayed: (await starts()) - s1 });
		// reduced motion switched on mid-run, then STOP (the case the maker saw 464 px in)
		await openAuto(); await rounds(10); const s2 = await starts(); await go();
		{ const end = Date.now() + 60000; while (Date.now() < end && (await starts()) < s2 + 1) await sleep(100); }
		await sleep(300); await p.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]); await sleep(400);
		await fire(); await record(speed, "rm-mid-run-then-stop");
		await p.emulateMediaFeatures([]); await sleep(300);
	}
	res.errs = errs; fs.writeFileSync(file, JSON.stringify(res, null, 1)); console.log("errs", errs.length);
} finally { await b.close(); }
