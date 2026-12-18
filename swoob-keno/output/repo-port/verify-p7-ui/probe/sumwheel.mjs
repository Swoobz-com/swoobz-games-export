import fs from "node:fs";
process.chdir("../logs");
const files = fs.readdirSync(".").filter((n) => /^wheel-.*\.json$/.test(n));
const rows = [];
for (const fn of files) {
	const R = JSON.parse(fs.readFileSync(fn, "utf8"));
	const rs = R.rounds;
	rs.forEach((r, i) => {
		const s = r.s, deg = s.map((q) => q[1]);
		let mono = true; for (let k = 1; k < deg.length; k++) if (deg[k] + 0.5 < deg[k - 1] && deg[k - 1] < 359) mono = false;
		const t360 = (s.find((q) => q[1] >= 359) || [null])[0], tStart = (s.find((q) => q[1] > 0.5) || [null])[0];
		const restarts = deg.filter((d, k) => k > 0 && deg[k - 1] >= 359 && d < 359).length;
		const spinsNext = i + 1 < rs.length ? rs[i + 1].spins0 : null;
		const start = r.ev.find((e) => e[0] === "round-start")[1], rearm = (r.ev.find((e) => e[0] === "rearm") || [0, null])[1];
		const shots = r.ev.filter((e) => e[0] === "shot").map((e) => e[1]);
		const span = shots.length ? Math.round((shots[shots.length - 1] - shots[0]) * 10) / 10 : null;
		rows.push({ f: fn.replace(".json", ""), i: i + 1, pace: r.pace, auto: r.auto, spins0: r.spins0, spinsNext, first: deg[0], tStart, t360, mono, restarts, n: s.length, rearm, shotSpan: span, shots: shots.length });
	});
}
fs.writeFileSync("wheel-rounds.json", JSON.stringify(rows, null, 1));
for (const r of rows) console.log([r.f, r.i, r.pace, r.auto ? "auto" : "man", "spins0=" + r.spins0, "next=" + r.spinsNext, "first=" + r.first, "tStart=" + r.tStart, "t360=" + r.t360, "mono=" + r.mono, "restarts=" + r.restarts, "rearm=" + r.rearm, "shotSpan=" + r.shotSpan + "/" + r.shots].join(" "));
