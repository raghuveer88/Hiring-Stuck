#!/usr/bin/env bash
# Copies the re-run logs, the read-back downloads and chosen screenshots into
# docs/qa/round-2/after/, with this computer's paths written as <repo> and the
# tester's files named by their committed copies (the same bytes).
set -e
A=docs/qa/round-2/after
mkdir -p "$A/steps" "$A/files"
cp .worktrees/qa-2/out/qa-2/files/backup/partial.json .worktrees/qa-2/out/qa-2/files/backup/bad-values.json "$A/files/"
clean() {
  sed -e 's#C:\\\\Users\\\\<user>\\\\Desktop\\\\Hiring Stuck Project#<repo>#g' -e 's#C:\\Users\\<user>\\Desktop\\Hiring Stuck Project#<repo>#g' \
      -e 's#C:/Users/<user>/Desktop/Hiring Stuck Project#<repo>#g' -e 's#/c/Users/<user>/Desktop/Hiring Stuck Project#<repo>#g' \
      -e 's#\.worktrees/qa-2/out/qa-2/files/backup/foreign\.json#docs/qa/round-2/files/S14-not-a-backup.json#g' \
      -e 's#\.worktrees/qa-2/out/qa-2/files/backup/#docs/qa/round-2/after/files/#g' \
      -e 's#\.worktrees/qa-2/out/qa-2/files/#docs/qa/round-2/files/#g' \
      -e 's#C:\\\\Users\\\\<user>\\\\AppData[^"]*#<temp>#g' -e 's#C:\\Users\\<user>\\AppData[^ ]*#<temp>#g'
}
# name source-folder [rows for the read-back]
one() {
  local name="$1" dir="$2" rows="$3"
  [ -f "$dir/log.txt" ] || { echo "missing $dir"; return; }
  clean < "$dir/log.txt" > "$A/browser-$name.log"
  [ -f "$dir/steps.json" ] && clean < "$dir/steps.json" > "$A/steps/$name.json"
  if [ -d "$dir/downloads" ]; then node out/r2-after/show.js "$dir" "$rows" | clean > "$A/$name-downloads.txt"; fi
  echo "collected $name"
}
one R3a out/r2-after/R3a-chrome 9,49,50,51
one R3a-edge out/r2-after/R3a-edge 9,49,50,51
one S17 out/r2-after/S17-chrome 2,7,9,13
one S17-edge out/r2-after/S17-edge 2,7,9,13
one R17 out/r2-after/R17-chrome
one R17-edge out/r2-after/R17-edge
one R17b out/r2-after/R17b-chrome 2,9
one R17c out/r2-after/R17c-chrome 2,9
one S10 out/r2-after/S10-chrome 2,9
one R11 out/r2-after/R11-mine
one R8-blockStorage out/r2-after/R8-blockStorage-chrome
one R9 out/r2-after/R9-chrome
one X27a out/r2-after/X27a-chrome
one X27b1 out/r2-after/X27b1-shared
one X27b2 out/r2-after/X27b2-shared
one X27c out/r2-after/X27c-chrome
one R2-3 out/r2-after/R2-3-mine
one S2c out/r2-after/S2c-chrome
one S14-foreign out/r2-after/S14-foreign-chrome
one S14b-foreign out/r2-after/S14b-foreign-chrome
one S14-partial out/r2-after/S14-partial-chrome
one S14-bad-values out/r2-after/S14-bad-values-chrome
one E5 out/r2-after/E5-mine
one F3 out/r2-after/F3-mine
one F3c out/r2-after/F3c-mine
one S4 out/r2-after/S4-mine
one S3-99999999999 out/r2-after/S3-99999999999-chrome
one S18 out/r2-after/S18-chrome
one P2b "out/r2-after/batch/P-P2b-closed-and-open-record.csv-chrome"
one F19 "out/r2-after/batch/F-F19-blank-lines.csv-chrome"
one F30 out/r2-after/F30-mine
one F13 "out/r2-after/batch/F-F13-no-status-date.csv-chrome"
one A6c out/r2-after/A6c-chrome
one M13 out/r2-after/M13-chrome
one S1 out/r2-after/S1-chrome
one S1b out/r2-after/S1b-chrome
one E8 out/r2-after/E8-chrome
one E8b out/r2-after/E8b-chrome
one P10 "out/r2-after/batch/P-P10-very-long.csv-chrome"
one D3 out/r2-after/D3-chrome
one F33 out/r2-after/F33-chrome
for f in out/r2-after/cli/*.txt; do clean < "$f" > "$A/cli-$(basename "$f")"; done
for d in out/r2-after/custom; do for f in "$d"/*.json; do clean < "$f" > "$A/steps/$(basename "$f")"; done; done
for f in rerun.sh all.sh all2.sh show.js collect.sh; do clean < "out/r2-after/$f" > "$A/steps/$f"; done
