import type { Point, Vec } from './types'
import {lenses as gallery} from '../../data/art-gallery.json'
import {lens as artPassage} from '../../data/art-passage.json'
import {lens as artSlopePhoto} from '../../data/art-slope.json'
import {lens as artStairPhoto} from '../../data/hanya-stairs.json'
import {overview} from './overview'
import {bridgeFrame,bridgeSill,bridgeSlab} from '../model/axialPlan'
export type View={eye:Vec,aim:Vec,fov?:number,roll?:number,shift?:Point}
export const views:Record<string,View>={
  // Three rotations about one SCU panorama station. See data/mingyuan.json.
  mingyuanPhoto:{eye:[103.3932,1.7192,361.6022],aim:[113.0381,4.3515,354.9654],fov:97.125},
  mingyuanUpper:{eye:[103.3932,1.7192,361.6022],aim:[109.5115,11.2516,357.64],fov:97.125},
  mingyuanPlaza:{eye:[103.3932,1.7192,361.6022],aim:[108.3046,-3.5092,351.9823],fov:97.125},
  // Rear courtyard, estimated from the SCU map and the two wings.
  mingyuanCourt:{eye:[195.94,35,362.74],aim:[150.24,5.6,315.83],fov:54},
  mingyuanTrees:{eye:[164.61,1.69,341.34],aim:[156.39,4.17,307.39],fov:64},
  mingyuanRows:{eye:[180.98,1.68,335.18],aim:[151.48,3.4,296.3],fov:58},
  westEightSide:{eye:[-754.447,1.68,530.028],aim:[-758.092,3.21,526.855],fov:64},
  westTenSide:{eye:[-907.137,1.68,392.474],aim:[-911.836,4,390.162],fov:61},
  westEightPhoto:{eye:[-763.925,1.5,531.5148],aim:[-754.0885,1.1364,529.7507],fov:51.898},
  westEightGate:{eye:[-763.74, 1.72, 532.77],aim:[-758.33, 1.91, 531.32],fov:59},
  westTenGate:{eye:[-882.29, 1.73, 388.42],aim:[-952.65, 4.6, 401.35],fov:47},
  westTenInside:{eye:[-919.81,2.32,399.14],aim:[-951.3,9.3,409.24],fov:46},
  westBlue:{eye:[-599.55, 64, 687.43],aim:[-681.97, 12.5, 617.28],fov:49},
  westCourts:{eye:[-716.22, 73, 322.82],aim:[-863.64, 9, 256.52],fov:50},
  westRed:{eye:[-881.1, 111, 252.63],aim:[-972.94, 11, 124.02],fov:55},
  westTwentyTwo:{eye:[-849.47, 69, 90.15],aim:[-938.94, 8, 51.65],fov:51},
  westEightPortrait:{eye:[-774.6,1.69,535.34],aim:[-758.47,3.13,531.12],fov:66},
  westTenPortrait:{eye:[-879.34,1.64,387.89],aim:[-892.12,3.42,391.02],fov:58},
  rearHalls:{eye:[-790,59,-447],aim:[-851,3,-490],fov:55},
  nanoHalls:{eye:[-926,78,-132],aim:[-1002,5,-204],fov:54},
  nanoDoor:{eye:[-951.78,1.72,-228.18],aim:[-964.40,3.85,-231.29],fov:47},
  northSheds:{eye:[-995,34,-91],aim:[-1011,4,-178],fov:42},
  mediaStudio:{eye:[-838.23,1.72,31.27],aim:[-839.61,4.71,20.16],fov:63},
  trackOffice:{eye:[-444.78,1.72,404.81],aim:[-448.19,3.21,384.12],fov:47},
  himalaya:{eye:[461.78,51,-398.02],aim:[408.32,3,-475.66],fov:49},
  himalayaStone:{eye:[430.42,1.64,-501.62],aim:[424.55,1.42,-495.50],fov:34},
  himalayaDoor:{eye:[427.30,1.64,-480.46],aim:[418.41,2.32,-473.32],fov:60},
  civilLabs:{eye:[-427,67,-233],aim:[-477,3,-300],fov:55},
  civil:{eye:[-461.56,1.71,-255.56],aim:[-472.19,4.91,-266.80],fov:59},
  mechanics:{eye:[-476.11,1.69,-305.9],aim:[-481.08,3.77,-315.91],fov:58},
  innerWorkshop:{eye:[-280.71,1.71,-378.73],aim:[-264.31,3.83,-380.33],fov:52},
  parcels:{eye:[-405.7,21,533.39],aim:[-381.16,2.3,577.99],fov:53},
  parcelDoor:{eye:[-385.81,1.72,558.95],aim:[-383.05,2.1,569.6],fov:43},
  mail:{eye:[-336.33,15,539.39],aim:[-332.93,1.8,564.35],fov:56},
  lodge:{eye:[-649.88,21,-236.47],aim:[-630.46,4.5,-263.42],fov:49},
  energy:{eye:[-789.5,10.9,-307.4],aim:[-745,11.7,-392.6],fov:25.4},
  energyFront:{eye:[-779.56,2.05,-362.71],aim:[-755.4,12.2,-390.55],fov:59},
  energyDoor:{eye:[-757.42,1.72,-367.05],aim:[-761.66,4.12,-388.64],fov:29},
  energyCourt:{eye:[-759,2,-443],aim:[-745,9.8,-433],fov:69},
  energyAerial:{eye:[-674,93,-364],aim:[-748,8,-430],fov:53},
  artsCampus:{eye:[573.92,84,-367.4],aim:[587.79,24,-247.63],fov:51},
  artsFront:{eye:[558.31,3.25,-286.76],aim:[566.73,5.9,-275.58],fov:58},
  artsDoor:{eye:[559.51,1.71,-285.16],aim:[566.73,5.43,-275.58],fov:61},
  research:{eye:[-845.99,24,-300.2],aim:[-870.65,20,-393.98],fov:47},
  researchPhoto:{eye:[-854.5,1.69,-203.39],aim:[-879.119143,23.752366,-388.993894],fov:14.479782,roll:1.546077,shift:[-0.13592576,0.06933151]},
  researchGallery:{eye:[-844.171,13.9,-365.407],aim:[-843.001,14.07,-396.168],fov:24},
  researchBays:{eye:[-851.656,28,-361.947],aim:[-849.78,30,-394.878],fov:23},
  researchCourt:{eye:[-804,28.1,-320.12],aim:[-850.12,19,-400.92],fov:48.84},
  // At the plaza keep the tower in view, but aim just left of
  // the central stone sign so a forward walk reaches the glazed door.
  researchDoorWalk:{eye:[-840.73,1.72,-382.35],aim:[-844.71027,4.39,-395.68011],fov:69},
  researchEntry:{eye:[-840.73,1.72,-382.35],aim:[-843.32,4.8,-396.15],fov:56},
  researchPorch:{eye:[-842.305687,1.06979,-386.294553],aim:[-843.048434,2.410171,-395.99637],fov:40.702025,roll:0.04153},
  researchPlaque:{eye:[-842.427389,1.25753,-390.741944],aim:[-843.476989,1.270978,-395.914812],fov:54.253258,roll:0.22597},
  researchLink:{eye:[-872.74,1.72,-384.35],aim:[-876.35,5,-396.88],fov:58},
  researchAerial:{eye:[-880.47,74,-303.11],aim:[-865.17,13,-397.15],fov:52},
  hydroLabs:{eye:[-251,46,-411],aim:[-301,5,-487],fov:45},
  hydroCorner:{eye:[-251.75,19.5,-494],aim:[-274,7,-476],fov:48},
  hydroSide:{eye:[-259,5,-448],aim:[-277,6.7,-472],fov:52},
  westHalls:{eye:[-397,78,-465],aim:[-475,5,-551],fov:46},
  westArches:{eye:[-465,42,-443],aim:[-466,5,-519],fov:37},
  westPortal:{eye:[-441.66,1.71,-533.18],aim:[-446.98,3.1,-531.78],fov:58},
  westLow:{eye:[-509.22,2.31,-573.78],aim:[-516.44,3.39,-553],fov:59},
  lowVault:{eye:[-1043,43,-173],aim:[-1114,2.92,-243],fov:55},
  lowVaultWalk:{eye:[-1095,1.68,-213],aim:[-1123,3.27,-231.3],fov:53},
  lowPair:{eye:[-881,48,-442],aim:[-908.2,2.64,-476.3],fov:55},
  lowLane:{eye:[-922.34,1.69,-473.94],aim:[-909.87,2.2,-479.83],fov:61},
  lowNotch:{eye:[-875,19,-445],aim:[-907.2,3.34,-463.2],fov:53},
  westPair:{eye:[-1036,27,386],aim:[-1044,2.24,426],fov:51},
  westHipped:{eye:[-934,19,-78],aim:[-950,1.74,-58.91],fov:59},
  eastSeats:{eye:[667.01,1.69,98.93],aim:[662.38,.91,93.4],fov:59},
  northernRows:{eye:[-911.46,28.95,-4.59],aim:[-943.1,3.88,-30.55],fov:44},
  northernLane:{eye:[-917.55,1.715,-35.95],aim:[-949.18,3.48,-29.03],fov:61},
  northernInner:{eye:[-946.12,1.715,-29.72],aim:[-936.21,3.17,-31.57],fov:72},
  northernOuter:{eye:[-953.79,17.94,-.33],aim:[-945.26,4.46,-30.4],fov:52},
  northwestAnnex:{eye:[-925,25,-353],aim:[-963,5.8,-401],fov:47},
  northwestCourt:{eye:[-705,74,-395],aim:[-766,5,-478],fov:49},
  northwestBlock:{eye:[-680,29,-476],aim:[-759,6.7,-498],fov:37},
  northwestFace:{eye:[-738.7,2.03,-477.88],aim:[-756.4,4.4,-482.03],fov:58},
  northwestWalk:{eye:[-754.74,1.67,-449.16],aim:[-770.23,4.2,-450.2],fov:55},
  northwestRows:{eye:[-551,54,-378],aim:[-616.29,4.8,-398.1],fov:49},
  northwestNorth:{eye:[-616.664,1.715,-399.654],aim:[-619.67,4.83,-412.185],fov:67},
  northwestMaterials:{eye:[-615.955,1.715,-396.697],aim:[-612.915,4.62,-384.025],fov:67},
  eastGrove:{eye:[432.2,24.5,254.8],aim:[409,1.55,225],fov:53},
  eastGroveNorth:{eye:[381.2,23.5,198.7],aim:[406.5,2.4,225.6],fov:56},
  workshopWarm:{eye:[-297.38,1.72,-375.81],aim:[-304.02,5,-386.48],fov:58},
  workshopYard:{eye:[-303,146,-162],aim:[-325,4,-360],fov:43},
  westWork:{eye:[-872.41,1.715,466.87],aim:[-889.81,4.21,457.12],fov:48},
  engineering:{eye:[-398.6,1.72,-285.53],aim:[-381.07,7,-298.82],fov:52},
  // The 2020 construction photograph names project 3, without a current
  // address. Compare the two western towers against the same camera.
  eastEightOuter:{eye:[-29.27095,2.60474,-550.77348],aim:[20.49321,25.70482,-546.91155],fov:61.58459},
  eastEightGate:{eye:[8.84803,1.715,-536.10834],aim:[16.25773,3.31,-542.05362],fov:65},
  eastEightWalk:{eye:[-1,1.715,-521.2],aim:[16.373,4.367,-542.149],fov:62},
  eastSevenOuter:{eye:[-23.76129,2.57081,-479.56839],aim:[25.92882,25.67089,-474.84832],fov:61.58459},
  eastEight:{eye:[104,76,-570],aim:[31,22,-550],fov:59},
  eastCourts:{eye:[130,84,-438],aim:[51,19,-522],fov:59},
  southBench:{eye:[907.53,1.71,276.04],aim:[903.93,.64,282.54],fov:61},
  lowerBench:{eye:[919.19,-1.53,275.83],aim:[911.93,-2.45,275.53],fov:61},
  southTerrace:{eye:[906,41,242],aim:[921,0,269],fov:46},
  eastEighthDoor:{eye:[78.21,4.9,-536.35],aim:[45.11,21,-558.65],fov:67},
  // SCU Security 1971, photos 6 and 7 at 3:2. The closer view uses walking height.
  eastThirdPhoto:{eye:[228.805,1.539,-504.465],aim:[193.453,-1.157,-469.106],fov:21.024,roll:.3786},
  eastThirdSide:{eye:[242.883,1.593,-504.66],aim:[225.289,-4.296,-457.858],fov:22.845,roll:-.6139},
  eastThirdAisle:{eye:[207.139,1.715,-369.522],aim:[184.518,3.9,-388.765],fov:62},
  eastThirdWalk:{eye:[144.344,1.715,-429.836],aim:[165.29,2.9,-408.069],fov:64},
  eastThirdFront:{eye:[163.9379,1.715,-423.358],aim:[155.4172,6.075,-408.1134],fov:56},
  eastLow:{eye:[104,64,-249],aim:[136,8,-368],fov:52},
  eastSevenCourt:{eye:[156.79,112,-385.26],aim:[73.26,17,-495.74],fov:35},
  eastSeven:{eye:[79.06,4.9,-463.76],aim:[47.73,21,-485.84],fov:69},
  eastPorch:{eye:[129.39,1.71,-394.73],aim:[127.07,4.4,-403.92],fov:68},
  pittAerial:{eye:[815,114,228],aim:[922,8,137],fov:48},
  southLiving:{eye:[922,114,121],aim:[957,12,305],fov:51},
  southBlock:{eye:[1078,1.7,339],aim:[1061,8,317],fov:51},
  streetFace:{eye:[-742.75,1.71,426.3],aim:[-720.1,4.38,426.55],fov:68},
  wingEntry:{eye:[-193.12,1.941,337.76],aim:[-186.685,2.72,338.545],fov:68},
  southFood:{eye:[907,11,245],aim:[933,4,288],fov:51},
  southSteps:{eye:[917.4,1.71,261.62],aim:[925.6,-1.44,274.82],fov:66},
  southBack:{eye:[924.96,-1.53,273.7],aim:[917.85,1,261.71],fov:69},
  arcFront:{eye:[72.98,3.30,-86.63],aim:[89.75,5.75,-100.62],fov:62},
  arcCourt:{eye:[54.19,27.4,-71.79],aim:[93.47,7.1,-103.68],fov:43},
  innerAnnex:{eye:[69.07,39.5,-85.26],aim:[96,9,-104.45],fov:49},
  wen:{eye:[499.29,95,-185.25],aim:[382.32,7,-326.16],fov:48},
  wenBridge:{eye:[397.8639,1.26,-220.2111],aim:[404.4712,3.6024,-239.0882],fov:50.417},
  wenGate:{eye:[541.0122,1.95,-330.8337],aim:[521.8289,2.7197,-336.4909],fov:72.615},
  wenCorner:{eye:[541.0122,1.95,-330.8337],aim:[529.1179,7.238,-346.9125],fov:50.48},
  wenJoin:{eye:[541.0122,1.95,-330.8337],aim:[521.2463,7.0282,-327.7826],fov:50.48},
  wenFromWater:{eye:[462.8546,1.72,-260.8514],aim:[451.814,5.8982,-277.5279],fov:48},
  wenName:{eye:[393.2432,1.73,-271.399],aim:[394.8102,12.3642,-291.3375],fov:64},
  wenDoor:{eye:[502.4549,1.715,-365.0887],aim:[497.0051,1.971,-372.3764],fov:54},
  wenWindow:{eye:[508.5274,1.725,-356.9681],aim:[498.634,11.21,-374.97],fov:75},
  // One comparison position on the approach. Same lens directions,
  // translated to the foremost corner of the flat coping.
  wenRoad:{eye:[516.6774,1.72,-401.4466],aim:[494.1529,12.38,-409.8188],fov:66},
  wenRow:{eye:[510.8446,14.36,-445.6002],aim:[483.0727,14.62,-424.0046],fov:56},
  wenRoof:{eye:[533.2243,43,-417.2717],aim:[483.8412,9,-415.751],fov:53},
  wenOuter:{eye:[581.3053,2.069,-361.8052],aim:[564.803,6.3986,-373.1045],fov:50.485},
  wenSide:{eye:[581.3053,2.069,-361.8052],aim:[561.5014,3.9832,-364.599],fov:53.231},
  wenReturn:{eye:[573.1692,2.069,-357.7013],aim:[556.6669,6.3986,-369.0006],fov:50.485},
  wenApproach:{eye:[573.1692,2.069,-357.7013],aim:[553.3653,3.9832,-360.4951],fov:53.231},
  wenGlass:{eye:[517.8685,1.73,-367.0489],aim:[498.7936,11.4847,-373.061],fov:68},
  wenLanes:{eye:[575.2774,86.6,-270.4046],aim:[428.4457,-0.5799,-305.6388],fov:51},
  wenWing:{eye:[375.25,17.93,-293],aim:[370.75,19,-341.23],fov:46},
  wenCourt:{eye:[378.21,1.72,-300.31],aim:[356.05,8,-332.47],fov:59},
  wenEast:{eye:[465.62,1.72,-390.09],aim:[449.47,6,-402.91],fov:59},
  // 580 × 315 west elevation. The two following inspection views have
  // no photo registration. See scripts/geo/fit_hanya_tower.py.
  artCollegePhoto:{eye:[-656.7632,22.2254,224.3876],aim:[-551.3366,5.419,159.3662],fov:51.9157,roll:.8345},
  // Same 11 landmarks, with the camera at the east parapet of West 13.
  // Use this version for the whole campus, retaining the free fit above.
  artCollegeRoof:{eye:[-650.2161,21.9946,219.7449],aim:[-544.6777,4.1395,155.186],fov:55.6031,roll:.8911},
  artMarker:{eye:[-521,22.9,126.45],aim:[-558.4,17.8,109.9],fov:55},
  artStairPhoto:artStairPhoto as View,
  artBridges:{eye:[-564,1.82,136.4],aim:[-575,10.1,114.0],fov:64},
  art:{eye:[-649,56,234],aim:[-547,7,144],fov:51},
  artWest:{eye:[-606.5,1.74,150.6],aim:[-584.2,4.3,145],fov:52},
  // 1920 × 600 SCU Arts College banner. See scripts/geo/fit_art_slope.py.
  artSlopePhoto:artSlopePhoto as View,
  artWalk:{eye:[-582,1.758,185.3],aim:[-555,2.47,182.63],fov:57},
  artEntry:{eye:[-547.68,1.758,185.98],aim:[-539,2.52,184.77],fov:62},
  artRamp:{eye:[-519.91,1.76,249.15],aim:[-520.24,5.28,228.16],fov:58},
  artTreads:{eye:[-520.09,3.512,240.96],aim:[-520.25,4.26,228.44],fov:64},
  artNorthStair:{eye:[-571.49,1.77,136.12],aim:[-571.49,2.64,124.87],fov:57},
  artSlope:{eye:[-527.7,1.85,267],aim:[-528,4.9,228],fov:52},
  galleryPath:gallery.galleryPath as View,
  galleryPane:gallery.galleryPane as View,
  artGallery:{eye:[-589,2,190],aim:[-562,4.3,178],fov:58},
  // 1280 × 856 SCU position service, west mouth of the passage.
  artPassage:artPassage as View,
  artSkyCourt:{eye:[-558.67908,23.52847,113.8636],aim:[-524.54408,4.23765,151.88286],fov:68.16928,roll:-6.43113},
  artLoggia:{eye:[-550.5,1.74,130.71],aim:[-542.97,2.47,137.88],fov:63},
  artSkyWalk:{eye:[-551.5,1.74,168.4],aim:[-549.24,6.78,176.21],fov:81},
  artInscription:{eye:[-552.27,1.84,189.3],aim:[-541.75,4.8,196.7],fov:42},
  artCrossing:{eye:[-546.35,1.76,183.5],aim:[-514.8,2.35,183.5],fov:62},
  artDoor:{eye:[-567,1.7,185],aim:[-541,5,179],fov:62},
  design:{eye:[-150.91,50,-76.2],aim:[-112.26,11,-169.74],fov:47},
  designEntry:{eye:[-157.28,2.8,-116.88],aim:[-116.64,8.1,-149.33],fov:42},
  // Numeric photo checks and the nearby inspection views in docs/LAW.md
  lawPhoto:{eye:[269.8069,1.679,-106.1727],aim:[272.7889,1.944,-125.9491],fov:40.207},
  lawPorch:{eye:[230.0919,1.843,-198.4313],aim:[246.3255,10.3564,-210.1132],fov:98.735},
  lawAlong:{eye:[256.2776,1.45,-114.4681],aim:[256.0667,8.6623,-134.467],fov:50.445},
  lawEaves:{eye:[397.8639,1.26,-220.2111],aim:[381.22,10.7909,-231.3007],fov:50.451},
  lawEavesWest:{eye:[397.8639,1.26,-220.2111],aim:[378.3203,9.8721,-224.4594],fov:50.44},
  lawCentre:{eye:[336.5248,1.68,-207.0051],aim:[324.3479,7.2265,-222.8708],fov:59.5},
  lawTower:{eye:[393.662,2.65,-269.7035],aim:[373.6741,12.8405,-270.3993],fov:59.6},
  lawCourt:{eye:[305.409,11,-272.1835],aim:[300.7422,14.1677,-252.7356],fov:65},
  lawStair:{eye:[246.8153,1.64,-193.8579],aim:[251.4142,4.2021,-213.322],fov:54},
  lawRamp:{eye:[224.8542,1.72,-227.8267],aim:[233.4185,1.768,-222.1167],fov:54},
  lawCycles:{eye:[224.765,1.67,-225.999],aim:[228.23,.692,-228.875],fov:53},
  lawGarden:{eye:[226.7984,1.694,-223.1972],aim:[236.0389,2.37,-219.7322],fov:48},
  lawStepTurn:{eye:[249.4643,1.73,-196.0655],aim:[244.7004,2.91,-208.429],fov:51},
  lawThresh:{eye:[243.686,2.96,-210.1733],aim:[247.9482,2.87,-213.4775],fov:66},
  lawGateWide:{eye:[226.1092,2.15,-195.5726],aim:[240.3024,9.24,-217.0399],fov:68},
  // Same sightline as lawWalk, from the shade behind the steps. There
  // is room for six metres of forward walking before the first riser.
  lawBank:{eye:[279.932,1.72,-116.373],aim:[282.0388,3.612,-139.7853],fov:47},
  lawWalk:{eye:[280.2457,1.72,-119.8659],aim:[282.0388,3.3292,-139.7853],fov:46},
  law:{eye:[197.36,97,-124.41],aim:[271.31,11,-241.2],fov:46},
  lawEntry:{eye:[223,3,-194.15],aim:[244,10,-211],fov:54},
  yiming:{eye:[59.05,28,385.15],aim:[118.2,10,305.71],fov:48},
  office:{eye:[51.65,47,396.95],aim:[127.21,10,317.71],fov:45},
  fountain:{eye:[34.1,4.08,433.92],aim:[23.26,1.73,397.61],fov:44},
  fountainWall:{eye:[15.876,1.71,371.379],aim:[17.012,1.02,375.63],fov:41},
  fountainSide:{eye:[2.236,1.71,388.896],aim:[9.184,1.23,379.689],fov:68},
  fountainCourt:{eye:[22.272,1.71,359.526],aim:[17.043,1.17,375.746],fov:65},
  poolside:{eye:[17.61,1.86,425.1],aim:[23.26,1.73,397.61],fov:47},
  clinic:{eye:[-856.24,2,471.18],aim:[-857.97,6.8,489.95],fov:54},
  tennis:{eye:[-749.15,1.69,29.02],aim:[-711.7,7.78,34.45],fov:81},
  tennisInside:{eye:[-708.84,1.73,30.73],aim:[-681.1,3.27,41.1],fov:67},
  tennisDoor:{eye:[-707.78,1.73,7.72],aim:[-708.5,3.76,14.28],fov:67},
  tennisEntry:{eye:[-714.43,1.71,68.65],aim:[-713.23,3.4,57.72],fov:70},
  southField:{eye:[1064.96,38,390.13],aim:[1071,3.2,341],fov:54},
  southBasket:{eye:[1066.19,1.74,352.88],aim:[1086.63,2.23,319.91],fov:64},
  tennisRoof:{eye:[-785.14,69.1,101.57],aim:[-705,4,35],fov:47},
  librarySign:{eye:[-97.6,1.72,168],aim:[-102.07,2.48,168.98],fov:50},
  marketNorth:{eye:[-787,48,358],aim:[-750,2,413],fov:49},
  marketBrick:{eye:[-733,63,457],aim:[-740,1.6,424],fov:56},
  marketSouth:{eye:[-698,30,469],aim:[-726,3,435],fov:55},
  marketOnFoot:{eye:[-760.8,1.67,394.1],aim:[-747.17,3.9,412.92],fov:56},
  // Two independent SCU panorama stations, levelled for free navigation.
  southGatePhoto:{eye:[32.046,1.592,444.419],aim:[39.730,2.033,468.205],fov:101.488},
  southSquarePhoto:{eye:[13.132,2.243,359.093],aim:[17.270,1.90,383.746],fov:86.921},
  southGlass:{eye:[22.589,1.71,451.305],aim:[19.472,2.31,462.547],fov:62},
  southPortal:{eye:[40.027,1.71,450.347],aim:[46.515,2.12,454.240],fov:65},
  southWings:{eye:[68.707,1.73,434.777],aim:[68.465,2.7,450.299],fov:62},
  southGateCourt:{eye:[25,42,421],aim:[37.42,1,458.06],fov:52},
  // Same view as SCU's 美食广场 panorama. Use a narrower lens in search.
  // Same-pose zooms down the market. See scripts/geo/fit_market_lane.py.
  marketLane:{eye:[-758.474,1.757,437.595],aim:[-740.706,8.166,413.422],fov:98.485},
  marketLaneZoom:{eye:[-758.474,1.757,437.595],aim:[-739.54,6.639,414.324],fov:66.675},
  marketLamps:{eye:[-758.474,1.757,437.595],aim:[-739.54,6.64,414.324],fov:50.415},
  marketApproach:{eye:[-758.19,1.77,439.23],aim:[-726.39,4.12,413.48],fov:67},
  marketWindow:{eye:[-756.52,1.74,434],aim:[-759.4,3.71,424.58],fov:69},
  marketStudioPhoto:{eye:[-758.16,2.141,437.489],aim:[-745.635,7.64,464.749],fov:110.316},
  marketStudio:{eye:[-760.77,2.06,432.58],aim:[-754.92,4.98,445.66],fov:68},
  marketSign:{eye:[-748.8,1.77,429.4],aim:[-746.27,2.48,433.69],fov:50},
  roadSign:{eye:[-449.3,1.68,439.0],aim:[-454.63,2.48,440.4],fov:50},
  // Eye-level checks across the island, towards Shuiming, the library
  // and the opposite verge. These are scene cameras, not photo matches.
  roadNorth:{eye:[-57.1,1.7,88.95],aim:[-50.7,2.25,77.35],fov:59},
  roadLibrary:{eye:[-7.3,1.705,139.4],aim:[-20.24,2.83,131.48],fov:58},
  roadEast:{eye:[-62.44,1.7,78.55],aim:[-50.3,2.65,83.25],fov:58},
  // Calibrated for the 760:438 crop in scripts/geo/fit_plaza_aerial.py.
  plazaAerial:{eye:[-167.26372,79.11069,192.19678],aim:[-88.0646,0,86.88823],fov:61.278466,roll:-1.246172,shift:[-.10789474,-.1803653]},
  canalDisplay:{eye:[17.7456,1.66,152.6996],aim:[27.9364,1.88,146.7703],fov:57},
  canalShade:{eye:[41.7196,1.71,110.2086],aim:[62.0282,3.5,105.4628],fov:65},
  canalNorth:{eye:[250.9039,1.71,-50.8445],aim:[221.11,5.3,-14.1114],fov:62},
  canalEntry:{eye:[14.183,1.7,72.8521],aim:[49.1688,1.1,44.3618],fov:61},
  canalBorder:{eye:[9.3134,1.69,58.6893],aim:[-4.4275,1.24,46.7972],fov:60},
  canalOpening:{eye:[11.0029,12.7,87.2683],aim:[28.0636,1.26,58.4171],fov:64},
  canalBeds:{eye:[35.8362,1.71,79.6801],aim:[24.5186,1.1,83.198],fov:63},
  canalReturn:{eye:[55.9043,1.71,29.1581],aim:[36.7759,1.8,53.18],fov:63},
  canalBend:{eye:[39.8,1.69,165.2],aim:[35.72,2.84,137.24],fov:58},
  canalVerge:{eye:[24.62,1.69,125.56],aim:[37.95,2.68,147.5],fov:59},
  plazaRing:{eye:[-125,74,176],aim:[-24,0,97],fov:48},
  // Continue along the same bearing from the open brick apron, clear
  // of the path lights and triangular beds at the end of the bridge.
  plazaAxis:{eye:[-105,1.715,160.3564],aim:[-24,2.4,97],fov:60},
  roundel:{eye:[-90.4,2.1,105.9],aim:[-96.8,.4,99.3],fov:50},
  southGateWalk:{eye:[32.33,1.7,437.69],aim:[37.42,2.77,458.06],fov:58},
  // SCU panorama study. The visitor approach uses a narrower angle.
  whitePhoto:{eye:[-603.848,1.845,-24.332],aim:[-592.787,1.673,-46.751],fov:72.716},
  whiteRight:{eye:[-603.848,1.845,-24.332],aim:[-581.16,-5.096,-32.21],fov:72.716},
  whiteAcross:{eye:[-603.848,1.845,-24.332],aim:[-581.464,-6.379,-16.827],fov:72.716},
  whiteBack:{eye:[-603.848,1.845,-24.332],aim:[-611.992,-2.251,-1.053],fov:72.716},
  whiteNorth:{eye:[-603.848,1.845,-24.332],aim:[-593.644,1.218,-47.146],fov:72.716},
  whiteWest:{eye:[-603.848,1.845,-24.332],aim:[-626.991,.266,-15.009],fov:72.716},
  whiteTrees:{eye:[-603.848,1.845,-24.332],aim:[-614.945,6.605,-46.222],fov:72.716},
  whiteReturn:{eye:[-603.848,1.845,-24.332],aim:[-610.907,-.349,-.449],fov:72.716},
  whiteEnd:{eye:[-605.6195,1.72,-86.0226],aim:[-604.5986,.46,-64.8509],fov:62},
  whiteStart:{eye:[-621.6916,1.72,15.6172],aim:[-618.2911,.38,-7.3681],fov:63},
  whiteKerb:{eye:[-603.7731,1.865,-24.3097],aim:[-606.3335,.225,-21.5975],fov:53},
  whiteWalk:{eye:[-610.356,1.865,-1.813],aim:[-596.741,2.083,-53.747],fov:62},
  youthWalk:{eye:[-553.27,2.54,288.69],aim:[-630.92,4.64,307.96],fov:60.5},
  // Two SCU panorama comparisons. See scripts/geo/fit_market.py.
  youthPhoto:{eye:[-565.71,2.119,290.36],aim:[-595.082,11.497,296.462],fov:98.165},
  westCafeStreet:{eye:[-614.097,2.209,303.456],aim:[-618.753,8.767,333.092],fov:86.024},
  marketEnd:{eye:[-610.7,2.27,342.7],aim:[-628.78,8.42,369.02],fov:59},
  // Two camera stations and pedestrian-height comparisons. See docs/CANAL.md.
  cultureGym:{eye:[397.8639,1.26,-220.2111],aim:[395.3542,3.461,-200.3692],fov:98.73},
  cultureLaw:{eye:[397.8639,1.26,-220.2111],aim:[378.5701,0.6046,-225.4787],fov:98.73},
  cultureArch:{eye:[397.8639,1.26,-220.2111],aim:[410.835,-2.9142,-235.4345],fov:98.73},
  culturePhoto:{eye:[397.8639,1.26,-220.2111],aim:[404.8603,1.2125,-201.4748],fov:98.73},
  cultureLeft:{eye:[397.8639,1.26,-220.2111],aim:[377.8649,5.986,-220.4058],fov:98.73},
  canalGrove:{eye:[256.2776,1.45,-114.4681],aim:[269.2699,4.4233,-129.6734],fov:98.74},
  canalRoad:{eye:[256.2776,1.45,-114.4681],aim:[269.3688,1.6504,-99.3479],fov:98.74},
  canalCross:{eye:[256.2776,1.45,-114.4681],aim:[237.0942,-0.6549,-108.8115],fov:98.74},
  canalPots:{eye:[256.2776,1.45,-114.4681],aim:[257.5678,2.2508,-134.4265],fov:98.74},
  canalSouth:{eye:[256.2776,1.45,-114.4681],aim:[274.3828,6.8004,-105.9709],fov:98.74},
  cultureWalk:{eye:[397.8639,1.71,-220.2111],aim:[405.5156,-0.6395,-238.6895],fov:68},
  cultureSeat:{eye:[399.503,1.71,-219.2253],aim:[382.6363,-1.4577,-208.4774],fov:64},
  canalWest:{eye:[116.0815,1.71,-3.8423],aim:[96.3009,-0.7457,-6.7963],fov:68},
  canalSky:{eye:[400.2441,46,-183.1113],aim:[409.3505,-13.5877,-232.275],fov:46},
  canalCalendar:{eye:[402.7384,1.71,-203.2662],aim:[384.0057,-1.8525,-196.26],fov:56},
  canalHedge:{eye:[256.2776,1.77,-114.4681],aim:[272.3949,0.5292,-126.3102],fov:63},
  canalLamp:{eye:[387.0093,1.71,-224.1708],aim:[372.2652,1.6751,-210.6574],fov:66},
  canalLane:{eye:[256.2776,1.77,-114.4681],aim:[276.1597,0.7218,-112.2999],fov:65},
  canalWalk:{eye:[257.34,2.91,-113.08],aim:[351.41,1.4,-185.97],fov:55},
  // West 2 looking across the two low wings. See data/west-lane-study.json.
  westLane:{eye:[-818.143935,9.248626,628.451360],aim:[-844.954132,3.626155,581.915340],fov:37.396094,roll:.057924},
  westNotices:{eye:[-838.4174,1.715,612.2424],aim:[-842.72,1.51,610.0134],fov:48},
  westCycle:{eye:[-838.7546,1.715,601.2947],aim:[-842.483,1.12,598.5194],fov:43},
  westSeats:{eye:[-830.7672,1.715,610.6404],aim:[-825.0814,1.44,604.789],fov:54},
  westBlueDoor:{eye:[-834.1306,1.715,602.381],aim:[-844.7662,1.77,599.8146],fov:51},
  westLamps:{eye:[-839.5886,1.715,597.1531],aim:[-844.139,2.18,592.3778],fov:56},
  westWalk:{eye:[-834.1336,1.715,610.6611],aim:[-839.3137,3.28,587.0002],fov:59},
  westCourtyard:{eye:[-831.3769,4.8,611.9484],aim:[-830.931,0.37,605.1035],fov:46},
  // Estimated ground-level checks along the approach and the crossing.
  eastApproach:{eye:[244.8213,1.44,-510.8327],aim:[215.6804,2.33,-544.7318],fov:58},
  eastBeds:{eye:[234.2479,1.715,-513.3113],aim:[227.6626,1.32,-514.3084],fov:48},
  eastBench:{eye:[240.316,1.715,-522.7997],aim:[240.6809,.59,-526.8421],fov:48},
  eastLamp:{eye:[236.1241,1.715,-526.5134],aim:[243.3937,2.86,-526.2874],fov:63},
  eastPole:{eye:[233.7449,1.715,-519.4589],aim:[231.6935,3.37,-510.5377],fov:48},
  eastNotch:{eye:[238.9077,1.715,-524.3201],aim:[242.0943,1.31,-528.4087],fov:48},
  eastSlabs:{eye:[244.8213,1.715,-510.8327],aim:[241.659,.065,-514.964],fov:45},
  eastScreens:{eye:[230.5408,1.715,-518.0334],aim:[221.9793,5.4,-515.4756],fov:45},
  eastFourDoor:{eye:[232.166226,1.649258,-530.788146],aim:[188.56259,1.952825,-506.321214],fov:25.583872,roll:-.43188},
  eastGallery:{eye:[233.9711,1.715,-518.3036],aim:[220.4031,5.8,-517.3512],fov:52},
  eastLane:{eye:[258.366,6.883,-499.526],aim:[213.216,9.242,-521.009],fov:57.367},
  home:{eye:[-46,58,187],aim:[-178,0,110],fov:75},
  mobile:{eye:[-145,82,263],aim:[-139,2,128],fov:76},
  westField:{eye:[-325,235,707],aim:[-409,0,486],fov:46},
  eastField:{eye:[595,128,176],aim:[530,0,65],fov:47},
  pools:{eye:[-753,142,251],aim:[-761,0,105],fov:47},
  swimming:{eye:[444.384,1.721,-189.984],aim:[486.274,17.606,-185.75],fov:65.396},
  // Stand on the two plazas, clear of the light poles, for day/night
  // comparisons. The calibrated building photographs stay unchanged.
  swimPlaza:{eye:[468.077,1.71,-147.527],aim:[484.434,7.6,-160.057],fov:68},
  swimPorch:{eye:[476.89,1.734,-196.72],aim:[459.46,2.126,-184.3],fov:62},
  swimStair:{eye:[481.721,1.72,-216.377],aim:[495.662,2.84,-216.594],fov:57},
  swimLanding:{eye:[498.619,11,-234.053],aim:[497.204,6.9,-218.059],fov:58},
  swimBeds:{eye:[451.912,1.711,-188.574],aim:[461.364,2.08,-185.375],fov:63},
  swimWindow:{eye:[456.096,1.72,-179.217],aim:[466.75,2.38,-178.573],fov:61},
  swimDoors:{eye:[474,1.72,-162.498],aim:[484.485,1.85,-158.01],fov:62},
  swimSteps:{eye:[494.752,1.71,-130.06],aim:[489.057,2.34,-150.897],fov:65},
  swimRoof:{eye:[398,75,-180],aim:[507.2,9,-178.39],fov:55},
  courts:{eye:[-690,224,416],aim:[-599,0,229],fov:55},
  riverEntry:{eye:[-578.426,.828,-42.6],aim:[-562.597,.182,-33.858],fov:67},
  riverWillows:{eye:[-587.74,1.54,-23.94],aim:[-586.68,1.8,-10.68],fov:55},
  riverSeat:{eye:[-580.09,.826,-41.706],aim:[-584.43,-.074,-45.431],fov:59},
  riverLamp:{eye:[-589.15,.826,-10.91],aim:[-594.32,.777,-12.76],fov:54},
  riverStone:{eye:[-575.793,.825,-40.888],aim:[-572.108,-1.032,-37.944],fov:56},
  riverToe:{eye:[-578.55,1.53,-35.51],aim:[-576.008,-1.147,-39.223],fov:45},
  riverNorth:{eye:[-575.793,.825,-40.888],aim:[-557.72,.018,-29.04],fov:64},
  riverSouth:{eye:[-561.005,.825,7.034],aim:[-590.33,.86,-14.18],fov:63},
  riverCenter:{eye:[-601.42,1.865,-34.64],aim:[-543.87,-4.63,-9.48],fov:60},
  riverFacing:{eye:[-563.432,4.35,3.01],aim:[-565.98,-.62,-34.12],fov:52},
  riverCurve:{eye:[-431,77,45],aim:[-499,1,111],fov:63},
  river:{eye:[-487,44,15],aim:[-634,2,-45],fov:49},
  canteen:{eye:[-595.7,4.2,298.8],aim:[-640,6.6,310],fov:48},
  medium:{eye:[-39,83,246],aim:[-221,2,109],fov:57},
  // Bridge-only and joint fits to SCU 35705, just outside Qiming A.
  // See fit_bridge_views.py. Shift is a fraction of the frame size.
  sunBridge:{eye:[-79.5178,21.9312,199.2408],aim:[-370.3585,0,-2.9433],fov:79.1859,roll:2.7104},
  sun:{eye:[-77.6171,22.4406,197.8685],aim:[-188.6231,0,129.5718],fov:75.2297,roll:1.7144,shift:[-.0101938,.0591413]},
  sky:{eye:[-7,229,346],aim:[-236,3,111],fov:48},
  overview:overview(1.6),
  // Calibrated turns around the stone arch plaza, level horizons.
  archTrees:{eye:[541.0151,1.9476,-330.8347],aim:[534.8124,2.6335,-349.8485],fov:72.615},
  archTips:{eye:[541.0151,1.9476,-330.8347],aim:[527.1321,18.6762,-345.2314],fov:72.615},
  archPaving:{eye:[541.0151,1.9476,-330.8347],aim:[530.2669,-3.053,-347.7012],fov:72.615},
  archLeft:{eye:[541.0151,1.9476,-330.8347],aim:[557.4516,-4.5056,-319.44],fov:72.615},
  // Street station in the two-view fit. These match the hand-marked
  // directions at 1288 × 864. eastPortal and eastPassage stay on campus.
  eastOuter:{eye:[581.3053,2.069,-361.8052],aim:[564.8979,2.4118,-350.3685],fov:98.789},
  eastFront:{eye:[581.3053,2.069,-361.8052],aim:[563.9006,2.2519,-351.9524],fov:50.485},
  eastRight:{eye:[581.3053,2.069,-361.8052],aim:[561.4234,3.7344,-363.9755],fov:50.485},
  eastLeft:{eye:[581.3053,2.069,-361.8052],aim:[572.6243,3.0164,-343.7874],fov:50.485},
  eastWall:{eye:[581.3053,2.069,-361.8052],aim:[586.6259,3.4886,-342.5259],fov:50.485},
  eastStreet:{eye:[581.3053,2.069,-361.8052],aim:[572.3953,6.0835,-379.7109],fov:50.485},
  eastPortal:{eye:[579.5155,1.71,-360.3761],aim:[562.2705,2.27,-347.0397],fov:61},
  eastPassage:{eye:[568.0289,1.72,-360.7245],aim:[559.9374,2.31,-354.5143],fov:68},
  eastCourt:{eye:[613.614,17.4,-352.41],aim:[562.7594,1.36,-348.0452],fov:53},
  archLookOut:{eye:[541.0151,1.9476,-330.8347],aim:[555.0787,3.3279,-345.0549],fov:55.014},
  // Inspect the east gate's plaque, relief and curved soffit from ground level.
  gatePanel:{eye:[537.0443,1.69,-328.0064],aim:[522.6855,9.66,-316.6582],fov:17},
  gateArch:{eye:[525.462,1.66,-319.8732],aim:[521.5067,5.7,-314.745],fov:69},
  gateRelief:{eye:[527.5826,1.6,-325.5851],aim:[521.0232,6.2,-318.6599],fov:43},
  gateDusk:{eye:[543.73,1.49,-332.67],aim:[520.93,9.84,-315.45],fov:49.7},
  bridgeLights:{eye:[-137.6,33,240.09],aim:[-206.2,.9,205.47],fov:36},
  studyLights:{eye:[-70.3,2.03,172.12],aim:[-140.9,25.93,74.63],fov:46.8},
  // 40394 across Mingyuan Lake, followed by the two groves and terraces.
  libraryNorth:{eye:[-482.825,1.88,-98.407],aim:[-177.779,1.176,37.617],fov:11.03634},
  libraryBroad:{eye:[-198.2,1.715,51],aim:[-217.5,5.43,51.6],fov:62},
  libraryBroadLow:{eye:[-214.1,2.549,46],aim:[-220,5.33,58],fov:69},
  libraryGrove:{eye:[-209.275,1.929,12.293],aim:[-161.017,11.65,32.863],fov:63},
  libraryWalkTrees:{eye:[-170.45,1.715,2.329],aim:[-200.585,7.8,5.743],fov:72},
  libraryBank:{eye:[-221.997,2.061,45.663],aim:[-197.032,6.1,14.311],fov:63},
  libraryNeedles:{eye:[-197.17,2.163,14.48],aim:[-184.027,18.314,13.918],fov:67},
  libraryFans:{eye:[-203.335,3.31,12.323],aim:[-190.192,18.6,11.761],fov:67},
  libraryStepBank:{eye:[-208.326,.643,3.031],aim:[-213.244,1.01,9.051],fov:62},
  libraryStepUp:{eye:[-213.271,.643,8.131],aim:[-180.602,9.2,36.775],fov:58},
  libraryStepView:{eye:[-216.501,1.689,15.537],aim:[-211.627,-.54,5.846],fov:65},
  libraryTerrace:{eye:[-229.138,1.44,-9.981],aim:[-204.588,4.12,16.566],fov:58},
  libraryRetaining:{eye:[-208.807,1.934,11.813],aim:[-204.981,2.49,15.438],fov:65},
  libraryDeck:{eye:[-210.021,3.31,17.952],aim:[-204.103,2.53,13.29],fov:63},
  libraryLookout:{eye:[-202.809,4.03,18.018],aim:[-223.153,-1.853,-2.69],fov:64},
  libraryRearSlope:{eye:[-197.109,1.64,24.303],aim:[-203.18,2.246,17.852],fov:64},
  libraryHalfway:{eye:[-210.601,.643,5.771],aim:[-233.947,-3,-32.941],fov:64},
  libraryShore:{eye:[-188.902,1.715,16.967],aim:[-218.856,1.4,-26.666],fov:62},
  libraryBankRear:{eye:[-191.869,1.715,23.451],aim:[-220.037,3.5,6.34],fov:62},
  libraryBack:{eye:[-262.696,47.35,6.812],aim:[-157.199,15.17,42.914],fov:47},
  libraryBackLeft:{eye:[-180.282,1.92,23.725],aim:[-150.862,21.45,25.815],fov:68},
  libraryBackRight:{eye:[-167.645,1.91,19.576],aim:[-175.807,12.4,43.822],fov:69},
  libraryEast:{eye:[-49.97,21.313,-29.699],aim:[-119.751,15.082,41.929],fov:33.2655},
  libraryEastBay:{eye:[-95.153,1.8,18.986],aim:[-116.392,12.05,41.186],fov:55},
  libraryLane:{eye:[-78.376,1.796,25.968],aim:[-98.89,3.29,48.788],fov:61},
  libraryLaneBack:{eye:[-100.085,1.78,46.689],aim:[-83.186,2.06,33.524],fov:65},
  libraryWing:{eye:[-74.153,1.77,39.271],aim:[-86.946,4.29,43.015],fov:58},
  libraryEastPark:{eye:[-85.451,1.78,18.231],aim:[-107.98,11.1,33.055],fov:61},
  libraryEastLow:{eye:[-96.097,1.8,43.404],aim:[-124.051,11.45,33.292],fov:67},
  // Design office lake elevation and SCU 1703. Not walking spawns.
  libraryStep:{eye:[-208.744,2.43,200.113],aim:[-172.948,-1.304,106.739],fov:34.409},
  libraryMirror:{eye:[-273.33,1.96,161.273],aim:[-193.452,3.518,101.111],fov:40.871},
  // University panorama pose. Turn the same camera towards the top
  // of the library, keeping the two roof covers near the plaza in view.
  libraryAerial:{eye:[-181.376,98.87,197.516],aim:[-128.151,43.305,133.644],fov:88.2676},
  libraryCrown:{eye:[-181.376,98.87,197.516],aim:[-143.869,25.85,58.012],fov:16.9},
  libraryGarden:{eye:[-185.709,1.78,94.828],aim:[-163.491,7.15,87.856],fov:64},
  libraryPath:{eye:[-199.307,1.78,75.984],aim:[-185.378,1.46,89.098],fov:62},
  libraryRim:{eye:[-204.95,2.034,190.215],aim:[-172.948,-1.304,106.739],fov:37.35},
  libraryWest:{eye:[-180.645,1.8,106.08],aim:[-161.208,11.04,85.901],fov:63},
  librarySlit:{eye:[-171.14,1.74,86.85],aim:[-179.164,6.83,68.765],fov:63},
  libraryArc:{eye:[-171.14,1.74,86.85],aim:[-152.521,9.12,94.888],fov:60},
  librarySashes:{eye:[-119.416,2.22,121.58],aim:[-129.129,18.22,87.144],fov:38},
  librarySashesHigh:{eye:[-87.469,21.76,149.809],aim:[-121.954,17.8,81.474],fov:27},
  libraryCourt:{eye:[-91.02,1.72,105.18],aim:[-108.05,7.45,87.62],fov:68},
  libraryStairs:{eye:[-94.3509,1.72,90.6048],aim:[-105.4593,2.28,86.7391],fov:63},
  libraryTreads:{eye:[-90.7236,1.715,83.1345],aim:[-97.9519,1.14,84.0021],fov:55},
  libraryEntry:{eye:[-100.8,1.8,95.15],aim:[-107.5,5.95,88.2],fov:68},
  library:{eye:[-81.73,2.15,153.01],aim:[-125.63,14.81,81.34],fov:38.55},
  lake:{eye:[-375,6,85],aim:[-143,13,144],fov:42},
  // North bank at pedestrian height. The lower optical centre inferred
  // from SCU 40421 is confined to the two tests that use the photograph.
  lakeNorthBank:{eye:[-422.195,1.64,-218.763],aim:[-246.145,26.606,22.848],fov:39.56481},
  // SCU 35780, fitted from two buildings and the spans of both groves.
  // This eye is over the water. Use lakeBend for walking.
  lakeSummer:{eye:[-371.221,1.607,19.847],aim:[-194.209,43.27,103.097],fov:52.13387,roll:.44994},
  lakeBend:{eye:[-373,1.669,49],aim:[-144,15.5,59],fov:69},
  // Look down both sides of the stone terrace and over its balustrade.
  bendNorth:{eye:[-354.62,1.56,44.06],aim:[-362.27,-.55,50.76],fov:47},
  bendSouth:{eye:[-354.99,1.56,71.34],aim:[-360.15,-.46,66.31],fov:52},
  bendStone:{eye:[-361.155,1.762,59.64],aim:[-164,6.81,108.7],fov:75},
  bridgeWalk:{eye:[-123.52,1.82,193.52],aim:[-131.25,1.50,196.4],fov:51},
  bridgeCycle:{eye:[-131.36,1.75,194.85],aim:[-128.6,1.21,191.1],fov:44},
  plazaWalk:{eye:[-105.25,1.58,129.59],aim:[-108.7,1.18,125.57],fov:44},
  // View matching SCU 1700 and low studies of the sloping banks.
  bridgeBeds:{eye:[-104.422,1.74,185.712],aim:[-111.851,.98,181.271],fov:57},
  bridgeMedian:{eye:[-233.543,1.82,219.167],aim:[-241.755,2.02,215.345],fov:62},
  bridgeShrubs:{eye:[-247.523,1.82,208.767],aim:[-250.971,2.12,215.587],fov:63},
  islandSide:{eye:[-247.496,1.82,225.696],aim:[-245.187,1.45,239.55],fov:60},
  islandEast:{eye:[-228.27,1.82,215.684],aim:[-223.565,-.58,209.766],fov:61},
  islandWest:{eye:[-274.158,1.82,217.673],aim:[-278.863,-.65,223.591],fov:61},
  islandBend:{eye:[-216.046,13,260.456],aim:[-252.427,1.6,230.382],fov:52},
  // Northern span looking back to Knowledge Square, clear of the
  // crossing at u = -39.2. The third interval catches the western sun.
  bridgeReturn:{eye:[-160.822,1.82,184.494],aim:[-153.353,1.27,181.389],fov:51},
  bridgeLane:{eye:[-116.992,1.71,178.186],aim:[-107.17,1.59,184.079],fov:62},
  bridgeGarden:{eye:[-101.715,6,190.024],aim:[-113.963,.84,178.14],fov:51},
  bridgeNorth:{eye:[-118.013,1.71,171.009],aim:[-116.146,.95,165.285],fov:60},
  bridgePhoto:{eye:[-79.3648,21.7056,199.1304],aim:[-183.1382,0,173.8586],fov:43.5367,roll:1.306,shift:[.0214263,.095596]},
  shoreGrass:{eye:[-182.6,1.79,136.5],aim:[-209,1.9,179],fov:63},
  // From the grass below the two returns and from the lower promenade.
  lawnTurn:{eye:[-200,2.131,124],aim:[-194.6,1.23,110.18],fov:65},
  lawnWalk:{eye:[-179.009,1.718,124.196],aim:[-196.471,1.48,118.572],fov:59},
  shoreFront:{eye:[-202,2.33,151],aim:[-209.2,2.64,132.9],fov:57},
  shoreLow:{eye:[-249,1.44,95],aim:[-221.2,3.08,67.32],fov:55},
  islandGrass:{eye:[-312,2.76,165],aim:[-276,2.87,182],fov:52},
  woodPier:{eye:[-483.65,1.8,-128.86],aim:[-153,6,62],fov:54},
  northRail:{eye:[-301.2,1.78,-126.92],aim:[-164.5,7,-38],fov:60},
  shore:{eye:[-360.86,1.84,57.5],aim:[-143.2,10,60.0],fov:50},
  bridge:{eye:[-78.76,21.36,197.54],aim:[-228.11,0,167.98],fov:44},
  gate:{eye:[551.16,2.26,-336.40],aim:[521.36,9.39,-316.19],fov:51.87},
  // SCU 35321 at the visitor orbit height. The matching walk starts
  // on the bridge deck six metres inland at the same station.
  hallLake:{eye:[-356.04604,1.64,259.42535],aim:[-176.08,2.68,262.56],fov:30.8},
  hallBridgeWalk:{eye:[-357.5125,1.82,253.5609],aim:[-176.08,4.1,262.56],fov:59},
  hall:{eye:[-358.58485,2.82101,276.92651],aim:[-182.63531,15.36661,241.08844],fov:29.39364},
  quay:{eye:[-150.91,1.74,242.3],aim:[-181,3.3,269.8],fov:64},
  quayWest:{eye:[-224.8,1.74,300.32],aim:[-194,3.35,274.5],fov:62},
  quayLower:{eye:[-203.363,1.74,284.848],aim:[-195,3.36,264.27],fov:64},
  // SCU 35749, fitted jointly to the theatre, the rail and the sixth lamp.
  bridgeRail:{eye:[-174.27931,1.83902,206.16973],aim:[-224.34983,12.09094,280.24969],fov:39.7252},
  hallGlass:{eye:[-178.07426,2.10351,209.28622],aim:[-226.86547,13.16272,284.10007],fov:44.11998},
  // Two crops of the SCU aerial panoramas, 1280 x 848. See wing-roof-study.json.
  wingCourts:{eye:[-181.1704,88.4165,192.9713],aim:[-132.1203,20.2602,247.2743],fov:48.10491,roll:.17684},
  wingSkylight:{eye:[-178.0969,84.6164,196.0178],aim:[-198.4563,43.2222,284.7422],fov:49.49382,roll:.00114},
  // Terrace close-ups and the separate entrance lens (1280 × 848).
  wingMast:{eye:[-30.78,37.26,249.39],aim:[-59.65,25.63,265.86],fov:45},
  wingRoofC:{eye:[-93.47,43.73,282.87],aim:[-112.48,22.7,305.31],fov:41},
  wingRoofB:{eye:[-219.83,32.35,308.54],aim:[-217.38,21.24,329.61],fov:48},
  wingStreet:{eye:[-12.671,2.649,267.269],aim:[-62.418,7.093,264.939],fov:104.308},
  wingGlass:{eye:[-191.584,1.71,333.219],aim:[-187.934,5.14,339.48],fov:88},
  wingLakeDoor:{eye:[-231.14,1.71,310.97],aim:[-223.13,7.12,325.41],fov:66},
  wingRamp:{eye:[-239.34,1.71,316.99],aim:[-225.49,2.44,324.59],fov:58},
  wingPlaza:{eye:[-194.76,1.71,333.22],aim:[-213.2,3.12,307.11],fov:79},
  wingStairs:{eye:[-213.43,1.71,303.09],aim:[-201.36,3.83,321.51],fov:65},
  // Same station looking at B from the outer steps and along the low shelter.
  // SCU 35570, looking along the ginkgo avenue. This is an optical
  // close-up of the two far links, not a pedestrian's field of view.
  wingReturn:{eye:[-84.9728,1.779,241.4026],aim:[-95.8192,5.53,241.5497],fov:77},
  wingRed:{eye:[-113.4455,1.747,262.4411],aim:[-102.1072,5.8,246.3363],fov:62},
  wingBollard:{eye:[-87.24907,1.52,242.57191],aim:[-91.75016,1.08,249.0988],fov:55},
  wingAutumn:{eye:[-46.953594,1.707359,211.602003],aim:[-125.071063,7.478715,265.354701],fov:11.724543,roll:.01125},
  wingPorch:{eye:[-195.56945,1.64689,331.84458],aim:[-178.89363,2.69453,340.88997],fov:97.28436,roll:.67527},
  wingPortal:{eye:[-195.56945,1.64689,331.84458],aim:[-189.90432,8.38980,348.68024],fov:97.50549,roll:2.22025},
  wingStepsD:{eye:[-66.0047,1.735,225.8204],aim:[-72.8349,3.83,224.3382],fov:78},
  wingStepsC:{eye:[-121.5572,1.74,268.6308],aim:[-126.1716,3.8,264.4264],fov:82},
  wingStepsB:{eye:[-175.3646,1.75,308.9725],aim:[-182.0182,3.88,307.2394],fov:77},
  wingLinkD:{eye:[-58.419,1.75,225.947],aim:[-70.182,8.2,234.677],fov:74},
  wingLinkC:{eye:[-134.86,1.75,284.633],aim:[-123.373,8.2,274.968],fov:74},
  wingLinkB:{eye:[-191.317,1.75,327.412],aim:[-179.558,8.2,317.756],fov:74},
  wingFoyer:{eye:[-195.514,1.671,333.242],aim:[-188.905,6.008,312.955],fov:68.612,roll:-.893},
  wingAccess:{eye:[-195.514,1.671,333.242],aim:[-191.969,1.265,311.777],fov:57.89,roll:-1.111},
  wingThreshold:{eye:[-199.852,1.986,311.944],aim:[-195.462,1.938,302.617],fov:58},
  wingTurn:{eye:[-206.71,1.71,307.78],aim:[-197.97,2.24,308.79],fov:67},
  wingLouvres:{eye:[-195.56945,1.64689,331.84458],aim:[-209.870651,7.861526,340.836463],fov:98.137262,roll:.879107},
  wingGallery:{eye:[-195.01,2.05,335.43],aim:[-172.5,6.8,317.22],fov:68},
  wingB:{eye:[-193.609,1.71,329.613],aim:[-186.685,6.83,338.545],fov:79},
  wingC:{eye:[-111,36,380],aim:[-121,9.5,318],fov:51},
  wingD:{eye:[-12.67,2.65,267.27],aim:[-62.42,12.1,264.95],fov:60},
  // Sichuan University Security Office 2837, photos 3 and 4 (409 by 273).
  eastSixExit:{eye:[122.981144,1.833535,-539.201648],aim:[114.390031,1.588565,-534.44348],fov:22.536774,roll:.277336},
  eastSixDoors:{eye:[123.473113,1.584459,-537.597249],aim:[116.32693,1.387574,-532.011916],fov:30.730893,roll:-.153599},
  eastSixLobby:{eye:[120.7967,1.715,-535.4206],aim:[116.3227,2.81,-531.8567],fov:75},
  eastSixEntry:{eye:[123.5738,1.715,-531.854],aim:[115.4847,2.56,-532.9408],fov:62},
  eastSixSill:{eye:[128.8285,1.715,-526.3488],aim:[127.2934,3.67,-518.9509],fov:62},
  eastSixFlank:{eye:[125.9765,1.715,-526.992],aim:[107.9988,3.11,-543.125],fov:53},
  eastSixRooms:{eye:[128.8285,1.715,-526.3488],aim:[125.6859,12.12,-520.9689],fov:57},
  eastSixFront:{eye:[136.6964,1.715,-523.3088],aim:[114.4048,7.36,-534.7781],fov:55},
  eastSix:{eye:[162.712,2.646,-522.974],aim:[112.876,25.786,-527.019],fov:61.585},
  yimingWalk:{eye:[86.23,3,364.73],aim:[100.81,11,322.52],fov:46},
  // SCU 34851. Align the facade and the foreground strips together.
  qiming:{eye:[-40.36888,1.46,135.31512],aim:[-79.80172,24.79484,233.11359],fov:45.58945,shift:[-0.08968789,0]},
  jingxing:{eye:[-50.3,3.42,164.7],aim:[-32.16,1.15,193.74],fov:57},
  jingxingLine:{eye:[-41.768,1.69,171.79],aim:[-38.35,.32,187.016],fov:69},
  jingxingPark:{eye:[-10.708,1.69,171.22],aim:[-26.085,1.12,175.064],fov:66},
  // Keep the fitted aerial lens independent of the two lake panoramas.
  qimingRoof:{eye:[-185.52,91.08,193.064],aim:[-124.501,24.659,236.251],fov:59.36794,roll:.09533},
  qimingPanels:{eye:[-172.8632,45,245.9155],aim:[-139.0998,26.6,255.9502],fov:43},
  qimingHead:{eye:[-95.2335,45,195.4167],aim:[-82.2206,26,216.8565],fov:49},
  qimingBays:{eye:[-159.052,3.12,195.858],aim:[-141.58,13.3,244.913],fov:49},
  // A ground-level check of the gold end wall and the walkable frame.
  qimingEnd:{eye:[-49.67561,1.69,184.73203],aim:[-55.98622,1.74,192.21676],fov:42},
  qimingGarden:{eye:[-78.54,18.35,150.6],aim:[-51.36,1.22,182.95],fov:49},
  qimingDoor:{eye:[-79.4025,1.69,191.9174],aim:[-73.8004,3.27,199.6764],fov:72},
  mingyuan:{eye:[59,11.2,397],aim:[125,17,353],fov:48},
  east:{eye:[129,64,-383],aim:[171,19,-533],fov:53},
  west:{eye:[-850,39,635],aim:[-762,10,563],fov:52},
  scupi:{eye:[863.38,1.79,147.86],aim:[858.65,6.5,119.14],fov:55},
  idmr:{eye:[727.78,1.72,-411.08],aim:[698.42,4,-394.9],fov:62},
  idmrDoor:{eye:[652.97,2,-317.56],aim:[678.13,8,-340.51],fov:60},
  south:{eye:[570,270,510],aim:[928,8,215],fov:48},
  gymPhoto:{eye:[379.2473,1.5933,-146.1406],aim:[403.7396,9.6475,-127.1865],fov:89.9915},
  gymWalk:{eye:[380.49,1.72,-147.32],aim:[404.54,9.64,-128.78],fov:94},
  gymPlaza:{eye:[389.676,1.71,-156.276],aim:[403.246,8.35,-135.919],fov:76},
  gymWing:{eye:[416.689,1.71,-157.997],aim:[434.707,6.12,-140.343],fov:65},
  gymPass:{eye:[434.707,1.734,-140.343],aim:[427.26,3.35,-136.904],fov:76},
  gymDoors:{eye:[379.036,1.71,-140.149],aim:[393.08,4.35,-128.15],fov:56},
  swimWalk:{eye:[468.89,1.71,-150.64],aim:[484.3,5.28,-159.9],fov:54},
  westCafePhoto:{eye:[-614.097,2.209,303.456],aim:[-643.259,6.363,310.496],fov:85.10},
  westCafe:{eye:[-611.82,2.05,301.7],aim:[-633.1,5.7,308.71],fov:67.5},
  westCafe2:{eye:[-877.44,2.30,464.58],aim:[-881.8,5.1,487.03],fov:47},
  // SCU Security Office 1971, image 9, northwest dining elevation.
  eastDiningFace:{eye:[223.295851,1.69,-522.662749],aim:[253.00982,3.067196,-493.081606],fov:39.040885,roll:-1.200758,shift:[-.12117822,.04320453]},
  eastDiningCourt:{eye:[227.674177,1.69,-511.075724],aim:[248.357639,3.626524,-489.29422],fov:50.821143,roll:-1.219334,shift:[.01331944,.02249649]},
  eastDiningWindows:{eye:[239.630303,1.69,-495.470918],aim:[249.622912,7.3,-490.324291],fov:77},
  eastCafe:{eye:[200.54,2.05,-444.21],aim:[242.34,7.2,-453.28],fov:48},
  qizhiPhoto:{eye:[199.32,2.42,252.611],aim:[238.967,25.274,263.326],fov:74.305},
  qizhiLane:{eye:[206.69,1.71,250.381],aim:[255.107,2.66,223.089],fov:61},
  qizhiGrass:{eye:[228.8,100,212.61],aim:[249.453,0,222.149],fov:65},
  qizhiBalconies:{eye:[218.627,6.8,274.013],aim:[236.431,12.7,274.16],fov:60},
  qizhiPath:{eye:[221.537,1.71,238.684],aim:[278.531,2.04,194.835],fov:66},
  qizhiBeds:{eye:[216.963,1.71,265.822],aim:[230.237,1.04,250.83],fov:60},
  qizhiBrick:{eye:[221.939,1.75,250.77],aim:[233.027,.6,251.366],fov:46},
  qizhiStair:{eye:[331.696,1.74,235.851],aim:[322.645,6.69,217.722],fov:61},
  qizhiPorch:{eye:[321.06,3.14,218.33],aim:[315.25,3.39,215.48],fov:74},
  qizhiGallery:{eye:[236.61,1.71,242.81],aim:[246.94,9.1,249.74],fov:72},
  qizhiEntry:{eye:[326.7,17,281.5],aim:[322.8,10,218.8],fov:39},
  qizhiCourt:{eye:[178.2,22,261],aim:[244.8,13,242.4],fov:53},
  shuimingAerial:{eye:[-167.26372,79.11069,192.19678],aim:[53.19221,0,-105.97006],fov:13.353354,roll:-2.626506},
  shuimingRoof:{eye:[-58.07,37.3,33.75],aim:[-20.3,17.4,-17.08],fov:38},
  shuimingUnderleaf:{eye:[-54.692,1.71,-10.829],aim:[-51.231,1.36,-15.552],fov:59},
  shuimingHedge:{eye:[-33.788,1.71,20.539],aim:[-30.201,1.24,24.737],fov:57},
  shuimingCycles:{eye:[-44.27,1.71,1.25],aim:[-46.59,.492,-3.64],fov:48},
  gymCycles:{eye:[383,1.71,-132],aim:[387.97,.52,-128.81],fov:51},
  streetCycles:{eye:[-630.1,1.74,338.3],aim:[-634.2,.52,340.46],fov:46},
  shuimingBikes:{eye:[-47.398,1.71,8.564],aim:[-46.246,1.16,-6.98],fov:53},
  shuimingGarden:{eye:[-42.199,1.87,22.532],aim:[-30.685,4.28,-7.926],fov:67},
  shuimingSteps:{eye:[-42.235,1.71,-5.372],aim:[-27.495,2.48,-6.565],fov:63},
  shuimingPanel:{eye:[-53.411,8.5,10.875],aim:[-25.347,16.76,-10.106],fov:31},
  shuimingWindows:{eye:[-40.332,13.2,-10.877],aim:[-29.449,16.48,-15.592],fov:30},
  shuimingRail:{eye:[-60.441,1.71,18.64],aim:[-50.568,1.18,15.179],fov:60},
  shuimingFront:{eye:[-65.05,2.294,18.311],aim:[-19.321,17.748,-5.897],fov:65.968},
  shuimingEntry:{eye:[-67.7,3,14.8],aim:[-20.7,9,-9.2],fov:44},
  qizhi:{eye:[338,87,366.3],aim:[299.6,8,187.5],fov:47.5},
  shuiming:{eye:[-28.3,57,103.1],aim:[0.1,8,-31.6],fov:41},
  // SCU panorama at the hill sign, aligned using the bridge and curb.
  hillWalk:{eye:[-605.97,1.726,-90.1897],aim:[-615.186,2.494,-100.237],fov:51},
  hillCarving:{eye:[-612.104,1.9452,-96.879],aim:[-615.186,2.887,-100.237],fov:61},
  hillPhoto:{eye:[-605.97,1.726,-90.1897],aim:[-615.6671,1.9485,-102.9144],fov:88.793},
  hillStone:{eye:[-605.97,1.726,-90.1897],aim:[-617.8101,-1.7593,-100.3713],fov:88.793},
  hillEast:{eye:[-605.97,1.726,-90.1897],aim:[-592.9481,-2.7259,-82.0282],fov:88.793},
  hillSouth:{eye:[-605.97,1.726,-90.1897],aim:[-615.0156,-1.7288,-77.4523],fov:88.793},
  hillNorth:{eye:[-605.97,1.726,-90.1897],aim:[-597.4273,-3.1719,-102.8005],fov:88.793},
  hill:{eye:[-639,60,-106],aim:[-730,6,-174],fov:49},
  canal:{eye:[497,15,-299],aim:[292,1,-136],fov:47},
  youth:{eye:[-512,59,363],aim:[-630,1,292],fov:47},
  southGate:{eye:[54.89,15.8,527.91],aim:[35.18,3.36,449.1],fov:57},
  trackTurn:{eye:[-338.458245,1.104356,502.145505],aim:[-361.805985,5.698817,480.749851],fov:73.217113,roll:-.167815},
  stadium:{eye:[-429.41,1.7,485.74],aim:[-441.12,1.85,416.46],fov:56},
  street:{eye:[-752.38,1.82,433.29],aim:[-722.68,3.29,411.34],fov:63},
  shops:{eye:[-711.57,2,404.41],aim:[-723.5,3.25,411.77],fov:70},
  gym:{eye:[345,32,-185],aim:[424,9,-93],fov:44}
}

/** Narrow screens need actual lines of sight. Moving a landscape camera
 * straight backwards can put it inside a tree or behind another building. */
export const portraits:Record<string,View>={
  // Keep the same walking origin. Take in both the canopy and the red
  // window reveals when the narrow lens crops the sides on a phone.
  wingAutumn:{...views.wingAutumn,fov:22.65},
  trackTurn:{eye:[-338.458245,1.104356,502.145505],aim:[-351.22,4.03,473.01],fov:74},
  // Look past the roadside tree to the door, slit windows and glass link.
  yimingWalk:{eye:[92.5,2.15,363.5],aim:[97.4,8.6,318.4],fov:69},
  lawEntry:{eye:views.lawEntry.eye,aim:[246.85,11.21,-207.34],fov:68},
  river:{eye:[-525.82,39.13,22.64],aim:[-613.44,2.34,-32.37],fov:62},
  lawBank:{eye:views.lawBank.eye,aim:[282.44,3.38,-139.78],fov:62},
  wenRoad:{eye:[497.4559,1.66,-428.551],aim:[483.2709,11.73,-423.9935],fov:76},
  wenName:{eye:[393.2432,1.73,-271.399],aim:[399.27,15,-294.99],fov:74},
  wenGlass:{eye:[510.559,1.71,-352.399],aim:[502.604,12.72,-374.38],fov:71},
  // Leave space for the moving pair and bicycles at the first few poses.
  bridgeWalk:{eye:[-123.52,1.82,193.52],aim:[-130.93,1.50,197.14],fov:60},
  // A small step to the right brings the lamp clear of the phone tools.
  bridgeRail:{eye:[-177.386,1.82,205.849],aim:[-221.601,11.72,283.612],fov:76},
  bridgeCycle:{eye:[-131.77,1.75,195.41],aim:[-128.78,1.21,190.99],fov:58},
  // The oblique aerial is matched to a wide reference crop. For a
  // phone, centre the basin and the island instead of cropping them out.
  plazaAerial:{eye:[-159.5786,151,196.1295],aim:[-75.2502,0,135.1892],fov:68},
  canalOpening:{eye:[-33.3904,39,104.3224],aim:[26.7741,1,61.1716],fov:74},
  canalBend:{eye:[41.05,1.69,178.88],aim:[33.71,3.94,139.2],fov:75},
  canalVerge:{eye:[20.6,1.69,119.45],aim:[34,3.25,144.8],fov:75},
  canalDisplay:{eye:views.canalDisplay.eye,aim:[28.0413,1.94,147.1041],fov:58},
  canalShade:{eye:views.canalShade.eye,aim:[60.6332,3.52,98.7178],fov:69},
  canalNorth:{eye:views.canalNorth.eye,aim:[222.2811,4.8,-25.7251],fov:65},
  canalEntry:{eye:[35.5593,2.55,56.1937],aim:[62.8355,.87,35.8895],fov:61},
  canalBorder:{eye:views.canalBorder.eye,aim:[-3.8186,1.78,47.5905],fov:67},
  canalBeds:{eye:views.canalBeds.eye,aim:[-127.26,10,80.5635],fov:54},
  canalReturn:{eye:views.canalReturn.eye,aim:[30.9035,1.17,76.4066],fov:56},
  // Keep the full island and the double stone inlays below it in frame.
  plazaRing:{eye:[-145,129,192],aim:[-48,0,115.8],fov:62},
  plazaWalk:{eye:[-104.89,1.58,130.01],aim:[-108.03,1.18,125.08],fov:59},
  swimming:{eye:[438,1.73,-191.3],aim:[474,12,-191.2],fov:60},
  swimWalk:{eye:[464.5,1.78,-147.5],aim:[484.6,5.51,-159.6],fov:61},
  hydroLabs:{eye:[-217,85,-443],aim:[-301,5,-487],fov:58},
  hydroCorner:{eye:[-225,39,-465],aim:[-273,6.5,-477],fov:68},
  lowVault:{eye:[-970,114,-201],aim:[-1102,3,-242],fov:58},
  lowPair:{eye:[-886,88,-439],aim:[-908,3,-476],fov:64},
  westPair:{eye:[-1045,68,365],aim:[-1045,2.24,426],fov:72},
  northernRows:{eye:[-900.26,35.32,-11.24],aim:[-942.83,3.86,-30.5],fov:68},
  northwestAnnex:{eye:[-941,33,-336],aim:[-965,5.8,-401],fov:62},
  northwestCourt:{eye:[-713,132,-378],aim:[-764,6,-480],fov:62},
  northwestBlock:{eye:[-688,72,-462],aim:[-760,6.7,-498],fov:59},
  eastGrove:{eye:[446,40,207],aim:[411.8,2.2,220.6],fov:50},
  southGateWalk:{eye:[22.7272,1.71,436.4792],aim:[28.548,1.71,459.7626],fov:69},
  southGate:{eye:[52.47,13.3,518.26],aim:[35.18,4.1,449.1],fov:68},
  gatePanel:{...views.gatePanel,fov:43.5},
  gateArch:{eye:[529.1786,1.59,-321.9947],aim:[521.0196,4.84,-315.3796],fov:70},
  gateRelief:{...views.gateRelief,aim:[522.4827,6.23,-316.906],fov:59},
  gateDusk:{eye:[552.3,1.49,-339.38],aim:[521.02,9.8,-315.38],fov:68},
  studyLights:{eye:[-43.98,8.3,214.65],aim:[-126.3,18.42,81.37],fov:56},
  sun:{eye:[-67.857,29,181.147],aim:[-238,0,205],fov:65},
  bridgePhoto:{eye:[-67.857,29,181.147],aim:[-184.274,0,197.882],fov:56},
  bridgeLights:{eye:[-124.39,51,229.44],aim:[-168.71,1,194.42],fov:54},
  eastPortal:{eye:[580.593,1.76,-361.1401],aim:[556.7175,2.84,-342.7778],fov:71},
  gate:{eye:[552.81,2.26,-337.63],aim:[521.07,6.73,-315.42],fov:70},
  canal:{eye:[497,15,-299],aim:[335,.7,-174],fov:54},
  gymWalk:{eye:[372.37,2.42,-158.55],aim:[393.54,10.24,-130.28],fov:77},
  gym:{eye:[324,55,-220],aim:[414,11,-97],fov:67},
  east:{eye:[138,47,-421],aim:[196,26,-515],fov:55},
  shuiming:{eye:[-52.2,4.45,12.78],aim:[-22.45,10.3,-9.54],fov:64},
  // Keep the foot of the portal and a strip of water in a narrow frame.
  shuimingRoof:{eye:[-58.07,37.3,33.75],aim:[-20.3,19.45,-17.08],fov:57},
  shuimingFront:{eye:views.shuimingFront.eye,aim:[-23.972,11.2,-8.45],fov:53.5},
  cultureWalk:{eye:views.cultureWalk.eye,aim:[410.4503,-1.325,-235.754],fov:75},
  canalWest:{eye:views.canalWest.eye,aim:[96.121,-1.292,-5.59],fov:74},
  canalHedge:{eye:views.canalHedge.eye,aim:views.canalHedge.aim,fov:69},
  hillWalk:{eye:views.hillWalk.eye,aim:[-615.23,2.61,-100.07],fov:47},
  riverEntry:{eye:views.riverEntry.eye,aim:[-563.385,-.74,-32.712],fov:69},
  libraryNeedles:{eye:views.libraryNeedles.eye,aim:[-185.4,17.62,8.44],fov:73},
  eastPorch:{eye:views.eastPorch.eye,aim:[128.19,4.63,-403.92],fov:73},
  libraryNorth:{eye:views.libraryNorth.eye,aim:[-173.62,1.176,28.29],fov:21.2},
  libraryCrown:{...views.libraryCrown,fov:39},
  lawnTurn:{eye:[-195.25,2.305,127.5],aim:[-200.087,2.26,103.992],fov:85},
  // Advance along the walking bearing to clear the Qiming corner.
  // Fit both library wings on a 0.46 viewport.
  library:{eye:[-54.723,10.8,186.0657],aim:[-120.5367,11.8,78.6201],fov:91.4},
  bridge:{eye:[-92,36,175.7],aim:[-223,0,210],fov:58},
  lake:{eye:[-375,6,85],aim:[-142,9,64],fov:52},
  lakeSummer:{eye:views.lakeSummer.eye,aim:[-166.057,23.266,38.431],fov:68},
  hallLake:{eye:views.hallLake.eye,aim:[-176.4,2.81,278.25],fov:51.1},
  hall:{eye:[-317.03,4.72,266.89],aim:[-188,9,260.0],fov:51},
  qimingRoof:{eye:[-185.8401,91,288.5869],aim:[-117.8942,22,242.6131],fov:64},
  qimingPanels:{eye:[-133.3863,42,236.5308],aim:[-134.6948,28,253.5098],fov:67},
  qimingEnd:{eye:[-46.07488,1.69,180.80841],aim:[-55.96548,2.55,191.64705],fov:62},
  qiming:{eye:[-40.81,1.5,131.96],aim:[-73.1,13.66,201.78],fov:60},
  mingyuan:{eye:[59,9.1,397],aim:[125,18.5,353],fov:58},
  fountain:{eye:[34.1,4.08,433.92],aim:[23.26,2.91,397.61],fov:56},
  westField:{eye:[-311.42,159.4,683.39],aim:[-394,0,464],fov:57},
  west:{eye:[-871.4,53,603.2],aim:[-806,9.25,648],fov:62},
  marketApproach:{eye:views.marketApproach.eye,aim:[-725.18,5.37,421.64],fov:68},
  // Centre the two lanterns and keep the nearest pole behind the viewer.
  street:{eye:[-755.09,1.71,433.95],aim:[-724.69,4.38,413.57],fov:70},
  // Frame both the raised inscription and two entrances between the tree rows.
  westCafe:{eye:[-611.38,1.93,295.55],aim:[-632.65,6.95,316.70],fov:75},
  youthWalk:{eye:[-553.27,2.54,288.69],aim:[-610.5,5.68,303.12],fov:60},
  marketStudio:{eye:[-761.09,2.06,431.84],aim:[-754.93,4.57,445.58],fov:75},
  marketEnd:{eye:[-614.30,2.05,345.83],aim:[-627.19,8.47,369.96],fov:72},
  youth:{eye:[-512,56,363],aim:[-625,4,305],fov:62},
  art:{eye:[-600,85,261],aim:[-551,6,139],fov:62},
  himalaya:views.himalayaStone,
  nanoHalls:views.nanoDoor,
  mediaStudio:{...views.mediaStudio,fov:67},
  trackOffice:{...views.trackOffice,fov:67},
  // Same upstairs station as the measured image. Widen vertically
  // and centre the opening between the two residential wings.
  westLane:{...views.westLane,fov:57,shift:[-.08,0]},
  westEightGate:views.westEightPortrait,
  westTenGate:views.westTenPortrait,
  innerAnnex:{...views.innerAnnex,eye:[63.6,64.5,-81.43],fov:61}
}

// Keep the bridge landing below the lake and the library entrance within
// reach of the centre. Interpolate in metres through a tablet composition.
const tablet:View={eye:[-93,77,241],aim:[-158,1,116],fov:74}
function homeLens(ratio:number):View{
  if(ratio>=1.5)return views.home
  if(ratio<=.5){
    if(ratio>=.43)return views.mobile
    const f=views.mobile.fov!*Math.PI/360
    return {...views.mobile,fov:Math.min(83,Math.atan(Math.tan(f)*.43/ratio)*360/Math.PI)}
  }
  const narrow=ratio<.94
  const a=narrow?views.mobile:tablet,b=narrow?tablet:views.home
  const t=narrow?(ratio-.50)/.44:(ratio-.94)/.56
  const blend=(x:number,y:number)=>x+(y-x)*t
  const point=(x:Vec,y:Vec):Vec=>[blend(x[0],y[0]),blend(x[1],y[1]),blend(x[2],y[2])]
  return {eye:point(a.eye,b.eye),aim:point(a.aim,b.aim),fov:blend(a.fov!,b.fov!)}
}

// The dock has a fixed button height. In a short, nearly square
// viewport it covers the near deck even though the bridge pin fits.
// Leave conventional phone and desktop compositions unchanged.
export function homeView(ratio:number,height=Infinity,dock=21):View{
  const lens=homeLens(ratio)
  const square=Math.max(0,Math.min(1,(ratio-.58)/.34,(1.72-ratio)/.44))
  const short=Math.max(0,Math.min(1,(700-height)/380))
  const v=short&&square?{...lens,fov:lens.fov!+16*short*square}:lens
  if(height>560)return v
  // Project the two ends of the landing onto the vertical image axis.
  // The controls and phone inset are sized in pixels. Offset the lens
  // only for the part of the deck that would fall behind them.
  const [x,y,z]=v.eye,dx=v.aim[0]-x,dy=v.aim[1]-y,dz=v.aim[2]-z
  const span=Math.hypot(dx,dz)
  const limit=1-(dock+55)/height
  let shift=0
  for(const side of [-bridgeSlab.outer,bridgeSlab.outer]){
    const [a,b,c]=bridgeFrame.p(-4,bridgeSill,side)
    const horizontal=((a-x)*dx+(c-z)*dz)/span
    const up=span*(b-y)-dy*horizontal
    const depth=span*horizontal+dy*(b-y)
    const row=.5-.5*up/(depth*Math.tan(v.fov!*Math.PI/360))
    shift=Math.min(shift,limit-row)
  }
  return shift<0?{...v,shift:[0,Math.max(-.1,shift)]}:v
}

/** A deep link and a visit from the map should frame the same subject.
 * An unrecognized name is never used as a property lookup. */
export function frameView(name:string,ratio:number,height=Infinity,dock?:number):View|undefined{
  if(!Object.hasOwn(views,name))return
  if(name==='home')return homeView(ratio,height,dock)
  if(name==='overview')return overview(ratio)
  if(name==='shuimingAerial'){
    // Keep the photograph's aspect intact for measurement. Give the
    // shorter side wings breathing room on phones and tablets.
    const v=views.shuimingAerial, width=355/208
    if(ratio>=width)return v
    const span=Math.min(width*1.08,2*width-ratio)
    const half=Math.tan(v.fov!*Math.PI/360)*span/Math.max(.30,ratio)
    return {...v,fov:Math.atan(half)*360/Math.PI}
  }
  if(name==='library'&&ratio<1.5){
    // Preserve the horizontal coverage of each lens when the viewport
    // narrows. Keep the calibrated 1024 x 682 camera unchanged.
    const phone=ratio<1.1,v=phone?portraits.library:views.library
    const half=Math.tan(v.fov!*Math.PI/360)*(phone?.46:1.5)/Math.max(.32,ratio)
    const fov=Math.atan(half)*360/Math.PI
    return {...v,fov:phone?Math.max(45,fov):fov}
  }
  // Keep the near end of the shelter in view on squarer tablets.
  if(name==='canalBend'&&ratio>=1.1&&ratio<1.4){
    const view=views.canalBend
    const half=Math.tan(view.fov!*Math.PI/360)*1.4/ratio
    return {...view,fov:Math.atan(half)*360/Math.PI}
  }
  if(ratio>=1.1)return views[name]
  const narrow=portraits[name]
  if(!narrow)return
  // These two views must fit a wide subject on a narrow screen. The
  // lawn is seen from just in front of the tall grasses on the bank.
  const lawn=name==='lawnTurn'
  const k=Math.min(lawn||name==='libraryCrown'||name==='hallLake'?1.8:1.22,Math.max(.84,.46/ratio))
  const fov=Math.min(lawn?104:77,Math.atan(Math.tan((narrow.fov||54)*Math.PI/360)*k)*360/Math.PI)
  return {...narrow,fov}
}
