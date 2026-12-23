#!/usr/bin/env bash
# Run the read-only postprocessor against the already accepted Torch solution.
set -euo pipefail
[[ $# -ge 2 ]] || { echo 'Usage: bash submit_export.sh TORCH_WHOLE_DIR OUTPUT_DIR [export options]' >&2; exit 2; }
root=$(realpath -- "$1")
out=$(realpath -m -- "$2")
shift 2
driver=$(realpath -- "$(dirname -- "$0")/export_torch.py")
[[ -s "$root/whole-production/solved.h5" && -s "$root/whole-production/result.json" && ! -e "$out" ]]
mkdir -p "$(dirname -- "$out")"
export OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1
printf -v command '%q ' python3 -u "$driver" "$root/whole-production/solved.h5" "$root/whole-production/result.json" "$out" "$@"
sbatch --parsable --account="${TORCH_ACCOUNT:-torch_pr_871_general}" --partition="${TORCH_PARTITION:-cpu_short}" \
    --nodes=1 --ntasks=1 --cpus-per-task=4 --mem=24G --time=01:30:00 --job-name=mt-native-3d \
    --output="${out}.slurm-%j.log" \
    --wrap="set -euo pipefail; module load anaconda3/2025.06; $command"
