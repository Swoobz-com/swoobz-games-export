/* verotty: is the R1 51-LSB a product difference or a raster-apparatus difference? Same drawImage args, different target canvases. */
import puppeteer from "puppeteer-core";
import { spawn, execSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
const GAME = resolve(process.env.VGAME), PORT = Number(process.env.VPORT), OUT = process.env.VOUT, VMD5 = process.env.VMD5;
const md5 = (b) => createHash("md5").update(b).digest("hex");
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const srv = spawn(process.execPath, ["serve.mjs", String(PORT)], { cwd: GAME, stdio: "ignore" });
let browser;
try {
  for (let i = 0; i < 300; i++) { try { if ((await fetch("http://127.0.0.1:" + PORT + "/boardxl.html")).ok) break; } catch {} await new Promise((r) => setTimeout(r, 100)); }
  const sm = md5(Buffer.from(await (await fetch("http://127.0.0.1:" + PORT + "/js/xlplay.js", { cache: "no-store" })).arrayBuffer()));
  if (sm !== VMD5) throw new Error("served " + sm);
  const chrome = execSync("powershell -NoProfile -Command " + JSON.stringify("(Get-Process chrome -ErrorAction SilentlyContinue | Measure-Object).Count"), { encoding: "utf8" }).trim();
  browser = await puppeteer.launch({ executablePath: CHROME, headless: false, protocolTimeout: 600000, args: ["--window-size=520,1000", "--force-color-profile=srgb", "--disable-lcd-text", "--disable-features=CalculateNativeWinOcclusion", "--disable-backgrounding-occluded-windows", "--disable-renderer-backgrounding", "--disable-background-timer-throttling"], defaultViewport: null });
  const page = (await browser.pages())[0];
  await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true });
  await page.goto("http://127.0.0.1:" + PORT + "/boardxl.html?cast=s41&drawn=on", { waitUntil: "load", timeout: 180000 });
  await page.waitForFunction("window.BOARD_XL_READY===true", { timeout: 180000 });
  await page.waitForFunction("window.SwoobahXLPlay.__artReady().all", { timeout: 240000 });
  const res = await page.evaluate(() => {
    const sh = window.SwoobahCastS41.__sheets();
    const cases = [["cyan", "move", "front", 9, 112, 105], ["cyan", "move", "front", 10, 112, 105], ["cyan", "move", "front", 9, 111, 104], ["violet", "move", "back", 21, 125, 129], ["cyan", "turn", "side", 2, 116, 108]];
    const draw = (rec, f, cw, ch, W, H, ox, oy, wrf) => { const c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d", wrf ? { willReadFrequently: true } : undefined); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high"; g.drawImage(rec.img, f * rec.cell[0], 0, rec.cell[0], rec.cell[1], ox, oy, cw, ch); return g.getImageData(ox, oy, cw, ch).data; };
    const diff = (A, B) => { let px = 0, mx = 0; for (let i = 0; i < A.length; i += 4) { let d = 0; for (let c = 0; c < 4; c++) { const v = Math.abs(A[i + c] - B[i + c]); if (v > d) d = v; } if (d) { px++; if (d > mx) mx = d; } } return px + "px/max" + mx; };
    const out = [];
    for (const [fig, clip, skin, f, cw, ch] of cases) {
      const rec = sh[fig] && sh[fig][clip] && sh[fig][clip][skin]; if (!rec || !rec.img) { out.push(fig + clip + skin + " absent"); continue; }
      const K = draw(rec, f, cw, ch, cw, ch, 0, 0, true);
      const Kn = draw(rec, f, cw, ch, cw, ch, 0, 0, false);
      const B200 = draw(rec, f, cw, ch, 1082, 2402, 200, 200, true);
      const B0 = draw(rec, f, cw, ch, 1082, 2402, 0, 0, true);
      const M200 = draw(rec, f, cw, ch, cw + 400, ch + 400, 200, 200, true);
      const K2 = draw(rec, f, cw, ch, cw, ch, 0, 0, true);
      out.push([fig, clip, skin, "f" + f, "w" + cw + "xh" + ch, "srcImg " + rec.img.constructor.name + " " + rec.img.width + "x" + rec.img.height,
        "kernel-vs-kernelRepeat " + diff(K, K2), "kernel-vs-kernelNoWRF " + diff(K, Kn), "kernel-vs-bigCanvas@200 " + diff(K, B200), "kernel-vs-bigCanvas@0 " + diff(K, B0), "kernel-vs-mediumCanvas@200 " + diff(K, M200), "big@200-vs-medium@200 " + diff(B200, M200)].join(" | "));
    }
    return out;
  });
  const lines = ["served " + sm + " chrome.exe " + chrome, ...res];
  writeFileSync(join(OUT, "r1-attrib.txt"), lines.join(String.fromCharCode(10)));
  for (const l of lines) console.log("R1ATTRIB " + l);
} finally { try { if (browser) await browser.close(); } catch {} srv.kill(); }
