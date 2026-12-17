#!/usr/bin/env bash
# Turns photos into 3D memories (Gaussian splats) with Apple SHARP, on your Mac.
#
#   bash scripts/sharp-photos.sh photos/film/3d
#
# Put 1 photo per place in photos/film/3d/ (e.g. forks.jpg, banff.jpg, sapa.jpg).
# Output: photos/film/3d/splats/<name>.ply  → send them to CC to slim down for the Quest.
#
# First run takes a while (it installs SHARP and downloads its model, ~2 GB).
# Licence: Apple's research licence (apple/ml-sharp). Fine for a private gift;
# don't use it for anything commercial.
set -euo pipefail

IN="${1:-photos/film/3d}"
OUT="$IN/splats"
ENV="$HOME/.sharp-env"

if [ ! -d "$ENV" ]; then
  echo "Setting up SHARP (one time)…"
  python3 -m venv "$ENV"
  "$ENV/bin/pip" install --upgrade pip
  rm -rf /tmp/ml-sharp && git clone --depth 1 https://github.com/apple/ml-sharp /tmp/ml-sharp
  "$ENV/bin/pip" install -r /tmp/ml-sharp/requirements.txt
  "$ENV/bin/pip" install /tmp/ml-sharp
fi

mkdir -p "$OUT"
# --device mps = your M3's GPU
"$ENV/bin/sharp" predict -i "$IN" -o "$OUT" --device mps || "$ENV/bin/sharp" predict -i "$IN" -o "$OUT"
echo "Done → $OUT"
ls -lh "$OUT"
