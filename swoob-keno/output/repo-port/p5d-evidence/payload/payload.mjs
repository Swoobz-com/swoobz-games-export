// node payload.mjs <port> <w>x<h> [...]
// Cold load of /casino/keno in the real Next app, DPR 3 touch, cache off. For every response under
// /originals/keno: wire bytes (loadingFinished.encodedDataLength, headers included), encoded body bytes
// (sum of dataReceived.encodedDataLength), decoded body bytes (sum of dataReceived.dataLength), the
// content-encoding, and, for comparison, the file's raw size on disk and its gzip -6 size.
import fs from "node:fs";
import { createRequire } from "node:module";
import zlib from "node:zlib";
const puppeteer = createRequire("C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/package.json")("puppeteer-core");
const PUBLIC = "C:/Users/Erstr/swoobz-keno/app/platform/public";
const [port, ...vps] = process.argv.slice(2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true, args: ["--no-first-run", "--mute-audio"] });
const report = {};
try {
	for (const vp of vps) {
		const [w, h] = vp.split("x").map(Number);
		const ctx = await b.createBrowserContext();
		const p = await ctx.newPage();
		await p.setViewport({ width: w, height: h, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
		await p.setCacheEnabled(false);
		const cdp = await p.createCDPSession();
		await cdp.send("Network.enable");
		await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
		const reqs = new Map();
		cdp.on("Network.responseReceived", (e) => {
			const hd = e.response.headers;
			const get = (k) => hd[k] ?? hd[k.toLowerCase()] ?? Object.entries(hd).find(([x]) => x.toLowerCase() === k.toLowerCase())?.[1];
			reqs.set(e.requestId, { url: e.response.url, mime: e.response.mimeType, status: e.response.status, enc: get("content-encoding") ?? "-", body: 0, decoded: 0 });
		});
		cdp.on("Network.dataReceived", (e) => { const r = reqs.get(e.requestId); if (r) { r.body += e.encodedDataLength; r.decoded += e.dataLength; } });
		const done = [];
		cdp.on("Network.loadingFinished", (e) => { const r = reqs.get(e.requestId); if (r) { r.wire = e.encodedDataLength; done.push(r); } });
		await p.goto(`http://127.0.0.1:${port}/casino/keno`, { waitUntil: "domcontentloaded", timeout: 180000 });
		await p.waitForSelector("iframe", { timeout: 120000 });
		const f = await (await p.$("iframe")).contentFrame();
		await f.waitForFunction(() => window.__lkn && document.querySelector("#v2Fire"), { timeout: 120000 });
		await sleep(6000);
		const k = done.filter((r) => r.url.includes("/originals/keno/"));
		for (const r of k) {
			const rel = decodeURIComponent(new URL(r.url).pathname);
			try { const buf = fs.readFileSync(PUBLIC + rel); r.disk = buf.length; r.gz6 = zlib.gzipSync(buf, { level: 6 }).length; } catch { r.disk = null; r.gz6 = null; }
			r.hdr = r.wire - r.body;
			r.rel = rel.replace("/originals/keno/", "");
		}
		const sum = (a, f) => a.reduce((s, r) => s + (r[f] || 0), 0);
		const kind = (u) => (/\.(webp|png|jpg|svg)$/i.test(u) ? "art" : /\.(wav|opus|m4a|mp3|ogg|webm)$/i.test(u) ? "audio" : /\.css$/.test(u) ? "css" : /\.m?js$/.test(u) ? "js" : /\.woff2?$/.test(u) ? "font" : "other");
		const byKind = {};
		for (const r of k) { const g = kind(r.rel); byKind[g] ??= { n: 0, wire: 0, body: 0, decoded: 0 }; byKind[g].n++; byKind[g].wire += r.wire; byKind[g].body += r.body; byKind[g].decoded += r.decoded; }
		const top = [...k].sort((a, c) => c.body - a.body).slice(0, 10).map((r) => ({ rel: r.rel, enc: r.enc, body: r.body, wire: r.wire, hdr: r.hdr, decoded: r.decoded, disk: r.disk, gz6: r.gz6 }));
		const all = done;
		report[vp] = {
			keno: { n: k.length, wire: sum(k, "wire"), body: sum(k, "body"), decoded: sum(k, "decoded"), headers: sum(k, "hdr"), disk: sum(k, "disk"), gz6OfCompressible: sum(k.filter((r) => /\.(js|css|svg|json|html)$/.test(r.rel)), "gz6") },
			encodings: [...new Set(k.map((r) => r.enc))],
			byKind, top,
			list: k.map((r) => [r.rel, r.enc, r.body, r.wire, r.decoded, r.disk]).sort((a, c) => c[2] - a[2]),
			pageAll: { n: all.length, wire: sum(all, "wire"), body: sum(all, "body") },
			nonKenoTop: [...all.filter((r) => !r.url.includes("/originals/keno/"))].sort((a, c) => c.wire - a.wire).slice(0, 8).map((r) => [r.url.replace(/^https?:\/\/[^/]+/, "").slice(0, 90), r.enc, r.wire]),
		};
		console.log(vp, JSON.stringify(report[vp].keno), JSON.stringify(report[vp].encodings));
		await ctx.close();
	}
} finally {
	fs.writeFileSync(new URL("./payload-real-app.json", import.meta.url), JSON.stringify(report, null, 1));
	await b.close();
}
