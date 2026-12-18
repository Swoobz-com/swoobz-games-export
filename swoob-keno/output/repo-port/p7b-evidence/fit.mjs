import { launch, open, pick, sleep } from "./lib.mjs";
// usage: node fit.mjs <tag>   -> measures the auto card at 4 sizes, with and without the note; screenshots to shots/
const tag = process.argv[2] || "now";
const SIZES = [[360, 664], [375, 667], [390, 844], [1440, 900]];
const CASES = [["nonote", "25"], ["note", "999"]];
const b = await launch();
const res = [];
for (const [w, h] of SIZES) {
	for (const [name, typed] of CASES) {
		const { p, f, el } = await open(b, w, h);
		await pick(f);
		await f.evaluate(() => document.getElementById("auto").click());
		await sleep(500);
		await f.focus("#kenoRoundsIn");
		await p.keyboard.type(typed);
		await sleep(400);
		const r = await f.evaluate(() => {
			const c = document.getElementById("autoConfig");
			const rc = (e) => { const r = e.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), b: Math.round(r.bottom) }; };
			const body = c.querySelector(".lkn-autobody");
			const note = document.getElementById("kenoRoundsNote");
			const chk = c.querySelector("label.check");
			const noteR = rc(note), chkR = rc(chk);
			const overlap = note.textContent && noteR.h > 0 && !(noteR.b <= chkR.y || chkR.b <= noteR.y) ;
			const hintEl = document.getElementById("lknAutoHint");
			const inter = (a, b) => !(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y);
			const hintR = rc(hintEl);
			const fieldParts = [".keno-note", ".keno-input", ".keno-field-u", ".lkn-chips-t"].map((s) => [s, c.querySelector(".keno-roundsrow " + s)]).filter(([, e]) => e && e.getBoundingClientRect().height > 0);
			const textBoxes = (e) => { const g = document.createRange(); g.selectNodeContents(e); return [...g.getClientRects()].map((q) => ({ x: q.x, y: q.y, w: q.width, h: q.height })); };
			const hintTextBoxes = textBoxes(hintEl);
			const hintHits = fieldParts.filter(([s, e]) => (s === ".keno-input" ? [rc(e)] : textBoxes(e)).some((b2) => hintTextBoxes.some((b1) => inter(b1, b2)))).map(([s]) => s);
			const kids = [...body.children].filter((e) => e.getBoundingClientRect().height > 0);
			const items = [...c.querySelectorAll("button,input,label.check")].filter((e) => e.getBoundingClientRect().height > 0).map((e) => ({ t: (e.id || e.className || e.tagName).toString().slice(0, 24), h: Math.round(e.getBoundingClientRect().height), w: Math.round(e.getBoundingClientRect().width) }));
			const maxH = parseFloat(c.style.getPropertyValue("--lkn-auto-h")) || null;
			c.style.setProperty("min-height", "0", "important");
			const naturalH = Math.round(c.getBoundingClientRect().height);
			const naturalScroll = body.scrollHeight - body.clientHeight;
			c.style.removeProperty("min-height");
			return {
				maxH, naturalH, naturalScroll, slack: maxH ? Math.round(maxH - naturalH) : null,
				hintHits, hintText: hintEl.textContent, vh: innerHeight, card: rc(c), bodySH: body.scrollHeight, bodyCH: body.clientHeight, bodyScrolls: body.scrollHeight - body.clientHeight > 1,
				cardScrolls: c.scrollHeight - c.clientHeight > 1, noteTxt: note.textContent, noteR, chkR, overlap,
				lastKidBottom: Math.max(...kids.map((e) => rc(e).b)), bodyBottom: rc(body).b,
				go: document.getElementById("lknAutoGo").textContent, goDisabled: document.getElementById("lknAutoGo").getAttribute("aria-disabled"),
				small: items.filter((i) => i.h < 44).map((i) => i.t + ":" + i.h),
				hscroll: document.documentElement.scrollWidth > innerWidth,
				inputFont: getComputedStyle(document.getElementById("kenoRoundsIn")).fontSize,
			};
		});
		r.size = `${w}x${h}`; r.case = name;
		res.push(r);
		
		await el.screenshot({ path: `shots/${tag}-auto-${w}x${h}-${name}.png` });
		await p.close();
	}
}
await b.close();
for (const r of res) {
	console.log(r.size, r.case, "card", JSON.stringify(r.card), "natural", r.naturalH, "max", r.maxH, "slack", r.slack, "natScroll", r.naturalScroll, "bodyScrolls", r.bodyScrolls, `(${r.bodySH}/${r.bodyCH})`, "cardScrolls", r.cardScrolls, "overlap", r.overlap, "hintHits", JSON.stringify(r.hintHits), "small", r.small.join(","), "go", JSON.stringify(r.go), "hscroll", r.hscroll, "font", r.inputFont);
}
