# 江安校区地理数据核验

## 一、主底图

2026-12-14 UTC 查询。© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，适用 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/)。本项目的 OSM 摘录和由它派生的矢量数据库依该许可提供。使用界面应保留可见署名和许可入口，另见 [OSMF 署名指引](https://osmfoundation.org/wiki/Licence/Attribution_Guidelines)。

以中文全名通过 [Nominatim](https://nominatim.openstreetmap.org/) 定位到 [四川大学（江安校区）w342761481](https://www.openstreetmap.org/way/342761481)。核对校方江安地图中的长桥、明远湖、江安河、东西园与南门后，取覆盖校界的小范围 [OSM XML](https://api.openstreetmap.org/api/0.6/map?bbox=103.9859,30.5528,104.0119,30.5677)。[Overpass Turbo](https://overpass-turbo.eu/) 页面可访问，当次公共后端 overpass-api.de 在状态页提示禁止查询，未向它发起数据查询。站点和常规构建只用已保存的数据，均不调用地图 API。

| 文件 | 内容 |
|---|---|
| [source.osm.gz](../data/geo/source.osm.gz) | OSM XML 最小摘录，保留所需节点、路径、关系及版本时间。删去用户名、用户编号、编辑批次及无关地物 |
| [campus.geojson](../data/geo/campus.geojson) | WGS84，经度在前。id 首字母 n、w、r 分别对应 node、way、relation。保留原始标签，另加 layerName、osmVersion、osmUpdated 及校外标志 outside |
| [extract.py](../scripts/geo/extract.py) | 合成多边形，裁切边缘，提取专题要素，输出按 id 排序的底图和统计 |
| [check.py](../scripts/geo/check.py) | 离线重建与快照逐字节比对，核对孔洞、环方向、投影、校门、建筑与道路相交情况 |

校方道路与楼宇命名在模型阶段覆盖显示。这里保留原名，包括 OSM 将江安体育馆写作“体院馆”等情况。只有建筑面可用作实体建筑，不能将同名点位、院区范围、子构件再计为独立大楼。

## 二、坐标和覆盖

原点为东经 103.999°、北纬 30.560°。采用 WGS84 椭球长半轴 6378137 米和扁率 1/298.257223563，在原点计算卯酉圈、子午圈曲率半径。适用于本校区的小范围线性换算如下，单位为米。

```text
X = (lon − 103.999) × 95939.95287970293
Z = (30.560 − lat) × 110861.9336177984
```

X 向东、Z 向南，Y 向上。未混入 GCJ-02 或 BD-09。用 pyproj.Geod 对校界 59 个顶点的两两距离做椭球反算，与上述局部距离比较，最大差约 0.114 米。该值仅描述数学换算误差，原始地图的绝对定位误差未知。OSM 校界是社区标注的范围，不能作为法定权属边界。

| 类别 | 数据情况 |
|---|---|
| 校界 | 约 214.83 公顷，X 范围约 −1211 至 1190 米，Z 范围约 −799 至 746 米 |
| 建筑 | 119 个要素，共 121 片面。91 个要素带名称。合并占地约 20.42 公顷，占校界面积约 9.5%。尚无完整实地总数可计算真实收录率 |
| 高度 | 无 height 值。仅制造梦工厂、文科楼一区、东校园学生宿舍 5 栋、菜鸟驿站带 building:levels，分别为 2、7、17、1。楼层标签也来自社区，未实地测量 |
| 道路和桥 | 163 条路，121 条有校内线段，另含 48 米邻域的部分外部道路。按校界裁切的线长合计约 24.38 千米，包括并行车道和分离式桥面。14 条标为步行类，20 条带 bridge=yes，另有 3 个桥面多边形 |
| 水系 | 9 处水面，14 条水道线，1 处坝和 1 处喷泉。沿边界为河流保留 90 米邻域。明远湖扣除两处内环后约 10.19 公顷。暗渠不应生成地表敞口水面 |
| 其他 | 14 片绿地，7 处运动区域，2 处广场，1 处停车场，2 个校门点，16 个兴趣点，3 处场地和 2 个建筑子构件 |

多边形关系 r9454822 明远湖含两处岛，r9454823 水明楼含两处院，r12537516 筑景楼含一处院。r12871433 西园二十二舍保留三个外部面。外环按 RFC 7946 逆时针输出，内环顺时针。闭合环路按线保留，标有 area=yes 的步行面另归广场。

## 三、已知差异

- 底图中的主体建筑之间无重叠面积，建筑与水面无重叠面积。非桥梁、非隧道的道路线与水面没有单段超过 1 米的交叠。道路铺装有实际宽度，仍需在渲染阶段检查相邻立面。
- 原始道路 w604500132 与 w599571305、w599589115 两处建筑轮廓有约 7.30 米、3.28 米的线段交叠。无法从二维数据确定是否存在连廊。保留原始位置，检查脚本将这两项列为已知问题，对任何新交叠报警。模型采用[五段分开的路面](MARKET.md)，保留横向步行街与楼体碰撞。
- 南门 w953475813 在存档中穿向基座。沿用已有广场，场景小地图用四条校内短线对准开口，校外两段按已绘车道弯折。[逐段检查](GEOMETRY_AUDIT.md)同时保留原始中线，不修改地图源数据或交通属性。
- 东部独立地块、江安南区、西北和北部科研区部分建筑未录入。w1174250744 是未来游泳馆的场地范围，w1007530147 是匹兹堡学院用地，均不等同于建筑实测外墙线。w604464166 标有足球场，不能据此确认其有标准环形跑道。
- 缺少可靠的逐点地形标高、桥净空、建筑高度、树木和路灯清单。社区标注有新旧差异。已知校方图中的规划或施工状态不能自动作为已建成证据。

## 四、交叉核验及补充数据

主底图保留原始标签，[补充层](../data/geo/additions.geojson)单独存放。补充层含 24 个建筑体量、36 条道路与步道、4 处铺装范围和 2 处运动区域。新增建筑投影约 3.46 公顷，新增线长约 6.74 千米。这些数量仅描述建模数据。所有新增位置、轮廓及层高均有推断成分，不宜用于工程或实时导航。

### 开放建筑矢量

Qian Shi 等，2023 年，[A first high-quality vector data of buildings in East Asian countries based on a comprehensive large-scale mapping framework](https://doi.org/10.5281/zenodo.8174931)，[原始元数据](https://zenodo.org/api/records/8174931)，[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。经 [Overture Maps 建筑主题](https://docs.overturemaps.org/guides/buildings/) 2026-11-18.0 获取，[主题署名和许可](https://docs.overturemaps.org/attribution/)为 ODbL 1.0。原始研究发表于 2023 年，Overture 的发行时间不代表当年重新航测。

- [发行索引](https://stac.overturemaps.org/2026-11-18.0/catalog.json)的 [00465 分片](https://stac.overturemaps.org/2026-11-18.0/buildings/building/00465/00465.json)覆盖校园。读取 GeoParquet 元数据与相交的第 11、14 行组（从 0 开始计数）。以经度 103.985–104.012、纬度 30.552–30.568 的边框筛选，得到 1503 条，其中 1373 条源自上述 East Asian Buildings 数据。
- 再以建筑面质心落入 OSM 校界为条件，得到 226 条非 OSM 候选。许多小块与球场、喷泉、旧工棚重合，或无法与近年图像对应。仅保留 15 条核对过方位或屋顶的[最小摘录](../data/geo/overture.geojson)。保留完整 GERS id、来源和许可，将经纬度舍入至小数点后八位。
- 派生的建筑以 `gersId` 回指原始记录，`confidence=inferred` 表示可用公开轮廓推断。考虑识别的是屋顶边缘，为避免与估算路幅相交，`e-north-workshop` 向东移 2.2 米，`e-nw-annex` 简化细小凹口并向北移 2.5 米，`e-nw-hall` 在校界内缩 0.5 米处裁切。其余保留筛选出的平面。这些微调仅用于场景，未回写 OSM 或 Overture。

### 卫星影像和实景对照

**Contains modified Copernicus Sentinel data 2026.** 查阅 [Sentinel 数据法律声明](https://sentinels.copernicus.eu/documents/247904/690755/Sentinel_Data_Legal_Notice)。通过 [Earth Search](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a) 查找 [Sentinel-2 L2A 公开数据](https://registry.opendata.aws/sentinel-2-l2a-cogs/)，只读取校园周边的真彩色小窗口。以 pyproj 将 WGS84 投到 UTM 48N（EPSG:32648），据栅格自带变换进行比对。原点约为东距 404000 米、北距 3381267 米。像素边长 10 米，大楼轮廓可相差数个像素。影像仅用来辨别建筑组团、屋顶方向、场地类型与新旧变化，不用来认定精确楼层，未随网站分发。

| 时间 | 场景编号 | 核验用途 |
|---|---|---|
| 2026-09-05 | S2B_48RVU_20260905_0_L2A | 南区宿舍群及天桥，体育馆红顶、游泳馆浅色顶，西北科研区 |
| 2026-10-20 | S2C_48RVU_20261020_0_L2A | 核对南区楼群朝向、运动区与水面 |
| 2026-11-21 | S2A_48RUU_20261121_1_L2A | 交叉比对东边规划用地、北部地块与屋顶 |
| 2023-07-05、2024-08-13、2025-08-03 | S2A_48RUU_20230705_0_L2A、S2B_48RUU_20240813_0_L2A、S2C_48RVU_20250803_0_L2A | 仅回顾施工前后的变化，未将旧影像直接转换为已建楼宇 |

[校方平面图](https://www.scu.edu.cn/info/1356/2435.htm)、[校方可视化位置服务平台](https://gis.scu.edu.cn/)和各单位新闻用于辨认名称、用途与相对方位。未把校方图片、商用图层或照片作为发布素材。以下来源代号对应补充层的 `source` 字段。

| 代号及范围 | 可确认的内容与仍需估算的部分 |
|---|---|
| SCU、SCU-GIS，主校区 | [卓越工程师训练中心](https://www.scu.edu.cn/info/1207/16686.htm)和校方位置平台支持中心位置及功能。校方平台还标有多学科交叉研究创新大楼、环湖绿道。东园校图标记与 OSM n8855606972 位置不同，分别列入[位置复核](EAST_SERVICE_LOCATION.md)。折角楼留空名。道路走向按校方示意、现有路网和干燥岸线推断 |
| SCU，东门体育区 | [校方报道](https://www.scu.edu.cn/info/1207/28729.htm)及平面图支持多学科交叉融合平台及艺术教育中心位置。依据斜视图、卫星视差和阴影，保留约 56 米的中央高楼和较低的两翼，原来假设的内院没有足够依据，已撤去。主楼约 14 层，未经现场测量。未来游泳馆由主程序另按 OSM 运动场地内缩生成，补充层未重复添加 |
| SCU，东侧独立地块 | [灾后重建与管理学院](https://idmr.scu.edu.cn/info/1015/1064.htm)说明三个楼体，OSM 已有三个建筑面。东侧二期用地在 2026 年影像仍以空地为主，不依据规划大面积补楼。通往该院的接驳线约 15 米在校界外，连接东门与公共道路 |
| SCUPI，南区教学楼 | [2024 年北楼启用](https://scupi.scu.edu.cn/?p=16682)及 [2025 年南楼教学](https://scupi.scu.edu.cn/?p=20075)核实名称与使用情况。两座体量以 OSM 地块、屋顶和校方方位为依据，内院、长宽与层数估算 |
| SCU、HQ，南区生活区 | [2025 年宿舍投入使用](https://www.scu.edu.cn/info/1203/38371.htm)、[南区食堂开餐](https://hqbzb.scu.edu.cn/info/1178/10514.htm)、[食堂下沉广场](https://hqbzb.scu.edu.cn/info/1023/9016.htm)、[2026 年过街天桥运行](https://www.scu.edu.cn/info/1207/40203.htm)。按两组同日不同视角的 Sentinel-2 观测及秋冬阴影保留三处高层宿舍体量，使用同一组团名，不推断楼号。食堂、广场及天桥的位置、宽高和支路均为估算。根据[幼儿园介绍](https://hqbzb.scu.edu.cn/bmgk/jgsz/zx/jayey.htm)，毗邻幼儿园不计作南区宿舍 |

### 2026-12-14 补查

- 结合[多时相卫星影像](ROOF_EVIDENCE.md)补足匹兹堡学院南楼北缘，校正艺术教育中心的屋顶范围、铺装和西侧步道。两处的轮廓和楼层都含估算。科研楼 `e-nw-research` 另记 `minFloors`，学校新闻可确认有十楼。训练中心 `e-engineering` 用 `designRidge` 区别设计屋脊与估高。门前、实验区和东园宿舍的短接道与铺装在场景处理时生成，未写回原始路网。

- [校方位置平台](https://gis.scu.edu.cn/)在 [w1054316581](https://www.openstreetmap.org/way/1054316581) 地块能辨认两排低楼。[校内办公目录](https://www.scu.edu.cn/info/1852/33293.htm)提到江安校区保卫办二楼。按同一组团估绘两块低楼和院间步道。楼层只按资料支持的下限估计。步道路面至楼体最小间隙约 1.65 米。
- [文襄楼](WENXIANG.md)以校方示意图和 [w484339151](https://www.openstreetmap.org/way/484339151)、[w484339152](https://www.openstreetmap.org/way/484339152) 为参照，补绘四段步道约 447 米。最小净距约 1.53 米。五条短支路作为门前铺装，保存在 [prepare.py](../scripts/prepare.py)，不计入 36 段。东院两个不明小框未按楼房处理。
- [南区食宿](SOUTH_LIVING.md)依据 2026 年 5 月 5 日、7 月 24 日两组反向观测，结合秋冬屋顶阴影复核。10 米分辨率只能用作筛选。原来估计的 A 处与开敞地视差相近，秋冬又大多落在相邻高楼的阴影内，不再作为独立楼体。B、C、D 均表现出相对地面的明显位移。食堂移至北侧白色开敞地以南约 30 米的蓝色屋面附近。广场边界与学院地块留约 0.6 米间隙，离食堂约 1.02 米。D 处至东侧路面最窄约 0.88 米，均指模型距离。
- 复查剩余 Overture 候选中超过 450 平方米的 11 个面，包括运动场、旧工地、停车区与已覆盖体量，暂无充分证据新增大型独立校舍。北侧水工区另有一处小面难以分辨是棚架还是建筑，暂不采用。启智楼南侧重新核对图 M 和 G 后，补入[两处低屋](EAST_SERVICES.md)，合计约 217 平方米。东侧二期及规划田径场仍按资料中的开放用地。球场和绿地可能已发生变化。南区球场南侧的幼儿园按[后勤介绍](https://hqbzb.scu.edu.cn/bmgk/jgsz/zx/jayey.htm)归毗邻地块，与大学宿舍区分。菜鸟驿站 [w950228545](https://www.openstreetmap.org/way/950228545) 有约 139 平方米超出 OSM 校界，最远约 2.35 米。建筑与校界各自保留，不能由此草拟实地围墙。

另外 9 个通过卫星影像和示意图估算的体量及新增道路、铺装和运动场采用 `confidence=estimated`。所有新增建筑的 `floors` 与 `kind` 用于三维建模，`floorSource=estimated` 明确区分公开层数。地物内部编号不作为校方编号。补充层按 ODbL 1.0 提供，原始资料的署名、许可及使用限制见上述各来源。

其他核验途径也有覆盖限制。[Google Open Buildings V3](https://sites.research.google/gr/open-buildings/) 的 [分块清单](https://storage.googleapis.com/open-buildings-data/v3/score_thresholds_s2_level_4.csv)中无校园对应的 S2 Geometry 四级格 `36f`。[Microsoft Global ML Building Footprints](https://github.com/microsoft/GlobalMLBuildingFootprints) 的[索引](https://minedbuildings.z5.web.core.windows.net/global-buildings/dataset-links.csv)中无九级 QuadKey `132030031`。[OpenAerialMap 范围查询](https://api.openaerialmap.org/meta?bbox=103.9859,30.5528,104.0119,30.5677)未返回影像。未引入许可受限的 [GlobalBuildingAtlas](https://github.com/zhu-xlab/GlobalBuildingAtlas) 高度产品。

## 五、重建与复核

以下为云端维护命令。浏览者无需安装工具。默认使用离线快照，站点编译无需 Python。

```sh
python3 -m pip install -r scripts/geo/requirements.txt
python3 scripts/geo/extract.py
python3 scripts/geo/additions.py
python3 scripts/geo/check.py
```

2026-12-14 UTC 在新建的 Python 3.12 环境安装锁定依赖，验证两个 GeoJSON 文件离线重建逐字节相同。补充层通过校界、原有建筑、水面、渠道与道路宽度检查。环湖步道中心线与底图水面的最短距离约为 6.31 米。天桥两端与接入步道相接，跨过川大路两条道路中心线。上述测试检查几何关系，最终渲染的高度、碰撞及通行动线需另外测试。

另有可选[上游审计脚本](../scripts/geo/verify_overture.py)，在安装 `pyarrow==26.0.1` 后执行 `python3 scripts/geo/verify_overture.py`。本次在线读取约 8.92 MB 的三个 HTTPS 区段，与 GeoParquet 逐条核对了 15 个要素的几何及来源字段。Overture 按月轮换，旧分片到期后此在线审计可能失效，离线构建和测试仍使用本仓库的小摘录。不得使用最新分片替换旧分片后直接沿用其字节偏移。

更新源数据时优先使用已有的同范围 OSM XML 摘录，传给 `--import-xml 路径`。脚本还提供单次小范围 `--refresh`，应遵守 [OSMF API 使用政策](https://operations.osmfoundation.org/policies/api/)，当前网站和自动构建均不会触发该请求。更新后检查所有差异，尤其是新关系、多部件外环、变更的名称与被替换的 id。检查脚本针对当前快照设置了明确的比较基准。

## 河岸屋顶与道路之间的净距

[场景道路规则](../scripts/geo/streets.py)只在本地米制坐标中调整。原始 GeoJSON 和 OSM XML 保持原几何、名称和标签。河东 `w599652562` 在模型中估宽 5.6 米，河西 `w484339172` 估宽 5.4 米。河西道路第一段原先直穿拱棚外廓，场景中在 (−455.58, −578.11)、(−435.60, −505.82) 增加两个缓弯。生成脚本和离线净距核查共用同一条线。原面与屋顶尺寸见[六座西岸建筑](WEST_HALLS.md)。尺寸和转角只服务三维表现，现场道路仍待核实。

## 跨水车道表层

最早用整块石面封住水道上方的桥。车道面位于模型 0.045 米，桥板顶面为 0.125 米，标记在 0.144 米。实际画面上一段沥青路会突然变成浅色石板，仍能看到路面标线。按原有的行车和桥面范围修复。

[离线裁切](../scripts/geo/decks.py)在所有道路边界调整后求 `drive` 与 `roaddeck` 的交、差。分别保存为可选的 `deck.road` 和 `deck.stone`。切口多保留几位小数使端点落在已有斜边，不能据此认定测绘精度。浏览器把 12 块车行顶面和 25 块石边在同一高度沿切口拼起来。沿用路面和石板已有的绘制批次，外侧壁、底板和通行碰撞继续使用完整投影。桥梁、涵洞和横跨窄沟的边缘都可能被归为 `roaddeck`。

11 块投影合计 11,276.49 平方米，车行表面 7,820.03 平方米。与原有道路和桥的准确交集相比，对称差合计小于 0.00004 平方米。同 `71c91f7` 逐项比较，新增 13,558 字节的分区字段，原有 591 个地面范围、198 条道路折线、植物、建筑及水岸未改。[自动检查](../tests/surfaces.ts)比较每块桥面绘制后的三角形与原面积，每 0.25 米以内检查一次标线的左右边缘是否留在沥青内。路材是根据校园主路和白石桥照片作的类型推断，没有每座桥近照。
