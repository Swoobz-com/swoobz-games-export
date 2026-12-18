import { readFileSync } from "node:fs";
import { launch, open, pick, sleep } from "./lib.mjs";
// node ev.mjs <w> <h> <typed|-> <jsfile>  : opens the auto card (typed rounds optional), evaluates the file's expression in the game frame
const [w, h, typed, file] = process.argv.slice(2);
const b = await launch();
const { p, f } = await open(b, +w, +h);
await pick(f);
await f.evaluate(() => document.getElementById("auto").click());
await sleep(500);
if (typed && typed !== "-") {
	await f.focus("#kenoRoundsIn");
	await p.keyboard.type(typed);
	await sleep(400);
}
const src = readFileSync(file, "utf8");
const r = await f.evaluate(new Function("return (" + src + ")")());
console.log(JSON.stringify(r, null, 1));
await b.close();
