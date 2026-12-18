import { createRequire } from "node:module";
import fs from "node:fs";
export const EVID = "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoob-keno/output/repo-port/verify-p7c-money";
const puppeteer = createRequire("C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/package.json")("puppeteer-core");
export const BASE = `http://127.0.0.1:${process.env.PORT ?? 5512}`;
export async function launch() {
	return puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: "new", protocolTimeout: 0, args: ["--no-first-run", "--mute-audio", "--autoplay-policy=no-user-gesture-required", "--window-size=430,900"], defaultViewport: { width: 412, height: 860, deviceScaleFactor: 1, hasTouch: false } });
}
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** Open the host page, wait for the frame's engine, install in-frame recorders. */
export async function openGame(browser, query = "") {
	const page = await browser.newPage();
	const errors = [];
	page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
	page.on("console", (m) => { if (m.type() === "error") errors.push(`console: ${m.text().slice(0, 300)}`); });
	page.on("requestfailed", (r) => errors.push(`requestfailed: ${r.url()} ${r.failure()?.errorText}`));
	await page.goto(`${BASE}/?${query}`, { waitUntil: "load" });
	await page.waitForFunction("window.ENGINE_READY === true", { timeout: 60000 });
	const frame = page.frames().find((f) => f.url().includes("/frame"));
	await frame.evaluate(() => {
		const now = () => performance.timeOrigin + performance.now();
		const R = (window.REC = { ui: [], settled: [], wagerEvents: [] });
		const txt = (sel) => document.querySelector(sel)?.textContent ?? null;
		addEventListener("swoob:ui", (e) => {
			const d = e.detail || {};
			if (d.type === "state") R.last = { wager: d.wager, phase: d.phase, canStep: d.canStep, auto: d.auto, autoPlayed: d.autoPlayed, canPlay: d.canPlay, picks: (d.picks || []).length, low: d.low };
			if (d.type === "round-start" || d.type === "rearm") R.ui.push({ t: now(), type: d.type, balance: txt("#balance"), v2bal: txt(".v2-bal-v"), win: txt("#win"), bet: txt("#bet"), pace: document.documentElement.dataset.kenoPace, status: txt("#status") });
		});
		addEventListener("swoob:round-settled", (e) => R.settled.push({ t: now(), nonce: e.detail?.nonce, recovered: !!e.detail?.recovered, balance: txt("#balance"), win: txt("#win") }));
		addEventListener("swoob:set-wager", (e) => R.wagerEvents.push({ t: now(), micro: String(e.detail?.micro), type: typeof e.detail?.micro }), true);
	});
	return { page, frame, errors };
}
export const hostLog = (page) => page.evaluate(() => window.LOG);
export const rec = (frame) => frame.evaluate(() => window.REC);
export const state = (frame) => frame.evaluate(() => ({ ...window.REC.last, bet: document.querySelector("#bet")?.textContent, balance: document.querySelector("#balance")?.textContent, status: document.querySelector("#status")?.textContent, pace: document.documentElement.dataset.kenoPace, paceNext: document.documentElement.dataset.kenoPaceNext, note: document.querySelector("#kenoBetNote")?.textContent, noteHidden: document.querySelector("#kenoBetNote")?.hidden, editing: !document.querySelector("#kenoBetIn")?.hidden, autoRounds: document.querySelector("#autoRounds")?.value, autoLoss: document.querySelector("#autoLoss")?.value }));
/** Click board cells 0..n-1 through the legacy board (real click events). */
export async function pick(frame, n) {
	await frame.evaluate((n) => { const cells = document.querySelectorAll("#board .cell"); for (let i = 0; i < n; i++) cells[i].click(); }, n);
}
export const setSelect = (frame, id, value) => frame.evaluate((id, value) => { const s = document.getElementById(id); if (![...s.options].some((o) => o.value === value)) { const o = document.createElement("option"); o.value = value; o.textContent = value; s.append(o); } s.value = value; s.dispatchEvent(new Event("change", { bubbles: true })); return s.value; }, id, value);
/** The primary action exactly as the game binds it: pointerdown on #play (v2 FIRE proxies to it). */
export const fire = (frame) => frame.evaluate(() => { const b = document.getElementById("play"); if (b.disabled) return false; b.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })); return true; });
export const setPace = async (frame, pace) => { for (let i = 0; i < 3; i++) { const cur = await frame.evaluate(() => document.documentElement.dataset.kenoPaceNext); if (cur === pace) return true; await frame.evaluate(() => document.getElementById("turbo").click()); } return (await frame.evaluate(() => document.documentElement.dataset.kenoPaceNext)) === pace; };
export const save = (name, data) => fs.writeFileSync(`${EVID}/${name}`, typeof data === "string" ? data : JSON.stringify(data, (k, v) => (typeof v === "bigint" ? v.toString() : v), 1));
export const micro = (text) => { const m = /^(-?)([\d,]+)\.(\d\d)$/.exec(String(text ?? "").replace(/[^\d.,-]/g, "")); return m ? (m[1] ? -1n : 1n) * (BigInt(m[2].replace(/,/g, "")) * 1000000n + BigInt(m[3]) * 10000n) : null; };
