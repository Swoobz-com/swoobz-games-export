// node player.mjs W H : player-side flows with real taps and keyboard: speed pill, typed bet, typed rounds
import { writeFileSync } from "node:fs";
import { launch, open, pick, sleep } from "./lib.mjs";
import { mk } from "./hp.mjs";
const [w, h] = process.argv.slice(2).map(Number), key = w + "x" + h, R = { key };
const b = await launch();
const { p, f, el } = await open(b, w, h);
const T = mk(p, f, w);
await pick(f);
const shot = (n) => p.screenshot({ path: "../shots/P-" + key + "-" + n + ".png" });
const top = () => p.evaluate(() => scrollTo(0, 0));
const pill = () => f.evaluate(() => { const t = document.getElementById("v2Turbo"); const q = (s) => (document.querySelector(s) || {}).innerText; return { txt: t.innerText.replace(/\s+/g, " "), aria: t.getAttribute("aria-label"), pressed: t.getAttribute("aria-pressed"), pace: document.documentElement.dataset.kenoPace, next: document.documentElement.dataset.kenoPaceNext, line: q("#v2Line"), status: document.getElementById("status").textContent }; });
R.pill = [await pill()];
for (let i = 0; i < 4; i++) { const bb = await T.tapSel("#v2Turbo"); R.pill.push(await pill()); if (i === 0) R.pillBox = bb; await sleep(200); if (i < 3) await shot("speed" + (i + 1)); }
R.autoTap = null;
await top(); await sleep(300);
writeFileSync("../logs/player-" + key + "-A.json", JSON.stringify(R, null, 1));
console.log("A done", key, R.pill.map((x) => x.txt + "|" + x.pace + ">" + x.next).join("  "));
