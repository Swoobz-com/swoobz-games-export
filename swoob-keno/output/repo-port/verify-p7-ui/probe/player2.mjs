// node player2.mjs W H : typed bet + typed rounds with real touch taps and keyboard
import { writeFileSync } from "node:fs";
import { launch, open, pick, sleep } from "./lib.mjs";
import { mk } from "./hp.mjs";
const [w, h] = process.argv.slice(2).map(Number), key = w + "x" + h, R = { key, bet: [], rounds: [] };
const b = await launch();
const { p, f } = await open(b, w, h);
const T = mk(p, f, w);
await pick(f);
const shot = (n) => p.screenshot({ path: "../shots/P2-" + key + "-" + n + ".png" });
const g = (x) => f.evaluate((q) => (document.getElementById(q) || {}).innerText, x);
const betSt = async () => { const o = await f.evaluate(() => { const s = document.getElementById("kenoBetCfg"), i = document.getElementById("kenoBetIn"), a = document.activeElement; const cs = i ? getComputedStyle(i) : null; return { sheetOpen: !!s && !s.hidden, val: i && i.value, active: a && (a.id || a.className), fs: cs && cs.fontSize, ring: cs && cs.boxShadow }; }); o.v = await g("v2BetV"); o.note = await g("kenoBetNote"); o.range = await g("kenoBetRange"); return o; };
const typeBet = async (txt) => {
	if (!(await betSt()).sheetOpen) { await T.tapSel(".v2-bet-val"); await sleep(300); }
	await f.focus("#kenoBetIn"); await p.keyboard.down("Control"); await p.keyboard.press("KeyA"); await p.keyboard.up("Control"); await p.keyboard.press("Backspace");
	await p.keyboard.type(txt); const typed = await f.evaluate(() => document.getElementById("kenoBetIn").value);
	await T.tapSel("#kenoBetCfg .lkn-autogo"); await sleep(250); const r = await betSt(); r.fieldBefore = typed; return r;
};
R.start = await betSt();
await T.tapSel(".v2-bet-val"); await sleep(350);
R.open = await betSt(); await shot("bet-open");
for (const t of ["7", "0.01", "1000", "abc", "2,5", "2.5", "1e3", "-3", "0", " 5 ", "0.1", "99999999"]) R.bet.push({ typed: t, ...(await typeBet(t)) });
await shot("bet-after-typed");
const r5 = await typeBet("5"); R.bet.push({ typed: "5 (exact, tap Set bet)", ...r5 });
R.afterClose = await betSt(); await shot("bet-closed-by-set");
// Enter commits and returns focus to BET (keyboard close); Escape; Close tap
await T.tapSel(".v2-bet-val"); await sleep(300);
await p.keyboard.down("Control"); await p.keyboard.press("KeyA"); await p.keyboard.up("Control"); await p.keyboard.type("2"); await p.keyboard.press("Enter"); await sleep(300);
R.enter = await betSt();
R.enterFocus = await f.evaluate(() => { const e = document.activeElement; return [e.className, getComputedStyle(e).outlineStyle, getComputedStyle(e).outlineColor, e.matches(":focus-visible")]; });
await T.tapSel(".v2-bet-val"); await sleep(300); await p.keyboard.press("Escape"); await sleep(300);
R.escape = await betSt();
await T.tapSel(".v2-bet-val"); await sleep(300); await T.tapSel("#kenoBetCfg .lkn-autoclose"); await sleep(300);
R.closeTap = await betSt();
R.closeTapFocus = await f.evaluate(() => { const e = document.activeElement; return [e.id || e.className, e.matches(":focus-visible")]; });
await T.tapSel(".v2-bet-val"); await sleep(300); R.beforeFire = await betSt();
await f.evaluate(() => document.getElementById("v2Fire").click()); await sleep(500);
R.afterFire = await betSt();
R.betDuring = await f.evaluate(() => document.querySelector(".v2-bet-val").getAttribute("aria-disabled"));
await f.waitForFunction(() => document.documentElement.dataset.roundState !== "drawing", { timeout: 60000, polling: 100 }); await sleep(2500);
// typed rounds
await T.tapSel("#v2Auto"); await sleep(500);
await T.tapSel('.lkn-chips[data-for="autoLoss"] [data-v="off"]'); await sleep(200);
const rs = async (t) => { const o = await f.evaluate(() => { const i = document.getElementById("kenoRoundsIn"); return { val: i.value, sel: document.getElementById("autoRounds").value, on: i.closest(".keno-field").hasAttribute("data-on"), fs: getComputedStyle(i).fontSize }; }); o.typed = t; o.note = await g("kenoRoundsNote"); o.go = await g("lknAutoGo"); o.hint = await g("lknAutoHint"); return o; };
await T.tapSel("#kenoRoundsIn"); await sleep(250);
R.focusRounds = await f.evaluate(() => { const i = document.getElementById("kenoRoundsIn"); const c = getComputedStyle(i); return [c.boxShadow, c.fontSize, document.activeElement === i]; });
for (const t of ["1000", "999", "501", "0", "12abc", "1", "5000", "500", "7"]) {
	await p.keyboard.down("Control"); await p.keyboard.press("KeyA"); await p.keyboard.up("Control"); await p.keyboard.press("Backspace");
	await p.keyboard.type(t); await sleep(200); R.rounds.push(await rs(t));
}
await shot("rounds-typed");
await p.keyboard.press("Enter"); await sleep(250);
R.afterEnter = await rs("Enter");
R.errs = p.__errs;
writeFileSync("../logs/player2-" + key + ".json", JSON.stringify(R, null, 1));
await b.close();
for (const x of R.bet) console.log("BET", JSON.stringify([x.typed, x.fieldBefore, x.v, x.val, x.sheetOpen, x.note]));
for (const x of R.rounds) console.log("RND", JSON.stringify([x.typed, x.val, x.sel, x.go, x.hint, x.note, x.on]));
console.log(JSON.stringify([R.start.v, R.open, R.enter, R.escape, R.closeTap, R.closeTapFocus, R.beforeFire.sheetOpen, R.afterFire.sheetOpen, R.betDuring, R.enterFocus, R.focusRounds]).slice(0, 2500));
