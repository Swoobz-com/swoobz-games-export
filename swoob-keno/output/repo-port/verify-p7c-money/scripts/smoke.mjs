import { launch, openGame, hostLog, rec, state, pick, fire, sleep, EVID } from "./lib.mjs";
const browser = await launch();
try {
	const { page, frame, errors } = await openGame(browser, "seed=1&lat=20");
	console.log("state0", JSON.stringify(await state(frame)));
	console.log("ids", JSON.stringify(await frame.evaluate(() => ({ betVal: !!document.querySelector("#v2Bet .v2-bet-val"), betIn: !!document.getElementById("kenoBetIn"), roundsIn: !!document.getElementById("kenoRoundsIn"), lossOpts: [...document.getElementById("autoLoss").options].map((o) => o.value + (o.selected ? "*" : "")), look: document.documentElement.dataset.look, v2Fire: !!document.getElementById("v2Fire"), playDisabled: document.getElementById("play").disabled, turboVisible: getComputedStyle(document.getElementById("turbo")).display, cad: ["--round-floor-ms", "--autoplay-gap-ms"].map((p) => getComputedStyle(document.documentElement).getPropertyValue(p)) }))));
	await pick(frame, 3);
	console.log("state1", JSON.stringify(await state(frame)));
	console.log("fire", await fire(frame));
	await sleep(9000);
	console.log("state2", JSON.stringify(await state(frame)));
	console.log("host", JSON.stringify(await hostLog(page)));
	console.log("rec", JSON.stringify(await rec(frame)));
	console.log("errors", JSON.stringify(errors.slice(0, 10)));
	await page.screenshot({ path: `${EVID}/smoke.png` });
} finally { await browser.close(); }
