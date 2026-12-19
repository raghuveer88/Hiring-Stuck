#!/usr/bin/env bash
# Every tester scenario re-run for QA round 2, one after another.
p=9496
for id in S17 R17 S10 R9 X27a X27b1 X27b2 X27c S2c S14-foreign S14b-foreign S14-partial S14-bad-values R8-blockStorage E5 S3-99999999999 S18 A6c M13 S1 S1b D3 F33 E8 E8b R12; do
  out/r2-after/rerun.sh "$id" "$p" chrome
  p=$((p + 1))
done
for id in R3a S17 R17; do
  out/r2-after/rerun.sh "$id" "$p" edge
  p=$((p + 1))
done
