# SmartConstraints jaw case handoff

1. Select the measured source unit and open a local 3MF, OBJ or STL. The viewer accepts surfaces up to 40 MiB and 500,000 triangles. The 3MF option requires a declared unit.
2. Pick both tooth-contact patches and both supports on the displayed mesh. The selector proposes connected triangles within the requested radius and a 40° normal change of the face clicked. Review the highlighted patches and confirm their anatomical roles. Patches cannot overlap.
3. Download the TAR case packet. It contains the original surface, an indexed surface in metres and a manifest with the chosen triangles, patch areas, click positions, and SHA-256 checksums. Editing the selections or the gape preserves no previously approved solve.
4. Transfer the TAR, [Slurm launcher](torch_submit.sh) and [packet validator](torch_preflight.py) to the same private folder. Sign in through [NYU Torch OnDemand Files](https://ood.torch.hpc.nyu.edu/pun/sys/files).
5. In [NYU Torch Shell](https://ood.torch.hpc.nyu.edu/pun/sys/shell/ssh/default), change into that folder and submit with your project’s Slurm account.

   ```bash
   bash torch_submit.sh YOUR_SLURM_ACCOUNT jaw-smart-constraints.tar
   ```

   The launcher copies the inputs into a private run folder and reports a Slurm job ID and receipt path. The bounded preflight runs on Slurm and writes `receipt.json` after checking units, hashes, indices, region overlap, patch seeds and areas. Check the job ID with `sacct` or `squeue` in Torch Shell.
6. Download `receipt.json` using Torch Files and choose **Read preflight receipt** in the gallery. The gallery reads this file locally and checks its TAR SHA-256 against the last packet exported in that browser, when the stored digest is available. The readout shows the job ID recorded in the selected receipt. Credentials and live Slurm status stay in Torch.

A preflight receipt identifies the reviewed surface and the regions to meshing software. To submit a solver job, retain the full volume mesh and its surface mapping, the specimen-specific material and muscle loads, the contact and constraints configuration, and a reference population or protocol for any comparative bite-force quotient. Check reaction forces and residuals before publishing solver outputs.

The stored jaw stress from Figure 1(f) uses a fixed 10 kPa traction case. Changes to the gape control update the force estimate from its reference curve. A solved gape stress field requires separately articulated jaw geometry and contact conditions. The [gape geometry audit](gallery-gape-audit.json) records where the illustrative web fold reverses orientation on the public reference mesh. The [10 kPa frame audit](audit_jaw_frame.py) independently checks the archived equilibrium in rotated coordinate frames.

The existing 64-rank, 8-node result was the fastest verified point in the 2–16 node cold-start comparison on a 256³ tooth subdomain. The comparison uses the same force and geometry and verifies the accepted residual. Rank and node choices for a new jaw depend on the jaw solver, contact formulation, mesh, partition and allocation.
