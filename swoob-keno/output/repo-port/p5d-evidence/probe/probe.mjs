// verify-p5 probe (Verotty). node probe.mjs <mode> <tag> [rm]
//   keno <tag>        six phones + 390x1000 control + 1440x900 + 1280x720: layout/overlap/clearance at idle, mid-draw, settled; payload; a11y; touch scroll
//   kenoBefore <tag>  same, but look-n.js served from 6314b2fcd (SRI hash swapped in the HTML) = pre-fit control on the identical host
//   others <tag>      yureii, standoff, bonanza at 390x844 + 1440x900: shell section/iframe class strings + screenshot
//   lobby <tag>       /casino + / : keno tile, RTP string, link, lead order, KATANA KENO
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const req = createRequire("C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/package.json");
const puppeteer = req("puppeteer-core");
const HERE = dirname(fileURLToPath(import.meta.url));
const BASE = "http://127.0.0.1:5495";   // p5d: own Next dev server
const [mode = "keno", tag = "head", rmFlag = ""] = process.argv.slice(2);
const RM = rmFlag === "rm";
const SHOTS = join(HERE, "shots");
const BEFORE_JS = "C:/Users/Erstr/AppData/Local/Temp/claude/C--Users-Erstr-OneDrive-Bureaublad-swoobz-games-export/4c455da7-964b-480d-a1df-2b4243622478/scratchpad/look-n.before.js";
const HASH_HEAD = "sha384-qF+27GmFG2d6yDIW4KJO+vKFsv9hWF73CwQn3pVyTd4hFvxmYuzmMwgGz4mB9DXO";
const HASH_BEFORE = "sha384-L9CSoND0Yq1F/xqRqstvrczel26DtlnuEX2Bflrbw+4jyW/0D1jJ+WgHTXH6fntw";
const CHUNKS = JSON.parse(readFileSync(new URL("./chunks.json", import.meta.url), "utf8"));
const phone = (w, h) => ({ width: w, height: h, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
const desk = (w, h) => ({ width: w, height: h, deviceScaleFactor: 1 });
const KENO_VPS = { "360x780": phone(360, 780), "375x667": phone(375, 667), "390x844": phone(390, 844), "393x852": phone(393, 852), "412x915": phone(412, 915), "430x932": phone(430, 932), "390x1000": phone(390, 1000), "1440x900": desk(1440, 900), "1280x720": desk(1280, 720) };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const GROUPS = { pennants: [".lkn-flag"], cells: ["#board .cell"], risk: ["#v2Risk"], chart: ["#v2Chart"], fire: ["#v2Fire"], fireRow: ["#v2Random", "#v2Clear"], betRow: ["#v2Auto", "#v2Bet", "#v2Turbo"], strip: ["#v2Strip"], tags: ["#lknSafe", "#lknSeal"], plate: ["#v2Plate"] };
function probeInFrame(groups) {
  const vis = (e) => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && Number(cs.opacity) >= 0.05 && cs.display !== "none"; };
  const items = [];
  for (const [g, sels] of Object.entries(groups)) for (const s of sels) for (const [i, e] of [...document.querySelectorAll(s)].entries()) {
    if (!vis(e)) continue; const r = e.getBoundingClientRect(); items.push({ g, s: s + (i ? "#" + i : ""), r: [r.left, r.top, r.right, r.bottom] });
  }
  const W = innerWidth, H = innerHeight, overlaps = [];
  for (let a = 0; a < items.length; a++) for (let b = a + 1; b < items.length; b++) {
    const A = items[a], B = items[b];
    if (A.g === B.g && A.g !== "fireRow" && A.g !== "betRow") continue;
    const ox = Math.min(A.r[2], B.r[2]) - Math.max(A.r[0], B.r[0]), oy = Math.min(A.r[3], B.r[3]) - Math.max(A.r[1], B.r[1]);
    if (ox > 0.5 && oy > 0.5) overlaps.push({ a: A.s, b: B.s, px2: Math.round(ox * oy) });
  }
  const outside = items.filter((it) => it.r[0] < -1 || it.r[1] < -1 || it.r[2] > W + 1 || it.r[3] > H + 1).map((it) => ({ s: it.s, r: it.r.map(Math.round) }));
  const fl = items.filter((i) => i.g === "pennants"), ce = items.filter((i) => i.g === "cells");
  const flagB = [...document.querySelectorAll(".lkn-flag b")];
  const q = (s) => document.querySelector(s);
  return {
    W, H, items: items.length, overlaps, outside,
    clear: fl.length && ce.length ? +(Math.min(...ce.map((i) => i.r[1])) - Math.max(...fl.map((i) => i.r[3]))).toFixed(1) : null,
    flagsUp: document.querySelectorAll(".lkn-flag.up").length,
    flagNums: flagB.map((e) => e.textContent).filter(Boolean).join(","),
    flagNumPx: flagB.length ? +Math.min(...flagB.map((e) => parseFloat(getComputedStyle(e).fontSize))).toFixed(2) : null,
    flagW: fl.length ? +(fl[0].r[2] - fl[0].r[0]).toFixed(1) : null,
    tagH: q("#lknSafe") ? +q("#lknSafe").getBoundingClientRect().height.toFixed(1) : null,
    mode: window.__lkn?.mode ?? window.__v2?.mode ?? null, phase: document.documentElement.dataset.lknPhase ?? null, rm: document.documentElement.dataset.rm,
    plate: q("#v2Plate")?.textContent?.replace(/\s+/g, " ").trim().slice(0, 80) ?? null,
    strip: q("#v2Strip")?.textContent?.replace(/\s+/g, " ").trim().slice(0, 80) ?? null,
    boardTop: Math.round(q("#board")?.getBoundingClientRect().top ?? -1),
    rowGap: q("#board")?.style.rowGap || "", wrapTranslate: q(".stage-wrap")?.style.translate || "",
  };
}
function hostLayout() {
  const rect = (e) => { if (!e) return null; const r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map(Math.round); };
  const iframe = document.querySelector("iframe");
  const section = document.querySelector("section[data-originals-floating-back]") ?? document.querySelector("main section") ?? document.querySelector("section");
  return {
    scrollY: Math.round(scrollY), scrollHeight: document.documentElement.scrollHeight, innerHeight, innerWidth,
    navBottom: Math.round(document.querySelector("[data-top-nav]")?.getBoundingClientRect().bottom ?? -1),
    sectionClass: section?.className ?? null, section: rect(section), iframe: rect(iframe), iframeClass: iframe?.className ?? null, iframeTitle: iframe?.getAttribute("title") ?? null,
    back: rect(document.querySelector('[data-testid="originals-back-to-casino"]')), band: rect(document.querySelector('[data-testid="originals-demo-band"]')),
  };
}
const browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true, args: ["--no-first-run", "--mute-audio"] });
const report = { mode, tag, rm: RM, startedAt: new Date().toISOString(), runs: [] };
async function openPage(vp, path, before) {
  const ctx = await browser.createBrowserContext();   // p5d: a fresh context per viewport (no picks carried over in storage)
  const page = await ctx.newPage();
  await page.setViewport(vp);
  if (RM) await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
  const log = { console: [], notFound: [], failed: [], responses: [] };
  page.on("console", (m) => { if (m.type() === "error") log.console.push(m.text().slice(0, 300) + " @" + (m.location()?.url ?? "")); });
  page.on("pageerror", (e) => log.console.push("pageerror: " + String(e).slice(0, 300)));
  page.on("requestfailed", (r) => log.failed.push(r.url() + " " + (r.failure()?.errorText ?? "")));
  const cdp = await page.createCDPSession();
  await cdp.send("Network.enable");
  const inflight = new Map();
  cdp.on("Network.responseReceived", (e) => inflight.set(e.requestId, { url: e.response.url, mime: e.response.mimeType, status: e.response.status, type: e.type }));
  cdp.on("Network.loadingFinished", (e) => { const r = inflight.get(e.requestId); if (r) { r.bytes = e.encodedDataLength; log.responses.push(r); if (r.status === 404) log.notFound.push(r.url); } });
  if (before) {
    await page.setRequestInterception(true);
    page.on("request", async (r) => {
      const u = r.url();
      if (u.includes("/originals/keno/ui-s17/look-n.js")) return r.respond({ status: 200, contentType: "text/javascript; charset=utf-8", body: readFileSync(BEFORE_JS) });
      if (u.startsWith(BASE) && CHUNKS.some((c) => u.split("?")[0] === c.split("?")[0])) {
        const res = await fetch(u, { headers: { accept: "text/html" } }); let body = await res.text();
        log.hashSwaps = body.split(HASH_HEAD).length - 1; body = body.replaceAll(HASH_HEAD, HASH_BEFORE);
        return r.respond({ status: res.status, contentType: res.headers.get("content-type") ?? "text/html", body });
      }
      return r.continue();
    });
  }
  await page.goto(BASE + path, { waitUntil: "domcontentloaded", timeout: 180_000 });
  return { page, log };
}
async function gameFrame(page) {
  await page.waitForSelector("iframe", { timeout: 120_000 });
  const handle = await page.$("iframe");
  const frame = await handle.contentFrame();
  await frame.waitForFunction(() => window.__lkn && document.querySelector("#v2Fire") && document.querySelectorAll("#board .cell").length >= 40, { timeout: 120_000 });
  await sleep(3000);
  return { handle, frame };
}
const kenoBytes = (log) => { const k = log.responses.filter((r) => r.url.includes("/originals/keno")); return { n: k.length, bytes: k.reduce((s, r) => s + (r.bytes ?? 0), 0), audio: k.filter((r) => /audio|\.(wav|opus|m4a|mp3|ogg)(\?|$)/i.test(r.url) || /^audio\//.test(r.mime)).map((r) => r.url), total: log.responses.reduce((s, r) => s + (r.bytes ?? 0), 0), totalN: log.responses.length }; };
const scrollToFrame = () => { const top = document.querySelector("iframe").getBoundingClientRect().top + scrollY; const nav = document.querySelector("[data-top-nav]")?.getBoundingClientRect().bottom ?? 64; scrollTo(0, top - nav); };
try {
  if (mode === "others") {
    for (const game of ["yureii", "standoff", "bonanza"]) for (const [vpName, vp] of Object.entries({ "390x844": phone(390, 844), "1440x900": desk(1440, 900) })) {
      const { page, log } = await openPage(vp, "/casino/" + game);
      await page.waitForSelector("section", { timeout: 120_000 }).catch(() => {});
      await sleep(10_000);
      const host = await page.evaluate(hostLayout);
      await page.screenshot({ path: join(SHOTS, tag + "-" + game + "-" + vpName + ".png") });
      report.runs.push({ game, vp: vpName, host, console: log.console.slice(0, 10), notFound: log.notFound.slice(0, 10) });
      console.log(game, vpName, "section:", host.sectionClass, "| iframe:", host.iframeClass, "| sect h", host.section?.[3], "scrollH", host.scrollHeight);
      await page.close();
    }
  } else if (mode === "lobby") {
    for (const path of ["/casino", "/"]) for (const [vpName, vp] of Object.entries({ "390x844": phone(390, 844), "1440x900": desk(1440, 900) })) {
      const { page, log } = await openPage(vp, path);
      await sleep(8000);
      const info = await page.evaluate(() => {
        const links = [...document.querySelectorAll('a[href="/casino/keno"]')];
        const texts = links.map((a) => a.textContent.replace(/\s+/g, " ").trim().slice(0, 160));
        const imgs = links.flatMap((a) => [...a.querySelectorAll("img")].map((i) => i.currentSrc || i.src));
        const vis = links.map((a) => { const r = a.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)]; });
        const orig = [...document.querySelectorAll('a[href^="/casino/"]')].map((a) => a.getAttribute("href")).filter((h, i, arr) => arr.indexOf(h) === i);
        const katana = (document.body.innerText.match(/KATANA KENO/g) ?? []).length;
        const bodyRtp = (document.body.innerText.match(/RTP[^\n]{0,30}/g) ?? []).filter((s) => /96\.1/.test(s));
        return { kenoLinks: links.length, texts, imgs, vis, originalsOrder: orig.slice(0, 40), katana, bodyRtp, title: document.title };
      });
      await page.screenshot({ path: join(SHOTS, tag + "-lobby" + path.replace(/\//g, "_") + "-" + vpName + ".png") });
      let nav = null;
      if (info.kenoLinks) { const a = await page.$('a[href="/casino/keno"]'); await a.evaluate((e) => e.scrollIntoView({ block: "center" })); await sleep(500); await a.click(); await page.waitForFunction(() => location.pathname === "/casino/keno", { timeout: 60_000 }).catch(() => {}); nav = await page.evaluate(() => location.pathname); }
      report.runs.push({ path, vp: vpName, info, nav, console: log.console.slice(0, 10), notFound: log.notFound.slice(0, 10) });
      console.log(path, vpName, JSON.stringify({ kenoLinks: info.kenoLinks, texts: info.texts, order: info.originalsOrder.slice(0, 14), katana: info.katana, bodyRtp: info.bodyRtp, nav }));
      await page.close();
    }
  } else {
    const before = mode === "kenoBefore";
    for (const [vpName, vp] of Object.entries(KENO_VPS)) {
      const isPhone = vp.isMobile === true;
      const { page, log } = await openPage(vp, "/casino/keno", before);
      const { frame } = await gameFrame(page);
      const run = { vp: vpName, hashSwaps: log.hashSwaps ?? null };
      run.hostFirstView = await page.evaluate(hostLayout);
      run.payloadIdle = kenoBytes(log);
      await page.screenshot({ path: join(SHOTS, tag + "-" + vpName + "-firstview.png") });
      if (isPhone) {
        const r = run.hostFirstView.iframe; const x = Math.round(r[0] + r[2] / 2), y0 = Math.round(Math.min(vp.height - 100, r[1] + 300));
        await page.touchscreen.touchStart(x, y0); for (let i = 1; i <= 8; i++) await page.touchscreen.touchMove(x, y0 - i * 30); await page.touchscreen.touchEnd(); await sleep(700);
        run.swipeScrolledTo = await page.evaluate(() => Math.round(scrollY));
        await page.evaluate(scrollToFrame); await sleep(600);
        run.hostScrolled = await page.evaluate(hostLayout);
        let tabs = 0; let reached = false;
        for (; tabs < 40 && !reached; tabs++) { await page.keyboard.press("Tab"); reached = await page.evaluate(() => document.activeElement?.tagName === "IFRAME"); }
        run.focus = { reached, tabs };
        await page.evaluate(scrollToFrame); await sleep(400);
      }
      run.idle = await frame.evaluate(probeInFrame, GROUPS);
      await page.screenshot({ path: join(SHOTS, tag + "-" + vpName + "-idle.png") });
      if (isPhone) { const fr = run.hostScrolled?.iframe ?? run.hostFirstView.iframe; const top = await page.evaluate(() => Math.round(document.querySelector("iframe").getBoundingClientRect().top + scrollY)); await page.screenshot({ path: join(SHOTS, tag + "-" + vpName + "-idle-pennants.png"), clip: { x: 0, y: Math.max(0, top), width: vp.width, height: 260 } }); }
      const cells = await frame.$$("#board .cell");
      for (const i of [0, 9, 18, 27, 36]) await cells[i].click().catch(() => {});
      await sleep(700);
      run.picked = await frame.evaluate(() => document.querySelectorAll("#board .cell.on, #board .cell[aria-pressed='true'], #board .cell.picked, #board .cell.sel, #board .cell.pick").length);
      { const fy = await frame.$eval("#v2Fire", (e) => { const r = e.getBoundingClientRect(); return r.top + r.height / 2; }); await page.evaluate((y) => { const t = document.querySelector("iframe").getBoundingClientRect().top + scrollY; scrollTo(0, t + y - innerHeight / 2); }, fy); await sleep(600); }   // p5d: scroll the HOST page so FIRE sits mid-screen, clear of the host bottom nav
      run.fireClick = await (await frame.$("#v2Fire")).click().then(() => "pointer").catch(async () => { await frame.$eval("#v2Fire", (e) => e.click()); return "dom"; });   // p5d: the host bottom nav can cover FIRE; fall back to a DOM click
      const drew = await frame.waitForFunction(() => document.documentElement.dataset.lknPhase === "draw" || (window.__lkn?.mode ?? "") === "draw", { timeout: 15_000 }).then(() => true).catch(() => false);
      await sleep(900);
      run.midDraw = await frame.evaluate(probeInFrame, GROUPS); run.midDraw.drewSeen = drew;
      await page.screenshot({ path: join(SHOTS, tag + "-" + vpName + "-middraw.png") });
      run.settled = await frame.waitForFunction(() => (window.__lkn?.mode ?? window.__v2?.mode) === "result", { timeout: 40_000 }).then(() => true).catch(() => false);
      await sleep(1800);
      run.settle = await frame.evaluate(probeInFrame, GROUPS);
      await page.screenshot({ path: join(SHOTS, tag + "-" + vpName + "-settled.png") });
      if (isPhone) { const top = await page.evaluate(() => Math.round(document.querySelector("iframe").getBoundingClientRect().top + scrollY)); await page.screenshot({ path: join(SHOTS, tag + "-" + vpName + "-settled-pennants.png"), clip: { x: 0, y: Math.max(0, top), width: vp.width, height: 260 } }); }
      run.payloadAfterRound = kenoBytes(log);
      run.console = log.console; run.notFound = log.notFound; run.failed = log.failed.slice(0, 10);
      run.kenoNotFound = log.notFound.filter((u) => u.includes("/originals/keno"));
      report.runs.push(run);
      const f = run.hostFirstView.iframe, I = run.idle, M = run.midDraw, T = run.settle, Pz = run.payloadIdle;
      console.log(vpName + " frame=" + f?.[2] + "x" + f?.[3] + " top=" + f?.[1] + " | idle ov=" + I.overlaps.length + " out=" + I.outside.length + " clear=" + I.clear + " flagPx=" + I.flagNumPx + " tagH=" + I.tagH + " | mid ov=" + M.overlaps.length + " out=" + M.outside.length + " drew=" + drew + " | settled=" + run.settled + " ov=" + T.overlaps.length + " out=" + T.outside.length + " clear=" + T.clear + " flags=" + T.flagsUp + " nums=" + T.flagNums + " plate=" + JSON.stringify(T.plate) + " | payload=" + Pz.bytes + "B/" + Pz.n + " audio=" + Pz.audio.length + " | 404keno=" + run.kenoNotFound.length + " consoleErr=" + run.console.length + " swipe=" + (run.swipeScrolledTo ?? "-") + " focus=" + JSON.stringify(run.focus ?? null) + " title=" + (run.hostFirstView.iframeTitle ? "yes" : "NO"));
      await page.browserContext().close();
    }
  }
} finally {
  writeFileSync(join(HERE, mode + "-" + tag + (RM ? "-rm" : "") + ".json"), JSON.stringify(report, null, 1));
  await browser.close();
}
