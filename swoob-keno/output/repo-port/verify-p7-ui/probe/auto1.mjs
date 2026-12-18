// auto edge cases at 390x844: unset loss refuses, typed 1, typed 7 counts down and ends, loss Off vs 1 BET
import { writeFileSync } from "node:fs";
import { launch, open, pick, sleep } from "./lib.mjs";
import { REC } from "./rec.mjs";
const b = await launch();
const { p, f } = await open(b, 390, 844);
await pick(f); await f.evaluate(REC);
const R = {};
const click = (s) => f.evaluate((q) => document.querySelector(q).click(), s);
const txt = (s) => f.evaluate((q) => { const e = document.querySelector(q); return e ? e.innerText.replace(/\s+/g, " ").trim() : null; }, s);
const done = () => f.waitForFunction(() => !document.documentElement.hasAttribute("data-lkn-auto") && document.documentElement.dataset.roundState !== "drawing", { timeout: 240000, polling: 150 });
const chip = (g, v) => click('.lkn-chips[data-for="' + g + '"] [data-v="' + v + '"]');
const nRounds = () => f.evaluate(() => window.__w.rounds.length);
const typeRounds = async (v) => {
	await f.focus("#kenoRoundsIn");
	await f.evaluate(() => { const i = document.getElementById("kenoRoundsIn"); i.value = ""; i.dispatchEvent(new Event("input", { bubbles: true })); });
	await p.keyboard.type(v); await f.evaluate(() => document.activeElement.blur());
};
await click("#v2Turbo"); await click("#v2Turbo"); await sleep(300);
R.pace = await f.evaluate(() => document.documentElement.dataset.kenoPace);
const st = async () => ({ rounds: await nRounds(), auto: await f.evaluate(() => document.documentElement.hasAttribute("data-lkn-auto")), cardOpen: await f.evaluate(() => !document.getElementById("autoConfig").hidden), status: await txt("#status"), line: await txt("#v2Line") });
await click("#auto"); await sleep(400); await chip("autoRounds", "10");
R.s1pre = { go: await txt("#lknAutoGo"), hint: await txt("#lknAutoHint"), aria: await f.evaluate(() => document.getElementById("lknAutoGo").getAttribute("aria-disabled")) };
await click("#lknAutoGo"); await sleep(500); R.s1go = await st();
await click("#lknAutoClose"); await sleep(400); await click("#v2Fire"); await sleep(800); R.s1fire = await st();
console.log("S1", JSON.stringify(R.s1pre), JSON.stringify(R.s1go), JSON.stringify(R.s1fire));
const runAuto = async (rt, lv, tag) => {
	const n0 = await nRounds();
	if (!(await f.evaluate(() => !document.getElementById("autoConfig").hidden))) { await click("#auto"); await sleep(400); }
	await typeRounds(rt); await chip("autoLoss", lv); await sleep(250);
	const pre = { go: await txt("#lknAutoGo"), hint: await txt("#lknAutoHint") };
	await click("#lknAutoGo"); await sleep(600); await done(); await sleep(900);
	const left = await f.evaluate((n) => window.__w.rounds.slice(n).map((r) => r.left), n0);
	R[tag] = { pre, played: (await nRounds()) - n0, left, status: await txt("#status"), auto: await txt("#v2Auto"), fire: await txt("#v2Fire") };
	console.log(tag, JSON.stringify(R[tag]));
};
await runAuto("1", "off", "typed1");
await runAuto("7", "off", "typed7");
await runAuto("12", "1", "loss1bet");
await runAuto("12", "off", "lossOff12");
R.errs = p.__errs;
writeFileSync("../logs/auto1.json", JSON.stringify(R, null, 1));
await b.close();
