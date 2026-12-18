#!/bin/bash
cd "$(dirname "$0")"
export VPORT=5495
timeout 900 node a1.cjs > ../log-a1.txt 2>&1; echo EXIT $? >> ../log-a1.txt
timeout 1500 node g1.cjs desktop > ../log-g1-desktop.txt 2>&1; echo EXIT $? >> ../log-g1-desktop.txt
timeout 1500 node g1.cjs phone2 > ../log-g1-phone2.txt 2>&1; echo EXIT $? >> ../log-g1-phone2.txt
timeout 900 node a5nf.cjs > ../log-a5nf.txt 2>&1; echo EXIT $? >> ../log-a5nf.txt
echo CHAIN_DONE > ../chain4.done
