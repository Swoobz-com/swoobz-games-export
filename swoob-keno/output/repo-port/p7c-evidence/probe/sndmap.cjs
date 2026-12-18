// sound buffer length (samples) -> sfx name, from the shipped wav files
const fs = require("fs"), path = require("path");
const dir = "C:/Users/Erstr/swoobz-keno/app/platform/public/originals/keno";
const s = fs.readFileSync("C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoob-keno/output/s17-betui/b1-world/tree/js/keno-audio.js", "utf8");
const F = JSON.parse(/var FILES = (\{.*?\});\r?\n/.exec(s)[1]);
const out = {};
for (const [k, v] of Object.entries(F.sfx)) {
  try {
    const b = fs.readFileSync(path.join(dir, "audio-b1", v.file));
    const ch = b.readUInt16LE(22), bits = b.readUInt16LE(34);
    for (let o = 12; o < b.length;) {
      const id = b.toString("ascii", o, o + 4), sz = b.readUInt32LE(o + 4);
      if (id === "data") { (out[sz / (ch * bits / 8)] ||= []).push(k); break; }
      o += 8 + sz;
    }
  } catch (e) { (out["?"] ||= []).push(k + " " + e.message.slice(0, 40)); }
}
console.log(JSON.stringify(out, null, 1));
