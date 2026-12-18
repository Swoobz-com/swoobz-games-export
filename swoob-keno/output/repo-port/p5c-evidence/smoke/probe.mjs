// P5b phone-layout probe against the real Next dev server on 127.0.0.1:5495.
//   node probe.mjs keno <tag>     all listed viewports: frame size, overlap probe, a settled round
//   node probe.mjs others <tag>   YUREII + STANDOFF at 390x844 and 1440x900 (shell regression)
// Writes PNGs + <mode>-<tag>.json next to the evidence folder.
import { writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const req = createRequire(
	"C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/package.json",
);
const puppeteer = req("puppeteer-core");
const EV = dirname(dirname(fileURLToPath(import.meta.url)));
const BASE = "http://127.0.0.1:5495";
const [mode = "keno", tag = "after"] = process.argv.slice(2);
const phone = (width, height) => ({ width, height, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
const desk = (width, height) => ({ width, height, deviceScaleFactor: 1 });
const KENO_VPS = {
	"360x780": phone(360, 780),
	"375x667": phone(375, 667),
	"390x844": phone(390, 844),
	"393x852": phone(393, 852),
	"412x915": phone(412, 915),
	"430x932": phone(430, 932),
	"1440x900": desk(1440, 900),
	"1280x720": desk(1280, 720),
};
const OTHER_VPS = { "390x844": phone(390, 844), "1440x900": desk(1440, 900) };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// The seven groups the brief names. Overlap is checked between groups (and between
// the singletons of the FIRE row and the bet row), never inside the cell grid.
const GROUPS = {
	pennants: [".lkn-flag"],
	cells: ["#board .cell"],
	risk: ["#v2Risk"],
	chart: ["#v2Chart"],
	fire: ["#v2Fire"],
	fireRow: ["#v2Random", "#v2Clear"],
	betRow: ["#v2Auto", "#v2Bet", "#v2Turbo"],
	strip: ["#v2Strip"],
	tags: ["#lknSafe", "#lknSeal"],
};

function probeInFrame(groups) {
	const vis = (e) => {
		const r = e.getBoundingClientRect();
		const cs = getComputedStyle(e);
		return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && Number(cs.opacity) >= 0.05;
	};
	const items = [];
	for (const [g, sels] of Object.entries(groups))
		for (const s of sels)
			for (const [i, e] of [...document.querySelectorAll(s)].entries()) {
				if (!vis(e)) continue;
				const r = e.getBoundingClientRect();
				items.push({ g, s: `${s}${i ? `#${i}` : ""}`, r: [r.left, r.top, r.right, r.bottom] });
			}
	const W = window.innerWidth;
	const H = window.innerHeight;
	const overlaps = [];
	for (let a = 0; a < items.length; a++)
		for (let b = a + 1; b < items.length; b++) {
			const A = items[a];
			const B = items[b];
			if (A.g === B.g && A.g !== "fireRow" && A.g !== "betRow") continue;
			const ox = Math.min(A.r[2], B.r[2]) - Math.max(A.r[0], B.r[0]);
			const oy = Math.min(A.r[3], B.r[3]) - Math.max(A.r[1], B.r[1]);
			if (ox > 0.5 && oy > 0.5) overlaps.push({ a: A.s, b: B.s, px2: Math.round(ox * oy) });
		}
	const outside = items
		.filter((it) => it.r[0] < -1 || it.r[1] < -1 || it.r[2] > W + 1 || it.r[3] > H + 1)
		.map((it) => ({ s: it.s, r: it.r.map((v) => Math.round(v)) }));
	const counts = {};
	for (const it of items) counts[it.g] = (counts[it.g] ?? 0) + 1;
	const box = (s) => {
		const e = document.querySelector(s);
		if (!e) return null;
		const r = e.getBoundingClientRect();
		return [r.left, r.top, r.width, r.height].map((v) => Math.round(v));
	};
	return {
		innerWidth: W,
		innerHeight: H,
		counts,
		overlaps,
		outside,
		boxes: Object.fromEntries(
			["#board", ".lkn-flags", "#v2Risk", "#v2Chart", "#v2Fire", "#v2Bet", "#v2Strip", "#v2Plate"].map((s) => [s, box(s)]),
		),
		clear: (() => {
			const fl = items.filter((i) => i.g === "pennants");
			const ce = items.filter((i) => i.g === "cells");
			return fl.length && ce.length ? +(Math.min(...ce.map((i) => i.r[1])) - Math.max(...fl.map((i) => i.r[3]))).toFixed(1) : null;
		})(),
		flagNums: [...document.querySelectorAll(".lkn-flag.up b")].map((e) => e.textContent).join(","),
		flagNumPx: Math.min(...[...document.querySelectorAll(".lkn-flag.up b")].map((e) => parseFloat(getComputedStyle(e).fontSize)).concat([99])),
		mode: window.__lkn?.mode ?? window.__v2?.mode ?? null,
		plate: document.querySelector("#v2Plate")?.textContent?.replace(/\s+/g, " ").trim().slice(0, 80) ?? null,
		strip: document.querySelector("#v2Strip")?.textContent?.replace(/\s+/g, " ").trim().slice(0, 80) ?? null,
	};
}

function hostLayout() {
	const rect = (e) => {
		if (!e) return null;
		const r = e.getBoundingClientRect();
		return [r.left, r.top, r.width, r.height].map((v) => Math.round(v));
	};
	const iframe = document.querySelector("iframe");
	const section = document.querySelector("section[data-originals-floating-back]") ?? document.querySelector("main section");
	return {
		scrollY: Math.round(window.scrollY),
		scrollHeight: document.documentElement.scrollHeight,
		innerHeight: window.innerHeight,
		headerBottom: Math.round(document.querySelector("[data-top-nav]")?.getBoundingClientRect().bottom ?? -1),
		sectionClass: section?.className ?? null,
		section: rect(section),
		content: rect(document.querySelector('[data-testid="immersive-scene-content"]')),
		band: rect(document.querySelector('[data-testid="originals-demo-band"]')),
		back: rect(document.querySelector('[data-testid="originals-back-to-casino"]')),
		iframe: rect(iframe),
		iframeClass: iframe?.className ?? null,
	};
}

const browser = await puppeteer.launch({
	executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe",
	headless: true,
	args: ["--no-first-run", "--mute-audio", "--autoplay-policy=no-user-gesture-required"],
});
const report = { mode, tag, startedAt: new Date().toISOString(), runs: [] };

async function openPage(vp, path) {
	const page = await browser.newPage();
	await page.setViewport(vp);
	const log = { console: [], notFound: [], failed: [] };
	page.on("console", (m) => {
		if (m.type() === "error") log.console.push(m.text().slice(0, 300));
	});
	page.on("pageerror", (e) => log.console.push(`pageerror: ${String(e).slice(0, 300)}`));
	page.on("response", (r) => {
		if (r.status() === 404) log.notFound.push(r.url());
	});
	page.on("requestfailed", (r) => log.failed.push(`${r.url()} ${r.failure()?.errorText ?? ""}`));
	await page.goto(`${BASE}${path}`, { waitUntil: "domcontentloaded", timeout: 180_000 });
	return { page, log };
}

async function gameFrame(page) {
	await page.waitForSelector("iframe", { timeout: 120_000 });
	const handle = await page.$("iframe");
	const frame = await handle.contentFrame();
	await frame.waitForFunction(() => window.__lkn && document.querySelector("#v2Fire"), { timeout: 120_000 });
	await sleep(2500);
	return { handle, frame };
}

try {
	if (mode === "others") {
		for (const game of ["yureii", "standoff"])
			for (const [vpName, vp] of Object.entries(OTHER_VPS)) {
				const { page, log } = await openPage(vp, `/casino/${game}`);
				await page.waitForSelector("iframe", { timeout: 120_000 }).catch(() => {});
				await sleep(9000);
				const host = await page.evaluate(hostLayout);
				await page.screenshot({ path: join(EV, `${tag}-${game}-${vpName}.png`) });
				report.runs.push({ game, vp: vpName, host, console: log.console, notFound: log.notFound });
				console.log(game, vpName, JSON.stringify(host));
				await page.close();
			}
	} else {
		for (const [vpName, vp] of Object.entries(KENO_VPS)) {
			const isPhone = vp.isMobile === true;
			const { page, log } = await openPage(vp, "/casino/keno");
			const { handle, frame } = await gameFrame(page);
			const run = { vp: vpName };
			run.hostFirstView = await page.evaluate(hostLayout);
			await page.screenshot({ path: join(EV, `${tag}-keno-${vpName}-firstview.png`) });
			if (isPhone) {
				// A finger swipe that starts ON the game must scroll the page (iframe scroll chaining).
				const r = run.hostFirstView.iframe;
				const cdp = await page.createCDPSession();
				await cdp.send("Input.synthesizeScrollGesture", {
					x: Math.round(r[0] + r[2] / 2),
					y: Math.round(Math.min(vp.height - 120, r[1] + 200)),
					yDistance: -260,
					gestureSourceType: "touch",
					speed: 800,
				});
				await sleep(600);
				run.swipeOnGameScrolledTo = await page.evaluate(() => Math.round(window.scrollY));
				// Then land the frame flush under the TopNav, the way a player scrolls to it.
				await page.evaluate(() => {
					const top = document.querySelector("iframe").getBoundingClientRect().top + window.scrollY;
					const nav = document.querySelector("[data-top-nav]")?.getBoundingClientRect().bottom ?? 64;
					window.scrollTo(0, top - nav);
				});
				await sleep(500);
			}
			run.hostPlayView = await page.evaluate(hostLayout);
			run.idle = await frame.evaluate(probeInFrame, GROUPS);
			await page.screenshot({ path: join(EV, `${tag}-keno-${vpName}-play.png`) });
			// A practice round: Random picks, FIRE, wait for the settled result.
			const press = async (sel) => {
				const el = await frame.$(sel);
				if (isPhone) await el.tap();
				else await el.click();
			};
			await press("#v2Random");
			await sleep(700);
			await press("#v2Fire");
			let settled = false;
			try {
				await frame.waitForFunction(() => (window.__lkn?.mode ?? window.__v2?.mode) === "result", { timeout: 30_000 });
				settled = true;
			} catch {}
			await sleep(1500);
			run.settled = settled;
			run.settle = await frame.evaluate(probeInFrame, GROUPS);
			await page.screenshot({ path: join(EV, `${tag}-keno-${vpName}-settled.png`) });
			run.kenoNotFound = log.notFound.filter((u) => /keno/i.test(u));
			run.notFound = log.notFound;
			run.console = log.console;
			run.failed = log.failed.filter((u) => !/ERR_ABORTED/.test(u));
			report.runs.push(run);
			const h = run.hostPlayView;
			console.log(
				`${vpName} frameH=${run.idle.innerHeight} iframe=${JSON.stringify(h.iframe)} header=${h.headerBottom} swipe=${run.swipeOnGameScrolledTo ?? "-"} ` +
					`overlapsIdle=${run.idle.overlaps.length} outsideIdle=${run.idle.outside.length} overlapsSettle=${run.settle.overlaps.length} outsideSettle=${run.settle.outside.length} ` +
					`clearIdle=${run.idle.clear} clearSettle=${run.settle.clear} flagNumPx=${run.settle.flagNumPx} settled=${settled} plate="${run.settle.plate}" keno404=${run.kenoNotFound.length} consoleErr=${run.console.length}`,
			);
			await handle.dispose();
			await page.close();
		}
	}
} finally {
	writeFileSync(join(EV, `${mode}-${tag}.json`), JSON.stringify(report, null, 2));
	await browser.close();
}
