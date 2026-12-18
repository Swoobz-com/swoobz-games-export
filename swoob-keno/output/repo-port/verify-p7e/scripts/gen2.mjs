import fs from "node:fs";
const src = (id, desc, from, to) => ({ id, desc, edits: [{ file: "src", from, to }] });
const U = [
	src("u01", "stakeRungFor: new line with a float literal comparison (harmless, no anchor touched)", "\tconst lo = open[0];", "\tif (micro < 0.5 && micro > 1) return null;\n\tconst lo = open[0];"),
	src("u02", "lossLimitMicro: new line BigInt(setting - 0) unused", '\tif (typeof wager !== "bigint" || wager <= 0n) return undefined;', '\tif (typeof wager !== "bigint" || wager <= 0n) return undefined;\n\tconst unused = BigInt(setting - 0);'),
	src("u03", "parseStakeMicro: new line Math[\"floor\"](2.5) unused", "\tif (!m) return null;", '\tif (!m) return null;\n\tconst unused = Math["floor"](2.5);'),
	src("u04", "parseStakeMicro: new line JSON.parse float plus (unused)", "\tif (!m) return null;", '\tif (!m) return null;\n\tconst unused = JSON.parse("1.5") + 2;'),
	src("u05", "fmtMicro: new line 1e0 - 1 unused", "\tconst neg = micro < 0n;", "\tconst unused = 1e0 - 1;\n\tconst neg = micro < 0n;"),
	src("u06", "wagerRequestOpen: new line 0.5 < 1 unused", "\treturn (\n\t\ttypeof micro === \"bigint\" && !busy", "\tconst unused = 0.5 < 1;\n\treturn (\n\t\ttypeof micro === \"bigint\" && !busy"),
	src("u07", "lossLimitReached: new line 0.1 + 0.2 === 0.3 unused", '\treturn typeof limit === "bigint" && wagered - returned >= limit;', '\tconst unused = 0.1 + 0.2 === 0.3;\n\treturn typeof limit === "bigint" && wagered - returned >= limit;'),
	src("u08", "commit(): new line typed - 0 unused", "\t\t\tconst typed = input.value;", "\t\t\tconst typed = input.value;\n\t\t\tconst unused = typed - 0;"),
	src("u09", "range(): new line 2.5 - 1 unused", "\t\tconst range = () => {", "\t\tconst range = () => {\n\t\t\tconst unused = 2.5 - 1;"),
	src("u10", "commit(): new line Number.MAX_SAFE_INTEGER > 0 (Number keyword) unused", "\t\t\tconst typed = input.value;", "\t\t\tconst typed = input.value;\n\t\t\tconst unused = Number.MAX_SAFE_INTEGER > 0;"),
	src("u11", "commit(): new line typed * 1000000 unused (multiplication)", "\t\t\tconst typed = input.value;", "\t\t\tconst typed = input.value;\n\t\t\tconst unused = typed * 1000000;"),
	src("u12", "range(): new line 7 | 0 unused (bitwise)", "\t\tconst range = () => {", "\t\tconst range = () => {\n\t\t\tconst unused = 7 | 0;"),
];
fs.writeFileSync("u.json", JSON.stringify(U));
console.log(U.length);
