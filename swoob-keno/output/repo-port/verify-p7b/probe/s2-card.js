const { p, f, w, h, sleep, pick, target } = c;
await pick(f);
await f.evaluate(() => document.getElementById("auto").click());
await sleep(500);
const measure = () => f.evaluate(() => {
  const card = document.getElementById("autoConfig");
  const body = card.querySelector(".lkn-autobody");
  const sc = (e) => [e.scrollHeight, e.clientHeight, getComputedStyle(e).overflowY].join("/");
  const ctl = [...card.querySelectorAll("button, input")].filter((e) => e.offsetParent);
  const pts = [[0.5, 0.5], [0.15, 0.5], [0.85, 0.5], [0.5, 0.2], [0.5, 0.8]];
  const hits = ctl.map((e) => {
    const r = e.getBoundingClientRect();
    const ok = pts.filter(([a, b]) => {
      const t = document.elementFromPoint(r.left + r.width * a, r.top + r.height * b);
      return t === e || e.contains(t);
    }).length;
    const g = e.closest(".lkn-chips")?.dataset.for || "";
    const inView = r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth;
    return { id: e.id || g + ":" + e.dataset.v, w: +r.width.toFixed(1),
      h: +r.height.toFixed(1), ok, inView };
  });
  const X = (a, b) => {
    const p = document.querySelector(a)?.getBoundingClientRect();
    const q = document.querySelector(b)?.getBoundingClientRect();
    if (!p || !q || !p.width || !q.width) return null;
    const ox = Math.min(p.right, q.right) - Math.max(p.left, q.left);
    const oy = Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top);
    return [+ox.toFixed(1), +oy.toFixed(1)];
  };
  const note = document.getElementById("kenoRoundsNote");
  const bad = hits.filter((x) => x.ok < 5 || !x.inView || x.h < 43.5 || x.w < 43.5);
  const cr = card.getBoundingClientRect();
  return { card: sc(card), body: sc(body), cardBox: [cr.top, cr.bottom, innerHeight].map(Math.round).join("/"),
    hscroll: document.documentElement.scrollWidth - innerWidth, n: hits.length, bad,
    inputVsHint: X("#kenoRoundsIn", "#lknAutoHint"), noteVsHint: X("#kenoRoundsNote", "#lknAutoHint"),
    noteVsChips: X("#kenoRoundsNote", '[data-for="autoRounds"] .lkn-chips-r'),
    noteClip: note ? [note.scrollWidth - note.clientWidth, note.scrollHeight - note.clientHeight] : null,
    inputVsTitle: X("#kenoRoundsIn", "#lknAutoT"), law: document.getElementById("runLaw")?.innerText };
});
const out = {};
const type = async (t) => {
  await f.focus("#kenoRoundsIn");
  await p.keyboard.down("Control");
  await p.keyboard.press("a");
  await p.keyboard.up("Control");
  await p.keyboard.press("Backspace");
  if (t) await p.keyboard.type(t);
  await sleep(300);
};
const shot = (n) => p.screenshot({ path: `../shots/card-${target}-${w}x${h}-${n}.png` });
for (const [n, t] of [["empty", ""], ["typed7", "7"], ["note501", "501"], ["noteabc", "12abc"]]) {
  if (t) await type(t);
  out[n] = await measure();
  await shot(n);
}
return out;
