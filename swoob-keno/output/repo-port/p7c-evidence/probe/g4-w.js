const { f } = c;
return await f.evaluate(() => {
  const s = document.createElement("span");
  s.style.cssText = "position:absolute;font:600 16px/1 Rubik;font-variant-numeric:tabular-nums;white-space:nowrap";
  document.body.append(s);
  const o = {};
  for (const t of ["100.00", "25.00", "1000.00"]) { s.textContent = t; o[t] = s.getBoundingClientRect().width; }
  s.remove();
  const i = document.getElementById("kenoBetIn");
  const cs = getComputedStyle(i);
  o.pad = [cs.paddingLeft, cs.paddingRight, cs.borderLeftWidth];
  return o;
});
