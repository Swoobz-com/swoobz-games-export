#!/bin/sh
# the full self-check set (run from swoob-keno/): BEFORE (orig), AFTER (new), and the strict control (ctl_cut)
ALL="desktop-normal desktop-turbo desktop-br-normal phone-normal phone-turbo desktop-normal-flipRM+0 desktop-normal-flipRM+100 desktop-normal-flipRM+200 desktop-turbo-flipRM+50"
sh art/s10-muzzle/run_variant.sh new $ALL
sh art/s10-muzzle/run_variant.sh orig $ALL
sh art/s10-muzzle/run_variant.sh ctl_cut desktop-normal desktop-turbo phone-normal phone-turbo
echo RUN_ALL_DONE
