// Claim 6: inline bet field
import fs from "node:fs";
import { launch, open, pick, sleep, SIZES, OUT } from "./lib.mjs";
const only = process.env.SZ ? process.env.SZ.split(",") : null;
const b = await launch();
const all = {};
const LONG = "9".repeat(3000);
try {
	for (const [w, h] of SIZES) {
		if (only && !only.includes(`${w}x${h}`)) continue;
		const { p, f, el, errs } = await open(b, w, h);
		await pick(f);
		await sleep(300);
		const ladder = await f.evaluate(async () => (await import(new URL("js/round-host.js", document.baseURI).href)).WAGER_LADDER.map(String));
		await f.evaluate(() => { window.__w = { wager: null, sets: [], states: 0 }; addEventListener("swoob:ui", (e) => { if (e.detail?.type === "state") { window.__w.wager = e.detail.wager; window.__w.states++; } }); addEventListener("swoob:set-wager", (e) => window.__w.sets.push(String(e.detail?.micro))); });
		const fr = async () => el.boundingBox();
		const center = (sel) => f.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, sel);
		const click = async (sel) => { const [x, y] = await center(sel); const b0 = await fr(); await p.mouse.click(b0.x + x, b0.y + y); };
		const clickAt = async (x, y) => { const b0 = await fr(); await p.mouse.click(b0.x + x, b0.y + y); };
		const keysAll = async (t) => { await p.keyboard.down("Control"); await p.keyboard.press("a"); await p.keyboard.up("Control"); await p.keyboard.press("Backspace"); if (t) await p.keyboard.type(t); };
		const snap = () => f.evaluate(() => {
			const inp = document.getElementById("kenoBetIn"); const note = document.getElementById("kenoBetNote");
			const vis = (e) => e && !e.hidden && getComputedStyle(e).display !== "none" && e.getBoundingClientRect().width > 0;
			return { shown: document.getElementById("v2BetV").textContent, wager: window.__w.wager, sets: window.__w.sets.slice(), editing: vis(inp), focused: document.activeElement === inp, note: vis(note) ? note.textContent : "", value: inp.value, label: document.querySelector("#v2Bet .v2-bet-val").getAttribute("aria-label"), dis: document.querySelector("#v2Bet .v2-bet-val").getAttribute("aria-disabled") };
		});
		const openField = async () => { await click("#v2Bet .v2-bet-val"); await sleep(150); };
		const res = { ladder };
		// --- the same place + font
		res.idleGeo = await f.evaluate(() => { const bv = document.querySelector("#v2Bet .v2-bet-val"); const b = document.getElementById("v2BetV"); const r = (e) => { const x = e.getBoundingClientRect(); return [x.left, x.top, x.width, x.height].map((v) => +v.toFixed(1)); }; return { betVal: r(bv), b: r(b), bFont: getComputedStyle(b).fontSize }; });
		await openField();
		res.editGeo = await f.evaluate(() => { const inp = document.getElementById("kenoBetIn"); const bv = document.querySelector("#v2Bet .v2-bet-val"); const r = (e) => { const x = e.getBoundingClientRect(); return [x.left, x.top, x.width, x.height].map((v) => +v.toFixed(1)); }; const ir = inp.getBoundingClientRect(); const t = document.elementFromPoint(ir.left + ir.width / 2, ir.top + ir.height / 2); const bb = document.getElementById("v2BetV"); return { input: r(inp), betVal: r(bv), font: getComputedStyle(inp).fontSize, onTop: t === inp, focused: document.activeElement === inp, selected: inp.selectionStart === 0 && inp.selectionEnd === inp.value.length, value: inp.value, bShown: getComputedStyle(bb).visibility + "/" + getComputedStyle(bb).display + "/" + getComputedStyle(bb).opacity, inView: ir.top >= 0 && ir.bottom <= innerHeight && ir.left >= 0 && ir.right <= innerWidth, w: ir.width, h: ir.height, noteText: document.getElementById("kenoBetNote").textContent, inputMode: inp.inputMode, type: inp.type }; });
		{ const b0 = await fr(); const bb = res.editGeo.betVal; await p.screenshot({ path: `${OUT}/bet-${w}x${h}-1-editing.png`, clip: { x: b0.x + Math.max(0, bb[0] - 30), y: b0.y + bb[1] - 60, width: Math.min(w, bb[2] + 60), height: bb[3] + 80 } }); }
		await p.keyboard.press("Escape"); await sleep(150);
		// --- the typed inputs, committed with Enter
		const toMicro = (t) => { // independent re-implementation: plain decimal only, else null
			t = t.trim().replace(",", "."); const m = /^(\d{0,7})(?:\.(\d{0,6}))?$/.exec(t); if (!m || (!m[1] && !m[2])) return null; return BigInt(m[1] || "0") * 1000000n + BigInt((m[2] || "").padEnd(6, "0")); };
		const expectFor = (t, cur) => { const mic = toMicro(t); if (mic === null) return cur; const L = ladder.map(BigInt); const lo = L[0], hi = L[L.length - 1]; if (mic <= lo) return lo.toString(); if (mic >= hi) return hi.toString(); let s = lo; for (const r of L) if (r <= mic) s = r; return s.toString(); };
		const inputs = ["", "-5", "abc", "1e2", "1E2", "2,50", "0.55", "0.10", "0.1", "100", "100.00", "101", "9999999", "99999999", "0", "0.0000001", ".5", "5.", " 3 ", "1.2.3", "+5", "0x10", "٣", "5 5", "1_0", "Infinity", "NaN", "２", "0.30", "0.29", "7.5", "999999999999", "1e400", "--5", "5e-1", "<b>", "'; drop", "​5", "00000007"];
		res.typed = [];
		let cur = String(Math.round(parseFloat((await snap()).shown) * 1e6));
		for (const t of inputs) {
			await openField();
			await keysAll(t);
			const mid = await snap();
			await p.keyboard.press("Enter"); await sleep(120);
			const s = await snap();
			const exp = expectFor(t, cur);
			res.typed.push({ typed: t, expect: exp, wager: s.wager, shown: s.shown, onLadder: ladder.includes(String(s.wager)), ok: String(s.wager) === exp, editing: s.editing, note: s.note, sets: s.sets.length, valueInField: mid.value });
			cur = s.wager;
		}
		// very long pasted value bypassing maxLength
		for (const t of [LONG, "1".repeat(200) + ".5", "0." + "0".repeat(500) + "1"]) {
			await openField();
			await f.evaluate((v) => { const i = document.getElementById("kenoBetIn"); i.value = v; i.dispatchEvent(new Event("input", { bubbles: true })); }, t);
			await p.keyboard.press("Enter"); await sleep(120);
			const s = await snap(); const exp = expectFor(t, cur);
			res.typed.push({ typed: t.slice(0, 12) + "…(" + t.length + ")", expect: exp, wager: s.wager, shown: s.shown, onLadder: ladder.includes(String(s.wager)), ok: String(s.wager) === exp, editing: s.editing, note: s.note });
			cur = s.wager;
		}
		// --- commit paths
		res.paths = {};
		// reset to 1.00
		await openField(); await keysAll("1"); await p.keyboard.press("Enter"); await sleep(150);
		await openField(); await keysAll("2"); await p.keyboard.press("Tab"); await sleep(200); res.paths.blurTab = await snap();
		await openField(); await keysAll("5"); await clickAt(w / 2, 20); await sleep(200); res.paths.blurTap = await snap();
		await openField(); await keysAll("1"); await p.keyboard.press("Enter"); await sleep(150);
		await openField(); await keysAll("5"); await click("#v2Inc"); await sleep(250); res.paths.typed5ThenPlus = await snap();
		await openField(); await keysAll("5"); await click("#v2Dec"); await sleep(250); res.paths.typed5ThenMinus = await snap();
		await openField(); await keysAll("77"); const preEsc = await snap(); await p.keyboard.press("Escape"); await sleep(200); res.paths.escape77 = { pre: preEsc, post: await snap() };
		await openField(); await keysAll(""); await p.keyboard.press("Enter"); await sleep(200); res.paths.emptyEnter = await snap();
		// note durations
		await openField(); await keysAll("7"); await p.keyboard.press("Enter"); await sleep(200);
		const t0 = Date.now(); res.paths.noteAfter7 = await snap();
		await sleep(1800); res.paths.noteAt2000 = (await snap()).note; await sleep(900); res.paths.noteAt2900 = (await snap()).note;
		// --- note placement vs controls, for each note
		const geoNote = () => f.evaluate(() => {
			const note = document.getElementById("kenoBetNote"); const nb = note.getBoundingClientRect(); const shown = !note.hidden && nb.width > 0;
			const ov = (a, c) => Math.max(0, Math.min(a.right, c.right) - Math.max(a.left, c.left)) * Math.max(0, Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top));
			const gap = (a, c) => +Math.max(c.left - a.right, a.left - c.right, c.top - a.bottom, a.top - c.bottom).toFixed(1);
			const targets = { FIRE: "#v2Fire", AUTO: "#v2Auto", SPEED: ".keno-pace", BALANCE: "#v2Strip", DEC: "#v2Dec", INC: "#v2Inc", RANDOM: "#v2Random", CLEAR: "#v2Clear", CHARTPLATE: "#v2Chart", HEADPLATE: "#v2 .v2-plate" };
			const o = { shown, text: note.textContent, font: getComputedStyle(note).fontSize, pe: getComputedStyle(note).pointerEvents, box: [nb.left, nb.top, nb.right, nb.bottom].map((v) => +v.toFixed(1)), inView: nb.top >= 0 && nb.left >= 0 && nb.right <= innerWidth && nb.bottom <= innerHeight, vs: {} };
			for (const [k, s] of Object.entries(targets)) { let e = document.querySelector(s); if (k === "SPEED" && e) e = e.closest("button"); if (!e) { o.vs[k] = null; continue; } const r = e.getBoundingClientRect(); o.vs[k] = { gap: gap(nb, r), overlapPx2: +ov(nb, r).toFixed(1) }; }
			// text-level: line rects of chart text vs note
			const ch = document.getElementById("v2Chart"); if (ch) { const rg = document.createRange(); rg.selectNodeContents(ch); const tr = [...rg.getClientRects()].filter((x) => x.width > 1); o.chartTextGap = tr.length ? Math.min(...tr.map((t) => gap(nb, t))) : null; }
			// does a tap on a control's centre still reach it (hit test centre + 4 points inside)?
			o.hit = {};
			for (const k of ["FIRE", "AUTO", "SPEED", "DEC", "INC"]) { let e = document.querySelector(targets[k]); if (k === "SPEED") e = e.closest("button"); const r = e.getBoundingClientRect(); const pts = [[.5, .5], [.2, .5], [.8, .5], [.5, .2], [.5, .8]]; o.hit[k] = pts.filter(([a, c]) => { const t = document.elementFromPoint(r.left + r.width * a, r.top + r.height * c); return t === e || e.contains(t); }).length + "/5"; }
			return o;
		});
		res.notes = {};
		const noteCase = async (name, t, key) => { await openField(); if (name === "range") { res.notes[name] = await geoNote(); await p.keyboard.press("Escape"); await sleep(100); return; } await keysAll(t); await p.keyboard.press("Enter"); await sleep(150); res.notes[name] = await geoNote(); const b0 = await fr(); await p.screenshot({ path: `${OUT}/bet-${w}x${h}-note-${name}.png`, clip: { x: b0.x, y: b0.y + (h > 400 ? h - 260 : 0), width: w, height: h > 400 ? 260 : h } }); await sleep(2600); };
		await noteCase("range"); await noteCase("down", "7"); await noteCase("min", "0.01"); await noteCase("max", "5000"); await noteCase("invalid", "abc");
		// --- shorter viewport (on-screen keyboard)
		const vp = p.viewport();
		await openField();
		await p.setViewport({ ...vp, height: vp.height - 300 }); await sleep(900);
		res.kbd = await f.evaluate(() => { const inp = document.getElementById("kenoBetIn"); const r = inp.getBoundingClientRect(); const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return { innerHeight, editing: !inp.hidden, inputBox: [r.left, r.top, r.right, r.bottom].map((v) => +v.toFixed(1)), inView: r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth, onTop: t === inp, focused: document.activeElement === inp }; });
		res.kbdNote = await geoNote();
		{ const b0 = await fr(); await p.screenshot({ path: `${OUT}/bet-${w}x${h}-kbd.png`, clip: { x: b0.x, y: b0.y, width: w, height: vp.height - 300 - (w < 1024 ? 40 : 0) } }).catch((e) => console.log("shot err", e.message)); }
		await p.keyboard.press("Escape"); await p.setViewport(vp); await sleep(700);
		// --- locks
		res.locks = {};
		await openField(); await keysAll("20"); const before = (await snap()).wager;
		await f.evaluate(() => document.getElementById("v2Fire").click()); await sleep(250);
		const afterStart = await snap();
		await click("#v2Bet .v2-bet-val"); await sleep(150);
		const during = await snap();
		res.locks.roundOpenField = { before, afterStart: afterStart.wager, editingAfterStart: afterStart.editing, noteAfterStart: afterStart.note, opensDuringRound: during.editing, wagerDuring: during.wager, dis: during.dis };
		await f.waitForFunction(() => document.documentElement.dataset.roundState === "idle", { timeout: 60000 }).catch(() => {});
		await sleep(1500);
		res.errs = errs;
		all[`${w}x${h}`] = res;
		console.log("done", w, h);
		await p.close();
	}
} finally { await b.close(); }
fs.writeFileSync(process.env.OUTFILE || `${OUT}/d-bet.json`, JSON.stringify(all, null, 1));
