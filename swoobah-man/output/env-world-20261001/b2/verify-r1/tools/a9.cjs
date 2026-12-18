/* verify-r1 A9: which request answers 404 in the zone-2-present arm (g1 arm B shows 1 console 404; the mutated arm MB shows none)? Fresh browser, two pages in a row. Output ../a9.json */
const L = require("./vlib.cjs");
(async () => {
  let browser; const out = {};
  try {
    await L.startServer(); browser = await L.launch();
    for (const [name, query] of [["env-first", "?env=new"], ["env-second", "?env=new"], ["default-third", ""]]) {
      const o = await L.open(browser, "desktop", query, "v7", {});
      out[name] = { errs: o.errs.slice(0, 4), nonOk: o.reqs.filter((r) => !/ (200|204|206|304)$/.test(r)), n: o.reqs.length };
      console.log(name, JSON.stringify(out[name])); await o.page.close();
    }
    L.writeJson("a9.json", out);
  } finally { if (browser) await browser.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
