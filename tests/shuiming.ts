import * as T from 'three'
import assert from 'node:assert/strict'
import plate from '../data/shuiming-aerial.json'
import garden from '../data/shuiming-garden.json'
import study from '../data/shuiming-front.json'
import roof from '../data/shuiming-roof.json'
import wings from '../data/shuiming-wing-roofs.json'
import {orient} from '../src/model/qizhiPlan'
import {Triangles,inside} from '../src/core/geometry'
import {paveLab} from '../src/world/labApron'
import {officeFrame} from '../src/model/mingyuanPlaza'
import type {Point} from '../src/core/types'
import type {Ground} from '../src/navigation/ground'
import type {Plant} from '../src/world/planting'
import {cornerAngle,entranceRail,labBikes,shuimingDetailScale,shuimingFront,shuimingSlab,treeWells} from '../src/model/shuimingPlan'
import {frameView,views} from '../src/core/views'
import {shiftLens} from '../src/core/lens'
import {frame} from '../src/model/api'
import {Batch,release} from '../src/model/batch'
import {shuiming} from '../src/model/labs'
import type {Campus} from '../src/core/types'
import type {Materials} from '../src/world/materials'

// Check both LODs on the actual world geometry, including the lower bar,
// the air gap, the open face of each support and the stepped plinth.
function checkRail(root:T.Object3D,apron:Campus['areas'][number]['plan'],near:boolean){
  const {p,q,length,feet,upper,lower}=entranceRail
  const ray=new T.Raycaster()
  const hit=(x:number,y:number)=>{
    const from=new T.Vector3(...p(x,y,-.44))
    ray.set(from,new T.Vector3(...p(x,y,.44)).sub(from).normalize())
    ray.far=.88
    return ray.intersectObject(root,true)[0]
  }
  const [a,b]=[q(0,0),q(length,0)].map(shuimingFront.local)
  assert.ok(Math.abs((b[1]-a[1])/(b[0]-a[0])-.252)<.002)
  assert.ok(a[0]>26.45&&length>12&&length<13)
  let count=0
  for(const u of feet){
    for(const z of [-.17,.17])for(const x of [-.19,.19])assert.ok(inside(q(u+x,z),apron))
    assert.ok(Math.abs(hit(u,shuimingSlab+.032).distance-.27)<.001)
    assert.ok(!hit(u,.42),'filled support')
    assert.ok(hit(u+.117,.42)&&hit(u-.117,.42))
    assert.equal(hit(u,shuimingSlab-.008),undefined,'floating or buried foot')
    assert.ok(hit(u,shuimingSlab+.001),'foot not on paving')
  }
  for(let i=0;i<=54;i++){
    const u=length*i/54
    if(feet.some(x=>Math.abs(x-u)<.24))continue
    for(const y of [upper,lower]){
      assert.ok(Math.abs(hit(u,y).distance-.4025)<.001)
      assert.ok(!hit(u,y-.05)&&!hit(u,y+.05))
      count+=3
    }
    assert.equal(hit(u,(upper+lower)*.5),undefined,'rail opening')
    count++
  }
  assert.ok(count>=300)
  console.log('Shuiming rail',near?'near':'far',count,'bar samples,',feet.length,'clear supports')
}

function checkAerial(b:Campus['buildings'][number]){
  const [w,h]=plate.size
  assert.deepEqual(views.shuimingAerial,plate.pose)
  const sizes=[[w,h],[320,920],[360,800],[390,844],[768,1024],[900,850],[880,800],[960,600],[1140,657],[1920,810]]
  let points=0
  for(const [width,height] of sizes){
    const ratio=width/height
    const {eye,aim,fov,roll,shift}=frameView('shuimingAerial',ratio,height)!
    const cam=new T.PerspectiveCamera(fov,ratio,.1,4800)
    cam.position.fromArray(eye)
    cam.lookAt(...aim)
    cam.rotateZ(T.MathUtils.degToRad(roll??0))
    cam.updateMatrixWorld()
    shiftLens(cam,shift)
    const p=cam.projectionMatrix.elements
    const scale=shuimingDetailScale(p[0],p[5])
    const d=Math.hypot(eye[0]-b.center[0],eye[1]*.8,eye[2]-b.center[1])-103
    assert.ok(d>211&&d<211*scale&&d>105*scale&&scale<=1.25,'aerial detail range')
    const pad=ratio<1.55?.04:.005
    for(const [x,z] of b.plan[0])for(const y of [0,b.height]){
      const point=new T.Vector3(x,y,z).project(cam)
      const u=(1+point.x)/2,v=(1-point.y)/2
      assert.ok(u>=pad&&u<=1-pad&&v>.15&&v<.95&&point.z>0&&point.z<1,'off-screen wing')
      points++
    }
  }
  const wide=new T.PerspectiveCamera(views.plazaAerial.fov,1140/657,.1,4800)
  const p=wide.projectionMatrix.elements
  assert.equal(shuimingDetailScale(p[0],p[5]),1)
  console.log('Shuiming aerial',points,'corners in',sizes.length,'frames')
}

// Inspect the stepped tops on the generated mesh, not just the six
// rectangles used by the photo study. The main prism and the two stair
// cores must support them, independently of their downward-facing bases.
function checkWingRooms(root:T.Object3D,b:Campus['buildings'][number],near:boolean){
  const ring=orient(b.plan[0],[-6.43,11.59],[-3.46,10.3])
  let supports=0,tops=0,marks=0
  const ray=new T.Raycaster()
  const down=new T.Vector3(0,-1,0)
  assert.equal(wings.rooms.length,6)
  for(const {edge,x,z,w,d,mark} of wings.rooms){
    const [x0,z0]=ring[edge], [x1,z1]=ring[edge===19?18:edge+1]
    const {p}=frame([x0,z0],Math.atan2(z0-z1,x1-x0))
    const a=x<0?Math.hypot(x1-x0,z1-z0)+x:x
    const at=(u:number,h:number,v:number)=>new T.Vector3(...p(a+u,b.height+h,z+v))
    const cast=(u:number,y:number,v:number)=>{
      ray.set(at(u,y,v),down)
      ray.far=y+.08
      return ray.intersectObject(root,true).find(h=>h.face!.normal.y>.9)
    }
    for(const u of [.06,w*.5,w-.06])for(const v of [.06,d*.33,d*.64,d-.06]){
      const base=cast(u,.04,v)
      assert.ok(base&&Math.abs(base.distance-.04)<.001,'unsupported roof '+[edge,x,u,v])
      supports++
    }
    for(const u of [.08,.64,w/2,w-.64,w-.08])for(const v of [.08,.64,d/2,d-.64,d-.08]){
      const top=cast(u,3.2,v)
      const rim=Math.min(u,v,w-u,d-v)<.22
      const expected=wings.height-(rim?0:.46)
      assert.ok(top&&Math.abs(top.point.y-b.height-expected)<.001,'wrong height '+[edge,x,u,v])
      tops++
    }
    if(mark!==undefined){
      for(const v of [-.53,0,.53])for(const h of [.48,1.5,1.95]){
        const pos=at(-1,h,d*mark+v)
        ray.set(pos,at(0,h,d*mark+v).sub(pos).normalize())
        ray.far=1.35
        const hit=ray.intersectObject(root,true)[0]
        const recess=!v&&h<1.84
        assert.ok(hit&&Math.abs(hit.distance-(recess?1.14:1))<.001,'mark '+[edge,v,h])
        marks++
      }
    }
  }
  assert.equal(marks,18)
  console.log('Shuiming wing caps',near?'near':'far',supports,'supports',tops,'top points',marks,'side rays')
}

// Shoot the built mesh, including the view through the shadow of the
// cap. Verify each opening against the edges as well as its centre.
function checkRoof(root:T.Object3D,h:number,near:boolean){
  const {p}=frame([-57.72,-42.47],Math.atan2(55.02,70.90))
  const r=roof.model
  const at=(x:number,y:number,z:number)=>new T.Vector3(...p(x,h+y,z))
  const front=(z:number,y:number)=>{
    const origin=at(13.52,y,z)
    const hit=new T.Raycaster(origin,at(15.52,y,z).sub(origin).normalize(),0,1.35).intersectObject(root,true)[0]
    assert.ok(hit,'missing Shuiming roof face at '+[z,y])
    return hit.distance
  }
  const down=(x:number,z:number)=>{
    const hit=new T.Raycaster(at(x,4,z),new T.Vector3(0,-1,0),0,4.1).intersectObject(root,true)[0]
    assert.ok(hit,'unsupported Shuiming cap at '+[x,z])
    return hit.point.y-h
  }
  for(const obs of roof.observations)assert.equal(obs.slots.length,8)
  for(let i=0;i<8;i++){
    const z=r.first+i*r.step
    for(const a of [-.29,0,.29])for(const y of [-.60,0,.60]){
      assert.ok(Math.abs(front(z+a,r.height+y)-1.16)<.001,'lost recess at '+i)
    }
    for(const side of [-1,1]){
      assert.ok(Math.abs(front(z+.47*side,r.height)-1)<.001,'missing jamb')
      assert.ok(Math.abs(front(z,r.height+.93*side)-1)<.001,'missing sill or head')
    }
  }
  for(let i=0;i<=24;i++){
    const z=r.start+r.width*i/24
    for(const x of [14.57,17.42,20.25])assert.ok(Math.abs(down(x,z)-2.88)<.001)
    for(const x of [14.02,20.86])assert.ok(Math.abs(down(x,z))<.001,'base roof clearance')
  }
  for(const z of [r.start-.36,r.start+r.width+.36]){
    assert.ok(Math.abs(down(17.42,z))<.001,'roof room spans too far')
  }
  for(const [width,height] of [[320,920],[360,800],[390,844],[768,1024],[900,850],[880,800],[960,600],[1140,657],[1920,810]]){
    const {eye,aim,fov,roll,shift}=frameView('shuimingRoof',width/height,height)??views.shuimingRoof
    const lens=new T.PerspectiveCamera(fov,width/height,.1,4800)
    lens.position.fromArray(eye)
    lens.lookAt(...aim)
    lens.rotateZ(roll??0)
    lens.updateMatrixWorld()
    shiftLens(lens,shift)
    let previous=0
    for(let i=0;i<8;i++){
      const centre=at(14.68,r.height,r.first+i*r.step)
      const delta=centre.clone().sub(lens.position)
      const hit=new T.Raycaster(lens.position,delta.clone().normalize()).intersectObject(root,true)[0]
      assert.ok(hit&&Math.abs(hit.distance-delta.length())<.002,'blocked Shuiming opening '+i)
      const screen=centre.project(lens)
      const ux=(screen.x+1)/2, uy=(1-screen.y)/2
      assert.ok(ux>.12&&ux<.88&&uy>.23&&uy<.64&&screen.z>0&&screen.z<1)
      assert.ok((ux-previous)*width>13,'roof slots merge on screen')
      previous=ux
    }
  }
  console.log('Shuiming roof',near?'near':'far','8 recesses, 104 front, 127 vertical and 72 camera rays')
}

/** Test the built mesh. The first surface behind each hole should be
 * recessed while each separating panel should reach the front plane. */
export function checkShuiming(data:Campus){
  const b=data.buildings.find(o=>o.id==='r9454823')!
  checkAerial(b)
  const [width,height]=study.viewport
  const {eye,aim,fov}=views.shuimingFront
  assert.deepEqual([eye,aim,fov],[study.eye,study.aim,study.fov])
  const cam=new T.PerspectiveCamera(fov,width/height,.1,4800)
  cam.position.fromArray(eye)
  cam.lookAt(...aim)
  cam.updateMatrixWorld()
  const {p}=shuimingFront
  const apron=data.areas.find(a=>a.id==='shuiming-apron')!.plan
  const mat=new T.MeshBasicMaterial({side:T.DoubleSide})
  for(const near of [false,true]){
    const m=new Batch({use:()=>mat,floor:()=>mat} as unknown as Materials)
    m.sign=()=>{}
    shuiming(m,b,near)
    const root=m.build(b.id)
    root.updateMatrixWorld()
    checkRoof(root,b.height,near)
    checkWingRooms(root,b,near)
    checkRail(root,apron,near)
    checkFronds(root,near)
    checkHedge(root,near)
    const portal=(u:number,y:number)=>{
      const at=(z:number)=>new T.Vector3(...p(u,y,z))
      const src=at(2.75)
      const hit=new T.Raycaster(src,at(0).sub(src).normalize(),0,1.02).intersectObject(root,true)[0]
      assert.ok(hit,'missing surface at '+[u,y])
      return hit
    }
    const glassPoint=(hit:T.Intersection,u:number,h:number)=>{
      assert.equal(hit.object.name,'labGlass')
      assert.ok(hit.uv&&Math.hypot(hit.uv.x-u,hit.uv.y-h)<.0001,'window coordinates')
    }
    const strip=(u:number,h:number)=>{
      const at=(v:number)=>new T.Vector3(...p(u,h,v))
      const start=at(.83)
      const hit=new T.Raycaster(start,at(0).sub(start).normalize(),0,.82).intersectObject(root,true)[0]
      assert.ok(hit,'gap in window strip')
      return hit
    }
    for(let j=0;j<3;j++)for(let k=0;k<24;k++){
      const u=8.16+(k+.5)*32.8/24,h=4.23+j*3.54
      const centre=strip(u,h+2.03)
      assert.ok(Math.abs(centre.distance-.712)<.001,'window plane')
      glassPoint(centre,u,h+2.03)
      if(j===2)continue
      const cross=strip(u,h+(j===0?2.554:2.478))
      assert.ok(Math.abs(cross.distance-(near ? .588 : .712))<.001,'upper light transom')
    }
    for(const l of [16.86,25.06])for(let k=0;k<6;k++){
      const u=l+(k+.5)*7.18/6
      for(const h of [1.56,3.52]){
        const pane=strip(u,h)
        glassPoint(pane,u,h)
        assert.ok(Math.abs(pane.distance-.57)<.001,'door glazing')
      }
    }
    const [first,step,off,y]=study.windowsFit
    const face:number[]=[],glass:number[]=[]
    for(const [j,[x0,y0]] of study.windows.entries()){
      const u=first+Math.floor(j/2)*step+(j%2?off:-off)
      const pane=portal(u,y)
      glassPoint(pane,u,y)
      assert.ok(Math.abs(pane.distance-.73)<.001,'recessed pane')
      assert.ok(portal(u,y-.94).distance<=.591,'sill panel')
      if(j%2===0)assert.ok(portal(u+off,y).distance<=.591,'between windows')
      for(const [i,point] of [new T.Vector3(...p(u,y,2.26)),pane.point].entries()){
        const q=point.project(cam)
        const err=Math.hypot((q.x+1)*width*.5-x0,(1-q.y)*height*.5-y0)
        ;(i?glass:face).push(err)
      }
    }
    const mean=(a:number[])=>a.reduce((t,e)=>t+e,0)/a.length
    assert.ok(face.length===12&&mean(face)<1.5&&Math.max(...face)<2.3)
    assert.ok(glass.length===12&&mean(glass)<1.8&&Math.max(...glass)<3)
    console.log('Shuiming',near?'near':'far','12 windows, face / glass mean & max px',
      ...[mean(face),Math.max(...face),mean(glass),Math.max(...glass)].map(n=>n.toFixed(2)))
    for(const {origin,yaw} of labBikes){
      const at=frame(origin,yaw)
      for(const z of [-.527,.527]){
        assert.ok(inside(at.q(0,z),apron))
        const ray=new T.Raycaster(new T.Vector3(...at.p(0,shuimingSlab+.09,z)),new T.Vector3(0,-1,0),0,.12)
        assert.ok(ray.intersectObject(root,true).some(h=>
          h.object.name==='metal-instances'&&Math.abs(h.point.y-shuimingSlab)<.008),'tyre off plaza')
      }
    }
    release(root)
  }
  mat.dispose()
}

function checkHedge(root:T.Object3D,near:boolean){
  const leaves=root.getObjectByName('foliage')
  assert.ok(leaves instanceof T.Mesh)
  const [u,v,width,length,top]=garden.understorey.hedge
  const {p,local}=shuimingFront
  const pos=leaves.geometry.getAttribute('position'),point=new T.Vector3()
  let count=0,overhang=0,shoots=0
  for(let i=0;i<pos.count;i++){
    point.fromBufferAttribute(pos,i).applyMatrix4(leaves.matrixWorld)
    const [x,z]=local([point.x,point.z])
    if(x<u-1.45||x>u+1.45||Math.abs(z-v)>length*.5+.5)continue
    overhang=Math.max(overhang,Math.abs(x-u)-width*.5,Math.abs(z-v)-length*.5)
    assert.ok(point.y>-.018&&point.y<top+.19)
    if(point.y>top+.035)shoots++
    count++
  }
  assert.ok(overhang<.183)
  assert.ok(count>=24&&count<(near?7000:96))
  if(near)assert.ok(shoots>100)
  // The low edge and the shoulder must be continuous even in the far mesh.
  const ray=new T.Raycaster()
  ray.far=2
  for(let i=0;i<31;i++){
    const z=v+length*(i/30-.5)*.982
    for(const y of [.049,.447,top-.21]){
      const start=new T.Vector3(...p(u-1.15,y,z))
      ray.set(start,new T.Vector3(...p(u+1,y,z)).sub(start).normalize())
      assert.ok(ray.intersectObject(leaves,false).length,'hole in hedge side')
    }
  }
  console.log('Shuiming hedge',near?'near':'far',count,'vertices,',shoots,'high tips,',overhang.toFixed(3),'m overhang')
}

function checkFronds(root:T.Object3D,near:boolean){
  const fans=garden.understorey.fans
  const leaves=root.getObjectByName('羽状叶')
  assert.ok(leaves instanceof T.Mesh)
  assert.equal(leaves instanceof T.InstancedMesh,near)
  const count=leaves instanceof T.InstancedMesh?leaves.count:1
  const vertices=leaves.geometry.getAttribute('position')
  const triangles=leaves.geometry.index!.count*count/3
  const seen=new Uint32Array(fans.length)
  const a=new T.Vector3(),matrix=new T.Matrix4()
  for(let j=0;j<count;j++){
    if(leaves instanceof T.InstancedMesh)leaves.getMatrixAt(j,matrix)
    for(let i=0;i<vertices.count;i++){
      a.fromBufferAttribute(vertices,i).applyMatrix4(matrix).applyMatrix4(leaves.matrixWorld)
      const [x,z]=shuimingFront.local([a.x,a.z])
      assert.ok(a.y>.25&&a.y<3.4,'leaf tip out of height bounds')
      // Even the lowest blades stay on grass. The cross path occupies
      // V 13.08 to 16.57 on the left side of the entrance.
      assert.ok(x>40||x<9&&(z<12.8||z>16.8),'palm reaches the path')
      const k=fans.findIndex(([u,v,,r])=>(u-x)**2+(v-z)**2<(r*1.6)**2)
      assert.notEqual(k,-1,'blade outside its bed')
      seen[k]++
    }
  }
  assert.ok(seen.every(n=>n>4))
  assert.ok(triangles<=(near?36000:3200))
  console.log('Shuiming feather leaves',near?'near':'far',triangles,'triangles,',vertices.count*count,'vertices')
}

function checkApron(plan:Campus['areas'][number]['plan']){
  const g=new Triangles(),original=new Triangles()
  // Verify the shared map is transformed only on this face.
  const patch:Point[]=[[2,3],[4,3],[4,5],[2,5]]
  for(const group of [g,original])group.face([patch],.061,0xaaaabb)
  const head=g.uvs.slice()
  paveLab(g,plan,shuimingSlab)
  original.face(plan,shuimingSlab,0xffffff)
  assert.deepEqual(g.positions,original.positions)
  assert.deepEqual(g.indices,original.indices)
  assert.deepEqual(g.uvs.slice(0,head.length),head)
  const {joint:[u0,v0],repeat:[w,d],paint:[line,band,start,end],rain}=garden.stone
  for(let i=head.length;i<g.uvs.length;i+=2){
    const [u,v]=shuimingFront.local([original.uvs[i],original.uvs[i+1]])
    const [x,z]=officeFrame.local([g.uvs[i],g.uvs[i+1]])
    assert.ok(Math.abs((x-.45)/.65-(u-u0)*2/w)<1e-9)
    assert.ok(Math.abs((z-.2)/.65-(v-v0)*3/d)<1e-9)
  }
  for(let v=start;v<=end;v+=.04)
    for(const edge of [-.5,.5])assert.ok(inside(shuimingFront.q(line+edge*band,v),plan))
  for(const [u,v,w,d] of rain){
    for(let i=0;i<24;i++){
      const a=i*Math.PI/12
      assert.ok(inside(shuimingFront.q(u+Math.cos(a)*w,v+Math.sin(a)*d),plan))
    }
  }
  console.log('Shuiming paving',g.uvs.length/2-head.length/2,'vertices,',rain.length,'rain zones')
}

export function checkShuimingGarden(data:Campus,ground:Ground,trees:Plant[]){
  const {q}=shuimingFront
  const pad=data.areas.filter(a=>a.id==='shuiming-apron')
  assert.equal(pad.length,1)
  checkApron(pad[0].plan)
  const kerbs=data.areas.filter(a=>a.id==='shuiming-kerb')
  const links=data.areas.filter(a=>a.id==='shuiming-threshold')
  assert.equal(kerbs.length,2)
  assert.equal(links.length,1)
  assert.equal(links[0].layer,'path')
  const cut=links[0].plan[0]
  for(const area of [...kerbs,pad[0]]){
    const common=cut.filter(([x,z])=>area.plan[0].some(([a,b])=>a===x&&b===z))
    assert.equal(common.length,2,'missing shared paving corners')
    const [a,b]=common
    const joined=Math.hypot(a[0]-b[0],a[1]-b[1])
    assert.ok(area===pad[0]?joined>3.2&&joined<3.26:joined>1.8&&joined<1.86)
  }
  // Cross both former gaps and the join to the plaza at 5 mm pitch.
  let surfaces=0
  for(const line of [44.04,44.5,45.18]){
    for(let i=0;i<=760;i++){
      const y=ground.at(...q(22.7+i*.005,line))
      assert.ok(y!==null&&y>=.07&&y<=.081,'grass visible through entrance')
      surfaces++
    }
  }
  for(const u of [23.15,24.56,25.99])for(let i=0;i<=240;i++){
    const y=ground.at(...q(u,43.2+i*.005))
    assert.ok(y!==null&&y>=.07&&y<=.081,'grass along crossing')
    surfaces++
  }
  console.log('Shuiming entrance paving',surfaces,'samples')
  assert.equal(treeWells.length,3)
  assert.equal(labBikes.length,8)
  const {fans,hedge}=garden.understorey
  assert.equal(fans.length,8)
  for(const [u,v] of fans)assert.equal(ground.at(...q(u,v)),null,'unblocked low crown')
  const [hu,hv,hw,hd]=hedge
  for(let i=0;i<=36;i++){
    const z=hv+hd*(i/36-.5)
    for(const edge of [-.46,0,.46])assert.equal(ground.at(...q(hu+hw*edge,z)),null,'hedge gap')
    assert.notEqual(ground.at(...q(hu-hw/2-.61,z)),null,'blocked edge of lawn')
  }
  // The planted strips are on opposite sides of the current path.
  for(let j=0;j<=124;j++){
    for(const z of [14.1,14.8,15.43]){
      const y=ground.at(...q(-10+.18*j,z))
      assert.ok(y!==null&&y>.06,'lost the lab cross path')
    }
  }
  // Only the two rows outside the plaza should get the deeper leaf tone.
  // Test the compact bounds in the leaf shader against all stored trees.
  const expected=[garden.corner,...garden.grove]
  const row=trees.filter(([x,z,h,k])=>{
    if(x< -63||x> -28||z< -10||z>27||h<=8||k>=2)return false
    const [u]=shuimingFront.local([x,z])
    return Math.abs(u-10.45)<.65||Math.abs(u-41.6)<.65
  })
  assert.equal(row.length,expected.length)
  for(const tree of expected){
    const [u,v,h,k]=tree,[a,b]=q(u,v)
    const stems=row.filter(([x,z])=>Math.hypot(x-a,z-b)<.08)
    assert.equal(stems.length,1)
    const [x,z,height,kind]=stems[0]
    assert.equal(height,h)
    assert.equal(kind,k)
    assert.equal(cornerAngle(x,z),tree===garden.corner?garden.cornerAngle:undefined)
  }
  for(const [u,v,w,d,h,k] of treeWells){
    const [x,z]=q(u,v)
    assert.equal(trees.filter(t=>Math.hypot(t[0]-x,t[1]-z)<.08&&t[2]===h&&t[3]===k).length,1)
    for(const du of [-.5,.5])for(const dv of [-.5,.5]){
      const pt=q(u+w*du,v+d*dv)
      assert.ok(inside(pt,pad[0].plan))
      assert.equal(ground.at(...pt),null)
    }
  }
  for(const {origin,yaw} of labBikes){
    const at=frame(origin,yaw)
    for(const z of [-.79,0,.79])assert.equal(ground.at(...at.q(0,z)),null)
  }
  const {q:bar,length,feet}=entranceRail
  for(let i=0;i<=64;i++){
    const u=length*i/64
    assert.equal(ground.at(...bar(u,0)),null)
    if(!i||i===64)continue
    for(const side of [-1,1]){
      const a=bar(u,side*.93), b=bar(u,-side*.93)
      assert.notEqual(ground.at(...a),null)
      const stop=ground.move(a,b[0]-a[0],b[1]-a[1])
      assert.ok(Math.hypot(stop[0]-b[0],stop[1]-b[1])>.84,'crossed the two bars')
    }
  }
  for(const u of feet)for(const v of [-.15,.15])assert.equal(ground.at(...bar(u,v)),null)
  // No trees through the rail or the paving. Only the three open beds
  // receive trunks. The hard surface and the grass verge are distinct.
  for(const [x,z] of trees){
    const [u,v]=shuimingFront.local([x,z])
    if(u<0||u>52||v<0||v>55)continue
    if(inside([x,z],pad[0].plan))
      assert.ok(treeWells.some(([a,b])=>Math.hypot(a-u,b-v)<.08),'trunk through paving')
    const d=entranceRail.local([x,z])
    assert.ok(Math.hypot(d[1],Math.max(0,-d[0],d[0]-length))>2,'tree next to barrier')
  }
  const [rx,,rz]=views.shuimingRail.eye
  assert.notEqual(ground.at(rx,rz),null)
  for(const u of [15.08,16.36,24.56,32.76,34.12])assert.equal(ground.at(...q(u,.83)),null)
  assert.equal(ground.at(-36,1),.07,'entry teleport')
  let probes=0,walks=0
  function segment(from:Point,to:Point,offset=0){
    const dx=to[0]-from[0],dz=to[1]-from[1],length=Math.hypot(dx,dz)
    const start:Point=[from[0]-dz/length*offset,from[1]+dx/length*offset]
    const end:Point=[start[0]+dx,start[1]+dz]
    const n=Math.ceil(length/.11)
    for(let i=0;i<=n;i++){
      const x=start[0]+i*dx/n,z=start[1]+i*dz/n
      assert.notEqual(ground.at(x,z),null,'obstructed '+shuimingFront.local([x,z]))
      probes++
    }
    for(const [left,right] of [[start,end],[end,start]]){
      const arrived=ground.move(left,right[0]-left[0],right[1]-left[1])
      assert.ok(Math.hypot(arrived[0]-right[0],arrived[1]-right[1])<1e-5)
      walks++
    }
  }
  const ways=data.ways.filter(a=>['w604442359','w604442360'].includes(a.id))
  assert.equal(ways.length,2)
  for(const {path} of ways)for(let i=1;i<path.length;i++)
    for(const offset of [-1.22,0,1.22])segment(path[i-1],path[i],offset)
  for(const u of [21.3,26.22]){
    segment(q(24.54,45.4),q(u,4.32))
    segment(q(u,4.32),q(u,1.15))
    assert.equal(ground.at(...q(u,1.15)),.8)
  }
  console.log('Shuiming plaza',treeWells.length,'wells',labBikes.length,'bikes',probes,'clear samples',walks,'traversals')
}
