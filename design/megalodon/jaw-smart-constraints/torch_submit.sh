#!/usr/bin/env bash
# Stage a reviewed case privately and submit a bounded Slurm preflight.
set -euo pipefail
umask 077
scripts=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)

if [[ ${1:-} == --run ]]; then
  run=${2:?Missing private case directory}
  : "${SLURM_JOB_ID:?The preflight runs on a Slurm compute node}"
  module load anaconda3/2025.06
  export OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1
  python3 "$run/torch_preflight.py" "$run/case.tar" | python3 -c '
import json, os, sys
record=json.load(sys.stdin)
record["slurm_job_id"]=os.environ["SLURM_JOB_ID"]
print(json.dumps(record, indent=2))
' > "$run/receipt.partial"
  mv -- "$run/receipt.partial" "$run/receipt.json"
  printf 'Verified receipt: %s\n' "$run/receipt.json"
  exit
fi

if (( $# != 2 )); then
  printf 'Usage: bash %s SLURM_ACCOUNT CASE_PACKET.tar\n' "$0" >&2
  exit 2
fi
account=$1
packet=$2
[[ $account =~ ^[a-zA-Z0-9_][a-zA-Z0-9_-]{0,80}$ ]] || { echo 'Invalid Slurm account name.' >&2; exit 2; }
[[ -f $packet && ! -L $packet ]] || { echo 'Choose a regular TAR case packet.' >&2; exit 2; }

root=${SCRATCH:-/scratch/$USER}/smartconstraints
install -d -m700 -- "$root"
run=$(mktemp -d "$root/preflight.XXXXXXXX")
install -m600 -- "$packet" "$run/case.tar"
install -m600 -- "$scripts/torch_preflight.py" "$run/torch_preflight.py"
install -m700 -- "${BASH_SOURCE[0]}" "$run/torch_submit.sh"
job=$(sbatch --parsable --account="$account" --partition=cs --qos=cpu48 \
  --job-name=smartconstraints-preflight --nodes=1 --ntasks=1 --cpus-per-task=1 \
  --mem=2G --time=00:08:00 --output="$run/slurm-%j.log" --chdir="$run" \
  "$run/torch_submit.sh" --run "$run")
printf 'Slurm job %s\nPrivate receipt %s\n' "$job" "$run/receipt.json"
