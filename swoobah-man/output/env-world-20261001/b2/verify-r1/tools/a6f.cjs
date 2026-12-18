/* verify-r1 A6f: is the GPU post-abort board the software-raster board? compares frames from a6e (GPU) and a6e-cpu */
const L = require("./vlib.cjs"), fs = require("fs");
(async () => {
  const browser = await L.launch(); const comp = await L.comparator(browser);
  const rd = (f) => "data:image/png;base64," + fs.readFileSync(L.VV + "/frames/" + f).toString("base64");
  const out = {};
  out["cpuD_vs_gpuD"] = await comp.cmp(rd("a6e-cpu/D.png"), rd("a6e/D.png"));
  out["cpuD_vs_gpuAborted"] = await comp.cmp(rd("a6e-cpu/D.png"), rd("a6e/firststep-throw.png"));
  out["gpuD_vs_gpuAborted"] = await comp.cmp(rd("a6e/D.png"), rd("a6e/firststep-throw.png"));
  console.log(JSON.stringify(out)); L.writeJson("a6f.json", out); await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
