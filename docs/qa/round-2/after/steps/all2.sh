#!/usr/bin/env bash
# The second set of re-runs: scenarios whose steps the fixes changed on purpose,
# the two that share a profile, the tester's file scenarios, and steps of my own.
p=9530
CHECK_START='s#\[data-action=start-over\]#[data-action=check-start-over]#g'
out/r2-after/rerun.sh A6c $((p++)) chrome
EXTRA_SED="$CHECK_START" out/r2-after/rerun.sh S2c $((p++)) chrome
EXTRA_SED="$CHECK_START" out/r2-after/rerun.sh M13 $((p++)) chrome
EXTRA_SED="$CHECK_START"'; s#"ms": 1500#"ms": 62000#' out/r2-after/rerun.sh D3 $((p++)) chrome
for id in R17b R17c E8; do out/r2-after/rerun.sh $id $((p++)) chrome; done
for id in batch/F-F19-blank-lines.csv batch/P-P2b-closed-and-open-record.csv batch/P-P10-very-long.csv batch/F-F13-no-status-date.csv; do out/r2-after/rerun.sh "$id" $((p++)) chrome; done
# X27b: details saved first (b1), then storage full in the same profile (b2), as the tester ran it.
rm -rf out/r2-after/X27b-profile
for id in X27b1 X27b2; do
  mkdir -p "out/r2-after/$id-shared"
  sed 's#"out/qa-2/files/#"docs/qa/round-2/files/#g' ".worktrees/qa-2/out/qa-2/$id/steps.json" > "out/r2-after/$id-shared/steps.json"
  node qa/qa-browse.js "out/r2-after/$id-shared/steps.json" --port $((p++)) --out "out/r2-after/$id-shared" --profile out/r2-after/X27b-profile > "out/r2-after/$id-shared/log.txt" 2>&1
  echo "== $id (shared profile): $(tail -2 "out/r2-after/$id-shared/log.txt" | tr '\n' ' ')"
done
for id in R2-3 R11 E5 S4 F30 F3 F3c; do
  mkdir -p "out/r2-after/$id-mine"
  node qa/qa-browse.js "out/r2-after/custom/$id.json" --port $((p++)) --out "out/r2-after/$id-mine" > "out/r2-after/$id-mine/log.txt" 2>&1
  echo "== $id (my steps): $(tail -2 "out/r2-after/$id-mine/log.txt" | tr '\n' ' ')"
done
