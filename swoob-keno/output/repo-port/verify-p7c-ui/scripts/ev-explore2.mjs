import { launch, open, pick, chip, sleep } from "./lib.mjs";
const b = await launch();
try {
	const { p, f, el, errs } = await open(b, 390, 844);
	await pick(f);
	await f.evaluate(() => { window.__ev = []; const t0 = performance.now(); addEventListener("swoob:ui", (e) => window.__ev.push([Math.round(performance.now() - t0), e.detail?.type, e.detail?.phase ?? "", JSON.stringify(e.detail).slice(0, 260)])); });
	// pace to instant
	await f.evaluate(() => document.querySelector(".keno-pace").closest("button").click());
	await f.evaluate(() => document.querySelector(".keno-pace").closest("button").click());
	await f.evaluate(() => document.getElementById("auto").click()); await sleep(400);
	await chip(f, "autoRounds", "10"); await sleep(200);
	await f.evaluate(() => document.getElementById("lknAutoGo").click());
	await sleep(9000);
	const ev = await f.evaluate(() => window.__ev);
	const kinds = {}; for (const e of ev) kinds[e[1]] = (kinds[e[1]] || 0) + 1;
	console.log(JSON.stringify(kinds));
	console.log(ev.filter((e) => ["round-start","settle","count-end","rearm"].includes(e[1]) || (e[1]==="state" && e[0]<900)).slice(0, 24).map((e) => e.join("|")).join("\n"));
	console.log(await f.evaluate(() => JSON.stringify(Object.keys(window).filter((k) => /lkn|keno|__/i.test(k)))));
	console.log(errs);
} finally { await b.close(); }

