// The speed control's face in each speed: every text row inside the plate with a 6 px rim inset (inset > 0 = clear of the rim).
const { p, f, w, h, sleep, pick, target } = c;
await pick(f);
const st = () => f.evaluate(() => {
  const t = document.getElementById("v2Turbo");
  const b = t.getBoundingClientRect();
  const RIM = 6;
  const rows = [...t.querySelectorAll(".keno-pace > *")].map((e) => {
    const r = e.getBoundingClientRect();
    return { el: e.tagName.toLowerCase() + (e.className ? "." + e.className : ""), text: e.textContent,
      font: getComputedStyle(e).fontSize, left: +(r.left - b.left - RIM).toFixed(1), right: +(b.right - RIM - r.right).toFixed(1),
      top: +(r.top - b.top - RIM).toFixed(1), bottom: +(b.bottom - RIM - r.bottom).toFixed(1) };
  });
  const minInset = Math.min(...rows.flatMap((r) => [r.left, r.right, r.top, r.bottom]));
  const d = document.documentElement.dataset;
  return { face: t.innerText.replace(/\s+/g, " "), aria: t.getAttribute("aria-label"), box: Math.round(b.width) + "x" + Math.round(b.height),
    pace: d.kenoPace + "/" + d.kenoPaceNext, minInset, rows,
    autoState: document.getElementById("autoState")?.textContent ?? null };
});
const out = {};
for (const n of ["0-normal", "1-turbo", "2-instant", "3-normal"]) {
  out[n] = await st();
  const hd = await f.$("#v2Turbo");
  await hd.screenshot({ path: `../shots/pill-${target}-${w}x${h}-${n}.png` });
  await f.evaluate(() => document.getElementById("v2Turbo").click());
  await sleep(450);
}
return out;
