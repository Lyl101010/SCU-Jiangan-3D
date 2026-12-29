#!/usr/bin/env bash
# Use already built 43e4395 and 43e4395 + art-first.patch archives.
# No remote URL and no screenshots in the timing runs.
set -euo pipefail
base=$(realpath "${1:?baseline directory}")
study=$(realpath "${2:?candidate directory}")
tag=${3:-art-time}
[[ "$base" != "$study" && -f "$base/dist/index.html" && -f "$study/dist/index.html" ]]
[[ -z ${CAMPUS_URL:-} && "${tag}" =~ ^[[:alnum:]_-]+$ ]]
export CAMPUS_VIEW_TIMEOUT_MS=${CAMPUS_VIEW_TIMEOUT_MS:-720000}
run_view(){
  local source="$1" run="$2" device="$3" view="$4"
  (cd "$source" && node tests/startup.mjs "$tag-$run-$device-$view" "$device" medium timing dist "scene=$view")
}
date -u
# Alternate order and reverse it on the other viewport.
i=0
for device in desktop mobile; do
  for view in artPassage artGallery artSlope; do
    if (( i%2 == 0 )); then
      run_view "$base" base "$device" "$view"
      run_view "$study" study "$device" "$view"
    else
      run_view "$study" study "$device" "$view"
      run_view "$base" base "$device" "$view"
    fi
    i=$(( i+1 ))
  done
done
date -u
