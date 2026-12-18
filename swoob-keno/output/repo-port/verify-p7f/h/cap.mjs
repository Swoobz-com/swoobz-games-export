// Item 1 on the built page: typed counts, presets, injected select value; a full injected-5000 run counted at the host.
import fs from "node:fs";
import { launch, open, pick, sleep, OUT } from "./lib.mjs";
const b = await launch(); const res = {};
try {
	const { p, f, errs } = await open(b, 390, 844, () => { try { localStorage.clear(); } catch {} });
	await f.evaluate(() => { const S = (window.__R = { auto: false, planned: null }); addEventListener("swoob:ui", (e) => { const d = e.detail || {}; if (d.type === "state") { S.auto = !!d.auto; S.planned = d.autoPlanned; } }); });
	await pick(f);
	for (let i = 0; i < 2; i++) { await f.evaluate(() => document.querySelector(".keno-pace").closest("button").click()); await sleep(300); }
	const rounds = () => p.evaluate(() => window.__H.rounds.length);
	const cardOpen = async () => { await f.evaluate(() => { const c = document.getElementById("autoConfig"); if (c.hidden) document.getElementById("auto").click(); }); await sleep(400); };
	await cardOpen();
	res.presets = await f.evaluate(() => ({ options: [...document.getElementById("autoRounds").options].map((o) => o.value), chips: [...document.querySelectorAll('.lkn-chips[data-for="autoRounds"] .lkn-chip')].map((c) => c.dataset.v) }));
	res.typed = [];
	for (const v of ["5000", "500", "101", "100", "0100", "99", "1", "0", "000", "1e3", "-5", "99999999"]) {
		res.typed.push(await f.evaluate((v) => { const i = document.getElementById("kenoRoundsIn"); i.value = v; i.dispatchEvent(new Event("input", { bubbles: true })); return { typed: v, field: i.value, select: document.getElementById("autoRounds").value, note: document.getElementById("kenoRoundsNote").textContent, start: document.getElementById("lknAutoGo").textContent, maxlen: i.maxLength }; }, v));
	}
	console.log(JSON.stringify(res.presets)); for (const t of res.typed) console.log(JSON.stringify(t));
	// typed 500 -> start for real, read the planned count, stop after a moment
	await f.evaluate(() => { const i = document.getElementById("kenoRoundsIn"); i.value = "500"; i.dispatchEvent(new Event("input", { bubbles: true })); }); await sleep(200);
	await f.evaluate(() => document.getElementById("lknAutoGo").click()); await sleep(2500);
	res.typed500 = await f.evaluate(() => ({ planned: window.__R.planned, auto: window.__R.auto, autoLabel: document.getElementById("auto").textContent, playLabel: document.getElementById("play").textContent })); console.log("typed500 run", JSON.stringify(res.typed500));
	await f.evaluate(() => document.getElementById("v2Fire").click()); await sleep(2500);
	console.log("stopped:", await f.evaluate(() => document.getElementById("status")?.textContent.slice(0, 70)));
	// injected select value 5000 -> full run, rounds counted at the host
	await cardOpen();
	await f.evaluate(() => { const s = document.getElementById("autoRounds"); const o = document.createElement("option"); o.value = "5000"; o.textContent = "5000"; s.append(o); s.value = "5000"; s.dispatchEvent(new Event("change", { bubbles: true })); }); await sleep(250);
	res.injectLabel = await f.evaluate(() => ({ auto: document.getElementById("auto").textContent, go: document.getElementById("lknAutoGo").textContent, sel: document.getElementById("autoRounds").value }));
	const r0 = await rounds(); const t0 = Date.now();
	await f.evaluate(() => document.getElementById("lknAutoGo").click()); await sleep(2500);
	res.injectRun = { plannedSeen: await f.evaluate(() => window.__R.planned) };
	let last = -1, since = Date.now();
	while (Date.now() - t0 < 300000) { const n = await rounds(); const a = await f.evaluate(() => window.__R.auto); if (n !== last) { last = n; since = Date.now(); } else if (!a && Date.now() - since > 2500) break; await sleep(250); }
	res.injectRun.roundsAtHost = (await rounds()) - r0; res.injectRun.seconds = Math.round((Date.now() - t0) / 1000);
	res.injectRun.status = await f.evaluate(() => document.getElementById("status")?.textContent.slice(0, 80));
	console.log("inject5000 run", JSON.stringify(res.injectRun), JSON.stringify(res.injectLabel));
	res.errs = errs; res.diag = await p.evaluate(() => window.__H.diag);
	fs.writeFileSync(`${OUT}/cap-browser.json`, JSON.stringify(res, null, 1));
} finally { await b.close(); }
