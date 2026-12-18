// analyse t8-*.json: node t8an.mjs <files...>
import fs from "node:fs";
const OUT = "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoob-keno/output/repo-port/verify-p7e";
const files = process.argv.slice(2);
const wrap = (d) => ((d + 540) % 360 + 360) % 360 - 180;
const analyse = (fr, t0, t1, opts = {}) => {
	// fr rows: [t, ang, hit, dis, ariaDis, auto, anims, hidden]
	const rows = fr.filter((r) => r[0] >= t0 && r[0] <= t1);
	let unwrapped = rows.length ? rows[0][1] : 0, minD = 0, maxSpeed = 0, jumps = 0, stillMs = 0, maxStillMs = 0, stillRun = 0, backs = [], gapMax = 0;
	const ang = [unwrapped];
	for (let i = 1; i < rows.length; i++) {
		const dt = rows[i][0] - rows[i - 1][0]; const d = wrap(rows[i][1] - rows[i - 1][1]);
		unwrapped += d; ang.push(unwrapped);
		if (d < minD) minD = d; if (d < -0.05) backs.push([Math.round(rows[i][0]), +d.toFixed(2)]);
		const sp = dt > 0 ? d / dt : 0; if (sp > maxSpeed) maxSpeed = sp; if (sp > 1.0) jumps++;
		if (dt > gapMax) gapMax = dt;
		if (Math.abs(d) < 0.02 && (opts.stillFrom === undefined || rows[i][0] >= opts.stillFrom) && (opts.stillTo === undefined || rows[i][0] <= opts.stillTo)) { stillRun += dt; if (stillRun > maxStillMs) maxStillMs = stillRun; } else stillRun = 0;
	}
	return { n: rows.length, total: +(unwrapped - (rows[0]?.[1] ?? 0)).toFixed(2), minD: +minD.toFixed(3), backs: backs.slice(0, 4), nBack: backs.length, maxSpeed: +maxSpeed.toFixed(3), jumps, maxStillMs: Math.round(maxStillMs), gapMax: +gapMax.toFixed(1), final: rows.length ? +(((rows[rows.length - 1][1] % 360) + 360) % 360).toFixed(3) : null, ang, rows };
};
const restOf = (rows, from) => { // first time after `from` the angle stays constant to the end
	let i = rows.length - 1; const last = rows[i][1];
	while (i > 0 && Math.abs(wrap(rows[i - 1][1] - last)) < 0.01) i--;
	return { t: rows[i][0] - from, angle: ((last % 360) + 360) % 360 };
};
const lines = [];
for (const f of files) {
	const j = JSON.parse(fs.readFileSync(f, "utf8")); const tag = `${j.TAG} ${j.SPEED} ${j.W}x${j.H}`;
	if (j.scen.auto) {
		const { fr, ev } = j.scen.auto; const on = ev.find((e) => e[1] === "auto-on"), off = ev.find((e) => e[1] === "auto-off");
		const rs = ev.filter((e) => e[1] === "round-start").map((e) => e[0]);
		const end = fr[fr.length - 1][0];
		const run = analyse(fr, on[0], off[0], { stillFrom: on[0] + 100 });
		const after = analyse(fr, off[0], end);
		const all = analyse(fr, on[0], end);
		const rest = restOf(all.rows, off[0]);
		const runRows = fr.filter((r) => r[0] >= on[0] && r[0] <= off[0]);
		const hitBad = runRows.filter((r) => r[2] < 5 || r[3] || r[4]).length;
		const gaps = rs.slice(1).map((t, i) => Math.round(t - rs[i]));
		// speed just before and just after the end
		const spd = (t) => { const k = fr.findIndex((r) => r[0] >= t); if (k < 2) return null; const a = fr[k - 2], b2 = fr[k]; return +(wrap(b2[1] - a[1]) / (b2[0] - a[0])).toFixed(3); };
		lines.push(`${tag} AUTO rounds=${rs.length} run ${Math.round(off[0] - on[0])}ms | during run: frames ${run.n}, backwards ${run.nBack} (min ${run.minD}), longest still ${run.maxStillMs}ms, jumps>1deg/ms ${run.jumps}, max ${run.maxSpeed}deg/ms, biggest frame gap ${run.gapMax}ms | FIRE bad frames ${hitBad}/${runRows.length} | after: backwards ${after.nBack} (min ${after.minD}), rest after ${Math.round(rest.t)}ms at ${rest.angle.toFixed(2)}deg (mod36=${(rest.angle % 36).toFixed(3)}) | speed before end ${spd(off[0] - 30)} after ${spd(off[0] + 80)} deg/ms | round gaps ${Math.min(...gaps)}..${Math.max(...gaps)}ms | max running ::after animations ${Math.max(...fr.map((r) => r[6]))} | errs ${j.scen.auto.errs.length}`);
	}
	if (j.scen.stop) {
		const { fr, ev, tStop } = j.scen.stop; const on = ev.find((e) => e[1] === "auto-on"), off = ev.find((e) => e[1] === "auto-off"); const end = fr[fr.length - 1][0];
		const run = analyse(fr, on[0], tStop, { stillFrom: on[0] + 100 }); const all = analyse(fr, on[0], end); const rest = restOf(all.rows, tStop);
		const rs = ev.filter((e) => e[1] === "round-start").length;
		const post = fr.filter((r) => r[0] >= tStop && r[0] <= off[0]);
		const hitBad = fr.filter((r) => r[0] >= on[0] && r[0] <= off[0] && (r[2] < 5 || r[3] || r[4])).length;
		lines.push(`${tag} STOP rounds=${rs} STOP at +${Math.round(tStop - on[0])}ms, run ended +${Math.round(off[0] - tStop)}ms later | before stop: backwards ${run.nBack}, longest still ${run.maxStillMs}ms | whole: backwards ${all.nBack} (min ${all.minD}), jumps ${all.jumps}, rest ${Math.round(rest.t)}ms after STOP at ${rest.angle.toFixed(2)}deg (mod36=${(rest.angle % 36).toFixed(3)}) | FIRE bad frames ${hitBad} | errs ${j.scen.stop.errs.length}`);
	}
	if (j.scen.shots) {
		const { fr, ev, tA, tB, taps } = j.scen.shots; const end = fr[fr.length - 1][0];
		const first = analyse(fr, tA, tB); const second = analyse(fr, tB, end);
		const rs = ev.filter((e) => e[1] === "round-start").map((e) => e[0]);
		const restFirst = restOf(first.rows, tA);
		lines.push(`${tag} SHOTS single: net turn ${first.total}deg (backwards ${first.nBack}), rest ${Math.round(restFirst.t)}ms after fire at ${restFirst.angle.toFixed(2)}deg | three fast taps (accepted: ${taps.map((t) => (t[1] ? "x" : "ok")).join(",")}; round-starts after ${rs.filter((t) => t >= tB).length}): net ${second.total}deg, backwards ${second.nBack} (min ${second.minD}), jumps ${second.jumps}, max ${second.maxSpeed}deg/ms, final ${second.final}deg`);
	}
}
console.log(lines.join("\n"));
fs.appendFileSync(`${OUT}/t8-summary.txt`, lines.join("\n") + "\n");

