# p5d height sweep (harness, KenoScene in a forced-height iframe, DPR 2, reduced motion), 600 to 932 px step 4

Overlap pairs exclude tags x #v2Plate (by design, 6 px); pennants x plate DO count. numPx = smallest pennant number (any state class).

## width 360
clean at 31/84 heights. smallest pennant number at h>=664: 13.77 px (at 600-660: 11.02 px)
- not clean (.lkn-flag x #board .cell+#board .cell x #v2Risk clear<8): 600,604,608
- not clean (#board .cell x #v2Risk clear<8): 612,616,620,624,628,632
- not clean ( clear<8): 636,640,644,648
- not clean (.lkn-flag x #lknSafe+.lkn-flag x #lknSeal): 732,736,740,744,748,752,756,760,764,812,816,820,824,828,832,836,840,844,848,852,856,860,864,868,872,876,880,884,888,892,896,900,904,908,912,916,920,924,928,932
- worse than 5c: 636 (clear 3.2, 5c 8), 640 (clear 3.7, 5c 8), 644 (clear 4.3, 5c 8), 648 (clear 7.5, 5c 8)
- better than 5c: none

| h | n | clear | numPx | rowGap | pairs |
|---|---|---|---|---|---|
| 600 | 12 | -8.7 | 11.02 | 1.87px | {".lkn-flag x #board .cell":9,"#board .cell x #v2Risk":24} |
| 616 | 8 | 7.3 | 11.02 | 1.87px | {"#board .cell x #v2Risk":24} |
| 632 | 8 | 2.6 | 11.02 | 1.87px | {"#board .cell x #v2Risk":3} |
| 648 | 0 | 7.5 | 11.02 | 1.87px | {} |
| 664 | 0 | 8 | 13.77 | 3.83px | {} |
| 680 | 0 | 8 | 16.2 | 6.16px | {} |
| 696 | 0 | 8 | 16.2 | 10.16px | {} |
| 708 | 0 | 8 | 16.2 | 13.16px | {} |
| 712 | 0 | 8 | 16.2 | 14.16px | {} |
| 716 | 0 | 8 | 16.2 | - | {} |
| 728 | 0 | 8.1 | 16.2 | - | {} |
| 744 | 2 | 22.8 | 16.2 | - | {".lkn-flag x #lknSafe":3,".lkn-flag x #lknSeal":2} |
| 760 | 2 | 38.8 | 16.2 | - | {".lkn-flag x #lknSafe":3,".lkn-flag x #lknSeal":2} |
| 776 | 0 | 8 | 16.2 | 9.66px | {} |
| 780 | 0 | 8 | 16.2 | 10.66px | {} |
| 792 | 0 | 8 | 16.2 | 13.66px | {} |
| 796 | 0 | 8 | 16.2 | 14.66px | {} |
| 808 | 0 | 8 | 16.2 | - | {} |
| 824 | 2 | 20.8 | 16.2 | - | {".lkn-flag x #lknSafe":3,".lkn-flag x #lknSeal":2} |
| 840 | 2 | 36.8 | 16.2 | - | {".lkn-flag x #lknSafe":3,".lkn-flag x #lknSeal":2} |
| 856 | 2 | 52.8 | 16.2 | - | {".lkn-flag x #lknSafe":3,".lkn-flag x #lknSeal":2} |
| 872 | 2 | 68.8 | 16.2 | - | {".lkn-flag x #lknSafe":3,".lkn-flag x #lknSeal":2} |
| 888 | 2 | 84.8 | 16.2 | - | {".lkn-flag x #lknSafe":3,".lkn-flag x #lknSeal":2} |
| 904 | 2 | 100.8 | 16.2 | - | {".lkn-flag x #lknSafe":3,".lkn-flag x #lknSeal":2} |
| 920 | 2 | 116.8 | 16.2 | - | {".lkn-flag x #lknSafe":3,".lkn-flag x #lknSeal":2} |

## width 390
clean at 68/84 heights. smallest pennant number at h>=664: 13.69 px (at 600-660: 11 px)
- not clean (.lkn-flag x #board .cell+#board .cell x #v2Risk clear<8): 600,604,608,612,616,620,624,628
- not clean (#board .cell x #v2Risk clear<8): 632,636
- not clean (#board .cell x #v2Risk): 640,644,648,652,656,660
- worse than 5c: none
- better than 5c: none

| h | n | clear | numPx | rowGap | pairs |
|---|---|---|---|---|---|
| 600 | 12 | -10.1 | 11 | 2px | {".lkn-flag x #board .cell":10,"#board .cell x #v2Risk":27} |
| 616 | 12 | -10.5 | 11 | 2.01px | {".lkn-flag x #board .cell":10,"#board .cell x #v2Risk":11} |
| 632 | 8 | 0.6 | 11 | 2.01px | {"#board .cell x #v2Risk":6} |
| 648 | 8 | 8 | 11.05 | 4.12px | {"#board .cell x #v2Risk":6} |
| 664 | 0 | 8 | 13.69 | 4.12px | {} |
| 680 | 0 | 8 | 17.55 | 4.15px | {} |
| 696 | 0 | 8 | 17.55 | 8.15px | {} |
| 708 | 0 | 8 | 17.55 | 11.15px | {} |
| 712 | 0 | 8 | 17.55 | 12.15px | {} |
| 716 | 0 | 8 | 17.55 | 13.15px | {} |
| 728 | 0 | 8 | 17.55 | - | {} |
| 744 | 0 | 8 | 17.55 | - | {} |
| 760 | 0 | 8 | 17.55 | - | {} |
| 776 | 0 | 8 | 17.55 | 7.65px | {} |
| 780 | 0 | 8 | 17.55 | 8.65px | {} |
| 792 | 0 | 8 | 17.55 | 11.65px | {} |
| 796 | 0 | 8 | 17.55 | 12.65px | {} |
| 808 | 0 | 8 | 17.55 | 15.65px | {} |
| 824 | 0 | 8 | 17.55 | - | {} |
| 840 | 0 | 8 | 17.55 | - | {} |
| 856 | 0 | 20.8 | 17.55 | - | {} |
| 872 | 0 | 36.8 | 17.55 | - | {} |
| 888 | 0 | 52.8 | 17.55 | - | {} |
| 904 | 0 | 68.8 | 17.55 | - | {} |
| 920 | 0 | 84.8 | 17.55 | - | {} |

## width 430
clean at 58/84 heights. smallest pennant number at h>=664: 11.01 px (at 600-660: 11.01 px)
- not clean (.lkn-flag x #board .cell+#board .cell x #v2Risk clear<8): 600,604,608,612,616,620,624,628,632,636,640,644,648,652,656
- not clean (.lkn-flag x #board .cell clear<8): 660,664,668
- not clean ( clear<8): 672,676
- not clean (#board .cell x #v2Risk): 768,772,776,780,784,788
- worse than 5c: none
- better than 5c: 680,684,688

| h | n | clear | numPx | rowGap | pairs |
|---|---|---|---|---|---|
| 600 | 12 | -11.3 | 11.01 | 2px | {".lkn-flag x #board .cell":11,"#board .cell x #v2Risk":27} |
| 616 | 12 | -7.1 | 11.01 | 2.11px | {".lkn-flag x #board .cell":7,"#board .cell x #v2Risk":26} |
| 632 | 10 | -2.9 | 11.01 | 2.22px | {".lkn-flag x #board .cell":3,"#board .cell x #v2Risk":26} |
| 648 | 10 | -3 | 11.01 | 2.23px | {".lkn-flag x #board .cell":3,"#board .cell x #v2Risk":11} |
| 664 | 2 | -3 | 11.01 | 2.23px | {".lkn-flag x #board .cell":3} |
| 680 | 0 | 8.1 | 11.01 | 2.66px | {} |
| 696 | 0 | 8 | 14.12 | 4.51px | {} |
| 708 | 0 | 8 | 18.38 | 4.57px | {} |
| 712 | 0 | 8 | 19.34 | 4.9px | {} |
| 716 | 0 | 8 | 19.34 | 5.9px | {} |
| 728 | 0 | 8 | 19.34 | 8.9px | {} |
| 744 | 0 | 8 | 19.34 | 12.9px | {} |
| 760 | 0 | 8 | 19.34 | 16.9px | {} |
| 776 | 8 | 8 | 19.34 | 5.67px | {"#board .cell x #v2Risk":13} |
| 780 | 8 | 8 | 19.34 | 5.81px | {"#board .cell x #v2Risk":10} |
| 792 | 0 | 8 | 19.34 | 5.56px | {} |
| 796 | 0 | 8 | 19.34 | 5.7px | {} |
| 808 | 0 | 8 | 19.34 | 8.4px | {} |
| 824 | 0 | 8 | 19.34 | 12.4px | {} |
| 840 | 0 | 8 | 19.34 | 16.4px | {} |
| 856 | 0 | 8 | 19.34 | - | {} |
| 872 | 0 | 8 | 19.34 | - | {} |
| 888 | 0 | 8 | 19.34 | - | {} |
| 904 | 0 | 20.1 | 19.34 | - | {} |
| 920 | 0 | 36.1 | 19.34 | - | {} |

