# 西北与西园的六处低屋

2026 年 12 月 15 日 UTC 核对，[六个独立轮廓](../data/geo/additions.geojson)都没有足够的名称和用途证据。[外观](../src/model/lowRoofs.ts)保留单层、坡度不大的屋顶，门窗沿实际边线布置。图示、影像和估计在下表分开列出。高度为导览采用的模型尺寸。

| 面 | 支持判断的线索 | 场景表现 |
|---|---|---|
| 西北长厅 [e-nw-hall](https://lyl101010.github.io/SCU-Jiangan-3D/?shot=lowVault) | 原面约 128 × 23 米，覆盖 28 个格心。校方位置图可见一段浅色长顶，檐下有一条连续深色细带。12 景蓝减红均值介于 +24 和 +83。 | 原轮廓在校界内收 0.5 米。浅蓝灰单跨弧顶，檐口约 4.7 米，脊部约 6.5 米，长立面分 22 段。连续高窗、侧门和短端通风口是估计。 |
| 西北北排 e-nw-a | 约 34 × 13 米，5 个格心，12 景蓝减红 +22 到 +57。校方图上投影被高楼遮挡。 | 灰蓝双坡顶，约 5.45 米。朝院内一排较宽的窗。 |
| 西北南排 [e-nw-b](https://lyl101010.github.io/SCU-Jiangan-3D/?shot=lowPair) | 最长边约 38 米，7 个格心，蓝减红 +18 到 +53。和北侧小屋按原始面相隔约 6.4 米，影像不能分辨这道窄缝。 | 约 5.76 米。保留东南缺角。沿缺口最短边向北分出一条较低的单坡顶，避免一整块屋面盖住空地。 |
| 西园十九舍西南 e-west-a | 约 15 × 15 米，只有 2 个格心，树木混入多。校图上该处屋面偏蓝，2025–26 近中性。 | 偏暖灰色低坡，约 4.75 米。 |
| 西园十九舍西南 [e-west-b](https://lyl101010.github.io/SCU-Jiangan-3D/?shot=westPair) | 约 23 × 15 米，4 个格心。北边两个较亮，近年蓝调减弱。 | 浅灰双坡，约 4.75 米。保留与西边小屋约 3.5 米间隙。 |
| [e-west-services](https://lyl101010.github.io/SCU-Jiangan-3D/?shot=westHipped) | 约 19 × 15 米，2 个格心，蓝减红 +30 到 +79。与南面两栋独立分开。 | 独立蓝灰四坡顶，约 5.14 米。没有足够依据表现为两层商铺，暂按一层。 |

### 判断的边界

- 在[川大位置平台](https://gis.scu.edu.cn/)的江安校区大楼标签图中，用邻近 14 对位置核对西北角。图上长屋顶的中轴反算约 124 米，其中约 123 米在候选长厅内。图上标定的均方根残差约 11.8 像素。轮廓采用开放数据，照片和地图图层不随项目发布。
- 遥感用 [2023-07-05](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_48RUU_20230705_0_L2A)、[2024-08-13](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_48RUU_20240813_0_L2A)、[2025-08-03](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2C_48RVU_20250803_0_L2A) 以及[2026 年九景](ROOF_EVIDENCE.md)。取十米网格中心落在各轮廓内的真彩色显示通道。蓝减红是两个通道亮度之差。每个面沿东西、南北各平移 −3、0、3 米再比较。九种位置下西北长厅仍有 27–31 格，蓝减红中位值在 +57 至 +60 之间，西北两排分别在 +28 至 +37 和 +29 至 +34 之间。西园小屋的对照另见[资料记录](MAIL.md)。色调受树影、周边铺地和拍摄时段影响，不能据此确定建材、门位或楼层。
- 2018 年的两个 OSM 面 [w599537884](https://www.openstreetmap.org/way/599537884) 和 [w599652563](https://www.openstreetmap.org/way/599652563) 缺少可信近景。前一处移动采样时只剩 1–3 格，后一处 2026 年夏与前三年夏的真彩色红通道相比，六格均变暗 32 至 69。现场是否仍有相同房屋不确定，保留已有的单层通用外观及空名。见[水电组团](HYDRAULICS.md)。
- [地理底图与处理](OSM.md)采用 © [OpenStreetMap 贡献者](https://www.openstreetmap.org/copyright)、[Overture Maps](https://docs.overturemaps.org/attribution/)（ODbL 1.0）。六条记录来自[2026-11-18.0 发行的 00465 分片](https://stac.overturemaps.org/2026-11-18.0/buildings/building/00465/00465.json)中的 [Qian Shi 等，2023](https://doi.org/10.5281/zenodo.8174931)（[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)），已筛选、投影和局部裁切。Contains modified Copernicus Sentinel data 2023–2026.

### 门与树列

六处的门位没有公开立面测量。为连接到已建道路，长厅的门设在南侧中段，避开树干。西园双屋的门并排面朝北侧校内道路。西北北排离校界外的车道更近，故改从南面出发，经两栋之间约 6.4 米的缝隙向西绕，再向南接已有支路。模型中步道宽 2.25 米，按[独立门前路径](../scripts/geo/streets.py)绘制。中心线距离最近树干约 3.5 米以上。[离线检查](../scripts/geo/check.py)核对校界、障碍物、道路和门前起点。[屋面检查](../tests/roofShapes.ts)对每处使用所有起点和正反顺序，分别在两个精细度验证屋脊高度、投影面积和非退化。
