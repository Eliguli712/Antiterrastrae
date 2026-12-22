# 博氏棘帕温特虾 Acanthopahvantia boardmani · 3D 复原 v3

## 文件
- index.html：互动网页（3D 模型、头甲轮廓对比图、测量表、同层生物、打印检查）
- model.data.js：网页用的 3D 模型（glTF 二进制经 gzip 压缩后转 base64）
- print.data.js：打印实体的简化预览（0.4 mm 体素）
- measurements.csv / measurements.json：全部测量数据，中英双语
- models/Acanthopahvantia_boardmani_v3.glb：网页模型原文件（glTF 2.0，KHR_mesh_quantization）

## 打开方式
直接双击 index.html 即可，需要联网：three.js 0.170 和字体从 jsDelivr、Google Fonts 加载。
也可以在这个文件夹里运行 `python3 -m http.server`，再打开 http://localhost:8000 。
放到自己的网站上时，把整个文件夹原样上传即可。

## 测量约定
- 单位毫米。sag. 矢向（沿体轴中线），exsag. 外矢向（平行体轴、不在中线），tr. 横向。
- s 为到复原前刺尖端的距离。
- glTF 文件：单位米，前方为 +X，上方为 +Y；节点 scale_bar_10mm 是一根 10 mm 标准比例尺（1 mm 黑白分格）。

## 依据
- 头甲：Lerosey-Aubril & Ortega-Hernández 2026, Acta Palaeontologica Polonica 71(4): 697–703, doi:10.4202/app.01406.2026；轮廓从图 1A3 描摹（10 mm = 51 px）。
- P 元素前端接点：Caron & Moysiuk 2021, Royal Society Open Science 8: 210664（Titanokorys）；Lerosey-Aubril & Pates 2018, Nature Communications 9: 3774（Pahvantia）。
- 其余来源见网页底部“资料”一节。
