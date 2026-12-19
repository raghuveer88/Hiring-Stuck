#!/usr/bin/env bash
# Re-runs one of the QA round 2 tester's scenarios on this build:
#   out/r2-after/rerun.sh <scenario> <port> [chrome|edge]
# The tester's steps are copied as they are; only the paths to the tester's
# files are pointed at the qa-2 worktree, where those files are.
id="$1"; port="$2"; browser="${3:-chrome}"
src=".worktrees/qa-2/out/qa-2/$id/steps.json"
dir="out/r2-after/$id-$browser"
mkdir -p "$dir"
# EXTRA_SED: one more change for a step the fix changed on purpose (named in the triage).
sed -e 's#"out/qa-2/files/#"docs/qa/round-2/files/#g' -e "${EXTRA_SED:-s#^##}" "$src" > "$dir/steps.json"
node qa/qa-browse.js "$dir/steps.json" --browser "$browser" --port "$port" --out "$dir" > "$dir/log.txt" 2>&1
echo "== $id ($browser): $(grep -c '^> ' "$dir/log.txt") steps, $(tail -3 "$dir/log.txt" | tr '\n' ' ')"
