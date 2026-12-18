// Double submit check: two quick separate presses (40 ms apart) and a 3 s spam of separate presses, rounds counted at the host vs round-starts in the frame.
import fs from "node:fs";
import { launch, open, pick, sleep, OUT } from "./lib.mjs";
const b = await launch(); const res = {};
try {
	const { p, f, el } = await open(b, 390, 844, () => { try { localStorage.clear(); } catch {} });
	await f.evaluate(() => { window.__R = { starts: 0 }; addEventListener("swoob:ui", (e) => { if ((e.detail || {}).type === "round-start") window.__R.starts++; }); });
	await pick(f);
	for (let i = 0; i < 2; i++) { await f.evaluate(() => document.querySelector(".keno-pace").closest("button").click()); await sleep(300); }
	const rounds = () => p.evaluate(() => window.__H.rounds.length), starts = () => f.evaluate(() => window.__R.starts);
	const cdp = await p.createCDPSession();
	const key = (type) => cdp.send("Input.dispatchKeyEvent", { type, key: "Enter", code: "Enter", windowsVirtualKeyCode: 13, nativeVirtualKeyCode: 13, text: type === "keyDown" ? "\r" : undefined });
	const press = async (gap) => { await key("keyDown"); await sleep(gap); await key("keyUp"); };
	await el.focus(); await f.evaluate(() => { document.activeElement?.blur?.(); document.body.focus(); });
	let r0 = await rounds(), s0 = await starts(); await press(10); await sleep(40); await press(10); await sleep(3000);
	res.twoQuick = { hostRounds: (await rounds()) - r0, frameStarts: (await starts()) - s0 }; console.log("two quick presses", JSON.stringify(res.twoQuick));
	r0 = await rounds(); s0 = await starts(); const t0 = Date.now(); let n = 0; while (Date.now() - t0 < 3000) { await press(15); n++; await sleep(15); } await sleep(3000);
	res.spam = { presses: n, hostRounds: (await rounds()) - r0, frameStarts: (await starts()) - s0, seconds: 3 }; console.log("spam", JSON.stringify(res.spam));
	// every host round request had a unique id and the frame never asked for two at the same instant
	res.ids = await p.evaluate(() => { const r = window.__H.rounds; return { n: r.length, unique: new Set(r.map((x) => x.id)).size, minGapMs: Math.round(Math.min(...r.slice(1).map((x, i) => x.t - r[i].t))) }; }); console.log("ids", JSON.stringify(res.ids));
	fs.writeFileSync(`${OUT}/spam.json`, JSON.stringify(res, null, 1));
} finally { await b.close(); }
