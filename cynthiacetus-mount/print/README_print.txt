Cynthiacetus peruvianus 1:10 装架 · 打印件说明（Bambu Lab，0.4 mm 喷嘴，PLA）

一、文件
  B1_Neck_C1-C7.stl                                    B1         34 x    34 x    27 mm  背面朝上
  B2_Thorax-I_T1-T6.stl                                B2         50 x    48 x    42 mm  背面朝上
  B3_Thorax-II_T7-T13.stl                              B3         69 x    72 x    33 mm  背面朝上
  B4_Thorax-III_T14-T20.stl                            B4         87 x    87 x    49 mm  背面朝上
  B5_Lumbar-I_L1-L9_print-in-place.stl                 B5        132 x   133 x    38 mm  侧放（右侧贴床）
  C1_Lumbar-II_L10-L17_print-in-place.stl              C1        128 x   125 x    38 mm  侧放（右侧贴床）
  C2_Caudal-I_Ca1-Ca10_print-in-place.stl              C2        148 x   145 x    35 mm  侧放（右侧贴床）
  C3_Caudal-II_Ca11-Ca21.stl                           C3         62 x    63 x    13 mm  侧放（右侧贴床）
  Ribs_plate_*.stl                                    肋骨（平放，已排在 256 × 256 mm 盘上）
  Coupon_print-in-place_joint_0.15-0.25-0.35.stl     校准试件（先打这个）
  Coupon_jaw_hinge_0.03-0.05-0.08.stl                颌关节铰链校准件
  Block_A1_Skull_with_jaw_hinge_pins.stl               A1
  Block_A2_Mandible_with_hinge_rings_grip0.05.stl      A2
  Block_A3_Hyoid.stl                                   A3
  Block_A4_J0_saddle_and_clip.stl                      A4
  Block_B6_Sternal_set_with_sleeve_and_rod.stl         B6
  Block_B7_Pectoral_sling_rods.stl                     B7
  Block_B8L_Left_scapula_with_sleeve_and_glenoid_peg.stl B8L
  Block_B8R_Right_scapula_with_sleeve_and_glenoid_peg.stl B8R
  Block_B9L_Left_arm_with_glenoid_socket.stl           B9L
  Block_B9R_Right_arm_with_glenoid_socket.stl          B9R
  Block_C4L_Left_pelvic_limb_with_sleeve_and_rod.stl   C4L
  Block_C4R_Right_pelvic_limb_with_sleeve_and_rod.stl  C4R
  Block_A2_Mandible_with_hinge_rings_grip0.03.stl      A2
  Block_A2_Mandible_with_hinge_rings_grip0.08.stl      A2
  （Block_*：头骨、下颌、舌骨、J0 鞍座、胸骨组、肩带杆、肩胛骨、手臂和骨盆后肢；与骨一起打印的套筒、卡销和卡销座已合在骨的网格里）
每个脊柱段是一个 STL：椎骨、融合盘、吊环、肋夹和肋头杯在相接处互相重叠 0.3 mm，切片软件会把它们打成一体。不要在切片软件里“拆分为对象”。

二、切片设置（Bambu Studio）
  层高 0.16 mm（可动段 B5、C1、C2）；其他段 0.2 mm 也可以
  墙 3 圈，顶/底 4 层，填充 15% 螺旋体（gyroid）
  支撑：树状（自动），阈值 45°，务必选“仅在热床上生成”（关节腔是封闭的，不能让支撑长进去）
  支撑与模型 Z 间距 0.2 mm、XY 间距 0.35 mm；象脚补偿 0.15 mm
  先用 Bambu 的流量校准；挤出偏多会让 0.35 mm 的打印间隙粘住

三、校准试件
  三个关节和脊柱里的完全一样（球半径 3.3 mm），抱紧过盈分别是 0.15 / 0.25 / 0.35 mm（顶面 1 / 2 / 3 道槽）。
  侧放打印，拆支撑后把每个关节沿轴线推到底：应当“咔”一下进座，然后能用手掰弯并停在任意角度。
  脊柱用的是 0.25 mm。如果 0.15 都推不进去，说明挤出偏多；如果 0.35 还松，说明挤出偏少。

四、可动段（L1–L9、L10–L17、Ca1–Ca10）怎样“激活”
  1. 这三段是在“拉开”的姿态下打印的：每个关节比装好时长 2.5–2.9 mm（整段分别长 21.6 / 19.3 / 25.0 mm）。
     打印时每个球在后一节椎体里的“打印腔”中，四周留 0.35 mm 间隙，所以能一次打出来、互相不粘。
  2. 拆掉支撑后，捏住相邻两节椎体，沿脊柱方向对推，直到“咔”一声（约 10–20 N）：球越过腰部进入前方的座，
     四瓣弹指以 0.25 mm 过盈抱紧。也可以把整段竖着，两端对压一次推完。
  3. 推好后每个关节能向任意方向弯 ±9° 以上并停住；矢状面摩擦力矩 5.5–16.1 N·mm。
  4. 拉开时球会退回打印腔，但出不来（口比球小 0.45 mm），再推一次即可复位。

五、段与段的连接
  T20|L1、L9|L10、L17|Ca1、Ca10|Ca11：可拆卡扣球。把前一段末节的球对准后一段首节端面的孔，按进去“咔”一声；
    用力直拔即可拆开（喉口过盈约 0.35 mm）。
  C7|T1、T6|T7、T13|T14：方形插榫（边长 3.5, 3.1, 5.6 mm），四面带 0.2 mm 压紧筋，压入即可；
    要永久固定可在榫上点一滴胶。胸部和颈部整体打印、不可动（这些小椎体上的关节扛不住挂起时的弯矩）。

六、肋骨
  肋 1（左右）粘在 T1 上。肋 2–20 直接卡上去：每根肋沿自己的直线方向推入椎骨上打印出来的 U 形夹，
  两臂上的倒钩（深 0.18 mm，入口 30° 斜面、保持面 45°）卡进肋颈上对应的小缺口，“咔”一声到位。
  推入力约 0.6–4.0 N，拔出力约 1.0–6.9 N：不用工具，沿原方向直拔即可取下。
  10 根肋的夹只有一侧能弯（另一侧紧贴骨面），力减半：R02R, R03L, R03R, R04L, R04R, R07R, R08R, R15L, R16L, R18L。

七、吊挂
  6 个吊环（孔径 1.6 mm）在 C4|C5, T20|L1, L6|L7, L14|L15, Ca3|Ca4, Ca11|Ca12 处的神经棘顶上。用 0.5 mm 编织鱼线或尼龙线吊挂，
  按装架姿态调好长度。按这个吊点布置，每个关节和接口承受的弯矩不超过其（按 PLA 松弛打七折后）承载力的 0.36。

八、肩带、胸骨、骨盆、手臂和颌关节（全部打印，不用金属；下颌可张合）
  打印杆：肩带 2 根（Ø2.4 mm）、胸骨吊杆 1 根（Ø2.0 mm，长 81.2 mm）、骨盆吊杆 2 根（Ø1.8 mm）。D 形截面，平面朝下平放打印，不要支撑。
  每根杆两端是分瓣倒钩（唇高 0.20 mm，槽 0.45 × 4.5 mm）：
    根部（75° 保持面）按进与脊柱一起打印的轭座：肩带轭在 T2–T4 下方、胸骨根座在 T5 下方（都在 B2 段里），骨盆轭在 L17 下方（C1 段）。
      “咔”一声后不再取出。
    尖端（45° 保持面）卡进与骨一起打印的套筒（肩胛骨、最后一节胸骨、髋骨），推入 0.8–3.0 N，沿杆直拔 1.3–5.3 N 可取下。
  手臂：关节盂旁的骨太薄，不能打销孔，所以在肩胛骨上打印一根带支架的分瓣卡销（Ø2.0 mm，露出 5 mm），在肱骨上打印卡销座。
    把手臂沿原来的销轴推上，听到“咔”一声即可；推入约 1.3 N，直拔约 2.2 N。先拆手臂，再拆肩胛骨。
  下颌（可张合）：头骨两侧各有一根 Ø3.0 mm 的铰链销（与头骨一起打印），下颌髁上各有一个 C 形轴座（外径 4.4 mm，宽 3 mm，开口朝后上方）。
    把下颌从前下方（与水平约 40°）对准两根销同时按上去，“咔”一声；之后下颌可以在扫描姿态的 -18° 到 +23° 之间张合，
    停在哪里都行（每侧摩擦力矩约 3.2 N·mm，下颌自重每侧约 2.0 N·mm）。每侧推入约 8 N，沿原路拉下约 4 N。
    先打颌关节铰链校准件：三根销座和三根带 C 形座的杆，握紧过盈 0.03 / 0.05 / 0.08 mm（1 / 2 / 3 道槽）。把杆卡上销，
    在杆端（32 mm 处）贴一枚 25 美分硬币（约 5.7 g，力矩与下颌一侧相当）：选能停住、又不太难转的那一个，打印对应的下颌文件
    （Block_A2_..._grip0.03 / 0.05 / 0.08；默认 0.05）。右颞下颌关节原来的垫片不再需要。
  切片：套筒和卡销座的孔口不需要支撑（孔径 2–2.6 mm，可桥接）；如果切片软件在孔里生成支撑，用“支撑屏蔽”把孔口涂掉。
  仍需胶水的地方和第 1 版一样：手臂各骨、胸骨组、舌骨（粘在头骨上，不再用镍钛销）、骨盆后肢各骨、肋 1、脉弧和 J0 舌板 / 鞍座。
  整副骨架不需要任何金属件。

模型来源：MorphoMuseuM M3#1130（Bianucci 等 2023），CC BY-NC 4.0，仅限非商业用途。
装架与打印设计：Eliguli Han / Vrontiki Synaisthesma。https://github.com/Eliguli712/Antiterrastrae

====================================================================================================

Cynthiacetus peruvianus 1:10 mount - print set (Bambu Lab, 0.4 mm nozzle, PLA)

1. Files
  B1_Neck_C1-C7.stl                                    B1         34 x    34 x    27 mm  dorsal side up
  B2_Thorax-I_T1-T6.stl                                B2         50 x    48 x    42 mm  dorsal side up
  B3_Thorax-II_T7-T13.stl                              B3         69 x    72 x    33 mm  dorsal side up
  B4_Thorax-III_T14-T20.stl                            B4         87 x    87 x    49 mm  dorsal side up
  B5_Lumbar-I_L1-L9_print-in-place.stl                 B5        132 x   133 x    38 mm  left side up (lies on its right side)
  C1_Lumbar-II_L10-L17_print-in-place.stl              C1        128 x   125 x    38 mm  left side up (lies on its right side)
  C2_Caudal-I_Ca1-Ca10_print-in-place.stl              C2        148 x   145 x    35 mm  left side up (lies on its right side)
  C3_Caudal-II_Ca11-Ca21.stl                           C3         62 x    63 x    13 mm  left side up (lies on its right side)
  Ribs_plate_*.stl                                    ribs, flat, packed on 256 x 256 mm plates
  Coupon_print-in-place_joint_0.15-0.25-0.35.stl     calibration coupon (print this first)
  Coupon_jaw_hinge_0.03-0.05-0.08.stl                jaw-hinge coupon
  Block_A1_Skull_with_jaw_hinge_pins.stl               A1
  Block_A2_Mandible_with_hinge_rings_grip0.05.stl      A2
  Block_A3_Hyoid.stl                                   A3
  Block_A4_J0_saddle_and_clip.stl                      A4
  Block_B6_Sternal_set_with_sleeve_and_rod.stl         B6
  Block_B7_Pectoral_sling_rods.stl                     B7
  Block_B8L_Left_scapula_with_sleeve_and_glenoid_peg.stl B8L
  Block_B8R_Right_scapula_with_sleeve_and_glenoid_peg.stl B8R
  Block_B9L_Left_arm_with_glenoid_socket.stl           B9L
  Block_B9R_Right_arm_with_glenoid_socket.stl          B9R
  Block_C4L_Left_pelvic_limb_with_sleeve_and_rod.stl   C4L
  Block_C4R_Right_pelvic_limb_with_sleeve_and_rod.stl  C4R
  Block_A2_Mandible_with_hinge_rings_grip0.03.stl      A2
  Block_A2_Mandible_with_hinge_rings_grip0.08.stl      A2
  (Block_*: skull, mandible, hyoid, J0 saddle, sternal set, sling rods, scapulae, arms and pelvic limbs; sleeves, pegs and peg sockets that print with a bone are merged into that bone's mesh)
Each spine segment is one STL: vertebrae, fusion plugs, eyelets, rib clips and head cups overlap by 0.3 mm where they meet,
so the slicer prints the segment as one piece. Do not "split to objects".

2. Slicer (Bambu Studio)
  Layer 0.16 mm for the articulated segments (B5, C1, C2); 0.2 mm is fine for the others
  3 walls, 4 top/bottom layers, 15 % gyroid infill
  Supports: tree (auto), threshold 45 deg, "on build plate only" (the joint chambers are closed; supports must not grow in them)
  Support Z gap 0.2 mm, XY gap 0.35 mm; elephant-foot compensation 0.15 mm
  Run the flow calibration first: over-extrusion closes the 0.35 mm print-in-place gaps

3. Calibration coupon
  Three joints exactly like the spine's (ball radius 3.3 mm) with 0.15 / 0.25 / 0.35 mm grip interference (1 / 2 / 3 grooves).
  Print it on its side, remove the supports and push each joint home along its axis: it should click into the seat and
  then bend by hand and stay at any angle. The spine uses 0.25 mm. If even 0.15 will not go home the printer over-extrudes;
  if 0.35 is still loose it under-extrudes.

4. Activating the articulated segments (L1-L9, L10-L17, Ca1-Ca10)
  a. They are printed pulled apart: every joint 2.5–2.9 mm longer than seated (segments 21.6 / 19.3 / 25.0 mm longer).
     Each ball is printed in a chamber inside the next vertebra with 0.35 mm clearance all round, so nothing fuses.
  b. After removing the supports, hold two neighbouring vertebrae and press them together along the spine until it clicks
     (about 10-20 N): the ball passes the waist into the seat ahead and its four fingers grip with 0.25 mm interference.
     Standing the segment on end and pressing both ends together does all joints at once.
  c. Each joint then bends at least +-9 deg in any direction and holds; sagittal friction torque 5.5–16.1 N mm.
  d. Pulled apart, a ball drops back into its chamber but cannot come out (the mouth is 0.45 mm narrower); push it home again.

5. Joining the segments
  T20|L1, L9|L10, L17|Ca1, Ca10|Ca11: removable snap balls. Press the ball on the last vertebra into the socket of the next
    segment until it clicks; pull straight to separate (about 0.35 mm throat interference).
  C7|T1, T6|T7, T13|T14: square tongues (3.5, 3.1, 5.6 mm) with 0.2 mm crush ribs; press in, add a drop of glue
    for a permanent joint. Neck and thorax are printed rigid (joints on those small vertebrae cannot carry the hanging moments).

6. Ribs
  Rib 1 (both sides) is glued to T1. Ribs 2-20 clip straight on: push each rib along its own straight path into the
  U-clip printed on its vertebra; the hooks on the clip arms (0.18 mm deep, 30 deg ramp, 45 deg retaining face) drop into
  matching notches on the rib neck. Push-in about 0.6–4.0 N, pull-out about 1.0–6.9 N: no tools, pull straight back to remove.
  10 clip(s) have only one flexing arm (the other lies against bone) and half the force: R02R, R03L, R03R, R04L, R04R, R07R, R08R, R15L, R16L, R18L.

7. Hanging
  Six eyelets (1.6 mm hole) on the neural spine tops at C4|C5, T20|L1, L6|L7, L14|L15, Ca3|Ca4, Ca11|Ca12. Hang on 0.5 mm braided fishing line or nylon
  and set the lengths to the mount pose. With these hangers no joint or junction sees more than 0.36 of its holding
  capacity (capacity derated to 70 % for PLA stress relaxation).

8. Sling, sternum, pelvis, arms and jaw (all printed, no metal; the jaw opens)
  Printed rods: two sling rods (2.4 mm), one sternal drop rod (2.0 mm, 81.2 mm long), two pelvic rods (1.8 mm). D-section: print them
  flat face down, no supports. Each end is a split barb (lip 0.20 mm, slot 0.45 x 4.5 mm):
    the root end (75 deg retaining face) presses into a yoke printed with the spine: the sling yoke under T2-T4 and the sternal root
      under T5 (both in segment B2), the pelvic yoke under L17 (segment C1). Once it clicks it stays.
    the tip end (45 deg) clicks into a sleeve printed with its bone (scapula, last sternebra, innominate): 0.8-3.0 N in,
      1.3-5.3 N to pull it straight off.
  Arms: the bone round the glenoid is too thin for a pin hole, so a split peg on a bracket (2.0 mm, 5 mm free) prints with the
    scapula and a socket block with the humerus. Push the arm on along the old pin axis until it clicks: about 1.3 N in,
    2.2 N out. Take the arm off before the scapula.
  Mandible (it opens): a 3.0 mm hinge pin prints with the skull at each jaw joint, and a C-ring (4.4 mm across, 3 mm wide,
    opening backwards and up) with each condyle. Press the mandible onto both pins at once from the front and below (about 40 deg under
    the horizontal) until it clicks. It then opens and closes between -18 and +23 deg from the scan pose and stays where it is put
    (about 3.2 N mm of friction per side against 2.0 N mm from its weight). About 8 N per side to snap on, 4 N to pull off the same way.
    Print the jaw-hinge coupon first: three pin stands and three levers with C-rings gripping by 0.03 / 0.05 / 0.08 mm (1 / 2 / 3 grooves).
    Snap a lever on and tape a US quarter (5.7 g, about one side of the jaw) to its end, 32 mm out: choose the one that holds without
    being stiff, and print the matching mandible file (Block_A2_..._grip0.03 / 0.05 / 0.08; 0.05 by default). The right jaw spacer is no longer needed.
  Slicing: socket mouths (2-2.6 mm) bridge without supports; if the slicer puts supports inside a socket, paint it out with a support blocker.
  Glue is used only where the first build bonds too: the arm bones, the sternal set, the hyoid (now glued to the skull instead of NiTi
  pins), the pelvic limb bones, rib 1, the chevrons and the J0 tongue and saddle.
  The skeleton needs no metal at all.

Source data: MorphoMuseuM M3#1130 (Bianucci et al. 2023), CC BY-NC 4.0, non-commercial use only.
Mount and print design: Eliguli Han / Vrontiki Synaisthesma. https://github.com/Eliguli712/Antiterrastrae
