# 东园和西北四处轮廓的复核

2026 年 12 月 26 日 UTC，按 `eada479` 的建筑面和树位核对。**学校能证明江安东园有商业服务，暂不能把具体铺面、立面和楼高落到这四个轮廓。** 下面的树冠资料能帮助判断旧影像里哪些地方容易混入树影。采集时间为 2019 年，不能据此确定今天还有没有房子或树。

## 哪些名称和照片可以对应到楼

| 轮廓 | 核对结果 | 仍缺少什么 |
| --- | --- | --- |
| `e-east-services` | [OSM 便利店点](https://www.openstreetmap.org/node/8855606972)位于折角面内约 5.1 米。[2021 年编辑记录](https://www.openstreetmap.org/changeset/106742903)只说明添加地点，未附门面实测。校方位置平台的“东苑学子服务中心”更靠近三舍低翼。 | [现有名称](EAST_SERVICES.md)仍为推断。需要能同时辨认店招和一舍、三舍相对位置的照片，或标出该折角的房屋图。 |
| `e-east-annex` | [旧校图上有字样的两片低屋](EAST_SERVICES.md)更接近 `e-east-grove-w`、`e-east-grove-e`。这个较大面和西侧小屋相隔约 14.6 米。 | [校方施工消息](https://www.scu.edu.cn/info/1207/25536.htm)未给出对应轮廓，不能把旁边小屋的历史名称、窗列和屋面移到这里。 |
| [w599537884](https://www.openstreetmap.org/way/599537884) | 旧面内只有两个十米像元中心。稍微挪动取样位置，树冠占比就明显变化。 | [近期影像](LOW_ROOFS.md)未能分清树下的墙线和屋顶，现状、层数和用途均待核。 |
| [w599652563](https://www.openstreetmap.org/way/599652563) | [水电组团](HYDRAULICS.md)北侧窄面宽约 9.2 米。2019 年高树冠信号很少，2026 年夏天的六格变暗。 | 前后间隔七年，不能据此推断近年变暗的原因，不能把附近大楼的名称给这排窄屋。 |

[2013 年第四季度企务公开第一项](https://hqbzb.scu.edu.cn/info/1034/2675.htm)明确提到“江安校区东苑学生宿舍商业街铺面”。[2026 年 5 月后勤调研](https://hqbzb.scu.edu.cn/info/1179/12775.htm)分列江安校区 i 创街和江安东园的生活服务配套项目。两份记录都能定位到片区，未给出铺面与单栋建筑的对应关系。

[2020 年教育超市门前活动](https://hqbzb.scu.edu.cn/info/1178/11135.htm)照片能看见店招，但报道没有明确校区。[商贸服务中心职责](https://hqbzb.scu.edu.cn/info/1071/3767.htm)同时列出望江和江安教育超市。[另一篇带“东园”的快递服务中心报道](https://www.scu.edu.cn/info/1207/13382.htm)明确写的是望江校区。这两组外观均不作为江安东园服务点的造型依据。

## 树冠和地面能对齐到什么程度

[CHMv2 的日期图层](https://dataforgood-fb-data.s3.amazonaws.com/forests/v2/global/dinov3_global_chm_v2_ml3/metadata/1320300311.geojson)显示研究窗口均取自 **2019 年 8 月 16 日**。树冠高度是模型预测值。把高度至少 5 米的格子当作较高树冠信号，再和 [8 月 15 日 A 景](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_48RVU_20190815_1_L2A)、[8 月 23 日 B 景](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_48RUU_20190823_1_L2A)的植被指数 NDVI 对照。NDVI 高的地方也可能是草地。楼顶、阴影、枝叶伸出和拍摄角度都会影响结果，见[算法论文第 5.2 节](https://arxiv.org/html/2603.06382v1)。

树冠格心间距东西 1.029 米、南北 1.024 米。用校界内、离窗口边缘超过 30 米的有效十米格心，比较原位和分别向四方移动最多 16 格后的相关系数。树冠二值图先做标准差 5.5 格的高斯平滑，按双线性插值读取。表中的偏移是**查树冠图时向东、向南多读几格**，没有移动建筑面或场景。分区重复求解得到不同偏移，说明缺少逐棵树的定位精度。

| 对照范围（X 向东，Z 向南，米） | A 景格数，原位 → 最高相关，偏移 | B 景格数，原位 → 最高相关，偏移 |
| --- | --- | --- |
| 窗口内校区 | 12,710，0.692 → 0.728，(3, 6) | 12,984，0.684 → 0.736，(3, 8) |
| 东北 X > 0，Z < −300 | 1,352，0.416 → 0.446，(3, 6) | 1,352，0.349 → 0.404，(4, 8) |
| 西北 X < −160，Z < −300 | 1,584，0.726 → 0.759，(1, 5) | 1,784，0.716 → 0.779，(1, 7) |

下表用未平滑的树冠图，统计轮廓内至少 5 米的格心占比。A、B 采用窗口内校区的两次最佳偏移。扰动范围是分别在两个偏移上沿两个轴各加 −3、0、3 格，共 18 组的极值。外圈取轮廓外 6 米，不剔除相邻地物。最后两行是对照组。

| 面 | 树冠格数 | 原位 % | A / B % | 扰动范围 % | 外圈 A / B % | 十米格数，A / B 的 NDVI 中位数 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| e-east-services | 437 | 0 | 0 / 0 | 0–0 | 0 / 0.8 | 3，0.480 / 0.534 |
| e-east-annex | 324 | 10.5 | 0 / 0 | 0–6.5 | 10.9 / 11.8 | 4，0.274 / 0.278 |
| w599537884 | 193 | 32.6 | 14.0 / 15.0 | 0–35.8 | 30.0 / 29.6 | 2，0.384 / 0.297 |
| w599652563 | 603 | 0 | 0 / 0 | 0–1.0 | 2.3 / 3.0 | 6，0.141 / 0.163 |
| w599535946 | 594 | 3.7 | 3.4 / 2.2 | 0.5–3.7 | 0.3 / 1.2 | 7，0.179 / 0.230 |
| w599535947 | 587 | 33.6 | 15.7 / 14.7 | 7.7–32.5 | 40.3 / 44.7 | 6，0.245 / 0.285 |

服务点内外都少见高树冠，三个十米格子的植被指数却不低。小块草地、低矮植物和邻近地面的影响无法剔除。西北两排中，南排外围更容易混入树冠。这个比较只能帮助选择照片核查位置，不能把树冠高度当作檐高。

## 六舍前的树带可能比楼更早

[2019 年学校演练报道](https://www.scu.edu.cn/info/1207/12556.htm)明确写了江安东园四舍。[2020 年建设回顾](https://www.scu.edu.cn/info/1207/17707.htm)写东园学生宿舍“三号楼项目”在 2020 年 9 月 28 日验收，配置 488 间宿舍、976 个床位。文章未把项目号和今天的六舍楼号对应起来。**尚不能证实 2019 年 8 月六舍是否已经开工。**

沿[四、五、六舍](RESIDENCE.md)面向步行观察点的长边，各向外取 10 米宽的矩形，扣除自身轮廓。边号按 `layout.json` 外环从 0 计。四舍第 3 边有 469 个格心，原位、A、B 的高树冠占比分别为 9.0%、4.7%、2.3%。五舍第 3 边有 520 格，分别为 41.7%、41.3%、41.3%。六舍第 7 边有 502 格，分别为 99.2%、85.9%、77.1%。这条树带可能反映施工以前的环境。

用三次太阳方向接近的冬季观测检查时间变化。假设今天的轮廓已有约 50 米高，在平地上算出三次可能投影的公共部分。扣去四至八舍和三食堂外扩 5 米的范围，向内收 2 米，再扣去其他四栋按 54 米推算的投影外扩 2 米。比较其中十米格心与各楼外侧 15 米环带的近红外 B08 中位数。环带可能含楼影，仅供附近地表对照。

| 日期 | 四舍模拟投影 / 外圈（22 / 34 格） | 六舍模拟投影 / 外圈（24 / 37 格） | 八舍模拟投影 / 外圈（27 / 34 格） |
| --- | ---: | ---: | ---: |
| [2020-01-07](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_48RVU_20200107_1_L2A) | 896 / 1510 | 2110 / 2024 | 2122 / 1873 |
| [2021-01-11](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_48RVU_20210111_1_L2A) | 1180 / 1601.5 | 1641.5 / 1691 | 1147 / 1027.5 |
| [2023-01-06](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_48RVU_20230106_0_L2A) | 1097.5 / 1515 | 1411 / 1837 | 1335 / 1007 |

2020 年 1 月，四舍投影范围明显暗于周边，六舍对应范围略亮于周边。到 2023 年 1 月，六舍对应范围也暗于周边。八舍外围本身变暗，说明仅凭一个区块变暗就定竣工时间很不稳妥。地表材料、植被、阴影和积水都能改变读数。这一对照不排除 2019 年已有低层施工或旧屋。

再检查[四、五舍院内 12 个估计树位](../data/east-court.json)，在最近格心周围取 5 × 5 格的最高预测值，原位和两次偏移下都为零的有 7 处。另一个模型高 4.23 米的点 (225, −549.2) 附近三次为 19、22、22 米。无法逐棵对应，保留照片所能支持的相对布置，不按这幅旧树冠图增删树木。

## 复查与署名

已有项目布局时，用 [高度](../scripts/geo/requirements-height.txt)和[照片](../scripts/geo/requirements-photo.txt)两套 Python 依赖运行[脚本](../scripts/geo/check_footprint_canopy.py)。首次只取公开栅格小窗和对应日期文件，之后可离线重算。默认缓存位于 `artifacts/footprint-canopy`，不进入网页。脚本核验窗口网格与内容摘要。

```sh
python scripts/geo/check_footprint_canopy.py --fetch
python scripts/geo/check_footprint_canopy.py
```

- [CHMv2](https://registry.opendata.aws/dataforgood-fb-forestsv2/) 按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 使用。读取 EPSG:3857 的 1320300311 分片，从第 26010 列、第 20075 行取 1400 × 1084 格，再投影、平滑并统计。Meta and World Resources Institute (WRI) – 2026. Version 2 High Resolution Canopy Height Maps (CHMv2). Source imagery for CHM © 2016 [Vantor](https://vantor.com/product/vivid/mosaic/). Accessed 26 December 2026.
- [Copernicus](https://dataspace.copernicus.eu/terms-and-conditions) Sentinel-2 L2A 取 EPSG:32648 左上 (402420, 3382340) 的 3160 × 2160 米窗口。保留场景分类 SCL 4、5、6，20 米格按 2 × 2 展开。植被指数用 (B08 − B04) / (B08 + B04)。五景的 Earth Search 数据均已处理反射率偏移，冬季保留 B08 缩放整数值。Contains modified Copernicus Sentinel data 2019, 2020, 2021, 2023.
- [地理数据与处理](OSM.md)沿用 © [OpenStreetMap 贡献者](https://www.openstreetmap.org/copyright)、[Overture Maps](https://docs.overturemaps.org/attribution/)（[ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/)），[Qian Shi 等，2023](https://doi.org/10.5281/zenodo.8174931)（[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)）。学校图文仅作目视核对，未收录照片、地图图层或商业底图。
