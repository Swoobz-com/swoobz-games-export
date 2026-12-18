const cp = require("child_process"), path = require("path"); const L = require("./vlib.cjs");
(async () => {
  const srv = cp.spawn(process.execPath, [path.join(__dirname, "hs2.mjs"), String(L.PORT)], { stdio: "ignore" }); let b;
  try {
    await L.sleep(800); b = await L.launch(); const page = await b.newPage(); await page.setViewport({ width: 1600, height: 900, deviceScaleFactor: 1 });
    if (process.env.ONDOC) await page.evaluateOnNewDocument(() => { window.__x = 1; });
    page.goto(L.BASE + "boardxl.html?env=new", { waitUntil: "domcontentloaded", timeout: 60000 }).catch(() => {}); await L.sleep(1500);
    for (let i = 0; i < 5; i++) { const t = Date.now(); const r = await Promise.race([page.evaluate(() => document.readyState), L.sleep(5000).then(() => "TIMEOUT5s")]); console.log(i, r, Date.now() - t); await L.sleep(1000); }
  } finally { if (b) await b.close(); srv.kill(); }
})();
