# 博氏棘帕温特虾 Acanthopahvantia boardmani · 3D 复原 v3

## 文件
- atlas.html：互动网页（3D 模型、头甲轮廓对比图、测量表、同层生物、打印检查）
- model.data.js：网页用的 3D 模型（glTF 二进制经 gzip 压缩后转 base64）
- print.data.js：打印实体的简化预览（0.4 mm 体素）
- measurements.csv / measurements.json：全部测量数据，中英双语
- models/Acanthopahvantia_boardmani_v3.glb：网页模型原文件（glTF 2.0，KHR_mesh_quantization）

## 打开方式
Three.js 0.170 已打包。请使用 HTTP 服务打开，字体不可用时采用系统字体。
在这个文件夹里运行 `python3 -m http.server`，再打开 http://localhost:8000/atlas.html?lang=zh 。
放到自己的网站上时，把整个文件夹原样上传即可。

## 测量约定
- 单位毫米。sag. 矢向（沿体轴中线），exsag. 外矢向（平行体轴、不在中线），tr. 横向。
- s 为到复原前刺尖端的距离。
- glTF 文件：单位米，前方为 +X，上方为 +Y；节点 scale_bar_10mm 是一根 10 mm 标准比例尺（1 mm 黑白分格）。

## 依据
- 头甲：Lerosey-Aubril & Ortega-Hernández 2026, Acta Palaeontologica Polonica 71(4): 697–703, doi:10.4202/app.01406.2026；轮廓从图 1A3 描摹（10 mm = 51 px）。
- P 元素前端接点：Caron & Moysiuk 2021, Royal Society Open Science 8: 210664（Titanokorys）；Lerosey-Aubril & Pates 2018, Nature Communications 9: 3774（Pahvantia）。
- 其余来源见网页底部“资料”一节。

## LiveOrca 互动层
- 页面语言支持 zh、en、de、it、el。使用 atlas.html?lang=en&view=feed#stage 可直接查看特写。
- 仅中央头甲有实物依据。动态滤食为类比假说，参考 Lerosey-Aubril & Pates (2018), https://doi.org/10.1038/s41467-018-06229-7 。双排刚毛和滤食动作并未在本种化石中得到验证。色彩和放大的食物颗粒用于观察。
- 每侧 11 节的固定长度链驱动内叶和刚毛。浮游颗粒与运动中的刚毛区域接触后随之回收，达到口锥才计为入口。这里是运动学演示，不能用来推算真实摄食率。
- 切换至原始附肢、依据或测量即可回到参考网格。GLB、打印预览和测量数据均未就滤食假说做出改动。
- 源文件 atlas-source.mjs、filter-rig.mjs、filter-panel.mjs、atlas-ui.mjs。安装 three@0.170.0 与 esbuild 后运行 npx esbuild atlas-source.mjs --bundle --minify --format=esm --target=es2020 --outfile=atlas-bundle.mjs。正文翻译另见 atlas-reading.mjs。
