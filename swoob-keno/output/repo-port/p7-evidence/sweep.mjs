// node sweep.mjs <outDir> [w:h,...] : per viewport and state, screenshots + overlap / scroll / tap-target / input-font numbers
import { mkdirSync, writeFileSync } from "node:fs";
import { launch, open, pick, sleep } from "./lib.mjs";
const [outDir, list = "360:664,375:667,390:844,412:915,414:896,430:932,1440:900"] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const SHOTS = new Set(["360x664", "390x844", "430x932", "1440x900"]);
const GROUPS = {
	pennants: [".lkn-flag"], cells: ["#board .cell"], risk: ["#v2Risk"], chart: ["#v2Chart"], fire: ["#v2Fire"],
	fireRow: ["#v2Random", "#v2Clear"], betRow: ["#v2Auto", "#v2Bet", "#v2Turbo"], strip: ["#v2Strip"], plate: ["#v2Plate"], tags: ["#lknSafe", "#lknSeal"],
};
function measure(groups, state) {
	const vis = (e) => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && Number(cs.opacity) >= 0.05 && cs.display !== "none"; };
	const items = [];
	for (const [g, sels] of Object.entries(groups)) for (const s of sels) for (const e of document.querySelectorAll(s)) if (vis(e)) items.push({ g, s, r: e.getBoundingClientRect() });
	const sheet = ["#autoConfig", "#kenoBetCfg"].map((s) => document.querySelector(s)).find((e) => e && !e.hidden);
	const pairs = {}; let n = 0;
	for (let a = 0; a < items.length; a++) for (let b = a + 1; b < items.length; b++) {
		const A = items[a], B = items[b];
		if (A.g === B.g && A.g !== "fireRow" && A.g !== "betRow") continue;
		if ((A.g === "plate" && B.g === "tags") || (A.g === "tags" && B.g === "plate")) continue; // by design (p5d)
		const ox = Math.min(A.r.right, B.r.right) - Math.max(A.r.left, B.r.left), oy = Math.min(A.r.bottom, B.r.bottom) - Math.max(A.r.top, B.r.top);
		if (ox > 0.5 && oy > 0.5) { n++; pairs[`${A.s} x ${B.s}`] = Math.round(oy); }
	}
	// an open sheet may cover the board (like the shipped autoplay card) but never the header plate, FIRE or the controls under it
	let sheetHits = [];
	if (sheet) {
		const S = sheet.getBoundingClientRect();
		for (const it of items) if (["plate", "fire", "fireRow", "betRow", "strip"].includes(it.g)) {
			const ox = Math.min(S.right, it.r.right) - Math.max(S.left, it.r.left), oy = Math.min(S.bottom, it.r.bottom) - Math.max(S.top, it.r.top);
			if (ox > 0.5 && oy > 0.5) sheetHits.push(`${it.s}:${Math.round(oy)}`);
		}
		const isDesk = innerWidth >= 1024;
		if (isDesk) sheetHits = sheetHits.filter((h) => !h.startsWith("#v2Plate")); // desktop: the card floats right of centre, as the shipped autoplay card
	}
	const H = innerHeight, W = innerWidth;
	const outside = items.filter((it) => it.r.top < -1 || it.r.bottom > H + 1 || it.r.left < -1 || it.r.right > W + 1).map((it) => it.s);
	if (sheet) { const S = sheet.getBoundingClientRect(); if (S.top < -1 || S.bottom > H + 1 || S.left < -1 || S.right > W + 1) outside.push(`#${sheet.id}`); }
	// tap targets: effective hit box by elementFromPoint sampling (2 px grid) inside a padded search box
	const tapOf = (el) => {
		const r = el.getBoundingClientRect(); let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
		for (let y = r.top - 12; y <= r.bottom + 12; y += 2) for (let x = r.left - 12; x <= r.right + 12; x += 2) {
			const t = document.elementFromPoint(x, y); if (t && (t === el || el.contains(t))) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
		}
		return x1 < x0 ? [0, 0] : [Math.round(x1 - x0 + 2), Math.round(y1 - y0 + 2)];
	};
	const tapSel = state === "idle" ? ["#v2Auto", "#v2Dec", "#v2Inc", "#v2Bet .v2-bet-val", "#v2Turbo", "#v2Fire", "#v2Random", "#v2Clear"]
		: state === "auto" ? ["#kenoRoundsIn", "#lknAutoGo", "#lknAutoClose", "#autoConfig .lkn-chip"]
		: state === "bet" ? ["#kenoBetIn", "#kenoBetCfg .lkn-autogo", "#kenoBetCfg .lkn-autoclose"] : [];
	const small = [];
	for (const s of tapSel) for (const e of document.querySelectorAll(s)) { if (!vis(e)) continue; const [tw, th] = tapOf(e); if (tw < 44 || th < 44) small.push(`${s}${e.dataset.v != null ? `[${e.dataset.v}]` : ""}:${tw}x${th}`); }
	const inputs = [...document.querySelectorAll("#kenoBetIn, #kenoRoundsIn")].filter(vis).map((i) => { const r = i.getBoundingClientRect(); return { id: i.id, fontPx: parseFloat(getComputedStyle(i).fontSize), top: Math.round(r.top), bottom: Math.round(r.bottom), frameH: H, mode: i.inputMode }; });
	return { n, pairs, sheetHits, outside: [...new Set(outside)], hScroll: (() => { const se = document.scrollingElement; se.scrollLeft = 80; const m = se.scrollLeft; se.scrollLeft = 0; return m > 0; })(), bodyOverhangPx: Math.max(0, document.body.scrollWidth - W), small, inputs, W, H };
}
const b = await launch();
const res = {};
try {
	for (const wh of list.split(",")) {
		const [w, h] = wh.split(":").map(Number);
		const key = `${w}x${h}`;
		const { p, f, el } = await open(b, w, h);
		res[key] = {};
		await pick(f);
		await sleep(500);
		const pageScroll = () => p.evaluate(() => { const se = document.scrollingElement; const x = se.scrollLeft; se.scrollLeft = x + 80; const m = se.scrollLeft !== x; se.scrollLeft = x; return m; });
		const snap = async (state) => {
			await sleep(450);
			res[key][state] = { ...(await f.evaluate(measure, GROUPS, state)), pageHScroll: await pageScroll() };
			if (SHOTS.has(key)) await el.screenshot({ path: `${outDir}/${key}-${state}.png` });
		};
		await snap("idle");
		await f.evaluate(() => document.getElementById("v2Auto").click());
		await snap("auto");
		await f.evaluate(() => document.getElementById("lknAutoClose").click());
		await f.evaluate(() => document.querySelector("#v2Bet .v2-bet-val").click());
		await f.evaluate(() => { const i = document.getElementById("kenoBetIn"); i.value = "7.5"; });
		await snap("bet");
		await f.evaluate(() => document.querySelector("#kenoBetCfg .lkn-autoclose").click());
		// speed to Turbo, then autoplay 3 rounds with loss Off; capture mid-run
		await f.evaluate(() => { document.getElementById("v2Turbo").click(); const r = document.getElementById("autoRounds"); r.value = "10"; r.dispatchEvent(new Event("change", { bubbles: true })); const l = document.getElementById("autoLoss"); l.value = "off"; l.dispatchEvent(new Event("change", { bubbles: true })); document.getElementById("v2Fire").click(); });
		await sleep(900);
		await snap("autoTurbo");
		await f.evaluate(() => document.getElementById("v2Fire").click()); // STOP
		await f.waitForFunction(() => !document.documentElement.hasAttribute("data-lkn-auto") && document.documentElement.dataset.roundState !== "drawing", { timeout: 60000, polling: 100 });
		await sleep(800);
		// Instant: one round, capture right after the volley lands
		await f.evaluate(() => { document.getElementById("v2Turbo").click(); });
		await sleep(200);
		await f.evaluate(() => new Promise((r) => { addEventListener("swoob:ui", function h(e) { if (e.detail.type === "settle") { removeEventListener("swoob:ui", h); r(); } }); document.getElementById("v2Fire").click(); }));
		await snap("instant");
		res[key].pace = await f.evaluate(() => document.documentElement.dataset.kenoPace);
		await p.close();
		const bad = Object.entries(res[key]).filter(([, v]) => v && typeof v === "object" && (v.n || v.outside?.length || v.hScroll || v.pageHScroll || v.small?.length || v.sheetHits?.length || v.inputs?.some((i) => i.fontPx < 16)));
		console.log(key, bad.length ? `ISSUES ${JSON.stringify(Object.fromEntries(bad.map(([k, v]) => [k, { n: v.n, pairs: v.pairs, outside: v.outside, small: v.small, sheetHits: v.sheetHits, h: v.hScroll || v.pageHScroll }])))}` : "clean");
	}
} finally {
	writeFileSync(`${outDir}/sweep.json`, JSON.stringify(res, null, 1));
	await b.close();
}
