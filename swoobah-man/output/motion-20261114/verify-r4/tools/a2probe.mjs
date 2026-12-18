import puppeteer from "puppeteer-core";
const b = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true, args: ["--no-sandbox"] });
const p = await b.newPage(); await p.goto("http://127.0.0.1:5480/boardxl.html", { waitUntil: "networkidle0" });
await p.waitForFunction("window.BOARD_XL_READY===true && window.SwoobahXLSfx", { timeout: 90000 });
const r = await p.evaluate(() => { const P = window.SwoobahXLPlay, c = P.cues(), o = {}; o.keys = Object.keys(c).join(","); o.n = Object.keys(c).length; o.frozen = Object.isFrozen(c); o.same = P.cues() === c;
  const d0 = c.dot; try { c.dot = 99; } catch (e) { o.assignThrew = String(e); } o.afterAssign = c.dot === d0;
  try { Object.defineProperty(c, "dot", { value: 99 }); o.defineOK = true; } catch (e) { o.defineThrew = String(e).slice(0, 60); }
  try { o.deleteRes = delete c.dot; } catch (e) { o.deleteThrew = String(e); } o.afterDelete = "dot" in c;
  try { c.extra = 1; } catch (e) {} o.extra = "extra" in c; return o; });
console.log(JSON.stringify(r)); await b.close();
