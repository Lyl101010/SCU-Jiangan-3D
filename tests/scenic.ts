import assert from 'node:assert/strict'
import { PerspectiveCamera,Vector3 } from 'three'
import {lakeLevel} from '../src/core/elevation'
import {shiftLens} from '../src/core/lens'
import { hallFrame,returnWall,panel } from '../src/model/auditoriumPlan'
import { bridgeHeight } from '../src/model/axial'
import {islandProfile} from '../src/model/plazaIsland'
import { views,frameView } from '../src/core/views'
import { scenes,sceneSettings,scenicFrame,scenicSearch,stagedPhoto,station } from '../src/navigation/scenic'
import {skies,type Campus} from '../src/core/types'
import {directory,search} from '../src/navigation/directory'
import type { Ground } from '../src/navigation/ground'

function checkHallLake(v:typeof views[string],ratio:number){
  const camera=new PerspectiveCamera(v.fov,ratio,.1,450)
  camera.position.fromArray(v.eye)
  camera.lookAt(...v.aim)
  camera.updateMatrixWorld(true)
  // Include the short windowed wall around the corner. Its reflection
  // used to go underneath the compass on narrow screens. Reserve 64px
  // at 320 CSS pixels and keep both subjects above the bottom toolbar.
  const {a,b,top,lip}=panel
  const {outer,head,face,side}=returnWall
  for(const [u,h,z] of [[a,top,lip],[b,top,lip],[outer,head,face],[outer,head,side]]){
    for(const y of [h,2*lakeLevel-h]){
      const ndc=new Vector3(...hallFrame.p(u,y,z)).project(camera)
      const right=ratio<1.1?.60:.977
      assert.ok(ndc.x>-.977&&ndc.x<right&&Math.abs(ndc.y)<.668,'Water auditorium framing '+[ratio,u,y,ndc.x,ndc.y])
    }
  }
}

// Envelope corners of the bilingual signs, the slope lettering and
// the courtyard steps. Camera roll matters on the two photo lenses.
const artDetails:Record<string,number[][]>={
  artGallery:[[-582.66,7.66,178.07],[-574.78,6.99,178.07],[-582.66,6.84,178.07]],
  artPassage:[[-541.89,6.61,191.1],[-541.89,5.4,202.56],[-541.89,4.52,202.45],
    [-541.89,4.15,185.02],[-541.89,.119,189.05],[-541.89,8.4,189.05]],
  artSlope:[[-535.34,4,234.46],[-521.55,7.6,225.2],[-519,8.45,215.745],[-520,.2,247.2],[-536,.2,247.2]],
  artStairPhoto:[[-573.57,.175,131.45],[-569.61,.175,131.45],[-573.57,4.255,121.32],[-569,5.31,121.32]]
}
function artFrames(){
  for(const [name,points] of Object.entries(artDetails)){
    for(const ratio of [.32,.38,390/844,.53,.73,.94,1.09,1.1,1.27,1.5,1.6,2.16]){
      const v=scenicFrame(name,ratio)??views[name]
      const c=new PerspectiveCamera(v.fov,ratio,.1,300)
      c.position.fromArray(v.eye)
      c.lookAt(...v.aim)
      c.rotateZ((v.roll??0)*Math.PI/180)
      shiftLens(c,v.shift)
      c.updateMatrixWorld()
      for(const pt of points){
        const p=new Vector3().fromArray(pt).project(c)
        if(name==='artGallery')assert.ok(p.y<(ratio>=1.1?.56:.60),'Gallery name under header '+[ratio,p.y])
        assert.ok(Math.abs(p.x)<.93&&Math.abs(p.y)<.97&&Math.abs(p.z)<1,
          'Art scene crop '+[name,ratio,p.x,p.y,p.z])
      }
    }
  }
}
const artStarts:Record<string,number>={artGallery:26,artPassage:30,artSlope:34,artStairPhoto:18}

function plazaStarts(ground:Ground,data:Campus){
  const island=islandProfile(data)!
  for(const [name,landing] of [['library','library'],['plazaRing','plazaAxis']]){
    const s=station(ground,landing,views[landing])
    assert(s,'Missing walk start '+landing)
    const {point:[x,z],look:[u,w]}=s
    const length=Math.hypot(u-x,w-z),dx=(u-x)/length,dz=(w-z)/length
    const floor=ground.at(x,z)
    assert.equal(floor,.07,name+' start on plaza paving')
    for(let d=0;d<=60;d+=.5)for(const offset of [-1.5,-.75,0,.75,1.5]){
      const a=x+dx*d-dz*offset,b=z+dz*d+dx*offset
      assert.notEqual(ground.at(a,b),null,name+' blocked approach '+[a,b])
    }
    const [mx,mz]=ground.move([x,z],60*dx,60*dz,floor)
    assert(Math.hypot(mx-x-60*dx,mz-z-60*dz)<.05,name+' first 60 metres')
    for(const ratio of [.32,.38,.46,.94,1.099,1.1,1.33,1.6,2.16]){
      const v=frameView(name,ratio)??views[name]
      const a=v.aim[0]-v.eye[0],b=v.aim[2]-v.eye[2]
      assert((dx*a+dz*b)/Math.hypot(a,b)>Math.cos(.15*Math.PI/180),'Walk bearing '+name)
      const camera=new PerspectiveCamera(v.fov,ratio,.1,1000)
      camera.position.fromArray(v.eye)
      camera.lookAt(...v.aim)
      camera.updateMatrixWorld()
      const expectVisible=(x:number,y:number,z:number)=>{
        const p=new Vector3(x,y,z).project(camera)
        assert(Math.abs(p.x)<.93&&Math.abs(p.y)<.74&&Math.abs(p.z)<1,
          'Plaza crop '+[name,ratio,p.x,p.y])
      }
      if(name==='library'){
        // Lintel at the midpoint of the library entrance wall.
        expectVisible(-107.5,8.48,88.225)
      }else for(let i=0;i<72;i++){
        const t=i*Math.PI/36
        expectVisible(island.x+43*Math.cos(t),.075,island.z+43*Math.sin(t))
      }
    }
  }
}

function researchCourt(data:Campus,ground:Ground){
  const tower=data.buildings.find(b=>b.id==='e-nw-research')!
  const walk=views.researchDoorWalk
  const corners=tower.plan[0].flatMap(([x,z])=>[0,tower.height+.25].map(y=>new Vector3(x,y,z)))
  corners.push(new Vector3(-842.9,0,-391.9))
  let projections=0
  for(const [w,h] of [[320,568],[320,940],[375,667],[390,844],[411,915],[700,910],[768,768],
    [568,320],[844,390],[960,600],[1152,756],[1366,768],[1440,900],[1920,1080]]){
    const dock=h<=560?21:28
    const v=scenicFrame('researchCourt',w/h,h,dock)!
    assert.deepEqual(v.eye,views.researchCourt.eye)
    const cam=new PerspectiveCamera(v.fov,w/h,.1,900)
    cam.position.fromArray(v.eye)
    cam.lookAt(...v.aim)
    shiftLens(cam,v.shift)
    cam.updateMatrixWorld(true)
    for(const mark of corners){
      const q=mark.clone().project(cam)
      const x=w*(1+q.x)/2,y=h*(1-q.y)/2
      assert.ok(x>w*.074&&x<w-59&&y>=(h<=560?60:83)&&y<=h-dock-(h<=560?123:129),
        JSON.stringify({w,h,x,y}))
      projections++
    }
    const stop=station(ground,'researchCourt',v)
    assert.deepEqual(stop?.point,[walk.eye[0],walk.eye[2]])
    assert.deepEqual(stop?.look,[walk.aim[0],walk.aim[2]])
  }
  const [x,,z]=walk.eye,dx=walk.aim[0]-x,dz=walk.aim[2]-z,len=Math.hypot(dx,dz)
  const end=ground.move([x,z],dx*13.47/len,dz*13.47/len)
  const d=Math.hypot(end[0]-x,end[1]-z)
  // Approach the left door. End one player radius short of the
  // handles, with a clear path past the centre pier.
  assert.ok(d>13.42&&d<13.49)
  const [a,b]=tower.plan[0],length=Math.hypot(b[0]-a[0],b[1]-a[1])
  const along=(p:number[])=>((b[0]-a[0])*(p[0]-a[0])+(b[1]-a[1])*(p[1]-a[1]))/length-23.55
  const out=(-(b[1]-a[1])*(end[0]-a[0])+(b[0]-a[0])*(end[1]-a[1]))/length
  assert.ok(Math.abs(out-.615)<.003&&Math.abs(along(end)+1.37)<.02)
  for(let i=0;i<=64;i++){
    const r=d*i/64
    const p=ground.move([x,z],r*dx/len,r*dz/len)
    assert.ok(Math.abs(Math.hypot(p[0]-x,p[1]-z)-r)<.003)
    if(r>=11.86)assert.ok(along(p)<-1.18)
  }
  // Continuing diagonally must slide along the glass, not through it.
  const slide=ground.move([x,z],dx*1.3,dz*1.3)
  const normal=(-(b[1]-a[1])*(slide[0]-a[0])+(b[0]-a[0])*(slide[1]-a[1]))/length
  assert.ok(Math.abs(normal-out)<.003&&along(slide)<along(end)-.41)
  assert.equal(ground.at(...end),.56)
  console.log('Research court tower and stair projections',projections,'walk to glass',d.toFixed(3))
}

export function checkScenic(ground:Ground,data:Campus){
  researchCourt(data,ground)
  plazaStarts(ground,data)
  artFrames()
  assert.equal(new Set(scenes.map(s=>s.id)).size,scenes.length)
  const from=(q:string)=>sceneSettings(new URLSearchParams(q))
  for(const key of skies)assert.equal(from('weather='+key).weather,key)
  assert.equal(from('weather=bad').weather,'sunny')
  const avenue=scenes.findIndex(s=>s.id==='wingAutumn')
  assert.equal(scenes[avenue-1]?.id,'qiming')
  assert.equal(from('scene=wingAutumn').season,'autumn')
  assert.equal(from('scene=wingAutumn&mode=walk').scene?.id,'wingAutumn')
  const east=from('scene=eastLane&mode=walk')
  assert.equal(east.scene?.landing,'eastApproach')
  assert.equal(east.weather,'overcast')
  assert.equal(east.season,'summer')
  const index=scenes.indexOf(east.scene!)
  assert.equal(scenes[index-1]?.id,'eastPorch')
  assert.equal(scenes[index+1]?.id,'westLane')
  assert.equal(from('scene=east').preset,'east')
  assert.equal(from('scene=east&place=east').preset,'')
  assert.equal(from('scene=eastLane&shot=east').preset,'east')
  assert.equal(from('scene=eastLane&mode=tour').preset,'')
  const shared=from('scene=eastLane&mode=walk&weather=rain&season=autumn')
  assert.equal(shared.preset,'eastLane')
  assert.equal(shared.weather,'rain')
  assert.equal(shared.season,'autumn')
  const places=directory(data)
  let opened=''
  const searchable=[...places,...scenicSearch(s=>{opened=s.id})]
  assert.equal(search(searchable,'东园')[3]?.name,'东园街景')
  for(const key of ['东园街景','东园四五舍','东园四舍与五舍','东园宿舍通道','eastLane','EAST LANE']){
    opened=''
    const item=search(searchable,key)[0]
    assert(item&&'open' in item)
    item.open()
    assert.equal(opened,'eastLane')
    assert.equal(search(places,key).length,0,'View leaked into map search')
  }
  for(const key of ['四舍','五舍','东园四舍','东园五舍','东园4舍','东园5舍','东园一舍','东门牌坊','西园六舍','一教']){
    const original=search(places,key)[0]
    assert(original)
    assert.equal(search(searchable,key)[0],original,key+' building search')
  }
  for(const [q,id] of [['网安学院正门','researchCourt'],['网安学院远景','researchCourt'],['图书馆正门','library'],['图书馆正面','library'],['环岛','plazaRing'],['知识广场环岛','plazaRing'],
    ['启明楼倒影','hallLake'],['长桥望一教','hallLake'],['水上报告厅倒影','hallLake']]){
    const item=search(searchable,q)[0]
    assert(item&&'open' in item)
    opened=''
    item.open()
    assert.equal(opened,id)
    assert.equal(search(places,q).length,0,'Scenic search should leave the map alone')
  }
  for(const key of ['图书馆','江安图书馆','广场','知识广场','图书馆广场','网安学院','网络空间安全学院','多学科交叉研究创新大楼']){
    assert.equal(search(searchable,key)[0],search(places,key)[0],key+' location search')
  }
  for(const s of scenes.filter(s=>Object.hasOwn(artStarts,s.id))){
    for(const q of [s.id,s.title,...s.aliases??[]]){
      const item=search(searchable,q)[0]
      assert(item&&'open' in item,q)
      opened=''
      item.open()
      assert.equal(opened,s.id,q)
      assert.equal(search(places,q).length,0,'Scenery in campus directory '+q)
    }
  }
  for(const q of ['翰雅楼','艺术学院']){
    const building=search(places,q)[0]
    assert.equal(building.name,'翰雅楼')
    assert.equal(search(searchable,q)[0],building)
  }
  const blocked={at:()=>null} as unknown as Ground
  assert.equal(station(blocked,'eastLane',views.eastLane),undefined,'Cannot share a blocked walk')
  assert.equal(station(ground,'eastApproach',views.eastApproach)?.scene,undefined,'No scene for a raw shot')
  for(const [name,landing] of [['library','library'],['plazaRing','plazaAxis']]){
    assert.equal(from('scene='+name+'&mode=walk').scene?.landing,landing)
  }
  const west=from('scene=westLane&mode=walk')
  assert.equal(west.scene?.landing,'westWalk')
  assert.equal(west.weather,'overcast')
  const summer=from('scene=lakeSummer&mode=walk')
  assert.equal(summer.scene?.landing,'lakeBend')
  assert.equal(summer.weather,'afternoon')
  assert.equal(summer.season,'summer')
  for(const season of ['summer','autumn'] as const)for(const weather of skies){
    const active=[...Object.keys(views),undefined]
      .filter(id=>stagedPhoto(id,season,weather))
    const expected=season==='autumn'?[]:weather==='afternoon'?['lakeSummer']:
      weather==='night'?['bridgePhoto']:
      weather==='sunny'?['artGallery','library']:
      weather==='overcast'?['artPassage']:[]
    assert.deepEqual(active.sort(),expected)
  }
  let n=0
  for(const s of scenes){
    assert.match(s.id,/^[a-z][A-Za-z0-9]+$/)
    assert.ok(s.title.length>0&&s.title.length<=7)
    assert.ok(Object.hasOwn(views,s.id))
    assert.ok(skies.includes(s.weather))
    assert.ok(['summer','autumn'].includes(s.season))
    const start=from('scene='+s.id)
    assert.equal(start.scene,s)
    assert.equal(start.season,s.season)
    assert.equal(start.weather,s.weather)
    const reset=from('scene='+s.id+'&weather=sunny&season=summer')
    assert.equal(reset.weather,'sunny')
    assert.equal(reset.season,'summer')
    for(const ratio of [.38,.46,.94,1.1,1.6,2.16]){
      const v=scenicFrame(s.id,ratio)??frameView(s.id,ratio)??views[s.id]
      if(s.id==='hallLake'){
        assert.ok(v.eye[1]>=1.44,'Bridge side image must use the visitor floor')
        checkHallLake(v,ratio)
      }
      if(s.id==='eastLane'){
        assert.deepEqual(v.eye,views.eastLane.eye)
        if(ratio>=1.1)assert.deepEqual(v,views.eastLane)
        else{
          // Project the inner corners at the far end of the lane. Leave
          // room at top and bottom for the phone controls and title.
          const camera=new PerspectiveCamera(v.fov,ratio,.1,300)
          camera.position.fromArray(v.eye)
          camera.lookAt(...v.aim)
          camera.updateMatrixWorld()
          for(const [id,corner,side] of [['w923118807',4,-1],['w923118700',3,1]] as const){
            const tower=data.buildings.find(b=>b.id===id)!
            const [x,z]=tower.plan[0][corner]
            for(const h of [0,tower.height]){
              const p=new Vector3(x,h,z).project(camera)
              assert(p.x*side>.20&&p.x*side<.67&&p.y>-.38&&p.y<.77&&p.z<1,
                'East courtyard crop '+[ratio,x,z,h,p.x,p.y])
            }
          }
        }
      }
      if(s.id==='wingAutumn'){
        assert.deepEqual(v.eye,views.wingAutumn.eye)
        assert.deepEqual(v.aim,views.wingAutumn.aim)
        // From the unchanged station the two bridge heads must fit
        // even on narrow screens. Keep at least 560 px of the reference.
        const span=2*3559.794*ratio*Math.tan(v.fov!*Math.PI/360)
        assert.ok(span>560&&span<1670,'unintended crop width '+span)
      }
      if(s.id==='westLane'){
        assert.deepEqual(v.eye,views.westLane.eye)
        assert.deepEqual(v.aim,views.westLane.aim)
        // Safe width on a narrow display. Keep the aisle between the
        // two wings and the first planter, using 1080x810 photo pixels.
        const half=405*ratio*Math.tan(v.fov!*Math.PI/360)/Math.tan(views.westLane.fov!*Math.PI/360)
        const mid=540-2*half*(v.shift?.[0]??0)
        assert(mid-half<398&&mid+half>817,'West courtyard crop '+ratio)
      }
      const stop=station(ground,s.id,v)
      assert.ok(stop,'Cannot walk from '+s.id+' '+ratio)
      assert.equal(stop.scene,s)
      const {point:[x,z],look:[u,w],pitch}=stop
      assert.ok(Number.isFinite(pitch)&&Math.abs(pitch)<=.48)
      const actual=s.landing?views[s.landing]:v
      assert.deepEqual([x,z],[actual.eye[0],actual.eye[2]])
      assert.deepEqual([u,w],[actual.aim[0],actual.aim[2]])
      const f=ground.at(x,z)
      assert.ok(f!==null)
      const len=Math.hypot(u-x,w-z)
      if(s.id==='eastLane'){
        assert.deepEqual([x,z],[244.8213,-510.8327])
        assert.equal(f,.045)
        assert(Math.abs(Math.atan2(u-x,z-w)+.710062)<.00001)
        assert(Math.abs(pitch-.019907)<.00001)
        // Both edges of a two-metre walking strip, through the entrance
        // crossing, between the beds, and past the opposite building ends.
        for(const side of [-1,0,1])for(let i=0;i<=60;i++){
          const a=x+((u-x)*i-(w-z)*side)/len,b=z+((w-z)*i+(u-x)*side)/len
          const y=ground.at(a,b)
          assert(y!==null&&y>=.045&&y<=.056,'East court walking strip '+[a,b,y])
        }
      }
      if(s.landing==='libraryStep'||s.landing==='bridgeWalk'||s.landing==='hallBridgeWalk'){
        assert.equal(bridgeHeight(x,z),f,'Bridge walk hint must match the actual deck')
      }
      if(s.id==='hallLake'){
        assert.equal(f,.18)
        for(const lane of [-.65,0,.65])for(let i=0;i<=48;i++){
          const a=x+((u-x)*i/6-(w-z)*lane)/len,b=z+((w-z)*i/6+(u-x)*lane)/len
          assert.equal(ground.at(a,b),.18,'Deck must remain open '+[lane,i])
        }
      }
      // Two existing shoreline views look directly toward the lake and waterway.
      const metres=s.id==='libraryNorth'?2:s.id==='canalWalk'?4:s.id==='wingAutumn'?65:s.id==='westLane'?72:s.id==='eastLane'?60:artStarts[s.id]??6
      const dx=metres*(u-x)/len,dz=metres*(w-z)/len
      const [a,b]=ground.move([x,z],dx,dz,f)
      assert.ok(Math.hypot(a-x-dx,b-z-dz)<.05,'First '+metres+' metres '+s.id+' '+ratio)
      n++
    }
  }
  for(const key of ['__proto__','toString','missing','libraryNorth&mode=tour','libraryNorth&place=long','libraryNorth&shot=overview']){
    const invalid=from('scene='+key)
    assert.equal(invalid.scene,undefined)
    assert.equal(invalid.season,'summer')
  }
  assert.equal(station(ground,'home',views.home),undefined)
  assert.equal(station(ground,'',views.libraryMirror),undefined,'Water is unavailable')
  assert.ok(station(ground,'libraryStepUp',views.libraryStepUp))
  for(const ratio of [.32,.37,.42,390/844,.55,.64,.75,1.099])
    checkHallLake(frameView('hallLake',ratio)!,ratio)
  console.log('Scenic',scenes.length,'views,',n,'walking starts and facing directions')
}
