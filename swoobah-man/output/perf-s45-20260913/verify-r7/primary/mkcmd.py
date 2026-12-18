# -*- coding: utf-8 -*-
import json, io, sys
d = {
 "cwd": "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man",
 "round": 7, "verifier": "primary",
 "baseline": "git HEAD 01c3068accac3ed51838d1ff47f6b8a92274008f, archived from the repo root swoobz-games-export/swoobz-games-export",
 "pathAbbreviation": {"PRIM": "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/perf-s45-20260913/verify-r7/primary"},
 "inputMd5": {"js/xlplay.js": "27c284fe46fa193085ea5be633762eab",
              "js/boardxl.js": "a22e946b82a50fdab16510217fd0b4f9",
              "boardxl.html": "664c71f7c01baa3ae811117a88405097"},
 "treeMd5": {"head (git archive 01c3068a)": "6af86769a6d1f732cfdacc2c0967b4a8",
             "new (head + the 3 working-tree files)": "27c284fe46fa193085ea5be633762eab",
             "r6ctl (new, task-only-r7.diff reverse-applied)": "637af74f7e7abf5421b352bbc7ba8a30"},
 "diffSha256": {"task-only-r7.diff": "b01848698d9abb9e8d850044cfd65b84f94b1e0f44cd12a0a900d2d4af6d6828",
                "full-vs-head-r7.diff": "c9c01e05fcec6f2399b28744eff33d6e63a57f12db9ea8494a255952dcd59c4b"},
 "ports": {"the four 17-rep loops (two servers)": "5290 / 5291", "single-server tools": "5282",
           "ghostpath": "5283", "demandreal": "5284", "touchcost": "5285", "lru": "5286",
           "warmpin-tree": "5287", "warmgiveup": "5288"},
 "canvas": "1568 x 746 = 1169728 px (every 'differing px of' figure below is out of that)",
 "commands": []
}
io.open('commands.json','w',encoding='utf8',newline='\n').write(json.dumps(d, indent=1, ensure_ascii=False))
print('skeleton written')
