const { f, sleep, pick } = c;
await pick(f);
await f.evaluate(() => document.getElementById("auto").click());
await sleep(500);
return f.evaluate(() => {
  const q = (s) => document.querySelector(s);
  return { html: q("#autoConfig").outerHTML.replace(/\s+/g, " ").slice(0, 3600),
    auto: q("#v2Auto").outerHTML.slice(0, 400), turbo: q("#v2Turbo").outerHTML.slice(0, 600) };
});
