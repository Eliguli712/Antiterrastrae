# Cynthiacetus 1:10 mount: an all-PLA snap-fit build and the first, metal-supported build

Supplement to *Modular Vertebral Articulation and Living Postures in a 1:10 Cynthiacetus peruvianus Mount* (Eliguli Han, 2026). Current version: [paper v4](paper/Cynthiacetus_1-10_mount_paper_v4.pdf) (five pages, 19 November 2026), the same with [the changes against v3 marked](paper/Cynthiacetus_1-10_mount_paper_v4_changes.pdf), and its [LaTeX source](paper/Cynthiacetus_paper_v4_LaTeX.zip). Earlier drafts stay here: [v3](paper/Cynthiacetus_1-10_mount_paper_v3.pdf) ([changes](paper/Cynthiacetus_1-10_mount_paper_v3_changes.pdf), [LaTeX](paper/Cynthiacetus_paper_v3_LaTeX.zip)) and the [review draft of 8 November](paper/Cynthiacetus_1-10_mount_paper.pdf) ([changes against 7 November](paper/Cynthiacetus_1-10_mount_paper_changes.pdf), [LaTeX](paper/Cynthiacetus_paper_LaTeX.zip)).

**Interactive viewer:** [eliguli712.github.io/Antiterrastrae/cynthiacetus-mount/](https://eliguli712.github.io/Antiterrastrae/cynthiacetus-mount/) — one page with no external scripts. A switch at the top chooses the build: **all-PLA snaps** (default; no metal at all) or the **metal-supported** first release (steel and NiTi cores, cast discs, wires, pins and NiTi R-clips); each build has its own blocks, demonstrations, numbers and STL downloads. It colours the mount by module, by print block, by the opal texture or by the head residual, explodes the 20 blocks and animates eight assembly sequences (six double-slide locks, one type-A and one type-B rib clip). Select a block to download its print-ready STL files for a 256 × 256 mm Bambu Lab bed, one part at a time or the whole block as a zip; the files are written in the page from `parts/<block>.bin` and match the release files. With a block selected, drag it in the view to pull it away; **Undo** (or Ctrl/Cmd+Z) puts it back step by step and **Reset all** returns everything.

**The earlier page.** The skeleton atlas *Vrontiki Cynth · Cynthiacetus peruvianus 骨架图谱* (the 165 source parts and the two reference meshes in their original order, the opal surface, the iron stand and the calibration tables) that [vrontiki-cynth.vercel.app](https://vrontiki-cynth.vercel.app/) shows is kept byte for byte in [`skeleton-atlas/`](skeleton-atlas/), as the site served it on 30 November 2026 (last modified 09:59 UTC that day); the viewer links to it under the version switch.

**Publishing on vrontiki-cynth.vercel.app.** `.github/workflows/publish-vrontiki-cynth.yml` runs [`deploy/vrontiki_cynth.py`](deploy/vrontiki_cynth.py) on every push that changes this folder. It first reads what the site shows: unless `/` is already this viewer, that page moves to `/skeleton-atlas/` byte for byte, with any file it loads, so the earlier page is never lost. The report goes to the `vrontiki-cynth-evidence` branch, together with the page itself if it differs from the copy here. On `main`, once the repository has the Actions secret `VERCEL_TOKEN` (and `VERCEL_ORG_ID` for a team project), the workflow waits until GitHub Pages serves this folder, links the existing `vrontiki-cynth` project (it never creates one), deploys the viewer and the earlier page, and reads the site back. The viewer's data folders (`parts/`, `geo/`, `metal/`) are redirected to the GitHub Pages copy, which keeps the upload at about 45 MB, under the 100 MB a Hobby CLI deployment may have.

![The 20 print blocks, exploded](img/blocks_exploded.png)

The three transport modules of the paper (A head, B trunk, C locomotor unit) are split further into 20 print blocks. Each spine segment prints in one go on a 256 × 256 mm bed (Bambu Lab, 0.4 mm nozzle, PLA); the lumbar and caudal joints are printed in place and move, the ribs clip straight onto their vertebrae, and the spine needs no metal. The skull, mandible, hyoid, atlas, scapulae, arms, shoulder sling, sternal set and pelvic limbs are separate blocks, and each removable joint of the girdles and the head uses the same principle:

* **Slide I** carries the load: a 13 mm tunnel at the head, a steel wire or pin elsewhere.
* **Slide II** locks slide I: an R-clip leg slides across it into a notch.
* **Snap**: the R-clip clicks into place, so slide II cannot drift out. The snap carries no service load.

That is the first build. In the all-PLA build the wires and pins become printed rods and pegs whose own split barbs click into their sockets; see [All-PLA girdle and jaw snaps](#all-pla-girdle-and-jaw-snaps-v2). The J0 head lock was printed from the start and stays.

## Blocks

| Block | Contents | 中文 | Bones | Mass | Lock parts |
| --- | --- | --- | ---: | ---: | --- |
| A1 | Skull | 头骨 | 1 | 25.8 g | J0 tongue, TMJ spacer (right) |
| A2 | Mandible | 下颌 | 1 | 9.7 g | – |
| A3 | Hyoid apparatus | 舌骨器 | 5 | 0.4 g | – |
| A4 | Atlas + head lock saddle | 寰椎 + 头部双滑锁座 | 1 | 1.8 g | J0 saddle, J0 R-clip (the atlas itself prints with B1) |
| B1 | Neck C2–C7 | 颈椎段 C2–C7 | 6 | 2.5 g | printed as one with the atlas: 5 fusion plugs, 2 atlas links, eyelet on C4, square tongue into T1 |
| B2 | Thorax I T1–T6 + ribs 1–6 | 前胸段 T1–T6 + 肋 1–6 | 18 | 12.3 g | printed as one: 5 fusion plugs, 10 rib U-clips and 10 head cups |
| B3 | Thorax II T7–T13 + ribs 7–13 | 中胸段 T7–T13 + 肋 7–13 | 21 | 18.5 g | printed as one: 6 fusion plugs, 14 rib U-clips, 8 head cups |
| B4 | Thorax III T14–T20 + ribs 14–20 | 后胸段 T14–T20 + 肋 14–20 | 21 | 24.8 g | printed as one: 6 fusion plugs, 14 rib U-clips, eyelet on T20, snap ball into L1 |
| B5 | Lumbar I L1–L9 | 腰椎前段 L1–L9 | 9 | 33.4 g | 8 print-in-place joints, eyelet on L6, snap ball into L10 |
| B6 | Sternal set | 胸骨组 | 15 | 6.4 g | sternal drop root (T5), sternum sleeve |
| B7 | Pectoral sling | 肩带 | 0 | 0.7 g | sling yoke (T3) |
| B8L, B8R | Scapula | 肩胛骨 | 1 + 1 | 1.0 g each | scapula sleeve |
| B9L, B9R | Arm: humerus, radius, ulna, manus | 手臂（肱骨–前鳍） | 7 + 7 | 1.9 / 1.8 g | – |
| C1 | Lumbar II L10–L17 | 腰椎后段 L10–L17 | 8 | 35.4 g | 7 print-in-place joints, eyelet on L14, pelvic yoke (L17), snap ball into Ca1 |
| C2 | Caudal I Ca1–Ca10 + chevrons | 尾椎前段 + 脉弧 | 20 | 37.9 g | 9 print-in-place joints, eyelet on Ca3, snap ball into Ca11 |
| C3 | Caudal II Ca11–Ca21 + chevrons | 尾椎后段 + 脉弧 | 15 | 4.5 g | printed as one: 10 fusion plugs, eyelet on Ca11 |
| C4L, C4R | Pelvic limb: innominate + hind-limb elements | 骨盆–后肢 | 5 + 5 | 0.5 g each | innominate sleeve |

Lock parts as in the first build. In the all-PLA build the sling yoke and the sternal root print with segment B2 and the pelvic yoke with C1; the sleeves, peg brackets and peg sockets print with their bones; B7 holds the two printed sling rods, B6 and C4L/R one rod each.

Module masses: A 37.7 g, B 104.3 g, C 78.7 g; 221 g of PLA in total. Bones use the paper's calibrated 1.15 g/cm³; solid lock parts use 1.24 g/cm³.

## J0: the support behind the skull

![J0 head lock](img/j0_head_lock.png)

The head (skull, mandible and hyoid, 35.8 g with the tongue) now comes off the atlas. Its weight and its nose-down moment of 16.0 N·mm are carried by a printed **tongue**, bonded under the basioccipital. The tongue runs 13 mm into the tunnel of a printed **saddle**, which is bonded under the ventral arch of the atlas. The saddle continues under C2 with 0.3 mm clearance, so module A still slides off J1 along the body axis. A printed **R-clip** enters from the animal's right. Its inner leg crosses both saddle walls and drops into a notch under the tongue; its outer leg runs along the back face of the saddle, and the lip clicks over the far corner.

| Quantity | Value |
| --- | --- |
| Tunnel 6.4 × 3.2 mm, tongue 6.0 × 3.0 mm | 0.20 mm running clearance |
| Tongue bending stress, at the mouth / at the notch | 1.8 / 2.1 MPa (PLA flexural strength 103 MPa) |
| R-clip outer leg: 11.0 mm long, 1.2 mm thick, 0.5 mm lip | strain 0.74 % (limit for frequent snapping 1.4 %) |
| Push-in force, μ = 0.3–0.5, 30° ramp | 0.6–0.9 N |
| Play from the clearance | 0.88° nose-down, 1.8 mm at the snout; a 0.1–0.2 mm polyester shim on the tongue tip removes it |
| Seat | head 1.45 mm cranial of the scan pose, so the corrected condyles clear the atlas by 0.15 mm |

The snap uses the cantilever formula of the Bayer snap-joint guide, f = 0.67 · ε · l² / h, with the permissible strain for an amorphous thermoplastic taken as 70 % of the yield strain and 60 % of that for frequent use [1]. PLA values are from the Ultimaker PLA data sheet (XY prints): E = 2346.5 MPa, yield strain 3.3 %, flexural strength 103 MPa [2]. The clip is relaxed when locked, so it does not creep.

J1 (C1|C2) is unchanged from the paper: an 8 mm spigot through the dens into a brass tube, with a cross-pin.

## Shoulder sling, sternum, arms, mandible and pelvis (first build: steel)

![Pectoral sling and sternal drop](img/pectoral_sling.png)

Whales have no clavicle [3]. In this mount, a **pectoral sling** takes its place: a printed yoke bonded under T3 holds two 1.2 mm spring-steel wires. The wires leave between the ribs and end in sleeves bonded to the costal faces of the scapulae. Both wires are within 3° of level, so the wires carry the forelimb weight and the R-clips only stop pull-off. Each wire clears every rib by at least 3.9 mm. Each wire also points along a direction in which the scapula, with its arm, slides 15 mm off without touching any other bone.

| Joint | Slide I | Length | Incline | Clearance |
| --- | --- | ---: | ---: | ---: |
| PS L/R, sling to scapula | 1.2 mm wire from the T3 yoke | 35.2 / 46.2 mm | +0.9° / +2.7° | 4.5 / 3.9 mm |
| ST, sternal drop | 1.2 mm wire from a root under T5 | 82.8 mm | −70° | 9.8 mm |
| G L/R, arm to scapula | 1.0 mm pin bonded in the glenoid | 7.0 / 8.0 mm | −4.2° / +3.6° | – |
| TMJ L/R, mandible to skull | 1.0 mm pins bonded in the glenoid fossae | 7.0 / 10.4 mm | −18° | – |
| PV L/R, pelvic limb | 1.0 mm wire from the L17 yoke | 15.4 / 17.1 mm | −54° | 5.6 / 5.4 mm |

The sternal set (sternebrae and sternal ribs, 6.4 g) used to hang on the rib tips, which would put its weight on rib clips sized for a single rib (0.14–0.84 g). It now hangs on its own drop wire from T5, next to the H1 hanger. Along the pin axis, the corrected right mandibular condyle sits 3.45 mm from the corrected skull, so a printed articular spacer fills that gap around the right TMJ pin.

Every wire and pin has one filed flat (0.6 mm wide; 0.30 mm deep on 1.2 mm wire, 0.20–0.25 mm on 1.0 mm) at the distance from the tip given in `data/Hardware_List.csv`. The 0.5 mm NiTi R-clip leg lies on that flat, so it stops both pull-out and rotation. All conforming faces carry a 0.1 mm bond gap; use a two-part epoxy or a CA gel.

## Vertebral joints and rib clips

The print set below replaces the paper's steel core, cast discs, NiTi rib springs and rib pins with printed joints. (In the first build the girdles, jaw and sternum hang on the wires, pins and R-clips described above; the all-PLA build replaces those too, see the next section.)

![Section through L4|L5 as printed and pushed home](img/joint_L4-L5.png)

**Print-in-place joints (L1–L9, L10–L17, Ca1–Ca10; 24 joints).** The vertebra in front carries a tube ending in a hollow ball of radius 3.27–4.22 mm, split into four fingers by two 0.45 mm slots. The vertebra behind holds two rooms on the joint axis: a chamber, ball radius + 0.35 mm, where the ball is printed, and 2.5–2.9 mm further in a seat 0.25 mm smaller than the ball. The segment is printed with every joint pulled apart by that distance, so nothing touches during printing (checked at 0.32 mm). One push along the spine after printing moves each ball past a waist into its seat (at most 0.31 mm interference on the way); the fingers then grip with 0.25 mm interference (1.5 % strain) and the joint holds any pose by friction. Pulled apart, a ball drops back into its chamber but cannot leave it: the mouth is 0.45 mm narrower than the ball. Inside every joint, faces that look down are 45° teardrops or short flat bridges, so nothing inside needs support; the bone left round each cavity is at least 0.92 mm. The articulated segments print lying on their right side: the 45° roofs and the keel relief then sit left and right, and the fingers that grip sit dorsal and ventral, where they resist sagittal bending with their full lever arm (5.5–16.1 N·mm, about 2.3 times the dorsal-up value). Each joint bends ±9–10° in any direction; the bone limits only L1|L2 (lateral +4.5°) and Ca1|Ca2 (flexion +8°).

**Rigid segments and junctions.** The neck and thoracic vertebrae are too small for a friction joint that carries the hanging moments (up to 50 N·mm at T6|T7), so neck, thorax I–III and the tail tip print as rigid pieces: every disc space carries a fusion plug of 0.36 D radius that overlaps both centra, and the atlas is joined to the axis by two short links. Segments meet at square tongues with 0.2 mm crush ribs (C7|T1, T6|T7, T13|T14; 3.1–5.6 mm square) and at removable snap balls through a throat (T20|L1, L9|L10, L17|Ca1, Ca10|Ca11; 2.7–18.4 N·mm).

**Hanging.** Six eyelets on the neural spine tops at C4|C5, T20|L1, L6|L7, L14|L15, Ca3|Ca4 and Ca11|Ca12, found by a beam search over all hanger layouts: with them no joint or junction carries more than 0.36 of its holding capacity, the friction capacity taken at 70 % for PLA stress relaxation.

**Rib clips.** Ribs 2–20 clip straight on; rib 1 is glued.

| Ribs | Clip | Assembly | Holding |
| --- | --- | --- | --- |
| 1 L/R | glued to T1 | – | its head sits between C7 and T1; no straight path in reach is free |
| 2–10 | type A: head cup on the vertebral body + U-clip on the transverse process, both printed with the vertebra | one straight slide, 4 mm, 35–87° below horizontal (searched per rib), so the rib's weight seats it | hooks on the clip arms click into notches on the rib neck |
| 11–20 | type B: U-clip on the transverse process, printed with the vertebra | slide 3 mm along the clip axis; the clip follows the neck section, so the rib cannot turn | same hooks |

Each U-clip has two arms either side of the rib neck, rooted in a base past the rib's front face; every arm carries a hook 0.18 mm deep with a 30° entry ramp and a 45° retaining face, sitting behind the rib's widest point, and the rib has a matching notch there. Pushing the rib in spreads the arms; they click back into the notches. Arms 3.5–7.8 mm long and 0.8–1.2 mm thick, at most 1.8 % strain; 0.6–4.0 N to push in and 1.0–6.9 N to pull out, by hand. On 10 ribs one arm lies against bone and only the other flexes (R02R, R03L, R03R, R04L, R04R, R07R, R08R, R15L, R16L, R18L); R09L, R10L, R14R have no free arm and hold by 0.05 mm press pads instead.

**Rib fit.** The scan pose has rib tips 1–6 inside the sternal ribs (up to 1.5 mm), several rib heads and proximal ends inside their own vertebra and rib 1 inside C6/C7. Printed parts cannot overlap. On 22 ribs the contact zone was rebuilt as *rib minus (other bone grown by 0.15 mm)*, over the clip paths, over the sternal set sliding 18 mm off its drop wire and, for rib 1, over block B1 sliding onto the core, then stitched back to the untouched rest of the rib as one closed mesh. 0.1–29.3 mm³ came off per rib (the most from rib tips 1, 4 and 5). Afterwards every rib clears every bone by at least 0.09 mm when seated and along its path; the whole-surface path check at 0.1 mm steps gives at least 0.12 mm. Details per rib are in `data/Locks.json` under `rib_clips` and `rib_fit`.

## All-PLA girdle and jaw snaps (v2)

![Printed sling rod and scapular sleeve (left); the jaw pegs and their sockets (right)](img/pla_snaps.png)

The second build has no metal at all. The steel wires of the pectoral sling, the sternal drop and the pelvic sling become printed rods on the same axes, and the pins of the glenoid and jaw joints become printed pegs beside the joints. Every rod or peg end is a split barb: two prongs separated by a 0.45 × 4.5 mm slot, each with a 0.20 mm lip and a 30° lead-in; its socket has a bore 0.10 mm larger than the rod and a groove that the lips drop into. Root ends have a 75° retaining face and stay once pressed into their yoke; tip ends have a 45° face and come off with a straight pull. The rods are D-sections (flat at 0.75 r), printed flat face down, so they cannot turn in their sockets. Prong strain is 1.0–1.4 %; the forces follow the cantilever formula of [1] with the PLA data of [2] and μ = 0.25.

| Joint | Printed parts | Ø | Length | Push in | Pull out | Socket wall |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| PS L/R, sling to scapula | rod; root in the yoke under T2–T4 (printed with B2), tip in the scapular sleeve | 2.4 mm | 34.5 / 45.5 mm | 3.0 N | 5.3 N | ≥ 0.74 mm |
| ST, sternal drop | rod; root under T5 (printed with B2), tip in the sleeve on the last sternebra | 2.0 mm | 81.2 mm | 1.3 N | 2.2 N | ≥ 1.14 mm |
| PV L/R, pelvic limb | rod; root in the pelvic yoke under L17 (printed with C1), tip in the innominate sleeve | 1.8 mm | 14.7 / 15.1 mm | 0.8 N | 1.3 N | ≥ 0.86 mm |
| G L/R, arm to scapula | peg on a bracket printed with the scapula; socket block printed with the humerus | 2.0 mm | 5 mm free | 1.3 N | 2.2 N | ≥ 0.74 mm |

At the glenoid the bone round the old pin axis is too thin for a printed pin, so the peg stands beside the joint. A search over lines parallel to the withdrawal direction placed it 7.0 / 6.0 mm from the left / right glenoid, with the bracket and the socket block each within reach of their own bone, 0.35 mm clear of every other bone and clear of the moving bones along their whole path. Swept over 800 directions, the arm leaves along the old pin axis (within 3°) without touching other bone, and the peg uses that direction.

![The jaw at -18° (teeth meet), in the scan pose and at +23° (hyoid)](img/jaw_hinge.png)

**Jaw hinge.** The mandible opens and stays where it is put. It turns about the line through both jaw joints (38.7 mm apart, almost exactly left–right). On that line a 3.0 mm pin stands at each joint, held by brackets printed with the skull; on each condyle a C-ring (4.4 mm across, 0.7 mm wall, 3 mm wide, wrapping 200°) is printed with the bone and opens backwards and up, so the mandible snaps onto both pins from the front and below, about 40° under the horizontal. Two grip pads, 14° short of the ring tips, press the pin with 0.05 mm interference; the rest of the bore is line-to-line and the root of the ring is fused to the condyle over ±20°. An in-plane curved-beam model of the ring (2-D frame elements, unilateral contact at the pads, E = 2346.5 MPa [2], μ = 0.25) gives:

| Grip | Friction torque per side | Strain, seated / snapping | Snap on / off per side |
| ---: | ---: | ---: | ---: |
| 0.03 mm | 1.9 N·mm | 0.71 / 1.14 % | 6.2 / 2.8 N |
| **0.05 mm** (default) | 3.2 N·mm | 1.18 / 1.45 % | 7.8 / 3.6 N |
| 0.08 mm | 5.1 N·mm | 1.89 / 1.92 % | 10.3 / 4.8 N |

The mandible (9.7 g) pulls with at most 2.0 N·mm per side over the range, so the default grip holds it even after 30 % stress relaxation. From the scan pose the jaw closes 18° until the teeth meet and opens 23° until the back of the mandible reaches the hyoid. The skull is relieved round the rings and along their snap-on path (24 mm³), the condyles round the pins and brackets over the whole range (37 mm³ in all); over the range and along the snap-on path every part clears the others by at least 0.22 mm (checked on a 0.05 mm grid). Such small interferences depend on the printer, so the print set has a jaw-hinge coupon with 0.03 / 0.05 / 0.08 mm pads and the mandible in all three versions. The right jaw spacer of the first build is no longer needed. In the viewer, the **Jaw** slider turns the mandible through the range. Where a sleeve socket reached into its bone the rod tip was set back (sternal drop 1.6 mm, right pelvic rod 2.0 mm) or, for the right scapula, the socket was cut from the bone mesh, so the slicer cannot fill it. The rods clear every other bone by at least 2.6 mm. The hyoid is glued to the skull instead of hanging on NiTi pins.

## Assembly order

Steps 5–7 are for the metal-supported build; the all-PLA variant follows the list.

1. Print the coupons: the J0 clearance coupon (tunnels at 0.15 / 0.20 / 0.25 / 0.30 mm) and the print-in-place joint coupon (grip 0.15 / 0.25 / 0.35 mm, 1–3 grooves). Keep the printer settings whose joint pushes home, clicks and then holds a pose; the spine is drawn at 0.25 mm.
2. Print the spine segments as they lie in the files (articulated ones on their right side; tree supports on the build plate only), the rib plates and the chevrons. Remove the supports and push each articulated segment together along the spine until every joint has clicked into its seat.
3. Join the segments: tongues into their pockets (a drop of glue makes them permanent), snap balls into their sockets. Glue rib 1 to T1 and the chevrons under their caudals.
4. Push each rib into its clip (type A: along its own straight line; type B: along the clip axis) until it clicks. Hang the spine on the six eyelets.
5. Bond the yokes and roots (sling yoke under T3, sternal root under T5, pelvic yoke under L17, J0 saddle under the atlas, J0 tongue under the skull, TMJ spacer on the right glenoid fossa), cut and bond the wires and pins (`Hardware_List.csv`) and drill the holes in `Drill_List.csv` that are not core bores. Hang the sternal set on its drop wire and lock it.
6. Slide each scapula onto its sling wire and lock it, then each arm onto its glenoid pin; slide the pelvic limbs on and lock them.
7. Slide the mandible onto the TMJ pins and lock it. Then slide the head caudally into the J0 tunnel, push the R-clip in from the right until it clicks.

**All-PLA build, instead of steps 5–7:** glue the J0 saddle under the atlas, the J0 tongue under the skull and the hyoid to the skull; press the root end of each printed rod into its yoke (sling rods under T2–T4 and the sternal rod under T5, both in segment B2; pelvic rods under L17 in C1) until it clicks; slide the sternal set up its rod until the tip clicks into its sleeve, each scapula along its sling rod, each pelvic limb up its rod; push each arm along the old pin axis onto its glenoid peg; press the mandible onto both hinge pins at once from the front and below; then slide the head into the J0 tunnel and push its R-clip in.

To take the mount apart, reverse the order: arm before scapula, clip before slide, sternal set before ribs.

![Head residual](img/head_residual.png)

## Version 4: smooth walls, hyoid on the jaw, ribs on hidden pins, incisor cusps

![Left scapula: scan, v3 (pitted) and v4 (smooth), both faces](img/scapula_v4.png)

* **Walls without dents.** The v3 pass (balls on the medial skeleton, coarse remeshing) left the scapulae and 35 other bones pitted. v4 starts again from the scan: where a bone is thinner than its target (1.0 / 1.2 / 1.5 mm; scapulae 1.0 → 1.5 → 2.0 mm by the plane-stress model), its surface moves outwards along the smoothed normal by a smooth amount, without remeshing (125 bones). Joint zones, snaps, the cranial vault and tooth rows are locked.
* **Hyoid.** In its fossil pose and carried by the mandible: a printed 1.5 mm pin through each stylohyal into the ramus, four 1.2 mm pins to the basihyal, stylohyal tips 0.9 and 2.3 mm shorter; ≥ 0.35 mm from skull and atlas at every gape.
* **Ribs.** No clips or cups: 39 of 40 ribs rest on their natural facets on one hidden 1.2 mm pin (3.4–5.4 mm), in blind holes in rib and vertebra. Left rib 1 has no pin axis along which it could slide on without grazing neighbouring bone by about 0.1mm, so it is glued on its facets as before.
* **Teeth.** Both first upper incisors get conical cusps on their own axes (0.5 mm tip).
* **Checks on the final meshes.** Every final check now uses an exact winding-number inside test (the solid a slicer builds) instead of voxel ray parity. It found the surface folded through itself in places on 118 bones (inverted pockets from the offset and from local rebuilds); round them the vertices were relaxed (≤ 0.7 mm at the 99th percentile, joint zones and pin holes held). The 24 spine joints keep printed clearance ≥ 0.24 mm, bending clearance ≥ 0.15 mm and pad squeeze 0.14–0.20 mm. 36 of 102 contacts between separate prints already overlap in the scan; these and the ones added by thickening are cut back (local rebuild, or pressing the face onto its neighbour), so all 102 clear by ≥ 0.12 mm along the slide and ≥ 0.004 mm where glued. All 365 print bodies are closed, oriented and of positive volume; the GLB, 3MF and STEP files are read back by separate code (animation error ≤ 2.4e-05 mm).
* **Full precision everywhere.** The viewer on this page shows every mesh unreduced (it used to merge vertices into 0.3–1.5 mm cells) and its block downloads are the files of the print pack; the 3MF, GLB and per-block STEP files carry every vertex and triangle of the print meshes (release assets: too large for the repository).
* **Not reached.** Pin-hole walls are below 1.2 mm in places (hyoid 0.15 mm, ribs 0.65 mm at the tenth percentile); the spine joints bend only up and down.

## Version 3: support-free spine hinges, 75° jaw, minimum walls, numbers, CAD files

![Spine joint M01–M24: sagittal section and section across the pivot](img/joint_v3.png)

* **Spine joints M01–M24** (lumbar and caudal): pin-and-clevis hinges hidden in the centra. The vertebra in front carries a knuckle — a pivot disc (r 1.75 mm) with 45° cones above and below and two spring arms (1.2 × 4.5 mm) with friction pads — held above and below by a U-shaped cavity in the next vertebra, so it cannot come out. Every face inside a joint that looks down is a 45° slope: no support is needed or placed there. Each joint prints 2.8 mm apart; one push seats the pivot cone and runs the pads onto a band that squeezes them by 0.15 mm. The joint then holds any angle by friction (about 12–16 N·mm), ±9°(19 of 24 joints; the rest 5.5–8.5°one way, stopped by bone). Pins stand upright in print (a flat pin in a side-lying print would need support), so the joints bend up and down only. Mesh checks: printed clearance ≥ 0.21 mm, bending clearance ≥ 0.17 mm, pad squeeze 0.17–0.23 mm over the whole range.
* **Jaw**: two coaxial ball joints (5.6 mm balls on the skull, spherical cups with 1.5 mm walls on the condyles). The hinge line keeps its direction but sits 2.0 mm back and 1.0 mm down inside the condyles, so the mandible clears the skull base from occlusion to 77° (≥ 0.23 mm at the joints, 0.75 mm fully open). Grip 0.05 mm: 12.7 N·mm friction a side against ≤ 4.6 N·mm of jaw weight; the jaw stays at any gape 0–75°. The glued hyoid block swings 42.5° back about its two skull attachments and 2 mm caudally to stay clear. The symphysis spur is rounded to the fossil outline; the cusps of the first upper incisors and the tooth rows stay as scanned.
* **Atlas**: prints on its own (block A4) and clicks onto two split, barbed pegs on C2 that sit inside the atlanto-axial facets.
* **Walls**: bone ≥ 1.0 mm, joint and contact zones ≥ 1.2 mm, fragile parts ≥ 1.5 mm; the scapulae are graded by a plane-stress model (1.0 mm in the unloaded middle of the blade to 1.5 mm along the loaded edges). 96 bones changed; skull and mandible stay as scanned.
* **Numbers**: raised single-stroke B-numbers on the bones and M-numbers at the movable joints wherever there is room (117 labels; 23 of the 24 joints); new block features have 0.2 mm fillets.
* **Not changed**: the ribs keep the printed U-clips and head cups of v2.
* **CAD**: `cad/Cynthiacetus_v3_assembly.glb`; STEP (one faceted body per part) and 3MF are in the release `Cynthiacetus_1-10_v3_CAD.zip`. The GLB is glTF 2.0 with the jaw and the 24 spine joints animated; plus `cad/parameters.json` and `reinforce.py` for adding local thickness.

## Files

* `index.html` — the interactive viewer; `parts/*.bin` — the print-ready parts of each block of the all-PLA build, which the viewer turns into STL files; `metal/data.json` and `metal/parts/*.bin` — the same for the first, metal-supported build.
* `geo/*.bin` — the display meshes of the all-PLA build at full precision, one file per block: positions in steps of 0.0001 mm and triangle indices, each stored as the difference to the previous one, deflated; the viewer adds them back up, so nothing is merged or dropped.
* `skeleton-atlas/index.html` — the skeleton atlas the site showed before, unchanged (19.1 MB, SHA-256 `904096c5902a70837e02515e115bc65f75ae01dab2146dc0f34b47d68ef9f2fb`).
* Release [cynthiacetus-1-10-v4](https://github.com/Eliguli712/Antiterrastrae/releases/tag/cynthiacetus-1-10-v4): `Cynthiacetus_1-10_AllPLA_Bambu_v4.zip` (the 27 STL files with every check), `Cynthiacetus_1-10_v4_CAD.zip` (3MF and animated GLB at full precision), `Cynthiacetus_1-10_v4_STEP.zip` (STEP, one file per print block, at full precision), the paper with and without the changes marked, its LaTeX source and SHA-256 checksums.
* Release [cynthiacetus-1-10-v3](https://github.com/Eliguli712/Antiterrastrae/releases/tag/cynthiacetus-1-10-v3): the v3 print pack, its CAD files (3MF, GLB, STEP) and the v3 paper.
* `data/` — `SubBlocks.json`, `Locks.json` (parameters, clearance checks, mechanics), `Hardware_List.csv`, `Drill_List.csv`.
* `print/Cynthiacetus_1-10_Locks_and_Hardware.zip` — every printed lock part in print orientation, the clearance coupon and the lists.
* `print/README_print.txt` — slicer settings, the joint coupon, the push-home step for the print-in-place spine and the printed rods and pegs; `data/print_in_place.json` — every joint, clip, junction and snap with its checks.
* Release [cynthiacetus-1-10-v2](https://github.com/Eliguli712/Antiterrastrae/releases/tag/cynthiacetus-1-10-v2): `Cynthiacetus_1-10_AllPLA_Bambu.zip` — the whole skeleton without metal for a 256 × 256 mm bed: eight spine segments, two rib plates, the chevrons, twelve block plates (head, hyoid, J0 saddle, sternal set, sling rods, scapulae, arms, pelvic limbs; the mandible in three grips), the joint and jaw-hinge coupons; the note as PDF, with the changes marked, and its LaTeX source. Release v1 keeps `Cynthiacetus_1-10_PrintInPlace_Bambu.zip` (the spine alone).
* `paper/` — the five-page paper, the same with the changes against the 7 November draft marked, and the LaTeX source of both.
* Release [cynthiacetus-1-10-v1](https://github.com/Eliguli712/Antiterrastrae/releases/tag/cynthiacetus-1-10-v1): the full print sets. `Cynthiacetus_1-10_SubBlocks_3MF.zip` holds the 20 block plates and the module assemblies; `Cynthiacetus_1-10_SubBlocks_STL.zip` holds one STL per part. The release also carries the opal head in OBJ / STL / 3MF and the three transport modules, with SHA-256 checksums.

## 中文摘要

三大段继续拆成 20 个打印分块；脊柱各段都能在 256 × 256 mm 的 Bambu 打印盘上一次打完。头骨、下颌、舌骨、寰椎、左右肩胛骨、左右手臂、肩带、胸骨组和左右骨盆后肢都可以单独取下。头部和肢带的可拆接口都用“双滑锁”：滑动 I 承重，滑动 II 用 R 形卡扣横向锁住，卡扣只负责不让滑动 II 退出。

* **第 4 版**：肩胛骨等加厚改为沿光滑法向整体外移（不重建网格），没有凹坑（125 块骨）；肩胛骨按有限元 1.0 → 1.5 → 2.0 mm 渐变。舌骨保持化石原角度，由下颌带着动（两根 Ø1.5 mm 销穿茎突舌骨插入下颌支，四根 Ø1.2 mm 短销连基舌骨）。肋骨取消肋夹和肋头杯，39 根肋落在天然关节面上、用 Ø1.2 mm 藏销定位。左右第一颗上门齿补出圆锥牙尖。所有最终检查改用精确的环绕数内外判定（即切片软件实际打出的实体）：发现加厚和局部重建在 118 块骨上留下表面自穿的倒置小袋，已就地松弛修复（99% 分位移动 ≤ 0.7 mm，关节区和销孔不动）。24 个脊柱关节在最终网格上复核（打印间隙 ≥ 0.24 mm）；102 处分件接触面（其中 36 处在扫描里就已重叠）全部让开（滑入 ≥ 0.12 mm，粘接 ≥ 0.004 mm）。网页查看器和 CAD 文件（3MF、GLB、按分块的 STEP）都改为原始精度，不再降面；CAD 文件用独立程序读回核对。
* **原网页**：vrontiki-cynth.vercel.app 现在展示的骨架图谱（Vrontiki Cynth · Cynthiacetus peruvianus 骨架图谱：165 件源骨骼和两件头骨参考按原始顺序排列，欧珀石表面、铁架和标定表）按 2026 年 11 月 30 日网站实际返回的文件原样保存在 `skeleton-atlas/`，查看器版本切换下方有链接。合并到 main、并在仓库 Actions secrets 里加上 `VERCEL_TOKEN` 后，工作流 `publish-vrontiki-cynth.yml` 会先把网站当时的首页原样移到 `/skeleton-atlas/`，再把这个查看器发布到 vrontiki-cynth.vercel.app，最后读回核对；不会新建 Vercel 项目。
* **第 3 版**：腰椎和尾椎的 24 个关节（M01–M24）改成藏在椎体里的销叉铰链：前一节椎体的关节舌（枢轴盘上下 45° 锥面，两侧带摩擦片的弹性臂）被后一节椎体的“凵”形腔上下夹住；关节内部所有朝下的面都是 45° 斜面，不需要支撑。打印拉开 2.8 mm，推一次后摩擦片压紧 0.15 mm，任意角度靠摩擦保持（约 12–16 N·mm），±9°（19 个关节；其余单侧 5.5–8.5°，由骨骼限位）。下颌改为两个同轴球面关节（球 Ø5.6 mm，卡碗壁厚 1.5 mm），开合轴后移 2.0 mm、下移 1.0 mm，可从咬合张开到 75° 并在任意角度停住。寰椎单独打印，卡在 C2 的两根倒刺销上。舌骨整组后转 42.5° 让开张口。最小壁厚目标 1.0 / 1.2 / 1.5 mm，肩胛骨按有限元从 1.0 过渡到 1.5 mm，头骨和下颌保持扫描原样。有位置的骨和关节上有凸起的 B / M 编号。肋骨仍用第 2 版的 U 形卡。另附 STEP、3MF 和带动画的 GLB 以及参数文件。
* **头骨后方支撑（J0）**：舌板粘在基枕骨下方，滑进寰椎鞍座里 13 mm 长的隧道。打印的 R 形卡扣从右侧插入，外腿应变 0.74%（频繁插拔上限 1.4%），推入力 0.6–0.9 N。
* **肩带**：鲸类没有锁骨，这里用粘在 T3 腹面的轭件和两根 1.2 mm 弹簧钢丝代替，钢丝从肋间穿出，接到左右肩胛骨的套筒上。
* **胸骨组**：改挂在 T5 下的吊线上，不再压在肋尖上。
* **其他接口（第 1 版）**：手臂、下颌和骨盆后肢都用销或钢丝，加 0.5 mm 镍钛 R 形卡扣。
* **全 PLA 版（第 2 版，网页默认）**：整副骨架不用金属。肩带、胸骨吊线和骨盆吊线的钢丝换成平放打印的 D 形截面杆（Ø2.4 / 2.0 / 1.8 mm），两端是分瓣倒钩（唇高 0.20 mm，槽 0.45 × 4.5 mm）：根部 75° 卡进与脊柱一起打印的轭座后不再拆，尖端 45° 卡进与骨一起打印的套筒，推入 0.8–3.0 N、拔出 1.3–5.3 N。关节盂旁的骨太薄，改为在肩胛骨上打印带支架的分瓣卡销（Ø2.0 mm，离关节 6.0–7.0 mm），在肱骨上打印卡销座，沿原销轴推上即“咔”一声卡住（1.3 N 推入、2.2 N 拔出）。下颌改用阻尼铰链：头骨两侧各一根 Ø3.0 mm 铰链销落在开合轴上，下颌髁上的 C 形轴座（外径 4.4 mm）从前下方按上；两个握紧垫以 0.05 mm 过盈压住销，每侧摩擦力矩 3.2 N·mm，大于下颌自重的 2.0 N·mm，下颌可在扫描姿态 −18°（上下牙相碰）到 +23°（碰到舌骨）之间停在任意角度。附铰链校准件（0.03 / 0.05 / 0.08 mm）和三种下颌文件。舌骨改为粘在头骨上。网页左上角可在两个版本之间切换。
* **一体打印可动脊柱**：腰椎和尾椎的 24 个关节一体打印。球在后一节椎体的打印腔里打印（四周 0.35 mm 间隙），打印时每个关节拉开 2.5–2.9 mm。打印后沿脊柱推一下，球进入前方小 0.25 mm 的座，四瓣弹指抱紧，可摆姿势并保持（矢状面 5.5–16.1 N·mm，每关节 ±9°）。这几段侧放打印，抱紧的弹指正好在背腹两侧。
* **刚性段与段间连接**：颈、胸、尾尖整体打印（融合盘）；段间用方形插榫（C7|T1、T6|T7、T13|T14）或可拆卡扣球（T20|L1、L9|L10、L17|Ca1、Ca10|Ca11）。不再用钢芯和椎间盘。
* **吊挂**：6 个吊环（C4|C5、T20|L1、L6|L7、L14|L15、Ca3|Ca4、Ca11|Ca12），每个关节和接口的弯矩不超过承载力的 0.36（承载力按 PLA 松弛打七折）。
* **肋夹**：肋 1 粘在 T1；肋 2–20 直接卡进和椎骨一起打印的 U 形夹，两臂倒钩（0.18 mm 深，30° 入口、45° 保持面）卡进肋颈上的缺口；推入 0.6–4.0 N，拔出 1.0–6.9 N，不用工具。不再用镍钛弹簧和止转销。
* **接触修整**：扫描摆位里肋尖插进胸肋、部分肋头插进椎骨。22 根肋的接触区按“对方骨外扩 0.15 mm”重建并与原网格缝合，修整后所有肋在就位和装配路径上离其他骨至少 0.09 mm。
* **网页**：选中分块可下载 Bambu 直接打印的 STL（单件或整块 zip），也可按住拖开，点“撤销”逐步复位。

## Sources

1. A. Maszewski. *Snap Joints and Springs in Plastics / Schnappverbindungen und Federelemente aus Kunststoff.* Bayer AG, Application Technology Information ATI 1119.
2. Ultimaker. *Technisches Datenblatt PLA*, v3.011 (2017). ISO 527 / ISO 178, XY-printed specimens.
3. *Clavicula.* Lexikon der Biologie, Spektrum Akademischer Verlag (1999): the clavicle is absent in carnivores, ungulates, whales and sirenians.
4. G. Bianucci, O. Lambert, M. Urbina et al. 3D models related to the publication: A heavyweight early whale pushes the boundaries of vertebrate morphology. *MorphoMuseuM* e187 (2023), M3#1130, doi:10.18563/m3.sf.1130.

**Credit and licence.** Specimen MNHN.F.PRU10, Muséum national d'Histoire naturelle, Paris. 3D source MorphoMuseuM M3#1130, licensed CC BY-NC 4.0: these derived files are for non-commercial use only, with this credit. Mount, blocks, locks, the print-in-place spine and the all-PLA snaps: Eliguli Han / Vrontiki Synaisthesma.
