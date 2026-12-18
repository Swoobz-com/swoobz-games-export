const fs = require("fs");
let s = fs.readFileSync("vdrive2.mjs", "utf8");
const anchor = "    if (j === \"A2cr\")";
const R13 = "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/optimization/_xlplay-r13-backup.js";
const add = [
"    if (j.startsWith(\"A7r\")) layer(\"A7-r18-\" + j, \"a7c-vero.mjs\", \"r18\", {});",
"    if (j === \"A7h\") layer(\"A7-head\", \"a7c-vero.mjs\", \"head\", {});",
"    if (j === \"A7x\") layer(\"A7-r13-mustfail\", \"a7c-vero.mjs\", \"r18\", { VXLPLAY: \"" + R13 + "\", VMD5: \"a3ede3a5d6ca78d48c2cb6d6d68e81be\" });",
""].join(String.fromCharCode(10));
s = s.replace(anchor, add + anchor);
fs.writeFileSync("vdrive3.mjs", s);
