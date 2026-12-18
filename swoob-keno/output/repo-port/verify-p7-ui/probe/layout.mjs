// node layout.mjs W H : states idle / autoOpen / autoTyped / bet+keyboard / autoRunning turbo / instant result
import { writeFileSync } from "node:fs";
import { launch, open, pick, sleep } from "./lib.mjs";
import { AUDIT } from "./audit.mjs";
const [w, h] = process.argv.slice(2).map(Number);
const key = w + "x" + h, R = { key, states: {} };
const b = await launch();
const { p, f, el } = await open(b, w, h);
const rec = async (name) => {
	await sleep(350);
	const a = await f.evaluate(AUDIT);
	a.pageHOver = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
	R.states[name] = a;
	await p.screenshot({ path: "../shots/L-" + key + "-" + name + ".png" });
	if (name.indexOf("Keyboard") < 0) { const fb = await (await f.$("#v2Fire")).boundingBox(); const vh = await p.evaluate(() => innerHeight); const dy = Math.max(0, Math.round(fb.y + fb.height + 20 - (vh - 66))); await p.evaluate((d) => scrollTo(0, d), dy); await sleep(350); await p.screenshot({ path: "../shots/L-" + key + "-" + name + "-console.png" }); await p.evaluate(() => scrollTo(0, 0)); await sleep(250); }
};
const click = (sel) => f.evaluate((s) => document.querySelector(s).click(), sel);
const idleWait = () => f.waitForFunction(() => document.documentElement.dataset.roundState !== "drawing" && !document.documentElement.hasAttribute("data-lkn-auto"), { timeout: 120000, polling: 100 });
try {
	await pick(f); await rec("idle");
	await click("#auto"); await sleep(500); await rec("autoOpen");
	await f.focus("#kenoRoundsIn"); await p.keyboard.type("999"); await rec("autoTyped999");
	R.typed999 = await f.evaluate(() => [document.getElementById("kenoRoundsIn").value, document.getElementById("autoRounds").value, document.getElementById("kenoRoundsNote").textContent]);
	await f.evaluate(() => document.activeElement.blur());
	await click("#autoConfig .lkn-autoclose"); await sleep(500);
	await click("#v2Bet .v2-bet-val"); await sleep(500); await rec("betOpen");
	R.betFocus = await f.evaluate(() => [document.activeElement.id, getComputedStyle(document.activeElement).fontSize]);
	await writeFileSync("../logs/layout-" + key + "-partial.json", JSON.stringify(R));
} catch (e) { R.err = String(e); }
const geom = async () => {
	const bb = await (await f.$("#kenoBetIn")).boundingBox();
	const sb = await (await f.$("#kenoBetCfg")).boundingBox();
	const vh = await p.evaluate(() => innerHeight);
	const cx = bb.x + bb.width / 2, cy = bb.y + bb.height / 2;
	const top = await p.evaluate((x, y) => { const e = document.elementFromPoint(x, y); return e ? e.tagName + "." + String(e.className).slice(0, 40) : null; }, cx, cy);
	const inn = await f.evaluate((x, y) => { const e = document.elementFromPoint(x, y - 0); return e ? e.id || e.tagName : null; }, cx, cy - (await el.boundingBox()).y);
	return { vh, input: [bb.x, bb.y, bb.width, bb.height].map(Math.round), sheet: [sb.x, sb.y, sb.width, sb.height].map(Math.round), topHit: top, innerHit: inn, scrollY: await p.evaluate(() => scrollY) };
};
R.betNoKb = await geom();
R.kb = {};
for (const kb of [300, 340]) {
	await p.setViewport({ width: w, height: h - kb, deviceScaleFactor: w < 1024 ? 2 : 1, isMobile: w < 1024, hasTouch: w < 1024 });
	await sleep(700);
	await f.evaluate(() => document.getElementById("kenoBetIn").focus());
	await sleep(500);
	R.kb[kb] = await geom();
	if (kb === 300) await rec("betKeyboard300");
	await p.setViewport({ width: w, height: h, deviceScaleFactor: w < 1024 ? 2 : 1, isMobile: w < 1024, hasTouch: w < 1024 });
	await sleep(500);
}
await click("#kenoBetCfg .lkn-autoclose"); await sleep(400);
const chip = (g, v) => click('.lkn-chips[data-for="' + g + '"] [data-v="' + v + '"]');
const pace = () => f.evaluate(() => [document.documentElement.dataset.kenoPace, document.documentElement.dataset.kenoPaceNext, document.getElementById("v2Turbo").innerText.replace(/\n/g, " ")]);
try {
	await click("#v2Turbo"); R.paceTurbo = await pace();
	await click("#auto"); await sleep(400); await chip("autoRounds", "10"); await chip("autoLoss", "off"); await sleep(300);
	await rec("autoReadyOffLoss");
	R.goLabel = await f.evaluate(() => [document.getElementById("lknAutoGo").innerText, document.getElementById("lknAutoHint").innerText]);
	await click("#lknAutoGo"); await sleep(1400);
	await rec("autoRunningTurbo_a");
	R.autoLabel = await f.evaluate(() => [document.getElementById("v2Auto").innerText, document.getElementById("v2Fire").innerText.replace(/\n/g, " ")]);
} catch (e) { R.err2 = String(e); }
try {
	await f.waitForFunction(() => document.documentElement.dataset.roundState === "idle" && document.documentElement.hasAttribute("data-lkn-auto"), { timeout: 60000, polling: 100 }).catch(() => {});
	await sleep(600); await rec("autoRunningTurbo_b");
	await click("#v2Fire"); await sleep(800);
	await idleWait(); R.stopped = await f.evaluate(() => document.getElementById("status").textContent);
	await click("#v2Turbo"); R.paceInstant = await pace();
	await click("#v2Fire"); await sleep(2600); await idleWait(); await sleep(900);
	await rec("instantResult");
} catch (e) { R.err3 = String(e); }
R.errs = p.__errs;
writeFileSync("../logs/layout-" + key + ".json", JSON.stringify(R, null, 1));
await b.close();
console.log("done", key, R.err || "", R.err2 || "", R.err3 || "");
