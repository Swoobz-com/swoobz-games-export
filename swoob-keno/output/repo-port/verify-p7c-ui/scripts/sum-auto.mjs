import fs from "node:fs";
const q = (a, p) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * p))] : null; };
const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
const r0 = (v) => (v === null ? null : Math.round(v));
for (const file of process.argv.slice(2)) {
	const R = JSON.parse(fs.readFileSync(file, "utf8"));
	const S = R.S;
	const ev = S.ev;
	const marks = ev.filter((e) => ["round-start", "settle", "count-end", "rearm"].includes(e[1]));
	// build rounds
	const rounds = []; let cur = null; const viol = [];
	for (const e of marks) {
		if (e[1] === "round-start") { if (cur && cur.rearm === undefined) viol.push(`round-start before rearm of round ${rounds.length}`); cur = { start: e[0] }; rounds.push(cur); }
		else if (!cur) viol.push("event before any round-start");
		else { if (cur[e[1] === "count-end" ? "countEnd" : e[1]] !== undefined) viol.push(`dup ${e[1]} in round ${rounds.length - 1}`); cur[e[1] === "count-end" ? "countEnd" : e[1]] = e[0]; if (e[1] === "settle") { cur.payout = BigInt(e[2] ?? 0); cur.wager = BigInt(e[4] ?? 0); cur.hits = e[3]; } }
	}
	for (const [i, r] of rounds.entries()) { if (!(r.settle > r.start && r.countEnd >= r.settle && r.rearm >= r.countEnd)) viol.push(`order broken in round ${i}`); if (i > 0 && !(r.start > rounds[i - 1].rearm)) viol.push(`round ${i} starts before previous rearm`); }
	// shots/landings only between start and settle
	let stray = 0; let ri = -1;
	for (const e of ev) { if (e[1] === "round-start") ri++; if ((e[1] === "shot" || e[1] === "landing") && (ri < 0 || (rounds[ri].settle !== undefined && e[0] > rounds[ri].settle + 1))) stray++; }
	const iv = []; const gap = []; const settleToRearm = []; const startToRearm = []; const wonIv = []; const loseIv = []; const wonSR = []; const loseSR = [];
	for (let i = 0; i < rounds.length; i++) {
		const r = rounds[i]; const won = r.payout > 0n; const big = r.payout >= r.wager;
		r.won = won; r.big = big;
		startToRearm.push(r.rearm - r.start);
		(won ? wonSR : loseSR).push(r.rearm - r.settle);
		settleToRearm.push(r.rearm - r.settle);
		if (i + 1 < rounds.length) { const d = rounds[i + 1].start - r.start; iv.push(d); (won ? wonIv : loseIv).push(d); gap.push(rounds[i + 1].start - r.rearm); }
	}
	const st = (a) => (a.length ? `${r0(Math.min(...a))}/${r0(q(a, 0.5))}/${r0(q(a, 0.9))}/${r0(Math.max(...a))} n=${a.length}` : "n=0");
	console.log(`### ${R.LABEL} done=${R.done} secs=${R.secs.toFixed(1)} rounds=${rounds.length} lastState=${JSON.stringify(S.last)} go="${R.goText}"`);
	console.log(" round-to-round ms min/p50/p90/max:", st(iv), "| lose:", st(loseIv), "| win(payout>0):", st(wonIv));
	console.log(" rearm->next start (gap) ms:", st(gap), "| start->rearm:", st(startToRearm), "| settle->rearm lose:", st(loseSR), "win:", st(wonSR));
	console.log(" won rounds:", rounds.filter((r) => r.won).length, "payout>=stake:", rounds.filter((r) => r.big).length);
	console.log(" ordering violations:", viol.length, viol.slice(0, 5).join("; "), "| stray shot/landing outside round:", stray);
	console.log(` STOP frames: ${S.frames}; violation frames (auto active & (hit<5 | aria-disabled | disabled)): ${S.viol.length}`, JSON.stringify(S.viol.slice(0, 5)));
	console.log(" face histogram:", JSON.stringify(S.faces));
	console.log(" aria-labels while auto:", JSON.stringify(S.labels));
	console.log(` wheel: flips=${S.wheelN} finished=${S.wheelDone} cutMidTurn=${S.wheelCut.length}`, JSON.stringify(S.wheelCut.slice(0, 8)));
	console.log(` frame dt max=${r0(S.dtMax)}ms, frames>50ms=${S.dtOver50}`);
	const smp = S.samples; const early = smp.slice(2, 12), late = smp.slice(-10);
	console.log(" timers pending at rearm early/late mean:", early.length ? r0(mean(early.map((x) => x.timers))) : null, "/", late.length ? r0(mean(late.map((x) => x.timers))) : null, "max:", Math.max(...smp.map((x) => x.timers)), "| anims early/late mean:", r0(mean(early.map((x) => x.anims))), "/", r0(mean(late.map((x) => x.anims))), "max:", Math.max(...smp.map((x) => x.anims)), "| nodes early/late:", r0(mean(early.map((x) => x.nodes))), "/", r0(mean(late.map((x) => x.nodes))));
	console.log(" timers at end:", S.timersEnd, JSON.stringify(S.timerPendTypes), "tstats", JSON.stringify(S.tstats));
	console.log(" heap(MB after GC):", R.heap.map((h) => `${h.tag}:${h.heapMB}`).join(" "), "| nodes", R.heap.map((h) => h.nodes).join(","), "| listeners", R.heap.map((h) => h.listeners).join(","));
	const aw = S.cssAnimAtStart; console.log(" finite non-wheel animations running at round-start (after round 0): max", Math.max(...aw.slice(1)), "mean", mean(aw.slice(1))?.toFixed(2));
	console.log(" errors:", R.errs.length, JSON.stringify(R.errs.slice(0, 5)));
}
