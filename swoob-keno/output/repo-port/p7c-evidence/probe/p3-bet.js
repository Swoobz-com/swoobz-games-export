// Item 8: the inline bet field in the bet bar. Idle, editing, note; overlap of the bar and note line with FIRE,
// the header status line, the balance bar and the neighbouring plates; Enter / blur / stepper / Escape; locks;
// on-screen keyboard (viewport 300 px shorter).
const { b, p, f, el, w, h, sleep, pick, target } = c;
await pick(f);
await sleep(300);
const shot = (n) => p.screenshot({ path: `../shots/bet-${target}-${w}x${h}-${n}.png` });
const geo = () => f.evaluate(() => {
  const box = (e) => { if (!e) return null; const r = e.getBoundingClientRect(); return r.width ? r : null; };
  const gap = (a, b) => (a && b ? +Math.max(b.left - a.right, a.left - b.right, b.top - a.bottom, a.top - b.bottom).toFixed(1) : null);
  const vis = (e) => e && !e.hidden && getComputedStyle(e).display !== "none" && box(e);
  const bal = document.getElementById("v2Strip");
  const head = document.querySelector("#v2 .v2-plate");
  const note = document.getElementById("kenoBetNote");
  const inp = document.getElementById("kenoBetIn");
  const bar = document.getElementById("v2Bet");
  const nb = vis(note) ? box(note) : null;
  const o = { bet: document.getElementById("v2BetV").textContent, editing: !inp.hidden, note: vis(note) ? note.textContent : "",
    noteFont: getComputedStyle(note).fontSize, inputFont: getComputedStyle(inp).fontSize, focused: document.activeElement === inp,
    vh: innerHeight };
  const n = { FIRE: document.getElementById("v2Fire"), headerStatus: head, balanceBar: bal, AUTO: document.getElementById("v2Auto"),
    SPEED: document.getElementById("v2Turbo"), Random: document.getElementById("v2Random"), Clear: document.getElementById("v2Clear") };
  o.barVs = {}; o.noteVs = {};
  for (const [k, e] of Object.entries(n)) { o.barVs[k] = gap(box(bar), box(e)); o.noteVs[k] = nb ? gap(nb, box(e)) : null; }
  if (nb) o.noteBox = [nb.left, nb.top, nb.right, nb.bottom].map((v) => +v.toFixed(1));
  // the chart: its plate, and its printed text (glyph line boxes), against the note
  const ch = document.getElementById("v2Chart");
  if (nb && box(ch)) {
    const rg = document.createRange();
    rg.selectNodeContents(ch);
    const tr = [...rg.getClientRects()].filter((x) => x.width > 1);
    o.noteVs.ChartPlate = gap(nb, box(ch));
    o.noteVs.ChartText = tr.length ? Math.min(...tr.map((t) => gap(nb, t))) : null;
  }
  if (!inp.hidden) {
    const r = box(inp);
    const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    o.input = { box: [r.left, r.top, r.right, r.bottom].map((v) => +v.toFixed(1)), fullyVisible: r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth,
      onTop: t === inp, textFits: inp.scrollWidth <= inp.clientWidth, value: inp.value };
  }
  const steps = ["v2Dec", "v2Inc"].map((id) => { const e = document.getElementById(id); const r = e.getBoundingClientRect(); const a = getComputedStyle(e, "::after"); return id + ":" + Math.round(r.width) + "x" + Math.round(r.height) + " inset " + a.inset; });
  o.steppers = steps;
  return o;
});
const val = () => f.evaluate(() => document.querySelector("#v2Bet .v2-bet-val").click());
const keys = async (t) => { await p.keyboard.down("Control"); await p.keyboard.press("a"); await p.keyboard.up("Control"); await p.keyboard.press("Backspace"); if (t) await p.keyboard.type(t); };
const out = {};
out.idle = await geo(); await shot("1-idle");
await val(); await sleep(200);
out.editing = await geo(); await shot("2-editing");
await keys("100"); await sleep(100);
out.editing100 = await geo();
await keys("7"); await p.keyboard.press("Enter"); await sleep(250);
out.enter7 = await geo(); await shot("3-note");
await sleep(2700);
out.noteCleared = await geo();
await val(); await keys("50"); await p.keyboard.press("Escape"); await sleep(200);
out.escape50 = await geo();
await val(); await keys("2"); await f.evaluate(() => document.getElementById("kenoBetIn").blur()); await sleep(200);
out.blur2 = await geo();
await val(); await keys("10");
const inc = await f.$("#v2Inc"); await inc.tap(); await sleep(400);
out.typed10ThenPlus = await geo();
await val(); await keys("0.01"); await p.keyboard.press("Enter"); await sleep(200);
out.min = await geo();
await val(); await keys("5000"); await p.keyboard.press("Enter"); await sleep(200);
out.max = await geo(); await shot("4-note-max");
await val(); await keys("abc"); await p.keyboard.press("Enter"); await sleep(200);
out.invalid = await geo();
// on-screen keyboard: the viewport 300 px shorter while the field is open
await val(); await sleep(150);
const vp = p.viewport();
await p.setViewport({ ...vp, height: vp.height - 300 }); await sleep(700);
out.keyboard = await geo(); await shot("5-keyboard");
await p.setViewport(vp); await sleep(700);
await f.evaluate(() => document.getElementById("kenoBetIn").blur()); await sleep(300);
// a round starting while the field is open closes it and keeps the bet; during the round it does not open
await val(); await keys("20"); await sleep(100);
const before = (await geo()).bet;
await f.evaluate(() => document.getElementById("v2Fire").click()); await sleep(250);
const r1 = await geo();
await val(); await sleep(150);
const r2 = await geo();
out.roundStart = { betBefore: before, after: r1.bet, editingAfterStart: r1.editing, opensDuringRound: r2.editing };
return out;
