# Cynthiacetus 1:10 mount — release cynthiacetus-1-10-v3

All-PLA build, version 3. The print pack still has 27 STL files, in the same segments and blocks as v2.

## Changes from v2

* **Spine joints M01–M24 (B5, C1, C2).** These are now pin-and-clevis hinges hidden inside the centra.
  * The vertebra in front carries a knuckle: a pivot disc with 45° cones above and below, and two 1.2 × 4.5 mm spring arms with friction pads.
  * The next vertebra holds the knuckle from above and below in a U-shaped cavity.
  * Every face inside a joint that looks down is a 45° slope, so the joint needs no support inside.
  * Each joint prints 2.8 mm apart. One push seats it, and it then holds any sagittal angle by friction (12–16 N·mm), ±9° (19 of 24 joints; the rest 5.5–8.5° one way, stopped by bone).
  * Mesh checks: printed clearance ≥ 0.21 mm, bending clearance ≥ 0.17 mm, pad squeeze 0.17–0.23 mm.
* **Jaw.** The hinge is now two coaxial ball joints: 5.6 mm balls on the skull and spherical cups with 1.5 mm walls on the condyles.
  * The hinge line moved 2.0 mm back and 1.0 mm down inside the condyles, so the jaw opens from occlusion to 75° and clears the skull by ≥ 0.23 mm.
  * Friction is 12.7 N·mm per side, against at most 4.6 N·mm of jaw weight.
  * The spur at the front of the symphysis is rounded; the incisor cusps and the tooth rows are kept as scanned.
* **Hyoid.** The glued hyoid block swings 42.5° back about its two skull attachments and sits 2 mm further caudally, so the opened jaw clears it by 0.5 mm.
* **Atlas.** It prints on its own in block A4 and clicks onto two barbed pegs on C2; the peg holes sit in 1.2 mm bosses on the atlas.
* **Walls.** Target: bone at least 1.0 mm, joints and contacts 1.2 mm, fragile parts 1.5 mm. 96 bones were thickened locally. The scapulae are graded by a plane-stress FE model from 1.0 mm in the unloaded blade to 1.5 mm at the loaded edges (peak 4.0 MPa). Skull and mandible stay as scanned (a few spots remain under 1.0 mm); one carpal (B006) was not processed. The mouth rims of the joint cavities are as thin as 0.70 mm on some vertebrae.
* **Labels and fillets.** Raised B-numbers and M-numbers on 117 of 191 places (23 of the 24 joints; small bones have no room). New features have 0.2 mm fillets.
* **Not changed.** The ribs still use the printed U-clips and head cups of v2; the incisor cusps are as scanned.
* **Coupons.** The spine-joint coupon has pad squeeze 0.10 / 0.15 / 0.20 mm. The jaw-ball coupon has grip 0.03 / 0.05 / 0.08 mm.

## Files

* `Cynthiacetus_1-10_AllPLA_Bambu_v3.zip`: 27 STL files with README, block and segment lists, every joint check (`spine_joints_M01-M24.json`) and the thickness report.
* `Cynthiacetus_1-10_v3_CAD.zip`: the full skeleton as STEP (one named body per part), 3MF, and GLB (glTF 2.0; the jaw and the 24 spine joints are animated), plus `parameters.json` and the scripts, including `reinforce.py` for adding local thickness.
* `Cynthiacetus_1-10_mount_paper_v3.pdf`: the paper (5 pages). `…_changes.pdf` marks the changes against v2. `Cynthiacetus_paper_v3_LaTeX.zip` is the source.
