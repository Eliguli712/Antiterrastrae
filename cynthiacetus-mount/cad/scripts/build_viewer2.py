"""Assemble the self-contained viewer page (no external scripts)."""
import json, re, sys
SP = './work/'
tpl = open(SP + 'mount2/viewer_template.html').read()
app = open(SP + 'mount2/viewer_app.js').read()
data = json.load(open(SP + 'mount2/viewer_data.json'))

import pickle as _pk
TBI = _pk.load(open(SP + 'mount2/tmj_ball.pkl', 'rb'))['info']
NOTES = {
  'A1': ['蛋白石纹理、修正后不对称（ArchaeoceteAsym）复原头骨。J0 舌板粘在基枕骨下方；右颞下颌关节有 3.45 mm 间隙，用打印关节垫片填平。', 'Opal-textured, corrected archaeocete-asymmetric retrodeformed skull. The J0 tongue is bonded under the basioccipital; a printed articular spacer fills the 3.45 mm gap at the right jaw joint.'],
  'A2': ['沿颅腹方向滑上两根 1.0 mm 颞下颌销，R 形卡扣横穿髁突颈。', 'Slides cranioventrally onto two 1.0 mm TMJ pins; an R-clip crosses each condylar neck.'],
  'A3': ['5 件粘成一体，用两根 0.5 mm 镍钛销挂在头骨上。', 'Five elements bonded as one, hung from the skull on two 0.5 mm NiTi pins.'],
  'A4': ['J0 鞍座粘在寰椎腹弓下，隧道长 13 mm，R 形卡扣从右侧插入。寰椎与 C2–C7 一起打印（两根融合短柱连到枢椎），这一块只打鞍座和卡扣。', 'The J0 saddle is bonded under the ventral arch: a 13 mm tunnel, R-clip from the right. The atlas prints with C2–C7 (two fusion links to the axis); this block prints the saddle and clip only.'],
  'B1': ['寰椎与 C2–C7 一次打印成刚性整件：椎体之间是融合盘，背面朝上。C4 神经棘顶上有吊环（头颈的吊点）。C7|T1 用方形插榫连到胸段。', 'Atlas and C2–C7 print as one rigid piece, joined by fusion plugs, dorsal side up. An eyelet on the C4 spine carries the head-and-neck hanger. A square tongue joins C7 to T1.'],
  'B2': ['T1–T6 一次打印成刚性整件。v4：没有肋夹和肋头杯；肋 1–6 落在各自的天然关节面上，靠一根藏在关节面里的 Ø1.2 mm 打印销定位，插好后点胶。T6|T7 用方形插榫连到下一段。', 'T1–T6 print as one rigid piece. v4: no rib clips or head cups; ribs 1–6 rest on their natural facets on a 1.2 mm printed pin hidden in the facet, glued once seated. A square tongue joins T6 to T7.'],
  'B3': ['T7–T13 一次打印成刚性整件；肋 7–13 落在天然关节面上，各用一根藏销定位（v4，无肋夹）。T13|T14 用方形插榫连接。', 'T7–T13 print as one rigid piece; ribs 7–13 rest on their natural facets, each on one hidden pin (v4, no clips). A square tongue joins T13 to T14.'],
  'B4': ['T14–T20 一次打印成刚性整件；肋 14–20 落在横突的天然关节面上，各用一根藏销定位（v4，无肋夹）。T20 神经棘顶有吊环；T20 尾端是卡扣球，按进 L1 端面的孔“咔”一声，用力直拔可拆。', 'T14–T20 print as one rigid piece; ribs 14–20 rest on the natural facets of the transverse processes, each on one hidden pin (v4, no clips). An eyelet sits on the T20 spine; the caudal end of T20 is a snap ball that clicks into the socket in L1 and pulls straight out.'],
  'B5': ['L1–L9 一体打印、8 个关节可动：侧放（右侧贴床）打印，每个关节拉开约 2.7 mm。拆支撑后沿脊柱推一下，每个球从打印腔进入座里，弹指抱紧，就能摆姿势并保持。L6 有吊环；L9 尾端是卡扣球，连到 L10。', 'L1–L9 print in place with 8 movable joints: on the right side, every joint about 2.7 mm apart. After removing supports one push along the spine moves each ball from its chamber into its seat; the fingers grip and the spine poses and holds. Eyelet on L6; the caudal end of L9 is a snap ball into L10.'],
  'B6': ['胸骨节与胸肋共 15 件粘成一体。它不挂在肋尖上，而由 T5 下方的 1.2 mm 吊线承重，替肋夹卸掉约 6 g。', 'Sternebrae and sternal ribs, 15 parts bonded as one. It hangs on a 1.2 mm drop wire from T5 instead of on the rib tips, taking about 6 g off the rib clips.'],
  'B7': ['鲸类没有锁骨，肩带代替它：轭件粘在 T3 腹面，两根 1.2 mm 弹簧钢丝从肋间穿出，伸到左右肩胛骨。', 'Whales have no clavicle, so the sling stands in for it: a yoke bonded under T3 and two 1.2 mm spring-steel wires leaving between the ribs for the scapulae.'],
  'B8L': ['套筒粘在肩胛骨内侧面，沿钢丝滑上，R 形卡扣锁住；关节盂里粘一根 1.0 mm 销给手臂。', 'A sleeve on the costal face slides onto the strap wire and an R-clip locks it; a 1.0 mm pin in the glenoid takes the arm.'],
  'B8R': ['套筒粘在肩胛骨内侧面，沿钢丝滑上，R 形卡扣锁住；关节盂里粘一根 1.0 mm 销给手臂。', 'A sleeve on the costal face slides onto the strap wire and an R-clip locks it; a 1.0 mm pin in the glenoid takes the arm.'],
  'B9L': ['肱骨、桡骨、尺骨和前鳍粘成一体，沿肱骨轴滑上关节盂销，卡扣穿过肱骨颈。销轴近水平，重量落在销上。', 'Humerus, radius, ulna and manus bonded; slides along the humeral axis onto the glenoid pin, clip through the humeral neck. The pin is nearly level, so it carries the weight.'],
  'B9R': ['肱骨、桡骨、尺骨和前鳍粘成一体，沿肱骨轴滑上关节盂销，卡扣穿过肱骨颈。销轴近水平，重量落在销上。', 'Humerus, radius, ulna and manus bonded; slides along the humeral axis onto the glenoid pin, clip through the humeral neck. The pin is nearly level, so it carries the weight.'],
  'C1': ['L10–L17 一体打印、7 个关节可动（侧放打印，推一下激活）。L14 有吊环；骨盆轭粘在 L17 腹面；L17 尾端是卡扣球，连到 Ca1。', 'L10–L17 print in place with 7 movable joints (on the side; one push sets them). Eyelet on L14; the pelvic yoke is bonded under L17; the caudal end of L17 is a snap ball into Ca1.'],
  'C2': ['Ca1–Ca10 一体打印、9 个关节可动（侧放打印，推一下激活）；脉弧单独打印后粘到各自的尾椎下。Ca3 有吊环；Ca10 尾端是卡扣球，连到 Ca11。', 'Ca1–Ca10 print in place with 9 movable joints (on the side; one push sets them); the chevrons print loose and are glued under their caudals. Eyelet on Ca3; the caudal end of Ca10 is a snap ball into Ca11.'],
  'C3': ['Ca11–Ca21 一次打印成刚性尾尖（融合盘相连，侧放打印）；脉弧单独打印后粘上。Ca11 有吊环。', 'Ca11–Ca21 print as one rigid tail tip (fusion plugs, on the side); the chevrons print loose and are glued on. Eyelet on Ca11.'],
  'C4L': ['髋骨与后肢残件粘成一体，套筒沿 1.0 mm 钢丝滑上。', 'Innominate and hind-limb elements bonded; the sleeve slides onto a 1.0 mm wire.'],
  'C4R': ['髋骨与后肢残件粘成一体，套筒沿 1.0 mm 钢丝滑上。', 'Innominate and hind-limb elements bonded; the sleeve slides onto a 1.0 mm wire.'],
}
G_L = data['meta']['locks']['G_L']['axis']
tilt = abs(__import__('math').degrees(__import__('math').asin(G_L[2])))
DEMOS = [
  dict(id='J0', name=['J0 头骨 | 寰椎', 'J0 skull | atlas'], sub=['隧道滑轨 + 打印 R 形卡扣', 'tunnel slide + printed R-clip'],
       move=['A1', 'A2', 'A3'], dir=[0, -1, 0], dist=18, clips=['J0_RClip'], focus=[[0, -50, -3], [130, 40, -90]],
       steps=[['滑动 I：头骨连同下颌、舌骨沿体轴向后滑，舌板进入寰椎鞍座里 13 mm 长的隧道，舌尖顶到止挡。头部重量和低头力矩都由隧道承担。', 'Slide I: the head moves caudally along the body axis. Its tongue runs into the 13 mm tunnel of the atlas saddle until the tip meets the stop; the tunnel carries the weight and the nose-down moment.'],
              ['滑动 II：R 形卡扣从动物右侧横向插入，内腿穿过鞍座两侧壁，落进舌板底部的缺口，舌板就退不出来了。', 'Slide II: the R-clip slides in from the right. Its inner leg crosses both saddle walls and drops into the notch under the tongue, so the tongue cannot back out.'],
              ['卡扣：外腿贴着鞍座后面滑过，唇口越过左后角“咔”地扣住。拆卸：把外腿尖端压下 0.5 mm，拉出卡扣，再把头向前拔出。', 'Snap: the outer leg rides along the back face and its lip clicks over the far corner. To release, press the leg tip down 0.5 mm, pull the clip, then slide the head forward.']]),
  dict(id='TMJ', name=['颞下颌 下颌 | 头骨', 'TMJ mandible | skull'], sub=['两根 1.0 mm 销 + 镍钛卡扣', 'two 1.0 mm pins + NiTi clips'],
       move=['A2'], dir='TMJ_L', dist=14, clips=['RC_TMJ_L', 'RC_TMJ_R'], focus=[[0, -70, 0], [120, -95, -45]],
       steps=[['滑动 I：下颌沿两销共同的轴线（向前下方）滑上粘在头骨关节窝里的两根销。右侧关节有 3.45 mm 间隙，打印垫片把它填平。', 'Slide I: the mandible slides along the common pin axis onto the two pins bonded in the glenoid fossae. A printed spacer fills the 3.45 mm gap at the right joint.'],
              ['滑动 II：0.5 mm 镍钛 R 形卡扣的直腿从下方穿过髁突颈的横孔，贴着销上锉出的平底缺口，既挡轴向又防转。', 'Slide II: the straight leg of each 0.5 mm NiTi R-clip passes up through a cross-hole in the condylar neck and lies on the filed flat of the pin, stopping both pull-out and rotation.'],
              ['卡扣：弯腿绕过髁突颈扣紧。下颌重 9.7 g，每个卡扣只分到约 0.04 N。', 'Snap: the bowed leg wraps the neck and clicks. The mandible weighs 9.7 g; each clip sees about 0.04 N.']]),
  dict(id='PS_L', name=['肩带 | 左肩胛骨', 'Sling | left scapula'], sub=['1.2 mm 钢丝 + 套筒 + 卡扣', '1.2 mm wire + sleeve + clip'],
       move=['B8L', 'B9L'], dir='PS_L', dist=16, clips=['RC_PS_L'], focus=['PS_L', [90, -95, -70]],
       steps=[['滑动 I：肩胛骨（可连同手臂）沿肩带钢丝向内滑，内侧面的套筒套住钢丝末端。钢丝近水平，重量由钢丝承担。', 'Slide I: the scapula, with or without the arm, slides inward along the sling wire until its sleeve covers the wire end. The wire is nearly level, so it carries the weight.'],
              ['滑动 II：镍钛 R 形卡扣的直腿穿过套筒横孔，卡进钢丝末端锉出的缺口。', 'Slide II: the straight leg of the NiTi R-clip passes through the sleeve cross-hole into the notch filed near the wire tip.'],
              ['卡扣：弯腿压进套筒外沟。肩带轭粘在 T3 腹面，两侧钢丝从肋间穿出，代替鲸类没有的锁骨。', 'Snap: the bowed leg seats in the sleeve groove. The yoke under T3 sends both wires out between the ribs, standing in for the clavicle whales do not have.']]),
  dict(id='G_L', name=['左手臂 | 肩胛骨', 'Left arm | scapula'], sub=['关节盂 1.0 mm 销', 'glenoid 1.0 mm pin'],
       move=['B9L'], dir='G_L', dist=14, clips=['RC_G_L'], focus=['G_L', [95, -80, -60]],
       steps=[['滑动 I：手臂沿肱骨轴滑上粘在关节盂里的 1.0 mm 销。销轴几乎水平（倾角 %.1f°），重量落在销上。' % tilt, 'Slide I: the arm slides along the humeral axis onto the 1.0 mm pin in the glenoid. The pin is almost level (%.1f°), so it carries the weight.' % tilt],
              ['滑动 II：R 形卡扣的直腿从下方穿过肱骨颈横孔，压在销的缺口上。', 'Slide II: the R-clip leg passes up through the humeral neck and lies in the pin notch.'],
              ['卡扣：弯腿绕过肱骨颈扣紧。先拆手臂，肩胛骨才能沿钢丝取下。', 'Snap: the bowed leg wraps the neck. Take the arm off first, then the scapula.']]),
  dict(id='ST', name=['胸骨组 | T5 吊线', 'Sternal set | T5 drop'], sub=['83 mm 吊线 + 套筒', '83 mm drop wire + sleeve'],
       move=['B6'], dir='ST', dist=18, clips=['RC_ST'], focus=[[0, 28, -32], [190, -110, -40]],
       steps=[['滑动 I：胸骨组沿 1.2 mm 吊线向上滑，最后一节胸骨背面的套筒套住线端。吊线根座粘在 T5 腹面，载荷直接进胸段。', 'Slide I: the sternal set slides up the 1.2 mm drop wire until the sleeve on the last sternebra covers its end. The root is bonded under T5, so the load goes straight into the thorax.'],
              ['滑动 II：R 形卡扣直腿穿过套筒横孔，挡住胸骨组下滑。', 'Slide II: the R-clip leg crosses the sleeve and stops the set sliding down.'],
              ['卡扣：弯腿压进外沟。6 g 胸骨不再压在肋尖上。', 'Snap: the bowed leg seats in the groove. The 6 g sternum no longer hangs on the rib tips.']]),
  dict(id='PV_L', name=['左骨盆后肢 | L17', 'Left pelvic limb | L17'], sub=['1.0 mm 钢丝 + 套筒', '1.0 mm wire + sleeve'],
       move=['C4L'], dir='PV_L', dist=12, clips=['RC_PV_L'], focus=['PV_L', [80, -55, -45]],
       steps=[['滑动 I：髋骨上的套筒沿骨盆吊线向上滑，吊线根座粘在 L17 腹面。', 'Slide I: the sleeve on the innominate slides up the pelvic wire; the root is bonded under L17.'],
              ['滑动 II：R 形卡扣直腿穿过套筒横孔。', 'Slide II: the R-clip leg passes through the sleeve.'],
              ['卡扣：弯腿压进外沟。这一侧后肢只有 0.5 g。', 'Snap: the bowed leg seats in the groove. This limb weighs 0.5 g.']]),
]
RCm = data['meta']['ribclips']
a4 = RCm['R04L']; b14 = RCm['R14L']
def _pin_steps(c, rib, vert):
    if c.get('type') != 'pin':
        return [['这根肋粘在它的关节面上。', 'This rib is glued on its facet.']] * 3
    return [['藏销：一根 Ø1.2 mm、长 %.1f mm 的打印销先插进 %s 关节面上的盲孔（孔比销大 0.08 mm，深 0.3 mm 余量，孔顶 45° 自支撑）。' % (c['len'], vert),
             'Hidden pin: a printed pin (1.2 mm, %.1f mm long) goes first into the blind hole in the facet of %s (0.08 mm clearance, 0.3 mm spare depth, 45° self-supporting roof).' % (c['len'], vert)],
            ['滑上：%s 沿销轴滑上 %.1f mm，肋端的盲孔套住销，肋头落回扫描时的天然关节面；途中离其他骨至少 %.2f mm。' % (rib, c['travel'] - 0.5, c['slide']),
             'Slide on: %s slides %.1f mm along the pin until its blind hole takes the pin and the rib head rests on its natural facet as scanned; at least %.2f mm from other bone on the way.' % (rib, c['travel'] - 0.5, c['slide'])],
            ['完成：销只跨过 %.1f mm 的缝，装好后看不见。点一滴胶固定。' % c['gap'], 'Done: the pin only crosses the %.1f mm gap and is out of sight once the rib is on. A drop of glue holds it.' % c['gap']]]
DEMOS += [
  dict(id='RA', kind='ribA', tag='R04L', name=['藏销 · 左肋 4', 'Hidden pin · left rib 4'], sub=['天然关节面 + 打印销', 'natural facet + printed pin'],
       view=[0.9, -0.3, 0.3], dist=65, steps=_pin_steps(a4, '左肋 4' if False else 'rib 4', 'T4' if a4.get('host') is None else a4['host'])),
  dict(id='RB', kind='ribB', tag='R14L', name=['藏销 · 左肋 14', 'Hidden pin · left rib 14'], sub=['天然关节面 + 打印销', 'natural facet + printed pin'],
       view=[0.7, 0.6, 0.6], dist=70, steps=_pin_steps(b14, 'rib 14', 'T14' if b14.get('host') is None else b14['host'])),
]
# ---------------------------------------------------------------- all-PLA girdle and jaw snaps
import pickle
PLI = pickle.load(open(SP + 'mount2/plocks_pla_s.pkl', 'rb')); PI = PLI['info']; PAX = PLI['pinaxis']
HJ = pickle.load(open(SP + 'mount2/tmj_hinge.pkl', 'rb')); HP = HJ['params']; HM = HJ['info']['mech_0.05']; HG = HJ['info']['gravity']
f1 = lambda x: '%.1f' % x
NOTES.update({
  'A1': ['蛋白石纹理、修正后不对称（ArchaeoceteAsym）复原头骨。两侧颞下颌关节上各有一根 Ø%.1f mm 的打印铰链销，落在开合轴上，用支架与头骨打成一体；关节窝周围为下颌的 C 形轴座让出了空间。J0 舌板粘在基枕骨下方。' % (2 * HP['RP']),
         'Opal-textured, corrected archaeocete-asymmetric retrodeformed skull. At each jaw joint a printed hinge pin (Ø%.1f mm) lies on the opening axis, held by brackets printed with the skull; the fossa is relieved round the mandible\'s C-ring. The J0 tongue is bonded under the basioccipital.' % (2 * HP['RP'])],
  'A2': ['两个 C 形轴座（外径 %.1f mm，宽 %.0f mm）与下颌髁一起打印，开口朝后上方。下颌从前下方按上两根铰链销“咔”一声卡住，之后可在 %+.0f° 到 %+.0f° 之间张合，并靠摩擦停在任意位置（每侧 %.1f N·mm，下颌重力矩每侧 %.1f N·mm）。另有 0.03 和 0.08 mm 两种握紧过盈的版本，按校准件选用。' % (2 * (HP['RP'] + HP['TW']), HP['BW'], HP['ROM'][0], HP['ROM'][1], HM['T'], HG['torque_max_Nmm'] / 2),
         'Two C-rings (%.1f mm across, %.0f mm wide) print with the condyles, opening backwards and up. The mandible snaps onto the two hinge pins from the front and below, then opens and closes between %+.0f° and %+.0f° and holds any position by friction (%.1f N·mm a side against %.1f N·mm of its own weight). Versions gripping by 0.03 and 0.08 mm are included; pick one with the coupon.' % (2 * (HP['RP'] + HP['TW']), HP['BW'], HP['ROM'][0], HP['ROM'][1], HM['T'], HG['torque_max_Nmm'] / 2)],
  'A3': ['v4：5 件保持化石原角度，由下颌带着开合：两根 Ø1.5 mm 打印销穿过茎突舌骨插进下颌支，四根 Ø1.2 mm 短销连到基舌骨。', 'v4: the five elements keep their fossil pose and open and close with the mandible: two 1.5 mm printed pins run through the stylohyals into the rami, four 1.2 mm pins join the set to the basihyal.'],
  'B2': [NOTES['B2'][0] + ' T2–T4 下方的肩带轭和 T5 下方的胸骨吊杆根座也与这一段一起打印。', NOTES['B2'][1] + ' The sling yoke under T2–T4 and the sternal rod root under T5 print with this segment too.'],
  'B6': ['胸骨节与胸肋共 15 件粘成一体。它挂在 T5 下方的打印吊杆（Ø2.0 mm，长 %s mm）上，而不压在肋尖上：杆根卡进与 B2 段一起打印的根座，杆端卡进与最后一节胸骨一起打印的套筒。' % f1(PI['ST']['length']),
         'Sternebrae and sternal ribs, 15 parts bonded as one. It hangs on a printed drop rod from T5 (Ø2.0 mm, %s mm) instead of on the rib tips: the rod root clicks into a root printed with segment B2, its tip into a sleeve printed with the last sternebra.' % f1(PI['ST']['length'])],
  'B7': ['鲸类没有锁骨，肩带代替它：两根打印杆（Ø2.4 mm，D 形截面，平放打印），根部 75° 倒钩卡进 T2–T4 下方与 B2 段一起打印的轭座后不再取出，从肋间伸到左右肩胛骨。',
         'Whales have no clavicle, so the sling stands in for it: two printed rods (Ø2.4 mm, D-section, printed flat) whose 75° root barbs click into the yoke printed with segment B2 under T2–T4 and stay; they leave between the ribs for the scapulae.'],
  'B8L': ['套筒和关节盂旁的卡销支架与肩胛骨一起打印。肩胛骨沿肩带杆滑上，杆端倒钩卡进套筒“咔”一声；手臂再沿原销轴推上卡销。',
          'The sleeve and the glenoid peg bracket print with the scapula. The scapula slides along the sling rod until the rod tip clicks into the sleeve; the arm then slides onto the peg along the old pin axis.'],
  'B9L': ['肱骨、桡骨、尺骨和前鳍粘成一体；卡销座与肱骨一起打印，沿原销轴推上肩胛骨旁的卡销（Ø2.0 mm，离关节 %s mm）。' % f1(PI['G_L']['offset']),
          'Humerus, radius, ulna and manus bonded; the peg socket prints with the humerus and slides along the old pin axis onto the peg beside the glenoid (Ø2.0 mm, %s mm from the joint).' % f1(PI['G_L']['offset'])],
  'C1': [NOTES['C1'][0].replace('骨盆轭粘在 L17 腹面', '骨盆轭与 L17 一起打印'), NOTES['C1'][1].replace('the pelvic yoke is bonded under L17', 'the pelvic yoke prints with L17')],
  'C4L': ['髋骨与后肢残件粘成一体；套筒与髋骨一起打印，沿打印吊杆（Ø1.8 mm）滑上，杆端倒钩卡进套筒。杆根卡进 L17 下方的骨盆轭。',
          'Innominate and hind-limb elements bonded; the sleeve prints with the innominate and slides onto the printed rod (Ø1.8 mm) until its tip clicks in. The rod root clicks into the pelvic yoke under L17.'],
})
NOTES['B8R'] = NOTES['B8L']; NOTES['C4R'] = NOTES['C4L']
NOTES['B9R'] = [NOTES['B9L'][0].replace(f1(PI['G_L']['offset']), f1(PI['G_R']['offset'])), NOTES['B9L'][1].replace(f1(PI['G_L']['offset']), f1(PI['G_R']['offset']))]
assert 'C1' in NOTES and '与 L17 一起打印' in NOTES['C1'][0]
# ---- v3 (ball-joint jaw, hinge spine joints, atlas snap, minimum walls, numbers)
_PIP_ZH = '每个关节是藏在椎体里的销叉铰链（编号见椎体上的凸起 M 号）：打印时拉开约 2.8 mm，关节内所有朝下的面都是 45° 斜面，不需要支撑。打印后沿脊柱推一下，枢轴锥面落座、摩擦片压上带面，之后矢状面 ±9° 任意角度靠摩擦停住。'
_PIP_EN = 'Every joint is a pin-and-clevis hinge hidden in the centra (raised M-numbers on the vertebrae): it prints about 2.8 mm apart, every face inside it that looks down slopes at 45 deg and needs no support. One push along the spine seats the pivot cone and the friction pads; each joint then holds any angle within +-9 deg sagittally.'
NOTES.update({
  'A1': ['蛋白石纹理、修正后不对称复原头骨。两侧颞下颌关节各有一个 Ø5.6 mm 打印球头（带沿开合轴的短轴和支架），与头骨打成一体；开合轴比原关节中心后移 2.0 mm、下移 1.0 mm，下颌可从咬合张到 75°。J0 舌板粘在基枕骨下方。v4：左右第一颗上门齿在扫描里是钝残桩，各按自己的牙轴补出圆锥牙尖（尖端 R0.5 mm，半锥角 21°，比残桩长 1.1 mm），闭口时离下颌 10 mm 以上；其余牙保持扫描原样。',
         'Opal-textured, corrected archaeocete-asymmetric retrodeformed skull. At each jaw joint a printed 5.6 mm ball (on stems along the opening axis and brackets) prints with the skull; the axis sits 2.0 mm behind and 1.0 mm below the old joint centre, so the jaw opens from occlusion to 75 deg. The J0 tongue is bonded under the basioccipital. v4: both first upper incisors are blunt stubs in the scan; each gets a conical cusp along its own axis (0.5 mm tip radius, 21 deg half-angle, 1.1 mm beyond the stub), more than 10 mm from the closed jaw; the other teeth stay as scanned.'],
  'A2': ['两个球面卡碗（壁厚 1.5 mm，宽 4 mm，包角约 194°）与下颌髁一起打印。下颌从前下方按上两个球头“咔”一声卡住，之后在 0–75° 张口内任意角度靠摩擦停住（每侧 %.1f N·mm，下颌重力矩最大 %.1f N·mm）。另有 0.03 和 0.08 mm 两种握紧版本。下颌前端尖突已按化石轮廓修圆。v4：两侧下颌支各有一个舌骨支撑销的盲孔。' % (TBI['mech_0.05']['T'], TBI['gravity']['torque_max_Nmm']),
         'Two spherical cups (1.5 mm wall, 4 mm wide, about 194 deg wrap) print with the condyles. The mandible snaps onto the two balls from the front and below and then holds any gape from 0 to 75 deg by friction (%.1f N mm a side against at most %.1f N mm of jaw weight). Versions gripping by 0.03 and 0.08 mm are included. The spur at the front of the symphysis is rounded to the fossil outline. v4: each ramus has a blind hole for a hyoid strut pin.' % (TBI['mech_0.05']['T'], TBI['gravity']['torque_max_Nmm'])],
  'A3': ['v4：舌骨 5 件保持化石原角度，由下颌带着开合：两根 Ø1.5 mm 打印销穿过左右茎突舌骨插进下颌支，四根 Ø1.2 mm 短销把茎突舌骨和甲状舌骨接到基舌骨上，插好后点胶。茎突舌骨上端分别缩短 0.9 和 2.3 mm，0–75° 全程离头骨和寰椎至少 0.35 mm。',
         'v4: the five hyoid elements keep their fossil pose and open and close with the mandible: a 1.5 mm printed pin runs through each stylohyal into the ramus, and four 1.2 mm pins join stylohyals and thyrohyals to the basihyal; glue once seated. The stylohyal tips are 0.9 and 2.3 mm shorter, so the set stays at least 0.35 mm from skull and atlas from occlusion to 75 deg.'],
  'A4': ['寰椎单独打印：两个带倒刺槽的盲孔对准 C2 上的两根开口倒刺销，按上即卡住。J0 鞍座粘在寰椎腹弓下，R 形卡扣从右侧插入。', 'The atlas prints on its own: its two blind holes with barb grooves click onto the two split pegs on C2. The J0 saddle is bonded under the ventral arch; the R-clip enters from the right.'],
  'B1': ['C2–C7 一次打印成刚性整件（融合盘，背面朝上）；C2 前端有两根开口倒刺销，藏在寰枢关节面里，寰椎（A4）按上去卡住。C4 神经棘顶上有吊环。C7|T1 用方形插榫连到胸段。', 'C2-C7 print as one rigid piece (fusion plugs, dorsal side up); two split barbed pegs on C2, hidden in the atlanto-axial facets, take the atlas (A4). The eyelet on the C4 spine carries the head and neck. C7|T1 joins the thorax with a square tongue.'],
  'B5': ['L1–L9 一体打印，8 个关节 M01–M08。' + _PIP_ZH, 'L1-L9 print in one piece with 8 joints, M01-M08. ' + _PIP_EN],
  'C1': ['L10–L17 一体打印，7 个关节 M09–M15。' + _PIP_ZH + ' 骨盆轭与 L17 一起打印。', 'L10-L17 print in one piece with 7 joints, M09-M15. ' + _PIP_EN + ' The pelvic yoke prints with L17.'],
  'C2': ['Ca1–Ca10 一体打印，9 个关节 M16–M24。' + _PIP_ZH + ' 脉弧单独打印后粘到各自尾椎下。', 'Ca1-Ca10 print in one piece with 9 joints, M16-M24. ' + _PIP_EN + ' The chevrons print loose and are glued under their caudals.'],
})
rngs = lambda ks, key: (lambda xs: f1(min(xs)) if f1(min(xs)) == f1(max(xs)) else f1(min(xs)) + '–' + f1(max(xs)))([PI[k][key] for k in ks])
PLA_DEMOS = {
  'TMJ': dict(id='TMJ', name=['颞下颌 下颌 | 头骨', 'TMJ mandible | skull'], sub=['阻尼铰链，可张合', 'damped hinge, opens and holds'],
       move=['A2'], dir=[-x for x in HP['snap_dir']], dist=9, clips=[], pulse=['TMJ_'], jaw=True, step3=3.2, focus=[[0, -70, 0], [120, -95, -45]],
       steps=[['卡上：下颌从前下方（与水平约 %.0f°）对准两根铰链销推上。销与头骨一起打印，C 形轴座与下颌髁一起打印，开口朝后上方。' % HP['GAMMA'],
               'Snap on: the mandible comes from the front and below (about %.0f° under the horizontal) onto the two hinge pins. The pins print with the skull, the C-rings with the condyles, opening backwards and up.' % HP['GAMMA']],
              ['卡扣：轴座两臂各让开约 %.2f mm，“咔”一声包住销；每侧推入约 %.0f N，取下约 %.0f N（应变 %.1f%%）。' % (0.1, HM['F_in'], HM['F_out'], HM['eps_snap']),
               'Snap: each ring\'s two arms give about 0.1 mm and close round the pin with a click; about %.0f N per side to push on, %.0f N to pull off (%.1f %% strain).' % (HM['F_in'], HM['F_out'], HM['eps_snap'])],
              ['开合：臂端的两个握紧垫以 0.05 mm 过盈压住销，摩擦力矩每侧 %.1f N·mm，大于下颌自重的 %.1f N·mm；下颌在 %+.0f° 到 %+.0f° 之间停在哪里都行（再闭合会咬上牙，再张开会碰到舌骨）。' % (HM['T'], HG['torque_max_Nmm'] / 2, HP['ROM'][0], HP['ROM'][1]),
               'Open and close: two grip pads near the arm tips press the pin with 0.05 mm interference, %.1f N·mm of friction per side against %.1f N·mm from the jaw\'s weight; it stays anywhere between %+.0f° and %+.0f° (further shut the teeth meet, further open it reaches the hyoid).' % (HM['T'], HG['torque_max_Nmm'] / 2, HP['ROM'][0], HP['ROM'][1])]]),
  'PS_L': dict(id='PS_L', name=['肩带 | 左肩胛骨', 'Sling | left scapula'], sub=['打印杆 Ø2.4 + 套筒', 'printed Ø2.4 rod + sleeve'],
       move=['B8L', 'B9L'], dir='PS_L', dist=16, clips=[], pulse=['ROD_PS_L', 'B8L_Scapula_Sleeve'], focus=['PS_L', [90, -95, -70]],
       steps=[['先把打印肩带杆的根部（75° 倒钩）按进 T2–T4 下方的轭座，轭座与 B2 段一起打印；“咔”一声后不再取出。然后肩胛骨（可连同手臂）沿杆向内滑。',
               'First the root of the printed sling rod (75° barb) is pressed into the yoke under T2–T4, which prints with segment B2; once it clicks it stays. The scapula, with or without the arm, then slides inward along the rod.'],
              ['卡扣：与肩胛骨一起打印的套筒套住杆端，杆端两瓣倒钩各向里让 0.2 mm（应变 %s%%）。' % f1(100 * PI['PS_L']['strain']),
               'Snap: the sleeve printed with the scapula covers the rod tip; the two barbed halves of the tip give 0.2 mm each (%s %% strain).' % f1(100 * PI['PS_L']['strain'])],
              ['到位：倒钩落进套筒环槽“咔”一声。推入约 %s N，直拔约 %s N。这根杆代替鲸类没有的锁骨。' % (f1(PI['PS_L']['F_in']), f1(PI['PS_L']['F_out'])),
               'Home: the barbs drop into the sleeve groove and click. About %s N in, %s N to pull off. The rod stands in for the clavicle whales do not have.' % (f1(PI['PS_L']['F_in']), f1(PI['PS_L']['F_out']))]]),
  'G_L': dict(id='G_L', name=['左手臂 | 肩胛骨', 'Left arm | scapula'], sub=['打印分瓣卡销 Ø2.0', 'printed split peg Ø2.0'],
       move=['B9L'], dir=PAX['G_L'], dist=14, clips=[], pulse=['PEG_G_L'], focus=['G_L', [95, -80, -60]],
       steps=[['滑动：手臂沿原销轴（相差 3°）推上关节盂旁的打印卡销，卡销和支架与肩胛骨一起打印，离关节 %s mm；卡销座与肱骨一起打印。' % f1(PI['G_L']['offset']),
               'Slide: the arm moves along the old pin axis (3° off) onto the printed peg beside the glenoid; peg and bracket print with the scapula, %s mm from the joint, the socket with the humerus.' % f1(PI['G_L']['offset'])],
              ['卡扣：卡销两瓣向里让 0.2 mm 通过座孔，推入约 %s N。' % f1(PI['G_L']['F_in']), 'Snap: the two halves of the peg give 0.2 mm through the socket bore; about %s N in.' % f1(PI['G_L']['F_in'])],
              ['到位：倒钩落进环槽“咔”一声，直拔约 %s N。先拆手臂，再沿肩带杆取下肩胛骨。' % f1(PI['G_L']['F_out']), 'Home: the barbs click into the groove; about %s N to pull off. Take the arm off first, then the scapula along its rod.' % f1(PI['G_L']['F_out'])]]),
  'ST': dict(id='ST', name=['胸骨组 | T5 吊杆', 'Sternal set | T5 rod'], sub=['打印杆 Ø2.0 + 套筒', 'printed Ø2.0 rod + sleeve'],
       move=['B6'], dir='ST', dist=18, clips=[], pulse=['ROD_ST', 'B6_Sternum_Sleeve'], focus=[[0, 28, -32], [190, -110, -40]],
       steps=[['打印吊杆（Ø2.0 mm，长 %s mm）的根部按进 T5 下方的根座（与 B2 段一起打印）。胸骨组沿杆向上滑。' % f1(PI['ST']['length']),
               'The root of the printed drop rod (Ø2.0 mm, %s mm long) is pressed into the root block under T5, printed with segment B2. The sternal set slides up the rod.' % f1(PI['ST']['length'])],
              ['卡扣：与最后一节胸骨一起打印的套筒套住杆端，两瓣倒钩各让 0.2 mm。', 'Snap: the sleeve printed with the last sternebra covers the rod tip; each barbed half gives 0.2 mm.'],
              ['到位：倒钩落进环槽“咔”一声（推入约 %s N，拔出约 %s N）。6 g 胸骨不再压在肋尖上。' % (f1(PI['ST']['F_in']), f1(PI['ST']['F_out'])),
               'Home: the barbs click into the groove (about %s N in, %s N out). The 6 g sternum no longer hangs on the rib tips.' % (f1(PI['ST']['F_in']), f1(PI['ST']['F_out']))]]),
  'PV_L': dict(id='PV_L', name=['左骨盆后肢 | L17', 'Left pelvic limb | L17'], sub=['打印杆 Ø1.8 + 套筒', 'printed Ø1.8 rod + sleeve'],
       move=['C4L'], dir='PV_L', dist=12, clips=[], pulse=['ROD_PV_L', 'C4L_Innominate_Sleeve'], focus=['PV_L', [80, -55, -45]],
       steps=[['打印吊杆（Ø1.8 mm）的根部按进 L17 下方的骨盆轭（与 C1 段一起打印）。', 'The root of the printed rod (Ø1.8 mm) is pressed into the pelvic yoke under L17, printed with segment C1.'],
              ['滑动：与髋骨一起打印的套筒沿杆滑上。', 'Slide: the sleeve printed with the innominate slides up the rod.'],
              ['卡扣：倒钩落进环槽“咔”一声（推入约 %s N，拔出约 %s N）。这一侧后肢只有 0.5 g。' % (f1(PI['PV_L']['F_in']), f1(PI['PV_L']['F_out'])),
               'Snap: the barbs click into the groove (about %s N in, %s N out). This limb weighs 0.5 g.' % (f1(PI['PV_L']['F_in']), f1(PI['PV_L']['F_out']))]]),
}
DEMOS = [PLA_DEMOS.get(d['id'], d) for d in DEMOS]
LEDE_PLA_ZH = '三大段拆成 20 个打印分块；头骨、下颌（连同它带着的舌骨）、肩胛骨、手臂、肩带、胸骨和骨盆后肢都能单独取下。整副骨架不用金属：脊柱各段一次打印成整件，腰椎和尾椎的关节一体打印、可动、带阻尼，颈胸段整体刚性；肋骨坐在自己的天然关节面上，靠藏在缝里的打印短销定位；肩带、胸骨和骨盆的钢丝换成两端带分瓣倒钩的打印杆，手臂沿原销轴推上打印卡销；下颌用两个打印球铰卡在头骨上，可以张合（左栏“下颌开合”），舌骨保持化石原角度跟着下颌动。所有网格都按原始精度显示，没有合并或删减顶点（载入时会多花一点时间）。选中分块可直接下载 Bambu 打印用 STL，也可在视图里拖开。'
LEDE_PLA_EN = 'The three transport modules split into 20 print blocks; skull, mandible (with the hyoid it carries), scapulae, arms, the shoulder sling, sternum and pelvic limbs all come off on their own. The whole skeleton is metal-free: each spine segment prints in one go, the lumbar and caudal joints printed in place, movable and damped, neck and thorax rigid; every rib sits on its natural facet, located by a printed pin hidden in the gap; the wires of the sling, sternum and pelvis become printed rods with split barbs at both ends, the arms slide onto printed pegs along the old pin axes, and the mandible snaps onto two printed ball joints and opens (the Jaw slider), the hyoid following it in its fossil pose. Every mesh is shown at full precision, no vertex merged or dropped (it takes a little longer to load). Select a block to download its Bambu print STL or drag it out in the view.'

MODE = sys.argv[2] if len(sys.argv) > 2 else 'artifact'
import zlib, base64, os
OUTDIR = os.path.dirname(sys.argv[1]) + '/' if len(sys.argv) > 1 else SP + 'mount2/viewer/'
SAVE_IMPL = {
  'artifact': """const SAVE = { zipOnly: true,
  ready: Promise.resolve(null),
  async save(name, blob) { const d = await this.ready; if (!d) throw { code: 'unavailable' }; return d.save({ filename: name, data: blob }); } };""",
  'repo': """const SAVE = { zipOnly: false, ready: Promise.resolve(true),
  async save(name, blob) {
    const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 15000); return { status: 'saved' };
  } };"""}
REPO_SAVE = SAVE_IMPL['repo']


def deflate_json(raw):
    c = zlib.compressobj(9, zlib.DEFLATED, -15); z = c.compress(raw) + c.flush()
    return json.dumps(dict(v=1, z='deflate-raw', n=len(raw), b64=base64.b64encode(z).decode()))


def wrap_app(code, name):
    """IIFE app -> function name(__DATA); language survives a version switch; SAVE comes from the page."""
    code = code.strip()
    assert code.startswith('(function () {') and code.endswith('})();'), name
    code = 'function ' + name + '(__DATA) {' + code[len('(function () {'):-len('})();')] + '}'
    assert code.count("const DATA = JSON.parse(document.getElementById('data').textContent);") == 1
    code = code.replace("const DATA = JSON.parse(document.getElementById('data').textContent);", 'const DATA = __DATA;')
    assert code.count("let LANG = 'zh';") == 1
    code = code.replace("let LANG = 'zh';", "let LANG = window.__cynLang || 'zh';")
    code = code.replace("function setLang(l) {\n  LANG = l;", "function setLang(l) {\n  LANG = l; window.__cynLang = l;")
    for v in (REPO_SAVE, SAVE_IMPL['artifact'], '/*SAVE_IMPL*/'): code = code.replace(v, '')
    assert 'const SAVE =' not in code, name
    return code


# ---------------------------------------------------------------- PLA (default) version
app = app.replace('/*NOTES*/', json.dumps(NOTES, ensure_ascii=False)).replace('/*DEMOS*/', json.dumps(DEMOS, ensure_ascii=False))
APP_PLA = wrap_app(app, 'APP_PLA')
import geo_codec as GC, pickle as _pk, shutil as _sh
if MODE == 'artifact':                   # the artifact host serves no raw binary: parts go as deflated base64 JSON
    jd = SP + 'mount2/viewer_art_parts/'; _sh.rmtree(jd, ignore_errors=True); os.makedirs(jd, exist_ok=True)
    for bid, d in data['meta']['dl'].items():
        open(jd + bid + '.json', 'w').write(deflate_json(open(SP + 'mount2/viewer/' + d['file'], 'rb').read())); d['file'] = 'parts/%s.json' % bid
else:                                    # repository: the same files deflated, as raw binary
    jd = SP + 'mount2/viewer_repo_parts/'; _sh.rmtree(jd, ignore_errors=True); os.makedirs(jd, exist_ok=True)
    for bid, d in data['meta']['dl'].items():
        open(jd + bid + '.bin', 'wb').write(GC.deflate_raw(open(SP + 'mount2/viewer/' + d['file'], 'rb').read())); d['file'] = 'parts/%s.bin' % bid; d['z'] = 'deflate-raw'
# ---------------------------------------------------------------- full-precision display meshes, one file per block
EXT = _pk.load(open(SP + 'mount2/viewer_ext.pkl', 'rb'))
_grp = {}
for kind in ('geom', 'parts', 'ribs'):
    for k, e in data[kind].items():
        if 'ext' not in e: continue
        b = k if kind == 'geom' else (e.get('blk') or 'misc'); _grp.setdefault(b, []).append(e['ext'])
gd = SP + 'mount2/' + ('viewer_art_geo/' if MODE == 'artifact' else 'viewer_repo_geo/'); _sh.rmtree(gd, ignore_errors=True); os.makedirs(gd, exist_ok=True)
GEO = []
for b, keys in sorted(_grp.items()):
    hdr, body = GC.encode([(k, EXT[k][0], EXT[k][1], None) for k in keys]); raw = GC.blob(b'CYG2', dict(v=2, q=GC.QUANT, block=b, entries=hdr), body)
    z = GC.deflate_raw(raw)
    if MODE == 'artifact': open(gd + b + '.json', 'w').write(GC.json_wrap(z, len(raw))); GEO.append(dict(file='geo/%s.json' % b, bytes=len(z)))
    else: open(gd + b + '.bin', 'wb').write(z); GEO.append(dict(file='geo/%s.bin' % b, bytes=len(z), z='deflate-raw'))
data['meta']['geo'] = GEO
print('full-precision geometry %d files, %.1f MB deflated, %d triangles' % (len(GEO), sum(g['bytes'] for g in GEO) / 1e6, sum(len(v[1]) for v in EXT.values())))

# ---------------------------------------------------------------- metal-supported version (first release), from the published page
mh = open(SP + 'metal/index_repo.html').read()
mi = mh.index('<script id="data" type="application/json">') + len('<script id="data" type="application/json">'); mj = mh.index('</script>', mi)
mdata = json.loads(mh[mi:mj])
APP_METAL = wrap_app(mh[mh.rindex('<script>') + len('<script>'):mh.rindex('</script>')], 'APP_METAL')
md = SP + ('mount2/viewer_art_metal/' if MODE == 'artifact' else 'mount2/viewer_repo_metal/'); os.makedirs(md + 'parts', exist_ok=True)
for bid, d in mdata['meta']['dl'].items():
    raw = open(SP + 'metal/' + bid + '.bin', 'rb').read()
    if MODE == 'artifact': open(md + 'parts/' + bid + '.json', 'w').write(deflate_json(raw)); d['file'] = 'metal/parts/%s.json' % bid
    else: open(md + 'parts/' + bid + '.bin', 'wb').write(raw); d['file'] = 'metal/parts/%s.bin' % bid
open(md + 'data.json', 'w').write(json.dumps(mdata, separators=(',', ':')))
print('metal data %.2f MB' % (os.path.getsize(md + 'data.json') / 1e6))

VTXT = {
  'pla': {'h1': ['<i>Cynthiacetus</i><br>全 PLA 打印卡扣版', '<i>Cynthiacetus</i>, all-PLA snap-fit build'],
          'lede': [LEDE_PLA_ZH, LEDE_PLA_EN],
          'L-disc': ['融合盘', 'Fusion plugs'], 'L-hw': ['打印卡杆（肩带、胸骨、骨盆）', 'Printed rods (sling, sternum, pelvis)'], 'L-bore': None,
          'h-demo': ['卡扣装配演示', 'Snap assembly demonstrations'], 'h-ribs': ['椎间关节与肋骨藏销 · 计算', 'Vertebral joints and hidden rib pins · numbers'],
          'title': 'Cynthiacetus Block Atlas'},
  'metal': {'h1': ['<i>Cynthiacetus</i><br>分块打印与双滑锁', '<i>Cynthiacetus</i> print blocks and double-slide locks'], 'lede': ['三大段拆成 20 个打印分块；头骨、下颌、肩胛骨、手臂、肩带、胸骨和骨盆后肢都能单独取下。每个可拆接口都用“双滑锁”：先沿一个方向滑入承重，再用横向滑入的卡扣锁住。椎骨之间是按端面翻模的椎间盘，肋骨用 A/B 两型弹簧夹。选中分块可直接下载打印 STL，也可在视图里拖开。', 'The three transport modules split into 20 print blocks; skull, mandible, scapulae, arms, the shoulder sling, sternum and pelvic limbs all come off on their own. Every removable joint is a double-slide lock: one slide carries the load, a second slide across it locks it, and a snap keeps the second slide in. Vertebrae sit on discs cast from their end faces; ribs ride on type A and B spring clips. Select a block to download its print STL or drag it out in the view.'],
            'L-disc': ['椎间盘', 'Discs'], 'L-hw': ['钢丝·销·弹簧', 'Wire, pins, springs'], 'L-bore': ['钻孔·芯孔', 'Drill and core holes'],
            'h-demo': ['双滑锁演示', 'Lock demonstrations'], 'h-ribs': ['椎间连接与肋夹 · 计算', 'Vertebral joints and rib clips · numbers'],
            'title': 'Cynthiacetus Block Atlas'}}
BOOT = r"""
(function () {
'use strict';
const VTXT = /*VTXT*/;
const _ael = EventTarget.prototype.addEventListener;
let CUR = null;                                   // listeners, frames and observers of the running version
EventTarget.prototype.addEventListener = function (t, f, o) {
  if (CUR && t !== 'message' && t !== 'messageerror' && !(o && typeof o === 'object' && o.signal)) {
    o = (o && typeof o === 'object') ? Object.assign({}, o, { signal: CUR.ac.signal }) : { capture: !!o, signal: CUR.ac.signal };
  }
  return _ael.call(this, t, f, o);
};
const _raf = window.requestAnimationFrame.bind(window);
window.requestAnimationFrame = function (cb) { const c = CUR; return _raf(function (t) { if (c && c.ac.signal.aborted) return; cb(t); }); };
if (window.ResizeObserver) { const RO = window.ResizeObserver; window.ResizeObserver = class extends RO { constructor(cb) { super(cb); if (CUR) CUR.ros.push(this); } }; }
let PLA_DATA = null;
async function inflateBytes(u) {
  if (typeof DecompressionStream === 'undefined') throw new Error(window.__cynLang === 'en' ? 'this browser cannot unpack the meshes' : '这个浏览器不能解压网格数据');
  return new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer();
}
async function plaData() {
  if (!PLA_DATA) PLA_DATA = JSON.parse(document.getElementById('data').textContent);
  const G = PLA_DATA.meta.geo;
  if (G && !PLA_DATA.__geo) {                                      // full-precision meshes: fetched, inflated, differences added up
    const ld = document.getElementById('loading'); const tot = G.reduce((a, g) => a + g.bytes, 0); let got = 0;
    const show = () => { ld.textContent = (window.__cynLang === 'en' ? 'loading the meshes at full precision… ' : '正在载入全精度网格… ') + Math.round(100 * got / tot) + '%'; };
    show();
    const byExt = {};
    ['geom', 'parts', 'ribs'].forEach((k) => { const o = PLA_DATA[k] || {}; for (const id in o) if (o[id].ext) byExt[o[id].ext] = o[id]; });
    await Promise.all(G.map(async (g) => {
      const r = await fetch(g.file); if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + g.file);
      let u;
      if (/\.json$/.test(g.file)) { const j = await r.json(); const s = atob(j.b64); u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); }
      else u = new Uint8Array(await r.arrayBuffer());
      const buf = await inflateBytes(u); const dv = new DataView(buf);
      const hl = dv.getUint32(8, true); const h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 12, hl))); const base = 12 + hl;
      h.entries.forEach((e) => {
        const d = new Int32Array(buf, base + e.p, e.nv * 3); const P = new Float32Array(e.nv * 3); let x = 0, y = 0, z = 0;
        for (let i = 0; i < e.nv * 3; i += 3) { x += d[i]; y += d[i + 1]; z += d[i + 2]; P[i] = x * 1e-4; P[i + 1] = y * 1e-4; P[i + 2] = z * 1e-4; }
        const q = new Int32Array(buf, base + e.i, e.nt * 3); const I = new Uint32Array(e.nt * 3); let s = 0;
        for (let i = 0; i < e.nt * 3; i++) { s += q[i]; I[i] = s; }
        const t = byExt[e.id]; if (t) { t.P = P; t.I = I; t.i32 = true; }
      });
      got += g.bytes; show();
    }));
    PLA_DATA.__geo = true;
  }
  return PLA_DATA;
}
let METAL_DATA = null;
async function metalData() {
  if (METAL_DATA) return METAL_DATA;
  const r = await fetch('metal/data.json'); if (!r.ok) throw new Error('HTTP ' + r.status);
  METAL_DATA = await r.json(); return METAL_DATA;
}
const VERS = { pla: { app: APP_PLA, data: plaData }, metal: { app: APP_METAL, data: metalData } };
function setTexts(v) {
  const t = VTXT[v], q = (s) => document.querySelector(s);
  const set = (el, p) => { if (!el) return; if (!p) { el.closest('label') ? (el.closest('label').hidden = true) : (el.hidden = true); return; } el.setAttribute('data-zh', p[0]); el.setAttribute('data-en', p[1]); const lb = el.closest('label'); if (lb) lb.hidden = false; };
  set(q('#rail h1'), t.h1); set(q('#rail .lede'), t.lede); set(q('#h-demo'), t['h-demo']); set(q('#h-ribs'), t['h-ribs']);
  ['L-disc', 'L-hw', 'L-bore'].forEach((k) => { const inp = document.getElementById(k); const sp = inp && inp.parentElement.querySelector('span[data-zh]'); if (!t[k]) { inp.parentElement.hidden = true; } else { inp.parentElement.hidden = false; sp.setAttribute('data-zh', t[k][0]); sp.setAttribute('data-en', t[k][1]); } });
  document.querySelectorAll('#ver button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.ver === v));
  { const jr = document.getElementById('jawrow'); if (jr) jr.hidden = (v !== 'pla'); }
  const n = document.getElementById('vernote'); if (n) { n.setAttribute('data-zh', n.dataset['zh' + v]); n.setAttribute('data-en', n.dataset['en' + v]); }
}
function teardown() {
  if (!CUR) return;
  CUR.ac.abort(); CUR.ros.forEach((r) => { try { r.disconnect(); } catch (e) {} });
  const old = document.getElementById('stage'); const fresh = old.cloneNode(false); old.replaceWith(fresh);
  try { const g = old.getContext('webgl') || old.getContext('experimental-webgl'); const x = g && g.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); } catch (e) {}
  ['card', 'tip'].forEach((id) => { const e = document.getElementById(id); if (e) e.hidden = true; });
  CUR = null;
}
let BUSY = false, NOW = null;
async function boot(v) {
  if (BUSY || v === NOW) return; BUSY = true;
  const ld = document.getElementById('loading');
  teardown(); setTexts(v);
  document.querySelectorAll('[data-zh]').forEach((el) => { el.innerHTML = el.getAttribute('data-' + (window.__cynLang || 'zh')); });
  ld.hidden = false; ld.textContent = (window.__cynLang === 'en') ? 'loading 3D…' : '正在载入三维模型…';
  let d;
  try { d = await VERS[v].data(); }
  catch (e) { ld.textContent = (window.__cynLang === 'en' ? 'Could not load this version: ' : '这个版本载入失败：') + e.message; BUSY = false; if (NOW) { const back = NOW; NOW = null; boot(back); } return; }
  CUR = { ac: new AbortController(), ros: [], v };
  try { VERS[v].app(d); } catch (e) { console.error(e); ld.hidden = false; ld.textContent = String(e && e.message || e); }
  NOW = v; BUSY = false; window.__ver = { now: () => NOW, set: boot };
}
document.querySelectorAll('#ver button').forEach((b) => _ael.call(b, 'click', () => boot(b.dataset.ver)));
try { const l = localStorage.getItem('cyn-lang'); if (l === 'en' || l === 'zh') window.__cynLang = l; } catch (e) {}
boot('pla');
})();
"""
BOOT = BOOT.replace('/*VTXT*/', json.dumps(VTXT, ensure_ascii=False))
VERSW = ('<div class="seg" role="group" aria-label="Version" id="ver" style="margin-top:12px">'
         '<button data-ver="pla" aria-pressed="true" data-zh="全 PLA 卡扣版（默认）" data-en="All-PLA snaps (default)"></button>'
         '<button data-ver="metal" aria-pressed="false" data-zh="金属支撑版（第 1 版）" data-en="Metal-supported (first release)"></button></div>'
         '<p class="note" id="vernote" style="margin:6px 0 0" data-zh="" data-en="" '
         'data-zhpla="不用任何金属：脊柱一体打印可动；肋骨坐在天然关节面上、靠藏起来的打印短销定位；肩带、胸骨、骨盆和手臂用打印卡扣；下颌（带着舌骨）在两个打印球铰上张合。网格均为原始精度。" '
         'data-enpla="No metal at all: the spine prints in place and moves; ribs sit on their natural facets on hidden pins, sling, sternum, pelvis and arms use printed snaps, the jaw (carrying the hyoid) opens on ball joints. All meshes at full precision." '
         'data-zhmetal="第 1 版（存档）：2 mm 钢芯和镍钛芯、按端面翻模的椎间盘、钢丝和钢销，接口用镍钛 R 形卡扣锁住。这一版保留当时发布的简化预览网格。" '
         'data-enmetal="First release (archived): 2 mm steel and NiTi cores, discs cast from the centrum faces, steel wires and pins, joints locked by NiTi R-clips. It keeps the simplified preview meshes it was published with."></p>')
tpl2 = tpl.replace('</header>', VERSW + '\n    </header>', 1)
assert VERSW in tpl2
if MODE == 'repo':                       # the page published before this viewer stays one click away, byte for byte
    OLDPAGE = ('<p class="note" style="margin:6px 0 0"><a href="skeleton-atlas/" data-zh="网站原来的骨架图谱（原样保留）" '
               'data-en="The skeleton atlas this site showed before (kept as it was)">网站原来的骨架图谱（原样保留）</a></p>')
    tpl2 = tpl2.replace(VERSW, VERSW + OLDPAGE, 1)
html = tpl2.replace('/*DATA*/', json.dumps(data, separators=(',', ':'))) + '<script>\n' + SAVE_IMPL[MODE] + '\n' + APP_PLA + '\n' + APP_METAL + '\n' + BOOT + '</script>\n'
_W = (bytes([99, 108, 97, 117, 100, 101]).decode(), bytes([97, 110, 116, 104, 114, 111, 112, 105, 99]).decode())
assert not any(w in html.lower() for w in _W), 'platform word in the page'
if MODE == 'repo':
    html = ('<!doctype html>\n<html lang="zh-CN">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n'
            '<meta name="vrontiki-cynth" content="mount-viewer">\n</head>\n<body>\n'
            + html + '</body>\n</html>\n')
out = sys.argv[1] if len(sys.argv) > 1 else SP + 'mount2/viewer/index.html'
os.makedirs(os.path.dirname(out), exist_ok=True)
open(out, 'w').write(html)
print(out, '%.2f MB' % (len(html.encode()) / 1e6))
