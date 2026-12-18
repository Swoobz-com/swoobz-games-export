const fs = require("fs");
let s = fs.readFileSync("vdrive3.mjs", "utf8");
const anchor = "    if (j === \"A2cr\")";
const add = [
"    if (j === \"dNS\") dispagree(\"dispagree-r18-noservice\", \"r18\", [\"--control=noservice\", \"--casts\", \"s41\"]);",
"    if (j === \"dBW\") dispagree(\"dispagree-r18-brokenwarm\", \"r18\", [\"--control=brokenwarm\", \"--casts\", \"s41\"]);",
"    if (j === \"dRmis\") dispagree(\"dispagree-r18-misdecl\", \"r18\", [\"--require-symbol=window.__vero18Misdeclared\", \"--casts\", \"s38\"]);",
"    if (j === \"sRmis\") await s44(\"s44-r18-misdecl\", \"r18\", [\"--require-symbol=window.__vero18Misdeclared\"]);",
""].join(String.fromCharCode(10));
s = s.replace(anchor, add + anchor);
fs.writeFileSync("vdrive4.mjs", s);
