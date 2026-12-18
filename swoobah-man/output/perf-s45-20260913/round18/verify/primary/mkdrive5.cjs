const fs = require("fs");
let s = fs.readFileSync("vdrive4.mjs", "utf8");
const anchor = "    if (j === \"A2cr\")";
const add = [
"    { const m = /^(A1|A5|A6)-(head|r18)-(main|nocache|cA1|cA5|cA6)-?(p[0-9])?$/.exec(j);",
"      if (m) { const file = m[1].toLowerCase() + \"c-vero.mjs\"; const ctl = m[3] === \"main\" ? \"\" : m[3]; layer(j, file, m[2], ctl ? { VCONTROL: ctl } : {}); } }",
""].join(String.fromCharCode(10));
s = s.replace(anchor, add + anchor);
fs.writeFileSync("vdrive5.mjs", s);
