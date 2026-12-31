#!/bin/bash
# собрать сетки в черновики: bash tools/eskizy/build.sh — все; build.sh step-sabre-deep … — только эти
# → .superpowers/eskizy/mesh-<id>.json и <id>.blend; chk.py печатает пересечения и открытые рёбра
cd "$(dirname "$0")/../.."; T=tools/eskizy; O=.superpowers/eskizy; mkdir -p $O; export PYTHONPATH=.superpowers/py
IDS=$(python $T/mkvar.py $O "$@" | tr -d '\r'); [ -n "$IDS" ] || exit 1
for k in $IDS; do
  rm -f $O/mesh-$k.json
  "${BLENDER:-/c/Program Files/Blender Foundation/Blender 5.3/blender.exe}" -b -P $T/step_blender.py -- "${BASE:-$T/base.json}" $O/var-$k.json $O/mesh-$k.json $O/$k.blend 2>&1 | grep -v -E "^$|Blender 5|quit|Info|Saved"
  [ -s $O/mesh-$k.json ] || { echo "не собралось: $k"; exit 1; }
  python $T/chk.py $O/mesh-$k.json
done
