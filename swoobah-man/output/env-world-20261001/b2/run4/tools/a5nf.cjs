/* verify-r1 A5: (1) non-finite canvas args (prototype wrapper, with an injected-NaN control), page errors, over a live run + a pinned sweep, desktop and phone, zone 1 + 2 live.
 * (2) reduced motion: pinned frames at env clocks 3000 / 17000 / 41000 must be byte-equal when reduced, differ when not. usage: node a5nf.cjs. Output ../a5nf.json */
const L = require("./vlib.cjs"); const crypto = require("crypto");
const NFSRC = () => {
  const names = ["drawImage", "fillRect", "strokeRect", "clearRect", "translate", "scale", "rotate", "setTransform", "transform", "moveTo", "lineTo", "ellipse", "arc", "arcTo", "quadraticCurveTo", "bezierCurveTo", "rect", "createLinearGradient", "createRadialGradient", "putImageData", "getImageData", "fillText", "roundRect"];
  window.__nf = { calls: 0, bad: 0, first: [] };
  const protos = [CanvasRenderingContext2D.prototype]; if (typeof OffscreenCanvasRenderingContext2D !== "undefined") protos.push(OffscreenCanvasRenderingContext2D.prototype);
  for (const P of protos) for (const n of names) { const o = P[n]; if (typeof o !== "function") continue;
    P[n] = function () { window.__nf.calls++; for (let i = 0; i < arguments.length; i++) { const v = arguments[i]; if (typeof v === "number" && !Number.isFinite(v)) { window.__nf.bad++; if (window.__nf.first.length < 8) window.__nf.first.push(n + " arg" + i + "=" + v + " " + String(new Error().stack.split("\n")[2] || "").trim().slice(0, 110)); break; } } return o.apply(this, arguments); }; }
};
const md5 = (u) => crypto.createHash("md5").update(u).digest("hex").slice(0, 12);
(async () => {
  let browser; const out = { nf: {}, rm: {} };
  try {
    await L.startServer(); browser = await L.launch();
    for (const vp of ["desktop", "phone"]) {
      const { page, errs } = await L.open(browser, vp, "?env=new", "v7", { onNewDoc: NFSRC });
      await page.waitForFunction("window.SwoobahXLPlay.__artReady().all", { timeout: 120000 }); await L.sleep(1000);
      if (vp === "phone") await page.evaluate(() => { try { window.SwoobahXLPlay.__placeAt(24, 2); } catch (e) {} });
      await L.sleep(12000);   /* live, unpinned */
      const live = await page.evaluate(() => JSON.parse(JSON.stringify(window.__nf)));
      await L.settle(page, vp); const cams = vp === "phone" ? [[13, 2], [19, 1], [24, 2], [41, 1], [55, 3]] : [null];
      const T = []; for (let t = 0; t < 36000; t += 1500) T.push(t);
      for (const cam of cams) { if (cam) { await page.evaluate((c) => { window.SwoobahXLPlay.__placeAt(c[0], c[1]); window.pinDrift(1234); }, cam); await L.sleep(1500); } for (const t of T) { await page.evaluate((t) => { window.__envPin(t); window.pinDrift(1234); }, t); await L.sleep(90); } }
      const swept = await page.evaluate(() => JSON.parse(JSON.stringify(window.__nf)));
      await page.evaluate(() => { const c = document.getElementById("screen").getContext("2d"); c.drawImage(document.getElementById("screen"), NaN, 0); });   /* must-fail control: the wrapper has to see this */
      const ctl = await page.evaluate(() => window.__nf.bad);
      out.nf[vp] = { liveCalls: live.calls, liveBad: live.bad, sweptCalls: swept.calls, sweptBad: swept.bad, first: swept.first, controlBadAfterInjectedNaN: ctl, pageErrors: errs.filter((e) => !/Failed to load resource/.test(e)), cams: cams.length };
      console.log(vp, "nf", JSON.stringify(out.nf[vp])); await page.close();
    }
    for (const vp of ["desktop", "phone"]) for (const rm of [true, false]) {
      const { page, errs } = await L.open(browser, vp, "?env=new", "v7", { rm }); await L.settle(page, vp);
      if (vp === "phone") { await page.evaluate(() => { window.SwoobahXLPlay.__placeAt(24, 2); window.pinDrift(1234); }); await L.sleep(2500); await page.evaluate(() => { const B = window.SwoobahBoardXL, c = B.camera(); window.__camfix = () => B.camera(c); window.__camfix(); }); }
      const h = []; for (const t of [3000, 17000, 41000]) { if (vp === "phone") await page.evaluate(() => window.__camfix()); h.push(md5(await L.pinShot(page, t))); }
      const red = await page.evaluate(() => window.SwoobahEnvWorld.reduced());
      out.rm[vp + (rm ? "-reduced" : "-normal")] = { reducedFlag: red, md5s: h, equal: h[0] === h[1] && h[1] === h[2], errs: errs.filter((e) => !/Failed to load resource/.test(e)) };
      console.log(vp, rm ? "reduced" : "normal", JSON.stringify(out.rm[vp + (rm ? "-reduced" : "-normal")])); await page.close();
    }
    L.writeJson("a5nf.json", out);
  } finally { if (browser) await browser.close(); L.stopServer(); }
})().catch((e) => { console.error(e); process.exit(1); });
