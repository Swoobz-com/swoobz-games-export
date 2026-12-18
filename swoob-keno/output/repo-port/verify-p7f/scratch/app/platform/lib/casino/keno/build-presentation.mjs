// biome-ignore-all lint/suspicious/noTemplateCurlyInString: the anchors are source text from the frozen game, matched byte for byte
/**
 * Rebuild the SWOOB KENO presentation (look N, payload-reduced build B1) for the Swoobz host.
 *
 *   SOURCE_DIR=<swoob-keno>/output/s17-betui/b1-world/tree node app/platform/lib/casino/keno/build-presentation.mjs
 *
 * Writes public/originals/keno/ and components/casino/keno/keno-document.ts. KENO_BUILD_OUT and
 * KENO_DOC_OUT redirect both (the pin test rebuilds into a temp folder and diffs).
 *
 * Rules: the frozen source files are md5-asserted before anything is read; every source edit is an
 * exact anchored replacement that must match the stated number of times or the build fails; no
 * outcome, seed or payout code is shipped (js/round.js is replaced by round-host.js, which asks the
 * host); only look N ships; dev hooks, the look switch, the perf meter and the music test switch
 * are removed. JS and CSS are minified with the workspace esbuild; art and audio bytes are copied
 * unchanged.
 */
import { createHash } from "node:crypto";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const fromVitest = createRequire(require.resolve("vitest/package.json"));
const fromVite = createRequire(fromVitest.resolve("vite/package.json"));
const { transformSync } = fromVite("esbuild");

/** The frozen files of verified look N3 / B1 (HANDOFF "B1 VERIFIED PASS"). */
export const FROZEN_MD5 = Object.freeze({
	"js/math.js": "cac313964ca6fb7f3f96d89dacccdf9c",
	"js/game.js": "8bd432e8fd002def826ba66a5416a015",
	"js/chest-ceremony.js": "7055e174c4a2ebd4f967bee5495189b3",
	"js/rm.js": "848721dc8e94b80e81f3a9edf43ca8f4",
	"framework/fair.js": "0097b9ca346dd7f9802f58fc134ddfe5",
	"js/round.js": "c35952fd2aaed2eb1dabfed0932f9e10",
});

const LOCAL = "/originals/keno/";
const ENTRY_MODULES = [
	"ui-v2/v2.js",
	"js/game.js",
	"ui-s17/looks.js",
	"ui-s17/look-n.js",
];
/** Loaded with a classic script tag (no import/export); their top-level names stay global. */
const CLASSIC = new Set(["js/keno-audio.js", "js/rig-data.js"]);
const STYLES = [
	"framework/arcade.b1.css",
	"styles.b1.css",
	"ui-v2/v2.b1.css",
	"ui-s17/looks.b1.css",
	"ui-s17/look-n.b1.css",
	"ui-s17/keno-console.css",
];
/**
 * Files written for the Swoobz host, not taken from the source tree: shipped path to the file
 * in lib/casino/keno/presentation/. round-host.js replaces js/round.js; keno-console.js and
 * keno-console.css carry the console additions (speed, typed bet, custom rounds, loss limit
 * Off, the wheel turn on every fire).
 */
const HOST_FILES = Object.freeze({
	"js/round-host.js": "round-host.js",
	"js/keno-console.js": "keno-console.js",
	"ui-s17/keno-console.css": "keno-console.css",
});
/** Files look N fetches outside art-b1 (measured in qa-verify-b1 pay-*.json, plus the CSS-named shot FX). */
const RUNTIME_EXTRAS = Object.freeze([
	// The B1 pass kept this JPG on purpose: its WebP failed the SSIM "looks the same" gate.
	"art-s17/nautilus/nau-backdrop-desktop.jpg",
	"art/r3/deck/chest_coins.png",
	"art/r3/fx/muzzle_0.png",
	"art/r3/fx/muzzle_1.png",
	"art/r3/fx/muzzle_2.png",
	"art/r3/fx/shell_0.png",
	"art/r3/fx/splash_0.png",
	"art/r3/fx/splash_1.png",
	"art/r3/fx/splash_2.png",
	"art/r3/fx/splash_3.png",
	"fonts/b1/lilitaone-b1.woff2",
	"fonts/b1/rubik-wght-b1.woff2",
	"fonts/Rubik-OFL.txt",
]);
const DASH = /[\u2013\u2014\u2015]|&mdash;|&ndash;/i;
const LF = String.fromCharCode(10);
const CRLF = String.fromCharCode(13, 10);

const md5 = (bytes) => createHash("md5").update(bytes).digest("hex");
const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");
const sri = (bytes) =>
	`sha384-${createHash("sha384").update(bytes).digest("base64")}`;

/** Exact anchored replacement: `before` must occur exactly `count` times. */
export function replaceAnchored(text, before, after, count = 1, label = "") {
	const found = text.split(before).length - 1;
	if (found !== count)
		throw new Error(
			`keno build anchor ${label} expected ${count}, found ${found}: ${before.slice(0, 120)}`,
		);
	return text.split(before).join(after);
}

/**
 * A string literal in the quote style the repo formatter (biome) prints: double quotes unless
 * the text holds more double than single quotes. JSON escapes are valid JS escapes.
 */
function tsStringLiteral(text) {
	const doubles = text.split('"').length;
	const singles = text.split("'").length;
	const json = JSON.stringify(text);
	if (doubles <= singles) return json;
	const body = json.slice(1, -1).replaceAll('\\"', '"').replaceAll("'", "\\'");
	return `'${body}'`;
}

/** Refuse a source tree whose frozen files differ by a single byte. */
export function assertFrozen(sourceDir) {
	for (const [file, want] of Object.entries(FROZEN_MD5)) {
		const full = path.join(sourceDir, file);
		if (!fs.existsSync(full)) throw new Error(`keno source is missing ${file}`);
		const got = md5(fs.readFileSync(full));
		if (got !== want)
			throw new Error(`keno frozen file ${file} md5 ${got}, expected ${want}`);
	}
}

const unit = "const KENO_UNIT = KENO_USDC ? 'USDC' : 'credits';";
/**
 * The Fair Check lead and footnote per currency. look-n.js sets them on boot and the document
 * carries the same words from first paint (keno-document-resolved.ts fills the two tokens).
 */
export const FAIR_COPY = Object.freeze({
	USDC: Object.freeze({
		lead: "The server locked this session with the code below before your first bet. When you close the session it reveals the secret, and this sheet checks every round you played here.",
		foot: "The lock is a SHA-256 hash of the session secret. A round this device did not record is listed, not guessed.",
	}),
	practice: Object.freeze({
		lead: "Practice play has no server lock to check.",
		foot: "In USDC play the server locks the session before your first bet, and this sheet checks it after you close the session.",
	}),
});
const FAIR_LEAD_TOKEN = "__KENO_FAIR_LEAD__";
const FAIR_FOOT_TOKEN = "__KENO_FAIR_FOOT__";
/** Replaced by the sha384 pins of the two scripts js/cannon-rig.js adds at run time. */
const RIG_SRI_TOKEN = "__KENO_RIG_SCRIPT_SRI__";
/**
 * The Spine runtime sits in vendor/ in the source tree, but the repo .gitignore drops every
 * vendor/ folder, so a shipped vendor/ copy would exist only on the machine that built it and
 * 404 from a clean checkout. The build writes it to runtime/ instead, bytes unchanged.
 */
const SPINE_SOURCE_DIR = "vendor/spine-canvas-4.3.13";
const SPINE_SHIPPED_DIR = "runtime/spine-canvas-4.3.13";
/** The shipped path of a source file: only the Spine runtime folder moves. */
const shippedPath = (rel) =>
	rel.startsWith(`${SPINE_SOURCE_DIR}/`)
		? `${SPINE_SHIPPED_DIR}${rel.slice(SPINE_SOURCE_DIR.length)}`
		: rel;
/** Source paths of the two scripts the rig adds at run time. */
const RIG_SCRIPTS = Object.freeze([
	"js/rig-data.js",
	`${SPINE_SOURCE_DIR}/spine-canvas.min.js`,
]);
/** Every source edit, with the reason. [file, before, after, count, why] */
const EDITS = [
	// js/game.js
	[
		"js/game.js",
		"import { createRound, WAGER_LADDER } from './round.js';",
		"import { createRound, WAGER_LADDER, renderFairCheck } from './round-host.js';",
		1,
		"the host asks for every round; round.js minted its own server seed",
	],
	[
		"js/game.js",
		"const DEV = location.protocol === 'file:' || ['localhost', '127.0.0.1'].includes(location.hostname);",
		"const DEV = false;",
		1,
		"dev hooks (forceDraw, serverSeeds, probes) keyed on the hostname are off on every host",
	],
	[
		"js/game.js",
		"'pick 1\u201310 numbers'",
		"'pick 1 to 10 numbers'",
		1,
		"player copy without a dash",
	],
	[
		"js/game.js",
		"$('share').addEventListener('click', () => { const outcome = round.get().history[0]; if (outcome) C.shareOutcome(outcome, GAME_NAME, toastN); });\n$('clientSeed').addEventListener('change', event => { if (round.setClientSeed(event.target.value.trim())) C.toast(toastN, 'CLIENT SEED SET'); else event.target.value = round.get().clientSeed; });\n",
		"",
		1,
		"no share link and no client seed field: the host session makes the seeds",
	],
	[
		"js/game.js",
		"async function openReceipt(outcome) {\n  const state = round.get();\n  $('clientSeed').value = state.clientSeed; $('clientSeed').disabled = state.phase !== 'pick';\n  await C.renderReceipt($('receipt'), outcome, { nextHash: state.serverSeedHashHex, money: MONEY, justPlayed: !!outcome && outcome.nonce === state.nonce - 1 });\n  $('share').disabled = !outcome;\n  drawers.open('dFair');\n}",
		"async function openReceipt() {\n  drawers.open('dFair');\n  await renderFairCheck($('receipt'));\n}",
		1,
		"Fair Check shows the host's view: the session lock at once, the checked rounds after close",
	],
	[
		"js/game.js",
		"const shared = C.linkToReceipt(location.search);",
		"const shared = null;",
		1,
		"no self-verified shared receipt links (they re-derived a locally minted seed)",
	],
	[
		"js/game.js",
		"const btnMusic = $('musicAB');\nconst musicB = () => String(A.getMusic()).toLowerCase() === 'b';   // the module reports 'A' / 'B'\nconst showMusic = () => { const m = musicB() ? 'B' : 'A'; btnMusic.textContent = 'MUSIC ' + m; btnMusic.setAttribute('aria-label', `test switch: background music ${m} (tap for ${m === 'A' ? 'B' : 'A'})`); };\nbtnMusic.addEventListener('click', () => { A.unlock(); A.setMusic(musicB() ? 'a' : 'b'); showMusic(); });\nA.onChange?.(showMusic); showMusic();\n",
		"",
		1,
		"the temporary music A/B test switch is a dev probe (REMOVE BEFORE ANY PUBLICATION)",
	],
	// ui-v2/v2.js
	[
		"ui-v2/v2.js",
		"from '../js/round.js';",
		"from '../js/round-host.js';",
		1,
		"same ladder from the host round module",
	],
	[
		"ui-v2/v2.js",
		"`${c.lo}\u2013${c.hi} hits`",
		"`${c.lo}-${c.hi} hits`",
		1,
		"chart range without a dash (look-n.js parses it, edited to match)",
	],
	// ui-s17/looks.js
	[
		"ui-s17/looks.js",
		"let look = LOOKS.includes(fromUrl) ? fromUrl : 'n';",
		"let look = 'n';",
		1,
		"only look N ships",
	],
	[
		"ui-s17/looks.js",
		"document.body.appendChild(chip);",
		"",
		1,
		"the dev look switch chip is never placed",
	],
	// ui-s17/look-n.js
	[
		"ui-s17/look-n.js",
		"import * as M from '../js/math.js';",
		`import * as M from '../js/math.js';\nconst KENO_USDC = document.documentElement.dataset.kenoCurrency === 'USDC';\n${unit}`,
		1,
		"the host marks USDC play on <html>; practice keeps the practice wording",
	],
	[
		"ui-s17/look-n.js",
		'<p class="lkn-unitline">Every amount here is demo credits. No real money is played.</p>',
		"<p class=\"lkn-unitline\">${KENO_USDC ? 'Every amount here is USDC. This is real money play.' : 'Every amount here is practice credits. No real money is played.'}</p>",
		1,
		"never tell a USDC player that no real money is played",
	],
	[
		"ui-s17/look-n.js",
		"<p>Deposit limits, loss limits and time-outs arrive with cash play.</p>",
		"<p>${KENO_USDC ? 'Set deposit limits, loss limits and time-outs in Responsible play.' : 'Deposit limits, loss limits and time-outs arrive with cash play.'}</p>",
		1,
		"USDC play already has the platform limits",
	],
	[
		"ui-s17/look-n.js",
		"const unit = mk('span', 'lkn-unit', 'Demo'); unit.title = 'Demo credits: no real money';",
		"const unit = mk('span', 'lkn-unit', KENO_USDC ? 'USDC' : 'Practice'); unit.title = KENO_USDC ? 'USDC, real money' : 'Practice credits: no real money';",
		1,
		"balance unit chip names the real unit",
	],
	// js/pay-disclosure.js
	[
		"js/pay-disclosure.js",
		"    const floor = num / den, ceil = (num + den - 1n) / den;\n    if (rtpMin === null || floor < rtpMin) rtpMin = floor;\n    if (rtpMax === null || ceil > rtpMax) rtpMax = ceil;",
		"    const floor = num / den;   // bps, BigInt floor of the exact rational: a printed RTP is never above the proven return\n    if (rtpMin === null || floor < rtpMin) rtpMin = floor;\n    if (rtpMax === null || floor > rtpMax) rtpMax = floor;",
		1,
		"every RTP figure the pay sheet and the chip print is a floor of the exact rational (the top end was ceiled: classic printed 96.56% for an exact 96.5587%)",
	],
	[
		"ui-s17/look-n.js",
		"const pct1 = bps => { const t = Number(bps) / 100; return t.toFixed(1); };",
		"const pct1 = bps => `${bps / 100n}.${(bps % 100n) / 10n}`;   // bps (BigInt, >= 0) to one decimal, floored: the chip never shows more than the exact return",
		1,
		"the RTP chip floors at one decimal like the lobby tile (classic reads 96.1, not 96.2, for an exact 96.17%), in BigInt with no float",
	],
	[
		"ui-s17/look-n.js",
		"`${pct1(d.rtpMinBps)}\u2013${pct1(d.rtpMaxBps)}%`",
		"`${pct1(d.rtpMinBps)}-${pct1(d.rtpMaxBps)}%`",
		1,
		"RTP range without a dash",
	],
	[
		"ui-s17/look-n.js",
		"`credits back on a ${fmt(S.wager)} bet`",
		"`${KENO_UNIT} back on a ${fmt(S.wager)} bet`",
		1,
		"unit word",
	],
	[
		"ui-s17/look-n.js",
		"`Pays ${fmt(pay)} credits now`",
		"`Pays ${fmt(pay)} ${KENO_UNIT} now`",
		1,
		"unit word",
	],
	[
		"ui-s17/look-n.js",
		"slateSet('result', signed(net), 'credits',",
		"slateSet('result', signed(net), KENO_UNIT,",
		1,
		"unit word",
	],
	[
		"ui-s17/look-n.js",
		"`Top pay ${fmt(f.top)} credits`",
		"`Top pay ${fmt(f.top)} ${KENO_UNIT}`",
		2,
		"unit word",
	],
	[
		"ui-s17/look-n.js",
		"`${run.rounds} round${run.rounds === 1 ? '' : 's'}, net ${signed(run.net)} credits`",
		"`${run.rounds} round${run.rounds === 1 ? '' : 's'}, net ${signed(run.net)} ${KENO_UNIT}`",
		1,
		"unit word",
	],
	[
		"ui-s17/look-n.js",
		"setCopy('#v2Strip > span:first-child em', 'Demo credits');",
		"setCopy('#v2Strip > span:first-child em', KENO_USDC ? 'USDC' : 'Practice');",
		1,
		"the strip label names the unit in one word, like USDC: 'Practice credits' collided with THIS ROUND at 375 px and below",
	],
	[
		"ui-s17/look-n.js",
		"'<span class=\"lkn-pill\">Demo</span><span>Demo credits, no real money.</span>'",
		"(KENO_USDC ? '<span class=\"lkn-pill\">USDC</span><span>Real money play.</span>' : '<span class=\"lkn-pill\">Practice</span><span>Practice credits, no real money.</span>')",
		1,
		"Fair Check names the mode",
	],
	[
		"ui-s17/look-n.js",
		"  fairH: 'Fair check',",
		"  fairH: 'Fair Check',",
		1,
		"sheet title matches the Fair Check chip",
	],
	[
		"ui-s17/look-n.js",
		"openFair: 'Fair check'",
		"openFair: 'Fair Check'",
		1,
		"menu entry matches the Fair Check chip",
	],
	[
		"ui-s17/look-n.js",
		"['RTP', 'Over a very large number of rounds the game pays back about 96 credits for every 100 bet. One round can land far above or below that.'],\n  ['Credits', 'All amounts are demo credits.'],",
		"['RTP', KENO_USDC ? 'Over a very large number of rounds the game pays back about 96 USDC for every 100 USDC bet. One round can land far above or below that.' : 'Over a very large number of rounds the game pays back about 96 credits for every 100 bet. One round can land far above or below that.'],\n  KENO_USDC ? ['Money', 'All amounts are USDC.'] : ['Credits', 'All amounts are practice credits.'],",
		1,
		"rules name the real unit",
	],
	[
		"ui-s17/look-n.js",
		"fairLead: 'The draw was locked before you pressed FIRE. This page works it out again from the codes below.',",
		`fairLead: KENO_USDC ? '${FAIR_COPY.USDC.lead}' : '${FAIR_COPY.practice.lead}',`,
		1,
		"Fair Check lead tells the truth for each mode (owner ruling F1)",
	],
	[
		"ui-s17/look-n.js",
		"fairFoot: 'Before each round the server seed is locked as a hash and shown after. In this demo the seed is made on your device; a live host makes and locks it on its server.',",
		`fairFoot: KENO_USDC ? '${FAIR_COPY.USDC.foot}' : '${FAIR_COPY.practice.foot}',`,
		1,
		"Fair Check footnote tells the truth for each mode",
	],
	[
		"ui-s17/look-n.js",
		"codesBox.innerHTML = '<h4>Check this round yourself</h4><p>These codes rebuild the draw. Copy them and check anywhere: the receipt only matches the numbers you played.</p>';",
		"codesBox.innerHTML = '<h4>Check the session yourself</h4><p>This lock was set before your first bet. When the session closes, the revealed secret must hash to it.</p>';",
		1,
		"the code box now holds the session lock",
	],
	[
		"ui-s17/look-n.js",
		"'next hash': 'Next hash' });",
		"'next hash': 'Next hash', 'SESSION LOCK': 'Session lock', 'STATUS': 'Status', 'ROUNDS': 'Rounds', 'NOT RECORDED': 'Not recorded' });",
		1,
		"labels of the host Fair Check lines",
	],
	[
		"ui-s17/look-n.js",
		"'Next hash': 'Next lock' });",
		"'Next hash': 'Next lock', 'Session lock': 'Session lock' });",
		1,
		"the session lock is a code row",
	],
	[
		"ui-s17/look-n.js",
		"/(\\d+)(?:\u2013(\\d+))?/",
		"/(\\d+)(?:-(\\d+))?/",
		1,
		"parses the chart range written by v2.js",
	],
	[
		"ui-s17/look-n.js",
		"seal.querySelector('.lkn-cap').textContent = 'Receipt';",
		"seal.querySelector('.lkn-cap').textContent = 'Fair Check';",
		1,
		"the chip opens the Fair Check sheet in both modes (session lock in USDC, the practice note otherwise), never a per-round receipt",
	],
	[
		"ui-s17/look-n.js",
		"seal.setAttribute('aria-label', 'Fair check: the locked draw and your receipt');",
		"seal.setAttribute('aria-label', KENO_USDC ? 'Fair Check: the session lock and how your rounds are checked' : 'Fair Check: how practice rounds work');",
		1,
		"the chip's accessible name says what the sheet holds",
	],
	[
		"ui-s17/look-n.js",
		"receipt2.setAttribute('aria-label', 'Receipt');",
		"receipt2.setAttribute('aria-label', 'Fair Check');",
		1,
		"the sheet's list is the Fair Check, not a receipt",
	],
	// js/cannon-rig.js
	[
		"js/cannon-rig.js",
		"const RUNTIME_URL = new URL('../vendor/spine-canvas-4.3.13/spine-canvas.min.js', import.meta.url);",
		"const RUNTIME_URL = new URL('../runtime/spine-canvas-4.3.13/spine-canvas.min.js', import.meta.url);",
		1,
		"the Spine runtime ships under runtime/: the repo ignores every vendor/ folder, so a vendor/ copy never reaches a clean checkout",
	],
	[
		"js/cannon-rig.js",
		"const DATA_URL = new URL('./rig-data.js', import.meta.url);",
		`const DATA_URL = new URL('./rig-data.js', import.meta.url);\nconst KENO_SCRIPT_SRI = ${RIG_SRI_TOKEN};`,
		1,
		"the rig's two dynamic scripts get sha384 pins (filled in by the build once their bytes are known)",
	],
	[
		"js/cannon-rig.js",
		"    script.src = url.href;\n    script.async = true;",
		"    const integrity = KENO_SCRIPT_SRI[url.pathname];\n    if (!integrity) { reject(new Error(`no integrity pin for ${url.href}`)); return; }\n    script.integrity = integrity;\n    script.src = url.href;\n    script.async = true;",
		1,
		"a tampered or unpinned rig script is refused (same origin, so no crossorigin attribute is needed); the rig then falls back as on any load failure",
	],
	// framework/arcade.b1.css
	[
		"framework/arcade.b1.css",
		"html.gfx .ground { background: #168fa5 url('../art/s11/backdrop/desktop-s11.png') center / cover no-repeat; }",
		"html.gfx .ground { background: #168fa5 center / cover no-repeat; }",
		1,
		"the S11 desktop PNG is not shipped (look N paints the desktop ground from nau-backdrop-desktop.jpg); keeps color, position and size, drops the url that 404ed before look-n.b1.css applied",
	],
	[
		"framework/arcade.b1.css",
		"html.gfx .ground { background: #168fa5 url('../art/s11/backdrop/desktop-s11-half.png') 50% 34% / cover no-repeat; }",
		"html.gfx .ground { background: #168fa5 50% 34% / cover no-repeat; }",
		1,
		"the S11 half PNG is not shipped (look N sets the phone ground image to its B1 WebP); keeps color, position and size, drops the url that 404ed before look-n.b1.css applied",
	],
	// ui-s17/look-n.b1.css
	[
		"ui-s17/look-n.b1.css",
		'  html[data-look="n"]:not(#nza):not(#nzb) #v2 #v2Strip { grid-template-columns: auto auto !important; }\n}\n',
		'  html[data-look="n"]:not(#nza):not(#nzb) #v2 #v2Strip { grid-template-columns: auto auto !important; }\n}\n@media (max-width: 1023px) and (orientation: portrait) and (max-height: 764px) {\n  html[data-look="n"]:not([data-keno-currency="USDC"]):not(#nza):not(#nzb) #v2 #v2Strip > span { column-gap: 8px !important; }\n}\n@media (max-width: 399px) and (orientation: portrait) and (max-height: 764px) {\n  html[data-look="n"]:not([data-keno-currency="USDC"]):not(#nza):not(#nzb) #v2 #v2Strip em { font-size: 11px !important; letter-spacing: .02em !important; }\n  html[data-look="n"]:not([data-keno-currency="USDC"]):not(#nza):not(#nzb) #v2 #v2Strip b { font-size: 15px !important; }\n}\n@media (max-width: 372px) and (orientation: portrait) and (max-height: 764px) {\n  html[data-look="n"]:not([data-keno-currency="USDC"]):not(#nza):not(#nzb) #v2 #v2Strip em { font-size: 10.5px !important; }\n  html[data-look="n"]:not([data-keno-currency="USDC"]):not(#nza):not(#nzb) #v2 #v2Strip b { font-size: 14px !important; }\n}\n',
		1,
		"practice money strip fits on short phones: 8 px between label and value on every short portrait width, type 11/15 px up to 399 px and 10.5/14 px up to 372 px, so 99999.99 next to +99999.99 or 9999.99 below zero keeps 8 px between every text box inside the end caps at 360 to 430 px (measured 1 px steps); the USDC strip is unchanged",
	],
	[
		"ui-s17/look-n.js",
		`let lastLay = '', revealT = 0, geo = null;
function layout() {
  if (!isN() || !boardEl) return;
  if (doc.dataset.lknPhase === 'draw') return;   // never during a draw
`,
		`let lastLay = '', revealT = 0, geo = null;
/* short-frame fit (phone, host frames of 664 to 796 px): the rope and pennants hang from the top of the frame while the board docks above the risk rail, so on a short frame the
 * pennants tuck behind row 1. When the natural layout leaves less than CLEAR px between the lowest pennant tip and row 1, the missing px are found in this order, each to its own limit:
 * the rope and pennants ride up (UP_MAX, never closer than TAG_GAP to the two tags, which then are TAG_H tall, inside their 34 to 44 range), the board drops toward the rail (DOWN_MAX,
 * never closer than RAIL_MIN), the rows close up to GAP_MIN_S of a cell, and only then the pennants shrink about their hook, never so far that their smallest number (an ordinal,
 * NUM_EM of the pennant width) drops under NUM_MIN_PX; if that is still short, the rows close up to GAP_LAST_S. Type gives way last.
 * A frame that already clears is left exactly as it was. Layout only: no timing, no value. */
const SHORT = Object.freeze({ CLEAR: 8, UP_MAX: 40, DOWN_MAX: 16, RAIL_MIN: 8, GAP_MIN_S: .10, GAP_LAST_S: .05, NUM_MIN_PX: 11, NUM_EM: .5, K_STEP: .01, TAG_H: 36, TAG_GAP: 3 });
let fit = { up: 0, k: 1, tag: 0 };
function fitShort() {
  fit = { up: 0, k: 1, tag: 0 };
  const wrap = boardEl && boardEl.closest('.stage-wrap');
  if (!wrap) return;
  boardEl.style.removeProperty('row-gap'); wrap.style.removeProperty('translate');
  const rail = $('v2Risk'), plate = $('v2Plate'), cells = boardEl.querySelectorAll('.cell'), cols = Number(getComputedStyle(boardEl).getPropertyValue('--cols')) || 8;
  if (!PHONE_MQ.matches || !rail || !plate || cells.length <= cols) return;
  const r1 = cells[0].getBoundingClientRect(), r2 = cells[cols].getBoundingClientRect(), bb = boardEl.getBoundingClientRect();
  if (!(r1.height > 0)) return;
  const vw = innerWidth, s = vw / HOOK.phone.W, fw0 = HOOK.phone.pw * s, hang = fw0 * FLAG.H / FLAG.W * (1 - 1 / FLAG.H), hooks = HOOK.phone.ys.map((y, i) => [(i + 0.5) * 153.6 * s, y * s]);
  let need = Math.max(...hooks.map(h => h[1])) + hang + SHORT.CLEAR - r1.top;
  if (need <= 0) return;
  const gaps = Math.ceil(cells.length / cols) - 1, gap0 = r2.top - r1.bottom, ch = r1.height;
  const tagBottom = Math.round(plate.getBoundingClientRect().bottom - 6) + SHORT.TAG_H + SHORT.TAG_GAP;   // the tags sit at the plate's bottom - 6 (see layout below)
  const upCap = k => Math.max(0, Math.min(SHORT.UP_MAX, ...hooks.filter(([x]) => Math.abs(x - vw / 2) - fw0 * k / 2 < 116 && Math.abs(x - vw / 2) + fw0 * k / 2 > 4).map(([, y]) => y - tagBottom)));
  const downCap = Math.max(0, Math.min(SHORT.DOWN_MAX, rail.getBoundingClientRect().top - bb.bottom - SHORT.RAIL_MIN));
  const tight = f => Math.max(0, gap0 - Math.min(gap0, f * ch)) * gaps;   // px the top row gains when the gaps close to f x a cell
  const kMin = Math.min(1, Math.ceil(SHORT.NUM_MIN_PX / (fw0 * SHORT.NUM_EM) * 1000) / 1000);   // rounded up, so the ordinal is never a hair under NUM_MIN_PX
  let k = 1;
  while (k > kMin && upCap(k) + downCap + tight(SHORT.GAP_MIN_S) + hang * (1 - k) < need) k = Math.max(kMin, +(k - SHORT.K_STEP).toFixed(3));
  const up = Math.min(need, upCap(k)), down = Math.min(need - up, downCap), rowsNeed = Math.max(0, need - up - down - hang * (1 - k));
  const closed = Math.min(rowsNeed, tight(SHORT.GAP_LAST_S));
  if (closed > 0) boardEl.style.setProperty('row-gap', (gap0 - closed / gaps).toFixed(2) + 'px');
  if (closed + down > 0) wrap.style.setProperty('translate', '0 ' + (closed + down).toFixed(2) + 'px');   // the board's bottom edge stays where the dock expects it (or drops toward the rail)
  fit = { up, k, tag: SHORT.TAG_H };
}
function layout() {
  if (!isN() || !boardEl) return;
  if (doc.dataset.lknPhase === 'draw') return;   // never during a draw
  fitShort();
`,
		1,
		"phone frames of 664 to 796 px: the board rises under the pennants; the short-frame fit closes the missing px in a fixed order (rope up, board toward the rail, rows, then pennant size down to an 11 px number, then rows again) and leaves a frame that already clears 8 px untouched",
	],
	[
		"ui-s17/look-n.js",
		`    const s = vw / HOOK.phone.W; fw = HOOK.phone.pw * s;
    pts = HOOK.phone.ys.map((y, i) => [(i + 0.5) * 153.6 * s, y * s]);
    set(shore, { left: 0, top: 0, width: vw, height: HOOK.phone.H * s }); yard.dataset.lay = 'phone';`,
		`    const s = vw / HOOK.phone.W; fw = HOOK.phone.pw * s * fit.k;
    pts = HOOK.phone.ys.map((y, i) => [(i + 0.5) * 153.6 * s, y * s - fit.up]);
    set(shore, { left: 0, top: -fit.up, width: vw, height: HOOK.phone.H * s }); yard.dataset.lay = 'phone';`,
		1,
		"the pennant row and the painted rope ride up and the pennants shrink about their hook by the short-frame fit; 0 and 1 on a frame that clears",
	],
	[
		"ui-s17/look-n.js",
		`th = Math.max(34, Math.min(44, Math.floor(b.top - ty - 0.5)));`,
		`th = Math.max(34, Math.min(fit.tag || 44, Math.floor(b.top - ty - 0.5)));`,
		1,
		"the two tags are 36 px tall (inside their 34 to 44 px range) while the short-frame fit has the rope ride up; 44 px otherwise",
	],
	[
		"ui-s17/look-n.js",
		`addEventListener('swoob:board-layout', relayout);
addEventListener('swoob:board-lift', relayout);`,
		`addEventListener('swoob:board-layout', layout);   // short-frame fit: the same task as the board's own layout, so no frame shows the board moved and the pennants not
addEventListener('swoob:board-lift', layout);`,
		1,
		"the fit runs in the same task as the board's own layout and lift, so no frame shows the board moved and the pennants not",
	],
	// Swoobz host console (P7): speed Normal / Turbo / Instant, typed bet, custom rounds, loss limit Off,
	// the wheel turn on every fire. The logic lives in presentation/keno-console.js; these edits wire it in.
	[
		"js/game.js",
		"import { createRound, WAGER_LADDER, renderFairCheck } from './round-host.js';",
		"import { createRound, WAGER_LADDER, renderFairCheck } from './round-host.js';\nimport { AUTO_ROUNDS_MAX, createPace, INSTANT_ONE_CUE, lossLimitMicro, lossLimitReached, wagerRequestOpen } from './keno-console.js';",
		1,
		"the console additions (speed, loss limit Off) come from the host module",
	],
	[
		"js/game.js",
		"let holdResult = false;\n",
		"let holdResult = false;\nlet instantCues = null;   // Swoobz host: in an instant round, the draw cues that already sounded (one of each kind, INSTANT_ONE_CUE)\n",
		1,
		"instant rounds remember which landing cue kinds already sounded",
	],
	[
		"js/game.js",
		"function ui(type, detail = {}) { dispatchEvent(",
		"function ui(type, detail = {}) { if (type === 'rearm') pace.settle(); dispatchEvent(",
		1,
		"a speed chosen while a round showed takes effect at that round's rearm (normal and recovered), before the next round reads its cadence",
	],
	[
		"js/game.js",
		"  const q = { name, play, eventAt, contact, policy, k, drawn, wait: false, why: '', round: cueRound };",
		"  if (instantCues && INSTANT_ONE_CUE.includes(name)) { if (instantCues.has(name)) play = () => {}; else instantCues.add(name); }   // Swoobz host: an instant volley lands at once, so each landing cue sounds once per round (never louder for more hits, RG-C5)\n  const q = { name, play, eventAt, contact, policy, k, drawn, wait: false, why: '', round: cueRound };",
		1,
		"instant: one HIT, DRAWN, CHEST and SINK cue per round, so ten landings in one frame never stack and the mix is the same for 1 or 10 hits",
	],
	[
		"js/game.js",
		"setDisabled(btnTurbo, autoplay.active || busy);",
		"setDisabled(btnTurbo, false);",
		1,
		"the speed control stays live during a round and during autoplay; a change waits for the rearm",
	],
	[
		"js/game.js",
		"btnTurbo.addEventListener('click', () => {\n  if (autoplay.active || busy) return;\n  const on = !document.documentElement.classList.contains('turbo');\n  setTurbo(on);\n  setStatus(on ? 'turbo on · presentation only · odds unchanged' : 'turbo off');\n});",
		"/* Swoobz host: TURBO is the speed control, Normal > Turbo > Instant > Normal (keno-console.js createPace). It is live in every phase: a tap\n * while a round shows is kept and applied at that round's rearm, so a round never changes speed half way and autoplay runs its next round at\n * the new speed. Speed is presentation only, and Normal on every load (A9). */\nconst pace = createPace(document.documentElement);\nbtnTurbo.addEventListener('click', () => {\n  const now = pace.cycle(busy);\n  btnTurbo.setAttribute('aria-pressed', String(pace.chosen() !== 'normal'));\n  updateAutoState();\n  if (now && !autoplay.active) setStatus(`${pace.chosen()} speed · presentation only · odds unchanged`);\n});",
		1,
		"the speed control cycles three paces and works during autoplay, from the next round",
	],
	[
		"js/game.js",
		"function stepWager(direction) {",
		"/* Swoobz host: a typed bet (keno-console.js) asks with 'swoob:set-wager' {micro: bigint}, a ladder rung open on this card. Same lock as the\n * steppers; round.setWager() checks the ladder and the host's stake limits again and refuses anything else. Silent, like the bet step. */\naddEventListener('swoob:set-wager', event => {\n  const micro = event.detail?.micro;\n  if (!wagerRequestOpen({ micro, busy, autoplayActive: autoplay.active, phase: round.get().phase })) return;   // keno-console.js: a bigint, the pick phase, no round showing and no autoplay run (also not in the gap between two autoplay rounds)\n  if (micro === round.get().wager) return;\n  if (round.setWager(micro)) { store.set('wager', micro.toString()); C.bump(betV); }\n});\nfunction stepWager(direction) {",
		1,
		"a typed bet reaches the round machine through the same checks as the steppers",
	],
	[
		"js/game.js",
		"const values = cadence(); // one const set per round: turbo is frozen before commit (§2.2)\n",
		"const values = cadence(); // one const set per round: turbo is frozen before commit (§2.2)\n  instantCues = document.documentElement.classList.contains('instant') ? new Set() : null;   // Swoobz host: instant is frozen with the cadence\n",
		1,
		"instant is decided once per round, with the cadence",
	],
	[
		"js/game.js",
		"A.anchor(displayAt(scheduledAt)); A.playCannon();",
		"A.anchor(displayAt(scheduledAt)); if (!instantCues || drawIndex === 0) A.playCannon();   // instant: one boom for the one volley",
		1,
		"instant fires all ten balls in one volley with one cannon sound",
	],
	[
		"js/game.js",
		"  const lossMultiplier = Number(autoLoss.value);\n  if (!Number.isFinite(lossMultiplier) || lossMultiplier <= 0) { setAutoConfig(true); setStatus('set a loss limit to start autoplay'); return; } // A2",
		"  const lossLimit = lossLimitMicro(autoLoss.value, round.get().wager);   // Swoobz host: null = the player chose Off; undefined = nothing chosen yet\n  if (lossLimit === undefined) { setAutoConfig(true); setStatus('choose a loss limit or Off to start autoplay'); return; } // A2: still an explicit choice",
		1,
		"the loss limit may be Off, chosen explicitly; an unset limit still refuses to start",
	],
	[
		"js/game.js",
		"  if (autoplay.active || roundCount <= 0 || !round.canCommit()) return;\n",
		"  if (autoplay.active || roundCount <= 0 || !round.canCommit()) return;\n  roundCount = Math.min(roundCount, AUTO_ROUNDS_MAX);   // Swoobz host: a run is at most 100 rounds (owner ruling, 2026-11-11), also when the select holds a higher value\n",
		1,
		"the run itself holds its round count at AUTO_ROUNDS_MAX, whatever value the rounds select carries",
	],
	[
		"js/game.js",
		"const plannedRounds = Number(autoRounds.value);",
		"const plannedRounds = Math.min(Number(autoRounds.value), AUTO_ROUNDS_MAX);",
		1,
		"the AUTO and play labels show the round count the run will really play",
	],
	[
		"js/game.js",
		"document.addEventListener('keydown', event => {\n  if (event.key === 'Escape' && !autoConfig.hidden)",
		"/* Swoobz host: one press is one round (owner ruling, 2026-11-11). A held Enter or Space repeats its keydown; a repeat never reaches a\n * listener and never activates the focused control (FIRE, Start, the play button), so holding the key plays one round and starts or\n * stops no run. Window capture runs before every other keydown listener on the page. */\naddEventListener('keydown', event => { if (event.repeat && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); event.stopImmediatePropagation(); } }, true);\ndocument.addEventListener('keydown', event => {\n  if (event.key === 'Escape' && !autoConfig.hidden)",
		1,
		"a held Enter or Space plays one round: its repeated keydowns reach no listener and activate no button",
	],
	[
		"js/game.js",
		"if (event.key === ' ' || event.key === 'Enter') { event.preventDefault(); if (!btnPlay.disabled) btnPlay.click(); }",
		"if (event.key === ' ' || event.key === 'Enter') { event.preventDefault(); if (!btnPlay.disabled && !event.repeat) btnPlay.click(); }",
		1,
		"the page key handler itself never plays a round on a repeated keydown",
	],
	[
		"js/game.js",
		"  render(round.get());\n  const lossLimit = round.get().wager * BigInt(lossMultiplier);\n",
		"  render(round.get());\n",
		1,
		"the loss limit is computed once, above, before the run starts",
	],
	[
		"js/game.js",
		"if (autoplay.wagered - autoplay.returned >= lossLimit) {",
		"if (lossLimitReached(lossLimit, autoplay.wagered, autoplay.returned)) {",
		2,
		"Off never stops the run on loss; a set limit stops it exactly as before",
	],
	[
		"js/game.js",
		"} else setText(autoState, turbo ? 'turbo · presentation only' : '');",
		"} else { const chosenPace = document.documentElement.dataset.kenoPaceNext || 'normal'; setText(autoState, chosenPace !== 'normal' ? `${chosenPace} · presentation only` : ''); }   // Swoobz host: names the chosen speed (turbo or instant), like the speed control",
		1,
		"the autoplay status names the chosen speed, so Instant no longer reads as turbo",
	],
	[
		"js/game.js",
		": picks && plannedRounds > 0 ? `AUTO<small>${plannedRounds} rounds</small>`",
		": picks && plannedRounds > 0 ? `AUTO<small>${plannedRounds} round${plannedRounds === 1 ? '' : 's'}</small>`",
		1,
		"the play label says 1 round for one round",
	],
	[
		"js/game.js",
		"· ${autoplay.played} rounds · wagered",
		"· ${autoplay.played} round${autoplay.played === 1 ? '' : 's'} · wagered",
		1,
		"the run summary in the status line says 1 round for one round (v2.js reads both forms)",
	],
	[
		"ui-v2/v2.js",
		"const turboOn = () => doc.classList.contains('turbo');",
		"import { paceFace, paceNote } from '../js/keno-console.js';\nconst turboOn = () => doc.classList.contains('turbo');",
		1,
		"the speed control's face and note come from the host module",
	],
	[
		"ui-v2/v2.js",
		"el.turbo.setAttribute('aria-pressed', String(doc.classList.contains('turbo')));",
		"paceFace(el.turbo);",
		1,
		"the speed control names the chosen speed (Normal, Turbo, Instant)",
	],
	[
		"ui-v2/v2.js",
		"flash(doc.classList.contains('turbo') ? 'Turbo on · quicker show · same odds' : 'Turbo off');",
		"flash(paceNote());",
		1,
		"the speed note says when a change waits for the next round",
	],
	[
		"ui-v2/v2.js",
		"if (S.plannedRounds > 0) return ['START', `auto · ${S.plannedRounds} rounds`];",
		"if (S.plannedRounds > 0) return ['START', `auto · ${S.plannedRounds} round${S.plannedRounds === 1 ? '' : 's'}`];",
		1,
		"FIRE's accessible name says 1 round for one round",
	],
	[
		"ui-v2/v2.js",
		"const m = /^AUTO (\\w+) · (\\d+) rounds · wagered ([\\d.]+) · returned ([\\d.]+)/i.exec(t); if (m) flash(`Auto finished: ${m[2]} rounds, ${m[3]} in, ${m[4]} back.`, T.FLASH_LONG_MS);",
		"const m = /^AUTO (\\w+) · (\\d+) rounds? · wagered ([\\d.]+) · returned ([\\d.]+)/i.exec(t); if (m) flash(`Auto finished: ${m[2]} round${m[2] === '1' ? '' : 's'}, ${m[3]} in, ${m[4]} back.`, T.FLASH_LONG_MS);",
		1,
		"the run summary reads the status line's 1 round as well as N rounds, and says 1 round for one",
	],
	[
		"ui-v2/v2.js",
		"el.auto.textContent = S.auto ? `${S.autoPlayed}/${S.autoPlanned}` :",
		"el.auto.textContent = S.auto ? `${S.autoPlanned - S.autoPlayed} left` :",
		1,
		"during autoplay the AUTO control shows the rounds still to play",
	],
	[
		"ui-s17/look-n.js",
		"import { payDisclosure } from '../js/pay-disclosure.js';",
		"import { payDisclosure } from '../js/pay-disclosure.js';\nimport { installKenoConsole } from '../js/keno-console.js';",
		1,
		"the console additions install after look N built its controls",
	],
	[
		"ui-s17/look-n.js",
		"autoLoss: { title: 'Loss limit, in bets', fmt: v => (v === '' ? null : v) }",
		"autoLoss: { title: 'Loss limit, in bets', fmt: v => (v === '' ? null : v === 'off' ? 'Off' : v) }",
		1,
		"the loss limit offers Off as a chip",
	],
	[
		"ui-s17/look-n.js",
		"!loss ? 'Choose a loss limit: autoplay stops there.' : `Runs ${rounds} rounds. FIRE turns into STOP.`;",
		"!loss ? 'Choose a loss limit, or Off.' : loss === 'off' ? `Runs ${rounds} round${rounds === 1 ? '' : 's'}, no loss limit. Tap STOP to end it.` : `Runs ${rounds} round${rounds === 1 ? '' : 's'}. FIRE turns into STOP.`;",
		1,
		"the hint says plainly when the run has no loss limit and how to end it then (the phone footnote has no room for the STOP sentence), and says 1 round for one",
	],
	[
		"ui-s17/look-n.js",
		"autoGo.textContent = ok ? `Start ${rounds} Rounds` :",
		"autoGo.textContent = ok ? `Start ${rounds} Round${rounds === 1 ? '' : 's'}` :",
		1,
		"Start says 1 Round for one round, not 1 Rounds",
	],
	[
		"ui-s17/look-n.js",
		"}).observe(q.el, { attributes: true, attributeFilter: ['class', 'hidden'] });",
		"}).observe(q.el, { attributes: true, attributeFilter: ['class', 'hidden'] });\ninstallKenoConsole();",
		1,
		"install the typed bet, the custom round count and the wheel turn",
	],
];

const FAIR_SECTION_BEFORE_START =
	'<section class="drawer" id="dFair" aria-label="fairness">';
const FAIR_SECTION = `<section class="drawer" id="dFair" aria-label="fairness">
  <button class="close" aria-label="close">×</button>
  <h3>FAIRNESS CHECK</h3>
  <p class="lead">${FAIR_LEAD_TOKEN}</p>
  <div class="receipt" id="receipt"></div>
  <p class="footnote">${FAIR_FOOT_TOKEN}</p>
</section>`;

/** index.html edits. [before, after, count, why] */
function htmlEdits(html) {
	let out = html;
	const edit = (before, after, count, why) => {
		out = replaceAnchored(out, before, after, count, `index.html (${why})`);
	};
	const line = (prefix) => {
		const start = out.indexOf(prefix);
		if (start < 0 || out.indexOf(prefix, start + 1) >= 0)
			throw new Error(`keno build anchor index.html line ${prefix}`);
		return out.slice(start, out.indexOf("\n", start) + 1);
	};
	edit(
		line("<script>/* B1: look N paints no text in these three families"),
		"",
		1,
		"look N never uses the legacy faces",
	);
	edit(
		"<script>{ const l = (new URLSearchParams(location.search).get('look') || 'n').toLowerCase(); if (l !== 'off') document.documentElement.dataset.look = ['a', 'b', 'c', 'd', 'n'].includes(l) ? l : 'n'; }",
		"<script>document.documentElement.dataset.look = 'n';",
		1,
		"only look N ships",
	);
	edit(
		line("<script>/* B1 (payload): look-c.css + look-d.css"),
		"",
		1,
		"looks c and d are not shipped",
	);
	edit(
		line("<script>/* B1: look-d.js acts only for look d"),
		"",
		1,
		"look d is not shipped",
	);
	edit(
		line(
			"<script>if (new URLSearchParams(location.search).get('perf') === '1')",
		),
		"",
		1,
		"the perf meter is a test tool",
	);
	edit(
		line('        <button class="btn round ghost rustig" id="musicAB"'),
		"",
		1,
		"the music test switch",
	);
	edit(
		">pick 1\u201310 numbers<",
		">pick 1 to 10 numbers<",
		1,
		"player copy without a dash",
	);
	edit(
		'<option value="">REQUIRED</option><option value="1">1 BET</option>',
		'<option value="off" selected>OFF</option><option value="1">1 BET</option>',
		1,
		"the loss limit starts as Off and has no unset choice (owner ruling, 2026-11-10); 1, 5, 10 or 25 bets stay a tap away",
	);
	edit(
		'<p class="auto-law" id="runLaw">Turbo and autoplay change presentation only.',
		'<p class="auto-law" id="runLaw">Speed and autoplay change presentation only.',
		1,
		"speed now has Turbo and Instant",
	);
	edit(
		'<link rel="stylesheet" href="ui-s17/look-n.b1.css">',
		'<link rel="stylesheet" href="ui-s17/look-n.b1.css">\n<link rel="stylesheet" href="ui-s17/keno-console.css">',
		1,
		"the console additions' styles load after look N",
	);
	const fairStart = out.indexOf(FAIR_SECTION_BEFORE_START);
	const fairEnd = out.indexOf("</section>", fairStart);
	if (
		fairStart < 0 ||
		out.indexOf(FAIR_SECTION_BEFORE_START, fairStart + 1) >= 0 ||
		!out.slice(fairStart, fairEnd).includes('id="clientSeed"')
	)
		throw new Error("keno build anchor index.html dFair section");
	out =
		out.slice(0, fairStart) +
		FAIR_SECTION +
		out.slice(fairEnd + "</section>".length);
	edit(
		"Ranks earn titles. Non-transferable, minted to your account on a live host, and they never change the game odds. Points accrue steadily with every round you play.",
		"Ranks earn titles. They live in this browser and never change the game odds. Points come with every round you play.",
		1,
		"ranks are not minted on this host",
	);
	return out;
}

const IMPORT_RE =
	/(?:^|[;\s])(?:import|export)\s[^'"`;]*?from\s*['"]([^'"]+)['"]|(?:^|[;\s])import\s*['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)/gm;
function relImports(text) {
	const out = [];
	for (const m of text.matchAll(IMPORT_RE)) {
		const spec = m[1] ?? m[2] ?? m[3];
		if (spec?.startsWith(".")) out.push(spec);
	}
	return out;
}
const posix = (p) => p.split(path.sep).join("/");
const join = (fromFile, rel) =>
	posix(
		path.posix.normalize(path.posix.join(path.posix.dirname(fromFile), rel)),
	);

function walk(dir, base = dir) {
	if (!fs.existsSync(dir)) return [];
	return fs
		.readdirSync(dir, { withFileTypes: true })
		.sort((a, b) => (a.name < b.name ? -1 : 1))
		.flatMap((e) =>
			e.isDirectory()
				? walk(path.join(dir, e.name), base)
				: [posix(path.relative(base, path.join(dir, e.name)))],
		);
}

export function buildKenoPresentation({ sourceDir, outDir, docOut }) {
	assertFrozen(sourceDir);
	const read = (rel) => fs.readFileSync(path.join(sourceDir, rel), "utf8");
	const here = path.dirname(fileURLToPath(import.meta.url));
	const hostText = (rel) =>
		fs.readFileSync(path.join(here, "presentation", HOST_FILES[rel]), "utf8");

	// Source texts with every anchored edit applied.
	const texts = new Map();
	const sourceOf = (rel) => {
		if (!texts.has(rel))
			texts.set(
				rel,
				Object.hasOwn(HOST_FILES, rel) ? hostText(rel) : read(rel),
			);
		return texts.get(rel);
	};
	const anchorLog = [];
	for (const [file, before, after, count, why] of EDITS) {
		const text = sourceOf(file);
		// The source tree is CRLF; the anchors are written with LF and matched with its own line ends.
		const nl = text.includes(CRLF) ? CRLF : LF;
		texts.set(
			file,
			replaceAnchored(
				text,
				before.replaceAll(LF, nl),
				after.replaceAll(LF, nl),
				count,
				file,
			),
		);
		anchorLog.push({ file, count, why });
	}

	// The module graph from the four entry scripts.
	const modules = [];
	const queue = [...ENTRY_MODULES];
	while (queue.length > 0) {
		const rel = queue.shift();
		if (modules.includes(rel)) continue;
		if (rel === "js/round.js")
			throw new Error("keno build: js/round.js is still imported");
		modules.push(rel);
		for (const spec of relImports(sourceOf(rel))) queue.push(join(rel, spec));
	}
	modules.sort();
	const classic = [...CLASSIC].sort();

	// Output tree.
	if (path.basename(outDir) !== "keno")
		throw new Error("keno build: the output folder must be named keno");
	fs.rmSync(outDir, { recursive: true, force: true });
	fs.mkdirSync(outDir, { recursive: true });
	const files = new Map();
	const emit = (rel, bytes) => {
		const full = path.join(outDir, rel);
		fs.mkdirSync(path.dirname(full), { recursive: true });
		fs.writeFileSync(full, bytes);
		files.set(rel, Buffer.isBuffer(bytes) ? bytes : Buffer.from(bytes));
	};
	const minify = (text, loader, format) =>
		transformSync(text, {
			loader,
			minify: true,
			charset: "utf8",
			legalComments: "none",
			...(format ? { format } : {}),
		}).code;

	const classicCode = new Map(
		classic.map((rel) => [rel, minify(sourceOf(rel), "js")]),
	);
	// The rig adds its runtime and its data as dynamic script tags; each carries the sha384 of
	// the exact bytes shipped (the minified classic script, the vendor file copied unchanged).
	const rigPins = Object.fromEntries(
		RIG_SCRIPTS.map((rel) => [
			`${LOCAL}${shippedPath(rel)}`,
			sri(
				classicCode.has(rel)
					? Buffer.from(classicCode.get(rel))
					: fs.readFileSync(path.join(sourceDir, rel)),
			),
		]),
	);
	texts.set(
		"js/cannon-rig.js",
		replaceAnchored(
			sourceOf("js/cannon-rig.js"),
			RIG_SRI_TOKEN,
			JSON.stringify(rigPins),
			1,
			"js/cannon-rig.js (rig script pins)",
		),
	);
	for (const rel of modules) emit(rel, minify(sourceOf(rel), "js", "esm"));
	for (const rel of classic) emit(rel, classicCode.get(rel));
	for (const rel of STYLES) emit(rel, minify(sourceOf(rel), "css"));

	// Assets. Look N on B1 draws every board, plate and kit image from art-b1/ (board-fx b1()
	// maps each source PNG/JPG to its phone or desk WebP), so art-b1 ships whole; audio-b1 is
	// fetched only after the first gesture. The few files look N still names outside art-b1 are
	// listed in RUNTIME_EXTRAS. Every other file a shipped style or script names, but that look N
	// never fetches (the V2 kit, the S11 source backdrops, the rig source PNG), is recorded in
	// the manifest as notShipped so a reviewer sees the cut. Most of those urls sit in rules a
	// later look N rule overrides, so no browser fetches them; the two framework .ground urls did
	// get fetched before look-n.b1.css applied and are dropped by the arcade.b1.css edits above.
	// A static scan cannot tell a fetched url from an overridden one: the proof is the browser
	// boot loop in the p4b evidence (8 boots per viewport, 0 non-200 responses, 0 console errors).
	const assets = new Set(RUNTIME_EXTRAS);
	for (const rel of walk(path.join(sourceDir, "art-b1")))
		if (rel !== "manifest.json" && !/^masks\/.*\.png$/.test(rel))
			assets.add(`art-b1/${rel}`);
	for (const kind of ["sfx", "opus", "aac"])
		for (const rel of walk(path.join(sourceDir, "audio-b1", kind)))
			assets.add(`audio-b1/${kind}/${rel}`);
	for (const rel of walk(path.join(sourceDir, SPINE_SOURCE_DIR)))
		assets.add(`${SPINE_SOURCE_DIR}/${rel}`);
	const named = new Set();
	for (const rel of STYLES)
		for (const m of sourceOf(rel).matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)/g))
			if (!m[1].startsWith("data:"))
				named.add(join(rel, m[1].split(/[?#]/)[0]));
	for (const rel of [...modules, ...classic])
		for (const m of sourceOf(rel).matchAll(
			/['"`]([^'"`\s$]+\.(?:png|jpg|webp|woff2|wav|opus|m4a|json))['"`]/g,
		))
			named.add(join(rel, m[1]));
	const notShipped = [...named]
		.filter(
			(rel) => !assets.has(rel) && fs.existsSync(path.join(sourceDir, rel)),
		)
		.sort();
	for (const rel of [...assets].sort()) {
		if (!fs.existsSync(path.join(sourceDir, rel)))
			throw new Error(
				`keno build: runtime asset ${rel} is missing from the source`,
			);
		emit(shippedPath(rel), fs.readFileSync(path.join(sourceDir, rel)));
	}
	for (const [url, pin] of Object.entries(rigPins))
		if (sri(files.get(url.slice(LOCAL.length))) !== pin)
			throw new Error(`keno build: shipped ${url} does not match its pin`);

	// The document.
	let html = htmlEdits(read("index.html").replaceAll(CRLF, LF)).replace(
		/<!--[\s\S]*?-->/g,
		"",
	);
	const integrity = {};
	for (const rel of [...modules, ...classic, ...STYLES].sort())
		integrity[`${LOCAL}${rel}`] = sri(files.get(rel));
	const tag = (before, after) => {
		html = replaceAnchored(html, before, after, 1, "document SRI");
	};
	for (const rel of STYLES)
		tag(
			`<link rel="stylesheet" href="${rel}">`,
			`<link rel="stylesheet" href="${rel}" integrity="${integrity[`${LOCAL}${rel}`]}">`,
		);
	tag(
		'<script src="js/keno-audio.js"></script>',
		`<script src="js/keno-audio.js" integrity="${integrity[`${LOCAL}js/keno-audio.js`]}"></script>`,
	);
	for (const rel of ENTRY_MODULES)
		tag(
			`<script type="module" src="${rel}"></script>`,
			`<script type="module" src="${rel}" integrity="${integrity[`${LOCAL}${rel}`]}"></script>`,
		);
	const moduleIntegrity = Object.fromEntries(
		modules.map((rel) => [`${LOCAL}${rel}`, integrity[`${LOCAL}${rel}`]]),
	);
	html = replaceAnchored(
		html,
		"<head>",
		`<head><base href="${LOCAL}"><script data-keno-host-bridge></script><script type="importmap">${JSON.stringify({ integrity: moduleIntegrity })}</script>`,
		1,
		"document head",
	);
	html = html.replace(/\n{3,}/g, "\n\n");
	// The srcdoc preload scanner resolves relative URLs against the host page, not <base>,
	// so every document URL is written absolute (as the Yureii document does).
	html = html.replace(
		/\b(href|src)="(?![a-z]+:|\/|#)([^"]+)"/g,
		(_, attr, rel) => `${attr}="${LOCAL}${rel}"`,
	);

	// Nothing shipped may carry a dash the repo gate bans, including minified code.
	for (const [rel, bytes] of [...files, ["index.html", Buffer.from(html)]])
		if (
			/\.(?:js|css|html|json|txt)$/.test(rel) &&
			DASH.test(bytes.toString("utf8"))
		)
			throw new Error(`keno build: a banned dash survived in ${rel}`);

	emit(
		"SOURCE-NOTICES.txt",
		[
			"SWOOB KENO look N, payload build B1 (verified PASS 2026-11-09), adapted for the Swoobz host.",
			`Frozen source files (md5): ${Object.entries(FROZEN_MD5)
				.map(([f, h]) => `${f} ${h}`)
				.join(", ")}.`,
			"js/round.js is not shipped: js/round-host.js asks the host page for every round. No seed or payout is computed in this folder.",
			"Rebuild: SOURCE_DIR=<swoob-keno>/output/s17-betui/b1-world/tree node app/platform/lib/casino/keno/build-presentation.mjs",
			"Fonts: Rubik (fonts/Rubik-OFL.txt) and Lilita One, both under the SIL Open Font License 1.1, subset in fonts/b1/.",
			`Spine runtime: ${SPINE_SHIPPED_DIR} (LICENSE, SOURCE.txt), unmodified, from ${SPINE_SOURCE_DIR} in the source tree. Its use requires a valid Spine Editor licence.`,
			"Art and audio: SWOOB KENO game assets, bytes unchanged from the source tree.",
			"",
		].join("\n"),
	);
	const manifestFiles = Object.fromEntries(
		[...files.keys()].sort().map((rel) => [rel, sha256(files.get(rel))]),
	);
	emit(
		"source-manifest.json",
		`${JSON.stringify(
			{
				frozenMd5: FROZEN_MD5,
				anchors: anchorLog,
				modules,
				rigScriptIntegrity: rigPins,
				notShipped,
				documentSha256: sha256(Buffer.from(html)),
				files: manifestFiles,
			},
			null,
			2,
		)}\n`,
	);
	fs.mkdirSync(path.dirname(docOut), { recursive: true });
	fs.writeFileSync(
		docOut,
		`/**\n * GENERATED by lib/casino/keno/build-presentation.mjs from the pinned SWOOB KENO source; do not edit.\n * The host bridge placeholder, the currency mark and the Fair Check words are filled by\n * keno-document-resolved.ts.\n */\nexport const KENO_DOCUMENT =\n\t${tsStringLiteral(html)};\n\n/** The Fair Check lead and footnote per currency, the same words look N sets on boot. */\nexport const KENO_FAIR_COPY = {\n${Object.entries(
			FAIR_COPY,
		)
			.map(
				([currency, copy]) =>
					`\t${currency}: {\n\t\tlead: ${tsStringLiteral(copy.lead)},\n\t\tfoot: ${tsStringLiteral(copy.foot)},\n\t},\n`,
			)
			.join("")}} as const;\n`,
	);
	return { modules, files: [...files.keys()].sort(), html };
}

if (
	process.argv[1] &&
	fileURLToPath(import.meta.url) === path.resolve(process.argv[1])
) {
	const sourceDir = process.env.SOURCE_DIR;
	if (!sourceDir) throw new Error("SOURCE_DIR is required");
	const platform = fileURLToPath(new URL("../../../", import.meta.url));
	const outDir =
		process.env.KENO_BUILD_OUT ?? path.join(platform, "public/originals/keno");
	const docOut =
		process.env.KENO_DOC_OUT ??
		path.join(platform, "components/casino/keno/keno-document.ts");
	const { files } = buildKenoPresentation({ sourceDir, outDir, docOut });
	console.log(`keno presentation built: ${files.length} files in ${outDir}`);
}
