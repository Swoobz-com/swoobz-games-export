import { launch, open, pick, sleep } from "./lib.mjs";
const [w, h] = process.argv.slice(2);
const b = await launch();
const { p, f } = await open(b, +w || 390, +h || 844);
const r = await f.evaluate(() => {
	const all = [...document.querySelectorAll("[title]")].filter((e) => /urbo|peed/i.test(e.title + e.id + e.className));
	return all.map((e) => ({
		tag: e.tagName, id: e.id, title: e.title, al: e.getAttribute("aria-label"), disp: getComputedStyle(e).display, vis: getComputedStyle(e).visibility,
		rect: JSON.stringify(e.getBoundingClientRect()), hiddenAttr: e.hidden, ariaHidden: e.closest("[aria-hidden=true]")?.id || null,
	}));
});
console.log(JSON.stringify(r, null, 1));
await b.close();
