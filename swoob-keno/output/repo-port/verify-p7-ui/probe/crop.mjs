// node crop.mjs in.png x y w h out.png : crop a region (image px) to a new png
import { readFileSync, writeFileSync } from "node:fs";
import { launch } from "./lib.mjs";
const [png, x, y, w, h, out] = process.argv.slice(2);
const b = await launch(); const p = await b.newPage();
await p.setContent("<canvas id=c></canvas>");
const u = "data:image/png;base64," + readFileSync(png).toString("base64");
const d = await p.evaluate(async (u, x, y, w, h) => { const i = new Image(); i.src = u; await i.decode(); const c = document.getElementById("c"); c.width = +w; c.height = +h; c.getContext("2d").drawImage(i, +x, +y, +w, +h, 0, 0, +w, +h); return c.toDataURL("image/png"); }, u, x, y, w, h);
writeFileSync(out, Buffer.from(d.split(",")[1], "base64")); await b.close(); console.log("wrote", out);
