const fs = require("fs");
let s = fs.readFileSync("vdrive.mjs", "utf8");
const anchor = "    if (j === \"A2cr\")";
if (!s.includes(anchor)) throw new Error("anchor");
const add = [
"    if (j === \"ATr\") layer(\"R1ATTRIB-r18\", \"r1-attrib.mjs\", \"r18\", {});",
"    if (j === \"ATh\") layer(\"R1ATTRIB-head\", \"r1-attrib.mjs\", \"head\", {});",
"    if (j === \"A4h\") layer(\"A4-head-main\", \"a4c-vero.mjs\", \"head\", {});",
"    if (j === \"A4r\") layer(\"A4-r18-main\", \"a4c-vero.mjs\", \"r18\", {});",
"    if (j === \"A4h2\") layer(\"A4-head-main2\", \"a4c-vero.mjs\", \"head\", {});",
"    if (j === \"A4r2\") layer(\"A4-r18-main2\", \"a4c-vero.mjs\", \"r18\", {});",
"    if (j === \"I5\") layer(\"item5-control\", \"item5-vero.mjs\", \"r18\", {});",
""].join(String.fromCharCode(10));
s = s.replace(anchor, add + anchor);
fs.writeFileSync("vdrive2.mjs", s);
