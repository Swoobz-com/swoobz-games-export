import { launch, open, pick, sleep } from "./lib.mjs";
const [w, h, typed] = process.argv.slice(2);
const b = await launch();
const { p, f } = await open(b, +w, +h);
await pick(f);
await f.evaluate(() => document.getElementById("auto").click());
await sleep(500);
if (typed) {
	await f.focus("#kenoRoundsIn");
	await p.keyboard.type(typed);
	await sleep(400);
}
const r = await f.evaluate(() => {
	const c = document.getElementById("autoConfig");
	const rect = (e) => {
		const r = e.getBoundingClientRect();
		return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)];
	};
	const out = { card: rect(c), vh: innerHeight };
	const body = c.querySelector(".lkn-autobody");
	out.body = { rect: rect(body), sh: body.scrollHeight, ch: body.clientHeight, cs: getComputedStyle(body).overflowY };
	out.cardScroll = { sh: c.scrollHeight, ch: c.clientHeight, ov: getComputedStyle(c).overflowY };
	out.kids = [...c.children].map((e) => e.tagName + "." + e.className + " " + JSON.stringify(rect(e)));
	out.bodyKids = [...body.children].map(
		(e) => e.tagName + "." + e.className + (e.id ? "#" + e.id : "") + " " + JSON.stringify(rect(e)) + " " + (e.textContent || "").slice(0, 40),
	);
	const t = document.getElementById("v2Turbo");
	out.turbo = { title: t.title, al: t.getAttribute("aria-label"), html: t.innerHTML };
	return out;
});
console.log(JSON.stringify(r, null, 1));
await b.close();
