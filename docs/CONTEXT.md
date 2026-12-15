# 江安校区周边环境

周边模型提供校园围墙外的城市背景。范围以东经 103.999°、北纬 30.560° 为原点，向东、西各 2,600 米，向南、北各 1,900 米。坐标、校界和来源许可沿用[校区底图说明](OSM.md)。附近楼群只表达位置、朝向和大致体量，未核实楼名，不纳入校内建筑清单或导航。

## 使用的数据

| 来源 | 取用和修改 |
|---|---|
| © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，[ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) | 2026-12-14 UTC 单次读取[有界地图数据](https://api.openstreetmap.org/api/0.6/map?bbox=103.9718,30.5428,104.0262,30.5772)。将道路、河渠、公园、林地、运动场及用地转为局部米制坐标。保留路径编号及版本，删除账号、地址和无关标签 |
| [Overture Maps Buildings](https://docs.overturemaps.org/guides/buildings/) 2026-11-18.0，[ODbL 1.0](https://docs.overturemaps.org/attribution/) | 复用[分片 00465](https://stac.overturemaps.org/2026-11-18.0/buildings/building/00465/00465.json) 第 11、14 行组。与相同边框相交的 6,818 个建筑面里，6,468 个在校界之外。最终保留 505 个源自 OSM 的面、3,292 个源自 East Asian Buildings 的面 |
| Qian Shi 等，2023，[East Asian Buildings](https://doi.org/10.5281/zenodo.8174931)，[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | 通过 Overture 获取。自动识别的屋顶可能错认棚架、连廊、旧址或相邻楼体。筛除小片、冲突及疑似非建筑后简化边缘。数据发行时间不能代表实地航测时间 |
| © DLR/EOC，WSF Team，[World Settlement Footprint® 3D v02 Building Height](https://geoservice.dlr.de/web/datasets/wsf_3d)，[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | 从[全球高程产品目录](https://download.geoservice.dlr.de/WSF3D/files/global/)中的 WSF3D_V02_BuildingHeight.tif 裁出 71 列、45 行，按[说明](https://download.geoservice.dlr.de/WSF3D/files/READMEs/README_BuildingHeight.txt)乘 0.1 转成米。用于估计校外楼高和核对校内模型。方法见 [Esch 等，2022](https://doi.org/10.1016/j.rse.2021.112877) |

项目派生的地图数据库按 ODbL 1.0 提供。原始公开资料保留各自许可和署名。站点只加载处理后的几何数据，无需联系地图或卫星数据服务。

## 浏览器数据与来源追溯

[context.json](../public/data/context.json) 共 357,074 字节，本次以 gzip 压缩后约 126 KB。坐标均为 [X, Z]，单位为米，东、南为正。环不重复末点。数值精度只用于几何衔接。

| 字段 | 结构与覆盖 |
|---|---|
| buildings | 3,797 个来源轮廓，8 个多环面拆分为相邻分片，共输出 3,810 片 [高度, 外环]。保留院子，合计占地约 274.3 公顷 |
| roads | 747 条 OSM 路径切为 793 段 [估计总宽, 中心线]，约 227.6 千米，包括分离式车道、支路和步道。闭合道路分成两段 |
| water | 14 个面，每面依次存外环、内环，约 18.9 公顷。江安河沿用原水面，其他未画水面的明渠按中心线估宽。未沿暗渠铺水 |
| woods | 37 片外环，约 47.1 公顷。包含公园、草地和林地，是绿化范围，无法据此确定每一棵树的位置 |

[离线摘录](../data/geo/context/source.json.gz)保留 1,023 条地物记录和 4,833 个校外屋面候选，另含裁切后的高度网格。字段顺序写在文件内的 vectorsSchema 和 buildingsSchema。每个候选保留 GERS id，OSM 来源另存原始 id 与版本。非 OSM 候选的来源为上述 East Asian Buildings。

[追溯表](../data/geo/context/provenance.json.gz)与网站数组按下标一一对应。roads 保存原始 OSM 路径编号。buildings 保存 [摘录中建筑的下标, 高度依据]，下标从零开始。分片共用原建筑依据。

| 高度依据 | 来源轮廓数 | 解释 |
|---|---:|---|
| height | 1 | 公开 height 标签，未独立测量 |
| levels | 183 | 依据公开层数估算。普通楼按每层 3.1 米，低层工业建筑按 5.5 米，另加屋面余量 |
| estimate+WSF | 2,374 | 结合地块、轮廓和历史网格估高 |
| estimate | 1,239 | 仅根据用地类别、面积、短边及同小区建筑宽度中位数估高 |

WSF 表示格内的平均建筑高度。当地一格约 74.6 × 86.2 米。[DLR 时间说明](https://download.geoservice.dlr.de/WSF3D/files/READMEs/temporalextent.txt)指出，地表高差来自 2011–2013 年的 TanDEM-X，聚居区掩膜来自 2017–2019 年。2012 年后兴建的楼体可能缺乏高度信息。

对缺少高度和层数的楼，先按用地和轮廓估高。若估高至少 8 米、质心所在格的历史平均高度至少 4.5 米，则将网格值限制在估高的 0.5 至 2 倍范围内，再按地块估值 65%、网格 35% 加权并取整。这些系数属于场景估算，不能用于工程或判断楼层。

## 裁切与交叉核对

剔除与校界相交的屋面，另排除校内地物、补绘轮廓、绿地、水面和运动区域。校外建筑距校界小于 180 米、180 至 650 米、超过 650 米时，保留面积门槛分别为 80、110、155 平方米。路幅旁的候选允许小幅剪裁，剩余面积不足原面积 78% 时舍弃。重叠屋面优先保留 OSM，其次按面积排序。楼体约按 1 米网格简化。额外以本项目的 Three.js 0.180.0 对 3,861 个建筑、水域和绿地面做三角剖分，得到 14,670 个非退化三角形，各面剖分前后的面积差均小于 0.000001 平方米。

道路先扣除校内层已绘路段和邻近路面，保留与主图的接头。江安河两端与主图水面的最短间隙均小于 0.15 米。校外道路跨水位置保留道路中心线，桥面高度、隧道、立交和通行关系未单独复原。

### 校内高度只读核对

逐格计算每栋楼的投影面积。每栋选它占比最高且大于同格其他单栋的有效格，再筛选占格至少 50%、占该格所有模型屋面至少 95% 的样本。这样可以降低相邻建筑影响，仍不能排除新建、改建、树木及不同屋顶高度的干扰。下表是 2026-12-14 UTC 的模型快照，行列从零开始。

| 建筑 | 行、列 | 占格 | 同格屋面占比 | WSF 平均值（米） | 模型值（米） |
|---|---|---:|---:|---:|---:|
| 江安体育馆 | 21、41 | 65.8% | 100% | 17.0 | 19.5 |
| 启智楼 | 24、39 | 62.7% | 100% | 26.9 | 20.6 |
| 未来游泳馆 | 20、42 | 60.4% | 100% | 6.5 | 16.0 |
| 西园一餐厅 | 25、26 | 54.4% | 96.3% | 14.1 | 14.2 |
| 翰雅楼 | 23、27 | 53.3% | 100% | 9.1 | 16.5 |

体育馆与西园一餐厅的数值较接近。启智楼相差 6.3 米，仍待实测。[翰雅楼](HANYA.md)按照片区分不同高度的楼翼。表中的 16.5 米取自北侧四层主体，临河展厅屋顶约 8.46 米，另有一座细塔。网格均值会混合不同屋顶。游泳馆的建设时间也晚于这份历史高程数据。

江安图书馆的最大占格比例约 40.1%，明远楼与东园 5 舍均约 14.3%。东园 5 舍虽有 17 层标签，格内均值仅 9.3 米。这些差异说明单格均值难以代表楼顶，未据此改动任何校内高度。

## 重建和测试

在仓库根目录执行以下云端维护命令。浏览者无需安装任何软件。

```sh
python3 -m pip install -r scripts/geo/requirements.txt
python3 scripts/geo/context.py
python3 scripts/geo/context.py --check
python3 scripts/geo/context.py --compare-campus
```

默认从离线摘录和两份校园 GeoJSON 重建。检查覆盖几何有效性、边框、建筑互叠、两层路幅、水面接头、绿地、校园范围、文件大小上限和逐字节复现。最后一条只读取现有 layout.json 和高度摘录，输出五个筛选样本及四个小占比参照，不修改网站文件。

若要对照当次上游数据，额外使用 pyarrow==26.0.1 与 rasterio==1.5.2。传入上述范围的本地 OSM XML、指定发行的 00465 分片与 WSF 全球 GeoTIFF，即可重做摘录。

```sh
python3 scripts/geo/context.py --import-sources context.osm part-00465.parquet WSF3D_V02_BuildingHeight.tif
```

读取时可用稀疏文件保留原始偏移。Overture 的核验区间与[底图复核脚本](../scripts/geo/verify_overture.py)一致。WSF v02 文件长 2,142,396,344 字节，只读取下列四段，合计 205,063 字节。GeoTIFF 窗口的起始列、行为 365108、68687。不得将这些区间套用到其他版本。

| 首字节 | 字节数 | SHA-256 |
|---:|---:|---|
| 0 | 65,536 | c98d1543f19efa47929b401358df95402f85235b4e292701f74ee2daf91c88a2 |
| 980194 | 8 | 408e1e0f8bae051d3c334969519a86081eaf651f2a098b284316ae6d7c64e98a |
| 3040742 | 4 | 906f50ab17c81be673e0369f658102053bd1e0c3562970c12e361f21b34ad535 |
| 1454446327 | 139,515 | ca1d2b7535056b9e5e8804f4551cdbdfcd1c14e7ea27e837cfd400ce3c06d3cd |

## 软件绘制时的天际线

周边资料通过 [资源加载器](../src/core/resources.ts)低优先级请求。用现有楼面顶点和颜色索引绘制远处轮廓，14 米的高度界限只用于控制移动成本。停下再绘制全部周边楼房、窗格、河渠和道路。隔离构建中断和恢复测试见[首页实测](PERFORMANCE.md#首页先进入停稳后增强)。
