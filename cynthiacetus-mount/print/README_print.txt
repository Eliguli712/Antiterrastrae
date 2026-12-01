Cynthiacetus peruvianus (MNHN.F.PRU10), 1:10 mount - all-PLA print pack, version 4
Cynthiacetus peruvianus 1:10 骨架 - 全 PLA 打印包 第 4 版

27 STL files, millimetres, in print orientation for a 256 x 256 mm Bambu Lab bed (0.4 mm nozzle, PLA, 0.16 mm layers).
27 个 STL（毫米），已按打印方向摆好，适用 256 × 256 mm 的 Bambu Lab 打印盘（0.4 mm 喷嘴，PLA，0.16 mm 层高）。

SUPPORTS / 支撑
  Tree supports, "On build plate only". Nothing inside a joint needs support: every face in a joint cavity that looks down
  is a 45 deg slope, and the build-plate-only setting keeps supports out of every closed cavity.
  树状支撑，选择“仅在热床上”。关节内部不需要支撑：关节腔里所有朝下的面都是 45° 斜面；“仅在热床上”也保证封闭腔内不会生成支撑。

SPINE JOINTS M01-M24 (B5, C1, C2) / 脊柱关节
  Each joint prints 2.8 mm apart. After removing the outside supports push each pair of vertebrae together along the spine:
  the pivot cone seats and both friction pads ride onto their band (0.15 mm squeeze). The joint then bends $\pm9$\textdegree\ (19 of 24 joints; the rest 5.5--8.5\textdegree\ one way, stopped by bone) in the
  sagittal plane and holds any angle by friction (about 12--16 N mm). Calibrate first with Coupon_spine_joint_grip0.10-0.15-0.20.stl.
  每个关节打印时拉开 2.8 mm。拆掉外部支撑后沿脊柱方向把每对椎体推到底：枢轴锥面落座，两侧摩擦片压上带面（压紧 0.15 mm）。
  之后关节在矢状面 ±9°（19 个关节；其余单侧 5.5–8.5°，由骨骼限位） 内任意角度靠摩擦保持（约 12--16 N·mm）。先打印 Coupon_spine_joint 试片校准。
  The raised numbers M01-M24 sit on the vertebra behind each joint; every bone carries its B-number.
  M01–M24 凸起编号在每个关节后面那节椎体上；每块骨都有自己的 B 编号。

JAW / 下颌
  Two ball joints on one hinge line (balls 5.6 mm on the skull, spherical cups on the condyles). Press the mandible onto both balls
  from the front and below until it clicks; it holds at any gape from 0 (teeth meet) to 75 deg. Grip 0.05 mm (A2); 0.03 and 0.08 mm
  versions are included - pick with Coupon_jaw_ball_0.03-0.05-0.08.stl.
  两个同轴球面关节（头骨上 Ø5.6 mm 球头，下颌髁上球面卡碗）。下颌从前下方按上两个球头“咔”一声，之后 0（咬合）到 75° 任意张口角都能停住。
  标准过盈 0.05 mm（A2），另附 0.03 和 0.08 mm 版本，用 Coupon_jaw_ball 试片挑选。

HYOID / 舌骨 (Block_A3)
  The five hyoid bones keep their fossil pose and ride on the mandible. Six printed pins lie flat on the same plate:
  four 1.2 mm pins join the two thyrohyals and both stylohyals to the basihyal (blind holes, glue once seated), and
  two 1.5 mm strut pins go through the stylohyals into blind holes in the rami (push each from the medial side of the
  stylohyal until it bottoms in the jaw, then glue). Fit the hyoid before the mandible goes onto the skull.
  舌骨 5 件保持化石原角度，由下颌带着开合。同一打印盘上平放 6 根打印销：4 根 Ø1.2 mm 短销把两根甲状舌骨和两根茎突舌骨接到基舌骨上
  （盲孔，插到底后点胶）；2 根 Ø1.5 mm 支撑销从茎突舌骨内侧穿过，插进下颌支的盲孔，到底后点胶。先装舌骨，再把下颌装到头骨上。

RIBS / 肋骨 (Ribs_plate_1, Ribs_plate_2)
  No clips: each rib sits on its own natural facets, on one hidden printed pin (1.2 mm, 3.4--5.4 mm long, on the rib
  plates). Push the pin into the blind hole in the vertebra first, then slide the rib onto it along the pin until the rib
  head rests on its facet; a drop of glue holds it. Pin names give rib tag, rib code and vertebra (Pin_R05L_B067-T5).
  R01L: no pin axis the rib can slide onto; glue it on its facets as before.
  没有肋夹：每根肋落在自己的天然关节面上，用一根藏在关节面里的打印销定位（Ø1.2 mm，长 3.4--5.4 mm，在肋骨打印盘上）。
  先把销插进椎骨关节面的盲孔，再把肋骨沿销的方向滑上，直到肋头落在关节面上，点一滴胶。销的名字写着肋号、肋骨编号和椎骨（如 Pin_R05L_B067-T5）。
  R01L：找不到能让肋骨滑上的销轴，照旧直接粘在关节面上。

CONTACTS / 接触面
  All 102 contacts between separately printed bones were measured on the final meshes with an exact inside test:
  parts that slide in (ribs, hyoid, arms) stay >= 0.12 mm clear over the whole way in, glued neighbours
  >= 0.004 mm. Nothing needs filing.
  所有 102 处分件骨之间的接触面都在最终网格上用精确内外判定量过：滑入的件（肋骨、舌骨、前肢）全程间隙 >= 0.12 mm，
  粘接的相邻骨 >= 0.004 mm，不需要修锉。

SLICER / 切片
  Keep the slicing mode on "Regular" (the default); do not use "Even-odd". In one file, bodies overlap where they belong
  together (a raised number on its bone, the vertebrae of a rigid segment); the slicer merges them.
  切片模式保持“常规”（默认），不要用“奇偶”。同一文件里属于一体的部分会重叠（凸起编号与骨、刚性段里的各节椎骨），切片软件会把它们合并。

TEETH / 牙
  Both first upper incisors (blunt stubs in the scan) carry conical cusps along their own axes (0.5 mm tip radius).
  左右第一颗上门齿在扫描里是钝残桩，已各按自己的牙轴补出圆锥牙尖（尖端 R0.5 mm）。

ATLAS / 寰椎
  The atlas prints on its own in Block_A4 and clicks onto the two split pegs on C2 (segment B1).
  寰椎在 Block_A4 里单独打印，按到 B1 段 C2 上的两根开口倒刺销上即卡住。

GLUE / 粘接
  Bones within the arm, sternal and pelvic blocks, the chevrons, the J0 tongue and saddle (as before), and the hidden pins of
  the ribs and the hyoid once seated. 前肢、胸骨、骨盆各组内的骨，人字骨，J0 舌板和鞍座（同前）；肋骨和舌骨的藏销插好后点胶。

FILES / 文件
  B1_Neck_C2-C7_atlas-pegs.stl
  B2_Thorax-I_T1-T6.stl
  B3_Thorax-II_T7-T13.stl
  B4_Thorax-III_T14-T20.stl
  B5_Lumbar-I_L1-L9_print-in-place.stl
  Block_A1_Skull_with_jaw_balls_and_I1_cusps.stl
  Block_A2_Mandible_with_ball_cups_and_hyoid_strut_holes_grip0.03.stl
  Block_A2_Mandible_with_ball_cups_and_hyoid_strut_holes_grip0.05.stl
  Block_A2_Mandible_with_ball_cups_and_hyoid_strut_holes_grip0.08.stl
  Block_A3_Hyoid_fossil_pose_with_6_pins.stl
  Block_A4_Atlas_with_peg_holes_J0_saddle_and_clip.stl
  Block_B6_Sternal_set_with_sleeve_and_rod.stl
  Block_B7_Pectoral_sling_rods.stl
  Block_B8L_Left_scapula_with_sleeve_and_glenoid_peg.stl
  Block_B8R_Right_scapula_with_sleeve_and_glenoid_peg.stl
  Block_B9L_Left_arm_with_glenoid_socket.stl
  Block_B9R_Right_arm_with_glenoid_socket.stl
  Block_C4L_Left_pelvic_limb_with_sleeve_and_rod.stl
  Block_C4R_Right_pelvic_limb_with_sleeve_and_rod.stl
  C1_Lumbar-II_L10-L17_print-in-place.stl
  C2_Caudal-I_Ca1-Ca10_print-in-place.stl
  C3_Caudal-II_Ca11-Ca21.stl
  Chevrons_plate.stl
  Coupon_jaw_ball_0.03-0.05-0.08.stl
  Coupon_spine_joint_grip0.10-0.15-0.20.stl
  Ribs_plate_1.stl
  Ribs_plate_2.stl
