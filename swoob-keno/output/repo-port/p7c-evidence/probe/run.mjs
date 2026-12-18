import fs from "node:fs";
import { launch, open, pick, sleep } from "./lib.mjs";
const [target, file, only] = process.argv.slice(2);
const URLS = { wt: "http://127.0.0.1:5510/", live: "http://127.0.0.1:5495/casino/keno",
  before: "http://127.0.0.1:5503/", after: "http://127.0.0.1:5500/" };
const SIZES = [[360, 664], [375, 667], [390, 844], [412, 915], [414, 896],
  [430, 932], [1440, 900]];
if (process.env.SZ) SIZES.splice(0, 99,
  ...process.env.SZ.split(",").map((s) => s.split("x").map(Number)));
const AF = Object.getPrototypeOf(async () => {}).constructor;
const fn = new AF("c", fs.readFileSync(file, "utf8"));
const b = await launch();
try {
  for (const [w, h] of SIZES) {
    if (only && !only.split(",").includes(w + "x" + h)) continue;
    // the harness page has a 40 px host bar above the iframe; the live route's iframe gets the full viewport height,
    // so the harness opens 40 px taller to give the game the same inner height as the live route (checked: innerHeight === h)
    const { p, f, el } = await open(b, w, h + (target === "wt" && w < 1024 ? 40 : 0), { url: URLS[target] });
    try {
      const r = await fn({ b, p, f, el, w, h, sleep, pick, target, fs });
      console.log(w + "x" + h, JSON.stringify(r));
    } catch (e) {
      console.log(w + "x" + h, "ERROR", e.message);
    }
    await p.close();
  }
} finally {
  await b.close();
}
