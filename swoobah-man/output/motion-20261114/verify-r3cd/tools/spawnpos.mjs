import puppeteer from "puppeteer-core";
const b = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true, args: ["--no-sandbox"] });
const p = await b.newPage(); await p.setViewport({ width: 1600, height: 900, deviceScaleFactor: 1 });
await p.goto("http://127.0.0.1:5891/boardxl.html?env=new", { waitUntil: "networkidle0" });
await p.waitForFunction("window.BOARD_XL_READY===true && window.SwoobahXLPlay.__artReady().all === true", { timeout: 90000 });
console.log(JSON.stringify(await p.evaluate(() => { const P = window.SwoobahXLPlay, B = window.SwoobahBoardXL, pc = P.playerCell(), c = B.cellToScreen(pc[0], pc[1]); return { cell: pc, screen: c, cellPx: P.__cellPx(pc[0], pc[1]), cv: [document.getElementById("screen").width, document.getElementById("screen").height] }; })));
await b.close();
