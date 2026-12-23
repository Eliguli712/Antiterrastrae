# SmartConstraints jaw case handoff

1. Select the measured source unit and open a local 3MF, OBJ or STL. The viewer accepts surfaces up to 40 MiB and 500,000 triangles. The 3MF option requires a declared unit.
2. Pick both tooth-contact patches and both supports on the displayed mesh. The selector proposes connected triangles within the requested radius and a 40° normal change of the face clicked. Review the highlighted patches and confirm their anatomical roles. Patches cannot overlap.
3. Download the TAR case packet. It contains the original surface, an indexed surface in metres and a manifest with the chosen triangles, patch areas, click positions, and SHA-256 checksums. Editing the selections or the gape preserves no previously approved solve.
4. Sign in to [NYU Torch OnDemand Files](https://ood.torch.hpc.nyu.edu/pun/sys/files), transfer the TAR to your private project directory and run `python3 torch_preflight.py jaw-smart-constraints.tar` with NumPy installed. The validator reads the exact named members without extracting them. It checks the units, content hashes, vertex indices, reviewed non-overlapping regions, source triangle positions, patch radius and patch areas.

A preflight receipt identifies the reviewed surface and the regions to meshing software. To submit an approved solver job, retain the full volume mesh and its surface mapping, the specimen-specific material and muscle loads, the contact and constraints configuration, and a reference population or protocol for any comparative bite-force quotient. Choose an authenticated allocation and verify the reaction forces and residuals before publishing solver outputs. The gallery performs local preparation and exports the case for that private handoff.

The stored jaw stress from Figure 1(f) uses a fixed 10 kPa traction case. Changes to the gape control can update the force estimate from its stated reference curve. A different gape stress field requires an independently solved configuration.

The existing 64-rank, 8-node result was the fastest verified point in the 2–16 node cold-start comparison on a 256³ tooth subdomain. The comparison uses the same force and geometry and verifies the accepted residual. Rank and node choices for a new jaw depend on the jaw solver, contact formulation, mesh, partition and allocation.
