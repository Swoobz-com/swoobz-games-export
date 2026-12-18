const { p, f, w, h, sleep, pick, target } = c;
await pick(f);
await f.evaluate(() => document.getElementById("auto").click());
await sleep(400);
return await f.evaluate(() => {
  const e = document.getElementById("lknAutoHint");
  const s = getComputedStyle(e);
  const cfg = document.getElementById("autoConfig");
  const t = cfg.querySelector(".lkn-autotitle");
  const ts = getComputedStyle(t);
  return { ih: innerHeight, iw: innerWidth, parent: e.parentNode.className, pos: s.position, top: s.top, left: s.left, right: s.right, minH: s.minHeight, font: s.font, lh: s.lineHeight, align: s.alignItems, padding: s.padding, transform: s.transform, translate: s.translate,
    cfgPos: getComputedStyle(cfg).position, cfgRect: cfg.getBoundingClientRect().toJSON(), cfgPad: getComputedStyle(cfg).padding, cfgBorder: getComputedStyle(cfg).borderWidth,
    title: t.getBoundingClientRect().toJSON(), titleFont: ts.font, titleText: t.textContent, titleKids: [...t.children].map((k) => k.tagName + "." + k.className + ":" + JSON.stringify(k.getBoundingClientRect().toJSON())) };
});
