/**
 * The keno presentation is a pinned build. public/originals/keno/ and keno-document.ts must
 * be exactly what build-presentation.mjs makes from the frozen SWOOB KENO source: every file
 * on disk is in the manifest with its sha256, nothing else ships, a source whose frozen files
 * moved by one byte is refused, an anchor that no longer matches once fails the build, and a
 * fresh rebuild from the source tree is byte-identical (run where the source tree exists).
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
	copyFileSync,
	existsSync,
	mkdirSync,
	mkdtempSync,
	readdirSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import {
	KENO_DOCUMENT,
	KENO_FAIR_COPY,
} from "@/components/casino/keno/keno-document";
import { kenoDocumentFor } from "@/components/casino/keno/keno-document-resolved";
import {
	assertFrozen,
	buildKenoPresentation,
	FROZEN_MD5,
	replaceAnchored,
} from "./build-presentation.mjs";

const PLATFORM = process.cwd();
const OUT = join(PLATFORM, "public/originals/keno");
const DOC = join(PLATFORM, "components/casino/keno/keno-document.ts");
const SOURCE =
	process.env.KENO_SOURCE_DIR ??
	"C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoob-keno/output/s17-betui/b1-world/tree";
const hasSource = existsSync(join(SOURCE, "js/math.js"));

const sha256 = (bytes: Buffer) =>
	createHash("sha256").update(bytes).digest("hex");
function tree(dir: string, base = ""): string[] {
	return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
		const rel = base ? `${base}/${entry.name}` : entry.name;
		return entry.isDirectory() ? tree(join(dir, entry.name), rel) : [rel];
	});
}
const manifest = JSON.parse(
	readFileSync(join(OUT, "source-manifest.json"), "utf8"),
) as {
	frozenMd5: Record<string, string>;
	anchors: { file: string; count: number; why: string }[];
	documentSha256: string;
	rigScriptIntegrity: Record<string, string>;
	files: Record<string, string>;
};
/**
 * The paths among `rels` (relative to app/platform) that a repo ignore rule matches.
 * `--no-index` asks the rules alone, so a staged or committed file under an ignored folder is
 * still reported: such a file ships only from the machine that built it, never from a clean
 * checkout. Exit 1 means nothing matched; any other failure throws.
 */
function ignoredPaths(rels: string[]): string[] {
	try {
		return execFileSync("git", ["check-ignore", "--no-index", "--stdin"], {
			cwd: PLATFORM,
			input: rels.join("\n"),
			encoding: "utf8",
		})
			.split(/\r?\n/)
			.filter(Boolean);
	} catch (error) {
		if ((error as { status?: number }).status === 1) return [];
		throw error;
	}
}
/** The files git tracks (index, committed or staged) under public/originals/keno, relative to it. */
function trackedKenoFiles(): string[] {
	return execFileSync(
		"git",
		["ls-files", "-z", "--", "public/originals/keno"],
		{
			cwd: PLATFORM,
			encoding: "utf8",
		},
	)
		.split("\0")
		.filter(Boolean)
		.map((rel) => rel.slice("public/originals/keno/".length));
}
/** Shipped files git does not track, and tracked files no longer shipped. */
function gitDrift(shipped: string[], tracked: string[]) {
	const inGitSet = new Set(tracked);
	const onDiskSet = new Set(shipped);
	return {
		notInGit: shipped.filter((rel) => !inGitSet.has(rel)).sort(),
		notOnDisk: tracked.filter((rel) => !onDiskSet.has(rel)).sort(),
	};
}
const inGit = (() => {
	try {
		execFileSync("git", ["rev-parse", "--is-inside-work-tree"], {
			cwd: PLATFORM,
			stdio: "ignore",
		});
		return true;
	} catch {
		return false;
	}
})();
const scratch: string[] = [];
afterAll(() => {
	for (const dir of scratch) rmSync(dir, { recursive: true, force: true });
});

describe("keno pinned presentation build", () => {
	it("ships exactly the manifest's files, each with its sha256", () => {
		const onDisk = tree(OUT)
			.filter((rel) => rel !== "source-manifest.json")
			.sort();
		expect(onDisk).toEqual(Object.keys(manifest.files).sort());
		for (const rel of onDisk)
			expect(sha256(readFileSync(join(OUT, rel))), rel).toBe(
				manifest.files[rel],
			);
		expect(sha256(Buffer.from(KENO_DOCUMENT))).toBe(manifest.documentSha256);
		expect(manifest.frozenMd5).toEqual(FROZEN_MD5);
	});

	it("ships look N only: no other look, no dev probe, no perf hook, no build folder", () => {
		const files = Object.keys(manifest.files);
		expect(
			files.filter((rel) => /look-[a-d]\.|perf\.js|^_build\/|^_|\/_/.test(rel)),
		).toEqual([]);
		expect(files).not.toContain("js/round.js");
		expect(files).toContain("js/round-host.js");
		expect(KENO_DOCUMENT).not.toMatch(
			/look-[a-d]\.(?:js|css)|perf\.js|musicAB/,
		);
		expect(manifest.anchors.length).toBeGreaterThan(20);
	});

	it("the rig's dynamic scripts carry sha384 pins of the shipped bytes", () => {
		const pins = manifest.rigScriptIntegrity;
		expect(Object.keys(pins).sort()).toEqual([
			"/originals/keno/js/rig-data.js",
			"/originals/keno/runtime/spine-canvas-4.3.13/spine-canvas.min.js",
		]);
		const rig = readFileSync(join(OUT, "js/cannon-rig.js"), "utf8");
		expect(rig).not.toContain("__KENO_RIG_SCRIPT_SRI__");
		for (const [url, pin] of Object.entries(pins)) {
			const bytes = readFileSync(
				join(OUT, url.slice("/originals/keno/".length)),
			);
			expect(pin, url).toBe(
				`sha384-${createHash("sha384").update(bytes).digest("base64")}`,
			);
			expect(rig, url).toContain(pin);
		}
		expect(rig).toMatch(/\.integrity=/);
	});

	it.runIf(inGit)(
		"every shipped file and every URL the document or rig loads sits on a path git keeps",
		() => {
			// The check itself must catch an ignored path, or a pass proves nothing.
			expect(
				ignoredPaths(["public/originals/keno/vendor/probe/probe.js"]),
			).toEqual(["public/originals/keno/vendor/probe/probe.js"]);
			const shipped = tree(OUT).map((rel) => `public/originals/keno/${rel}`);
			expect(ignoredPaths(shipped)).toEqual([]);
			const rig = readFileSync(join(OUT, "js/cannon-rig.js"), "utf8");
			const urls = new Set([
				...[...KENO_DOCUMENT.matchAll(/\/originals\/keno\/[^"'\s)]+/g)].map(
					(m) => m[0],
				),
				...Object.keys(manifest.rigScriptIntegrity),
				...[...rig.matchAll(/new URL\("(\.\.?\/[^"]+\.js)"/g)].map(
					(m) => new URL(`${m[1]}`, "https://h/originals/keno/js/").pathname,
				),
			]);
			const referenced = [...urls]
				.filter((url) => url !== "/originals/keno/")
				.map((url) => `public${url}`);
			expect(referenced.length).toBeGreaterThan(10);
			for (const rel of referenced)
				expect(existsSync(join(PLATFORM, rel)), rel).toBe(true);
			expect(ignoredPaths(referenced)).toEqual([]);
		},
	);

	it.runIf(inGit)(
		"git tracks exactly the shipped tree: no file on disk that was never added, none tracked but gone",
		() => {
			const shipped = tree(OUT);
			const tracked = trackedKenoFiles();
			// The check must catch both kinds of drift, or a pass proves nothing.
			expect(
				gitDrift([...shipped, "js/never-added.js"], tracked).notInGit,
			).toEqual(["js/never-added.js"]);
			expect(
				gitDrift(shipped, [...tracked, "js/deleted.js"]).notOnDisk,
			).toEqual(["js/deleted.js"]);
			expect(tracked.length).toBeGreaterThan(100);
			expect(gitDrift(shipped, tracked)).toEqual({
				notInGit: [],
				notOnDisk: [],
			});
		},
	);

	it("the framework ground names no S11 backdrop the build does not ship", () => {
		const arcade = readFileSync(join(OUT, "framework/arcade.b1.css"), "utf8");
		expect(arcade).not.toMatch(/s11\/backdrop/);
		expect(manifest.files).not.toHaveProperty(
			"art/s11/backdrop/desktop-s11.png",
		);
	});

	it("the Fair Check sheet carries the words of its currency from first paint", () => {
		const lead = (doc: string) => /<p class="lead">([^<]*)<\/p>/.exec(doc)?.[1];
		const foot = (doc: string) =>
			/<p class="footnote">([^<]*)<\/p>/.exec(doc)?.[1];
		const usdc = kenoDocumentFor("USDC");
		const practice = kenoDocumentFor("practice");
		expect(lead(usdc)).toBe(KENO_FAIR_COPY.USDC.lead);
		expect(foot(usdc)).toBe(KENO_FAIR_COPY.USDC.foot);
		expect(lead(practice)).toBe(KENO_FAIR_COPY.practice.lead);
		expect(foot(practice)).toBe(KENO_FAIR_COPY.practice.foot);
		expect(practice).not.toContain(KENO_FAIR_COPY.USDC.lead);
		expect(usdc).not.toContain(KENO_FAIR_COPY.practice.lead);
		expect(`${usdc}${practice}`).not.toMatch(/__KENO_FAIR_/);
		// look N sets the same words on boot, so the swap changes nothing.
		const look = readFileSync(join(OUT, "ui-s17/look-n.js"), "utf8");
		for (const copy of Object.values(KENO_FAIR_COPY)) {
			expect(look).toContain(copy.lead);
			expect(look).toContain(copy.foot);
		}
	});

	it("the frame names practice play Practice credits, as the host bar does", () => {
		const look = readFileSync(join(OUT, "ui-s17/look-n.js"), "utf8");
		expect(look).toContain("Practice credits");
		// The practice Fair Check sheet says "no real money" once, on its mode line.
		expect(look.match(/Practice credits, no real money\./g) ?? []).toHaveLength(
			1,
		);
		expect(KENO_FAIR_COPY.practice.lead).not.toMatch(/money/i);
		expect(look).not.toMatch(/Demo credits|demo credits|"Receipt"|'Receipt'/);
	});

	it("the Fair Check chip, sheet title, menu entry and accessible names share one casing", () => {
		const look = readFileSync(join(OUT, "ui-s17/look-n.js"), "utf8");
		expect(look).not.toContain("Fair check");
		expect(look).toContain('fairH:"Fair Check"');
	});

	it("the practice money strip says Practice and tightens its type on short phones up to 399 px, USDC untouched", () => {
		const look = readFileSync(join(OUT, "ui-s17/look-n.js"), "utf8");
		expect(look).toMatch(
			/"#v2Strip > span:first-child em",\w+\?"USDC":"Practice"\)/,
		);
		const css = readFileSync(join(OUT, "ui-s17/look-n.b1.css"), "utf8");
		const practice =
			":not([data-keno-currency=USDC]):not(#nza):not(#nzb) #v2 #v2Strip";
		expect(css).toContain(`${practice}>span{column-gap:8px!important}`);
		expect(css).toContain(`${practice} b{font-size:14px!important}`);
		// Breakpoints measured at 1 px steps from 360 to 430 px (p4d strip sweep): 8 px label gap
		// on every short portrait width, 11/15 px type up to 399, 10.5/14 px up to 372.
		const short =
			"and (orientation:portrait)and (max-height:764px){html[data-look=n]";
		expect(css).toContain(
			`@media(max-width:1023px)${short}${practice}>span{column-gap:8px!important}}`,
		);
		expect(css).toContain(`@media(max-width:399px)${short}${practice} em{`);
		expect(css).toContain(`@media(max-width:372px)${short}${practice} em{`);
		expect(css).not.toMatch(/@media\(max-width:37[05]px\)/);
	});

	it("an anchor that does not match exactly the expected number of times fails", () => {
		expect(replaceAnchored("a b a", "b", "c", 1, "t")).toBe("a c a");
		expect(() => replaceAnchored("a b a", "a", "c", 1, "t")).toThrow(
			/expected 1, found 2/,
		);
		expect(() => replaceAnchored("a b a", "z", "c", 1, "t")).toThrow(
			/expected 1, found 0/,
		);
	});

	it.runIf(hasSource)(
		"refuses a source whose frozen files changed by one byte",
		() => {
			const dir = mkdtempSync(join(tmpdir(), "keno-frozen-"));
			scratch.push(dir);
			for (const rel of Object.keys(FROZEN_MD5)) {
				mkdirSync(dirname(join(dir, rel)), { recursive: true });
				copyFileSync(join(SOURCE, rel), join(dir, rel));
			}
			expect(() => assertFrozen(dir)).not.toThrow();
			const math = join(dir, "js/math.js");
			writeFileSync(math, `${readFileSync(math, "utf8")} `);
			expect(() => assertFrozen(dir)).toThrow(/js\/math\.js md5/);
		},
	);

	it.runIf(hasSource)(
		"a rebuild from the source tree is byte-identical to what is committed",
		() => {
			const dir = mkdtempSync(join(tmpdir(), "keno-pin-"));
			scratch.push(dir);
			const outDir = join(dir, "keno");
			const docOut = join(dir, "keno-document.ts");
			buildKenoPresentation({ sourceDir: SOURCE, outDir, docOut });
			const rebuilt = tree(outDir).sort();
			expect(rebuilt).toEqual(tree(OUT).sort());
			const differ = rebuilt.filter(
				(rel) =>
					!readFileSync(join(outDir, rel)).equals(readFileSync(join(OUT, rel))),
			);
			expect(differ).toEqual([]);
			expect(readFileSync(docOut, "utf8")).toBe(readFileSync(DOC, "utf8"));
		},
		120_000,
	);
});
