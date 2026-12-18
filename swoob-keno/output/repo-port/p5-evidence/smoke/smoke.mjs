// P5 real Next smoke: /casino/keno and the lobby tile at 390x844 and 1440x900.
// node smoke.mjs  (dev server already on 127.0.0.1:5495)
import { writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const req = createRequire(
	"C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/package.json",
);
const puppeteer = req("puppeteer-core");
const OUT = dirname(fileURLToPath(import.meta.url));
const EV = dirname(OUT);
const BASE = "http://127.0.0.1:5495";
const VIEWPORTS = {
	phone: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
	desktop: { width: 1440, height: 900, deviceScaleFactor: 1 },
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({
	executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe",
	headless: true,
	args: ["--no-first-run", "--mute-audio", "--autoplay-policy=no-user-gesture-required"],
});
const report = { startedAt: new Date().toISOString(), base: BASE, runs: [] };
try {
	for (const [vpName, vp] of Object.entries(VIEWPORTS)) {
		// ---------- route ----------
		{
			const page = await browser.newPage();
			await page.setViewport(vp);
			const console_ = [];
			const failed = [];
			const notFound = [];
			page.on("console", (m) => {
				if (m.type() === "error" || m.type() === "warning")
					console_.push({ type: m.type(), text: m.text().slice(0, 400), url: m.location()?.url ?? null });
			});
			page.on("pageerror", (e) => console_.push({ type: "pageerror", text: String(e).slice(0, 400) }));
			page.on("requestfailed", (r) => failed.push({ url: r.url(), err: r.failure()?.errorText }));
			page.on("response", (r) => {
				if (r.status() === 404) notFound.push(r.url());
			});
			const resp = await page.goto(`${BASE}/casino/keno`, { waitUntil: "domcontentloaded", timeout: 240000 });
			const run = { viewport: vpName, page: "/casino/keno", status: resp?.status() ?? null };
			// Shell + frame boot.
			await page.waitForSelector("iframe", { timeout: 180000 }).catch(() => null);
			await sleep(4000);
			run.shell = await page.evaluate(() => ({
				backLink: !!document.querySelector('[data-testid="originals-back-to-casino"]'),
				iframes: [...document.querySelectorAll("iframe")].map((f) => ({ title: f.title, w: f.clientWidth, h: f.clientHeight })),
				practiceText: /practice/i.test(document.body.innerText),
				bodyText: document.body.innerText.slice(0, 600),
			}));
			const frameHandle = await page.$("iframe");
			const frame = frameHandle ? await frameHandle.contentFrame() : null;
			run.frameBooted = false;
			run.round = null;
			if (frame) {
				// Wait for the board numbers to exist inside the frame.
				const booted = await frame
					.waitForFunction(() => document.querySelectorAll("[data-n], .num, .tile, button").length > 20, { timeout: 120000 })
					.then(() => true)
					.catch(() => false);
				run.frameBooted = booted;
				await sleep(2500);
				await page.screenshot({ path: join(EV, `route-${vpName}-booted.png`) });
				run.frameProbe = await frame.evaluate(() => {
					const buttons = [...document.querySelectorAll("button")].map((b) => ({
						id: b.id, cls: String(b.className).slice(0, 60), text: (b.innerText || b.getAttribute("aria-label") || "").trim().slice(0, 30),
						vis: !!(b.offsetWidth || b.offsetHeight),
					}));
					return { title: document.title, nButtons: buttons.length, sample: buttons.filter((b) => b.vis).slice(0, 40) };
				});
				// Practice round: tap Quick pick / Random if present, else pick 3 numbers, then the fire/play button.
				const roundResult = await frame.evaluate(async () => {
					const wait = (ms) => new Promise((r) => setTimeout(r, ms));
					const vis = (el) => !!el && !!(el.offsetWidth || el.offsetHeight);
					const btns = () => [...document.querySelectorAll("button")].filter(vis);
					const find = (re) => btns().find((b) => re.test(`${b.id} ${b.className} ${b.innerText} ${b.getAttribute("aria-label") ?? ""}`));
					const log = [];
					const quick = find(/quick ?pick|random|auto ?pick|lucky/i);
					if (quick) { quick.click(); log.push(`quick:${quick.id || quick.innerText.trim()}`); await wait(600); }
					else {
						const cells = [...document.querySelectorAll("[data-n]")].filter(vis).slice(0, 3);
						for (const c of cells) { c.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })); c.click(); await wait(200); }
						log.push(`cells:${cells.length}`);
					}
					const before = document.body.innerText;
					const fire = document.getElementById("v2Fire") ?? find(/fire|play|draw|bet|spin/i);
					if (!fire) return { log, fired: false };
					log.push(`fire:${fire.id || fire.innerText.trim()}`);
					fire.click();
					return { log, fired: true, beforeLen: before.length };
				});
				run.round = roundResult;
				if (roundResult.fired) {
					// Settled: wait for a result readout (WIN / hits) to change and the fire button to re-enable.
					const settled = await frame
						.waitForFunction(
							() => {
								const t = document.body.innerText;
								const fire = document.getElementById("v2Fire");
								return /hit|win|won|paid|no win|0\.00/i.test(t) && (!fire || !fire.disabled);
							},
							{ timeout: 60000, polling: 500 },
						)
						.then(() => true)
						.catch(() => false);
					await sleep(9000);
					run.round.settledSignal = settled;
					run.round.after = await frame.evaluate(() => ({
						text: document.body.innerText.replace(/\s+/g, " ").slice(0, 900),
						hostCalls: window.__kenoHostCalls ?? null,
					}));
					await page.screenshot({ path: join(EV, `route-${vpName}-settled.png`) });
				}
			}
			run.consoleErrors = console_;
			run.requestFailed = failed;
			run.notFound = notFound;
			run.kenoNotFound = notFound.filter((u) => /keno/i.test(u));
			report.runs.push(run);
			await page.close();
		}
		// ---------- lobby ----------
		{
			const page = await browser.newPage();
			await page.setViewport(vp);
			const console_ = [];
			const notFound = [];
			page.on("console", (m) => {
				if (m.type() === "error") console_.push({ type: "error", text: m.text().slice(0, 400), url: m.location()?.url ?? null });
			});
			page.on("pageerror", (e) => console_.push({ type: "pageerror", text: String(e).slice(0, 400) }));
			page.on("response", (r) => {
				if (r.status() === 404) notFound.push(r.url());
			});
			const resp = await page.goto(`${BASE}/casino`, { waitUntil: "domcontentloaded", timeout: 240000 });
			await sleep(12000);
			const run = { viewport: vpName, page: "/casino", status: resp?.status() ?? null };
			run.tile = await page.evaluate(() => {
				const links = [...document.querySelectorAll('a[href="/casino/keno"], a[href$="/casino/keno"]')];
				const imgs = [...document.querySelectorAll('img[src*="keno-tile"], img[srcset*="keno-tile"]')];
				const text = document.body.innerText;
				const el = links[0] ?? imgs[0] ?? null;
				if (el) el.scrollIntoView({ block: "center" });
				return {
					links: links.length,
					imgs: imgs.map((i) => ({ src: i.currentSrc || i.src, w: i.naturalWidth })),
					hasRtpString: text.includes("RTP 96.1-96.8%") || text.includes("96.1-96.8%"),
					rtpSnippets: [...text.matchAll(/[^\n]{0,30}96\.1-96\.8%[^\n]{0,30}/g)].map((m) => m[0]),
					hasTitle: /SWOOB KENO/i.test(text),
				};
			});
			await sleep(1500);
			await page.screenshot({ path: join(EV, `lobby-${vpName}-tile.png`) });
			run.consoleErrors = console_;
			run.notFound = notFound;
			run.kenoNotFound = notFound.filter((u) => /keno/i.test(u));
			report.runs.push(run);
			await page.close();
		}
	}
	// ---------- detail branch: /casino/keno owns the route; [gameId] never sees it ----------
} finally {
	await browser.close();
	report.finishedAt = new Date().toISOString();
	writeFileSync(join(OUT, "smoke.json"), JSON.stringify(report, null, 2));
}
console.log(JSON.stringify(report.runs.map((r) => ({ vp: r.viewport, page: r.page, status: r.status, booted: r.frameBooted, round: r.round?.settledSignal, tile: r.tile, kenoNotFound: r.kenoNotFound?.length, errors: r.consoleErrors?.length })), null, 1));
