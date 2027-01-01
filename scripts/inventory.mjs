/** Rebuild project memory from the actual browser registry and data.
 * No screenshots, credentials, network access or browser session needed.
 * The optional --check mode is non-mutating and runs in CI. */
import { build } from 'esbuild'
import { readFile, writeFile, access } from 'node:fs/promises'
import assert from 'node:assert/strict'
const read=async f=>readFile(f,'utf8')
const json=async f=>JSON.parse(await read(f))
const {outputFiles}=await build({
  entryPoints:['src/model/registry.ts'],write:false,bundle:true,platform:'node',format:'esm'
})
const {family}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'))
const scene=await json('public/data/layout.json')
const official=await json('data/official.json')
const raw=Object.fromEntries((await json('data/geo/campus.geojson')).features.map(b=>[b.id,b.properties]))
const extra=Object.fromEntries((await json('data/geo/additions.geojson')).features.map(b=>[b.id,b.properties]))
const group=(items,key)=>Object.groupBy(items,b=>b[key])
const custom={
  library:['图书馆','library','LIBRARY','[八级弧形门阶](docs/LIBRARY_STAIRS.md)、[正面中庭与西窗反光](docs/LIBRARY.md#2026-12-29--正面局部亮度)、[左廊双排石板及雨棚](docs/LIBRARY.md#左廊复核)、侧廊、湖面四段玻璃、午后反光、顶环、低弧下八处柱脚、环内顶盖和南侧草坪错阶有照片校核。门廊进深与遮挡有偏差，庭院进深、底层、转角、阶高和顶盖高度估算'],
  qiming:['启明 A 座及报告厅','teaching','TEACHING','[校图和照片校位](docs/WINGS.md#a-座应在什么位置)北移约 10 米，隔湖立面、[交错窗墙与连续竖边](docs/TEACHING.md#d760--从广场斜看窗洞)、[横档与遮光](docs/TEACHING.md#d763--窗框与遮光)、宽窄教室窗、四层密窗带及屋面五组蓝板有照片校核，[正面取景](docs/TEACHING.md#d736--保持相机高度与前景一致)核对 25 处楼体和三条地面线，[金色端墙](docs/TEACHING.md#d744--端墙缺口上方的断线)按六个角点封合，复核[晴天板缝与背光](docs/TEACHING.md#d747--广场晴天与报告厅斜影)，[墙前浅色箱体与支架](docs/TEACHING.md#d775--墙前浅色箱体与支架)按对向照片估位，屋面小间、支架和杆件、[正面柱廊、玻璃门与三级台阶](docs/TEACHING.md#d828--步行时的楼牌和三对玻璃门)、东侧草坪与矮篱、[报告厅的四柱、折板、金色转角和侧窗](docs/TEACHING.md#d791--水上报告厅与桥边通道)、[门厅首层](docs/TEACHING.md#d811--从水边看首层门厅)、[门厅前八段绿篱](docs/SHORE.md#d807--栏杆后面有高有低的树丛)、[石柱投影](docs/SHORE.md#d814--未生成阴影图时步道上的栏杆)与[红墙的砖缝和斜影](docs/EVENING.md#d815--从报告厅看红墙的砖缝与斜影)、[两条采光棚与楼端窗](docs/TEACHING.md#d793--两条采光棚与楼端窗)、[侧门和玻璃转角](docs/WINGS.md#b-门外回看报告厅)、[门前坡道](docs/WINGS.md#侧门的短梯和长坡)、[后墙红色窗洞](docs/WINGS.md#百个红色窗洞)进深、[四组机罩](docs/WINGS.md#四组百叶罩的框架)的叶距与压边、[墙下砖缝](docs/WINGS.md#广场与墙脚)、[靠 D 端首层裁切窗](docs/WINGS.md#右端是否应有外柱)宽度与上层延伸、[银杏步道](docs/WINGS.md#更新树带数据)树距和[两排矮灯](docs/WINGS.md#步道两侧的矮灯)位置、[树下草土和落叶](docs/WINGS.md#银杏树下的四段草土)、[连桥](docs/WINGS.md#斜跨庭院的三座桥)及[桥下入口](docs/WINGS.md#桥头短梯与双柱)、悬挑底板与柱距仍有估算'],
  wings:['启明其余三翼','wings','WINGS','[主采光顶和弧带](docs/WINGS.md#三翼采光顶和弧带)及[露台立杆](docs/WINGS.md#三翼屋顶设备及退台)依航拍和临街全景估算，[连桥](docs/WINGS.md#斜跨庭院的三座桥)按墙线交点重建，B、C [短梯和圆柱](docs/WINGS.md#桥头短梯与双柱)据地面照片估算，[桥底与外柱](docs/WINGS.md#桥底与外柱)按晴天外观近似，[D 桥端靠墙承接](docs/WINGS.md#右端是否应有外柱)位置和构造待查，[长廊雨棚](docs/WINGS.md#沿银杏步道的长廊)柱位自 B 向外推断，玻璃墙脚、高差和入口待核'],
  mingyuan:['明远楼','teaching','MINGYUAN','踏步数、门厅高差、[平台红色遮挡](docs/MINGYUAN.md#d973--平台左扶手)是否长期保留、[后院树列](docs/MINGYUAN.md#明远楼后院的三排树)、前场边界、[连廊进深](docs/MINGYUAN.md#2026-12-22-utc--连廊主框反投影)'],
  colleges:['学院楼及综合楼','colleges','COLLEGES','背面和内院开间'],
  hanya:['艺术学院','hanya','HANYA','细塔、连廊与外阶据照片推断，[南坡](docs/HANYA.md#院名草坡)的立字与 53 级台阶为估算，[三株树](docs/HANYA.md#南坡树冠与通行)按照片布置，[美术馆](docs/HANYA.md#画廊玻璃字牌与门廊)双窗和[通道](docs/HANYA.md#楼下通道与屋顶两层步行)依校方影像重建，[十处采光孔](src/model/artSkylightPlan.ts)含两处直边，[临河廊](src/model/artLoggia.ts)楼梯按照片估算。[展板](src/model/artCourt.ts)为临时场景，图样原创。[入口绿篱](docs/HANYA.md#展廊入口绿篱)按花池弯折和相片估色。[路面嵌条](docs/HANYA.md#展廊路面嵌条定位)按全景反推。[美术馆花园](docs/HANYA.md#园林与步行)树位和石像按照片估计。开口数量和实际开放范围待核'],
  qizhi:['启智楼','labs','LABS','端塔估高与平台进深、院内树行和铺地'],
  'shuiming-arc':['水明楼东院低翼','labs','LABS','独立名称、层数和弧翼窗格'],
  shuiming:['水明楼','labs','LABS','护栏长度、石材、绿化尺寸与树种、[窗框与反光](docs/LABS.md#d955--窗洞的暗部和受光)、[门厅灯光](docs/LABS.md#d962--两处玻璃门和夜景)、内院与端窗、屋面暗格的用途均为估计或待核'],
  arena:['体育馆','arena','ARENA','近角与支墩由[两个方向](docs/ARENA.md#2026-12-22--体育馆挑檐的两个观察方向)推断，[柱面](docs/ARENA.md#2026-12-23--体育馆正面明暗)对照全景，远角、背面、环梁进深和灯位估算'],
  aquatic:['游泳馆','aquatic','ARENA','双图核对西梯、四组前阶、遮阳、灯位、[花坛](docs/ARENA.md#2026-12-23--广场花坛位置)和[馆名](docs/ARENA.md#d1007-西侧立体馆名)，[西路树列](docs/ARENA.md#d1009-西路树列与通行)、[门前通行](docs/ARENA.md#d1023-四组门前的净距)已核。门扇、位置、背面与屋面估计'],
  commons:['餐厅','commons','COMMONS','餐厅背立面与遮棚'],
  'homes-east':['东园高层宿舍','residence','RESIDENCE','侧翼、设备与背立面推断'],
  'homes-west':['西园宿舍','residence','RESIDENCE','端墙、古树与院门'],
  market:['商业街','market','MARKET','店面布局与连廊净高'],
  scupi:['匹兹堡学院','south','SOUTH','楼体位置、南楼立面'],
  idmr:['灾后重建与管理学院','south','SOUTH','分栋名、角塔及拱廊尺寸'],
  'arts-center':['艺术教育中心','artsCenter','ARTS_CENTER','楼体边缘、主体层数和入口'],
  hydraulics:['水电实验基地两翼','hydraulics','HYDRAULICS','分栋楼号、折角与窗格'],
  'west-halls':['西岸拱棚与低楼','westHalls','WEST_HALLS','棚顶跨度、檐高、墙体通透程度'],
  'north-halls':['西北低厅与纳米楼组团','northHalls','NORTH_HALLS','体量高度、门位与分栋归属'],
  'recreation':['艺术与媒介及体育管理用房','recreation','RECREATION','内部分层、背面及柱距'],
  'east-sites':['喜马拉雅文化及宗教研究中心','eastSites','EAST_SITES','屋脊、门位和庭院细部'],
  'west-courts':['西园其余十九组','westCourts','WEST_COURTS','院门、栏杆与各翼阳台排列'],
  mechanics:['土木与基础力学','mechanics','MECHANICS','实验厅、附房层高和图示门位'],
  mail:['驿站、收发室与迎宾楼','mail','MAIL','窗格、屋面和入口朝向'],
  energy:['新能源院与北侧候选楼','energy','ENERGY','扩建楼对应关系和门前细部'],
  'north-office':['保卫处院内两排低楼','northOffice','NORTH_OFFICE','单栋归属、门位、窗格与高度'],
  'northwest-labs':['西北附属用房与基础医学实验楼一带','northwestLabs','NORTHWEST_LABS','分栋归属、主副翼层数与窗排'],
  'northwest-rows':['西北支路两排长楼','northwestRows','NORTHWEST_LABS','外墙、门位和屋面构造是估计'],
  'east-services':['启智路南侧树丛中的两处低屋','eastServices','EAST_SERVICES','用途、屋面分段和门窗位置'],
  'low-roofs':['西北与西园低屋','lowRoofs','LOW_ROOFS','屋脊曲线、立面和开窗'],
  'research':['多学科交叉研究创新大楼','research','RESEARCH','西侧附翼归属、主楼檐高'],
  'workshops':['实验车间和训练中心','workshops','WORKSHOPS','屋脊、门窗与厂房用途'],
  'east-residences':['东园低层与七、八舍','eastResidences','EAST_RESIDENCES','低翼与门厅、阳台布置'],
  'south-living':['南区食堂与宿舍','southLiving','SOUTH_LIVING','层高、入口、广场下沉深度'],
  wenxiang:['文襄楼','wenxiang','WENXIANG','连廊高差、门厅及屋脊'],
  clinic:['江安校医院','services','SERVICES','入口凹深及侧翼层数'],
  tennis:['室内网球场','services','SERVICES','顶棚高度与出入口'],
  facade:['普通建筑','facade','HEIGHTS','入口、立面、屋顶及高度']
}
const names={crosscheck:'交叉核对',group:'仅楼群',inferred:'推断',unnamed:'未命名'}
const checked=new Set(),facets=new Set()
const base='https://lyl101010.github.io/SCU-Jiangan-3D/?place='
const buildings=scene.buildings.map(b=>{
  assert(!checked.has(b.id),'duplicate '+b.id)
  checked.add(b.id)
  const key=family(b)
  assert.ok(custom[key],key)
  assert(names[b.certainty]&&b.plan.length&&b.height>0,b.id)
  const record=official[b.id]??official[b.id.split('.')[0]]??official[extra[b.id]?.siteId]
  if(record)assert.equal(record.name,b.name,b.id)
  const layer=extra[b.id]??raw[b.id]??raw[b.id.split('.')[0]]
  assert(layer,'No geographic source for '+b.id)
  const shape=b.kind==='qiming'?'OSM、校图和照片校位':b.kind==='wing'?'OSM 与照片补绘':b.id==='w1174250744'?'运动用地与双图推断':extra[b.id]?'补绘 '+layer.source:'OSM'
  const basis=record?.refs?.length?' '+record.refs.join('·'):''
  const ref=names[b.certainty]+basis
  const [title,file,doc,unknown]=custom[key]
  const gap=b.id==='e-nw-research'?'进深、檐高、背面与照明为估计。[南面窗组、凹阳台与门厅](docs/RESEARCH.md)已按三机位复核':
    b.id==='w914372357'?'[西侧附翼](docs/RESEARCH.md)归属、层高、位置与窗格待核，现保留 OSM 轮廓':
    b.id==='w604436543'?'[弧墙分格](docs/WINGS.md#b-座弧墙的百叶分格)、[帘与百叶](docs/WINGS.md#b-座弧墙的透光与倒影)、[桥下短梯与双柱](docs/WINGS.md#桥底与外柱)、[门廊玻璃与楼梯](docs/WINGS.md#十二格玻璃和门台)、[门前六柱](docs/WINGS.md#沿银杏步道的长廊)、[临湖端墙](docs/WINGS.md#临湖端墙和门外短梯)窄竖窗、横窗、花池、[楼顶小屋](docs/WINGS.md#三翼屋顶设备及退台)和[三角采光顶](docs/WINGS.md#三翼采光顶和弧带)据全景估算，[门前长阶和侧坡](docs/WINGS.md#侧门的短梯和长坡)、地坪坡度、旁侧斜面与[空中连桥](docs/WINGS.md#斜跨庭院的三座桥)高度、[桥脚下的两对圆柱与短梯](docs/WINGS.md#桥头短梯与双柱)为估算':
    b.id==='w604433535'?'[临水翼](docs/LAW.md)低段约五层、檐高 21.4 米，入口约 22.5 米。高段估高和背面待核':
    b.id==='w604433538'?'[双檐翼](docs/WENXIANG.md)窗间柱和高框据全景估算，院名排字参考效果图，位置及背面待核':
    b.id==='w604433541'?'[环路侧翼](docs/WENXIANG.md#面向东大门的短翼)五对窗、挑檐和屋脊据全景估算，山墙低窗及内院入口待核':
    b.id==='w604433542'?'[单檐翼](docs/WENXIANG.md)照片推断六层。转角横窗和侧墙据全景估算，门位、挑檐高度、下层分格及背面待核':
    b.id==='w599535946'?'北排现状待核，较暗屋面参考[五期影像](docs/NORTHWEST_LABS.md#西北支路两排长楼)，[层数](docs/HEIGHTS.md)、窗列和门位估算':
    b.id==='w599535947'?'楼名沿用公开地图，较亮屋面参考[五期影像](docs/NORTHWEST_LABS.md#西北支路两排长楼)，[层数](docs/HEIGHTS.md)、宽窗和门位估算':
    ['w599537884','w599652563'].includes(b.id)?'[现状待核](docs/LOW_ROOFS.md)，[历史网格](docs/HEIGHTS.md)和[树冠对照](docs/FOOTPRINT_EVIDENCE.md)不足以判定层数或存续':
    b.id==='e-east-annex'?'[两张校图及十一期影像](docs/EAST_SERVICES.md#附屋与小屋的定位复查)不能把两处小屋的旧称归给此面，[高度](docs/HEIGHTS.md)、用途和存续待核':
    b.id==='e-east-services'?'[旧网点定位](docs/EAST_SERVICE_LOCATION.md)未能确认折角楼用途，保留空名。门位和[高度](docs/HEIGHTS.md)为估计':
    b.id==='w599589114'?'楼梯间顶约 10.6 米，[转角色砖](docs/MARKET.md#四段临街橱窗与三段栏板)按图估计，室内、用途和车辆待核':
    b.id==='w599589117'?'沿街局部三层，[橱窗和栏板](docs/MARKET.md#四段临街橱窗与三段栏板)按图估计，[远近轮廓](docs/MARKET.md#d960--远处保留门框和玻璃)已比对，顶层用途待核':
    b.id==='w599589116'?'主街两层，入口处另有挑廊与约 18.8 米屏幕墙，尺寸及楼层用途待核':
    b.id==='w599571305'?'门厅桁架、弧窗分格、后墙及挑檐高度':
    b.id==='w604461377'?'各座分界、矮带用途、[内院](docs/MINGYUAN.md#明远楼后院的三排树)、后侧楼层与檐口、[连廊接口](docs/COLLEGES.md#与明远楼的接口)':
    b.id==='w599579631'?'[右柱与门扇](docs/WEST_COURTS.md#d1034--再看清右柱的两个边角)、[值班窗](src/model/westService.ts)、[砖格和井盖](docs/WEST_COURTS.md#d1039--井盖右方三排砖)按照片估计，开门角度、左翼楼角和立管位置待核':
    b.id==='w599579632'?'[院门后侧](docs/WEST_COURTS.md#照片与楼角的差异)的楼角、窗列、空调、支架位置和[门内树位](docs/WEST_COURTS.md#d1038--从门上缘看进去)仍为估计':
    b.id==='w923118807'?'[门位和楼梯间](docs/EAST_PAIR_DOOR.md)、[窗组](docs/RESIDENCE.md#四舍和五舍的内凹窗)及[铺地](docs/RESIDENCE.md#东园四五舍入口铺地)依校方照片，窗深、左端轮廓与背面待核':
    b.id==='w923118700'?'[百叶及双板](docs/RESIDENCE.md#四舍和五舍的内凹窗)借鉴对楼，[庭院路口](docs/RESIDENCE.md#东园四五舍入口铺地)由照片推定，侧翼色带、背面与设备位置待核':
    b.id==='w604433995'?'[沿街低翼](docs/EAST_THIRD_WING.md)两处高窗参考校方旧照。[巷口树位与玻璃倒影](docs/EAST_THIRD_WING.md#d766--西北巷口)随步道校正。屋顶高度、侧墙、入口和铺面用途待核':
    b.id==='w914373394'?'[院路凹窗与柱廊](docs/EAST_DINING_FRONT.md)按演练照片推断。四层有校方记录，窗深、屋高、末端分格和背面待核':
    b.id==='w956998274'?'[三号楼较有力的候选](docs/FOOTPRINT_EVIDENCE.md#三号楼竣工照更像哪一舍)，[西南面七组开间、两层玻璃门厅和灰石基座](docs/EAST_RESIDENCES.md#八舍西南面)按照片推断，[门前树和步路](docs/EAST_EIGHT_WALK.md)估计。院内入口、背面和层高待核':
    b.id==='w956998275'?'[相邻施工网](docs/FOOTPRINT_EVIDENCE.md#三号楼竣工照更像哪一舍)视线抵达此楼。[门前步道和院内树列](docs/EAST_SEVEN.md)按斜视图估算，短翼、楼层和门位待核':
    b.id==='w956998276'?'[三道石阶和两组双开门](docs/EAST_SIX_DOOR.md)参考校方近照。[高窗](docs/RESIDENCE.md#六舍正面局部)与[树列](docs/RESIDENCE.md#六舍树列)依同组推断，入口全宽、方位与楼高待核':
    b.id==='w599579627'?'[临路两面](docs/RESIDENCE.md#北侧十列窗)按旧照片校位，[帘影](docs/RESIDENCE.md#蓝窗与布帘)估计，[错台](docs/RESIDENCE.md#端墙与侧阳台)、底层与内院待核':
    b.id==='w599579630'?'[南端三列窗](docs/RESIDENCE.md#北侧十列窗)按旧照校位，[帘影](docs/RESIDENCE.md#蓝窗与布帘)估计，[侧阳台](docs/RESIDENCE.md#端墙与侧阳台)深度与背面待核':
    b.id==='w599579628'?'[折角低楼](docs/RESIDENCE.md#低楼转角复原)及[蓝门前设施](docs/WEST_LANE.md#西侧草地的小设施)按旧照估计，进深、门宽和背面待核':
    b.id==='w599579629'?'[低楼](docs/RESIDENCE.md#低楼门窗与通行)上窗位置和[院路](docs/WEST_LANE.md)按旧照估计，遮挡区和后排待核':
    b.id==='w599628789'?'[北望机位](docs/RESIDENCE.md#北望通道)由照片推定，[院路行人](docs/WEST_LANE.md#沿院路散步)为动画，拍摄楼外墙待核':
    ['w599573411','w599573412'].includes(b.id)?'十舍阳台深度、晾衣与设备数量、背立面':unknown
  facets.add(file)
  const status=key==='facade'?'通用':'专项'
  const position=b.center.map(n=>Math.round(n)).join(', ')
  const tail=[!b.name?'用途与名称':null,extra[b.id]?'轮廓':null,gap].filter(Boolean).join('、')
  return {...b,key,title,file,doc,
    line:'| ['+b.id+']('+base+encodeURIComponent(b.id)+') | '+(b.name||'未命名建筑')+' | '+ref+' | '+position+' | '+shape+
      ' | '+b.floors+' / '+b.height+' | '+b.evidence+' | ['+status+'](src/model/'+file+'.ts) | '+tail+' |'}
})
const groups=group(buildings,'key'),facts=group(buildings,'certainty')
const generic=groups.facade?.length??0
const body=[
  '# 建筑建模状态与证据索引','',
  '按真实场景的[模型分组](src/model/registry.ts)和[地理数据](public/data/layout.json)生成。名称、楼群归属和证据代码见[校方地图核验](docs/CAMPUS_MAP.md)及[名称表](data/official.json)。点击编号可在正式网站定位，点击建模状态可查看代码。最新提交是否已上线，以[进度记录](PROGRESS.md)与实际部署提交为准。','',
  '## 总览','',
  '| 范围 | 记录 | 解释 |','|---|---:|---|',
  '| 建筑面 | '+buildings.length+' | 同一楼群可含多个面。同一面也可能包含连体建筑。 |',
  '| 专项模型 | '+(buildings.length-generic)+' | 单体或成组编写，结合实景、平面和局部估计。 |',
  '| 通用模型 | '+generic+' | 保留轮廓与庭院，以用途和尺度生成材质、窗格、屋面和入口。 |',
  '| 名称交叉核对 | '+facts.crosscheck.length+' | 可用资料能对应名称，不能据此断言高度已实测。 |',
  '| 仅核至楼群 | '+facts.group.length+' | 分栋对应关系仍有不确定性。 |',
  '| 位置或名称推断 | '+facts.inferred.length+' | 查阅补绘与命名依据。 |',
  '| 未命名 | '+facts.unnamed.length+' | 数据中保留空名，前端可点击查询编号。 |','',
  'X 向东、Z 向南，单位米，中心四舍五入至米。原点 WGS84 东经 103.999°、北纬 30.560°。层数与高度为场景元数据，复杂楼体的局部屋顶、塔尖和附属构件可能超出。无现场实测。S2 代表 Sentinel-2，SCU 为学校资料，SCUPI 为匹兹堡学院资料，HQ 为后勤资料。OSM 轮廓也可能过时。详见[地理记录](docs/OSM.md)和[资料及许可](DATA_SOURCES.md)。','',
  '## 非建筑地标','',
  '| 对象 | 已建内容 | 仍需核实 |','|---|---|---|',
  '| [东门与长桥](docs/AXIAL.md) | 三拱门、[入口前庭](docs/GATE_GARDEN.md)、两幅桥面、横接与护栏 | 桥板标高、外侧书形石刻题字 |',
  '| [明远湖](docs/SHORE.md) | 水域和内环、草坡、石级、观景平台 | 岸坡断面与平台精确位置 |',
  '| [公共空间](docs/LANDSCAPE.md) | 南门、[白石桥与江安河](docs/RIVER.md)、[不高山](docs/HILL.md)、[景观水道](docs/CANAL.md)、青春广场与[示意喷泉](docs/WATERSIDE.md) | 现状铺地、喷头位置和高度 |',
  '| [知识广场](docs/PLAZA.md) | 环岛、石带、入口圆纹 | 铺装范围与接缝 |',
  '| [校园路牌](docs/WAYFINDING.md) | 路名和导览方向牌 | 牌位、方向和版面为推断 |',
  '| [运动场](docs/COURTS.md) | 球场、跑道、设备和标线 | 场地设备与数量 |',
  '| [地形及植被](docs/VEGETATION.md) | 相对高差、树木、灌木、绿地明暗 | 树位、树种与高程 |','',
  '## 逐栋记录','',
  '此处的建模状态描述当前源码。几何检查、相机截图和真人设备验证属于不同证据，详见专项说明和进度。修改模型分类或地理数据后，在云端执行 `npm run inventory`。',''
]
for(const [key,[title,file,doc]] of Object.entries(custom)){
  const items=groups[key]
  if(!items)continue
  await Promise.all([access('docs/'+doc+'.md'),access('src/model/'+file+'.ts')])
  body.push('### ['+title+'](docs/'+doc+'.md) · '+items.length+' 个面','')
  for(const [category,set] of Object.entries(group(items,'category'))){
    if(key==='facade')body.push('#### '+category,'')
    body.push('| 地图编号 | 名称 | 命名证据 | 中心 X, Z | 轮廓 | 层 / 米 | 尺度依据 | 建模 | 待核实 |',
      '|---|---|---|---|---|---|---|---|---|')
    for(const item of set)body.push(item.line)
    body.push('')
  }
}
const inventory=body.join('\n')
const article='BUILDING_STATUS.md'
assert.equal((inventory.match(/^\| \[.*\]\(https:\/\/lyl101010/gm)||[]).length,buildings.length)
if(process.argv.includes('--check')){
  assert((await read(article))===inventory,'Building index changed. Run npm run inventory.')
  const requirements=await read('PROJECT_REQUIREMENTS.md')
  for(let i=1;i<=29;i++)assert(requirements.includes('**R'+String(i).padStart(2,'0')+'　'),'missing requirement '+i)
  for(const file of ['AGENTS.md','PROJECT_REQUIREMENTS.md','PROJECT_PLAN.md','PROGRESS.md',
    'PROGRESS-2026-12-14-20.md','PROGRESS-2026-12-22-29.md','DATA_SOURCES.md','BUILDING_STATUS.md','DECISIONS.md']){
    const md=await read(file)
    assert(md.length>300,file+' is incomplete')
    for(const [,target] of md.matchAll(/\]\(([^)\s]+)\)/g)){
      if(!target.startsWith('#')&&!target.match(/^[a-z]+:/))await access(target.split('#')[0])
    }
  }
}else await writeFile(article,inventory)
console.log('Building index:',buildings.length,'footprints,',buildings.length-generic,'specialized,',generic,'general; source files:',facets.size)
