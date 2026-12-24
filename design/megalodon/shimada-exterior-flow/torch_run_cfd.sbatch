#!/usr/bin/env bash
#SBATCH --job-name=shimada-exterior-smoke
#SBATCH --ntasks=1
#SBATCH --cpus-per-task=1
#SBATCH --mem=24G
#SBATCH --time=04:00:00

# Coarse single-rank diagnostic. Mesh and solver output stay on Torch.
set -euo pipefail
umask 077

case_dir=$(realpath "${1:?Pass the generated case directory}")
image=$(realpath "${2:?Pass the staged OpenFOAM v2412 SIF}")
surface=constant/triSurface/shark.obj
audit=geometry-audit.json
apptainer=/share/apps/apptainer/bin/apptainer
cd "$case_dir"

python3 - "$surface" "$audit" <<'PY'
import hashlib
import json
import sys
from pathlib import Path

surface, audit_file = map(Path, sys.argv[1:])
audit = json.loads(audit_file.read_text())
assert audit["source_object"] == "bodymesh"
checks = audit["repaired"]
assert checks["watertight"] and checks["components"] == 1
assert checks["proper_intersecting_triangles"] == 0
assert checks["degenerate_faces"] == 0
assert hashlib.sha256(surface.read_bytes()).hexdigest() == audit["surface_sha256"]
PY

run() {
  "$apptainer" run --bind "$case_dir:$case_dir" --pwd "$case_dir" "$image" "$@"
}

logs="logs-${SLURM_JOB_ID:?Run this script through Slurm}"
mkdir "$logs"
# A changed case must get a new directory to preserve existing outputs.
[[ ! -d constant/polyMesh ]] || { printf 'Use a fresh case directory\n' >&2; exit 1; }

run surfaceCheck -checkSelfIntersection -outputThreshold 0 "$surface" | tee "$logs/surfaceCheck"
grep -qi 'Surface is closed' "$logs/surfaceCheck"
grep -q 'Surface is not self-intersecting' "$logs/surfaceCheck"

run blockMesh -case "$case_dir" | tee "$logs/blockMesh"
run snappyHexMesh -overwrite -case "$case_dir" | tee "$logs/snappyHexMesh"
run checkMesh -allTopology -allGeometry -case "$case_dir" | tee "$logs/checkMesh"
grep -q 'Mesh OK\.' "$logs/checkMesh"

run simpleFoam -case "$case_dir" | tee "$logs/simpleFoam"
grep -Eq '^End[[:space:]]*$' "$logs/simpleFoam"
# Keep the original p and U fields and retain the coarse-grid log for
# assessing residuals, force histories and wall y+ before reporting results.
latest=$(run foamListTimes -latestTime -case "$case_dir" | tail -1)
[[ "$latest" =~ ^[0-9]+$ && "$latest" -gt 0 ]]
test -s "$latest/p"
test -s "$latest/U"
printf '%s\n' "$latest" > "$logs/latest-fields-time"
