import { launch, open, pick, sleep } from "./lib.mjs";
// node replay.mjs <tag> : replays items 2 to 7 at the 4 sizes.
const tag = process.argv[2] || "now";
const SIZES = [[360, 664], [375, 667], [390, 844], [1440, 900]];
const b = await launch();
const out = [];
const state = (f) => f.evaluate(() => {
	const sel = document.getElementById("autoRounds");
	const go = document.getElementById("lknAutoGo");
	return {
		input: document.getElementById("kenoRoundsIn").value,
		note: document.getElementById("kenoRoundsNote").textContent,
		select: sel.value,
		go: go.textContent,
		goDisabled: go.getAttribute("aria-disabled"),
		hint: document.getElementById("lknAutoHint").textContent,
		checked: [...document.querySelectorAll('.lkn-chips[data-for="autoRounds"] .lkn-chip[aria-checked="true"]')].map((x) => x.textContent).join(","),
	};
});
for (const [w, h] of SIZES) {
	const { p, f } = await open(b, w, h);
	await pick(f);
	await f.evaluate(() => document.getElementById("auto").click());
	await sleep(500);
	const r = { size: `${w}x${h}` };
	const type = async (s) => { await f.focus("#kenoRoundsIn"); await p.keyboard.type(s); await sleep(250); };
	const clearField = async () => { await f.focus("#kenoRoundsIn"); for (let i = 0; i < 8; i++) await p.keyboard.press("Backspace"); await sleep(250); };
	// loss limit Off so Go can be enabled
	await f.evaluate(() => [...document.querySelectorAll('.lkn-chips[data-for="autoLoss"] .lkn-chip')].find((x) => x.dataset.v === "off")?.click());
	await sleep(200);
	// 2: typed 1000 and 5000
	await type("1000"); r.t1000 = await state(f);
	await clearField(); await type("5000"); r.t5000 = await state(f);
	await clearField(); await type("123456"); r.t123456 = await state(f);
	// 3: Go label after clearing / typing 0
	await clearField(); await type("5"); r.t5 = await state(f);
	await clearField(); r.cleared = await state(f);
	await type("5"); await type("0"); r.t50 = await state(f);   // "50" is a preset
	await clearField(); await type("0"); r.t0 = await state(f);
	await clearField(); await type("7"); r.t7 = await state(f);
	await type("0"); r.t70 = await state(f);
	await clearField(); await type("0"); r.t0b = await state(f);
	// 4: singular
	await clearField(); await type("1"); r.t1 = await state(f);
	await f.evaluate(() => document.activeElement?.blur());
	await sleep(150);
	await f.evaluate(() => document.getElementById("autoConfig").scrollIntoView?.());
	out.push(r);
	console.log(JSON.stringify(r));
	await p.close();
}
await b.close();
