import fs from "node:fs";
const A = 'const micro = parseStakeMicro(typed);';
const D = 'if (micro <= lo) return {';
const FR = 'BigInt(frac.padEnd(6, "0"))';
const LL = 'return wager * BigInt(setting);';
const WR = 'typeof micro === "bigint" && !busy';
const RO = 'const lo = stakeRungFor(0n, WAGER_LADDER, openRung);';
const src = (id, desc, from, to) => ({ id, desc, edits: [{ file: "src", from, to }] });
const F = [
	src("c1", "CONTROL: a comment line in commit()", '\t\t\tconst typed = input.value;', '\t\t\t// harmless note\n\t\t\tconst typed = input.value;'),
	src("c2", "CONTROL: bigint multiplication by 1n in lossLimitMicro", LL, 'return wager * BigInt(setting) * 1n;'),
	src("f01", "commit: BigInt(Math.round(Number(typed) * 1000000)) (multiplication by a number)", A, 'const micro = parseStakeMicro(typed) === null ? null : BigInt(Math.round(Number(typed) * 1000000));'),
	src("f02", "commit: BigInt(1000000 / 1000000) (division of numbers; same result)", A, 'const micro = parseStakeMicro(typed) === null ? null : parseStakeMicro(typed) * BigInt(1000000 / 1000000);'),
	src("f03", "parseStakeMicro: frac | 0 (same result for 6 digits)", FR, 'BigInt(frac.padEnd(6, "0") | 0)'),
	src("f04", "parseStakeMicro: ~~frac (same result for 6 digits)", FR, 'BigInt(~~frac.padEnd(6, "0"))'),
	src("f05", "lossLimitMicro: BigInt(Number(setting))", LL, 'return wager * BigInt(Number(setting));'),
	src("f06", "stakeRungFor: parseFloat in the first guard", D, 'if (micro <= lo && parseFloat("1") === 1) return {'),
	src("f07", "lossLimitMicro: * BigInt(10 ** 0) (exponent)", LL, 'return wager * BigInt(setting) * BigInt(10 ** 0);'),
	src("f08", "stakeRungFor: float literal comparison micro < 0.5 (same result)", D, 'if (micro <= lo || micro < 0.5) return {'),
	src("f09", "wagerRequestOpen: float literal comparison micro > 0.5 (0n and negatives now refused)", WR, 'typeof micro === "bigint" && micro > 0.5 && !busy'),
	src("f10", "lossLimitMicro: BigInt(setting - 0) (string to number by minus)", LL, 'return wager * BigInt(setting - 0);'),
	src("f11", "parseStakeMicro: Math[\"floor\"] bracket access (same result)", FR, 'BigInt(Math["floor"](frac.padEnd(6, "0")))'),
	src("f12", "parseStakeMicro: frac % 1000000 (same result)", FR, 'BigInt(frac.padEnd(6, "0") % 1000000)'),
	src("f13", "lossLimitMicro: setting >> 0 (same result)", LL, 'return wager * BigInt(setting >> 0);'),
	src("f14", "parseStakeMicro: + BigInt(1e0 - 1) (exponent literal and minus, adds 0n)", FR, 'BigInt(frac.padEnd(6, "0")) + BigInt(1e0 - 1)'),
	src("f15", "lossLimitMicro: BigInt(+setting) (unary plus)", LL, 'return wager * BigInt(+setting);'),
	src("f16", "lossLimitMicro: BigInt(parseInt(setting, 10))", LL, 'return wager * BigInt(parseInt(setting, 10));'),
	src("f17", "lossLimitMicro: BigInt(JSON.parse(setting)) (same result)", LL, 'return wager * BigInt(JSON.parse(setting));'),
	src("f18", "range(): lo stakeRungFor(BigInt(0.0)) float literal (same result)", RO, 'const lo = stakeRungFor(BigInt(0.0), WAGER_LADDER, openRung);'),
	src("f19", "parseStakeMicro: Number(frac) round trip through a float", FR, 'BigInt(String(Number(frac.padEnd(6, "0"))))'),
	src("f20", "lossLimitReached: float literal compare (wagered - returned) >= limit && 0.1 < 1", 'return typeof limit === "bigint" && wagered - returned >= limit;', 'return typeof limit === "bigint" && wagered - returned >= limit && 0.1 < 1;'),
	src("f21", "commit: BigInt(typed.length ? micro : 0) with parseFloat on rung", 'const r = stakeRungFor(micro, WAGER_LADDER, openRung);', 'const r = stakeRungFor(BigInt(parseFloat(String(micro))), WAGER_LADDER, openRung);'),
];
fs.writeFileSync("f.json", JSON.stringify(F));
const g = (id, desc, from, to) => ({ id, desc, edits: [{ file: "game", from, to }] });
const S = [
	g("sc1", "CONTROL: re-spacing of the tab-hidden line", 'if(document.hidden){D("tab hidden");break}', 'if(document.hidden){ D("tab hidden"); break }'),
	g("s1", "stop on win: >= changed to >", 'a.payout>=a.wager*BigInt(o)', 'a.payout>a.wager*BigInt(o)'),
	g("s2", "balance-below-bet stop removed", 'if(s.balance<s.wager){D("balance below bet");break}', ''),
	g("s3", "hidden-tab stop removed", 'if(document.hidden){D("tab hidden");break}', ''),
	g("s4", "mine: balance below bet < changed to <=", 's.balance<s.wager', 's.balance<=s.wager'),
	g("s5", "mine: stop on win with Off (0) now stops: o>0 changed to o>=0", 'o>0&&a.payout', 'o>=0&&a.payout'),
	g("s6", "mine: balance-target stop removed", 'if(en.checked&&c.get().balance>r.startBalance){D("balance target reached");break}', ''),
	g("s7", "mine: balance-target stop > changed to >=", 'c.get().balance>r.startBalance', 'c.get().balance>=r.startBalance'),
	g("s8", "mine: return not counted (r.returned+=a.payout removed)", 'r.returned+=a.payout', 'r.returned+=0n'),
	g("s9", "mine: stop-on-win multiple off by one (BigInt(o) to BigInt(o+1))", 'a.wager*BigInt(o)', 'a.wager*BigInt(o+1)'),
	g("s10", "mine: user STOP ignored (!r.stopRequested removed from the loop)", 'n<e&&!r.stopRequested', 'n<e'),
	g("s11", "mine: post-round loss-limit check removed (the second Ht)", 'if(Ht(t,r.wagered,r.returned)){D("loss limit reached");break}n+1<e', 'n+1<e'),
	g("s12", "mine: round unavailable no longer stops", 'if(!a){D("round unavailable");break}', ''),
	g("s13", "mine: wager in the loss total uses the start bet (r.wagered+=a.wager to +=0n)", 'r.wagered+=a.wager', 'r.wagered+=0n'),
];
fs.writeFileSync("s.json", JSON.stringify(S));
console.log(F.length, "float mutants", S.length, "stop mutants");
