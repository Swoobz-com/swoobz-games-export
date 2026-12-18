// KURL=<url> node ab.mjs W H out : idle + autoOpen AUDIT, iframe rect (A/B between harness servers)
import { writeFileSync } from "node:fs";
import { launch, open, pick, sleep } from "./lib.mjs";
import { AUDIT } from "./audit.mjs";
import { GROUPS } from "./groups.mjs";
const [w, h, out] = process.argv.slice(2);
const b = await launch();
const { p, f, el } = await open(b, +w, +h);
const R = { w, h, url: process.env.KURL, iframe: await el.boundingBox() };
await pick(f); await sleep(500);
R.idle = await f.evaluate(AUDIT); R.groupsIdle = await f.evaluate(GROUPS);
await f.evaluate(() => document.getElementById("auto").click()); await sleep(600);
R.autoOpen = await f.evaluate(AUDIT);
R.errs = p.__errs;
writeFileSync(out, JSON.stringify(R, null, 1));
await b.close();
console.log("done", w, h, JSON.stringify(R.iframe), "idle overlaps", R.idle.overlaps.length, "auto overlaps", R.autoOpen.overlaps.length);
