import {side as wenSide,short as wenGlass,tall as wenHigh} from '../../data/wenxiang.json'
import type { Building, Campus, Category, Point, Polygon, Ring } from '../core/types'
import {footprint} from '../core/buildingPlan'
import { hasCourtGate } from '../model/westGatePlan'
import { gymApproach,gymTarget } from '../model/arenaPlan'
import { swimApproach,swimTarget } from '../model/swimSite'
import { panel } from '../model/auditoriumPlan'
import { qimingFrame,midDoor } from '../model/qimingArcade'
import {canalAxis,canalSite,deckTop} from '../model/canalPlan'
import {southGate} from '../model/southGatePlan'
import { bridgeFrame, gateFrame } from '../model/axialPlan'

export interface Place {
  id:string
  name:string
  aliases:string[]
  category:Category
  point:Point
  y:number
  shape?:Polygon
  block?:Building
  label?:string
  body?:string
  walk?:Point
  look?:Point
  view?:string
  ridge?:number
  rank:number
}
type Info={body:string;label?:string;view?:string;walk?:Point;look?:Point;rank?:number;ridge?:number}
const facts:Record<string,Info>={
  'e-nw-annex':{body:'校方位置图将纳米楼标在支路东北侧。公开地图的同名建筑在路对面，导览仅确认楼群，单栋用途和门位待核。',view:'nanoHalls',label:'纳米楼一带',rank:54},
  w599562714:{body:'西区游泳池北面，工作室沿路展开。红色端墙和浅坡顶依据学院照片，门位与层数为估计。',view:'mediaStudio',rank:53},
  w599640332:{body:'二号运动场西北角。蓝色分段屋檐下，沿着白色方柱可以走过一段有遮蔽的门廊。',view:'trackOffice',rank:55},
  w923747041:{body:'东园餐厅东侧。两处深色山墙错开，庭院内有刻着中心名称的景石和金属格栅。景石位置与屋脊高度为估算。',label:'喜马拉雅研究中心',view:'himalaya',rank:63},
  w599652564:{body:'江安河东岸的实验楼群。校方地图在这里标有水利水电本科实验基地二号综合楼，长楼与折角楼的具体楼号仍待核实。',rank:54,view:'hydroLabs'},
  w599652565:{body:'公开地图标注的实验办公基地。面向支路的楼体按三层表现，屋面小间与端墙开窗参考校方位置图。',view:'hydroCorner'},
  w599652567:{body:'土木结构实验室在明远大道旁。长窗后是高大的结构实验厅，西侧附房按局部两层表现。门位为推断。',rank:62,view:'civil'},
  w337931367:{body:'从院内小路可以看到基础力学实验室的两排窗，正对面是土木结构实验室。',rank:48,view:'mechanics'},
  w599652561:{body:'车间内院东侧的长条楼，北端紧邻热工和钳工车间。楼名沿用公开地图，校图在此标为综合楼。',view:'innerWorkshop'},
  w950228545:{body:'二号运动场南侧的玻璃站房，参考学校发布的快递服务中心照片还原酒红色竖板和雨棚。',view:'parcels',rank:46},
  w950230939:{body:'驿站东侧的小院。校方示意图中的两段短翼朝向运动场，门廊和层高为估计。',view:'mail'},
  w599652893:{body:'江安河南岸的坡顶小楼。模型按校方示意图绘制红砖色底层和浅色上层，屋面坡度为估计。',view:'lodge'},
  w1054316582:{body:'科研大楼西边的小楼。校区图标作附属用房，公开地图另有名称，现行门牌未核实。南侧有两组蓝色窄窗，后段较低。',label:'科研楼附属用房',view:'northwestAnnex',rank:47},
  w599534385:{body:'基础医学实验楼所在片区。校方位置图在这里标注实验动物中心，周围三座楼的具体归属仍待核实。',view:'northwestCourt',rank:46},
  w599534384:{body:'北侧楼体在院子里向西折出一段低翼。窗列、檐高参考校方示意图与多期楼影估计。',view:'northwestBlock'},
  w599534387:{body:'三栋之间的低楼。附近是校图标注的基础医学实验楼一带，单栋名称仍待确认。',view:'northwestCourt'},
  w599535946:{body:'支路北侧的长条轮廓来自公开地图。卫星图上屋面与周围铺地难以分清。建筑现状、名称和用途待核，三层外观和入口为估计。',view:'northwestNorth'},
  w599535947:{body:'支路南侧，公开地图标为材料实验室。近年卫星图上这一排比北排亮。楼名待核，模型中的三层窗和门位为估计。',view:'northwestMaterials'},
  'e-east-grove-w':{body:'启智路旁林地中的西侧低屋，隔着约十六米空地可以看到东侧的小屋。位置和灰色屋面参考公开轮廓与校方地图。',view:'eastGrove'},
  'e-east-grove-e':{body:'启智路南侧两处小屋中靠东的一处。灰色屋顶有局部抬高，层高与窗格按图示估计。',view:'eastGrove'},
  w599534386:{body:'主楼南面有五排窗，西侧可以看到蓝灰色玻璃和入口台阶。北侧院落里的楼暂未核实楼名。',label:'新能源院',view:'energy',rank:66},
  'e-nw-c':{body:'新能源院北侧的楼体，轮廓和五层外观为推断。可能对应学校发布的扩建工程，尚无可靠的分栋名称。',view:'energyCourt',rank:0},
  w599562724:{body:'钢网架下是四片蓝绿色球场，抬头能看到分成八个锥面的膜顶。虚拟导览中可以从门口进入。',rank:70,view:'tennisRoof',walk:[-707.78,7.72],look:[-708.5,14.28]},
  w599573415:{body:'江安校医院临近西园二餐厅。主入口按校方全景中的招牌和转角位置还原，楼层和背面外观为估计。',rank:69,view:'clinic',walk:[-858.81,477.86],look:[-857.97,489.95]},
  w599589114:{body:'从美食广场向南看，彩色方砖和红色小篷旁边有一处挑高的入口。沿街向东可到横跨步道的连廊。开间、招牌和车辆为示意。',view:'marketStudio',walk:[-758.16,437.489],look:[-754.972,445.592]},
  w599589116:{body:'从青春广场望去，商业街东头的白墙上有一块深色屏幕。绕到橙色挑廊一侧，沿骑楼可以走向西园二餐厅。墙高与店面为估计。',view:'marketEnd'},
  w599589115:{body:'步行街两侧是骑楼和商铺。经过高架连廊下方，向东北可到青春广场。招牌为示意。',view:'street',walk:[-742.75,426.3],look:[-720.1,426.55],rank:73},
  w599647565:{body:'两片起伏的玻璃幕墙夹着中庭，屋顶有一圈向上卷起的弧形构架。到广场中央回望，能看见石阶上的金色馆名。',label:'江安图书馆',view:'library',walk:[-90.9,118.7],look:[-107.5,88.2],rank:110},
  w604436540:{body:'这里是同学们常说的“一教”。浅灰框架下有陶红色窗带，黄色端墙另一头连着水上报告厅。',view:'qiming',walk:qimingFrame.q(midDoor,6.57),look:qimingFrame.q(midDoor,-3),rank:95},
  w604436543:{body:'启明楼的西南翼。玻璃门厅面对连廊，沿弧形窗墙可走向水上报告厅。',view:'wingB',walk:[-193.12,337.76],look:[-186.685,338.545],rank:64},
  w604436542:{body:'三座弧形教学楼中居中的一座，外侧有连续的深色窗带。',view:'wingC',walk:[-121.04,282.25],look:[-117.9,286.55],rank:65},
  w604436541:{body:'靠近知识广场的一翼。橙红色外墙和浅色框架上方留有高挑的开口。',view:'wingD',walk:[-30.3,278.2],look:[-42.96,277.4],rank:65},
  w604461376:{body:'江安校区的行政楼。深色塔楼下方是玻璃雨棚和宽石阶，另一侧有连廊通向易明楼。',view:'mingyuan',walk:[101,360],look:[120.42,353.18],rank:93},
  w604461378:{body:'第一基础实验楼。白色框架、外廊和圆形楼梯间围合出院落，深色端塔高出主楼。',view:'qizhi',walk:[334,237],look:[324.3,225.6],rank:79},
  r9454823:{body:'第二基础实验楼，位于图书馆东北侧。平面围出两处内院，入口上方有一排橘红色的高窗。',view:'shuiming',walk:[-36,1],look:[-23.45,-8.84],rank:85},
  w604461377:{body:'又名综合教学楼，A、B、C 座共用此处定位。楼外有密排浅色遮阳片，从连廊下可步行前往明远楼。',view:'yiming',walk:[86.3,323.19],look:[92.94,318.2],rank:68},
  w599571305:{body:'从长桥西端经过青春广场，就能看到玻璃弧面门厅和竖排金色馆名。',view:'westCafe',walk:[-603.84,300.86],look:[-633.2,308.34],rank:84},
  w599579626:{body:'西园步行街西侧。两座陶红色塔体之间，是银灰色弧形门厅。',view:'westCafe2',walk:[-876.42,466.19],look:[-881.78,487.03],rank:74},
  w914373394:{body:'左侧宽阶梯连接二楼，右侧高门架内嵌着深棕色挑出体块。',view:'eastCafe',walk:[202.54,-441.21],look:[243.43,-451.48],rank:77},
  w573621755:{body:'体育馆正面沿弧线展开，透空环梁围着屋顶。面向正门左转，穿过独立支墩和楼梯之间的挑檐，可以绕到侧面。',rank:91,view:'gymWalk',walk:gymApproach,look:gymTarget},
  w1174250744:{body:'红棕色遮阳片的缺口从转角向两边起伏。沿台阶可到正门，向左绕过花池可走进侧廊。轮廓按场地和两张近照估算。',view:'swimming',walk:swimApproach,look:swimTarget,rank:69},
  w604434193:{body:'翰雅楼是艺术学院所在的楼群。沿石墙下的通道可走到江安河边。西侧是美术馆，南侧草坡旁的台阶能通往屋顶。',view:'art',walk:[-547.68,185.98],look:[-539,181.47],rank:80},
  r12537516:{body:'建筑与环境学院所在的筑景楼。门前两段宽石阶通向钢棚下的入口，回廊环绕中庭。',view:'designEntry',walk:[-132.55,-133.95],look:[-116.62,-146.37],rank:80},
  w681334496:{body:'水明楼东院的弧形低翼，与主楼相连，没有查到独立楼名。可以从上方看灰色弧顶与红棕铺地。步行从主楼外开始。',view:'innerAnnex',rank:0},
  w604433537:{body:'文襄楼二区。灰砖外墙与浅色窗楣围出庭院，沿横廊可以穿到另一侧。',rank:75,view:'wenCourt'},
  w604433538:{body:'文襄楼一区。站在水边看，两道挑檐在转角处与写着“文学院”的深色高墙相接。沿着窗下的路往东走，可以看到玻璃转角。',rank:73,view:'wenName',ridge:wenHigh.ridge},
  w604433542:{body:'从仿古校门朝校内看，右手边这段文襄楼有六组双窗，玻璃窗带绕过楼角。步行从临水一侧的门前开始。楼层和门位依据全景估算。',rank:52,view:'wenGlass',ridge:wenGlass.ridge},
  w604433541:{body:'文襄楼三区。朝向环路的一面，挑檐下有十格红色遮阳板。步行从内院一侧的台阶前开始。具体分区、层数和门位仍待核实。',rank:60,view:'wenRoad',ridge:wenSide.ridge},
  w604433540:{body:'文襄楼群北侧的外国语学院。窗格、入口与院内支路依据校方图像推断。',rank:72,view:'wenEast'},
  w604433535:{body:'浅色石阶通向玻璃门厅，院名竖排在右侧砖墙上。从历史文化长廊望向这里，可以看到两段高低不同的坡屋顶。较高的一段有两道挑檐。',view:'lawEntry',walk:[237.5871,-204.727],look:[243.9096,-209.6286],label:'文襄楼 · 法学院',rank:78},
  w923118700:{body:'与东园四舍相邻的高层学生公寓，两栋宿舍之间是通向食堂的道路。',view:'eastLane',walk:[222.82,-537.33],look:[232.38,-546.14],rank:71},
  w573626727:{body:'东园北侧的低层宿舍。六层楼体与另两排宿舍平行，山墙正中有一列窄窗。',view:'eastLow',walk:[129.39,-394.73],look:[127.07,-403.92],rank:57},
  w573626705:{body:'一舍与三舍之间的长条宿舍。浅色阳台延伸到楼体短边，深色楼梯窗将长立面分成数段。',view:'eastLow',walk:[123.4,-390.44],look:[125.21,-378.09],rank:55},
  w604433995:{body:'临近文襄楼。2019 年照片中，沿街的粉色附翼有成排长窗，北段抬高处有三扇白框窗，一上两下。沿街铺面现状与入口位置待核。',walk:[181.25,-328.28],look:[171.17,-336.62],rank:54},
  w956998275:{body:'与六舍相对的高层宿舍。下部为深灰色，两侧窗间穿插暖红色和浅色竖带。',view:'eastSeven',walk:[59.92,-474.58],look:[47.73,-485.84],rank:63},
  w956998274:{body:'东园北端的折角公寓。西南面有成对的阳台和两层玻璃门厅，按竣工照片和楼间位置推断。院内入口和楼层仍待核实。',view:'eastEight',walk:[10.017,-537.049],look:[16.373,-542.149],rank:60},
  w599573414:{body:'西园商业街北侧的两层建筑。名称沿用公开地图，房屋的现有用途尚未核实。',view:'westWork',walk:[-872.41,466.87],look:[-889.81,457.12]},
  'e-engineering':{body:'卓越工程师教学训练中心。入口和高跨屋顶按公开方案及学院照片复原，楼体边界为推断。',view:'engineering',walk:[-398.60,-285.53],look:[-381.07,-298.82],rank:55},
  'e-art-center':{body:'多学科交叉融合平台及艺术教育中心。主楼高度依据不同季节的影子估算，入口和附楼轮廓仍待核实。',view:'artsCampus',walk:[559.51,-285.16],look:[566.73,-275.58],rank:68},
  'e-nw-research':{view:'research',body:'多学科交叉研究创新大楼。校方资料提及十楼，屋顶和入口高度为估算。',walk:[-840.73,-382.35],look:[-844.71027,-395.68011],rank:61},
  w956998276:{body:'东园高层公寓。入口的三道浅灰石阶、蓝灰窗框和两组玻璃门参考校方照片。上层阳台和楼高按同组宿舍推断。',view:'eastSix',walk:[120,-536.53],look:[115.55,-532.98],rank:68},
  w599579631:{body:'沿院墙可见西园八舍的门牌和球形灯。院门参照校方照片，宿舍楼背面和门位为估计。',rank:58,view:'westEightGate'},
  w599573411:{body:'从西园十舍院门望向内院，阳台和楼梯间交替排列。门厅参考带楼号的校方照片，楼间细节为推断。',rank:57,view:'westTenGate'},
  w599579627:{body:'西园六舍的宿舍组团，几栋楼之间围出开放的绿地与步道。',view:'westLane',walk:[-854.32,586.48],look:[-855.72,580.96],rank:66},
  w599579629:{body:'西园七舍的宿舍组团，可从二舍一侧往北看成排的浅色宿舍楼。',view:'westLane',walk:[-807.67,564.65],look:[-804.86,575.29],rank:66},
  w923118807:{body:'东园北部的高层宿舍。沿四舍与五舍之间的步道，可以看到红白分色的外墙、成对的百叶和首层雨棚。',view:'east',walk:[226.47,-531.83],look:[216.52,-523.47],rank:79},
  w599628789:{body:'西园南侧的宿舍区。低层宿舍围绕院落排布，楼间有步道和成排行道树。',view:'west',walk:[-810.94,613.46],look:[-807.77,626.07],rank:77},
  'e-pitt-n':{body:'匹兹堡学院大楼北楼。入口有玻璃雨篷和上行外阶。南北楼轮廓均按公开资料估算。',rank:75,view:'scupi',walk:[863.38,147.86],look:[858.65,119.14]},
  w1157443194:{body:'灾后重建与管理学院的三栋建筑围出中庭。拱廊沿着庭院水池展开，灰色砖墙衬着红色窗框。',rank:71,view:'idmr'},
  w1157443195:{body:'灾后重建与管理学院楼群，西南入口和拱廊依据学院公开照片复原。',rank:56,view:'idmrDoor'},
  'e-south-dorm-b':{body:'江安南区学生宿舍。三处高层体量共用组团名称，位置、轮廓和层高依据公开资料近似还原。',rank:72,view:'southLiving',walk:[852.66,301.32],look:[858.37,318.92]},
  'e-south-dorm-c':{body:'食堂东侧的南区学生宿舍。长条形屋面可从卫星影像中辨认，楼号未核实。',walk:[984.53,336.60],look:[989.77,343.30]},
  'e-south-dorm-d':{body:'南区运动场旁的折角高层宿舍。建筑轮廓和阳台分布为近似复原。',walk:[1046.27,291.21],look:[1052.1,298.71]},
  'e-south-canteen':{body:'江安南区食堂位于学生宿舍和教学区之间，北侧为下沉广场。外观和位置按校方资料及卫星影像估算。',rank:76,view:'southFood',walk:[936.16,255.79],look:[927.99,278.58]},
  'e-security-n':{view:'northernRows',body:'蓝边和橙边的两排低楼围着一条小路。校方图示标注了保卫处，单栋名称、门窗与层高为近似复原。',walk:[-934.5,-32.24],look:[-945.78,-37.06]},
  'e-security-s':{view:'northernRows',body:'江安校区保卫办所在楼群。靠宿舍的一排用橙色檐边表示，单栋用途与层数待核实。',walk:[-934.5,-32.24],look:[-942.74,-23.18]}
}
/** Keep shared links useful after the southern compound was rechecked. */
export function placeId(key:string|null){
  return key==='e-south-dorm-a'?'e-south-dorm-b':key??''
}
function buildingPlace(b:Building):Place{
  const item=facts[b.id]??(hasCourtGate(b.id)?{
    body:'西园围合式宿舍。楼群以地图轮廓为准，院门位置与细节依据庭院缺口、附近道路和同类宿舍推断。',rank:46
  }:undefined)
  const rank=item?.rank??(b.name?b.certainty==='crosscheck'?43:b.certainty==='group'?29:22:0)
  return {id:b.id,name:b.name||'未命名建筑',category:b.category,aliases:b.aliases,point:b.center,
    shape:footprint(b),y:b.height,block:b,...item,rank}
}
function midway(path:Ring):Point{
  let len=0
  const lengths=path.map(([x,z],i)=>{
    if(i>0)len+=Math.hypot(x-path[i-1][0],z-path[i-1][1])
    return len
  })
  const i=lengths.findIndex(v=>v>=len*.5)
  if(i<1)return path[0]
  const t=(len*.5-lengths[i-1])/(lengths[i]-lengths[i-1])
  return [path[i-1][0]*(1-t)+path[i][0]*t,path[i-1][1]*(1-t)+path[i][1]*t]
}
export const popular=['w599647565','long','r9454822','w604436540','w604461376','east','w573621755','w925856181']
export const stops=[
  'east','w604526845','culture-walk','w573621755','w923118807','w604433535','r9454823',
  'w599647565','long','r9454822','hall','w604436540','w604461376','w604463312','n8825322620',
  'w599640325','w599628789','w599589115','w925856181','w604434193','w953612114','w681334505'
]
export const categories:Category[]=['校园风光','教学科研','图书文博','生活服务','体育运动','行政办公']
export function directory(data:Campus){
  const all=data.buildings.map(buildingPlace)
  const add=(id:string,name:string,point:Point,aliases:string[],info:Info,y=0,category:Category='校园风光')=>{
    const shape=data.areas.find(a=>a.id===id)?.plan
    all.push({id,name,point,aliases,y,category,rank:63,...info,shape})
  }
  const games=(id:string,name:string,point:Point,aliases:string[],info:Info)=>add(id,name,point,aliases,info,0,'体育运动')
  add('long','长桥',[-300,228.8],['江安长桥','江安大桥'],{rank:106,view:'bridge',body:'两幅平行的桥面从知识广场通向青春广场。走到横向连接处，可以换到另一侧看湖。',walk:bridgeFrame.q(-4,8.5),look:bridgeFrame.q(-214,8.5)},1.25)
  add('r9454822','明远湖',[-235,13],['江安湖','湖区','湖心岛'],{rank:104,view:'lake',body:'站在湖边望向东南，能看到江安图书馆、长桥和伸向水面的报告厅。步行入口设在岸边。',walk:[-365.25,57.5],look:[-143.2,60]})
  add('east-entrance','东大门',gateFrame.q(0,57),['东门','东校门','江安东门','东门入口','东门岗亭'],{rank:90,view:'eastPortal',walk:gateFrame.q(0,71),look:gateFrame.q(0,0),body:'从两侧玻璃门房之间向校内看，穿过环路和树阵就是东门牌坊。石墙与通道参考校方全景，漫游路线仅供线上游览。'},4.48)
  add('east','东门牌坊',gateFrame.q(0,0),['仿古校门','江安校门','牌楼','仿古门'],{rank:96,view:'gate',body:'这座三拱仿古校门位于东门以内。正面的“國立四川大學”从右向左读，穿过中间的拱门就是景观水道。',walk:[539.27,-329.38],look:gateFrame.q(0,0)},12.15)
  const hall=qimingFrame.q((panel.a+panel.b)/2,(panel.lip+panel.root)/2)
  add('hall','水上报告厅',hall,['第一教学楼报告厅','水上演讲厅'],{rank:80,view:'hall',body:'启明楼向湖面悬挑的报告厅，临水端是倾斜玻璃窗，下方有四根圆柱。从长桥南侧望过去最清楚。',walk:bridgeFrame.q(-87,8.5),look:hall},panel.top+.8,'教学科研')
  add('w604526845','景观水道',canalAxis.q(369,.41),['水景长廊','水渠'],{rank:81,view:'canal',walk:[499,-288],look:[331,-167],body:'从东门牌坊向西南延伸的水道，明远大道从中间穿过。两段水面各有一座斜桥。'})
  const [western,crossing]=canalSite(data),mid=crossing.point(0,.607)
  add('culture-walk','历史文化长廊',mid,['文化长廊','日历雕塑','长廊日历','水上斜桥','文化长廊东段','东段斜桥'],{
    rank:74,view:'cultureWalk',walk:mid,look:crossing.point(17,.607),
    body:'长廊于 2006 年落成，两岸有 36 组、72 幅日历造型雕塑。模型中的图案为示意。步行从东段斜桥出发，沿着左手边的方石走向文襄楼。'
  },deckTop)
  const west=western.point(0,.607)
  add('culture-west','文化长廊西段',west,['西段斜桥','长廊西段','历史文化长廊西段'],{
    rank:62,view:'canalWest',walk:west,look:western.point(17,.607),
    body:'明远大道西侧的水道上也有一座斜桥。沿右手边的方石向西走，抬头向右能看见水明楼。方石的数量和尺寸参考东段估算。'
  },deckTop)
  add('corridor-bridge','长廊桥',canalAxis.q(243.214,0),['明远大道长廊桥','苏铁花池'],{
    rank:69,view:'canalHedge',walk:[256.2776,-114.4681],look:[274.9988,-104.2465],
    body:'沿明远大道人行道向东南走，左边是红石花池和苏铁。透过绿篱，能沿景观水道望向东门牌坊。花池分布按全景估算。'
  },.13)
  add('w920925179','知识广场',[-24,97],['图书馆广场','知识广场大草坪'],{rank:88,view:'medium',walk:[-80,143],look:[-141,83],body:'图书馆前的开阔广场。向西走是桥头花池和长桥，向东能看见环形草坪。'})
  add('w925856181','青春广场',[-588,304],['西园广场'],{rank:88,view:'youth',walk:[-568,302],look:[-639,312],body:'长桥西端的广场，向西是弧形玻璃门厅的西园一餐厅，往西南可到商业街。'})
  add('n8825322620','南大门',[37.42,458.06],['南校门','南门'],{rank:83,view:'southGate',walk:southGate.q(-9.02,-24.5),look:southGate.q(-9.02,-.5),body:'江安校区南侧入口，内侧是明远广场。'},6.1)
  add('n8825322618','东南门',[547.23,209.45],['东南校门'],{rank:48,body:'江安校区东南侧入口，位置依据公开校界和校门点位。'})
  add('w604463312','明远广场喷泉',[23.29,397.63],['明远广场','喷泉','南大门广场'],{rank:72,view:'fountain',walk:[31.7,431.25],look:[23.29,397.63],body:'中央喷泉北端有红棕色石墙。水池范围来自公开地图，水位与喷泉为演示效果，侧池现状待核。'})
  add('w953612114','白石桥',[-611.63,-33.95],['江安河桥'],{rank:67,view:'river',walk:[-611.1184,1.1843],look:[-593.7258,-57.2315],body:'明远大道上跨江安河的桥梁，可从桥上远望河道与不高山。'})
  add('w681334505','不高山',[-733,-180],['不高山公园','不高山石碑','不高山入口'],{rank:73,view:'hillWalk',walk:[-605.97,-90.1897],look:[-615.186,-100.237],body:'从白石桥向北，明远大道西侧草坡上的立石刻着“不高山”。石后是扇形叶丛，左前方有一块卧石。坡度、石高和树位按全景估算。'},8)
  add('w291753949','江安河',[-560,-15],['江安河畔','河边步道','江安河步道'],{rank:49,view:'river',walk:[-578.426,-42.6],look:[-562.597,-33.858],body:'从白石桥向东望，两岸的步道沿河湾伸向树林。步行从北岸出发，右手边是江安河。岸坡、步道和树木位置按公开影像估算。'})
  add('w836330308','德水',[167,195],['德水河'],{rank:39,body:'教学区东侧的水景，岸线依据公开地图简化。'})
  add('e-south-bridge','南区过街天桥',[738.5,94.5],['南区天桥'],{rank:58,walk:[738.5,94.5],look:[761,124],body:'连接南区的步行通道。桥位、坡道与净高为简化估算。'},6.3)
  games('w604464166','一号运动场',[530,65],['东区运动场','1号运动场','足球训练场','足球场'],{rank:78,view:'eastField',walk:[572.65,75.07],look:[596.58,64.42],body:'东侧的足球训练场，按照校方平面资料绘制并列的两片草场。'})
  games('w599640325','二号运动场',[-394,464],['西区运动场','2号运动场','田径场','操场','跑道'],{rank:83,view:'westField',walk:[-429.41,485.74],look:[-441.12,416.46],body:'长桥西南方的田径场。环形跑道围着一片足球场，东西两侧是球类场地。'})
  games('w599640324','三号运动场',[-518,531],['3号运动场','篮球场','多功能运动场'],{rank:63,walk:[-505.64,571.1],look:[-512.28,559.63],body:'西园一带的多功能球场。各片球场的划线和设施为简化推断。'})
  games('e-south-court-sport','南区运动场',[1071,341],['南区篮球场','江安南区运动场','南区球场'],{rank:59,view:'southField',walk:[1046.87,359.85],look:[1060,349.6],body:'南区宿舍东南侧。蓝色与绿色球场、深色围网参照匹兹堡学院活动照片，场地数量、边界和分线为估计。'})
  games('w599640330','二号运动场旁球场',[-290,486],['篮球场','羽毛球场'],{rank:46,body:'二号运动场东侧的球类运动场地。'})
  games('w599562720','西区游泳池',[-819,105],['游泳池','露天泳池'],{rank:62,view:'pools',body:'西区的露天游泳池区域，水池和周边步道根据场地估算。'})
  games('w599562722','网球场',[-698,116],['室外网球场','西区网球场'],{rank:58,view:'pools',walk:[-696.11,146.61],look:[-692.86,126.22],body:'位于西园宿舍和室内网球训练中心附近的室外场地。'})
  const roads=new Set(['长桥'])
  for(const way of data.ways){
    if(!way.name||roads.has(way.name))continue
    roads.add(way.name)
    add(way.id,way.name,midway(way.path),[],{rank:18,body:'校园道路。选择步行可前往这段道路的中部。'})
  }
  return all
}
const lookup=(s:string)=>s.normalize('NFKC').toLowerCase().replace(/[\s·（）()_-]/g,'').replaceAll('寝室','宿舍').replaceAll('饭堂','食堂')
export type SearchEntry=Pick<Place,'name'|'aliases'|'rank'|'category'>
export function search<T extends SearchEntry>(list:T[],raw:string,category?:Category){
  const key=lookup(raw)
  const result=list.filter(p=>p.rank&&(!category||p.category===category)).map(p=>{
    const score=key?Math.max(...[p.name,...p.aliases].map((label,i)=>{
      const s=lookup(label)
      return s===key?2000-(i?200:0):s.startsWith(key)?1000:s.includes(key)?500:0
    })):1
    return {p,score:score?score+p.rank:0}
  }).filter(r=>r.score>0).sort((a,b)=>b.score-a.score)
  const names=new Set<string>()
  return result.map(v=>v.p).filter(p=>{
    if(names.has(p.name))return false
    names.add(p.name);return true
  })
}
