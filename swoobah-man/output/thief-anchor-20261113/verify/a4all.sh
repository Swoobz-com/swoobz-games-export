#!/bin/bash
cd "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/thief-anchor-20261113/verify"
( node a4.mjs def new 8 0 2 > a4-def-new-8.log 2>&1 ; node a4.mjs def new 16.7 0 2 > a4-def-new-16.log 2>&1 ) &
( node a4.mjs env new 8 0 2 > a4-env-new-8.log 2>&1 ; node a4.mjs env new 16.7 0 2 > a4-env-new-16.log 2>&1 ) &
( node a4.mjs def old 8 0 2 > a4-def-old-8.log 2>&1 ; node a4.mjs def old 16.7 0 2 > a4-def-old-16.log 2>&1 ) &
wait
echo ALLDONE > a4all.status
