// Item 3: the wheel region after every kind of stop vs the untouched rest. env: W H SPEEDS (comma list)
import fs from "node:fs";
import { launch, open, pick, sleep, OUT } from "./lib.mjs";
const W = Number(process.env.W || 390), H = Number(process.env.H || 844);
const SPEEDS = (process.env.SPEEDS || "normal,turbo,instant").split(",");
const init = () => { try { localStorage.clear(); } catch {} };
const b = await launch();
const res = { W, H, cases: [] };
const file = `${OUT}/px-${W}x${H}.json`;
try {
	const { p, f, el, errs } = await open(b, W, H, { init });
	await f.evaluate(() => {
		const S = (window.__R = { ev: [], auto: false });
		addEventListener("swoob:ui", (e) => { const d = e.detail || {}; if (d.type === "state") { S.auto = !!d.auto; return; } S.ev.push({ t: performance.now(), type: d.type }); });
	});
	const wheelState = () => f.evaluate(() => {
		const fire = document.getElementById("v2Fire");
		const anims = document.getAnimations().filter((a) => a.effect && a.effect.target === fire && a.effect.pseudoElement === "::after");
		return { running: anims.filter((a) => a.playState === "running").length, kept: anims.length, rotate: getComputedStyle(fire, "::after").rotate, state: document.documentElement.dataset.roundState, auto: window.__R.auto, wheel: fire.dataset.wheel || "" };
	});
	const clip = async () => {
		const fr = await el.boundingBox();
		const r = await f.evaluate(() => { const x = document.getElementById("v2Fire").getBoundingClientRect(); return { x: x.left, y: x.top, w: x.width, h: x.height }; });
		const pad = 4;
		return { x: fr.x + r.x - pad, y: fr.y + r.y - pad, width: r.w + 2 * pad, height: r.h + 2 * pad };
	};
	const C = await clip();
	// the wheel alone: every other box (board canvas, water, rings, label, glow) is hidden for the frame of the shot, so
	// the ambient animations around the wheel cannot differ between shots; the wheel art (#v2Fire::after) stays painted
	await f.evaluate(() => { const s = document.createElement("style"); s.textContent = "html.__px body *{visibility:hidden!important}html.__px #v2Fire{visibility:visible!important;color:transparent!important}html.__px #v2Fire>*,html.__px #v2Fire::before{visibility:hidden!important}"; document.head.append(s); });
	const shot = async (name) => {
		await f.evaluate(() => new Promise((ok) => { document.documentElement.classList.add("__px"); requestAnimationFrame(() => requestAnimationFrame(ok)); }));
		const buf = await p.screenshot({ clip: C, type: "png" });
		await f.evaluate(() => document.documentElement.classList.remove("__px"));
		fs.writeFileSync(`${OUT}/px-${W}x${H}-${name}.png`, buf); return buf.toString("base64");
	};
	const diff = (a, z) => p.evaluate(async (a, z) => {
		const load = (s) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = "data:image/png;base64," + s; });
		const [A, Z] = await Promise.all([load(a), load(z)]);
		const px = (img) => { const c = document.createElement("canvas"); c.width = img.width; c.height = img.height; const x = c.getContext("2d"); x.drawImage(img, 0, 0); return x.getImageData(0, 0, c.width, c.height).data; };
		const da = px(A), dz = px(Z); let n = 0, max = 0;
		for (let i = 0; i < da.length; i += 4) { let m = 0; for (let k = 0; k < 3; k++) m = Math.max(m, Math.abs(da[i + k] - dz[i + k])); if (m) n++; max = Math.max(max, m); }
		return { w: A.width, h: A.height, diffPx: n, maxDelta: max };
	}, a, z);
	const settle = async (limitMs = 60000) => {
		const end = Date.now() + limitMs; let s;
		while (Date.now() < end) { s = await wheelState(); if (!s.running && !s.auto && s.state === "idle") break; await sleep(150); }
		await sleep(700); return wheelState();
	};
	const rest0 = await shot("rest-untouched");
	const rest0b = await shot("rest-untouched-again");
	res.restRepeat = await diff(rest0, rest0b);
	await pick(f);
	await sleep(500);
	const restPicked = await shot("rest-picked");
	res.pickedVsUntouched = await diff(rest0, restPicked);
	// must-fail controls: the wheel held at 36 degrees (the old rest on the next handle) and at 360 with a kept animation
	res.controls = {};
	for (const deg of [36, 72, 360]) {
		await f.evaluate((deg) => { window.__ctl = document.getElementById("v2Fire").animate([{ rotate: deg + "deg" }, { rotate: deg + "deg" }], { pseudoElement: "::after", duration: 1e7 }); }, deg);
		const img = await shot(`control-rot${deg}`);
		await f.evaluate(() => window.__ctl.cancel());
		res.controls[deg] = await diff(restPicked, img);
		console.log("control", deg, JSON.stringify(res.controls[deg]));
	}
	const starts = () => f.evaluate(() => window.__R.ev.filter((x) => x.type === "round-start").length);
	const rounds = async (n) => { await f.evaluate((n) => { const i = document.getElementById("kenoRoundsIn"); i.value = String(n); i.dispatchEvent(new Event("input", { bubbles: true })); }, n); await sleep(200); };
	const openAuto = async () => { await f.evaluate(() => { const c = document.getElementById("autoConfig"); if (c.hidden) document.getElementById("auto").click(); }); await sleep(350); };
	const go = () => f.evaluate(() => document.getElementById("lknAutoGo").click());
	const fire = () => f.evaluate(() => document.getElementById("v2Fire").click());
	const record = async (speed, kind, extra = {}) => {
		const s = await settle();
		const img = await shot(`${speed}-${kind}`);
		const d = await diff(restPicked, img);
		// a difference is shot again 2.5 s later, to tell a late layer change from a wrong rest angle
		let again = null;
		if (d.diffPx) { await sleep(2500); again = { wheel: await wheelState(), vsRest: await diff(restPicked, await shot(`${speed}-${kind}-again`)) }; }
		const c = { speed, kind, ...extra, wheelAfter: s, vsRest: d, again, identical: d.diffPx === 0 };
		res.cases.push(c); fs.writeFileSync(file, JSON.stringify(res, null, 1));
		console.log(W, H, speed, kind, JSON.stringify(d), JSON.stringify(s), again ? "again " + JSON.stringify(again) : "");
	};
	let taps = 0;
	for (const speed of SPEEDS) {
		const want = speed === "instant" ? 2 : speed === "turbo" ? 1 : 0;
		while (taps % 3 !== want) { await f.evaluate(() => document.querySelector(".keno-pace").closest("button").click()); taps++; await sleep(300); }
		await settle();
		// a single shot
		await fire(); await sleep(150); await record(speed, "shot");
		// a run to its end
		await openAuto(); await rounds(3); await go(); await sleep(300); await record(speed, "run-end", { planned: 3 });
		// STOP mid-run, after two round starts
		await openAuto(); await rounds(10); const s0 = await starts(); await go();
		{ const end = Date.now() + 60000; while (Date.now() < end && (await starts()) < s0 + 2) await sleep(100); }
		await sleep(250); await fire(); await record(speed, "stop-mid-run", { roundsPlayed: (await starts()) - s0 });
		// STOP during the speed-up (120 ms after the start)
		await openAuto(); await rounds(10); const s1 = await starts(); await go(); await sleep(120); await fire(); await record(speed, "stop-in-spinup", { roundsPlayed: (await starts()) - s1 });
		// reduced motion switched on mid-run, then STOP
		await openAuto(); await rounds(10); const s2 = await starts(); await go();
		{ const end = Date.now() + 60000; while (Date.now() < end && (await starts()) < s2 + 1) await sleep(100); }
		await sleep(300); await p.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]); await sleep(400);
		const during = await wheelState(); const imgD = await shot(`${speed}-rm-during-run`); const dD = await diff(restPicked, imgD);
		await fire(); await record(speed, "rm-mid-run-then-stop", { duringRun: { wheel: during, vsRest: dD } });
		await p.emulateMediaFeatures([]); await sleep(300);
	}
	res.errs = errs;
	fs.writeFileSync(file, JSON.stringify(res, null, 1));
	console.log("errs", errs.length, errs.slice(0, 3));
} finally { await b.close(); }
