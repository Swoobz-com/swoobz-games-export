const { b, p, f, el, w, h, sleep, pick, target, fs } = c;
await pick(f);
await f.evaluate(() => document.getElementById("auto").click());
await sleep(400);
const chip = (g, v) => f.evaluate((g, v) => [...document.querySelectorAll(
  `.lkn-chips[data-for="${g}"] .lkn-chip`)].find((x) => x.dataset.v === v).click(), g, v);
const lum = (r, g, b) => {
  const k = (v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * k(r) + 0.7152 * k(g) + 0.0722 * k(b);
};
const cr = (a, b) => +((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)).toFixed(2);
const q = (s, x) => s[Math.min(s.length - 1, Math.floor(s.length * x))];
const info = () => f.evaluate(() => {
  const a = document.getElementById("v2Auto");
  const g = document.createRange();
  g.selectNodeContents(a);
  const t = [...g.getClientRects()].filter((r) => r.width > 3)
    .map((r) => [r.x, r.y, r.width, r.height]);
  const r = a.getBoundingClientRect();
  return { text: a.innerText, dis: a.getAttribute("aria-disabled"),
    exp: a.getAttribute("aria-expanded"), box: [r.x, r.y, r.width, r.height], t,
    k: devicePixelRatio, css: getComputedStyle(a).color, armed: a.classList.contains("armed") };
});
const decode = async (A, t, box, k) => {
  const im = new Image();
  im.src = "data:image/png;base64," + A;
  await im.decode();
  const x = new OffscreenCanvas(im.width, im.height).getContext("2d");
  x.drawImage(im, 0, 0);
  const out = [];
  for (const [tx, ty, tw, th] of t) {
    const d = x.getImageData(Math.round((tx - box[0]) * k), Math.round((ty - box[1]) * k),
      Math.round(tw * k), Math.round(th * k)).data;
    for (let i = 0; i < d.length; i += 4) out.push([d[i], d[i + 1], d[i + 2]]);
  }
  return out;
};
const meas = async (n) => {
  const i = await info();
  const fr = await el.boundingBox();
  const path = `../shots/plate-${target}-${w}x${h}-${n}.png`;
  const clip = { x: fr.x + i.box[0], y: fr.y + i.box[1], width: i.box[2], height: i.box[3] };
  await p.screenshot({ path, clip, captureBeyondViewport: true });
  const p2 = await b.newPage();
  const A = fs.readFileSync(path).toString("base64");
  const px = await p2.evaluate(decode, A, i.t, i.box, i.k);
  await p2.close();
  await p.bringToFront();
  const L = px.map(([r, g, b]) => lum(r, g, b)).sort((x, y) => x - y);
  const avg = (s) => s.reduce((a, v) => a + v, 0) / s.length;
  let best = 0, thr = 0;
  for (let j = 1; j < 100; j++) {
    const t = j / 100, lo = L.filter((v) => v < t), hi = L.filter((v) => v >= t);
    if (!lo.length || !hi.length) continue;
    const s = lo.length * hi.length * (avg(hi) - avg(lo)) ** 2;
    if (s > best) [best, thr] = [s, t];
  }
  const lo = L.filter((v) => v < thr), hi = L.filter((v) => v >= thr);
  const dark = lo.length <= hi.length;
  const ink = dark ? lo : hi, bg = dark ? hi : lo;
  const core = dark ? q(ink, 0.1) : q(ink, 0.9);
  return { n, text: i.text, armed: i.armed, dis: i.dis, exp: i.exp, css: i.css, px: L.length,
    inkShare: +(ink.length / L.length).toFixed(2), ink: dark ? "dark" : "light",
    medianVsMedian: cr(q(ink, 0.5), q(bg, 0.5)), coreVsBgMedian: cr(core, q(bg, 0.5)),
    coreVsBgWorst5: cr(core, dark ? q(bg, 0.05) : q(bg, 0.95)) };
};
const out = [];
const auto = () => f.evaluate(() => document.getElementById("auto").click());
await f.evaluate(() => document.getElementById("auto").click());
await sleep(500);
out.push(await meas("idle"));
await auto();
await sleep(500);
out.push(await meas("card-open"));
await chip("autoRounds", "25");
await chip("autoLoss", "off");
await sleep(300);
out.push(await meas("armed-open"));
await auto();
await sleep(700);
out.push(await meas("armed-closed"));
await auto();
await sleep(500);
await f.evaluate(() => document.getElementById("lknAutoGo").click());
await sleep(2500);
out.push(await meas("running"));
await sleep(1500);
out.push(await meas("running2"));
return out;
