const { p, f, w, h, sleep, pick, target } = c;
await pick(f);
const st = () => f.evaluate(() => {
  const t = document.getElementById("v2Turbo");
  const pips = [...t.querySelectorAll(".keno-pip")].map((x) => {
    const r = x.getBoundingClientRect();
    return (x.hasAttribute("data-on") ? "on" : "off") + ":" + r.width.toFixed(1);
  });
  const live = [...document.querySelectorAll("[aria-live]")]
    .map((e) => (e.id || e.className) + "=" + e.textContent.trim().slice(0, 70))
    .filter((s) => !s.endsWith("="));
  const leaf = [...document.querySelectorAll("body *")].filter((e) => !e.children.length);
  const seen = leaf.filter((e) => e.textContent.includes("Instant") &&
    e.getBoundingClientRect().width > 2 && getComputedStyle(e).visibility !== "hidden" &&
    +getComputedStyle(e).opacity > 0.1).map((e) => (e.id || e.className) + ":" + e.textContent.slice(0, 60));
  const r = t.getBoundingClientRect();
  const d = document.documentElement.dataset;
  return { label: t.innerText.replace(/\s+/g, " "), title: t.title,
    aria: t.getAttribute("aria-label"), pressed: t.getAttribute("aria-pressed"), pips, live,
    legacy: document.getElementById("turbo")?.title, instantSeen: seen,
    pace: d.kenoPace + "/" + d.kenoPaceNext, box: Math.round(r.width) + "x" + Math.round(r.height) };
});
const out = {};
for (const n of ["0-normal", "1-turbo", "2-instant", "3-normal"]) {
  out[n] = await st();
  const hd = await f.$("#v2Turbo");
  await hd.screenshot({ path: `../shots/pill-${target}-${w}x${h}-${n}.png` });
  await f.evaluate(() => document.getElementById("v2Turbo").click());
  await sleep(450);
}
await p.screenshot({ path: `../shots/pill-${target}-${w}x${h}-page.png` });
return out;
