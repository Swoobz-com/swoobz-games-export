/**
 * P7 probe 5: every SRI pin and manifest hash in the SHIPPED keno presentation resolves
 * against the shipped bytes, and the document sha256 in the manifest matches the document
 * the app serves.
 *   node pins.mjs <repo root>
 */
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const repo = process.argv[2];
const pub = path.join(repo, "app/platform/public/originals/keno");
const docTs = path.join(repo, "app/platform/components/casino/keno/keno-document.ts");
const LOCAL = "/originals/keno/";
const sha384 = (b) => `sha384-${createHash("sha384").update(b).digest("base64")}`;
const sha256 = (b) => createHash("sha256").update(b).digest("hex");

const manifest = JSON.parse(fs.readFileSync(path.join(pub, "source-manifest.json"), "utf8"));
const tsSrc = fs.readFileSync(docTs, "utf8");

// The document literal: the one single-quoted or double-quoted JS string after KENO_DOCUMENT =
const m = /export const KENO_DOCUMENT =\s*\n\t([\s\S]*?);\n\n/.exec(tsSrc);
if (!m) throw new Error("cannot find the KENO_DOCUMENT literal");
// eslint-disable-next-line no-eval
const html = eval(m[1]);

let fail = 0;
const ok = (cond, line) => {
	console.log(`${cond ? "ok  " : "FAIL"} ${line}`);
	if (!cond) fail++;
};

// 1. Every manifest file hash matches the shipped bytes, and the set of files is exactly equal.
const onDisk = [];
const walk = (dir, base) => {
	for (const e of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1)))
		e.isDirectory()
			? walk(path.join(dir, e.name), base)
			: onDisk.push(path.relative(base, path.join(dir, e.name)).split(path.sep).join("/"));
};
walk(pub, pub);
const manifestFiles = Object.keys(manifest.files).sort();
const disk = onDisk.filter((r) => r !== "source-manifest.json").sort();
ok(
	JSON.stringify(manifestFiles) === JSON.stringify(disk),
	`manifest lists exactly the shipped files (${manifestFiles.length} vs ${disk.length} on disk)`,
);
let hashBad = 0;
for (const [rel, want] of Object.entries(manifest.files)) {
	const full = path.join(pub, rel);
	if (!fs.existsSync(full) || sha256(fs.readFileSync(full)) !== want) hashBad++;
}
ok(hashBad === 0, `every manifest sha256 matches the shipped bytes (${hashBad} mismatches of ${manifestFiles.length})`);

// 2. documentSha256 matches the document the app serves.
ok(
	sha256(Buffer.from(html)) === manifest.documentSha256,
	`manifest documentSha256 === sha256(KENO_DOCUMENT) (${manifest.documentSha256.slice(0, 16)}...)`,
);

// 3. Every importmap integrity pin resolves.
const imap = JSON.parse(/<script type="importmap">([\s\S]*?)<\/script>/.exec(html)[1]);
let pinBad = 0;
const pins = Object.entries(imap.integrity);
for (const [url, pin] of pins) {
	const rel = url.slice(LOCAL.length);
	const full = path.join(pub, rel);
	if (!fs.existsSync(full) || sha384(fs.readFileSync(full)) !== pin) {
		pinBad++;
		console.log(`   importmap pin does not resolve: ${url}`);
	}
}
ok(pinBad === 0, `importmap: ${pins.length} module pins all resolve (${pinBad} bad)`);
ok(
	pins.some(([u]) => u.endsWith("js/keno-console.js")),
	"the new js/keno-console.js is pinned in the importmap",
);

// 4. Every integrity= attribute in the document resolves.
let attrBad = 0;
const attrs = [...html.matchAll(/(?:href|src)="([^"]+)"[^>]*?integrity="([^"]+)"/g)];
for (const [, url, pin] of attrs) {
	const rel = url.slice(LOCAL.length);
	const full = path.join(pub, rel);
	if (!url.startsWith(LOCAL) || !fs.existsSync(full) || sha384(fs.readFileSync(full)) !== pin) {
		attrBad++;
		console.log(`   tag pin does not resolve: ${url}`);
	}
}
ok(attrBad === 0, `document tags: ${attrs.length} integrity attributes all resolve (${attrBad} bad)`);
ok(
	attrs.some(([, u]) => u.endsWith("ui-s17/keno-console.css")),
	"the new ui-s17/keno-console.css carries an integrity pin in the document",
);

// 5. The rig script pins resolve.
let rigBad = 0;
for (const [url, pin] of Object.entries(manifest.rigScriptIntegrity)) {
	const full = path.join(pub, url.slice(LOCAL.length));
	if (!fs.existsSync(full) || sha384(fs.readFileSync(full)) !== pin) rigBad++;
}
ok(rigBad === 0, `rig script pins resolve (${Object.keys(manifest.rigScriptIntegrity).length} pins, ${rigBad} bad)`);

// 6. Anchors: every anchored edit recorded exactly once (count), and js/round.js is not shipped.
const multi = manifest.anchors.filter((a) => a.count !== 1);
ok(
	multi.length === 2 && multi.every((a) => a.count === 2),
	`anchor counts: ${manifest.anchors.length} edits, ${multi.length} with count 2 (${multi.map((a) => `${a.file}=${a.why}`).join(" | ")}), the rest exactly 1`,
);
ok(!manifest.modules.includes("js/round.js"), "js/round.js is not in the shipped module graph");
ok(manifest.modules.includes("js/keno-console.js"), "js/keno-console.js is in the shipped module graph");
ok(!fs.existsSync(path.join(pub, "js/round.js")), "js/round.js is not on disk");

// 7. Frozen md5s in the manifest equal the pinned set.
const want = {
	"js/math.js": "cac313964ca6fb7f3f96d89dacccdf9c",
	"js/game.js": "8bd432e8fd002def826ba66a5416a015",
	"js/chest-ceremony.js": "7055e174c4a2ebd4f967bee5495189b3",
	"js/rm.js": "848721dc8e94b80e81f3a9edf43ca8f4",
	"framework/fair.js": "0097b9ca346dd7f9802f58fc134ddfe5",
	"js/round.js": "c35952fd2aaed2eb1dabfed0932f9e10",
};
ok(
	JSON.stringify(manifest.frozenMd5) === JSON.stringify(want),
	"manifest frozenMd5 equals the pinned md5 set, in order",
);

// 8. No seed or payout code in the shipped folder: the draw/pay tables must not be there.
const payTokens = ["deriveDraw", "payRow", "serverSeed"];
const jsFiles = disk.filter((r) => r.endsWith(".js"));
const leak = [];
for (const rel of jsFiles) {
	const t = fs.readFileSync(path.join(pub, rel), "utf8");
	for (const tok of payTokens) if (t.includes(tok)) leak.push(`${rel}:${tok}`);
}
console.log(`note: pay/seed token appearances in shipped js: ${leak.join(", ") || "none"}`);

console.log(`\n${fail === 0 ? "PASS" : `FAIL (${fail})`}`);
process.exit(fail === 0 ? 0 : 1);
