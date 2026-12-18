// node crop.mjs <in.png> <out.png> left top width height  (device pixels); uses puppeteer's Chrome to crop, no extra package
import fs from "node:fs";
import { launch } from "./lib.mjs";
const [, , inp, out, ...n] = process.argv;
const [l, t, w, h] = n.map(Number);
const b = await launch();
try {
  const p = await b.newPage();
  const A = fs.readFileSync(inp).toString("base64");
  const data = await p.evaluate(async (A, l, t, w, h) => {
    const im = new Image();
    im.src = "data:image/png;base64," + A;
    await im.decode();
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    c.getContext("2d").drawImage(im, l, t, w, h, 0, 0, w, h);
    return c.toDataURL("image/png").split(",")[1];
  }, A, l, t, w, h);
  fs.writeFileSync(out, Buffer.from(data, "base64"));
} finally {
  await b.close();
}
