import {strict as assert} from 'node:assert'
import * as T from 'three'
import {views,frameView} from '../src/core/views'
import {qimingFrame} from '../src/model/qimingArcade'
import {aerialAnchors} from '../src/ui/anchors'
import study from '../data/qiming-roof-study.json'
import roof from '../data/qiming-roof.json'

const {p}=qimingFrame
const view=views.qimingRoof
const [width,height]=[1280,848]
const cam=new T.PerspectiveCamera(view.fov,width/height,.1,900)
cam.position.fromArray(view.eye)
cam.lookAt(...view.aim)
cam.rotateZ(T.MathUtils.degToRad(view.roll!))
cam.updateMatrixWorld()
const [cx,cy,scale]=study.g.affine

function checkRoofLabels(){
  const {x,z,center}=roof.cap
  for(const name of ['qimingRoof','qimingPanels'] as const){
    for(const [w,h] of [[1280,848],[1120,740],[390,844],[320,900]]){
      const {eye,aim,fov,roll}=frameView(name,w/h)??views[name]
      const camera=new T.PerspectiveCamera(fov,w/h,.1,900)
      camera.position.fromArray(eye)
      camera.lookAt(...aim)
      camera.rotateZ(T.MathUtils.degToRad(roll??0))
      camera.updateMatrixWorld()
      const project=(pt:[number,number,number])=>{
        const v=new T.Vector3(...pt).project(camera)
        return [(v.x+1)*w/2,(1-v.y)*h/2,v.z]
      }
      const [cx,cy]=project(p(x,center,z))
      let available=false
      for(const point of aerialAnchors('w604436540',w/h,eye[1])!){
        const [u,v,d]=project(point)
        if(u<63||u>w-63||v<(w<680?107:140)||v>h-106||d<0||d>1)continue
        // A floating dot can appear on the neighbouring wing even if
        // its world position is right above the rear roof edge.
        const [dx,dy,dz]=point.map((v,i)=>v-eye[i])
        const t=(roof.slab-eye[1])/dy
        const [along,across]=qimingFrame.local([eye[0]+dx*t,eye[2]+dz*t])
        assert.ok(t>=1&&along>60&&along<132&&across> -23.6&&across<0,'pin beyond roof '+[name,w,along,across])
        available=true
        assert.ok(Math.abs(u-cx)>62||v<cy-22||v>cy+68,'pin over dome '+[name,w,u,v,cx,cy])
      }
      assert.ok(available,'no classroom label fits '+[name,w])
    }
  }
  assert.equal(aerialAnchors('w604436540',1.5,1.7),undefined)
}

/** Cast into the real near and far batches. The air view is a centred
 * crop of the 1610 x 1080 reference. Test the roof trim and tilted planes
 * themselves, keeping the two independent ground views in the offline fit. */
export function checkQimingRoof(group:T.Group,detail:boolean){
  if(!detail)checkRoofLabels()
  const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0))
  const meshes=group.children.filter(o=>/^(roof|metal|plaster|stone)\b/.test(o.name))
  let rays=0
  const hit=(x:number,z:number,y:number,from=42,tolerance=.038)=>{
    ray.ray.origin.set(...p(x,from,z))
    ray.far=from-25.43
    const first=ray.intersectObjects(meshes,false)[0]
    assert.ok(first&&Math.abs(first.point.y-y)<tolerance,
      'roof at '+[x,z,from]+' expected '+y+' hit '+[first?.point.y,first?.object.name])
    rays++
    return first.point
  }
  const errors:number[]=[]
  function corners(x:number,z:number,y:number,w:number,d:number,drop:number,obs:number[][]){
    for(const [i,[u,t]] of [[0,0],[0,1],[1,1],[1,0]].entries()){
      const edge=hit(x+.019+u*(w-.038),z-.019-t*(d-.038),y-t*drop)
      const q=edge.clone().project(cam)
      const [a,b]=obs[i]
      errors.push(Math.hypot(study.g.image[0]/2+width*q.x/2-cx-a/scale,
        study.g.image[1]/2-height*q.y/2-cy-b/scale))
    }
  }
  for(const [i,[x,z,y,w,d]] of roof.rooms.entries()){
    corners(x,z,y,w,d,0,study.g.cores[i])
    hit(x+w/2,z-1,y-.079)
  }
  let groups=0,cells=0
  for(const row of roof.rows){
    const {pitch,count,depth,drop,z,top,gap}=row
    const w=pitch*count
    for(let i=0;i<row.groups;i++){
      const x=row.x+i*(w+gap)
      assert.equal(count,study.g.divisions[groups])
      corners(x,z,top,w,depth,drop,study.g.panels[groups++])
      for(let j=0;j<count;j++){
        const u=x+(j+.5)*pitch
        for(const t of [.133,.87])hit(u,z-depth*t,top-t*drop)
        cells++
      }
      // The deck remains visible between racks and below each high lip.
      hit(x+pitch*.58,z-.72,roof.slab,roof.slab+.49)
      if(i)hit(x-gap/2,z-depth*.45,roof.slab)
      const firstLeg=x+pitch,v=z-.068*depth
      const right=new T.Vector3(...p(firstLeg+1,0,v)).sub(new T.Vector3(...p(firstLeg,0,v))).normalize()
      const across=new T.Vector3(...p(firstLeg,0,v+1)).sub(new T.Vector3(...p(firstLeg,0,v))).normalize()
      const origin=new T.Vector3(...p(firstLeg,roof.slab+.32,v)).addScaledVector(across,.34)
      const post=new T.Raycaster(origin,across.clone().negate(),0,.41)
      assert.ok(post.intersectObjects(meshes,false).length,'missing panel leg')
      post.ray.origin.addScaledVector(right,pitch*.42)
      assert.equal(post.intersectObjects(meshes,false).length,0,'sealed rack gap')
      rays+=2
    }
  }
  assert.equal(groups,5)
  assert.equal(cells,50)
  assert.equal(errors.length,32)
  const mean=errors.reduce((a,b)=>a+b)/errors.length,maximum=Math.max(...errors)
  assert.ok(mean<2.1&&maximum<5.2,'roof projection '+[mean,maximum])
  for(const [x,z,top] of roof.masts)hit(x,z,top)
  const {x,z,radius,center}=roof.cap
  hit(x,z,center+radius)
  for(const sign of [-1,1])hit(x+sign*.68,z,center+Math.sqrt(radius**2-.68**2),42,.106)
  hit(x,z,roof.slab,27)
  for(const [x,z] of [[83,-8],[17,-11],[44,-15],[117,-7],[40,-9]])
    hit(x,z,roof.slab)
  for(const ratio of [390/844,320/900]){
    const aim=frameView('qimingRoof',ratio)!
    const camera=new T.PerspectiveCamera(aim.fov,ratio,.1,900)
    camera.position.fromArray(aim.eye)
    camera.lookAt(...aim.aim)
    camera.updateMatrixWorld()
    for(const [u,v,y] of [...roof.rooms,...roof.masts,[x,z,center+radius]]){
      const screen=new T.Vector3(...p(u,y,v)).project(camera)
      assert.ok(Math.abs(screen.x)<.98&&Math.abs(screen.y)<.95&&Math.abs(screen.z)<1,
        'portrait misses roof '+[u,v,screen.x,screen.y])
    }
  }
  console.log('Qiming roof',detail?'near':'far',rays,'rays',cells,'bays, 32 corners mean/max',
    mean.toFixed(2),maximum.toFixed(2),'px')
}
