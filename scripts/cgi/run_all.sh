#!/usr/bin/env bash
# Pipeline completo: geometria do recheio (paralelo) -> render -> WebP
set -e
cd "$(dirname "$0")"
export PYTHONIOENCODING=utf-8
N=${N:-239}
for P in desktop mobile; do
  SPP=28; [ "$P" = mobile ] && SPP=26
  python render_frames.py geometry $P $N 6
  python render_frames.py render $P $N $SPP
  python render_frames.py export $P $N
done
echo "PIPELINE OK"
