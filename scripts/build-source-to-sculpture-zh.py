#!/usr/bin/env python3
"""Typeset the Chinese Source to Sculpture brochure from the supplied source assets.

Usage: python scripts/build-source-to-sculpture-zh.py --assets SOURCE/assets
       --english Source_to_Sculpture_Astraeus_Krystallisia_EN.pdf --root .
Dependencies: PyMuPDF, Pillow, fontTools, reportlab; installed Noto Serif CJK SC.
Photographs are placed without geometric deformation or generated replacements.
"""
from pathlib import Path
import argparse, io, json, hashlib, tempfile, re, unicodedata
import fitz
from PIL import Image
from fontTools.ttLib import TTFont
from fontTools import subset
from reportlab.graphics import renderPDF
from reportlab.graphics.shapes import Drawing
from reportlab.graphics.barcode.qr import QrCodeWidget

MM=72/25.4
W,H=612,792
IVORY=(242/255,236/255,224/255)
SOFT=(198/255,196/255,199/255)
GOLD=(185/255,168/255,135/255)
RULE=(91/255,81/255,66/255)
ARTIST='Astraeus Krystallisia'
PORTFOLIO='https://liveorca.com/'

def digest(path): return hashlib.sha256(path.read_bytes()).hexdigest()

def build(assets, english, root):
    art=root/'assets/source-to-sculpture';art.mkdir(parents=True,exist_ok=True)
    publication=root/'publications/source-to-sculpture';publication.mkdir(parents=True,exist_ok=True)
    temp=Path(tempfile.mkdtemp(prefix='source-to-sculpture-'))
    cjk_ttc=Path('/usr/share/fonts/opentype/noto/NotoSerifCJK-Regular.ttc')
    if not cjk_ttc.exists():raise FileNotFoundError('Install Noto Serif CJK SC, then set the font path in this script.')
    cjk=temp/'NotoSerifCJKSC.otf'
    font=TTFont(cjk_ttc,fontNumber=2)
    # CFF CID fonts require retained glyph IDs when subsetting for PDF embedding.
    subsetter=subset.Subsetter(options=subset.Options(retain_gids=True))
    subsetter.populate(text=Path(__file__).read_text()+'0123456789')
    subsetter.subset(font)
    font.save(cjk)
    font.close()
    fonts={'cjk':cjk,'roman':assets/'fonts/P052-Roman.otf','italic':assets/'fonts/P052-Italic.otf'}
    doc=fitz.open();placements=[];source_images={};text_checks=[]
    def page():
        p=doc.new_page(width=W,height=H);p.draw_rect(p.rect,fill=(0,0,0),color=None)
        for name,path in fonts.items():p.insert_font(fontname=name,fontfile=str(path))
        return p
    def line(p,y,x0=18,x1=197.9):p.draw_line((x0*MM,y*MM),(x1*MM,y*MM),color=RULE,width=.45)
    def text(p,x,y,w,size,leading,txt,color=SOFT,font='cjk',h=None):
        if h is None:h=(len(txt.splitlines())+4)*leading/MM
        r=fitz.Rect(x*MM,y*MM,(x+w)*MM,(y+h)*MM)
        result=p.insert_textbox(r,txt,fontname=font,fontsize=size,lineheight=leading/size,color=color)
        if result<0:raise ValueError(f'Text does not fit: {txt[:55]} ({result:.2f})')
        text_checks.append({'page':p.number+1,'text':txt,'rect':list(r),'spare_pt':round(result,2)})
    def photo(p,x,y,w,name,height=None,centre=False):
        path=assets/name;im=Image.open(path).convert('RGB')
        source_images[name]={'sha256':digest(path),'size':list(im.size)}
        if height is None:height=w*im.height/im.width
        # Match the original print edition's 300 dpi delivery resolution. Only
        # uniform downsampling and JPEG encoding are applied; no crop or recolour.
        im.thumbnail((round(w/25.4*300),round(height/25.4*300)),Image.Resampling.LANCZOS)
        b=io.BytesIO();im.save(b,format='JPEG',quality=94,subsampling=0,optimize=True)
        rect=fitz.Rect((x-w/2 if centre else x)*MM,y*MM,(x+w/2 if centre else x+w)*MM,(y+height)*MM)
        dest=p.insert_image(rect,stream=b.getvalue(),keep_proportion=True)
        placements.append({'page':p.number+1,'asset':name,'box':list(rect),'keep_proportion':True})
    def header(p,num,footer):
        text(p,18,16,146,8,10,'VRONTIKI SYNAISTHESMA / 化石研究',GOLD,h=7)
        text(p,175,16,24,8.2,10,f'{num:02d} / 04',GOLD,font='roman',h=7)
        line(p,27)
        text(p,18,272,180,7.4,9,ARTIST+' / 纽约 / '+footer,SOFT,h=6)
    p=page()
    photo(p,87,43,118,'Megalodon_Front_Cosmic_BlueViolet.png')
    text(p,18,18,180,10.3,12,'VRONTIKI SYNAISTHESMA',GOLD,font='roman',h=8)
    line(p,30)
    text(p,18,36,180,8,10,'化石研究 / 手工上色作品',SOFT,h=7)
    text(p,18,61,94,35,40,'从标本\n到雕塑。',IVORY,h=35)
    text(p,18,104,79,13,17.7,'原始解剖。\n计算工艺。\n手工赋色。',SOFT,h=27)
    text(p,18,146,76,18,22,ARTIST,IVORY,font='italic',h=10)
    text(p,18,158,76,11.1,14.6,'纽约大学',GOLD,h=8)
    text(p,18,167,76,10.4,14.2,'数学与计算机科学\n本科生',SOFT,h=13)
    text(p,18,191,76,8.7,11.5,'以标本为依据的建模、实体复现，\n逐件完成手工表面处理。',SOFT,h=16)
    line(p,218)
    text(p,18,225,131,17,21,'Otodus megalodon',IVORY,font='italic',h=11)
    text(p,18,237,131,10.7,14.2,'10 厘米复刻作品，逐件手工上色，\n呈现蓝、青与紫色珠光效果。',SOFT,h=16)
    text(p,160,225,38,28,32,'$129',IVORY,font='roman',h=14)
    text(p,160,241,38,8,10.5,'美元\n艺术家零售价',GOLD,h=12)
    text(p,18,260,180,9.1,12.2,'原始标本 → 微米 CT → 三维复刻 → 手工上色',GOLD,h=8)
    text(p,18,272,180,7.4,9,'纽约 / 艺术与研究作品集 / 中文版',SOFT,h=6)

    p=page();header(p,2,'从标本到雕塑')
    text(p,18,37,180,28,32,'以标本为起点。',IVORY,h=15)
    text(p,18,53,180,10.9,14.5,'从艺术家自藏化石到逐件手工上色作品的一条连续路径。',SOFT,h=13)
    p.draw_line((22*MM,79*MM),(22*MM,237*MM),color=RULE,width=.45)
    stages=[
      (73,85,'原始标本','以我收藏的巨齿鲨（Otodus megalodon）牙齿为起点。牙冠边缘的既有缺损、牙根轮廓与表面特征，共同指导数字重建。'),
      (117,129,'微米 CT 与重建','将断层图像分割为体数据。Marching Cubes 提取表面；拓扑修复与受控平滑为几何模型做好准备。'),
      (161,173,'从数字模型到三维复刻','将模型缩放至 10 厘米，检查可打印表面并通过切片软件准备。逐层制造将数字几何转为实体复刻件。'),
      (205,217,'手工赋色','表面处理后，手工涂施珠光丙烯颜料。蓝与青的高光沿牙冠展开；紫色为牙根纹理增加层次。')]
    for n,(ty,by,title,body) in enumerate(stages,1):
        ny=[77,121,165,209][n-1]
        p.draw_rect(fitz.Rect(17*MM,(ny-3)*MM,28*MM,(ny+6)*MM),fill=(0,0,0),color=None)
        text(p,18,ny,10,9.7,12,f'{n:02d}',GOLD,font='roman',h=8)
        text(p,31,ty,86,14.1,17,title,IVORY,h=10)
        text(p,31,by,83,10.5,14.3,body,SOFT,h=32)
    photo(p,125,74,33,'original_specimen.jpeg');photo(p,165,74,33,'ct_buccolingual.jpeg')
    text(p,125,121,33,7.9,10.4,'原始化石。\n艺术家自藏。',h=13)
    text(p,165,121,33,7.9,10.4,'代表性\n微米 CT 切面。',h=13)
    photo(p,125,151,33,'tooth_geometry.jpg');photo(p,165,151,33,'tooth_visualization.jpg')
    text(p,125,197,33,7.9,10.4,'数字几何。\n依据标本的形态。',h=14)
    text(p,165,197,33,7.9,10.4,'科学可视化。\n伪彩显示。',h=14)
    text(p,125,221,73,7.9,10.7,'此配色用于可视化研究，\n此处未赋予定量色标。',h=17)
    line(p,248)
    text(p,18,252,180,8.8,11.9,'研究分支\n重建几何 → 四面体网格 → 有限元分析。',GOLD,h=15)

    p=page();header(p,3,'相关作品')
    text(p,18,36,180,28,32,'珠光中的解剖形态。',IVORY,h=15)
    text(p,18,51,180,10.6,14,'秘鲁辛西娅鲸（Cynthiacetus peruvianus）：同一件头骨与下颌作品的两个视角。',h=11)
    photo(p,107.95,62,179.9,'whale_01_cosmic_plate.png',height=93,centre=True)
    text(p,18,158,180,8.5,11.2,'视角 01。蓝、青与紫色的表面配色沿颅骨轮廓、齿列与下颌展开。',h=10)
    photo(p,107.95,171,179.9,'whale_02_cosmic_plate.png',height=84,centre=True)
    text(p,18,258,180,8,10.6,'视角 02。打印准备与手工上色：Astraeus Krystallisia。解剖来源：C. peruvianus，MNHN.F.PRU10，巴黎法国国家自然历史博物馆（Muséum national d’Histoire naturelle）；馆藏表面扫描模型。',h=12)

    p=page();header(p,4,'创作者与研究')
    text(p,18,37,180,28,32,'艺术实践\n与研究。',IVORY,h=28)
    text(p,18,70,116,8,10,ARTIST+' / 纽约大学',GOLD,h=7)
    text(p,18,79,116,11.2,14.8,'数学与计算机科学本科生',IVORY,h=9)
    text(p,18,92,116,10.5,14.3,'我将数值方法、数字几何与古生物力学相联系，从化石标本建立模型，将部分几何形态转化为实体复刻件，并为此处展示的作品逐件完成手工表面处理。',h=25)
    photo(p,144,76,53.9,'Megalodon_Reverse_Cosmic_BlueViolet.png')
    text(p,144,151,53.9,8,10.7,'10 厘米牙齿作品的背面。\n正反两面均逐件手工完成。',h=21)
    line(p,120,18,134)
    text(p,18,127,116,8,10,'01 / DURF 研究',GOLD,h=7)
    text(p,18,136,116,14,17,'微米 CT 与牙齿生物力学',IVORY,h=10)
    text(p,18,147,116,10.4,14.1,'巨齿鲨单颗牙齿研究：分割、表面修复、四面体网格划分与有限元应力分析。在给定载荷和材料假设下，考察几何形态如何造成应力集中。',h=25)
    text(p,18,177,116,8.2,11,'牙齿项目指导教师：Leslie Greengard。\nDURF：纽约大学本科生研究基金。',h=15)
    text(p,18,196,116,8,10,'02 / 持续开展的研究方向',GOLD,h=7)
    text(p,18,205,116,14,17,'几何、拓扑与结构设计',IVORY,h=10)
    text(p,18,216,116,10.4,14.1,'研究兴趣将偏微分方程（PDE）建模、持久同调及拓扑优化，与化石骨组织的内部结构和复杂生物形态的制作相联系。',h=25)
    line(p,180,144,197.9)
    text(p,144,187,53.9,8,10,'探索作品',GOLD,h=8)
    text(p,144,198,53.9,8.4,11.4,'在艺术家的作品网站查阅研究报告、数字模型与项目文档。',h=20)
    qr=QrCodeWidget(PORTFOLIO)
    bounds=qr.getBounds();qrd=Drawing(22*MM,22*MM,transform=[22*MM/(bounds[2]-bounds[0]),0,0,22*MM/(bounds[3]-bounds[1]),0,0]);qrd.add(qr)
    qr_pdf=fitz.open(stream=renderPDF.drawToString(qrd),filetype='pdf')
    p.draw_rect(fitz.Rect(144*MM,221*MM,170*MM,247*MM),color=None,fill=IVORY)
    p.show_pdf_page(fitz.Rect(146*MM,223*MM,168*MM,245*MM),qr_pdf,0)
    p.insert_link({'kind':fitz.LINK_URI,'from':fitz.Rect(144*MM,221*MM,170*MM,247*MM),'uri':PORTFOLIO})
    line(p,247,18,134)
    text(p,18,251,180,9,11.6,'liveorca.com',GOLD,font='roman',h=8)
    p.insert_link({'kind':fitz.LINK_URI,'from':fitz.Rect(18*MM,250*MM,65*MM,258*MM),'uri':PORTFOLIO})
    text(p,18,259,180,7.4,9.7,'牙齿标本、研究材料、打印准备与手工上色：Astraeus Krystallisia。牙齿流程图像：作者 2026 年 7 月 DURF 报告。鲸类解剖来源见第 3 页。',h=12)
    doc.set_metadata({'title':'从标本到雕塑 · Source to Sculpture · 中文版','author':ARTIST,'subject':'以标本为依据的化石研究、三维复刻与手工上色作品','keywords':'Source to Sculpture, 巨齿鲨, 秘鲁辛西娅鲸, Vrontiki Synaisthesma'})
    doc.set_language('zh-Hans')
    pdf=publication/'Source_to_Sculpture_Astraeus_Krystallisia_ZH.pdf'
    doc.save(pdf,garbage=4,deflate=True)
    doc.close()
    # Website previews are derived from the finished pages, including all text.
    for lang,source in [('en',english),('zh',pdf)]:
        d=fitz.open(source)
        if len(d)!=4:raise ValueError('Expected four complete poster pages')
        for i,p in enumerate(d):
            pix=p.get_pixmap(matrix=fitz.Matrix(150/72,150/72))
            im=Image.frombytes('RGB',(pix.width,pix.height),pix.samples)
            im.save(art/f'{lang}-{i+1:02d}.webp',quality=94,method=6)
        d.close()
    check=fitz.open(pdf)
    texts='\n'.join(p.get_text() for p in check)
    normalized=re.sub(r'\s+','',unicodedata.normalize('NFKC',texts))
    for term in ['从标本','129','10 厘米','Leslie Greengard','MNHN.F.PRU10','Astraeus Krystallisia','liveorca.com']:
        if re.sub(r'\s+','',term) not in normalized:raise AssertionError(f'Missing PDF text: {term}')
    provenance={'source_english_name':english.name,'source_english_sha256':digest(english),'chinese_pdf':pdf.name,'chinese_sha256':digest(pdf),'pages':len(check),'artist':ARTIST,'price_usd':129,'replica_cm':10,'source_images':source_images,'image_placements':placements,'source_images_geometrically_changed':False,'pdf_image_dpi':300,'preview_dpi':150,'public_portfolio':PORTFOLIO}
    (art/'provenance.json').write_text(json.dumps(provenance,ensure_ascii=False,indent=2)+'\n')
    (temp/'text-layout-audit.json').write_text(json.dumps(text_checks,ensure_ascii=False,indent=2))
    print(json.dumps({'pdf':str(pdf),'pdf_bytes':pdf.stat().st_size,'assets':[(p.name,p.stat().st_size) for p in art.glob('*.webp')],'audit':str(temp/'text-layout-audit.json')},ensure_ascii=False))

if __name__=='__main__':
    ap=argparse.ArgumentParser();ap.add_argument('--assets',required=True,type=Path);ap.add_argument('--english',required=True,type=Path);ap.add_argument('--root',default=Path('.'),type=Path);args=ap.parse_args();build(args.assets,args.english,args.root)
