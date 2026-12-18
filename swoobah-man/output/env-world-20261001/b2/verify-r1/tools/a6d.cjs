/* verify-r1 A6d: localise the diff between the default board and the board after a global-step abort (frames from a6c) */
const L = require("./vlib.cjs"), fs = require("fs");
(async () => {
  const browser = await L.launch(); const p = await browser.newPage();
  const rd = (f) => "data:image/png;base64," + fs.readFileSync(L.VV + "/frames/a6c/" + f).toString("base64");
  const r = await p.evaluate(async (a, b) => {
    const dec = async (u) => { const im = new Image(); im.src = u; await im.decode(); const c = document.createElement("canvas"); c.width = im.naturalWidth; c.height = im.naturalHeight; const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(im, 0, 0); return g.getImageData(0, 0, c.width, c.height); };
    const A = await dec(a), B = await dec(b); const w = A.width, h = A.height;
    const out = document.createElement("canvas"); out.width = w; out.height = h; const og = out.getContext("2d"); const od = og.createImageData(w, h);
    const GX = 8, GY = 6, grid = []; for (let j = 0; j < GY; j++) { grid.push(new Array(GX).fill(0)); }
    let sumSigned = 0, n = 0, brighter = 0, darker = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; const d = (B.data[i] - A.data[i]) + (B.data[i + 1] - A.data[i + 1]) + (B.data[i + 2] - A.data[i + 2]); const m = Math.max(Math.abs(B.data[i] - A.data[i]), Math.abs(B.data[i + 1] - A.data[i + 1]), Math.abs(B.data[i + 2] - A.data[i + 2])); if (m) { n++; sumSigned += d / 3; if (d > 0) brighter++; else if (d < 0) darker++; } const v = Math.min(255, m * 16); od.data[i] = v; od.data[i + 1] = v; od.data[i + 2] = v; od.data[i + 3] = 255; grid[Math.floor(y / h * GY)][Math.floor(x / w * GX)] += m; }
    og.putImageData(od, 0, 0);
    const s = document.createElement("canvas"); s.width = 900; s.height = Math.round(900 * h / w); s.getContext("2d").drawImage(out, 0, 0, s.width, s.height);
    return { w, h, n, meanSignedPerChanged: sumSigned / n, brighter, darker, grid: grid.map((row) => row.map((v) => Math.round(v / (w * h / (GX * GY)) * 100) / 100)), png: s.toDataURL("image/png") };
  }, rd("D.png"), rd(process.argv[2] || "sprite-fail.png"));
  L.save(r.png, L.VV + "/frames/a6c/diff16x.png"); delete r.png; console.log(JSON.stringify(r)); L.writeJson("a6d.json", r); await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
