# Cynthiacetus 1:10 mount: print blocks and double-slide locks

Supplement to *Modular Vertebral Articulation and Living Postures in a 1:10 Cynthiacetus peruvianus Mount* (Eliguli Han, 2026; [paper](paper/Cynthiacetus_1-10_mount_paper.pdf), [LaTeX source](paper/Cynthiacetus_paper_LaTeX.zip)).

**Interactive viewer:** [eliguli712.github.io/Antiterrastrae/cynthiacetus-mount/](https://eliguli712.github.io/Antiterrastrae/cynthiacetus-mount/) — one self-contained page with no external scripts. It colours the mount by module, by print block, by the opal texture or by the head residual, explodes the 20 blocks, and animates six lock sequences.

![The 20 print blocks, exploded](img/blocks_exploded.png)

The three transport modules of the paper (A head, B trunk, C locomotor unit) are split further into 20 print blocks. Every block fits one 220 × 220 mm plate. The skull, mandible, hyoid, atlas, scapulae, arms, shoulder sling, sternal set and pelvic limbs are separate blocks, and each removable joint uses the same principle:

* **Slide I** carries the load: a 13 mm tunnel at the head, a steel wire or pin elsewhere.
* **Slide II** locks slide I: an R-clip leg slides across it into a notch.
* **Snap**: the R-clip clicks into place, so slide II cannot drift out. The snap carries no service load.

## Blocks

| Block | Contents | 中文 | Bones | Mass | Lock parts |
| --- | --- | --- | ---: | ---: | --- |
| A1 | Skull | 头骨 | 1 | 25.8 g | J0 tongue, TMJ spacer (right) |
| A2 | Mandible | 下颌 | 1 | 9.7 g | – |
| A3 | Hyoid apparatus | 舌骨器 | 5 | 0.4 g | – |
| A4 | Atlas + head lock saddle | 寰椎 + 头部双滑锁座 | 1 | 1.8 g | J0 saddle, J0 R-clip |
| B1 | Neck C2–C7 | 颈椎段 C2–C7 | 6 | 2.5 g | – |
| B2 | Thorax I T1–T6 + ribs 1–6 | 前胸段 T1–T6 + 肋 1–6 | 18 | 11.8 g | – |
| B3 | Thorax II T7–T13 + ribs 7–13 | 中胸段 T7–T13 + 肋 7–13 | 21 | 17.3 g | – |
| B4 | Thorax III T14–T20 + ribs 14–20 | 后胸段 T14–T20 + 肋 14–20 | 21 | 23.1 g | – |
| B5 | Lumbar I L1–L9 | 腰椎前段 L1–L9 | 9 | 31.0 g | – |
| B6 | Sternal set | 胸骨组 | 15 | 6.4 g | sternal drop root (T5), sternum sleeve |
| B7 | Pectoral sling | 肩带 | 0 | 0.7 g | sling yoke (T3) |
| B8L, B8R | Scapula | 肩胛骨 | 1 + 1 | 1.0 g each | scapula sleeve |
| B9L, B9R | Arm: humerus, radius, ulna, manus | 手臂（肱骨–前鳍） | 7 + 7 | 1.9 / 1.8 g | – |
| C1 | Lumbar II L10–L17 | 腰椎后段 L10–L17 | 8 | 32.8 g | pelvic yoke (L17) |
| C2 | Caudal I Ca1–Ca10 + chevrons | 尾椎前段 + 脉弧 | 20 | 35.1 g | – |
| C3 | Caudal II Ca11–Ca21 + chevrons | 尾椎后段 + 脉弧 | 15 | 4.2 g | – |
| C4L, C4R | Pelvic limb: innominate + hind-limb elements | 骨盆–后肢 | 5 + 5 | 0.5 g each | innominate sleeve |

Module masses: A 37.7 g, B 98.5 g, C 73.0 g; 209 g of PLA in total. Bones use the paper's calibrated 1.15 g/cm³; solid lock parts use 1.24 g/cm³.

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

## Shoulder sling, sternum, arms, mandible and pelvis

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

## Assembly order

1. Print the J0 clearance coupon (tunnels at 0.15 / 0.20 / 0.25 / 0.30 mm, stubs marked 1–4). The parts are drawn at 0.20 mm.
2. Bond the yokes and roots: sling yoke under T3, sternal root under T5, pelvic yoke under L17, J0 saddle under the atlas, J0 tongue under the skull, and the TMJ spacer on the right glenoid fossa.
3. Cut and file the wires and pins (`Hardware_List.csv`). Bond them into the yokes, the glenoids and the skull. Drill the bores and cross-holes listed in `Drill_List.csv`.
4. Thread the trunk and tail modules on their cores as in the paper. Hang the sternal set on the drop wire and lock it.
5. Slide each scapula onto its sling wire and lock it, then slide each arm onto its glenoid pin and lock it.
6. Slide the pelvic limbs on and lock them.
7. Slide the mandible onto the TMJ pins and lock it. Then slide the head caudally into the J0 tunnel, push the R-clip in from the right until it clicks, and fit module A to J1.

To take the mount apart, reverse the order: arm before scapula, clip before slide.

![Head residual](img/head_residual.png)

## Files

* `index.html` — the interactive viewer.
* `data/` — `SubBlocks.json`, `Locks.json` (parameters, clearance checks, mechanics), `Hardware_List.csv`, `Drill_List.csv`.
* `print/Cynthiacetus_1-10_Locks_and_Hardware.zip` — every printed lock part in print orientation, the clearance coupon and the lists.
* `paper/` — the five-page paper and its LaTeX source.
* Release [cynthiacetus-1-10-v1](https://github.com/Eliguli712/Antiterrastrae/releases): the full print sets. `Cynthiacetus_1-10_SubBlocks_3MF.zip` holds the 20 block plates and the module assemblies; `Cynthiacetus_1-10_SubBlocks_STL.zip` holds one STL per part. The release also carries the opal head in OBJ / STL / 3MF and the three transport modules, with SHA-256 checksums.

## 中文摘要

三大段继续拆成 20 个打印分块，每块都能放进一张 220 × 220 mm 的打印盘。头骨、下颌、舌骨、寰椎、左右肩胛骨、左右手臂、肩带、胸骨组和左右骨盆后肢都可以单独取下。所有可拆接口都用“双滑锁”：滑动 I 承重，滑动 II 用 R 形卡扣横向锁住，卡扣只负责不让滑动 II 退出。

* **头骨后方支撑（J0）**：舌板粘在基枕骨下方，滑进寰椎鞍座里 13 mm 长的隧道。打印的 R 形卡扣从右侧插入，外腿应变 0.74%（频繁插拔上限 1.4%），推入力 0.6–0.9 N。
* **肩带**：鲸类没有锁骨，这里用粘在 T3 腹面的轭件和两根 1.2 mm 弹簧钢丝代替，钢丝从肋间穿出，接到左右肩胛骨的套筒上。
* **胸骨组**：改挂在 T5 下的吊线上，不再压在肋尖上。
* **其他接口**：手臂、下颌和骨盆后肢都用销或钢丝，加 0.5 mm 镍钛 R 形卡扣。

## Sources

1. A. Maszewski. *Snap Joints and Springs in Plastics / Schnappverbindungen und Federelemente aus Kunststoff.* Bayer AG, Application Technology Information ATI 1119.
2. Ultimaker. *Technisches Datenblatt PLA*, v3.011 (2017). ISO 527 / ISO 178, XY-printed specimens.
3. *Clavicula.* Lexikon der Biologie, Spektrum Akademischer Verlag (1999): the clavicle is absent in carnivores, ungulates, whales and sirenians.
4. G. Bianucci, O. Lambert, M. Urbina et al. 3D models related to the publication: A heavyweight early whale pushes the boundaries of vertebrate morphology. *MorphoMuseuM* e187 (2023), M3#1130, doi:10.18563/m3.sf.1130.

**Credit and licence.** Specimen MNHN.F.PRU10, Muséum national d'Histoire naturelle, Paris. 3D source MorphoMuseuM M3#1130, licensed CC BY-NC 4.0: these derived files are for non-commercial use only, with this credit. Mount, blocks and locks: Eliguli Han / Vrontiki Synaisthesma.
