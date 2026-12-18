// Static verifier server on 127.0.0.1:5512. Serves the committed-identical build (rebuild/keno), the real
// frame document with the REAL host bridge inlined, and a mock host page that answers the bridge's postMessages.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
const S = path.dirname(new URL(import.meta.url).pathname.slice(1));
const ROOT = process.env.KENO_STATIC ?? `${S}/rebuild/keno`;
const W = "C:/Users/Erstr/swoobz-keno/app/platform/components/casino/keno";
const docTs = fs.readFileSync(process.env.KENO_DOC ?? `${W}/keno-document.ts`, "utf8");
const lit = /export const KENO_DOCUMENT =\s*('(?:[^'\\]|\\.)*');/.exec(docTs)[1];
const DOC = new Function(`return ${lit}`)();
const brTs = fs.readFileSync(`${W}/keno-host-bridge-source.ts`, "utf8");
const BRIDGE = new Function(`return ${/export const KENO_HOST_BRIDGE_SOURCE = (`[\s\S]*?`);/.exec(brTs)[1]}`)();
const FRAME = DOC.replace("<script data-keno-host-bridge></script>", () => `<script>${BRIDGE}</script>`)
	.replace('<html lang="en" class="gfx">', '<html lang="en" class="gfx" data-keno-currency="USDC">')
	.replace("__KENO_FAIR_LEAD__", "lead").replace("__KENO_FAIR_FOOT__", "foot");
const HOST = fs.readFileSync(`${S}/host.html`, "utf8");
const TYPES = { ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".woff2": "font/woff2", ".ogg": "audio/ogg", ".mp3": "audio/mpeg", ".txt": "text/plain", ".atlas": "text/plain", ".svg": "image/svg+xml", ".wav": "audio/wav", ".m4a": "audio/mp4" };
http.createServer((req, res) => {
	const u = new URL(req.url, "http://x");
	if (u.pathname === "/") { res.writeHead(200, { "content-type": "text/html; charset=utf-8" }); return res.end(HOST); }
	if (u.pathname === "/frame") {
		// loss=...: the same document with a tampered loss-limit select, to see what the console does with a select that has no valid choice at load
		const OFF = '<option value="off" selected>OFF</option>';
		const v = { "unset-with-off": '<option value="" selected>REQUIRED</option><option value="off">OFF</option>', "unset-no-off": '<option value="" selected>REQUIRED</option>', "bad-selected": '<option value="off">OFF</option><option value="1e3" selected>BAD</option>' }[u.searchParams.get("loss")];
		if (v && FRAME.split(OFF).length !== 2) { res.writeHead(500); return res.end("anchor lost"); }
		res.writeHead(200, { "content-type": "text/html; charset=utf-8" }); return res.end(v ? FRAME.replace(OFF, v) : FRAME);
	}
	if (u.pathname.startsWith("/originals/keno/")) {
		const rel = decodeURIComponent(u.pathname.slice("/originals/keno/".length));
		const full = path.resolve(ROOT, rel);
		if (full.startsWith(path.resolve(ROOT)) && fs.existsSync(full) && fs.statSync(full).isFile()) {
			res.writeHead(200, { "content-type": TYPES[path.extname(full)] ?? "application/octet-stream", "cache-control": "no-store" });
			return res.end(fs.readFileSync(full));
		}
	}
	res.writeHead(404); res.end("no");
}).listen(Number(process.env.PORT ?? 5512), "127.0.0.1", () => console.log(`verify-7c server pid ${process.pid} root ${ROOT}`));
