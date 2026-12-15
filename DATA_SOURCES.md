# 资料、许可与精度

## 地理基底

© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) · [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/)。从 [OSM API](https://api.openstreetmap.org/api/0.6/map?bbox=103.9859,30.5528,104.0119,30.5677) 提取，校界为 [way 342761481](https://www.openstreetmap.org/way/342761481)。社区数据可能过时。保留可复现的最小 OSM 摘录和派生 GeoJSON，按 ODbL 1.0 提供该数据库和改动。[主站](https://www.openstreetmap.org/) 与 [Overpass Turbo](https://overpass-turbo.eu/) 可查看，实际矢量来自前述只读地图 API。未使用在线地图瓦片。

以东经 103.999°、北纬 30.560° 为原点，在 WGS84 椭球上按原点的经纬弧度系数转换，东为 X 正、南为 Z 正、上为 Y 正，单位为米。未混合 GCJ-02、BD-09。水面内环保留为岛，建筑内环保留为院。面积与长度为原始图形计算值。校界约 214.83 公顷，121 片建筑面合计投影约 20.42 公顷。这个占地比例不能当作对现实建筑的完整率。西北、东边及南区有资料空白。

## 校方图文

下列页面已于 2026-12-14 UTC 访问核对，均返回 HTTP 200。图像仅供目视核实，著作权归原权利人，仓库和网站不收录这些图片、截图或摄影纹理。

- [校方校园地图](https://www.scu.edu.cn/info/1356/2435.htm)和[国际交流处辅助图](https://global.scu.edu.cn/oso/article/index/1092?lang=zh)含江安图，区分现有、在建和规划。示意图不作为直接经纬度依据。
- [楼宇与道路命名](https://www.scu.edu.cn/info/1182/1807.htm)的江安部分核对明远楼、易明楼、启明楼、启智楼、水明楼等。注意望江也有教学楼，[基础教学楼](https://www.scu.edu.cn/info/1876/34857.htm)的望江照片不能移用到江安。
- [宣传部校园风景](https://xcb.scu.edu.cn/xczy/xyfj.htm)中的[长桥](https://xcb.scu.edu.cn/info/1029/1700.htm)、[校门](https://xcb.scu.edu.cn/info/1029/1701.htm)、[图书馆正面](https://xcb.scu.edu.cn/info/1029/1702.htm)、[临湖侧](https://xcb.scu.edu.cn/info/1029/1703.htm)、[教学楼](https://xcb.scu.edu.cn/info/1029/1704.htm)、[水上报告厅](https://xcb.scu.edu.cn/info/1029/1705.htm)用于观察外观。另与[东校门](https://www.scu.edu.cn/info/1876/34854.htm)及[第一教学楼](https://www.scu.edu.cn/info/1876/34851.htm)交叉核对。

## 置信度

- 公开记录指带 id 的 OSM 几何、校方命名或其他注明的公开记录，并非现场测量。
- 照片推断只适用于参考画面可见的形态、色彩、数量与相对比例。
- 估算包括未标楼层、所有未给定的高度、不可见立面、简化地形、植被、小品和示意性铺装。没有现场实测。对未知名称保留为空，资料不足时不虚构专名。

详见 [OSM 覆盖报告](docs/OSM.md)。原始建筑无互相压叠。西园车道 w604500132 和两处商业实体的交集从渲染路面裁掉。未来游泳馆由[校方新闻](https://www.scu.edu.cn/info/1794/35390.htm)确认建成，外轮廓按 OSM 的运动用地 w1174250744 内缩估算。水上报告厅下方的明远湖岸按照片可见立柱作局部修正。东校门校界入口与门内三拱牌楼分开，位置按[后勤部说明](https://hqbzb.scu.edu.cn/info/1179/11705.htm)、道路和景观水道相对关系估算。江安[第一基础教学楼](https://www.scu.edu.cn/info/1207/11386.htm)在导览中按启明楼别名处理。

## 补充与模型

- 校界内另保留 24 处有证据的补充建筑体量，含 15 处交叉核对的 Overture（East Asian Buildings）轮廓与 9 处估计轮廓，见 [additions.geojson](data/geo/additions.geojson)。加上 121 片 OSM 建筑面和 1 处游泳馆推定面，共建模 146 个体量。现场独立楼栋数仍需核实。全量来源、时间、边界及验证方法见 [OSM 与补充层](docs/OSM.md)。
- © OpenStreetMap contributors · [Overture Maps](https://overturemaps.org/attribution/) (ODbL 1.0) · [Qian Shi et al., 2023](https://doi.org/10.5281/zenodo.8174931) ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)，截取、投影、取舍及校正) · Contains modified Copernicus Sentinel data 2026.
- [既有 BIM、VR 及 3D 高校项目核查](docs/RELATED_PROJECTS.md)、[实景证据清单](docs/PHOTO_REFERENCES.md)、[图书馆](docs/LIBRARY.md)、[东门与长桥](docs/AXIAL.md)、[启明楼与明远楼](docs/TEACHING.md)。
- 近景材质采用 [OSM2World 标准样式](https://github.com/tordanik/OSM2World-default-style/tree/3d82b2e97ae924b8e6599ed6664e407e9fe5ed30) 中公开的 Grass-2048 与 [ambientCG](https://ambientcg.com/) 的 Asphalt003、Bricks029、Concrete034、PavingStones072、Plaster002 法线纹理，适用 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)。在云端从已记录的版本校验原始 Git 对象摘要，缩放压缩为 WebP。[素材版本](data/cc0.json)和[重打包脚本](scripts/materials.py)随项目提供。
- 树形、灌木、地面遮蔽及夜间照明分布使用程序生成。树种与冠幅参照湖岸、道路实景。校园外部只作空间背景，不据此判断具体建筑和位置。

正式名称、位置、别名及个别不确定范围见[校区地图核验](docs/CAMPUS_MAP.md)。[名称表](data/official.json)在原始 OSM ID 上保留依据及置信度。层数公开值与渲染高度分开，图书馆据设计方 6 层，东园三食堂据校方 4 层，明远楼按楼层线索与照片透视估算檐口约 37.6 米。

### 运动场、餐饮、实验楼与周边

实地影像的判读方法与模型不确定性分别记录在[运动场地](docs/COURTS.md)、[体育馆和游泳馆](docs/ARENA.md)、[西园和东园餐厅](docs/COMMONS.md)、[启智与水明两座实验楼](docs/LABS.md)。[校外地理背景](docs/CONTEXT.md)包含 OSM 和 Overture 的邻域数据。区域高度参考 © DLR/EOC, WSF® 3D v02 Building Height，[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)，已裁切格网并结合地块估高。数据主要反映 2011–2013 年的高差和 2017–2019 年的聚居区掩膜，不用于指定校内单栋楼高度。

### 地标、通行面与绿地补订

- [校园公共空间](docs/LANDSCAPE.md)依据学校全景重建南大门、白石桥、文化长廊与青春广场。[学院楼](docs/COLLEGES.md)说明筑景楼、易明楼和法学院入口。翰雅楼的种植屋面与临河通廊结合[艺术学院照片](http://art.scu.edu.cn/en/College_introduction/Today_s_Campus.htm)和校方全景推断。建筑高低、坡度、立面与道路细部都没有现场测量。
- 东园四舍采用[校方关于 17 层学生公寓的记载](https://www.scu.edu.cn/info/1207/12556.htm)，西园组团依据[共享资源中的庭院照片](https://commons.wikimedia.org/?curid=52426098)和楼体围合关系推断，六栋宿舍组团涉及九块地理轮廓。仅用于对照，未发布原图。名称和幢号沿用校内资料与公开地图。
- [Sentinel-2 派生绿度](docs/VEGETATION.md)由三期观测合成。按 10 米网格双线性取样，用作树林生长密度和高度的权重，校方照片可辨的绿篱、行道树和楼体仍优先。Contains modified Copernicus Sentinel data 2026. 未发布原始卫星影像。
- 校内补充铺地、绿化区、门前台阶及人行横道分别依据公开照片、主楼朝向和路口形状推断。标线只用于视觉辨识和步行导览，不能作为交通指引。几何生成见 [prepare.py](scripts/prepare.py)、[markings.py](scripts/markings.py) 和 [landscape.py](scripts/landscape.py)。

[翰雅楼和美术馆](docs/HANYA.md) 与 [东西园宿舍](docs/RESIDENCE.md) 单列建筑特征、拍摄机位、缺少证据的部位及模型误差。西园树木高度靠近旧照片局部采用低矮树冠，不能据此推断今日树龄。树木贴图用[自编脚本](scripts/trees.py)生成三维枝干、叶片以及两方向的遮光，再从空中和侧面分别投影打包。六种树形、两种灌木形态只表达景观层次。

[启明楼其余三翼与连廊](docs/WINGS.md)按校方全景、图示和院落朝向建模。东侧第 5 层的镂空、连续钢棚与树池分别按可见结构还原。楼高、跨距、角度和树池间距为估计。

[道路与岸线复测记录](docs/GEOMETRY_AUDIT.md)给出检查范围与对应数据摘要，并单列桥梁下方、商业街连廊、西园支路和建筑悬挑。模型中的行人和自行车均为程序绘制的虚拟角色，不采集人像和实际出行记录。数量、服装、行走速度与路线用于表现空间尺度。

步行近景用[同一树形的枝条和叶簇生成器](scripts/near_trees.py)整理六种树的枝条坐标，叶片纹理由几何图形绘制。按 [1701 号东门照片](https://xcb.scu.edu.cn/info/1029/1701.htm)和[1702 号图书馆照片](https://xcb.scu.edu.cn/info/1029/1702.htm)调整入口树位、树下花池和地面颜色。只对照形态，树木数量、树种、枝干弯曲、树高和树干白漆高度均为美术近似。原始参考图未放进部署包。

### 逐栋状态及最近补订

[逐栋状态](BUILDING_STATUS.md)汇总 144 个建筑面。记录含官方名称依据、各自的中心、轮廓来源、层数与高度处理、源码链接及待核实项。使用[分组函数](src/model/registry.ts)与[生成器](scripts/inventory.mjs)保持一致。地图多边形拆分产生的 .1 等后缀沿用原要素证据。

[东门入口](docs/GATE_GARDEN.md)、[湖岸](docs/SHORE.md)、[匹兹堡学院与灾后重建学院](docs/SOUTH.md)、[行人和自行车](docs/VISITORS.md)分别记录来源、建模依据与检查方法。匹兹堡学院南北楼轮廓基于校方、用地与卫星资料推断。灾后重建学院的三栋楼沿用楼群名。行人与骑行路线仅表达空间尺度和校园活动。

### 广场、导览与服务设施

- [知识广场铺地](docs/PLAZA.md)用[江安俯视图](https://www.scu.edu.cn/info/1935/35705.htm)与[图书馆广场正面](https://xcb.scu.edu.cn/info/1029/1702.htm)核对双线、草坪、入口弧带和圆纹。保留广场原始步行路径，画面在广场铺装范围内取消重叠的浅色直线。双线端点和铺装缝为图像推断。
- [校园路牌](docs/WAYFINDING.md)参考[校方照片中的明远大道牌](https://www.scu.edu.cn/info/1207/22293.htm)与道路矢量。三个路名牌和八个双向牌的位置、箭头和排版为虚拟漫游设计。现场位置及开放情况未知。
- [江安校医院与瑞升网球训练中心](docs/SERVICES.md)对照[体育学院场馆资料](https://pe.scu.edu.cn/info/1058/1052.htm)、[校方比赛照片](https://pe.scu.edu.cn/info/1060/3051.htm)、[另一组比赛现场](https://pe.scu.edu.cn/info/1060/3303.htm)和学校位置服务平台。江安有四片室内网球场，球馆的双排张拉膜、医院入口与两翼层数结合照片推断，顶棚与檐口高度为估算。
- [水景与夜间照明](docs/WATERSIDE.md)区分有据的池面、岸线与推断的喷头、灯距、光晕、水生植物。东门内排树冠缩窄，依照宣传部 1701 号照片留出三道拱门的视线。柳枝纹理来自几何绘图。绿化均未调查单株。

### 文襄楼与南区校正

- [文襄楼七个面](docs/WENXIANG.md)采用学校[楼群实景](https://www.scu.edu.cn/info/1794/35386.htm)、位置平台及[文学院](https://wenxue.scu.edu.cn/)的参考画面。区分效果图、实景和示意图。楼群保留法学院既有模型，附楼 536 的单层屋面只由轴测示意图估计。楼门与支路位置未经测量。
- [南区食宿及下沉广场](docs/SOUTH_LIVING.md)综合学校报道、后勤公告与 [Sentinel-2 L2A](https://registry.opendata.aws/sentinel-2-l2a-cogs/) 多期相对位移和阴影。剔除原高层候选 A，保留 B、C、D 的三处估算体量。影像分辨率 10 米，无法推断具体楼号和门窗格数。台阶、护栏及井口尺寸为场景设计。Contains modified Copernicus Sentinel data 2026.
- [地理复查](docs/OSM.md)另补两排办公楼和五段步道，说明用地面、楼层资料、校界误差及未采纳轮廓的依据。东园一至三舍沿用六层高度估计，修正了东西园分组。东门地面与内排树冠再次参照 1701 号照片调整。

### 东北部与匹院楼影复核

[艺术教育中心与匹院南楼的屋面判读](docs/ROOF_EVIDENCE.md)保留了影像日期、波段、样点选择、对照区和方向校正方法。学校[现场报道](https://www.scu.edu.cn/info/1207/28729.htm)可核实项目和校区，定位采用校方图示和已有道路。中央高体约 56 米是几组观测相符的估计，不能由此确定实际层数。南楼亮带可由加深约 18 米的屋面解释，也可能包含平台或另一种附属空间。地面轮廓和卫星看到的屋顶有视角差异。Contains modified Copernicus Sentinel data 2026.

### 东园宿舍、科研楼与实验车间

- [东园一、二、三、七、八舍](docs/EAST_RESIDENCES.md)由校方平面图、位置平台和宿舍照片交叉核对。低层和折角公寓采用约六、十六层的估计。八舍影长给出了相对高度范围，无法从十米像元确定楼层和百叶位置。补设的宿舍门前连道属于模型铺装。
- [实验厂房、训练中心和西园服务用房](docs/WORKSHOPS.md)依据校方位置平台、化学工程学院[建设方案](https://ce.scu.edu.cn/info/1087/4221.htm)、[揭牌现场](https://ce.scu.edu.cn/info/1012/10673.htm)等。保留训练中心 15 米的设计屋脊和三座白色厂房的两排窗。排窗数量不能决定楼层数。西园用途未核实，未加商户题字。
- [多学科交叉研究创新大楼](docs/RESEARCH.md)综合校方[入口实景](https://ccs.scu.edu.cn/info/1012/2276.htm)和[楼层记录](https://ccs.scu.edu.cn/info/1012/1974.htm)。资料可确认主楼至少十层，46.2 米按模型估算，西翼高度和两楼之间的架空通廊由公开图像推断。
- [多学科交叉融合平台及艺术教育中心](docs/ARTS_CENTER.md)把 56 米的高体和约 17 米的低翼分开建模。保留了缺少外观证据的部位和判断依据。中央高体的层数、两翼的连通形式和玻璃窗格都没有精确测量。
- [南区下沉广场](docs/SOUTH_LIVING.md)的树池、木条座椅和下层花池是参照江安校内其它广场设计的景观。入口方向和地下店面不代表真实商户信息。

### 暂停时另存的候选资料

以下调查在用户暂停前已完成或部分完成。详见[阶段草稿索引](https://github.com/Lyl101010/SCU-Jiangan-3D/tree/79beee7ab4a4ef7f6096cfeb2e2d584a9783b15f/drafts/pause-2026-12-14)。尚未计入正式版的 61 个专项建筑面。

- [建环学院公开介绍](https://acem.scu.edu.cn/info/1074/8805.htm)、[修缮报道](https://acem.scu.edu.cn/info/1004/10488.htm)与校方图示支持重新判断土木结构和基础力学实验楼的高低与朝向。三面代码初稿尚未接入。面积和排窗不能独立确定屋脊和层数。
- [快递服务中心照片](https://hqbzb.scu.edu.cn/info/1178/10967.htm)、[驿站报道](https://hqbzb.scu.edu.cn/info/1178/10829.htm)用于辨认立面。收发室、迎宾楼和西园三处屋面依据校图、OSM 与已有 Sentinel-2 资料推断。无近景资料的部分待核。
- [新能源与低碳技术研究院](https://inelt.scu.edu.cn/yjyjs/yjyjs.htm)、[院方入口照片](https://inelt.scu.edu.cn/info/1013/2040.htm)及[学校建设通报](https://www.scu.edu.cn/info/1207/17707.htm)是主楼外观依据。扩建候选与西北部分楼号仍不确定。校方图示文字与地图的纳米楼分栋有冲突，尚未改名。
- [西园宿舍资料](https://hqbzb.scu.edu.cn/info/1025/3070.htm)、[八舍](https://hqbzb.scu.edu.cn/info/1020/8757.htm)、[十舍](https://hqbzb.scu.edu.cn/info/1020/7179.htm)及校方位置图用于记录 19 组、39 面候选方向。分组和拟入口保存在暂停分支。真实位置和颜色仍需核对。
- [截图](docs/SCREENSHOTS.md)全部为本项目自行渲染，保留画面归属和地图署名。草稿只保留判断记录、必要坐标与代码，校方实景、受限影像、原始下载和登录信息均未上传。

### 继续复核实验楼与教学附房

- [土木结构、基础力学与内院东楼](docs/MECHANICS.md)按建环学院资料区分实验室面积、地图占地和模型估计面积。已知大开间主厅的高度与附屋层数分别处理。校图中的“综合楼”与公开底图名称有出入，沿用推断等级。
- [新能源与低碳技术研究院](docs/ENERGY.md)可见五层窗排，北偏东的扩建候选与公开的扩建体量相似，证据不足以确认楼号。保留两面间隙与候选楼空名。两组资料对应外部导览，均未使用施工模型。
- [服务建筑](docs/MAIL.md)按学校后勤处快递中心实景、校方轴测图、运动场和河岸轮廓校对。收发室与迎宾楼仅按图示估算。西园三处补面按 2023 至 2026 年的蓝红通道差值选择保守的屋面色调，不据此命名。

### 2026-12-15 UTC · 宿舍与西北组团

- [西园院落](docs/WEST_COURTS.md)分别登记 19 组 39 面。后勤部八舍、十舍带号照片用于校正院门、球灯、栏杆、墙色和窗台。同批次院落沿用校图相对位置和真实底面，照片没有显示的门位及立面按同类楼推断。另 6 面仍由原模型生成。
- [西北低厅](docs/NORTH_HALLS.md)结合校图配准、两组视差和季节阴影判断相对高度。纳米楼在校方位置图上指向支路东北侧，公开地图的三个同名面位于西南侧。两种来源分开保留，只指向楼群。补面来源沿用 Overture、EAB 署名。Contains modified Copernicus Sentinel data 2023–2026.
- 对照[新能源院首页](https://inelt.scu.edu.cn/)正面照片，在建模的南向铺地前后加入 11 株高低不同的小树，保留台阶和坡道两条通路。树种、树位和高度均为场景估计。

### 西侧场馆与东园研究中心

- [艺术与媒介及体育楼](docs/RECREATION.md)结合艺术学院照片、体育学院运动会组照和学校运动场图片，校正两组建筑的坡顶、红墙、廊柱和二层栏杆。层数和估高只描述外观。
- [喜马拉雅文化及宗教研究中心](docs/EAST_SITES.md)的深色墙面、竖窗、题名景石与格栅依据历史文化学院公开照片。屋脊与低厅位置来自校图和地理轮廓。服务中心与启智楼附近的小型建筑只有几枚 10 米像元，保留普通外观。卫星核验沿用前述 Sentinel-2 许可与署名。
- 西园 19 条院门步道根据现有道路、楼间缺口和院落方向增加。宽 2.8 米为绘制值。铺装只用于虚拟漫游。位置、通行方向和出入规则均未经现场确认。

### 西北支路与水明楼东院

- [西北支路校核](docs/NORTH_HALLS.md)沿用两条 OSM 道路的原始标签和中心线。按禁行机动车标签和可用净距分别估宽 5 米、6 米。新增门口铺地与支路仅为导览估计。
- [2013 年校方命名图](https://www.scu.edu.cn/__local/5/21/49/0739AA49E0DAD1C5B9AB57BFA51_4C1A6745_25FF8B.jpg?e=.jpg)、[2018 年校图](https://www.scu.edu.cn/info/1356/2435.htm)和[校方位置平台](https://gis.scu.edu.cn/)均显示水明楼东院的低矮弧翼。OSM 的 `w681334496` 与 `r9454823` 内环共享四个节点，连续共边约 50.32 米。按相连低翼介绍，保留原编号、空名和两个独立轮廓。

### 水工楼群与街道

- [水电实验基地](docs/HYDRAULICS.md)核对学校公开名录、学院楼层资料、校方标签与卫星图。折角楼的第三层有组团线索，北边长楼的两层是图示估计。只表现公开外观，保留名称与分栋对应的不确定性。图像不随网站发布。

### 日落、灯光与水面

- [黄昏与夜景](docs/EVENING.md)逐条列出江安校门、长桥、图书馆和明远湖的校方照片。观察门洞内天空、几排窗的明暗关系、灯下铺装与水面，均由代码重建。光强、点亮窗口和开灯时间为推断，未使用原照片作为网站纹理。

### 江安河西岸

- [六座拱棚与低屋面](docs/WEST_HALLS.md)采用 OSM 与 Overture 项目补面、校方轴测图和多季遥感。仅在图上可见白色拱棚与柱间空隙的区域采用开放外观，开口保留碰撞。地理编号、名称、模型形态和外观估高分别登记，使用原有 ODbL、CC BY 与 Copernicus 署名。

### 西园院路与地面遮蔽

- [西园院内环境](docs/WEST_COURTS.md)按校图中绿地位置、后勤照片和模型内 66 处门廊估计。新增支线使用相对院门的本地坐标，原始轮廓和号舍关系不变。西园及河岸重建后同步生成地面光照、地图和植被分区。
- [东岸水电实验基地](docs/HYDRAULICS.md)的校方标注在 175 种定位复核中都落在长楼，单栋楼号的依据仍然不足。公开资料仅能确认组团名及部分楼层。相邻两条支路的宽度和弯折按轮廓净距推断，见[来源与街道](docs/OSM.md)。

### 西北实验楼及启智路南侧

- [西北四处楼面](docs/NORTHWEST_LABS.md)采用校方校园图、位置平台、早期建设记录、2025 年名录和多季卫星资料。把楼群依据与单栋名称分开。前后楼高和开窗只作外观推断。
- [启智路两处小屋](docs/EAST_SERVICES.md)按校图、位置平台和 Overture 两个候选面定位。与更西的折角楼及东园服务点分别核对。所用 15 条 Overture 建筑记录均从同版公开 GeoParquet 复查，提取、许可和署名见[地理底图](docs/OSM.md)。

### 西园楼前和南门接路

- [西园支路](docs/MARKET.md)由校方地图、位置平台的街景和存档 OSM 共边核对。南门用现有[门体和基座](docs/GEOMETRY_AUDIT.md)限定开口。场景分段只影响当前可见路面和行走取样，不添加未经核实的穿楼连通关系。

### 西北与西园低屋

- [六个面](docs/LOW_ROOFS.md)的墙线回指既有 Overture 摘录，校方位置平台只作目视和配准。长屋的 12 景真彩色蓝减红均值均为正，保留浅色冷调。西园十九舍旁两个小面的样点数量有限，采用较保守的暖灰和浅灰。保留原始署名，未发布影像裁片。

### 图书馆正面再次配准

- 继续使用[宣传部正面](https://xcb.scu.edu.cn/info/1029/1702.htm)、[校方斜视](https://www.scu.edu.cn/info/1935/35705.htm)、[临湖立面](https://xcb.scu.edu.cn/info/1029/1703.htm)、[夜景](https://www.scu.edu.cn/info/1935/35707.htm)和校方可视化平台的门前场景。新增[七处二维参考点与适用范围](docs/LIBRARY.md)，标注可移动桌椅和伞。图像仅目视参考，未下载到网站、作为纹理或随测试分发。

### 西园八舍与十舍门前对照

- [校后勤保障部八舍照片](https://hqbzb.scu.edu.cn/info/1020/8757.htm)用于拟合球灯、门柱、标牌与门前视角，估计灰砖方向和圆形盖板。照片中门扇关闭，导览为通行而打开。门柱间距、铺砖尺度、服务窗构造和墙缝为估计。保留[十个参考点与方法](docs/WEST_COURTS.md)，不上传照片、海报、人物或门牌以外的联系信息。
- [十舍拼图](https://hqbzb.scu.edu.cn/info/1020/7179.htm)核对门内低檐、右侧杏色墙、端楼的双列阳台。两舍地面均按各自 OSM 楼角和模拟门轴裁切，八舍场景的铺装颜色也用于十舍近处。管线走向、实际检修设施分布和建筑内部均未知。

### 明远楼正面与斜看台阶

- [学校可视化位置服务平台](https://gis.scu.edu.cn/)的江安校区教学全景。已留存[39 项目视取点](data/mingyuan.json)和[拟合过程](docs/MINGYUAN.md)。三组取景来自同一点，只能约束角度。石阶、雨棚、玻璃、绿篱和照明根据外观及比例推断，不发布全景文件。校方图像仍归权利人所有。
- 楼角沿用 [OSM 604461376](https://www.openstreetmap.org/way/604461376)，路轴沿用 [OSM 604463300](https://www.openstreetmap.org/way/604463300)。门前铺地的材质分界、地下设施、窗帘和灯具没有实测。

- 明远楼门前石板的[间距与圆盖位置推算](docs/MINGYUAN.md)使用同一全景，未引入新底图。程序树纹理、窗帘、灯具、夜景、门前铺面起止边界与接缝是视觉近似。保留原道路和斑马线，移除与前场冲突的程序生成物。

### 易明楼楼层与横带

- [校史中的江安综合楼](https://www.scu.edu.cn/info/1892/35112.htm) · [校内办公目录](https://www.scu.edu.cn/info/1852/33293.htm) · [B 座 308](https://www.scu.edu.cn/info/1202/2858.htm) · [综合楼 C-407](https://www.scu.edu.cn/info/1182/2128.htm)。只使用建筑名称、座号、楼层线索，未保存个人信息。
- [横带复查](docs/COLLEGES.md)沿用明远楼全景，按 [OSM 604461377](https://www.openstreetmap.org/way/604461377) 边线和已有相机估计间距。五层完整立面与底部矮带按外观推断，不能确认整组建筑的房间或实际标高。

### 启明楼与悬挑报告厅三向复核

- [教学楼 34851](https://www.scu.edu.cn/info/1876/34851.htm)和[宣传部 1704](https://xcb.scu.edu.cn/info/1029/1704.htm)图片相同。结合[报告厅 34850](https://www.scu.edu.cn/info/1876/34850.htm)、[桥面近景 35749](https://www.scu.edu.cn/info/1935/35749.htm)手工标注三个方向。另以[静水侧面 35708](https://www.scu.edu.cn/info/1935/35708.htm)核对窄窗、[江安镜语 40421](https://www.scu.edu.cn/info/2077/40421.htm)核对上部竖框间距和下部红色窗带。
- [拟合条件与局限](docs/TEACHING.md)。只保存手工读数和数学方法。位置基于 [OSM 604436540](https://www.openstreetmap.org/way/604436540) 与[明远湖](https://www.openstreetmap.org/relation/9454822)。层号参考 [A601 教室](https://www.scu.edu.cn/info/1207/11386.htm)。未取得实测柱距和结构图。
- 在 34850 中另取 17 处倒影，并结合[《江安红叶》](https://www.scu.edu.cn/info/1935/35706.htm)桥下局部和 35749 岸壁，复核[模型中的水面相对高度](docs/SHORE.md#湖岸和桥下净空复核)。没有湖底测量、桥梁设计图或全年水位资料。
- 同一张 34851 照片的近处砖缝另作[知识广场间距核对](docs/PLAZA.md#启明楼方向的砖缝)。仅记录采样位置和近似周期，网页使用程序绘制的原创铺装。

### 两座运动场馆复查

- [江安体育馆](https://www.openstreetmap.org/way/573621755)取西北广场方向，对照[学校全景](https://gis.scu.edu.cn/)“生活之旅 → 体育馆”。画面内侧楼梯、门前挑檐、环梁和露台可辨。未获取设施内部与背面全套资料。
- [未来游泳馆 2025 年外观](https://www.scu.edu.cn/info/1794/35390.htm)与[2023 年度校方报道第十项](https://www.scu.edu.cn/info/1203/27236.htm)的游泳馆照片从相近位置拍摄。用建成影像核对建筑转角、遮阳片缺口、下层门廊和植栽分布。[2022 年报道](https://www.scu.edu.cn/info/1203/23533.htm)的早期方案图仅用于辨别差异。[2023 年竣工消息](https://www.scu.edu.cn/info/1207/25708.htm)支持项目时间。[OSM 1174250744](https://www.openstreetmap.org/way/1174250744)为运动用地，不能凭该面精确确定建筑位置。保留这项限制。
- 分析仅用公开参考画面，图像留在仓库以外。拍摄角度相近，层高、进深、照片的广角畸变与拍摄位置可能相互影响。

### 游泳馆转角读数

- [2025 年校方近照](https://www.scu.edu.cn/info/1794/35390.htm)按 1300 × 881、[2023 年校方照片](https://www.scu.edu.cn/info/1203/27236.htm)按 794 × 465 读取。记录[两组各 23 个控制点](data/aquatic.json)，只含来源网址、读数坐标和特征名。构图有差异，均为同一侧近景，无法交叉确认背面或绝对比例。
- [复算脚本](scripts/geo/fit_aquatic.py)的 `--screens` 可选参数读取使用者自行合法取得的 2025 年未裁剪照片，取投影到遮阳片平面的亮度重复信号。无图也能核对 46 处位置。网页与常规构建均不需图像或 SciPy。照片与局部检查图均未提交。
- 2025 年画面可辨西侧 B1 标志、入口前低坡扶手、修剪树和柱脚绿篱。入口字母与各处实地使用状态未核准。中英文馆名按外墙“未来游泳馆”和“FUTURE SWIMMING CENTER”核对。

### 江安体育馆正面视点

- [校方全景](https://gis.scu.edu.cn/)“校园航拍 → 生活之旅 → 体育馆”，画面取 1040 × 696，包含交互控件遮住的部分。校方图像仅在本次研究中目视比较，提交[特征读数](data/arena.json)与[独立复算脚本](scripts/geo/fit_arena.py)。照片可见蓝灰金属分格板、外推小窗、独立柱、深色腰带窗、前排银灰色栏杆、门前双层深色折线铺地、折返梯和透空环梁。遮挡和透视影响下，室内细节、门扇数、侧后各面与铺地模数均不作实测。
- 主体按[OSM w573621755](https://www.openstreetmap.org/way/573621755)的 12 个弧段点固定椭圆。照片中五条柱轴线与八条水平线的 40 个候选交点，取 30 个无遮挡或有清晰边缘可定位的点，另列被控件、边缘或转角遮挡的 10 个位置，排除出拟合和统计。倾斜构件上的左檐角、支墩两点和楼梯三点单列作检验。
