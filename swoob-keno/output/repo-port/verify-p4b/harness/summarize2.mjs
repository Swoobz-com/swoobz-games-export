import fs from "node:fs";
const V = "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoob-keno/output/repo-port/verify-p4b";
const wire = new Map();
for (const l of fs.readFileSync("server-requests-5480.jsonl", "utf8").split("\n")) { if (!l) continue; const o = JSON.parse(l); if (o.wire) wire.set(o.url, o.wire); }
const AUDIO = /[.](?:wav|opus|m4a|ogg|mp3)|audio-b1/;
const pathOf = (u) => new URL(u).pathname;
const sumW = (a) => a.reduce((s, x) => s + (wire.get(pathOf(x.url)) || 0), 0);
const out = {};
for (const n of ["phone-practice-demo", "phone-practice", "phone-usdc", "desktop-practice-demo", "desktop-usdc"]) {
  const r = JSON.parse(fs.readFileSync(V + "/c3-" + n + ".json", "utf8"));
  const pre = r.firstLoadReqs.filter((x) => /originals.keno/.test(x.url));
  const post = r.allReqs.filter((x) => /originals.keno/.test(x.url) && x.afterGesture);
  const body = sumW(pre.filter((x) => x.status === 200));
  out[n] = { responses: pre.length, non200: pre.filter((x) => x.status !== 200).map((x) => x.status + " " + pathOf(x.url)), bodyWireBytes: body, docGz9: r.srcdocGz9, totalWithDocGz9: body + r.srcdocGz9, cdpEncodedWithHeaders: pre.reduce((s, x) => s + (x.encoded || 0), 0), audioBeforeGesture: pre.filter((x) => AUDIO.test(x.url)).length, audioAfterGesture: post.filter((x) => AUDIO.test(x.url)).length, postGestureBodyBytes: sumW(post) };
  Object.assign(out[n], { consoleErrors: r.consoleMsgs.filter((m) => m.type === "error").map((m) => m.text), pageErrors: r.pageErrors, failed: r.failed, readyMs: r.readyMs, settleMs: r.settleMs, fatal: r.fatal || null });
  Object.assign(out[n], { sandbox: r.frameSandboxAttr, allow: r.frameAllow, fair: r.fairText, after: r.afterSettle, msgs: (r.hostMsgTypes || []).join(","), wordingHits: r.wording && r.wording.textHits, attrHits: r.wording && r.wording.attrHits, currencyAttr: r.wording && r.wording.currencyAttr, hostStatus: r.hostStatus });
}
fs.writeFileSync(V + "/c3-summary.json", JSON.stringify(out, null, 1));
for (const [k, v] of Object.entries(out)) console.log(k, JSON.stringify({ resp: v.responses, non200: v.non200, body: v.bodyWireBytes, docGz9: v.docGz9, total: v.totalWithDocGz9, cdpEnc: v.cdpEncodedWithHeaders, audioPre: v.audioBeforeGesture, audioPost: v.audioAfterGesture, postBytes: v.postGestureBodyBytes, errs: v.consoleErrors.length, pageErr: v.pageErrors.length, fatal: v.fatal && v.fatal.slice(0, 60) }));
