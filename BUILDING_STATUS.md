# 建筑建模状态与证据索引

按真实场景的[模型分组](src/model/registry.ts)和[地理数据](public/data/layout.json)生成。名称、楼群归属和证据代码见[校方地图核验](docs/CAMPUS_MAP.md)及[名称表](data/official.json)。点击编号可在正式网站定位，点击建模状态可查看代码。最新提交是否已上线，以[进度记录](PROGRESS.md)与实际部署提交为准。

## 总览

| 范围 | 记录 | 解释 |
|---|---:|---|
| 建筑面 | 146 | 同一楼群可含多个面。同一面也可能包含连体建筑。 |
| 专项模型 | 142 | 单体或成组编写，结合实景、平面和局部估计。 |
| 通用模型 | 4 | 保留轮廓与庭院，以用途和尺度生成材质、窗格、屋面和入口。 |
| 名称交叉核对 | 76 | 可用资料能对应名称，不能据此断言高度已实测。 |
| 仅核至楼群 | 25 | 分栋对应关系仍有不确定性。 |
| 位置或名称推断 | 20 | 查阅补绘与命名依据。 |
| 未命名 | 25 | 数据中保留空名，前端可点击查询编号。 |

X 向东、Z 向南，单位米，中心四舍五入至米。原点 WGS84 东经 103.999°、北纬 30.560°。层数与高度为场景元数据，复杂楼体的局部屋顶、塔尖和附属构件可能超出。无现场实测。S2 代表 Sentinel-2，SCU 为学校资料，SCUPI 为匹兹堡学院资料，HQ 为后勤资料。OSM 轮廓也可能过时。详见[地理记录](docs/OSM.md)和[资料及许可](DATA_SOURCES.md)。

## 非建筑地标

| 对象 | 已建内容 | 仍需核实 |
|---|---|---|
| [东门与长桥](docs/AXIAL.md) | 三拱门、[入口前庭](docs/GATE_GARDEN.md)、两幅桥面、横接与护栏 | 桥板标高、外侧书形石刻题字 |
| [明远湖](docs/SHORE.md) | 水域和内环、草坡、石级、观景平台 | 岸坡断面与平台精确位置 |
| [公共空间](docs/LANDSCAPE.md) | 南门、[白石桥与江安河](docs/RIVER.md)、[不高山](docs/HILL.md)、[景观水道](docs/CANAL.md)、青春广场与[示意喷泉](docs/WATERSIDE.md) | 现状铺地、喷头位置和高度 |
| [知识广场](docs/PLAZA.md) | 环岛、石带、入口圆纹 | 铺装范围与接缝 |
| [校园路牌](docs/WAYFINDING.md) | 路名和导览方向牌 | 牌位、方向和版面为推断 |
| [运动场](docs/COURTS.md) | 球场、跑道、设备和标线 | 场地设备与数量 |
| [地形及植被](docs/VEGETATION.md) | 相对高差、树木、灌木、绿地明暗 | 树位、树种与高程 |

## 逐栋记录

此处的建模状态描述当前源码。几何检查、相机截图和真人设备验证属于不同证据，详见专项说明和进度。修改模型分类或地理数据后，在云端执行 `npm run inventory`。

### [图书馆](docs/LIBRARY.md) · 1 个面

| 地图编号 | 名称 | 命名证据 | 中心 X, Z | 轮廓 | 层 / 米 | 尺度依据 | 建模 | 待核实 |
|---|---|---|---|---|---|---|---|---|
| [w599647565](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w599647565) | 江安图书馆 | 交叉核对 M·N·EN·O·G | -136, 65 | OSM | 6 / 37 | 设计方层数·估高 | [专项](src/model/library.ts) | [八级弧形门阶](docs/LIBRARY_STAIRS.md)、[正面中庭与西窗反光](docs/LIBRARY.md#2026-12-29--正面局部亮度)、[左廊双排石板及雨棚](docs/LIBRARY.md#左廊复核)、侧廊、湖面四段玻璃、午后反光、顶环、低弧下八处柱脚、环内顶盖和南侧草坪错阶有照片校核。门廊进深与遮挡有偏差，庭院进深、底层、转角、阶高和顶盖高度估算 |

### [启明 A 座及报告厅](docs/TEACHING.md) · 1 个面

| 地图编号 | 名称 | 命名证据 | 中心 X, Z | 轮廓 | 层 / 米 | 尺度依据 | 建模 | 待核实 |
|---|---|---|---|---|---|---|---|---|
| [w604436540](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w604436540) | 启明楼A座 | 交叉核对 M·N·EN·O·B·G | -138, 254 | OSM、校图和照片校位 | 6 / 26 | 校图与照片校位·估高 | [专项](src/model/teaching.ts) | [校图和照片校位](docs/WINGS.md#a-座应在什么位置)北移约 10 米，隔湖立面、[交错窗墙与连续竖边](docs/TEACHING.md#d760--从广场斜看窗洞)、[横档与遮光](docs/TEACHING.md#d763--窗框与遮光)、宽窄教室窗、四层密窗带及屋面五组蓝板有照片校核，[正面取景](docs/TEACHING.md#d736--保持相机高度与前景一致)核对 25 处楼体和三条地面线，[金色端墙](docs/TEACHING.md#d744--端墙缺口上方的断线)按六个角点封合，复核[晴天板缝与背光](docs/TEACHING.md#d747--广场晴天与报告厅斜影)，[墙前浅色箱体与支架](docs/TEACHING.md#d775--墙前浅色箱体与支架)按对向照片估位，屋面小间、支架和杆件、[正面柱廊、玻璃门与三级台阶](docs/TEACHING.md#d828--步行时的楼牌和三对玻璃门)、东侧草坪与矮篱、[报告厅的四柱、折板、金色转角和侧窗](docs/TEACHING.md#d791--水上报告厅与桥边通道)、[门厅首层](docs/TEACHING.md#d811--从水边看首层门厅)、[门厅前八段绿篱](docs/SHORE.md#d807--栏杆后面有高有低的树丛)、[石柱投影](docs/SHORE.md#d814--未生成阴影图时步道上的栏杆)与[红墙的砖缝和斜影](docs/EVENING.md#d815--从报告厅看红墙的砖缝与斜影)、[两条采光棚与楼端窗](docs/TEACHING.md#d793--两条采光棚与楼端窗)、[侧门和玻璃转角](docs/WINGS.md#b-门外回看报告厅)、[门前坡道](docs/WINGS.md#侧门的短梯和长坡)、[后墙红色窗洞](docs/WINGS.md#百个红色窗洞)进深、[四组机罩](docs/WINGS.md#四组百叶罩的框架)的叶距与压边、[墙下砖缝](docs/WINGS.md#广场与墙脚)、[靠 D 端首层裁切窗](docs/WINGS.md#右端是否应有外柱)宽度与上层延伸、[银杏步道](docs/WINGS.md#更新树带数据)树距和[两排矮灯](docs/WINGS.md#步道两侧的矮灯)位置、[树下草土和落叶](docs/WINGS.md#银杏树下的四段草土)、[连桥](docs/WINGS.md#斜跨庭院的三座桥)及[桥下入口](docs/WINGS.md#桥头短梯与双柱)、悬挑底板与柱距仍有估算 |

### [启明其余三翼](docs/WINGS.md) · 3 个面

| 地图编号 | 名称 | 命名证据 | 中心 X, Z | 轮廓 | 层 / 米 | 尺度依据 | 建模 | 待核实 |
|---|---|---|---|---|---|---|---|---|
| [w604436541](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w604436541) | 启明楼D座 | 交叉核对 M·N·EN·O·B·G | -67, 274 | OSM 与照片补绘 | 5 / 21.5 | 照片与图示补绘·估高 | [专项](src/model/wings.ts) | [主采光顶和弧带](docs/WINGS.md#三翼采光顶和弧带)及[露台立杆](docs/WINGS.md#三翼屋顶设备及退台)依航拍和临街全景估算，[连桥](docs/WINGS.md#斜跨庭院的三座桥)按墙线交点重建，B、C [短梯和圆柱](docs/WINGS.md#桥头短梯与双柱)据地面照片估算，[桥底与外柱](docs/WINGS.md#桥底与外柱)按晴天外观近似，[D 桥端靠墙承接](docs/WINGS.md#右端是否应有外柱)位置和构造待查，[长廊雨棚](docs/WINGS.md#沿银杏步道的长廊)柱位自 B 向外推断，玻璃墙脚、高差和入口待核 |
| [w604436542](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w604436542) | 启明楼C座 | 交叉核对 M·N·EN·O·B·G | -121, 313 | OSM 与照片补绘 | 5 / 21.5 | 照片与图示补绘·估高 | [专项](src/model/wings.ts) | [主采光顶和弧带](docs/WINGS.md#三翼采光顶和弧带)及[露台立杆](docs/WINGS.md#三翼屋顶设备及退台)依航拍和临街全景估算，[连桥](docs/WINGS.md#斜跨庭院的三座桥)按墙线交点重建，B、C [短梯和圆柱](docs/WINGS.md#桥头短梯与双柱)据地面照片估算，[桥底与外柱](docs/WINGS.md#桥底与外柱)按晴天外观近似，[D 桥端靠墙承接](docs/WINGS.md#右端是否应有外柱)位置和构造待查，[长廊雨棚](docs/WINGS.md#沿银杏步道的长廊)柱位自 B 向外推断，玻璃墙脚、高差和入口待核 |
| [w604436543](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w604436543) | 启明楼B座 | 交叉核对 M·N·EN·O·B·G | -188, 350 | OSM 与照片补绘 | 5 / 21.5 | 照片与图示补绘·估高 | [专项](src/model/wings.ts) | [弧墙分格](docs/WINGS.md#b-座弧墙的百叶分格)、[帘与百叶](docs/WINGS.md#b-座弧墙的透光与倒影)、[桥下短梯与双柱](docs/WINGS.md#桥底与外柱)、[门廊玻璃与楼梯](docs/WINGS.md#十二格玻璃和门台)、[门前六柱](docs/WINGS.md#沿银杏步道的长廊)、[临湖端墙](docs/WINGS.md#临湖端墙和门外短梯)窄竖窗、横窗、花池、[楼顶小屋](docs/WINGS.md#三翼屋顶设备及退台)和[三角采光顶](docs/WINGS.md#三翼采光顶和弧带)据全景估算，[门前长阶和侧坡](docs/WINGS.md#侧门的短梯和长坡)、地坪坡度、旁侧斜面与[空中连桥](docs/WINGS.md#斜跨庭院的三座桥)高度、[桥脚下的两对圆柱与短梯](docs/WINGS.md#桥头短梯与双柱)为估算 |

### [明远楼](docs/MINGYUAN.md) · 1 个面

| 地图编号 | 名称 | 命名证据 | 中心 X, Z | 轮廓 | 层 / 米 | 尺度依据 | 建模 | 待核实 |
|---|---|---|---|---|---|---|---|---|
| [w604461376](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w604461376) | 明远楼 | 交叉核对 M·N·EN·O·G | 135, 347 | OSM | 11 / 37.6 | 照片推断·估高 | [专项](src/model/teaching.ts) | 踏步数、门厅高差、[平台红色遮挡](docs/MINGYUAN.md#d973--平台左扶手)是否长期保留、[后院树列](docs/MINGYUAN.md#明远楼后院的三排树)、前场边界、[连廊进深](docs/MINGYUAN.md#2026-12-22-utc--连廊主框反投影) |

### [学院楼及综合楼](docs/COLLEGES.md) · 3 个面

| 地图编号 | 名称 | 命名证据 | 中心 X, Z | 轮廓 | 层 / 米 | 尺度依据 | 建模 | 待核实 |
|---|---|---|---|---|---|---|---|---|
| [r12537516](https://lyl101010.github.io/SCU-Jiangan-3D/?place=r12537516) | 筑景楼 | 交叉核对 M·N·EN·O·G | -106, -173 | OSM | 6 / 24.9 | 照片推断·估高 | [专项](src/model/colleges.ts) | 背面和内院开间 |
| [w604433535](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w604433535) | 文襄楼·法学院 | 交叉核对 M·N·EN·O·G | 285, -254 | OSM | 7 / 28.8 | 照片推断·分段估高 | [专项](src/model/colleges.ts) | [临水翼](docs/LAW.md)低段约五层、檐高 21.4 米，入口约 22.5 米。高段估高和背面待核 |
| [w604461377](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w604461377) | 易明楼 | 交叉核对 M·N·EN·O·G | 147, 293 | OSM | 5 / 20.26 | 照片推断·估高 | [专项](src/model/colleges.ts) | 各座分界、矮带用途、[内院](docs/MINGYUAN.md#明远楼后院的三排树)、后侧楼层与檐口、[连廊接口](docs/COLLEGES.md#与明远楼的接口) |

### [艺术学院](docs/HANYA.md) · 1 个面

| 地图编号 | 名称 | 命名证据 | 中心 X, Z | 轮廓 | 层 / 米 | 尺度依据 | 建模 | 待核实 |
|---|---|---|---|---|---|---|---|---|
| [w604434193](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w604434193) | 翰雅楼 | 交叉核对 M·N·EN·O·G | -557, 137 | OSM | 4 / 16.5 | 照片推断·估高 | [专项](src/model/hanya.ts) | 细塔、连廊与外阶据照片推断，[南坡](docs/HANYA.md#院名草坡)的立字与 53 级台阶为估算，[三株树](docs/HANYA.md#南坡树冠与通行)按照片布置，[美术馆](docs/HANYA.md#画廊玻璃字牌与门廊)双窗和[通道](docs/HANYA.md#楼下通道与屋顶两层步行)依校方影像重建，[十处采光孔](src/model/artSkylightPlan.ts)含两处直边，[临河廊](src/model/artLoggia.ts)楼梯按照片估算。[展板](src/model/artCourt.ts)为临时场景，图样原创。[入口绿篱](docs/HANYA.md#展廊入口绿篱)按花池弯折和相片估色。[路面嵌条](docs/HANYA.md#展廊路面嵌条定位)按全景反推。[美术馆花园](docs/HANYA.md#园林与步行)树位和石像按照片估计。开口数量和实际开放范围待核 |

### [启智楼](docs/LABS.md) · 1 个面

| 地图编号 | 名称 | 命名证据 | 中心 X, Z | 轮廓 | 层 / 米 | 尺度依据 | 建模 | 待核实 |
|---|---|---|---|---|---|---|---|---|
| [w604461378](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w604461378) | 启智楼 | 交叉核对 M·N·EN·L·G | 316, 177 | OSM | 4 / 20.6 | 照片推断·估高 | [专项](src/model/labs.ts) | 端塔估高与平台进深、院内树行和铺地 |

### [水明楼东院低翼](docs/LABS.md) · 1 个面

| 地图编号 | 名称 | 命名证据 | 中心 X, Z | 轮廓 | 层 / 米 | 尺度依据 | 建模 | 待核实 |
|---|---|---|---|---|---|---|---|---|
| [w681334496](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w681334496) | 未命名建筑 | 未命名 | 95, -105 | OSM | 3 / 12.85 | 院内低翼·层数与高度估算 | [专项](src/model/labs.ts) | 用途与名称、独立名称、层数和弧翼窗格 |

### [水明楼](docs/LABS.md) · 1 个面

| 地图编号 | 名称 | 命名证据 | 中心 X, Z | 轮廓 | 层 / 米 | 尺度依据 | 建模 | 待核实 |
|---|---|---|---|---|---|---|---|---|
| [r9454823](https://lyl101010.github.io/SCU-Jiangan-3D/?place=r9454823) | 水明楼 | 交叉核对 M·N·O·L·G | 40, -64 | OSM | 5 / 22.4 | 照片推断·估高 | [专项](src/model/labs.ts) | 护栏长度、石材、绿化尺寸与树种、[窗框与反光](docs/LABS.md#d955--窗洞的暗部和受光)、[门厅灯光](docs/LABS.md#d962--两处玻璃门和夜景)、内院与端窗、屋面暗格的用途均为估计或待核 |

### [体育馆](docs/ARENA.md) · 1 个面

| 地图编号 | 名称 | 命名证据 | 中心 X, Z | 轮廓 | 层 / 米 | 尺度依据 | 建模 | 待核实 |
|---|---|---|---|---|---|---|---|---|
| [w573621755](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w573621755) | 江安体育馆 | 交叉核对 M·N·EN·G | 433, -93 | OSM | 3 / 25.6 | 照片推断·估高 | [专项](src/model/arena.ts) | 近角与支墩由[两个方向](docs/ARENA.md#2026-12-22--体育馆挑檐的两个观察方向)推断，[柱面](docs/ARENA.md#2026-12-23--体育馆正面明暗)对照全景，远角、背面、环梁进深和灯位估算 |

### [游泳馆](docs/ARENA.md) · 1 个面

| 地图编号 | 名称 | 命名证据 | 中心 X, Z | 轮廓 | 层 / 米 | 尺度依据 | 建模 | 待核实 |
|---|---|---|---|---|---|---|---|---|
| [w1174250744](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w1174250744) | 未来游泳馆 | 仅楼群 M·S | 507, -178 | 运动用地与双图推断 | 2 / 18 | 轮廓与高度估算 | [专项](src/model/aquatic.ts) | 双图核对西梯、四组前阶、遮阳、灯位、[花坛](docs/ARENA.md#2026-12-23--广场花坛位置)和[馆名](docs/ARENA.md#d1007-西侧立体馆名)，[西路树列](docs/ARENA.md#d1009-西路树列与通行)、[门前通行](docs/ARENA.md#d1023-四组门前的净距)已核。门扇、位置、背面与屋面估计 |

### [餐厅](docs/COMMONS.md) · 3 个面

| 地图编号 | 名称 | 命名证据 | 中心 X, Z | 轮廓 | 层 / 米 | 尺度依据 | 建模 | 待核实 |
|---|---|---|---|---|---|---|---|---|
| [w599571305](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w599571305) | 西园一餐厅 | 交叉核对 M·EN·F·G | -686, 333 | OSM | 3 / 14.2 | 照片推断·估高 | [专项](src/model/commons.ts) | 门厅桁架、弧窗分格、后墙及挑檐高度 |
| [w599579626](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w599579626) | 西园二餐厅 | 交叉核对 M·F·G | -908, 513 | OSM | 3 / 13 | 照片推断·估高 | [专项](src/model/commons.ts) | 餐厅背立面与遮棚 |
| [w914373394](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w914373394) | 东园三食堂 | 交叉核对 M·F·G | 264, -471 | OSM | 4 / 18 | 校方层数·估高 | [专项](src/model/commons.ts) | [院路凹窗与柱廊](docs/EAST_DINING_FRONT.md)按演练照片推断。四层有校方记录，窗深、屋高、末端分格和背面待核 |

### [东园高层宿舍](docs/RESIDENCE.md) · 3 个面

| 地图编号 | 名称 | 命名证据 | 中心 X, Z | 轮廓 | 层 / 米 | 尺度依据 | 建模 | 待核实 |
|---|---|---|---|---|---|---|---|---|
| [w923118700](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w923118700) | 东园5舍 | 交叉核对 G·M·EN·H | 242, -557 | OSM | 17 / 53.26 | 公开层数·估高 | [专项](src/model/residence.ts) | [百叶及双板](docs/RESIDENCE.md#四舍和五舍的内凹窗)借鉴对楼，[庭院路口](docs/RESIDENCE.md#东园四五舍入口铺地)由照片推定，侧翼色带、背面与设备位置待核 |
| [w923118807](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w923118807) | 东园4舍 | 交叉核对 G·M·EN·E | 201, -518 | OSM | 17 / 53.26 | 校方层数·估高 | [专项](src/model/residence.ts) | [门位和楼梯间](docs/EAST_PAIR_DOOR.md)、[窗组](docs/RESIDENCE.md#四舍和五舍的内凹窗)及[铺地](docs/RESIDENCE.md#东园四五舍入口铺地)依校方照片，窗深、左端轮廓与背面待核 |
| [w956998276](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w956998276) | 东园6舍 | 交叉核对 G·M·EN | 99, -527 | OSM | 16 / 50.18 | 照片推断·估高 | [专项](src/model/residence.ts) | [三道石阶和两组双开门](docs/EAST_SIX_DOOR.md)参考校方近照。[高窗](docs/RESIDENCE.md#六舍正面局部)与[树列](docs/RESIDENCE.md#六舍树列)依同组推断，入口全宽、方位与楼高待核 |

### [西园宿舍](docs/RESIDENCE.md) · 6 个面

| 地图编号 | 名称 | 命名证据 | 中心 X, Z | 轮廓 | 层 / 米 | 尺度依据 | 建模 | 待核实 |
|---|---|---|---|---|---|---|---|---|
| [w599579627](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w599579627) | 西园6舍 | 交叉核对 M·EN·O·G | -890, 566 | OSM | 6 / 20.1 | 层高估算 | [专项](src/model/residence.ts) | [临路两面](docs/RESIDENCE.md#北侧十列窗)按旧照片校位，[帘影](docs/RESIDENCE.md#蓝窗与布帘)估计，[错台](docs/RESIDENCE.md#端墙与侧阳台)、底层与内院待核 |
| [w599579628](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w599579628) | 西园6舍 | 交叉核对 M·EN·O·G | -890, 603 | OSM | 6 / 20.1 | 层高估算 | [专项](src/model/residence.ts) | [折角低楼](docs/RESIDENCE.md#低楼转角复原)及[蓝门前设施](docs/WEST_LANE.md#西侧草地的小设施)按旧照估计，进深、门宽和背面待核 |
| [w599579629](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w599579629) | 西园7舍 | 交叉核对 M·EN·O·G | -794, 563 | OSM | 6 / 20.1 | 层高估算 | [专项](src/model/residence.ts) | [低楼](docs/RESIDENCE.md#低楼门窗与通行)上窗位置和[院路](docs/WEST_LANE.md)按旧照估计，遮挡区和后排待核 |
| [w599579630](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w599579630) | 西园7舍 | 交叉核对 M·EN·O·G | -821, 530 | OSM | 6 / 20.1 | 层高估算 | [专项](src/model/residence.ts) | [南端三列窗](docs/RESIDENCE.md#北侧十列窗)按旧照校位，[帘影](docs/RESIDENCE.md#蓝窗与布帘)估计，[侧阳台](docs/RESIDENCE.md#端墙与侧阳台)深度与背面待核 |
| [w599628789](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w599628789) | 西园2舍 | 交叉核对 M·EN·O·G | -813, 638 | OSM | 6 / 20.1 | 层高估算 | [专项](src/model/residence.ts) | [北望机位](docs/RESIDENCE.md#北望通道)由照片推定，[院路行人](docs/WEST_LANE.md#沿院路散步)为动画，拍摄楼外墙待核 |
| [w599628791](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w599628791) | 西园2舍 | 交叉核对 M·EN·O·G | -796, 669 | OSM | 6 / 20.1 | 层高估算 | [专项](src/model/residence.ts) | 端墙、古树与院门 |

### [商业街](docs/MARKET.md) · 4 个面

| 地图编号 | 名称 | 命名证据 | 中心 X, Z | 轮廓 | 层 / 米 | 尺度依据 | 建模 | 待核实 |
|---|---|---|---|---|---|---|---|---|
| [w599589114](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w599589114) | 商业街三段 | 仅楼群 M·N·G·EN | -758, 453 | OSM | 2 / 8.05 | 层高估算 | [专项](src/model/market.ts) | 楼梯间顶约 10.6 米，[转角色砖](docs/MARKET.md#四段临街橱窗与三段栏板)按图估计，室内、用途和车辆待核 |
| [w599589115](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w599589115) | 商业街二段 | 仅楼群 M·N·G·EN | -707, 420 | OSM | 2 / 8.05 | 层高估算 | [专项](src/model/market.ts) | 店面布局与连廊净高 |
| [w599589116](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w599589116) | 商业街一段 | 仅楼群 M·N·G·EN | -649, 382 | OSM | 2 / 8.05 | 层高估算 | [专项](src/model/market.ts) | 主街两层，入口处另有挑廊与约 18.8 米屏幕墙，尺寸及楼层用途待核 |
| [w599589117](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w599589117) | 商业街四段 | 仅楼群 M·N·G·EN | -801, 428 | OSM | 2 / 8.05 | 层高估算 | [专项](src/model/market.ts) | 沿街局部三层，[橱窗和栏板](docs/MARKET.md#四段临街橱窗与三段栏板)按图估计，[远近轮廓](docs/MARKET.md#d960--远处保留门框和玻璃)已比对，顶层用途待核 |

### [匹兹堡学院](docs/SOUTH.md) · 2 个面

| 地图编号 | 名称 | 命名证据 | 中心 X, Z | 轮廓 | 层 / 米 | 尺度依据 | 建模 | 待核实 |
|---|---|---|---|---|---|---|---|---|
| [e-pitt-n](https://lyl101010.github.io/SCU-Jiangan-3D/?place=e-pitt-n) | 匹兹堡学院大楼北楼 | 推断 | 889, 101 | 补绘 S2+SCUPI+OSM | 6 / 25 | 轮廓与高度估算 | [专项](src/model/south.ts) | 轮廓、楼体位置、南楼立面 |
| [e-pitt-s](https://lyl101010.github.io/SCU-Jiangan-3D/?place=e-pitt-s) | 匹兹堡学院大楼南楼 | 推断 | 938, 158 | 补绘 S2+SCUPI+OSM | 6 / 25 | 轮廓与高度估算 | [专项](src/model/south.ts) | 轮廓、楼体位置、南楼立面 |

### [灾后重建与管理学院](docs/SOUTH.md) · 3 个面

| 地图编号 | 名称 | 命名证据 | 中心 X, Z | 轮廓 | 层 / 米 | 尺度依据 | 建模 | 待核实 |
|---|---|---|---|---|---|---|---|---|
| [w1157443194](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w1157443194) | 灾后重建与管理学院 | 仅楼群 M·EN·O·D | 690, -414 | OSM | 4 / 16.85 | 层高估算 | [专项](src/model/south.ts) | 分栋名、角塔及拱廊尺寸 |
| [w1157443195](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w1157443195) | 灾后重建与管理学院 | 仅楼群 M·EN·O·D | 696, -352 | OSM | 5 / 20.85 | 层高估算 | [专项](src/model/south.ts) | 分栋名、角塔及拱廊尺寸 |
| [w1157443196](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w1157443196) | 灾后重建与管理学院 | 仅楼群 M·EN·O·D | 756, -394 | OSM | 5 / 20.85 | 层高估算 | [专项](src/model/south.ts) | 分栋名、角塔及拱廊尺寸 |

### [艺术教育中心](docs/ARTS_CENTER.md) · 1 个面

| 地图编号 | 名称 | 命名证据 | 中心 X, Z | 轮廓 | 层 / 米 | 尺度依据 | 建模 | 待核实 |
|---|---|---|---|---|---|---|---|---|
| [e-art-center](https://lyl101010.github.io/SCU-Jiangan-3D/?place=e-art-center) | 多学科交叉融合平台及艺术教育中心 | 推断 | 593, -251 | 补绘 S2+SCU | 14 / 56 | 卫星估高·层数估算 | [专项](src/model/artsCenter.ts) | 轮廓、楼体边缘、主体层数和入口 |

### [水电实验基地两翼](docs/HYDRAULICS.md) · 2 个面

| 地图编号 | 名称 | 命名证据 | 中心 X, Z | 轮廓 | 层 / 米 | 尺度依据 | 建模 | 待核实 |
|---|---|---|---|---|---|---|---|---|
| [w599652564](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w599652564) | 水电实验基地 | 仅楼群 G | -317, -499 | OSM | 2 / 9.6 | 校方组团与图示·估高 | [专项](src/model/hydraulics.ts) | 分栋楼号、折角与窗格 |
| [w599652565](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w599652565) | 水利水电学院实验办公基地 | 推断 | -273, -476 | OSM | 3 / 12.85 | 校方组团与图示·估高 | [专项](src/model/hydraulics.ts) | 分栋楼号、折角与窗格 |

### [西岸拱棚与低楼](docs/WEST_HALLS.md) · 6 个面

| 地图编号 | 名称 | 命名证据 | 中心 X, Z | 轮廓 | 层 / 米 | 尺度依据 | 建模 | 待核实 |
|---|---|---|---|---|---|---|---|---|
| [w599535948](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w599535948) | 未命名建筑 | 未命名 | -528, -585 | OSM | 1 / 7.2 | 图示与楼影推断·估高 | [专项](src/model/westHalls.ts) | 用途与名称、棚顶跨度、檐高、墙体通透程度 |
| [w599535949](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w599535949) | 未命名建筑 | 未命名 | -521, -553 | OSM | 1 / 7 | 图示与楼影推断·估高 | [专项](src/model/westHalls.ts) | 用途与名称、棚顶跨度、檐高、墙体通透程度 |
| [w599535950](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w599535950) | 未命名建筑 | 未命名 | -515, -517 | OSM | 1 / 7.8 | 图示与楼影推断·估高 | [专项](src/model/westHalls.ts) | 用途与名称、棚顶跨度、檐高、墙体通透程度 |
| [w599535951](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w599535951) | 未命名建筑 | 未命名 | -483, -566 | OSM | 2 / 8.2 | 图示与楼影推断·估高 | [专项](src/model/westHalls.ts) | 用途与名称、棚顶跨度、檐高、墙体通透程度 |
| [w599537883](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w599537883) | 未命名建筑 | 未命名 | -464, -524 | OSM | 1 / 13.6 | 图示与楼影推断·估高 | [专项](src/model/westHalls.ts) | 用途与名称、棚顶跨度、檐高、墙体通透程度 |
| [e-north-workshop](https://lyl101010.github.io/SCU-Jiangan-3D/?place=e-north-workshop) | 未命名建筑 | 未命名 | -433, -566 | 补绘 Overture+S2+SCU | 1 / 11.2 | 图示与楼影·轮廓与高度估算 | [专项](src/model/westHalls.ts) | 用途与名称、轮廓、棚顶跨度、檐高、墙体通透程度 |

### [西北低厅与纳米楼组团](docs/NORTH_HALLS.md) · 6 个面

| 地图编号 | 名称 | 命名证据 | 中心 X, Z | 轮廓 | 层 / 米 | 尺度依据 | 建模 | 待核实 |
|---|---|---|---|---|---|---|---|---|
| [w599534382](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w599534382) | 未命名建筑 | 未命名 | -850, -474 | OSM | 1 / 9 | 图示与楼影推断·估高 | [专项](src/model/northHalls.ts) | 用途与名称、体量高度、门位与分栋归属 |
| [w599534383](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w599534383) | 未命名建筑 | 未命名 | -844, -511 | OSM | 1 / 6.3 | 图示与楼影推断·估高 | [专项](src/model/northHalls.ts) | 用途与名称、体量高度、门位与分栋归属 |
| [w599537885](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w599537885) | 纳米医学技术实验楼 | 仅楼群 G | -1038, -175 | OSM | 1 / 8.4 | 图示与楼影推断·估高 | [专项](src/model/northHalls.ts) | 体量高度、门位与分栋归属 |
| [w599537886](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w599537886) | 纳米医学技术实验楼 | 仅楼群 G | -993, -169 | OSM | 1 / 8.4 | 图示与楼影推断·估高 | [专项](src/model/northHalls.ts) | 体量高度、门位与分栋归属 |
| [w599537887](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w599537887) | 纳米医学技术实验楼 | 仅楼群 G | -1017, -163 | OSM | 1 / 5.8 | 图示与楼影推断·估高 | [专项](src/model/northHalls.ts) | 体量高度、门位与分栋归属 |
| [e-nw-annex](https://lyl101010.github.io/SCU-Jiangan-3D/?place=e-nw-annex) | 纳米医学技术实验楼 | 仅楼群 G | -997, -239 | 补绘 Overture+S2+SCU | 2 / 9.4 | 楼群候选·轮廓与高度估算 | [专项](src/model/northHalls.ts) | 轮廓、体量高度、门位与分栋归属 |

### [艺术与媒介及体育管理用房](docs/RECREATION.md) · 2 个面

| 地图编号 | 名称 | 命名证据 | 中心 X, Z | 轮廓 | 层 / 米 | 尺度依据 | 建模 | 待核实 |
|---|---|---|---|---|---|---|---|---|
| [w599562714](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w599562714) | 艺术与媒介分中心 | 推断 G | -835, 10 | OSM | 2 / 12.5 | 照片与图示推断·估高 | [专项](src/model/recreation.ts) | 内部分层、背面及柱距 |

| 地图编号 | 名称 | 命名证据 | 中心 X, Z | 轮廓 | 层 / 米 | 尺度依据 | 建模 | 待核实 |
|---|---|---|---|---|---|---|---|---|
| [w599640332](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w599640332) | 体育学院管理用房 | 仅楼群 M·G | -459, 371 | OSM | 2 / 9.8 | 照片与图示推断·估高 | [专项](src/model/recreation.ts) | 内部分层、背面及柱距 |

### [喜马拉雅文化及宗教研究中心](docs/EAST_SITES.md) · 1 个面

| 地图编号 | 名称 | 命名证据 | 中心 X, Z | 轮廓 | 层 / 米 | 尺度依据 | 建模 | 待核实 |
|---|---|---|---|---|---|---|---|---|
| [w923747041](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w923747041) | 喜马拉雅文化及宗教研究中心 | 交叉核对 M·G | 405, -472 | OSM | 2 / 9.8 | 照片与图示推断·估高 | [专项](src/model/eastSites.ts) | 屋脊、门位和庭院细部 |

### [西园其余十九组](docs/WEST_COURTS.md) · 39 个面

| 地图编号 | 名称 | 命名证据 | 中心 X, Z | 轮廓 | 层 / 米 | 尺度依据 | 建模 | 待核实 |
|---|---|---|---|---|---|---|---|---|
| [r12871433](https://lyl101010.github.io/SCU-Jiangan-3D/?place=r12871433) | 西园22舍 | 交叉核对 M·EN·O·G | -925, 19 | OSM | 6 / 20.1 | 层高估算 | [专项](src/model/westCourts.ts) | 院门、栏杆与各翼阳台排列 |
| [r12871433.1](https://lyl101010.github.io/SCU-Jiangan-3D/?place=r12871433.1) | 西园22舍 | 交叉核对 M·EN·O·G | -966, 45 | OSM | 6 / 20.1 | 层高估算 | [专项](src/model/westCourts.ts) | 院门、栏杆与各翼阳台排列 |
| [r12871433.2](https://lyl101010.github.io/SCU-Jiangan-3D/?place=r12871433.2) | 西园22舍 | 交叉核对 M·EN·O·G | -917, 72 | OSM | 6 / 20.1 | 层高估算 | [专项](src/model/westCourts.ts) | 院门、栏杆与各翼阳台排列 |
| [w599537888](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w599537888) | 西园21舍 | 交叉核对 M·EN·O·G | -1059, -36 | OSM | 6 / 20.1 | 层高估算 | [专项](src/model/westCourts.ts) | 院门、栏杆与各翼阳台排列 |
| [w599537889](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w599537889) | 西园21舍 | 交叉核对 M·EN·O·G | -1061, 0 | OSM | 6 / 20.1 | 层高估算 | [专项](src/model/westCourts.ts) | 院门、栏杆与各翼阳台排列 |
| [w599537890](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w599537890) | 西园20舍 | 交叉核对 M·EN·O·G | -1049, 57 | OSM | 6 / 20.1 | 层高估算 | [专项](src/model/westCourts.ts) | 院门、栏杆与各翼阳台排列 |
| [w599537891](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w599537891) | 西园20舍 | 交叉核对 M·EN·O·G | -1032, 100 | OSM | 6 / 20.1 | 层高估算 | [专项](src/model/westCourts.ts) | 院门、栏杆与各翼阳台排列 |
| [w599538916](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w599538916) | 西园17舍 | 交叉核对 M·EN·O·G | -1026, 154 | OSM | 6 / 20.1 | 层高估算 | [专项](src/model/westCourts.ts) | 院门、栏杆与各翼阳台排列 |
| [w599538917](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w599538917) | 西园17舍 | 交叉核对 M·EN·O·G | -1014, 200 | OSM | 6 / 20.1 | 层高估算 | [专项](src/model/westCourts.ts) | 院门、栏杆与各翼阳台排列 |
| [w599538918](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w599538918) | 西园16舍 | 交叉核对 M·EN·O·G | -931, 133 | OSM | 6 / 20.1 | 层高估算 | [专项](src/model/westCourts.ts) | 院门、栏杆与各翼阳台排列 |
| [w599538919](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w599538919) | 西园16舍 | 交叉核对 M·EN·O·G | -920, 180 | OSM | 6 / 20.1 | 层高估算 | [专项](src/model/westCourts.ts) | 院门、栏杆与各翼阳台排列 |
| [w599567592](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w599567592) | 西园18舍 | 交叉核对 M·EN·O·G | -979, 243 | OSM | 6 / 20.1 | 层高估算 | [专项](src/model/westCourts.ts) | 院门、栏杆与各翼阳台排列 |
| [w599567593](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w599567593) | 西园18舍 | 交叉核对 M·EN·O·G | -982, 282 | OSM | 6 / 20.1 | 层高估算 | [专项](src/model/westCourts.ts) | 院门、栏杆与各翼阳台排列 |
| [w599567594](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w599567594) | 西园19舍 | 交叉核对 M·EN·O·G | -966, 316 | OSM | 6 / 20.1 | 层高估算 | [专项](src/model/westCourts.ts) | 院门、栏杆与各翼阳台排列 |
| [w599567595](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w599567595) | 西园19舍 | 交叉核对 M·EN·O·G | -966, 355 | OSM | 6 / 20.1 | 层高估算 | [专项](src/model/westCourts.ts) | 院门、栏杆与各翼阳台排列 |
| [w599567596](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w599567596) | 西园15舍 | 交叉核对 M·EN·O·G | -866, 256 | OSM | 6 / 20.1 | 层高估算 | [专项](src/model/westCourts.ts) | 院门、栏杆与各翼阳台排列 |
| [w599567597](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w599567597) | 西园15舍 | 交叉核对 M·EN·O·G | -856, 303 | OSM | 6 / 20.1 | 层高估算 | [专项](src/model/westCourts.ts) | 院门、栏杆与各翼阳台排列 |
| [w599567598](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w599567598) | 西园14舍 | 交叉核对 M·EN·O·G | -786, 224 | OSM | 6 / 20.1 | 层高估算 | [专项](src/model/westCourts.ts) | 院门、栏杆与各翼阳台排列 |
| [w599567599](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w599567599) | 西园14舍 | 交叉核对 M·EN·O·G | -772, 257 | OSM | 6 / 20.1 | 层高估算 | [专项](src/model/westCourts.ts) | 院门、栏杆与各翼阳台排列 |
| [w599571303](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w599571303) | 西园13舍 | 交叉核对 M·EN·O·G | -699, 202 | OSM | 6 / 20.1 | 层高估算 | [专项](src/model/westCourts.ts) | 院门、栏杆与各翼阳台排列 |
| [w599571304](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w599571304) | 西园13舍 | 交叉核对 M·EN·O·G | -684, 234 | OSM | 6 / 20.1 | 层高估算 | [专项](src/model/westCourts.ts) | 院门、栏杆与各翼阳台排列 |
| [w599573411](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w599573411) | 西园10舍 | 交叉核对 M·EN·O·G | -932, 392 | OSM | 6 / 20.1 | 层高估算 | [专项](src/model/westCourts.ts) | 十舍阳台深度、晾衣与设备数量、背立面 |
| [w599573412](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w599573412) | 西园10舍 | 交叉核对 M·EN·O·G | -913, 423 | OSM | 6 / 20.1 | 层高估算 | [专项](src/model/westCourts.ts) | 十舍阳台深度、晾衣与设备数量、背立面 |
| [w599579631](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w599579631) | 西园8舍 | 交叉核对 M·EN·O·G | -746, 489 | OSM | 6 / 20.1 | 层高估算 | [专项](src/model/westCourts.ts) | [右柱与门扇](docs/WEST_COURTS.md#d1034--再看清右柱的两个边角)、[值班窗](src/model/westService.ts)、[砖格和井盖](docs/WEST_COURTS.md#d1039--井盖右方三排砖)按照片估计，开门角度、左翼楼角和立管位置待核 |
| [w599579632](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w599579632) | 西园8舍 | 交叉核对 M·EN·O·G | -721, 522 | OSM | 6 / 20.1 | 层高估算 | [专项](src/model/westCourts.ts) | [院门后侧](docs/WEST_COURTS.md#照片与楼角的差异)的楼角、窗列、空调、支架位置和[门内树位](docs/WEST_COURTS.md#d1038--从门上缘看进去)仍为估计 |
| [w599579633](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w599579633) | 西园9舍 | 交叉核对 M·EN·O·G | -673, 436 | OSM | 6 / 20.1 | 层高估算 | [专项](src/model/westCourts.ts) | 院门、栏杆与各翼阳台排列 |
| [w599579634](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w599579634) | 西园9舍 | 交叉核对 M·EN·O·G | -646, 461 | OSM | 6 / 20.1 | 层高估算 | [专项](src/model/westCourts.ts) | 院门、栏杆与各翼阳台排列 |
| [w599579635](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w599579635) | 西园12舍 | 交叉核对 M·EN·O·G | -751, 305 | OSM | 6 / 20.1 | 层高估算 | [专项](src/model/westCourts.ts) | 院门、栏杆与各翼阳台排列 |
| [w599579636](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w599579636) | 西园12舍 | 交叉核对 M·EN·O·G | -745, 345 | OSM | 6 / 20.1 | 层高估算 | [专项](src/model/westCourts.ts) | 院门、栏杆与各翼阳台排列 |
| [w599580372](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w599580372) | 西园11舍 | 交叉核对 M·EN·O·G | -836, 371 | OSM | 6 / 20.1 | 层高估算 | [专项](src/model/westCourts.ts) | 院门、栏杆与各翼阳台排列 |
| [w599580375](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w599580375) | 西园11舍 | 交叉核对 M·EN·O·G | -813, 397 | OSM | 6 / 20.1 | 层高估算 | [专项](src/model/westCourts.ts) | 院门、栏杆与各翼阳台排列 |
| [w599592152](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w599592152) | 西园5舍 | 交叉核对 M·EN·O·G | -631, 519 | OSM | 6 / 20.1 | 层高估算 | [专项](src/model/westCourts.ts) | 院门、栏杆与各翼阳台排列 |
| [w599592154](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w599592154) | 西园5舍 | 交叉核对 M·EN·O·G | -643, 557 | OSM | 6 / 20.1 | 层高估算 | [专项](src/model/westCourts.ts) | 院门、栏杆与各翼阳台排列 |
| [w599597909](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w599597909) | 西园4舍 | 交叉核对 M·EN·O·G | -623, 593 | OSM | 6 / 20.1 | 层高估算 | [专项](src/model/westCourts.ts) | 院门、栏杆与各翼阳台排列 |
| [w599597910](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w599597910) | 西园4舍 | 交叉核对 M·EN·O·G | -621, 627 | OSM | 6 / 20.1 | 层高估算 | [专项](src/model/westCourts.ts) | 院门、栏杆与各翼阳台排列 |
| [w599628788](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w599628788) | 西园3舍 | 交叉核对 M·EN·O·G | -731, 617 | OSM | 6 / 20.1 | 层高估算 | [专项](src/model/westCourts.ts) | 院门、栏杆与各翼阳台排列 |
| [w599628790](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w599628790) | 西园3舍 | 交叉核对 M·EN·O·G | -715, 649 | OSM | 6 / 20.1 | 层高估算 | [专项](src/model/westCourts.ts) | 院门、栏杆与各翼阳台排列 |
| [w599628792](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w599628792) | 西园1舍 | 交叉核对 M·EN·O·G | -898, 658 | OSM | 6 / 20.1 | 层高估算 | [专项](src/model/westCourts.ts) | 院门、栏杆与各翼阳台排列 |
| [w599628793](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w599628793) | 西园1舍 | 交叉核对 M·EN·O·G | -881, 690 | OSM | 6 / 20.1 | 层高估算 | [专项](src/model/westCourts.ts) | 院门、栏杆与各翼阳台排列 |

### [土木与基础力学](docs/MECHANICS.md) · 3 个面

| 地图编号 | 名称 | 命名证据 | 中心 X, Z | 轮廓 | 层 / 米 | 尺度依据 | 建模 | 待核实 |
|---|---|---|---|---|---|---|---|---|
| [w337931367](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w337931367) | 基础力学实验室 | 交叉核对 M | -487, -324 | OSM | 2 / 9.4 | 校方资料与图示·估高 | [专项](src/model/mechanics.ts) | 实验厅、附房层高和图示门位 |
| [w599652561](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w599652561) | 工程基础实验中心 | 推断 | -258, -385 | OSM | 2 / 8.85 | 图示推断·估高 | [专项](src/model/mechanics.ts) | 实验厅、附房层高和图示门位 |
| [w599652567](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w599652567) | 土木结构实验室 | 交叉核对 M·G | -468, -286 | OSM | 2 / 12.4 | 校方资料与图示·估高 | [专项](src/model/mechanics.ts) | 实验厅、附房层高和图示门位 |

### [驿站、收发室与迎宾楼](docs/MAIL.md) · 3 个面

| 地图编号 | 名称 | 命名证据 | 中心 X, Z | 轮廓 | 层 / 米 | 尺度依据 | 建模 | 待核实 |
|---|---|---|---|---|---|---|---|---|
| [w599652893](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w599652893) | 迎宾楼 | 推断 G | -631, -265 | OSM | 2 / 10.8 | 图示推断·估高 | [专项](src/model/mail.ts) | 窗格、屋面和入口朝向 |
| [w950228545](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w950228545) | 菜鸟驿站 | 推断 | -381, 578 | OSM | 1 / 4.85 | 公开层数·估高 | [专项](src/model/mail.ts) | 窗格、屋面和入口朝向 |
| [w950230939](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w950230939) | 收发室 | 推断 | -333, 566 | OSM | 1 / 4.6 | 图示推断·估高 | [专项](src/model/mail.ts) | 窗格、屋面和入口朝向 |

### [新能源院与北侧候选楼](docs/ENERGY.md) · 2 个面

| 地图编号 | 名称 | 命名证据 | 中心 X, Z | 轮廓 | 层 / 米 | 尺度依据 | 建模 | 待核实 |
|---|---|---|---|---|---|---|---|---|
| [w599534386](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w599534386) | 新能源与低碳技术研究院 | 交叉核对 M·O·G | -747, -402 | OSM | 5 / 21.5 | 照片推断·估高 | [专项](src/model/energy.ts) | 扩建楼对应关系和门前细部 |
| [e-nw-c](https://lyl101010.github.io/SCU-Jiangan-3D/?place=e-nw-c) | 未命名建筑 | 未命名 | -733, -435 | 补绘 Overture+S2+SCU | 5 / 21 | 扩建候选·轮廓与高度估算 | [专项](src/model/energy.ts) | 用途与名称、轮廓、扩建楼对应关系和门前细部 |

### [保卫处院内两排低楼](docs/NORTH_OFFICE.md) · 2 个面

| 地图编号 | 名称 | 命名证据 | 中心 X, Z | 轮廓 | 层 / 米 | 尺度依据 | 建模 | 待核实 |
|---|---|---|---|---|---|---|---|---|
| [e-security-n](https://lyl101010.github.io/SCU-Jiangan-3D/?place=e-security-n) | 保卫处 | 仅楼群 G | -946, -37 | 补绘 OSM+SCU-GIS+SCU | 2 / 8.8 | 轮廓与高度估算 | [专项](src/model/northOffice.ts) | 轮廓、单栋归属、门位、窗格与高度 |
| [e-security-s](https://lyl101010.github.io/SCU-Jiangan-3D/?place=e-security-s) | 保卫处 | 仅楼群 G | -943, -23 | 补绘 OSM+SCU-GIS+SCU | 2 / 8.8 | 轮廓与高度估算 | [专项](src/model/northOffice.ts) | 轮廓、单栋归属、门位、窗格与高度 |

### [西北附属用房与基础医学实验楼一带](docs/NORTHWEST_LABS.md) · 4 个面

| 地图编号 | 名称 | 命名证据 | 中心 X, Z | 轮廓 | 层 / 米 | 尺度依据 | 建模 | 待核实 |
|---|---|---|---|---|---|---|---|---|
| [w1054316582](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w1054316582) | 多学科交叉研究创新大楼附属用房 | 推断 M | -965, -405 | OSM | 3 / 12.2 | 图示与楼影推断·估高 | [专项](src/model/northwestLabs.ts) | 分栋归属、主副翼层数与窗排 |
| [w599534384](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w599534384) | 未命名建筑 | 未命名 | -761, -498 | OSM | 3 / 15.4 | 图示与楼影推断·估高 | [专项](src/model/northwestLabs.ts) | 用途与名称、分栋归属、主副翼层数与窗排 |
| [w599534385](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w599534385) | 实验动物中心 | 仅楼群 G·M | -778, -449 | OSM | 2 / 8.6 | 图示与楼影推断·估高 | [专项](src/model/northwestLabs.ts) | 分栋归属、主副翼层数与窗排 |
| [w599534387](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w599534387) | 未命名建筑 | 未命名 | -745, -463 | OSM | 2 / 8 | 图示与楼影推断·估高 | [专项](src/model/northwestLabs.ts) | 用途与名称、分栋归属、主副翼层数与窗排 |

### [西北支路两排长楼](docs/NORTHWEST_LABS.md) · 2 个面

| 地图编号 | 名称 | 命名证据 | 中心 X, Z | 轮廓 | 层 / 米 | 尺度依据 | 建模 | 待核实 |
|---|---|---|---|---|---|---|---|---|
| [w599535946](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w599535946) | 未命名建筑 | 未命名 | -621, -419 | OSM | 3 / 12.85 | 层高估算 | [专项](src/model/northwestRows.ts) | 用途与名称、北排现状待核，较暗屋面参考[五期影像](docs/NORTHWEST_LABS.md#西北支路两排长楼)，[层数](docs/HEIGHTS.md)、窗列和门位估算 |
| [w599535947](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w599535947) | 材料实验室 | 推断 | -611, -377 | OSM | 3 / 12.85 | 层高估算 | [专项](src/model/northwestRows.ts) | 楼名沿用公开地图，较亮屋面参考[五期影像](docs/NORTHWEST_LABS.md#西北支路两排长楼)，[层数](docs/HEIGHTS.md)、宽窗和门位估算 |

### [启智路南侧树丛中的两处低屋](docs/EAST_SERVICES.md) · 2 个面

| 地图编号 | 名称 | 命名证据 | 中心 X, Z | 轮廓 | 层 / 米 | 尺度依据 | 建模 | 待核实 |
|---|---|---|---|---|---|---|---|---|
| [e-east-grove-e](https://lyl101010.github.io/SCU-Jiangan-3D/?place=e-east-grove-e) | 未命名建筑 | 未命名 | 421, 218 | 补绘 Overture+S2+SCU | 1 / 4.55 | 图示与补绘·层数及高度估算 | [专项](src/model/eastServices.ts) | 用途与名称、轮廓、用途、屋面分段和门窗位置 |
| [e-east-grove-w](https://lyl101010.github.io/SCU-Jiangan-3D/?place=e-east-grove-w) | 未命名建筑 | 未命名 | 396, 230 | 补绘 Overture+S2+SCU | 1 / 4.25 | 图示与补绘·层数及高度估算 | [专项](src/model/eastServices.ts) | 用途与名称、轮廓、用途、屋面分段和门窗位置 |

### [西北与西园低屋](docs/LOW_ROOFS.md) · 6 个面

| 地图编号 | 名称 | 命名证据 | 中心 X, Z | 轮廓 | 层 / 米 | 尺度依据 | 建模 | 待核实 |
|---|---|---|---|---|---|---|---|---|
| [e-nw-a](https://lyl101010.github.io/SCU-Jiangan-3D/?place=e-nw-a) | 未命名建筑 | 未命名 | -911, -486 | 补绘 Overture+S2+SCU | 1 / 5.45 | 多期影像与补绘·层数和屋面估高 | [专项](src/model/lowRoofs.ts) | 用途与名称、轮廓、屋脊曲线、立面和开窗 |
| [e-nw-b](https://lyl101010.github.io/SCU-Jiangan-3D/?place=e-nw-b) | 未命名建筑 | 未命名 | -906, -465 | 补绘 Overture+S2+SCU | 1 / 5.76 | 多期影像与补绘·层数和屋面估高 | [专项](src/model/lowRoofs.ts) | 用途与名称、轮廓、屋脊曲线、立面和开窗 |
| [e-nw-hall](https://lyl101010.github.io/SCU-Jiangan-3D/?place=e-nw-hall) | 未命名建筑 | 未命名 | -1117, -243 | 补绘 Overture+S2+SCU | 1 / 6.52 | 多期影像与补绘·层数和屋面估高 | [专项](src/model/lowRoofs.ts) | 用途与名称、轮廓、屋脊曲线、立面和开窗 |

| 地图编号 | 名称 | 命名证据 | 中心 X, Z | 轮廓 | 层 / 米 | 尺度依据 | 建模 | 待核实 |
|---|---|---|---|---|---|---|---|---|
| [e-west-a](https://lyl101010.github.io/SCU-Jiangan-3D/?place=e-west-a) | 未命名建筑 | 未命名 | -1058, 429 | 补绘 Overture+S2+SCU | 1 / 4.75 | 多期影像与补绘·层数和屋面估高 | [专项](src/model/lowRoofs.ts) | 用途与名称、轮廓、屋脊曲线、立面和开窗 |
| [e-west-b](https://lyl101010.github.io/SCU-Jiangan-3D/?place=e-west-b) | 未命名建筑 | 未命名 | -1036, 426 | 补绘 Overture+S2+SCU | 1 / 4.75 | 多期影像与补绘·层数和屋面估高 | [专项](src/model/lowRoofs.ts) | 用途与名称、轮廓、屋脊曲线、立面和开窗 |
| [e-west-services](https://lyl101010.github.io/SCU-Jiangan-3D/?place=e-west-services) | 未命名建筑 | 未命名 | -950, -58 | 补绘 Overture+S2+SCU | 1 / 5.14 | 多期影像与补绘·层数和屋面估高 | [专项](src/model/lowRoofs.ts) | 用途与名称、轮廓、屋脊曲线、立面和开窗 |

### [多学科交叉研究创新大楼](docs/RESEARCH.md) · 2 个面

| 地图编号 | 名称 | 命名证据 | 中心 X, Z | 轮廓 | 层 / 米 | 尺度依据 | 建模 | 待核实 |
|---|---|---|---|---|---|---|---|---|
| [w914372357](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w914372357) | 多学科交叉研究创新大楼 | 仅楼群 G·C | -904, -394 | OSM | 3 / 14 | 照片推断·估高 | [专项](src/model/research.ts) | [西侧附翼](docs/RESEARCH.md)归属、层高、位置与窗格待核，现保留 OSM 轮廓 |
| [e-nw-research](https://lyl101010.github.io/SCU-Jiangan-3D/?place=e-nw-research) | 多学科交叉研究创新大楼 | 推断 | -848, -420 | 补绘 Overture+S2+SCU | 10 / 46.2 | 校方至少10层·估高 | [专项](src/model/research.ts) | 轮廓、进深、檐高、背面与照明为估计。[南面窗组、凹阳台与门厅](docs/RESEARCH.md)已按三机位复核 |

### [实验车间和训练中心](docs/WORKSHOPS.md) · 5 个面

| 地图编号 | 名称 | 命名证据 | 中心 X, Z | 轮廓 | 层 / 米 | 尺度依据 | 建模 | 待核实 |
|---|---|---|---|---|---|---|---|---|
| [w337931363](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w337931363) | 制造工程实验楼 | 交叉核对 G | -249, -328 | OSM | 2 / 12 | 照片推断·估高 | [专项](src/model/workshops.ts) | 屋脊、门窗与厂房用途 |
| [w337931369](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w337931369) | 热/钳工车间 | 推断 G | -307, -404 | OSM | 2 / 12 | 照片推断·估高 | [专项](src/model/workshops.ts) | 屋脊、门窗与厂房用途 |
| [w337931371](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w337931371) | 机加工车间 | 推断 G | -398, -359 | OSM | 2 / 12.5 | 照片推断·估高 | [专项](src/model/workshops.ts) | 屋脊、门窗与厂房用途 |
| [w599573414](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w599573414) | 制造梦工厂 | 推断 | -909, 454 | OSM | 2 / 8.85 | 公开层数·估高 | [专项](src/model/workshops.ts) | 屋脊、门窗与厂房用途 |
| [e-engineering](https://lyl101010.github.io/SCU-Jiangan-3D/?place=e-engineering) | 卓越工程师教学训练中心 | 推断 | -356, -318 | 补绘 Overture+S2+SCU | 2 / 15 | 方案屋脊·层数估算 | [专项](src/model/workshops.ts) | 轮廓、屋脊、门窗与厂房用途 |

### [东园低层与七、八舍](docs/EAST_RESIDENCES.md) · 5 个面

| 地图编号 | 名称 | 命名证据 | 中心 X, Z | 轮廓 | 层 / 米 | 尺度依据 | 建模 | 待核实 |
|---|---|---|---|---|---|---|---|---|
| [w573626705](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w573626705) | 东园2舍 | 交叉核对 G·M·EN | 130, -372 | OSM | 6 / 20.1 | 照片推断·估高 | [专项](src/model/eastResidences.ts) | 低翼与门厅、阳台布置 |
| [w573626727](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w573626727) | 东园1舍 | 交叉核对 G·M·EN | 111, -404 | OSM | 6 / 20.1 | 照片推断·估高 | [专项](src/model/eastResidences.ts) | 低翼与门厅、阳台布置 |
| [w604433995](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w604433995) | 东园3舍 | 交叉核对 G·M·EN | 159, -357 | OSM | 6 / 20.1 | 照片推断·估高 | [专项](src/model/eastResidences.ts) | [沿街低翼](docs/EAST_THIRD_WING.md)两处高窗参考校方旧照。[巷口树位与玻璃倒影](docs/EAST_THIRD_WING.md#d766--西北巷口)随步道校正。屋顶高度、侧墙、入口和铺面用途待核 |
| [w956998274](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w956998274) | 东园8舍 | 交叉核对 G·M·EN | 30, -550 | OSM | 16 / 50.18 | 照片推断·估高 | [专项](src/model/eastResidences.ts) | [三号楼较有力的候选](docs/FOOTPRINT_EVIDENCE.md#三号楼竣工照更像哪一舍)，[西南面七组开间、两层玻璃门厅和灰石基座](docs/EAST_RESIDENCES.md#八舍西南面)按照片推断，[门前树和步路](docs/EAST_EIGHT_WALK.md)估计。院内入口、背面和层高待核 |
| [w956998275](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w956998275) | 东园7舍 | 交叉核对 G·M·EN | 34, -479 | OSM | 16 / 50.18 | 照片推断·估高 | [专项](src/model/eastResidences.ts) | [相邻施工网](docs/FOOTPRINT_EVIDENCE.md#三号楼竣工照更像哪一舍)视线抵达此楼。[门前步道和院内树列](docs/EAST_SEVEN.md)按斜视图估算，短翼、楼层和门位待核 |

### [南区食堂与宿舍](docs/SOUTH_LIVING.md) · 4 个面

| 地图编号 | 名称 | 命名证据 | 中心 X, Z | 轮廓 | 层 / 米 | 尺度依据 | 建模 | 待核实 |
|---|---|---|---|---|---|---|---|---|
| [e-south-canteen](https://lyl101010.github.io/SCU-Jiangan-3D/?place=e-south-canteen) | 江安南区食堂 | 推断 | 937, 293 | 补绘 S2+SCU+HQ | 3 / 12.85 | 轮廓与高度估算 | [专项](src/model/southLiving.ts) | 轮廓、层高、入口、广场下沉深度 |
| [e-south-dorm-b](https://lyl101010.github.io/SCU-Jiangan-3D/?place=e-south-dorm-b) | 江安南区学生宿舍 | 推断 | 861, 327 | 补绘 S2+SCU | 15 / 49 | 轮廓与高度估算 | [专项](src/model/southLiving.ts) | 轮廓、层高、入口、广场下沉深度 |
| [e-south-dorm-c](https://lyl101010.github.io/SCU-Jiangan-3D/?place=e-south-dorm-c) | 江安南区学生宿舍 | 推断 | 995, 350 | 补绘 S2+SCU | 15 / 49 | 轮廓与高度估算 | [专项](src/model/southLiving.ts) | 轮廓、层高、入口、广场下沉深度 |
| [e-south-dorm-d](https://lyl101010.github.io/SCU-Jiangan-3D/?place=e-south-dorm-d) | 江安南区学生宿舍 | 推断 | 1062, 286 | 补绘 S2+SCU | 15 / 49 | 轮廓与高度估算 | [专项](src/model/southLiving.ts) | 轮廓、层高、入口、广场下沉深度 |

### [文襄楼](docs/WENXIANG.md) · 7 个面

| 地图编号 | 名称 | 命名证据 | 中心 X, Z | 轮廓 | 层 / 米 | 尺度依据 | 建模 | 待核实 |
|---|---|---|---|---|---|---|---|---|
| [w604433536](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w604433536) | 文襄楼 | 仅楼群 M·N·EN·O·G | 257, -238 | OSM | 1 / 4.65 | 图示推断·估高 | [专项](src/model/wenxiang.ts) | 连廊高差、门厅及屋脊 |
| [w604433537](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w604433537) | 文襄楼·二区 | 仅楼群 M·N·EN·O·G | 341, -318 | OSM | 6 / 24.85 | 照片推断·估高 | [专项](src/model/wenxiang.ts) | 连廊高差、门厅及屋脊 |
| [w604433538](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w604433538) | 文襄楼·一区 | 仅楼群 M·N·EN·O·G | 408, -331 | OSM | 7 / 28.85 | 公开层数·估高 | [专项](src/model/wenxiang.ts) | [双檐翼](docs/WENXIANG.md)窗间柱和高框据全景估算，院名排字参考效果图，位置及背面待核 |
| [w604433539](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w604433539) | 文襄楼 | 仅楼群 M·N·EN·O·G | 397, -378 | OSM | 5 / 22.5 | 照片推断·估高 | [专项](src/model/wenxiang.ts) | 连廊高差、门厅及屋脊 |
| [w604433540](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w604433540) | 文襄楼·外国语学院 | 仅楼群 M·N·EN·O·G | 438, -409 | OSM | 5 / 22.5 | 照片推断·估高 | [专项](src/model/wenxiang.ts) | 连廊高差、门厅及屋脊 |
| [w604433541](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w604433541) | 文襄楼·三区 | 仅楼群 M·N·EN·O·G | 477, -420 | OSM | 5 / 22.5 | 照片推断·估高 | [专项](src/model/wenxiang.ts) | [环路侧翼](docs/WENXIANG.md#面向东大门的短翼)五对窗、挑檐和屋脊据全景估算，山墙低窗及内院入口待核 |
| [w604433542](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w604433542) | 文襄楼 | 仅楼群 M·N·EN·O·G | 478, -369 | OSM | 6 / 25.68 | 照片推断·估高 | [专项](src/model/wenxiang.ts) | [单檐翼](docs/WENXIANG.md)照片推断六层。转角横窗和侧墙据全景估算，门位、挑檐高度、下层分格及背面待核 |

### [江安校医院](docs/SERVICES.md) · 1 个面

| 地图编号 | 名称 | 命名证据 | 中心 X, Z | 轮廓 | 层 / 米 | 尺度依据 | 建模 | 待核实 |
|---|---|---|---|---|---|---|---|---|
| [w599573415](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w599573415) | 江安校医院 | 交叉核对 M·O·G | -831, 480 | OSM | 4 / 14.6 | 照片推断·估高 | [专项](src/model/services.ts) | 入口凹深及侧翼层数 |

### [室内网球场](docs/SERVICES.md) · 1 个面

| 地图编号 | 名称 | 命名证据 | 中心 X, Z | 轮廓 | 层 / 米 | 尺度依据 | 建模 | 待核实 |
|---|---|---|---|---|---|---|---|---|
| [w599562724](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w599562724) | 瑞升网球训练中心 | 交叉核对 G | -708, 35 | OSM | 1 / 16.5 | 照片推断·估高 | [专项](src/model/services.ts) | 顶棚高度与出入口 |

### [普通建筑](docs/HEIGHTS.md) · 4 个面

#### 教学科研

| 地图编号 | 名称 | 命名证据 | 中心 X, Z | 轮廓 | 层 / 米 | 尺度依据 | 建模 | 待核实 |
|---|---|---|---|---|---|---|---|---|
| [w599537884](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w599537884) | 未命名建筑 | 未命名 | -502, -450 | OSM | 1 / 4.8 | 低矮体量假设·现状待核 | [通用](src/model/facade.ts) | 用途与名称、[现状待核](docs/LOW_ROOFS.md)，[历史网格](docs/HEIGHTS.md)和[树冠对照](docs/FOOTPRINT_EVIDENCE.md)不足以判定层数或存续 |
| [w599652563](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w599652563) | 未命名建筑 | 未命名 | -315, -522 | OSM | 1 / 5.5 | 低矮体量假设·现状待核 | [通用](src/model/facade.ts) | 用途与名称、[现状待核](docs/LOW_ROOFS.md)，[历史网格](docs/HEIGHTS.md)和[树冠对照](docs/FOOTPRINT_EVIDENCE.md)不足以判定层数或存续 |
| [e-east-annex](https://lyl101010.github.io/SCU-Jiangan-3D/?place=e-east-annex) | 未命名建筑 | 未命名 | 377, 254 | 补绘 Overture+S2+SCU | 2 / 8.8 | 轮廓与高度估算 | [通用](src/model/facade.ts) | 用途与名称、轮廓、[两张校图及十一期影像](docs/EAST_SERVICES.md#附屋与小屋的定位复查)不能把两处小屋的旧称归给此面，[高度](docs/HEIGHTS.md)、用途和存续待核 |

#### 生活服务

| 地图编号 | 名称 | 命名证据 | 中心 X, Z | 轮廓 | 层 / 米 | 尺度依据 | 建模 | 待核实 |
|---|---|---|---|---|---|---|---|---|
| [e-east-services](https://lyl101010.github.io/SCU-Jiangan-3D/?place=e-east-services) | 未命名建筑 | 未命名 | 105, -459 | 补绘 Overture+S2+SCU | 2 / 8.8 | 轮廓与高度估算 | [通用](src/model/facade.ts) | 用途与名称、轮廓、[旧网点定位](docs/EAST_SERVICE_LOCATION.md)未能确认折角楼用途，保留空名。门位和[高度](docs/HEIGHTS.md)为估计 |
