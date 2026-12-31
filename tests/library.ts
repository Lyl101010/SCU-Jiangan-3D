import {strict as assert} from 'node:assert'
import * as T from 'three'
import type {Building, Campus, Vec} from '../src/core/types'
import {summerLibrary} from './lakeSummer'
import {libraryLipCheck} from './libraryLip'
import {libraryPiersCheck} from './libraryPiers'
import {libraryCoversCheck} from './libraryCovers'
import frontBars from '../data/library-front-bars.json'
import westGarden from '../data/library-arc.json'
import type {Ground} from '../src/navigation/ground'
import {rimSections} from '../src/model/libraryRim'
import frontRim from '../data/library-rim-study.json'
import northStudy from '../data/library-north-study.json'
import backShape from '../data/library-back.json'
import backPhoto from '../data/library-back-study.json'
import {eastRows} from '../src/model/libraryEast'
import eastStudy from '../data/library-east-study.json'
import westStudy from '../data/library-west-study.json'
import {homeView,views} from '../src/core/views'
import {aerialAnchors} from '../src/ui/anchors'
import {libraryCrop} from './libraryPortrait'
import {frame} from '../src/model/api'
import {layStrip,layStripJoints,stripPitch,stripWidth,stripTiles} from '../src/model/plazaStrips'
import {gradeShoulder,islandProfile,islandShoulder} from '../src/model/plazaIsland'
import {signedArea,inside,insideRing,nearSegment,Triangles} from '../src/core/geometry'
import {knowledgePlaza} from '../src/model/plaza'
import {Batch,release} from '../src/model/batch'
import {library,librarySteps,libraryLights} from '../src/model/library'
import type {Materials} from '../src/world/materials'

// Reference marks read by eye on SCU's 1024 × 682 exterior photograph.
// No source image is needed to run this test. See docs/LIBRARY.md.
const front=frame([-107.5,88.225],Math.atan2(60.63,62.72))
const ref=views.library
const camera=new T.PerspectiveCamera(ref.fov,1024/682,.1,600)
camera.position.fromArray(ref.eye)
camera.lookAt(...ref.aim)
camera.updateMatrixWorld()
const V=(x:Vec)=>new T.Vector3(...x)

// Read the baked surface vertices, including shared glass edges. Compare
// the same anchors in the two photographs, using independent camera data.
function libraryPhotos(scene:T.Group,detail:boolean){
  const vertices:T.Vector3[]=[]
  for(const child of scene.children){
    if(!(child instanceof T.Mesh))continue
    const pos=child.geometry.attributes.position
    const n=child instanceof T.InstancedMesh?child.count:1
    const world=new T.Matrix4()
    for(let index=0;index<n;index++){
      if(child instanceof T.InstancedMesh){
        child.getMatrixAt(index,world)
        world.premultiply(child.matrixWorld)
      }else world.copy(child.matrixWorld)
      for(let i=0;i<pos.count;i++)
        vertices.push(new T.Vector3().fromBufferAttribute(pos,i).applyMatrix4(world))
    }
  }
  libraryCrop(vertices)
  function point(x:number,y:number,z:number){
    const near=V(front.p(x,y,z))
    let gap=Infinity,best=near
    for(const v of vertices){
      const d=v.distanceToSquared(near)
      if(d<gap){best=v;gap=d}
    }
    assert.ok(gap<.003,'missing library corner '+[x,y,z,Math.sqrt(gap)])
    return best.clone()
  }
  // Front edge of the western overhang at the five unobstructed
  // intervals of the SCU 1702 view. Check both packed LODs.
  const shadeLeft=point(-44.505,5.035,-3.719).project(camera)
  const shadeRight=point(-19.485,5.035,-3.719).project(camera)
  for(const [x,y] of [[273,445],[298,445],[313,446],[328,446],[341,446]]){
    const t=(x/512-1-shadeLeft.x)/(shadeRight.x-shadeLeft.x)
    const row=341*(1-T.MathUtils.lerp(shadeLeft.y,shadeRight.y,t))
    assert.ok(t>0&&t<1&&Math.abs(row-y)<2,'west eave moved at '+x+' to '+row)
  }
  if(detail){
    // Each stone on the front and return has two lower corners. The
    // upper row uses shorter slabs, separately cut at the corner.
    point(-44.16,5.035,-6.61)
    point(-44.16,5.035,-19.42)
    // Stone columns meet both the landing and the underside of the slab.
    for(let i=0;i<5;i++){
      const x=-42.5+i*5.58
      const ring=vertices.filter(v=>{
        const [u,t]=front.local([v.x,v.z])
        return Math.abs(Math.hypot(u-x,t+4.66)-.25)<.002
      })
      for(const h of [1.5,5.035]){
        assert.ok(ring.filter(v=>Math.abs(v.y-h)<.001).length>=10,'column '+i+' at '+h)
      }
    }
    const seams=[0,0,0,0]
    for(const v of vertices){
      const lower=Math.abs(v.y-5.051)<.002
      if(!lower&&Math.abs(v.y-6.0135)>.002)continue
      const [x,z]=front.local([v.x,v.z])
      if(Math.abs(z+3.691)<.002&&x< -19.48)seams[lower?0:1]++
      if(Math.abs(x+44.652)<.002&&z> -19.54)seams[lower?2:3]++
    }
    assert.deepEqual(seams,[32,64,20,40])
  }
  summerLibrary(point)
  libraryCoversCheck(scene,point,detail)
  libraryPiersCheck(scene,point)
  libraryLipCheck(scene,point,detail)
  // Measure the top boundary of the actual panels, excluding fixtures,
  // the lightning rod and the separate square cap. Require the panel
  // vertices in the finished meshes, even at the low detail level.
  const outer=rimSections.flat().map(q=>point(q.x,q.h,q.z))
  const maps=[
    [views.library,frontRim.front,3.26,8.1],
    [views.libraryEast,frontRim.east,4.93,12.5],
    [views.libraryMirror,frontRim.west,2.76,12.8],
    [views.libraryNorth,{size:northStudy.size,top:northStudy.rim},8.87,18.65]
  ] as const
  const scores:string[]=[]
  for(const [view,spec,limit,ceiling] of maps){
    const [w,h]=spec.size
    const cam=new T.PerspectiveCamera(view.fov,w/h,.1,900)
    cam.position.fromArray(view.eye)
    cam.lookAt(...view.aim)
    cam.updateMatrixWorld()
    const line=outer.map(p=>{
      const q=p.clone().project(cam)
      return [(q.x+1)*w/2,(1-q.y)*h/2]
    })
    const error=spec.top.map(([x,y])=>{
      let top=Infinity
      for(let i=1;i<line.length;i++){
        const [x0,y0]=line[i-1],[x1,y1]=line[i]
        const u=(x-x0)/(x1-x0)
        if(u>=0&&u<=1)top=Math.min(top,y0+u*(y1-y0))
      }
      return Math.abs(top-y)
    })
    const mean=error.reduce((s,e)=>s+e,0)/error.length,peak=Math.max(...error)
    scores.push(mean.toFixed(2)+'/'+peak.toFixed(2))
    assert.ok(mean<=limit&&peak<=ceiling,'roof '+scores.join(' '))
  }
  console.log('Rim at 70 points, mean/max px front east west north',scores.join(' '))
  // Reproject the actual top vertices for all four curves in both LODs.
  // Column readings informed the fit. Check the vertical readings apart.
  const survey=(view:typeof views.libraryEast,size:number[])=>{
    const [w,h]=size
    const camera=new T.PerspectiveCamera(view.fov,w/h,.1,850)
    camera.position.fromArray(view.eye)
    camera.lookAt(...view.aim)
    camera.updateMatrixWorld()
    return (xyz:number[])=>{
      const v=point(xyz[0],xyz[1],xyz[2]).project(camera)
      return [(v.x+1)*w/2,(1-v.y)*h/2]
    }
  }
  const north=survey(views.libraryNorth,northStudy.size)
  const eastFace=survey(views.libraryEast,eastStudy.size)
  const difference:number[]=[]
  const profileValues:number[]=[]
  const {upper,lower,middle,right}=backShape
  for(const [strip,cam,px] of [[upper,eastFace,backPhoto.east.upperBars],
      [lower,eastFace,backPhoto.east.lowerBars],[middle,north,northStudy.upperMiddleBars],
      [right,north,northStudy.upperRightBars]] as const){
    assert.equal(strip.length,px.length)
    for(const [i,v] of strip.entries())difference.push(Math.abs(cam(v)[0]-px[i]))
  }
  const peakColumn=Math.max(...difference),column=difference.reduce((s,x)=>s+x,0)/difference.length
  assert.ok(peakColumn<2.38&&column<.53)
  const profile=northStudy.profile
  const tips:Record<keyof typeof profile,number[]>={
    eastPier:[24.81,26.06,-63.71],eastCurve:upper[0],eastBay:upper.at(-1)!,
    eastFold:[middle[0][0],26.075,middle[0][2]],waist:middle[0],middle:middle[14],
    inner:middle[25],backPeak:right[0],backEdge:right.at(-1)!,jamb:[-37.44,27.55,-68.21]
  }
  for(const [name,pixels] of Object.entries(profile)){
    const [x,y]=north(tips[name as keyof typeof tips])
    profileValues.push(Math.hypot(x-pixels[0],y-pixels[1]))
  }
  const corner=Math.max(...profileValues)
  const ys:number[]=[]
  for(const [line,marks] of [[upper,backPhoto.east.high],[lower,backPhoto.east.ledge]] as const){
    const p=line.map(eastFace)
    for(const [x,y] of marks){
      const k=Math.max(1,p.findIndex(v=>v[0]>=x-.1))
      const end=x>=p.at(-1)![0]?p.length-1:k
      const [u,v]=p[end-1],[s,t]=p[end]
      const dx=Math.max(0,Math.min(1,(x-u)/(s-u)))
      ys.push(Math.abs(v+(t-v)*dx-y))
    }
  }
  const [tipX,tipY]=eastFace([7.23,18.82,-81.67])
  const tipError=Math.hypot(tipX-backPhoto.east.tip[0],tipY-backPhoto.east.tip[1])
  console.log('Library back columns',difference.length,column.toFixed(2),peakColumn.toFixed(2),
    'profile max',corner.toFixed(2),'east heights',Math.max(...ys).toFixed(2),'tip',tipError.toFixed(2))
  assert.ok(corner<6.5&&Math.max(...ys)<5.4&&tipError<2.2)
  function centre(x:number,y:number,z:number,w:number){
    return point(x,y,z-w/2).lerp(point(x,y,z+w/2),.5)
  }
  const marks:Record<string,T.Vector3>={
    rod:point(-5.04,39.685,-29.43),post:point(-5.04,37,-29.22),
    front:point(-35.836,26.85,-19.38),vent:centre(-35.93,24.06,-20.24,.91),
    face:point(-28.63,24.62,-19.47),glass:point(-28.63,24.62,-16.591),
    curve0:point(-37.18,25.51,-34.105),curve1:point(-37.18,25.51,-24.218),
    pivot0:point(-37.18,4.69,-34.105),pivot1:point(-37.18,4.69,-24.218),
    cut:point(-35.846,23.31,-36.275),
    near:point(-38.49,19.68,-38.83),low:point(-38.49,1.96,-38.83),lip:point(-35.8,19.68,-37.90),
    far:point(-38.49,22.18,-56.6),base:point(-38.49,1.96,-56.6),
    tower:point(-38.39,27,-63.3),tower_left:point(-38.39,27,-66.42),
    jamb:point(-38.39,0,-63.3),slit:centre(-38.48,25.81,-64.86,1.19),
    join:point(-30.61,27,-59.06)
  }
  for(const [i,spec] of westStudy.sources.entries()){
    const {eye,aim,fov}=views[spec.view]
    const [w,h]=spec.size
    const lens=new T.PerspectiveCamera(fov,w/h,.1,800)
    lens.position.fromArray(eye)
    lens.lookAt(...aim)
    lens.updateMatrixWorld()
    const dist:number[]=[]
    for(const [name,pixels] of Object.entries(westStudy.marks)){
      const click=pixels[i]
      if(!click)continue
      const p=marks[name].clone().project(lens)
      dist.push(Math.hypot((1+p.x)*w/2-click[0],(1-p.y)*h/2-click[1]))
    }
    const mean=dist.reduce((a,b)=>a+b,0)/dist.length,max=Math.max(...dist)
    console.log('Library west',spec.view,dist.length,mean.toFixed(2),max.toFixed(2))
    assert.equal(dist.length,i?13:21)
    assert.ok(mean<(i?3:4.8)&&max<(i?6.5:15))
  }
  // Freeze the camera before changing the walls. Measure baked vertices,
  // including both sides of the staircase slit and the end of the atrium.
  const vp=views.libraryEast,[w,h]=eastStudy.size
  const east=new T.PerspectiveCamera(vp.fov,w/h,.1,600)
  east.position.fromArray(vp.eye)
  east.lookAt(...vp.aim)
  east.updateMatrixWorld()
  const check:Partial<Record<keyof typeof eastStudy.anchors,T.Vector3>>={
    rod:marks.rod,fin:marks.post,frontWall:point(26.15,25.7,-19.3),
    sideSlot:centre(26.26,23.50,-20.54,1.12),slotBase:centre(26.26,2.06,-20.54,1.12),
    monitor1:point(3.26,29.69,-18.97),monitor2:point(3.32,29.30,-30.49),
    body1:point(26.27,23.36,-31.59),body2:point(26.27,23.36,-35.47),
    body3:point(26.27,23.36,-36.29),body4:point(26.27,23.36,-40.15),
    body5:point(26.27,23.36,-40.78),body6:point(26.27,23.36,-44.70),
    body7:point(26.27,23.36,-45.45),
    lowL:point(27.72,20.47,-26.11),lowR:point(27.72,20.47,-41.09),
    rim:point(26.22,27.87,-47.39),highL:point(28.28,29.37,-49.35),
    highR:point(28.28,27.59,-58.48),highSide:point(26.85,27.65,-63.2),
    slotL:point(26.92,26.75,-59.63),slotR:point(26.92,26.75,-62.6)
  }
  const dist=Object.entries(check).map(([key,corner])=>{
    const [x,y]=eastStudy.anchors[key as keyof typeof eastStudy.anchors]
    const q=corner.clone().project(east)
    return Math.hypot((1+q.x)*w/2-x,(1-q.y)*h/2-y)
  })
  const mean=dist.reduce((a,b)=>a+b,0)/dist.length,worst=Math.max(...dist)
  console.log('Library east',dist.length,mean.toFixed(2),worst.toFixed(2),'px')
  assert.ok(dist.length===22&&mean<2.4&&worst<7.5)
  // Sample rays through the gap below the upper screen in the 37484
  // view. The piers remain visible but the background must be occluded.
  const slotRay=new T.Raycaster()
  let shield=0
  for(let x=551;x<=677;x+=7)for(const y of [282,284,286]){
    slotRay.setFromCamera(new T.Vector2(2*x/w-1,1-2*y/h),east)
    slotRay.far=168
    assert.ok(slotRay.intersectObject(scene,true).length,'roof light leak '+[x,y])
    shield++
  }
  assert.equal(shield,57)
  const garden=eastStudy.garden
  const lane=[...libraryLights().filter(p=>p[1]>1).map(V),point(34.51,8.97,-21.97),
    point(43.32,8.97,-21.97),point(43.36,3.47,-22.015),point(57.65,.45,-22.24),
    point(57.76,.086,-22.28),point(57.76,.086,-27.06)]
  const refs=[...garden.lights,...garden.rim,garden.balustrade,garden.tip,...garden.drain]
  assert.equal(lane.length,refs.length)
  const marksLane=refs.map(([x,y],i)=>{
    const q=lane[i].project(east)
    return Math.hypot((1+q.x)*w/2-x,(1-q.y)*h/2-y)
  })
  console.log('Library porch, lamps and paving',marksLane.length,'points',Math.max(...marksLane).toFixed(2),'px')
  assert.ok(Math.max(...marksLane)<3.5)
  const bands:number[]=[]
  for(const upper of [false,true]){
    const marks=upper?eastStudy.highBands:eastStudy.lowBands
    for(const [j,px] of marks.entries()){
      const u=upper?28.293:27.733,v=upper?-49.35:-26.11,s=upper?-58.48:-41.09
      const row=upper?eastRows.high:eastRows.low
      const l=row.base+row.pitch*((upper?4:3)-j)
      const a=point(u,l-.43,v),b=point(u,l+.6,s)
      const line=(1-a.lerp(b,.5).project(east).y)*h/2
      bands.push(Math.abs(line-px))
    }
  }
  console.log('East floor bands',bands.map(x=>+x.toFixed(2)))
  assert.ok(Math.max(...bands)<1.25)
  if(!detail)return
  const errors:number[]=[]
  for(const upper of [false,true]){
    const x=upper?28.332:27.772
    const expected=upper?eastStudy.highBars:eastStudy.lowBars
    const row=upper?354:432.5
    const lines=vertices.filter(v=>Math.abs(v.y-1.98)<.002)
      .map(v=>front.local([v.x,v.z])).filter(([u])=>Math.abs(u-x)<.003)
      .map(q=>q[1]).sort((a,b)=>b-a)
    const unique=lines.filter((v,i)=>!i||lines[i-1]-v>.001)
    assert.equal(unique.length,expected.length*2)
    for(let j=0;j<expected.length;j++){
      const z=(unique[j*2]+unique[j*2+1])/2
      const a=V(front.p(x,1.98,z)).project(east),b=V(front.p(x,29,z)).project(east)
      const u=a.x+(b.x-a.x)*(1-2*row/h-a.y)/(b.y-a.y)
      errors.push(Math.abs((1+u)*w/2-expected[j]))
    }
  }
  const drift=errors.reduce((a,b)=>a+b,0)/errors.length
  console.log('East bay mullions',errors.length,drift.toFixed(2),Math.max(...errors).toFixed(2),'px')
  assert.ok(drift<1.1&&Math.max(...errors)<2.4)
}

export function checkLibraryGarden(data:Campus,ground:Ground){
  const surf=data.areas.filter(a=>a.layer==='path'&&a.id.startsWith('library-')&&a.id!=='library-lane')
  const area=surf.reduce((t,a)=>t+Math.abs(signedArea(a.plan[0]))-
    a.plan.slice(1).reduce((s,r)=>s+Math.abs(signedArea(r)),0),0)
  assert.ok(surf.length===17&&Math.abs(area-498.8)<.15)
  const mapped=data.ways.find(w=>w.id==='w604437740')!.path
  let tested=0
  function walk(line:number[][],local:boolean){
    for(let i=1;i<line.length;i++){
      const [a,b]=line[i-1],[c,d]=line[i]
      const n=Math.ceil(Math.hypot(a-c,b-d)/.16)
      for(let j=0;j<n;j++){
        const u=a+(c-a)*j/n,v=b+(d-b)*j/n
        const [x,z]=local?front.q(u,v):[u,v]
        const y=ground.at(x,z)
        assert.ok(y!==null&&y>=.06&&y<=.1,'library paving '+[x,z,y])
        tested++
      }
    }
  }
  walk(mapped.slice(11,24),false)
  for(const line of westGarden.spokes)walk(line,true)
  // Follow the shallow curve through the measured points. As in the
  // generator, round the corners; a polygonal chord can leave the paving.
  let line=westGarden.inner
  for(let i=0;i<3;i++)line=[line[0],...line.slice(1).flatMap(([c,d],j)=>{
    const [a,b]=line[j]
    return [.25,.75].map(t=>[a+t*(c-a),b+t*(d-b)])
  }),line.at(-1)!]
  walk(line,true)
  const lamps=libraryLights().filter(p=>p[1]===.98)
  assert.equal(lamps.length,6)
  for(const [x,h,z] of lamps){
    assert.ok(surf.some(a=>inside([x,z],a.plan)))
    assert.ok(h===.98&&ground.at(x,z)===null)
    const [u,v]=front.local([x,z])
    for(const d of [-.74,.74])assert.notEqual(ground.at(...front.q(u+d,v)),null)
  }
  console.log('Library garden',tested,'walk,',lamps.length,'posts',area.toFixed(2),'m²')
  const shore=tested
  const walls=data.buildings.find(b=>b.id==='w599647565')!.plan[0]
    .map(p=>front.local(p)).filter(([,v])=>v< -56.5).sort(([x],[u])=>u-x)
  assert.equal(walls.length,9)
  for(let i=1;i<walls.length;i++){
    const [x,z]=walls[i-1],[u,v]=walls[i],w=Math.hypot(u-x,v-z)
    for(let k=0;k<50;k++){
      const d=1.95/w
      const h=ground.at(...front.q(x+(u-x)*k/50-(v-z)*d,z+(v-z)*k/50+(u-x)*d))
      assert.ok(h!==null&&h>.06&&h<.1)
      tested++
    }
  }
  for(const [u,v] of [[-37.86,-67],[-37.58,-67.48],[-37.34,-68.23]])assert.equal(ground.at(...front.q(u,v)),null)
  for(const [u,v] of [[-38.84,-67.14],[-38.63,-68.29]])assert.notEqual(ground.at(...front.q(u,v)),null)
  console.log('Library lake',tested-shore,'paving samples, tower inside/outside')
  const before=tested
  for(const d of [-.28,0,.28]){
    walk([[29.15+d,-23],[29.15+d,-58.6],[27.94+d,-63.25],[26.12+d,-68]],true)
  }
  for(const [u,v] of [[27.60,-38],[28.21,-54],[26.75,-62]])assert.equal(ground.at(...front.q(u,v)),null)
  console.log('East walkway',tested-before,'samples, all three bases block passage')
  const lane=data.areas.filter(a=>a.id==='library-lane')
  assert.equal(lane.length,1)
  const size=Math.abs(signedArea(lane[0].plan[0]))
  assert.ok(Math.abs(size-330.48)<.11)
  for(const [x,,z] of libraryLights().filter(v=>v[1]>1))assert.equal(ground.at(x,z),null)
  for(const [u,v] of [[40,-21.9],[44,-21.94],[51,-22.04],[57.59,-21.77],[32,-20.07],[37,-22.68],[47,-22.88]])
    assert.equal(ground.at(...front.q(u,v)),null)
  const entry=tested
  for(const d of [-1.26,0,1.26]){
    walk([[31.19,-24.73+d],[75.53,-24.73+d]],true)
    const start=front.q(29.3,-24.73+d),end=front.q(77.7,-24.73+d)
    const out=ground.move(start,end[0]-start[0],end[1]-start[1])
    const back=ground.move(out,start[0]-out[0],start[1]-out[1])
    assert.ok(Math.hypot(out[0]-end[0],out[1]-end[1])<.001)
    assert.ok(Math.hypot(back[0]-start[0],back[1]-start[1])<.001)
    for(let j=0;j<=440;j++){
      const q=front.q(29.3+.11*j,-24.73+d)
      const y=ground.at(...q)
      assert.ok(y!==null&&y>=0&&y<=.1)
      if(j>25&&j<416)assert.ok(inside(q,lane[0].plan))
    }
  }
  for(const view of [views.libraryLane,views.libraryLaneBack,views.libraryWing,views.libraryEastPark,
                     views.libraryEastLow,views.libraryEastBay])
    assert.notEqual(ground.at(view.eye[0],view.eye[2]),null)
  console.log('Library side lane',size.toFixed(2),'m²,',tested-entry,'paving, 1323 crossing samples')

}

export function checkLibrary(b:Building){
  const material=new T.MeshBasicMaterial({side:T.DoubleSide})
  for(const detail of [false,true]){
    const batch=new Batch({use:()=>material} as unknown as Materials)
    const titles:{text:string,pos:Vec,w:number,h:number}[]=[]
    batch.sign=(text,pos,w,h)=>{titles.push({text,pos,w,h})}
    const points:{u:number,v:number,y:number,xyz:Vec}[]=[]
    const runs=[new Map<number,Vec>(),new Map<number,Vec>()]
    const open=[0,0,0]
    const panel=batch.quad.bind(batch)
    const courses=[0,0,0,0,0,0,0,0]
    const lakeUV=[0,0,0,0,0,0]
    const openBack:number[][]=[[],[],[]]
    batch.quad=(a,b,c,d,color,surface,uv)=>{
      panel(a,b,c,d,color,surface,uv)
      if(uv&&uv[1]<0){
        const [l,code,r,top]=uv
        const wall=-code-1
        assert.equal(code,top)
        assert.ok(Number.isInteger(wall)&&wall>=0&&wall<lakeUV.length)
        assert.ok(surface==='lit'||surface==='darkGlass'||surface==='glass')
        assert.ok(front.local([a[0],a[2]])[1]< -63.52&&r>l)
        if(surface==='lit'){
          assert.equal(r,l+1)
          assert.equal(l,lakeUV[wall]++)
        }
        if(surface==='glass'&&wall===3){
          const j=Math.round((22.4-d[1])/4.32)
          assert.ok(j>=0&&j<=2&&Math.abs(d[1]+4.32*j-22.4)<.0001)
          assert.ok(Math.abs(V(a).distanceTo(V(d))-1.56)<.0001)
          const centre=V(a).lerp(V(b),.5)
          const view=views.libraryNorth
          const [w,h]=northStudy.size
          const cam=new T.PerspectiveCamera(view.fov,w/h,.1,900)
          cam.position.fromArray(view.eye);cam.lookAt(...view.aim);cam.updateMatrixWorld()
          const pt=centre.project(cam)
          openBack[j].push((1+pt.x)*w/2)
        }
      }else if(uv){
        assert.equal(surface,'stone')
        assert.ok(Math.abs(uv[2]-uv[0]-V(a).distanceTo(V(b)))<.001)
        assert.ok(uv[1]===0&&[1,2,4,6,7].includes(-uv[3]))
        if(uv[3]===-2){
          const [u,v]=front.local([a[0],a[2]])
          const frontFace=Math.abs(u+44.505)<.001&&Math.abs(v+3.719)<.001
          const returnFace=Math.abs(u+44.624)<.001&&Math.abs(v+3.845)<.001
          assert.ok(frontFace||returnFace)
          assert.ok(Math.abs(a[1]-5.035)<.001&&Math.abs(c[1]-6.701)<.001)
        }
        courses[-uv[3]]++
      }
      if(surface!=='glass'&&surface!=='lit')return
      if(a[1]<frontBars.level&&d[1]>frontBars.level&&d[1]-a[1]>3){
        for(const xyz of [a,b]){
          const [x,z]=front.local([xyz[0],xyz[2]])
          if(z> -17.94&&z< -14)runs[x< -3.4?0:1].set(Math.round(x*100),[xyz[0],frontBars.level,xyz[2]])
        }
      }
      // The defined colour is for inclined glass, including the atrium
      // and rear. Restrict the measurements to the two front wings.
      if(color===0x7198ae){
        const [,z]=front.local([d[0],d[2]])
        if(z> -17.91&&z< -14){
          const row=Math.round((d[1]-13.36)/4.75)
          assert.ok(row>=0&&row<3&&Math.abs(d[1]-13.36-4.75*row)<.002)
          const side=V(a).sub(V(d))
          assert.ok(Math.abs(side.length()-1.64)<.001)
          assert.ok(Math.hypot(side.x,side.z)>.15&&Math.hypot(side.x,side.z)<.57)
          open[row]++
        }
      }
      for(const xyz of [a,b,c,d]){
        const [u,v]=front.local([xyz[0],xyz[2]])
        if(v<-14&&v>-19.18&&xyz[1]>7)points.push({u,v,y:xyz[1],xyz})
      }
    }
    library(batch,b,detail)
    assert.deepEqual(lakeUV,[12,15,26,18,3,5])
    for(const [j,[,targets]] of backPhoto.north.openings.entries()){
      assert.equal(openBack[j].length,detail?targets.length:0)
      for(const [k,x] of openBack[j].entries())assert.ok(Math.abs(x-targets[k])<5,'sash column '+[j,k,x])
    }
    assert.deepEqual(courses,detail?Array(8).fill(0):[0,1,2,0,13,0,11,9])
    if(detail){
      const dx:number[]=[]
      for(const [i,bars] of [frontBars.left,frontBars.right].entries()){
        const pos=[...runs[i]].sort(([a],[b])=>a-b)
        assert.equal(pos.length,bars.length)
        for(const [j,target] of bars.entries()){
          if(target===null)continue
          dx.push(Math.abs((1+V(pos[j][1]).project(camera).x)*512-target))
        }
      }
      const mean=dx.reduce((t,x)=>t+x,0)/dx.length,max=Math.max(...dx)
      console.log('Library uprights',dx.length,'mean/max',mean.toFixed(2),max.toFixed(2),'px, sash rows',open)
      assert.ok(mean<1.8&&max<4.8)
      assert.deepEqual(open,[6,16,18])
    }else assert.deepEqual(open,[0,0,0])
    const scene=batch.build(b.id)
    scene.updateMatrixWorld(true)
    libraryPhotos(scene,detail)
    // Every alternate pin must end on a visible roof, in either LOD.
    const pins=new T.Raycaster()
    pins.layers.enableAll()
    for(const aspect of [.46,.94,1.6]){
      const eye=V(homeView(aspect).eye)
      for(const xyz of aerialAnchors(b.id,aspect,eye.y)!){
        const target=V(xyz)
        pins.set(eye,target.clone().sub(eye).normalize())
        const first=pins.intersectObject(scene,true)[0]
        assert.ok(first&&first.point.distanceTo(target)<.10,'hidden library pin '+xyz+' at '+aspect)
      }
    }
    let triangles=titles.length*2
    const a=new T.Vector3(),c=a.clone(),d=a.clone()
    for(const child of scene.children){
      const mesh=child as T.Mesh
      const g=mesh.geometry,pos=g.attributes.position,norm=g.attributes.normal,idx=g.index!
      triangles+=idx.count/3*(mesh instanceof T.InstancedMesh?mesh.count:1)
      for(let i=0;i<pos.count;i++){
        assert.ok(Number.isFinite(a.fromBufferAttribute(pos,i).lengthSq()))
        assert.ok(a.fromBufferAttribute(norm,i).lengthSq()>.98,mesh.name+' bad normal '+i)
      }
      for(let i=0;i<idx.count;i+=3){
        a.fromBufferAttribute(pos,idx.getX(i))
        c.fromBufferAttribute(pos,idx.getX(i+1)).sub(a)
        d.fromBufferAttribute(pos,idx.getX(i+2)).sub(a)
        assert.ok(c.cross(d).lengthSq()>1e-16,mesh.name+' degenerate triangle '+i/3)
      }
    }
    assert.equal(titles.length,detail?2:1)
    const errors:number[]=[]
    const record=(xyz:Vec,x:number,y:number)=>{
      const p=V(xyz).project(camera)
      errors.push(Math.hypot((1+p.x)*512-x,(1-p.y)*341-y))
    }
    const pane=(start:number,end:number,reverse:boolean,lower:boolean,x:number,y:number)=>{
      const list=points.filter(p=>p.u>start&&p.u<end&&p.v>-17.9)
      const edge=(reverse?Math.max:Math.min)(...list.map(p=>p.u))
      const strip=list.filter(p=>Math.abs(p.u-edge)<.03)
      assert.ok(strip.length)
      const point=strip.sort((a,b)=>lower?a.y-b.y:b.y-a.y)[0]
      record(point.xyz,x,y)
    }
    pane(-31,-4,false,false,275,215)
    pane(-31,-4,true,false,537,248)
    pane(-31,-4,false,true,270,389)
    pane(-2,24,false,false,595,244)
    pane(-2,24,true,false,827,255)
    pane(-2,24,true,true,834,409)
    const sign=titles.at(-1)!
    assert.equal(sign.text,'图书馆')
    record(sign.pos,664,399)
    const ray=new T.Raycaster()
    const [u,v]=front.local([sign.pos[0],sign.pos[2]])
    for(const x of [-28,-16,0,16,28])for(const i of [-.48,0,.48])for(const j of [-.43,0,.43]){
      const from=V(front.p(x,1.72,26))
      const dir=V(front.p(u+sign.w*i,sign.pos[1]+sign.h*j,v)).sub(from)
      ray.far=dir.length()-.008
      ray.set(from,dir.normalize())
      assert.equal(ray.intersectObject(scene,true).length,0,'obstructed letters')
    }
    let off=0
    for(let i=-8;i<=8;i++)for(let step=0;step<9;step++){
      const x=i*2.3,z=6-2.05*(x/43.575)**2-.4*(step+.5)
      const from=V(front.p(x,2.05,z))
      ray.set(from,new T.Vector3(0,-1,0))
      ray.far=2.1
      const hit=ray.intersectObject(scene,true)[0]
      assert.ok(hit,'missing step')
      off=Math.max(off,Math.abs(hit.point.y-librarySteps(from.x,from.z)))
    }
    const average=errors.reduce((sum,v)=>sum+v,0)/errors.length
    console.log('Library',detail?'near':'far',triangles,'triangles, stairs',off.toFixed(3),
      'm, marks',errors.map(e=>e.toFixed(1)).join('/'),'mean',average.toFixed(2),'px')
    assert.ok(off<.18)
    assert.ok(average<3&&Math.max(...errors)<6)
    release(scene)
  }
  material.dispose()
}

// The concrete shoulder must touch the actual road hole throughout.
// The coloured centre line now follows the same pixels as the surface.
function checkStrips(data:Campus){
  const strips=data.areas.filter(a=>a.id==='zigzag')
  assert.equal(strips.length,20)
  const g=new Triangles(),old=new Triangles()
  let length=0
  for(const {plan} of strips){
    const first=g.positions.length/3
    layStrip(g,plan,.092)
    old.face(plan,.092,0xffffff)
    let lo=Infinity,hi=-Infinity,longest=0,along=0
    for(let i=first;i<g.positions.length/3;i++){
      const v=g.uvs[i*2+1]
      lo=Math.min(lo,v);hi=Math.max(hi,v)
      for(let j=first;j<i;j++){
        const a=Math.hypot(g.positions[i*3]-g.positions[j*3],g.positions[i*3+2]-g.positions[j*3+2])
        const u=g.uvs[i*2]-g.uvs[j*2]
        const b=Math.hypot(u,v-g.uvs[j*2+1])
        assert(Math.abs(a-b)<1e-6,'Stone tiling stretched')
        if(a>longest){longest=a;along=Math.abs(u)}
      }
    }
    assert(Math.abs(hi-lo-stripWidth)<.025,'Stone width')
    assert(Math.abs(along-longest)<.02,'Tile axis not along the stone')
    assert(lo>-.001&&hi<stripWidth*stripTiles+.025)
    length+=along
  }
  assert.deepEqual(g.positions,old.positions)
  assert.deepEqual(g.indices,old.indices)
  assert.equal(stripPitch,.62)
  const joints=new Triangles(),plans=strips.map(a=>a.plan)
  const n=layStripJoints(joints,plans,.092)
  assert.equal(n,10,'one recess per course pair')
  assert.equal(joints.indices.length,n*18)
  const owners=new Map(plans.flatMap((p,i)=>p[0].map(x=>[x.join(','),i] as const)))
  const used=new Set<number>()
  const model=joints.bake()
  const support=new T.MeshBasicMaterial()
  const gap=new T.Mesh(model,support)
  const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0),0,1)
  const brick=data.areas.filter(a=>a.id==='knowledge')
  for(let i=0;i<model.attributes.normal.count;i++){
    assert.ok(model.attributes.normal.getY(i)>0,'inverted joint face')
  }
  const corner=(i:number)=>new T.Vector3().fromArray(joints.positions,i*3)
  const owner=({x,z}:T.Vector3)=>owners.get([x,z].join(','))
  let rays=0
  for(let i=0;i<n;i++){
    const base=i*12
    const a=corner(base),b=corner(base+1),c=corner(base+10),d=corner(base+11)
    for(const [u,v] of [[a,b],[d,c]]){
      const k=owner(u)
      assert.ok(k!==undefined&&!used.has(k)&&owner(v)===k,'edge must match one original stone')
      used.add(k)
    }
    for(let j=0;j<=40;j++){
      const t=.005+.99*j/40
      const l=a.clone().lerp(b,t),r=d.clone().lerp(c,t)
      for(const fraction of [.08,.5,.92]){
        const point=l.clone().lerp(r,fraction)
        const {x,z}=point
        assert.ok(brick.some(a=>inside([x,z],a.plan))&&!plans.some(p=>inside([x,z],p)),
          'joint touches a stone or misses the plaza')
        ray.ray.origin.set(x,1,z)
        const hit=ray.intersectObject(gap)[0]
        assert.ok(hit,'missing gap surface')
        if(fraction===.5)assert.ok(Math.abs(hit.point.y-.076)<.0001)
        else assert.ok(hit.point.y>.076&&hit.point.y<.092)
        rays++
      }
    }
  }
  assert.equal(used.size,20)
  model.dispose()
  support.dispose()
  console.log('Stone reveals',n,'paired without gaps, rays',rays)
  console.log('Knowledge Square inlays',strips.length,'bands',length.toFixed(2),'m',g.indices.length/3,'faces')
}

function checkIsland(data:Campus){
  const profile=islandProfile(data)
  assert.ok(profile)
  const {x,z,radius}=profile
  assert.ok(Math.hypot(x+24.05,z-97)<.01&&Math.abs(radius-29.42)<.01)
  // Both edges of every approach line must end outside the circular
  // surface, even where the vector centreline penetrates its perimeter.
  let approaches=0
  for(const [a,b,c,d,kind] of data.paint){
    const half=[.06,.0715,.245][kind%3]
    assert.ok(!nearSegment(x,z,[a,b],[c,d],radius+15.89+half),'stripe crossing lawn drive')
    if(nearSegment(x,z,[a,b],[c,d],radius+16.5))approaches++
  }
  assert.ok(approaches>=4,'missing lane edges on approaches')
  const shoulder=islandShoulder(data,profile)
  assert.ok(shoulder)
  assert.equal(shoulder[0].length,20)
  const drive=data.areas.find(a=>a.layer==='road'&&a.plan.slice(1).includes(shoulder[0]))
  assert.ok(drive,'shoulder must reuse the road edge')
  const mesh=new Triangles()
  gradeShoulder(mesh,drive.plan,profile,shoulder,.045,0x686e75)
  const p=mesh.positions,t=mesh.indices
  const target=Math.abs(signedArea(drive.plan[0]))-drive.plan.slice(1)
    .reduce((n,loop)=>n+Math.abs(signedArea(loop===shoulder[0]?shoulder[1]:loop)),0)
  let covered=0,slopes=0
  for(let i=0;i<t.length;i+=3){
    const a=t[i]*3,b=t[i+1]*3,c=t[i+2]*3
    const up=(p[b+2]-p[a+2])*(p[c]-p[a])-(p[b]-p[a])*(p[c+2]-p[a+2])
    covered+=up*.5
    if(p[a+1]===p[b+1]&&p[a+1]===p[c+1])continue
    slopes++
    assert.ok(up>0,'inverted or vertical road face')
    for(const j of [a,b,c]){
      assert.ok(p[j+1]===.075||p[j+1]===.045)
      const k=j*2/3
      assert.deepEqual([mesh.uvs[k],mesh.uvs[k+1]],[p[j],p[j+2]])
    }
  }
  assert.equal(slopes,2*shoulder[0].length)
  assert.ok(Math.abs(covered-target)<1e-5,'road surface area changed')
  assert.ok(!inside([x,z],shoulder))
  for(const p of shoulder[1])assert.ok(insideRing(p,shoulder[0]))
  for(const sectors of [80,176]){
    const minimum=(radius+1.43)*Math.cos(Math.PI/sectors)
    for(const [a,b] of shoulder[1])assert.ok(Math.hypot(a-x,b-z)<minimum)
  }
  for(let i=0;i<720;i++){
    const theta=Math.PI*(i+.5)/360
    const point=(d:number):[number,number]=>[x+(radius+d)*Math.cos(theta),z+(radius+d)*Math.sin(theta)]
    assert.ok(inside(point(1.44),shoulder))
    for(const d of [9.21,9.665,10.12])assert.ok(inside(point(d),drive.plan),'line outside road at '+i)
  }
  console.log('Knowledge Square shoulder',shoulder[0].length,'corners, 720 bearings')
}

// The apron is cut out of the base mesh. Both LODs must fill exactly the
// same area and meet all the boundary vertices on the centimetre grid.
export function checkApron(data:Campus){
  checkStrips(data)
  checkIsland(data)
  const shape=data.areas.find(a=>a.id==='library-apron')!
  const area=Math.abs(signedArea(shape.plan[0]))
  assert.equal(shape.plan.length,1)
  assert.ok(area>1300&&area<1340)
  const material=new T.MeshBasicMaterial()
  for(const detail of [false,true]){
    const batch=new Batch({use:()=>material,floor:()=>material} as unknown as Materials)
    knowledgePlaza(batch,data,detail)
    const scene=batch.build('plaza')
    const g=(scene.getObjectByName('tile') as T.Mesh).geometry
    const index=g.index!,pos=g.attributes.position
    const vertices=new Set<string>()
    const key=(x:number,z:number)=>Math.round(x*100)+','+Math.round(z*100)
    let cover=0
    const a=new T.Vector3(),b=a.clone(),c=a.clone()
    for(let i=0;i<index.count;i+=3){
      a.fromBufferAttribute(pos,index.getX(i))
      b.fromBufferAttribute(pos,index.getX(i+1))
      c.fromBufferAttribute(pos,index.getX(i+2))
      if([a,b,c].some(v=>Math.abs(v.y-.065)>.0001))continue
      for(const v of [a,b,c])vertices.add(key(v.x,v.z))
      const dy=b.sub(a).cross(c.sub(a)).y
      assert.ok(dy>0,'reversed paving triangle')
      cover+=dy*.5
    }
    for(const [x,z] of shape.plan[0])assert.ok(vertices.has(key(x,z)),'missing paving joint')
    console.log('Paving',detail?'near':'far',cover.toFixed(4),'square metres')
    assert.ok(Math.abs(cover-area)<.002,'incomplete paving')
    release(scene)
  }
  material.dispose()
}
