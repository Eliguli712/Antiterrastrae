#!/usr/bin/env bash
#SBATCH --job-name=smartconstraints-preflight
#SBATCH --partition=cs
#SBATCH --qos=cpu48
#SBATCH --nodes=1
#SBATCH --ntasks=1
#SBATCH --cpus-per-task=1
#SBATCH --mem=2G
#SBATCH --time=00:08:00
set -euo pipefail
umask 077
input=${SLURM_SUBMIT_DIR:?Missing Slurm submit directory}/case.tar
[[ -f $input && ! -L $input ]] || { echo 'Upload case.tar to the private job folder before submitting.' >&2; exit 2; }
tools="$HOME/smartconstraints-torch"
root=${SCRATCH:-/scratch/$USER}/smartconstraints
install -d -m700 -- "$root"
run=$(mktemp -d "$root/preflight.XXXXXXXX")
install -m600 -- "$input" "$run/case.tar"
install -m600 -- "$tools/torch_preflight.py" "$run/torch_preflight.py"
bash "$tools/torch_submit.sh" --run "$run"
install -m600 -- "$run/receipt.json" "${SLURM_SUBMIT_DIR}/receipt-${SLURM_JOB_ID:?}.json"
