import { launch, sleep, URL0 } from "./lib.mjs";
const b = await launch();
try {
	const p = await b.newPage(); await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
	p.on("pageerror", (e) => console.log("pageerror", e.message)); p.on("console", (m) => console.log("console", m.type(), m.text().slice(0, 200)));
	p.on("requestfailed", (r) => console.log("reqfail", r.url(), r.failure()?.errorText));
	p.on("response", (r) => { if (r.status() >= 400) console.log("http", r.status(), r.url()); });
	await p.goto(URL0, { waitUntil: "load" }); await sleep(8000);
	const el = await p.$("iframe"); const f = await el.contentFrame();
	console.log(await f.evaluate(() => ({ lkn: !!window.__lkn, fire: !!document.querySelector("#v2Fire"), st: document.documentElement.dataset.roundState, cls: document.documentElement.className, kh: !!window.kenoHost })));
	console.log(await p.evaluate(() => ({ msgs: window.__H?.msgs, bal: String(window.__H?.balance) })));
} finally { await b.close(); }
