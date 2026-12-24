#!/usr/bin/env bash
#SBATCH --job-name=shimada-cfd-stage
#SBATCH --ntasks=1
#SBATCH --cpus-per-task=2
#SBATCH --mem=8G
#SBATCH --time=00:20:00

set -euo pipefail
umask 077
scratch=${SCRATCH:-/scratch/$USER}
image=${1:-$scratch/openfoam-2412.sif}
apptainer=/share/apps/apptainer/bin/apptainer
oci=docker://opencfd/openfoam-default@sha256:adbf625ac47ed81b34018602a6caeb4076bfacc2046b2f8cd36f82adb376946b
export APPTAINER_CACHEDIR="$scratch/apptainer-cache"
export APPTAINER_TMPDIR
APPTAINER_TMPDIR=$(mktemp -d "${SLURM_TMPDIR:-/tmp}/openfoam-build.XXXXXX")
trap 'rmdir "$APPTAINER_TMPDIR" 2>/dev/null || true' EXIT
mkdir -p "$APPTAINER_CACHEDIR" "$(dirname "$image")"
if [[ ! -f "$image" ]]; then
  stage=$(mktemp -d "$(dirname "$image")/.openfoam-2412.XXXXXX")
  "$apptainer" pull "$stage/openfoam.sif" "$oci"
  "$apptainer" run "$stage/openfoam.sif" foamVersion | grep -E 'v2412|2412'
  mv -n "$stage/openfoam.sif" "$image"
  if [[ -f "$stage/openfoam.sif" ]]; then
    rm "$stage/openfoam.sif"
  fi
  rmdir "$stage"
fi
"$apptainer" run "$image" foamVersion | grep -E 'v2412|2412'
printf 'OpenFOAM image staged at %s\n' "$image"
