import * as T from 'three'
import type { Building, Campus, Polygon, Quality, Season, Weather, Vec, Point } from '../core/types'
import { loadMap, loadData } from '../core/assets'
import { arenaTrees } from './arenaLight'
import { lakeTrees } from './libraryLandscape'
import { foyerView } from './foyerView'
import { thirdView } from './thirdView'
import { officeMaps } from './mingyuanLight'
import { conditions, Materials } from './materials'
import { outsideRiver } from './riverCut'
import { MovingSurfaces } from './frustumRuns'
import { SampleCoverage } from './sampleCoverage'
import { MirrorPrograms } from './mirrorPrograms'
import { StaticBuildings } from './staticBuildings'
import { MovingLandmarks } from './movingLandmarks'
import { terrain } from './terrain'
import { neighborhood, Skyline, type Adjacent } from './neighbor'
import { canopyProfile,crownScale,plantRoots,Planting, plantCell, type Plant, type Props } from './planting'
import { Batch, guardLayer, release } from '../model/batch'
import { campusBlocks, facadeDetail } from '../model/facade'
import { eastGate, eastGateCenter, gateFrame, longBridge } from '../model/axial'
import {focusBridge} from '../model/bridgeHardware'
import { eastEntry } from '../model/eastEntry'
import { gateGarden } from '../model/gateGarden'
import { library } from '../model/library'
import { market } from '../model/market'
import { canteen } from '../model/commons'
import {canalDetailDistance,canalLamps,causewayBlocks} from '../model/canalGardenPlan'
import {canalAxis} from '../model/canalPlan'
import {attachFrondShade} from './canalShadow'
import {canalGarden} from '../model/canalGarden'
import {canalDisplay,displayCentre,displayPictures} from '../model/canalDisplay'
import {approachHedges} from '../model/canalApproach'
import { outdoorBulbs,TreeLights } from './treeLight'
import { qizhiLamps } from '../model/qizhiGarden'
import {shuimingDetailScale} from '../model/shuimingPlan'
import { qizhi, shuiming, shuimingArc } from '../model/labs'
import { sportsMasts } from '../model/sportsLamp'
import { arena } from '../model/arena'
import { aquatic } from '../model/aquatic'
import { qiming, mingyuan } from '../model/teaching'
import { teachingWing } from '../model/wings'
import {laneBulbs} from '../model/westLamps'
import {westGarden} from '../model/westGarden'
import { residence } from '../model/residence'
import { southBlock } from '../model/south'
import { batchId, family, type Family } from '../model/registry'
import {hillGarden,hillBulb} from '../model/hillGarden'
import { riverBulbs,riverside } from '../model/riverGarden'
import { publicPlaces } from '../model/landscape'
import { hanya } from '../model/hanya'
import { colleges } from '../model/colleges'
import { Lake,type Arrival } from './water'
import { Fountain } from './waterside'
import { quayLamps,quayRails } from '../model/quay'
import { StreetFurniture } from './streetFurniture'
import { Streetlights } from './lights'
import { northOffice } from '../model/northOffice'
import { northwestLab } from '../model/northwestLabs'
import { northwestRow } from '../model/northwestRows'
import { eastService } from '../model/eastServices'
import { lowRoof } from '../model/lowRoofs'
import { research } from '../model/research'
import { workshop } from '../model/workshops'
import { artsCenter } from '../model/artsCenter'
import { mechanics } from '../model/mechanics'
import { energy } from '../model/energy'
import { mailSite } from '../model/mail'
import { westCourt,westCourtLamps,westCourtNumber } from '../model/westCourts'
import { northHall } from '../model/northHalls'
import { recreation } from '../model/recreation'
import { eastSite } from '../model/eastSites'
import { hydraulics } from '../model/hydraulics'
import { westHall } from '../model/westHalls'
import {eastGarden} from '../model/eastGarden'
import { eastResidence } from '../model/eastResidences'
import {thirdId} from '../core/eastThirdPlan'
import { southLiving } from '../model/southLiving'
import { wenxiang } from '../model/wenxiang'
import { serviceBlock } from '../model/services'
import { roadVerge,vergeCenter } from '../model/jingxingGarden'
import { knowledgePlaza } from '../model/plaza'
import { islandProfile } from '../model/plazaIsland'
import { islandCars } from '../model/islandParking'
import { parkedCar } from '../model/campusCar'
import { shoreHeight,shoreSlopes,shoreline } from '../model/shore'
import { hedgeLamp } from '../model/libraryHedges'
import { Grove } from './grove'
import { BankCanopy } from './bankCanopy'
import { meadowShade } from './meadowLight'
import {LibraryView} from './libraryView'
import {ResearchViews} from './researchGlass'
import {daylight} from './twilight'
import {HallView} from './hallView'
import { Atmosphere } from './atmosphere'
import { Visitors } from './visitors'
import { Motion, MotionTarget } from './motion'
import { MotionResolution } from './motionResolution'
import { DistantBuildings } from './distance'
import type { Model } from '../model/api'
import { Startup } from './startup'
import { StationaryInputs } from './surfaceInputs'
import { Refinement } from './refinement'

// The permanent ground map only contains shadows for the default sun.
const projectTrees=(weather:Weather)=>weather==='dawn'||weather==='afternoon'||weather==='golden'

interface Landmark {
  id:string
  center:Point
  radius:number
  build:(detail:boolean)=>T.Group
  coarse:T.Group
  current:T.Group
  detail:boolean
}
interface Tile {
  shrubs?:Plant[]
  x:number;z:number;root?:T.Group;pending?:AbortController;failed?:boolean
}

// Resolving inside rAF would run the next geometry batch in a microtask,
// before the browser could paint this progress step or handle input.
function showProgress(){
  return new Promise<void>(done=>requestAnimationFrame(()=>setTimeout(done,0)))
}

export class Scenery {
  readonly scene=new T.Scene()
  readonly camera=new T.PerspectiveCamera(46,1,.15,5200)
  readonly renderer:T.WebGLRenderer
  readonly software:boolean
  private moving=false
  private stagedStart:Arrival=false
  private lastActive=0
  private drawnQuality=1
  private readonly adaptive?:MotionResolution
  readonly env=conditions()
  readonly landmarks:Landmark[]=[]
  private staticBuildings?:StaticBuildings
  readonly tiles=new Map<string,Tile>()
  readonly trees=new Map<string,Plant[]>()
  readonly blocks:Building[]=[]
  private details!:Planting
  private grove!:Grove
  private shorePlants!:BankCanopy
  private mat!:Materials
  private atmosphere!:Atmosphere
  private water!:Lake
  private fountain!:Fountain
  private lights!:Streetlights
  private furniture!:StreetFurniture
  private dirty=true
  private cameraFrustum=new T.Frustum()
  private clipMatrix=new T.Matrix4()
  private sphere=new T.Sphere()
  private lastProject=new T.Matrix4()
  private lastPose=new T.Matrix4()
  private lastTileCheck=-5
  private resetRanges=false
  private lastRender=0
  private lastIdle=0
  private fullAt=0
  private actorAt=0
  private stageAt=0
  private actorFence=false
  private peopleFrames=0
  private idleFence:WebGLSync|null=null
  private preparingUntil=0
  private clock=0
  private detailRadius=280
  private warm=false
  private outside=true
  private motion!:Motion
  private distant?:DistantBuildings
  private coverage?:SampleCoverage
  private surfaces?:MovingSurfaces
  private clipping?:MovingLandmarks
  private skyline?:Skyline
  private target?:MotionTarget
  private refinement?:Refinement
  private startup?:Startup
  private stationary?:StationaryInputs
  private mirrors?:MirrorPrograms
  private linked=false
  private fast=false
  private presentedFast=false
  private visitors!:Visitors
  private populated=!matchMedia('(prefers-reduced-motion: reduce)').matches
  quality:Quality='medium'
  weather:Weather='sunny'
  season:Season='summer'
  resolution=1
  private restRatio=1
  private resizePending=false
  frames=0
  private presentedWeather:Weather|null=null
  private presentedSeason:Season|null=null
  private lastDraws=0
  private lastTriangles=0
  private lastSkyline=0
  constructor(readonly canvas:HTMLCanvasElement, readonly data:Campus) {
    const renderer=this.renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'})
    const gl=renderer.getContext(),info=gl.getExtension('WEBGL_debug_renderer_info')
    this.software=!!info&&/swiftshader|llvmpipe|softpipe|software|lavapipe/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL))
    if(this.software){
      this.mirrors=new MirrorPrograms()
      this.stationary=new StationaryInputs()
    }
    else{
      const adaptive=this.adaptive=new MotionResolution()
      document.addEventListener('visibilitychange',()=>adaptive.reset())
    }
    renderer.outputColorSpace=T.SRGBColorSpace
    renderer.toneMapping=T.ACESFilmicToneMapping
    this.camera.layers.enable(1)
    this.scene.background=new T.Color(0xc1dfe9)
    this.renderer.info.autoReset=false
    this.resize()
  }
  async init(progress:(value:number,stage:string)=>void) {
    const [earth,ground,canopy,plants,cells,crowns]=await Promise.all([
      loadData<Polygon[]>('earth.json'),loadMap('ground.webp'),loadMap('trees.webp',true),
      loadData<Plant[]>('canopy.json'),loadData<string[]>('cells.json'),loadMap('crowns.webp',true)])
    const quayside=quayLamps(this.data)
    const m=this.mat=new Materials(this.env,ground,()=>officeMaps(this.data,plants,canopy),canopy,()=>arenaTrees(plants,canopy),(atlas,target)=>lakeTrees(plants,canopy,atlas,target),()=>foyerView(this.data,plants),()=>meadowShade(this.data),new HallView(this.data,plants),new LibraryView(this.data,plants),quayside,()=>thirdView(this.data,plants),
      new ResearchViews(this.data,plants,daylight,canopy))
    m.rails.value=quayRails(this.data)
    this.motion=new Motion(m,this.env.sun.value)
    const stage=this.scene
    const lighting=new TreeLights(outdoorBulbs(this.data),this.data)
    const rootHeight=plantRoots(this.data)
    m.crowns.configure({trees:plants,image:canopy,base:rootHeight,scale:canopyProfile})
    m.roots.configure({trees:this.trees,tiles:this.tiles,base:rootHeight,scale:crownScale})
    this.grove=new Grove(m,plants,rootHeight,this.data,lighting)
    stage.add(this.grove.root,this.grove.walking)
    // Bake the terrain height index before resolving the lamp on the slope.
    shoreSlopes(this.data)
    const bulb=hedgeLamp(shoreHeight)
    this.env.edgeBulb.value.fromArray(bulb)
    this.lights=new Streetlights(this.env,[...quayside,bulb,hillBulb,...riverBulbs(this.data),...canalLamps.map(l=>l.top)])
    this.furniture=new StreetFurniture(m,this.lights)
    stage.add(this.lights.crossing,this.furniture.root)
    this.details=new Planting(m,canopy,crowns,this.grove.region,lighting,rootHeight)
    this.atmosphere=new Atmosphere(stage,m,this.renderer)
    this.water=new Lake(this.data.areas,m,this.renderer.extensions.has('EXT_color_buffer_float'),earth)
    this.fountain=new Fountain(this.data,this.env)
    stage.add(this.fountain.root)
    progress(49,'绘制明远湖与校园道路')
    await showProgress()
    const {land,field}=terrain(this.data,earth,m)
    stage.add(this.water.mesh,land)
    if(this.software)this.surfaces=new MovingSurfaces(land)
    for(const p of plants){
      const k=plantCell(p)
      if(!this.trees.has(k))this.trees.set(k,[])
      this.trees.get(k)!.push(p)
    }
    let distant=this.software?new DistantBuildings(this.motion.distant()):undefined
    const special=(id:string,center:Point,radius:number,build:(obj:Model,d:boolean)=>void)=>{
      const make=(d:boolean)=>{const b=new Batch(m,this.software&&d,d);build(b,d);return b.build(id)}
      const coarse=make(false)
      // Keep the heavy glazing program out of remote and startup draws.
      if(id===thirdId)this.streetWindow(coarse,false)
      // The distant wall filter loses narrow panels on the cars and the
      // folded roof by the road. Their small coarse models stay intact.
      if(id!=='island-cars'&&id!=='park-display')distant?.add(coarse,build)
      const item={id,center,radius,build:make,coarse,current:coarse,detail:false}
      this.landmarks.push(item)
      stage.add(item.current)
    }
    progress(65,'构建教学楼和学生园区')
    await showProgress()
    const members=(key:Family)=>this.data.buildings.filter(b=>family(b)===key)
    const shops=members('market')
    special('market',[-738,416],127,(g,d)=>market(g,shops,d))
    for(const side of ['homes-east','homes-west'] as const){
      const homes=members(side)
      special(side,side==='homes-east'?[173,-539]:[-831,598],side==='homes-east'?113:122,
        (g,d)=>{
          homes.forEach(b=>residence(g,b,d))
          if(side==='homes-east')eastGarden(g,d)
          else{
            westGarden(g,d)
            if(d&&g instanceof Batch)g.root.add(this.lights.cluster(laneBulbs))
          }
        })
    }
    for(const group of ['scupi','idmr'] as const){
      const blocks=members(group)
      special(group,group==='scupi'?[916,133]:[717,-385],88,
        (g,d)=>blocks.forEach(b=>southBlock(g,b,d)))
    }
    // Each courtyard is one loadable unit. A number on a common gate
    // and its two or three wings enter the scene at the same distance.
    const courts=new Map<string,Building[]>()
    for(const b of members('west-courts')){
      const id=batchId(b)
      if(!courts.has(id))courts.set(id,[])
      courts.get(id)!.push(b)
    }
    for(const [id,group] of courts){
      const x=group.reduce((a,b)=>a+b.center[0],0)/group.length
      const z=group.reduce((a,b)=>a+b.center[1],0)/group.length
      const radius=Math.max(...group.flatMap(b=>b.plan[0].map(([u,v])=>Math.hypot(x-u,z-v))))+3
      const lamps=westCourtLamps(westCourtNumber(group[0].id))
      special(id,[x,z],radius,(g,d)=>{
        group.forEach(b=>westCourt(g,b,d))
        if(d&&lamps.length&&g instanceof Batch)g.root.add(this.lights.cluster(lamps))
      })
    }
    const singles={
      'north-office':[20,northOffice],
      'northwest-labs':[48,northwestLab],
      'northwest-rows':[24,northwestRow],
      'east-services':[18,eastService],
      'low-roofs':[41,lowRoof],
      'research':[59,research],
      'workshops':[57,workshop],
      'arts-center':[78,artsCenter],
      'mechanics':[49,mechanics],
      'energy':[58,energy],
      'mail':[39,mailSite],
      'north-halls':[55,northHall],
      'recreation':[52,recreation],
      'east-sites':[68,eastSite],
      'hydraulics':[58,hydraulics],
      'west-halls':[62,westHall],
      'east-residences':[73,eastResidence],
      'south-living':[63,southLiving],wenxiang:[64,wenxiang],tennis:[62,serviceBlock],clinic:[64,serviceBlock],
      hanya:[109,hanya],colleges:[71,colleges],library:[56,library],wings:[53,teachingWing],
      qiming:[100,qiming],mingyuan:[27,mingyuan],arena:[72,arena],aquatic:[62,aquatic],
      qizhi:[112,qizhi],shuiming:[103,shuiming],'shuiming-arc':[46,shuimingArc],commons:[58,canteen]
    } as const
    for(const block of this.data.buildings) {
      const kind=family(block)
      if(kind==='facade')this.blocks.push(block)
      else if(Object.hasOwn(singles,kind)){
        const [radius,build]=singles[kind as keyof typeof singles]
        special(block.id,block.center,radius,(g,d)=>{
          build(g,block,d)
          if(d&&(kind==='arena'||kind==='aquatic')&&g instanceof Batch)g.root.add(this.lights.cluster(sportsMasts[kind].bulbs))
          if(d&&kind==='qizhi'&&g instanceof Batch)g.root.add(this.lights.cluster(qizhiLamps))
        })
      }
    }
    if(distant){
      distant.finish()
      stage.add(distant.mesh)
      this.distant=distant
      distant=undefined
    }
    stage.add(campusBlocks(this.blocks,m))
    special('shore-library',[-177,55],112,(g,d)=>shoreline(g,this.data,d,'library'))
    special('shore-island',[-310,174],124,(g,d)=>shoreline(g,this.data,d,'island'))
    special('shore-quay',[-196,274],107,(g,d)=>shoreline(g,this.data,d,'quay'))
    special('shore-canal',[-308,-6],288,(g,d)=>shoreline(g,this.data,d,'canal'))
    stage.add(this.details.forest(plants),this.details.groundCover)
    this.shorePlants=new BankCanopy(this.data,this.details)
    stage.add(this.shorePlants.root)
    special('jingxing',vergeCenter,42,roadVerge)
    special('plaza',[-69,129],78,(g,d)=>knowledgePlaza(g,this.data,d))
    const ring=islandProfile(this.data)
    if(ring){
      const cars=islandCars(this.data)
      m.drive.update(cars)
      special('island-cars',[ring.x,ring.z],ring.radius+8,(g,d)=>{
        for(const car of cars)parkedCar(g,car,d)
      })
    }
    special('east',eastGateCenter,47,(g,d)=>{eastGate(g,d);gateGarden(g,d)})
    special('east-entrance',gateFrame.q(0,60),61,(m,detail)=>eastEntry({m,detail}))
    special('long',[-313,232],233,longBridge)
    special('south',[28,416],67,(g,d)=>publicPlaces(g,this.data,d,'south'))
    special('youth',[-591,298],63,(g,d)=>publicPlaces(g,this.data,d,'youth'))
    special('white',[-613,-34],39,(g,d)=>publicPlaces(g,this.data,d,'white'))
    special('hill',[-615,-98],27,hillGarden)
    special('riverside',[-547,10],89,(g,d)=>riverside(g,this.data,d))
    special('park-display',displayCentre,7.8,(m,detail)=>canalDisplay({m,detail}))
    special('history-entry',canalAxis.q(-50.5,-3.8),35,(m,detail)=>approachHedges({m,detail}))
    for(const strip of causewayBlocks)special(strip.id,canalAxis.q(strip.centre,0),strip.radius,
      (m,detail)=>canalGarden({m,detail},strip))
    special('canal',canalAxis.q(240,0),52,(g,d)=>{
      publicPlaces(g,this.data,d,'canal')
      if(d&&g instanceof Batch)attachFrondShade(g.root,m.cycadMap)
    })
    const roots=this.landmarks.map(item=>item.coarse)
    const buildings=this.staticBuildings=new StaticBuildings(roots)
    stage.add(buildings.root)
    stage.onBeforeRender=(renderer,_scene,camera)=>{
      if(this.fast||!camera.layers.isEnabled(0))return
      const {sun}=this.atmosphere
      const refresh=renderer.shadowMap.enabled&&renderer.shadowMap.needsUpdate&&sun.castShadow
      if(refresh)sun.shadow.updateMatrices(sun)
      const shadow=refresh?sun.shadow.getFrustum():undefined
      buildings.select(camera,shadow)
      this.stationary?.select(stage,camera,shadow)
    }
    stage.onAfterRender=()=>{
      this.stationary?.restore()
      buildings.restore()
    }
    if(this.software)this.clipping=new MovingLandmarks(roots)
    for(const k of cells){
      const [i,j]=k.split('_').map(Number)
      this.tiles.set(k,{x:320*i+160,z:320*j+160})
    }
    progress(84,'调整光影与水面')
    this.visitors=new Visitors(m,this.data)
    this.visitors.root.visible=this.populated
    stage.add(this.visitors.root)
    this.warm=true
    this.setQuality(this.quality)
    this.setWeather(this.weather)
    // Context is independent of the foreground and never blocks first paint.
    void loadData<Adjacent>('context.json').then(json=>{
      const skyline=this.software?new Skyline():undefined
      const neighbors=neighborhood(json,m,skyline)
      m.district.streets.roads=json.roads
      if(skyline){stage.add(skyline.mesh);this.skyline=skyline}
      neighbors.userData.stationary=true
      if(this.fast)neighbors.visible=false
      const {ground,river}=outsideRiver(earth,json.water)
      const original=field.geometry
      this.surfaces?.replace(field,ground)
      field.geometry=ground
      original.dispose()
      stage.add(neighbors,river)
      this.dirty=true
    }).catch(()=>window.dispatchEvent(new Event('tileerror'))).finally(()=>{this.outside=false})
  }
  resize(){
    this.adaptive?.reset()
    const w=this.canvas.clientWidth||innerWidth,h=this.canvas.clientHeight||innerHeight
    this.camera.aspect=w/h
    this.camera.updateProjectionMatrix()
    const limit=this.quality==='low'?.82:this.quality==='medium'?1.28:2.0
    const maxPixels=this.quality==='low'?1010000:this.quality==='medium'?2150000:4000000
    this.restRatio=Math.min(devicePixelRatio,limit,Math.sqrt(maxPixels/(w*h)))
    this.resizePending=true
    // The first render knows the actual quality, destination and software
    // opening scale. Before it, only the CSS size and projection are used.
    // Avoid allocating (and immediately clearing) a full multisampled buffer.
    this.changed()
  }
  // A canvas resize clears its last image. Defer that write until the
  // renderer will present pixels during this animation frame.
  private resizeBuffer(scale:number){
    this.resolution=scale
    const w=this.canvas.clientWidth||innerWidth,h=this.canvas.clientHeight||innerHeight
    const ratio=this.restRatio*scale
    if(this.renderer.getPixelRatio()!==ratio||this.canvas.width!==Math.floor(w*ratio)||
       this.canvas.height!==Math.floor(h*ratio))this.renderer.setDrawingBufferSize(w,h,ratio)
    this.resizePending=false
    this.dirty=true
  }
  setQuality(level:Quality) {
    if(this.quality!==level)this.water?.discard()
    if(level==='high')this.refinement?.release()
    this.quality=level
    this.mat?.sampling(this.software&&level!=='high'?1:4)
    this.detailRadius=level==='low'?105:level==='medium'?211:344
    this.moving=false;this.drawnQuality=1
    this.lastTileCheck=-5
    this.resize()
  }
  get settling(){return this.resizePending||this.software&&(this.presentedFast||this.fast||this.preparingUntil>0||!!this.refinement?.active&&this.resolution<1)}
  // Indicate the switch away from a simplified frame, never background
  // animation, repeated stationary updates or an ongoing camera gesture.
  get enhancing(){return this.presentedFast&&(this.frames===1||!this.fast)}
  get showVisitors(){return this.populated}
  set showVisitors(value:boolean) {
    this.populated=value
    this.visitors.root.visible=value
    if(!value)this.visitors.releaseShade()
    this.changed()
  }
  setSeason(season:Season){
    if(this.season===season)return
    this.adaptive?.reset()
    this.season=season
    this.env.autumn.value=Number(season==='autumn')
    this.atmosphere?.set(this.weather)
    this.water?.discard()
    this.changed()
  }
  setWeather(weather:Weather){
    this.adaptive?.reset()
    if(this.weather!==weather)this.water?.discard()
    this.weather=weather
    this.atmosphere?.set(weather)
    if(this.fast)this.motion.lighting()
    if(!projectTrees(weather))this.mat?.crowns.release()
    this.changed()
  }
  changed(){this.dirty=true;this.atmosphere?.changed();this.water?.changed();this.mat?.wet.changed();this.mat?.research?.mirror.changed()}
  // Hysteresis avoids repeated loads as someone walks across a boundary.
  // A deliberate return to a preset should have its original working set.
  reframe(){
    this.adaptive?.reset()
    this.lastTileCheck=-5
    this.resetRanges=true
    this.changed()
  }
  private detail(t:number){
    if(t-this.lastTileCheck<.15)return
    this.lastTileCheck=t
    const reset=this.resetRanges
    this.resetRanges=false
    const c=this.camera.position
    this.details.detail(this.camera,this.cameraFrustum,this.canvas.clientHeight||innerHeight,()=>this.changed())
    this.mat.hall.detail(this.camera,this.cameraFrustum,()=>this.changed())
    this.mat.libraryView.detail(this.camera,this.cameraFrustum,()=>this.changed(),this.weather==='golden')
    this.mat.district.detail(c.y,()=>this.changed())
    this.mat.research?.detail(this.camera,this.cameraFrustum,()=>this.changed())
    if(this.quality!=='low'&&c.y<52)void this.mat.detail(()=>this.changed())
    const lens=this.camera.projectionMatrix.elements
    for(const o of this.landmarks) {
      const d=o.id.startsWith('canal')?
        canalDetailDistance(o.id,c.x,c.y,c.z,this.camera.projectionMatrix.elements[5]):
        Math.hypot(c.x-o.center[0],c.y*.8,c.z-o.center[1])-o.radius
      const factor=o.id==='w599647565'?1.71:o.id==='r9454823'?shuimingDetailScale(lens[0],lens[5]):1
      const reach=o.id==='island-cars'?46:o.id==='park-display'?88:this.detailRadius*factor
      let high=d<reach*(o.detail&&!reset?1.2:1)
      if(high&&(!o.detail||reset)){
        this.sphere.center.set(o.center[0],10,o.center[1])
        this.sphere.radius=o.radius*1.23+32
        high=this.cameraFrustum.intersectsSphere(this.sphere)
      }
      if(o.detail===high){
        if(high&&o.id==='long')focusBridge(o.current,this.camera,this.canvas.clientHeight||innerHeight)
        continue
      }
      if(o.detail)release(o.current)
      // Layer 0 is shared. The main camera adds 1, the reflection adds 2.
      // Switch only the camera mask while moving on a software rasterizer.
      o.coarse.traverse(obj=>obj.layers.set(high&&!obj.userData.sharedLabel?2:0))
      // Software gestures reveal layer 2 instead of rebuilding the block.
      // Carry the near reflection through the camera-layer switch.
      if(o.id===thirdId&&this.software)this.streetWindow(o.coarse,high)
      o.current=high?o.build(true):o.coarse
      o.detail=high
      if(high){
        o.current.traverse(obj=>{
          if(!obj.layers.isEnabled(guardLayer))obj.layers.set(1)
        })
        if(o.id==='long')focusBridge(o.current,this.camera,this.canvas.clientHeight||innerHeight)
        this.scene.add(o.current)
      }
      this.changed()
    }
    const radius=this.quality==='high'?285:this.quality==='low'?90:182
    for(const [k,tile] of this.tiles) {
      const delta=Math.hypot(Math.max(0,Math.abs(tile.x-c.x)-160),Math.max(0,Math.abs(tile.z-c.z)-160),c.y)
      if(delta<radius&&!tile.pending&&!tile.root&&!tile.failed) {
        const controller=new AbortController()
        tile.pending=controller
        loadData<Props>('tiles/'+k+'.json',controller.signal).then(p=>{
          if(controller.signal.aborted)return
          const root=this.details.nearby(p,this.data,k)
          const selected=this.blocks.filter(b=>plantCell(b.center)===k)
          if(selected.length)root.add(facadeDetail(selected,this.mat))
          // Leave near-only fixtures out of the mirrored pass. The main
          // crown and building silhouette remain visible in the reflection.
          root.traverse(o=>o.layers.set(1))
          root.visible=!this.fast
          tile.root=root
          tile.shrubs=p.plants
          this.mat.roots.invalidate()
          this.scene.add(root)
          this.changed()
        }).catch(error=>{
          if(!controller.signal.aborted){ tile.failed=true;console.warn('部分近景暂时不可用',k,error); window.dispatchEvent(new Event('tileerror')) }
        }).finally(()=>{if(tile.pending===controller)tile.pending=undefined})
      }
      if(reset?delta>=radius:delta>radius+94){
        // A transient connection failure should not poison the tile on the next visit.
        tile.failed=false
        tile.pending?.abort()
        if(tile.root){
          release(tile.root);tile.root=undefined;tile.shrubs=undefined
          this.mat.roots.invalidate()
          this.changed()
        }
      }
    }
  }
  private streetWindow(coarse:T.Group,near:boolean){
    const pane=coarse.getObjectByName('thirdGlass')
    if(pane instanceof T.Mesh)pane.material=this.mat.use(near?'thirdGlass':'darkGlass',thirdId)
  }
  // The poster faces also need to exist on the first low-cost walk
  // frame. Keep them independent of the detailed roof, which can come
  // and go as motion starts and stops. Avoid a canvas upload from home.
  private pictures?:T.Group
  private displayPictures(){
    const sphere=this.sphere
    sphere.center.set(displayCentre[0],1.2,displayCentre[1])
    const d=this.camera.position.distanceToSquared(sphere.center)
    if(this.pictures){
      if(d>90*90){
        release(this.pictures)
        this.pictures=undefined
      }
    }else if(d<72*72){
      sphere.radius=7
      if(!this.cameraFrustum.intersectsSphere(sphere))return
      const b=new Batch(this.mat)
      displayPictures(b)
      this.pictures=b.build('park-pictures')
      this.scene.add(this.pictures)
    }
  }
  private motionDetail(fast:boolean) {
    if(fast===this.fast)return
    this.fast=fast
    document.body.toggleAttribute('data-moving',fast)
    this.motion.set(this.scene,fast)
    if(fast)this.camera.layers.enable(2)
    else this.camera.layers.disable(2)
    for(const o of this.landmarks)if(o.detail)o.current.visible=!fast
    for(const tile of this.tiles.values())if(tile.root)tile.root.visible=!fast
    if(!fast){
      this.surfaces?.restore()
      this.clipping?.restore()
      this.distant?.restore()
      this.lastTileCheck=-5
      this.changed()
    }
  }
  // A WebGL draw returns before a software renderer has finished the pixels.
  // Start the idle animation delay on completion, not on command submission.
  // Never wait for this fence in an input handler or the animation loop.
  private checkIdle(t:number,discard=false){
    if(!this.idleFence)return
    const gl=this.renderer.getContext() as WebGL2RenderingContext
    if(!discard&&gl.clientWaitSync(this.idleFence,0,0)===gl.TIMEOUT_EXPIRED)return
    gl.deleteSync(this.idleFence)
    this.idleFence=null
    this.lastIdle=t
    if(this.frames===1&&!this.peopleFrames&&this.refinement?.reusable){
      this.fullAt=this.actorAt=t
    }
  }
  private get pending(){
    let n=Number(!!this.mat?.pending)+Number(this.outside)+Number(!!this.grove?.pending)+Number(!!this.details?.pending)
    if(this.atmosphere?.clearSummer&&this.atmosphere.fieldState==='loading')n++
    for(const v of this.tiles.values())if(v.pending)n++
    return n
  }
  private prepare(t:number){
    const cam=this.camera
    cam.updateMatrixWorld()
    this.cameraFrustum.setFromProjectionMatrix(this.clipMatrix.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
    this.detail(t)
    this.grove.tick(cam,this.quality,false,()=>this.changed())
  }
  /** On a software driver, rendering while each of the neighbouring tiles
   * arrives can block input for multiple seconds. Batch the initial wave,
   * with a short ceiling so a slow connection never blocks the first view. */
  async prime(stageNear:'walk'|'photo'|false){
    if(!this.software)return
    // Navigation resolves walking landings and the small set of checked
    // photographic views after applying any place or tour override.
    this.stagedStart=this.quality!=='high'&&this.camera.fov>=32&&
      (this.camera.position.y>=48?'aerial':this.weather!=='rain'&&stageNear)
    if(this.stagedStart)return
    this.prepare(performance.now()*.001)
    const deadline=performance.now()+500
    while(this.pending&&performance.now()<deadline)await new Promise(requestAnimationFrame)
  }
  private animateVisitors(t:number){
    if(t-this.actorAt<1/12-.002)return
    this.clock+=Math.min(.18,t-this.actorAt)
    this.actorAt=this.lastRender=t
    this.visitors.tick(this.camera,this.clock,this.quality,false)
    this.visitors.drawShade(this.renderer,this.camera)
    this.refinement!.present(this.scene,this.camera)
    this.peopleFrames++
  }
  render(t:number,focus:T.Vector3,force=false){
    if(!this.warm)return false
    const camera=this.camera
    const dist=focus.distanceTo(camera.position)
    this.mat.district.streets.update(camera.position.y,this.weather==='night'&&!!this.mat.district.field.value)
    // Telephoto shots from ground level resolve thin glazing across the
    // lake. At 350 m a .13 m near plane quantises 24-bit depth in ~6 cm
    // steps. Narrow fields with a distant subject have room to push it
    // out. Walking is capped at 40 degrees and keeps the normal clearance.
    const zoom=T.MathUtils.smoothstep(31-camera.fov,0,19)*T.MathUtils.smoothstep(dist,70,240)
    camera.near=T.MathUtils.clamp(Math.min(camera.position.y*(.039+1.72*zoom),dist*.037),.13,34)
    camera.far=Math.max(4700,dist+3300)
    camera.updateMatrixWorld()
    camera.updateProjectionMatrix()
    const moved=this.lastPose.elements.some((value,i)=>Math.abs(value-camera.matrixWorld.elements[i])>1e-7)||
      Math.abs(camera.projectionMatrix.elements[5]-this.lastProject.elements[5])>1e-6||
      Math.abs(camera.projectionMatrix.elements[8]-this.lastProject.elements[8])>1e-6||
      Math.abs(camera.projectionMatrix.elements[9]-this.lastProject.elements[9])>1e-6
    if(moved&&this.frames>0)this.lastActive=t
    // The same camera, layers and controls as a live gesture. Allow more
    // pixels for the initial view. Movement immediately takes priority.
    const opening=this.frames===0&&!!this.stagedStart
    const active=opening||this.frames>0&&(moved||t-this.lastActive<.26&&this.lastActive>0)
    const movingFrame=active&&moved&&!force
    if(this.adaptive)this.drawnQuality=this.adaptive.before(active,movingFrame,this.resolution)
    else if(active){
      // draw scale multiplies the resting pixel ratio, including on HiDPI
      const ratio=this.restRatio
      const motionLimit=this.quality==='low'?135000:this.quality==='high'?246000:175000
      const limit=opening?536000:motionLimit
      this.drawnQuality=Math.min(opening?1:.82,Math.sqrt(limit/(innerWidth*innerHeight))/ratio)
    }
    if(this.idleFence)this.checkIdle(t,active)
    // Let the compositor present the first campus before expensive mirrors.
    if(!active&&this.frames===1&&this.presentedFast&&!force&&(this.idleFence||t-this.lastIdle<.28))return false
    if(this.startup){
      if(!active&&!this.dirty&&!force){
        if(!this.startup.step())return false
        this.linked=true
      }
      this.startup.dispose()
      this.startup=undefined
      this.dirty=true
    }
    let refresh=false
    if(this.refinement?.active){
      if(active||this.dirty||force)this.refinement.cancel()
      else {
        if(!this.refinement.step(this.scene,camera,()=>{
          if(this.resolution!==1||this.resizePending)this.resizeBuffer(1)
        },()=>this.animateVisitors(t)))return false
        this.fullAt=this.actorAt=this.lastIdle=t
        // The backdrop and the first pose are now submitted together.
        // Avoid enqueuing a second pose until the driver finishes the first.
        // A gesture drops the fence as for ordinary live updates.
        if(this.refinement.reusable)this.waitForDisplay(true)
        this.completeFrame()
        return true
      }
    }
    // A stationary, fully drawn view has exact pixel-to-pixel depth. A
    // gesture, changed setting, tile arrival or photo invalidates it before
    // any additional actor update can be submitted.
    if(this.refinement?.reusable){
      if(active||force||this.dirty||this.resizePending||this.pending||!this.populated||
        !this.lastProject.equals(camera.projectionMatrix)){
        this.refinement.reusable=false
        if(!active)this.dirty=true
      }else if(t-this.fullAt>=5){
        if(this.idleFence)return false
        refresh=this.dirty=true
        this.refinement.reusable=false
      }else{
        if(this.idleFence||t-this.actorAt<1/12-.002)return false
        this.renderer.info.reset()
        this.animateVisitors(t)
        this.waitForDisplay(true)
        return true
      }
    }
    if(this.software&&this.moving&&!active){
      if(!this.preparingUntil){
        this.motionDetail(false)
        this.prepare(t)
        this.preparingUntil=t+.38
      }
      if(this.pending&&t<this.preparingUntil)return false
    }
    this.preparingUntil=0
    const refine=this.software&&this.frames>0&&!active&&this.quality!=='high'
    const scale=active?this.drawnQuality:refine?this.resolution:1
    if(!refine&&(this.resizePending||Math.abs(this.resolution-scale)>.05||!active&&this.resolution!==1))
      this.resizeBuffer(scale)
    const wasMoving=this.moving
    this.moving=active
    if(wasMoving&&!active){this.water.changed();this.dirty=true}
    const fps=this.software?(this.weather==='rain'?3:.6):this.weather==='rain'?32:this.quality==='high'?28:this.quality==='medium'?20:13
    const since=t-(this.software&&!active?this.lastIdle:this.lastRender)
    if(!this.dirty&&!force&&!moved&&(this.idleFence||since<1/fps-.002))return false
    this.motionDetail(active&&this.software)
    this.cameraFrustum.setFromProjectionMatrix(this.clipMatrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    this.displayPictures()
    if(!this.fast)this.detail(t)
    const ratio=this.restRatio
    const h=refine?Math.floor((this.canvas.clientHeight||innerHeight)*ratio):this.canvas.height
    let samples:SampleCoverage|undefined
    if(this.fast){
      // A high arrival uses the single-sample target alone. Walk-ins and
      // close views can also use the buffers from a different mirror camera.
      const mirrorArrival=opening&&(this.stagedStart!=='aerial'||camera.position.y<48)
      samples=mirrorArrival||this.renderer.shadowMap.needsUpdate?undefined:(this.coverage??=new SampleCoverage()).prepare(
        this.clipMatrix,this.canvas.width,this.canvas.height,camera.projectionMatrix.elements[5])
      samples=this.distant?.select(camera,this.cameraFrustum,h,samples)
      this.surfaces?.select(this.cameraFrustum,samples)
    }
    if(this.software)this.details.cull(camera,this.cameraFrustum,h,this.fast)
    this.skyline?.tick(this.cameraFrustum,this.fast,this.mat)
    // Compiling additional materials while the arrival view stays on
    // screen is not a step forward for a cyclist or a walker.
    if(!(this.frames===1&&this.presentedFast&&!active&&!moved))
      this.clock+=Math.min(.18,Math.max(0,t-this.lastRender))
    // Waving leaves and ripples must advance from the last campus draw,
    // without jumping several seconds when just the walkers were animated.
    this.env.clock.value+=Math.min(.18,Math.max(0,t-this.stageAt))
    this.stageAt=this.actorAt=t
    this.lastPose.copy(camera.matrixWorld)
    this.lastProject.copy(camera.projectionMatrix)
    this.lastRender=t
    this.atmosphere.tick(camera,focus,dist,this.quality,this.fast)
    this.grove.tick(camera,this.quality,this.fast,()=>this.changed(),this.cameraFrustum)
    this.shorePlants.update(camera,this.cameraFrustum,this.grove.root.visible,this.fast)
    this.mat.roots.update(camera.position,!this.fast||this.details.groundCover.visible)
    this.furniture.tick(camera,this.cameraFrustum,this.quality,this.fast)
    this.lights.tick(h,this.fast)
    this.fountain.tick(camera,h,this.quality,this.fast,this.cameraFrustum)
    if(this.populated)this.visitors.tick(camera,this.clock,this.quality,this.fast)
    const shared=this.fast||this.quality==='low'?undefined:this.mirrors
    shared?.prepare(this.scene)
    if(refine&&!this.linked){
      const level=this.water.preparePrograms(camera,this.quality,this.cameraFrustum)
      const y=camera.position.y
      const wet=this.weather==='rain'&&this.quality!=='low'&&y<=70&&y>=.32
      this.startup=new Startup(this.renderer,this.scene,camera,level,wet,this.water.mesh,!!shared,this.stationary)
      if(this.presentedFast&&this.surfaces){
        const adjacent=this.motion.nearbyGround(this.surfaces.group,camera,this.renderer,dist,this.landmarks)
        this.startup.preparePan(this.water.motionMesh(this.quality),this.furniture.motionMesh,
          this.atmosphere.motionSky(),adjacent,this.skyline?.mesh)
      }
      this.dirty=false
      return false
    }
    this.renderer.info.reset()
    if(projectTrees(this.weather))this.mat.crowns.draw(this.renderer,camera,this.env.sun.value)
    if(this.populated)this.visitors.drawShade(this.renderer,camera)
    this.mat.wet.update(this.renderer,this.scene,camera,t,this.quality,this.weather==='rain',moved,this.fast,shared)
    this.mat.wet.drawPeople(this.renderer,camera,this.populated&&this.weather==='rain'?this.visitors.reflection:undefined)
    this.water.update(this.renderer,this.scene,camera,t,this.quality,moved,this.cameraFrustum,this.fast,opening&&this.stagedStart,shared)
    this.mat.research?.mirror.update(this.renderer,this.scene,camera,this.cameraFrustum,this.quality,this.fast,this.grove.region.value,shared,active?t:undefined)
    // A first-person arrival can render one real reflection even in fast
    // mode. Its view differs from the main camera, so trim only afterwards.
    if(this.fast)this.clipping?.select(this.cameraFrustum,samples)
    const live=this.software&&!active&&this.quality!=='high'&&this.populated&&
      this.visitors.nearby&&this.weather!=='rain'&&!this.pending
    if(refine){
      const w=Math.floor((this.canvas.clientWidth||innerWidth)*ratio)
      this.refinement??=new Refinement(this.renderer)
      this.refinement.begin(this.scene,camera,w,h,live?this.visitors.root:undefined,refresh)
      this.dirty=false
      return false
    }
    if(this.fast)(this.target??=new MotionTarget()).draw(this.renderer,this.scene,camera,
      opening&&this.atmosphere.shadowView(dist,this.quality)?this.atmosphere.sun:undefined)
    else if(!this.frames&&live){
      this.refinement??=new Refinement(this.renderer)
      this.refinement.first(this.scene,camera,this.canvas.width,this.canvas.height,this.visitors.root)
    }else this.renderer.render(this.scene,camera)
    if(movingFrame)this.adaptive?.submitted(t)
    if(this.software&&(!active||opening))this.waitForDisplay()
    this.completeFrame()
    return true
  }
  private waitForDisplay(actor=false){
    const t=performance.now()*.001
    this.checkIdle(t,true)
    const gl=this.renderer.getContext() as WebGL2RenderingContext
    this.actorFence=actor
    this.idleFence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
    this.lastIdle=t
  }
  // Read counters at presentation. A new, unfinished pass may already
  // have reset renderer.info by the time a browser probe reads stats().
  private completeFrame(){
    if(!this.fast)this.linked=true
    this.presentedFast=this.fast
    this.presentedSeason=this.season
    this.presentedWeather=this.weather
    this.lastSkyline=this.skyline?.mesh.visible?this.skyline.mesh.geometry.drawRange.count/3:0
    this.lastDraws=this.renderer.info.render.calls
    this.lastTriangles=this.renderer.info.render.triangles
    this.dirty=false
    this.frames++
    const air=this.atmosphere
    if(air.fieldState==='idle'&&air.clearSummer){
      // Allow the synchronous presentation and its timing marker to
      // finish before issuing this optional request.
      void Promise.resolve().then(()=>air.addClouds()).then(()=>{
        if(!air.clearSummer||air.fieldState!=='ready')return
        this.water.discard()
        this.changed()
      })
    }
  }
  stats(){
    const info=this.renderer.info
    return {quality:this.quality,visitors:this.showVisitors,software:this.software,sunPatches:this.visitors.sunPatches,scale:this.resolution,weather:this.weather,frames:this.frames,
      doorPasses:this.mat?.research?.mirror.passes,doorBuffer:this.mat?.research?.mirror.size,
      peopleFrames:this.peopleFrames,peopleActive:!!this.refinement?.reusable,
      season:this.season,presentedSeason:this.presentedSeason,presentedWeather:this.presentedWeather,draws:this.lastDraws,triangles:this.lastTriangles,
      wetMotion:this.mat?.wet.movingSize,wetMovingPasses:this.mat?.wet.movingPasses,
      wetReflection:this.mat?.wet.size,wetPasses:this.mat?.wet.passes,wetAllocated:this.mat?.wet.allocated,
      crownMask:!!this.mat?.crowns.active,crownUpdates:this.mat?.crowns.revisions??0,
      district:!!this.mat?.district.field.value,streetLight:!!this.mat?.district.streets.map.value,
      furniture:this.furniture.count,nearTrees:this.grove.count,plazaLeaves:this.grove.plazaLeaves,lakeTrees:this.details.lakeState,geometry:info.memory.geometries,textures:info.memory.textures,
      cloudField:this.atmosphere?.fieldState,skyline:this.lastSkyline,fast:this.settling,detail:this.landmarks.filter(o=>o.detail).map(o=>o.id),active:Array.from(this.tiles).filter(([,v])=>v.root).map(([k])=>k),
      // A menu click or incoming tile may invalidate the last frame
      // between animation callbacks, before the next pass has even begun.
      updatingPeople:!!this.idleFence&&this.actorFence,
      drawing:this.dirty||!!this.idleFence&&!this.actorFence||!!this.startup||!!this.refinement?.active,loading:this.pending+Number(this.preparingUntil>0),
      camera:this.camera.position.toArray(),width:this.canvas.width,height:this.canvas.height}
  }
}
