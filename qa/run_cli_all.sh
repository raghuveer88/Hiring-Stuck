#!/bin/sh
# Runs every file in qa/files through the command line, as of 30 Nov 2026.
# Saves what it prints in out/qa/cli/<file>.log and the outputs in out/qa/cli/<file>/.
mkdir -p out/qa/cli
for f in qa/files/*; do
  n=$(basename "$f")
  start=$(date +%s%N)
  node bin/stuck.js "$f" --as-of 2026-11-30 --out "out/qa/cli/$n" > "out/qa/cli/$n.log" 2>&1
  code=$?
  end=$(date +%s%N)
  echo "$n exit=$code ms=$(( (end - start) / 1000000 ))"
done
