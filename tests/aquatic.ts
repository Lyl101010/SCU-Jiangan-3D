import assert from 'node:assert/strict'
import * as T from 'three'
import {OBB} from 'three/addons/math/OBB.js'
import study from '../data/aquatic.json'
import screens from '../data/aquatic-screens.json'
import {swimCrowns,stems,topiary} from '../src/model/swimGarden'
import approaches from '../data/aquatic-entry.json'
import stair from '../data/aquatic-stair.json'
import {checkSwimStreet,checkSwimKerbs} from './swimDrive'
import {checkSwimWindows} from './swimWindows'
import {checkSwimName} from './swimName'
import {views} from '../src/core/views'
import {aquatic} from '../src/model/aquatic'
import {swimFrame,swimYaw,floor,stairRuns,stairSoffit,sectionHeight,fins,entry,entrances,entranceTop,poolCycle,parked,swimHeight,lower,piers,swimBeds,approachBeds,swimApproach} from '../src/model/swimPlan'
import {Batch,release} from '../src/model/batch'
import type {Campus,Point,Vec} from '../src/core/types'
import type {Materials} from '../src/world/materials'
import type {Ground} from '../src/navigation/ground'

const {p,q,local}=swimFrame
const close=(x:number,y:number)=>Math.abs(x-y)<.0001

export function poolPixel(ref:typeof study.summer|typeof study.opening,xyz:Vec):Point{
  const [x,y,z,f,yaw,pitch,roll,cx,cy]=ref.camera
  const [w,h]=ref.viewport
  const [a,b]=local([xyz[0],xyz[2]])
  const height=xyz[1]-.094-y
  const along=(a-x)*Math.sin(yaw)-(b-z)*Math.cos(yaw)
  const across=(a-x)*Math.cos(yaw)+(b-z)*Math.sin(yaw)
  const vertical=along*Math.sin(pitch)-height*Math.cos(pitch)
  const scale=f/(along*Math.cos(pitch)+height*Math.sin(pitch))
  const col=w/2+cx+scale*(across*Math.cos(roll)-vertical*Math.sin(roll))
  const row=h/2+cy+scale*(across*Math.sin(roll)+vertical*Math.cos(roll))
  return [col,row]
}

// Inspect the same boxes, moulding edges and labels that reach WebGL.
// Keep the photo cameras fixed, independent of later modelling edits.
function compare(marks:Record<string,Vec>){
  const view=views.swimming
  const camera=new T.PerspectiveCamera(view.fov,1300/881,.1,400)
  camera.position.set(...view.eye)
  camera.lookAt(...view.aim)
  camera.updateMatrixWorld()
  const centred:number[]=[]
  const scores=Object.entries(study).map(([key,ref])=>{
    const [w,h]=ref.viewport
    const errors=Object.entries(ref.marks).map(([k,[u,v]])=>{
      const xyz=marks[k]
      assert.ok(xyz,'missing swim point '+k)
      const [col,row]=poolPixel(ref,xyz)
      if(key==='summer'){
        const screen=new T.Vector3(...xyz).project(camera)
        centred.push(Math.hypot((screen.x+1)*w/2-u,(1-screen.y)*h/2-v))
      }
      const d=Math.hypot(col-u,row-v)
      assert.ok(d<14,key+' '+k+' off by '+d.toFixed(1)+' px')
      return d
    })
    const mean=errors.reduce((a,b)=>a+b,0)/errors.length
    assert.equal(errors.length,23)
    assert.ok(mean<4.7)
    return mean.toFixed(2)+'/'+Math.max(...errors).toFixed(2)
  })
  const mean=centred.reduce((a,b)=>a+b,0)/centred.length
  assert(mean<22&&Math.max(...centred)<46,'centred view '+mean)
  return scores.join(' ')+' px, web '+mean.toFixed(2)+'/'+Math.max(...centred).toFixed(2)
}

type FinEdge={root:Vec,tip:Vec}

// Compare the projected length and direction of a blade, separately from
// the pose of the building. The pairs are measured in the full originals.
function compareEdges(front:FinEdge[],west:FinEdge[],cuts:FinEdge[]){
  const errors:number[]=[],slots:number[]=[]
  for(const shot of screens){
    const view=study[shot.view as keyof typeof study]
    const [sx,sy]=view.viewport.map((size,i)=>size/shot.size[i])
    const error=(edge:FinEdge,root:number[],tip:number[])=>{
      const a=poolPixel(view,edge.root),b=poolPixel(view,edge.tip)
      return Math.hypot(b[0]-a[0]-(tip[0]-root[0])*sx,b[1]-a[1]-(tip[1]-root[1])*sy)
    }
    for(const face of ['front','west'] as const){
      const {roots,tips}=shot[face]
      // An extra short bay is visible between the west group and corner.
      roots.forEach((r,i)=>errors.push(error(face==='front'?front[i]:west[west.length-2-i],r,tips[i])))
    }
    const {inner,cuts:outer}=shot.front
    if(inner&&outer&&cuts.length)inner.forEach((r,i)=>slots.push(error(cuts[i],r,outer[i])))
  }
  assert.equal(errors.length,28)
  const stats=(samples:number[])=>{
    const mean=samples.reduce((a,b)=>a+b,0)/samples.length,max=Math.max(...samples)
    const limit=samples===errors?[1.08,2.4]:[.5,.92]
    assert.ok(mean<limit[0]&&max<limit[1],'blade projection '+mean+'/'+max)
    return mean.toFixed(2)+'/'+max.toFixed(2)
  }
  return 'edges '+stats(errors)+(slots.length?', recess '+stats(slots):'')
}

// Find the target corners among real quads on the outside section in the
// near photograph. Keep the correspondence fixed for the 2023 view.
function compareStair(candidates:Vec[]){
  function pixels(key:'summer'|'opening',values:number[][]){
    const {scale,offset,size}=stair[key]
    return values.map(xy=>xy.map((v,i)=>(v/scale+offset[i])*study[key].viewport[i]/size[i]))
  }
  const dist=(key:'summer'|'opening',pt:Vec,mark:number[])=>{
    const [u,v]=poolPixel(study[key],pt)
    return Math.hypot(u-mark[0],v-mark[1])
  }
  const used=new Set<string>(),errors:number[]=[]
  const section=(line:number[][])=>pixels('summer',line).map(xy=>{
    const best=candidates.reduce((a,b)=>dist('summer',a,xy)<dist('summer',b,xy)?a:b)
    used.add(best.join(','))
    errors.push(dist('summer',best,xy))
    return best
  })
  section(stair.summer.top)
  const low=section(stair.summer.bottom)
  assert.equal(used.size,12)
  const test=pixels('opening',stair.opening.bottom).map((xy,i)=>dist('opening',low[i],xy))
  const worst=[Math.max(...errors),Math.max(...test)]
  assert(worst[0]<.66&&worst[1]<3.48,'stair corners '+worst)
  return worst.map(x=>x.toFixed(2)).join('/')
}

function stairRays(root:T.Group,detail:boolean){
  const lowerFace=root.children.filter(o=>o.name==='plaster')
  const steps=root.children.filter(o=>o.name==='stone')
  const ray=new T.Raycaster(),up=new T.Vector3(0,1,0),down=up.clone().negate()
  let probes=0,worst=0
  const hit=(u:number,v:number,target:number,under:boolean)=>{
    ray.set(new T.Vector3(...p(u,under?floor+.02:7.8,v)),under?up:down)
    const point=ray.intersectObjects(under?lowerFace:steps,false)[0]?.point
    assert(point,'open stair at '+[u,v])
    worst=Math.max(worst,Math.abs(point.y-floor-target))
    probes++
  }
  for(const u of [-38.37,-38.14,-36.78]){
    for(let i=0;i<=58;i++){
      const v=-17.81+i*.2
      let target=sectionHeight(stairSoffit,v)
      if(u===-36.78&&v>-12.98&&v<-9.45){
        // On the pier axis the first upward hit is the inclined support.
        const toe=v<-12.03?-12.98:-12.03
        target=2.772*(v-toe)/2.58
      }
      hit(u,v,target,true)
    }
    for(const {from,to,count,top,base} of stairRuns){
      for(let j=0;j<count;j++){
        const pos=(j+.5)/count
        hit(u,from+(to-from)*pos,base+(top-base)*(detail?(j+1)/count:pos),false)
      }
    }
    hit(u,-16.4,1.38,false)
    hit(u,-11,3.29,false)
  }
  assert(worst<.007,'height mismatch on stair '+worst)
  return probes+' rays, max '+worst.toFixed(4)+' m'
}

function checkLanding(root:T.Group,ground:Ground,detail:boolean){
  const cycles:OBB[]=[],others:OBB[]=[]
  const mat=new T.Matrix4(),paint=new T.Color(),rotation=new T.Quaternion()
  for(const group of root.children){
    if(!(group instanceof T.InstancedMesh))continue
    for(let i=0;i<group.count;i++){
      group.getMatrixAt(i,mat)
      const pos=new T.Vector3().setFromMatrixPosition(mat)
      const [u,v]=local([pos.x,pos.z])
      if(u< -4||u>6||v<29.3||v>32.2||pos.y>3.5)continue
      const item=new OBB()
      mat.decompose(item.center,rotation,item.halfSize)
      item.halfSize.multiplyScalar(.5)
      item.rotation.setFromMatrix4(mat.makeRotationFromQuaternion(rotation))
      group.getColorAt(i,paint)
      const bike=group.name==='metal-instances'&&[poolCycle.color,0x202029,0xbccbd4].includes(paint.getHex())
      if(bike)cycles.push(item)
      else others.push(item)
    }
  }
  assert.equal(cycles.length,detail?135:31)
  assert(others.length>20)
  for(const piece of cycles){
    // Check a small margin to the wall, glazing, rails, door handles
    // and the metal nosing of each step using actual oriented boxes.
    piece.halfSize.addScalar(.008)
    assert(!others.some(q=>q.intersectsOBB(piece)),'cycle touches the entrance '+piece.center.toArray())
  }
  const down=new T.Vector3(0,-1,0)
  for(const [u,v] of (detail?[[0,.527],[0,-.527],[-.194,-.144]]:[[0,.527],[0,-.527]])){
    const pt=parked.q(u,v)
    assert.equal(ground.at(...pt),null)
    assert.equal(swimHeight(...pt),entranceTop)
    const ray=new T.Raycaster(new T.Vector3(...parked.p(u,entranceTop+.084,v)),down,0,.12)
    const hits=ray.intersectObject(root,true)
    for(const key of ['metal-instances','stone'])
      assert.ok(hits.some(h=>h.object.name===key&&Math.abs(h.point.y-entranceTop)<.005),'pool cycle contact '+[u,v,key])
  }
}

// March from the stairs right up to the doors, then cast from the
// stopping point into the drawn faces. Sampling along the real walk
// link alone misses both the handles and the broad stone returns.
function checkDoorSpace(root:T.Group,ground:Ground,detail:boolean){
  const front=new T.Vector3(...p(0,0,0)),inward=new T.Vector3(...p(0,0,-1)).sub(front)
  const ray=new T.Raycaster()
  ray.far=.6
  let rays=0,nearest=1
  for(const flight of entrances){
    const {x,rails}=flight
    // The second flight's middle handrail stops pedestrians before the handles.
    const handle=detail?.333:.52
    const targets=flight===entry?
      [[-2.05,.52],[-1.081,.431],[-.938,handle],[0,.431],[.938,handle],[1.224,handle],[2.84,.3395],[3.18,.3395]]:
      [[-1.168,.431],[-.44,.52],[.44,.52],[1.168,.431]]
    if(flight!==entry&&rails.length===2)targets.push([-.143,handle],[.143,handle])
    for(const [du,gap] of targets){
      const a=q(x+du,31.35),b=q(x+du,29)
      assert.notEqual(ground.at(...a),null)
      const at=ground.move(a,b[0]-a[0],b[1]-a[1])
      const [u,v]=local(at)
      assert.ok(Math.abs(u-x-du)<.0001&&Math.abs(v-(flight===entry?30.205:30.117))<.0001)
      assert.equal(ground.at(...at),entranceTop)
      const back=ground.move(at,a[0]-at[0],a[1]-at[1])
      assert.ok(Math.hypot(back[0]-a[0],back[1]-a[1])<.001)
      for(const h of [1.821,1.985,2.198]){
        ray.set(new T.Vector3(...p(u,h,v)),inward)
        const hit=ray.intersectObject(root,true)[0]
        assert.ok(hit&&hit.distance>=.315,'pool clearance '+[u,v,h,hit?.distance])
        if(h===1.821)assert.ok(Math.abs(hit.distance-gap)<.0001,'pool stop '+[u,v,h,hit.distance,gap])
        nearest=Math.min(nearest,hit.distance)
        rays++
      }
    }
  }
  console.log('Pool entrances',detail?'near':'far',rays,'rays, minimum clearance',nearest.toFixed(4),'m')
}

type Post={u:number;v:number;bottom:Vec;top:Vec}
function compareApproaches(posts:Post[]){
  const lines=entrances.flatMap(({x,rails})=>rails.map(offset=>x+offset))
  assert.equal(lines.length,9)
  assert.equal(posts.length,3*lines.length)
  function rail(i:number,s:number){
    const {rails,x}=entrances[i]
    const offset=rails[(s+1)*(rails.length-1)/2]
    const group=posts.filter(post=>close(post.u,x+offset)).sort((a,b)=>b.v-a.v)
    assert.equal(group.length,3)
    return {foot:group[0].bottom,top:group[0].top,bend:group[1].top}
  }
  const error=(key:'summer'|'opening',point:Vec,expected:number[])=>{
    const ref=study[key],image=approaches[key]
    const delta=poolPixel(ref,point).map((v,i)=>
      v-(expected[i]+image.origin[i])*ref.viewport[i]/image.size[i])
    return Math.hypot(...delta)
  }
  const near=approaches.summer.posts.flatMap(m=>{
    const r=rail(m.flight,m.side)
    return (['foot','top','bend'] as const).map(k=>error('summer',r[k],m[k]))
  })
  const far=approaches.opening.footChecks.map(m=>error('opening',rail(m.flight,m.side).foot,m.point))
  const maximum=[Math.max(...near),Math.max(...far)]
  assert.ok(maximum[0]<5.2&&maximum[1]<2.85,'front approach pixels '+maximum)
  console.log('Pool approaches max px',maximum.map(v=>v.toFixed(2)).join('/'))
}

export function checkAquatic(data:Campus,ground:Ground){
  checkSwimStreet(data,ground,poolPixel)
  const block=data.buildings.find(b=>b.kind==='aquatic')!
  assert.deepEqual(block.center,[507.2,-178.39])
  for(const point of block.plan[0]){
    const [u,v]=local(point)
    assert(Math.abs(Math.abs(u)-39.3)<.01&&Math.abs(Math.abs(v)-29.9)<.01)
  }
  const pass=(a:Point,b:Point)=>{
    for(const [start,goal] of [[a,b],[b,a]]){
      const end=ground.move(start,goal[0]-start[0],goal[1]-start[1])
      assert(Math.hypot(end[0]-goal[0],end[1]-goal[1])<.014,'blocked swim route '+local(end))
    }
  }
  pass(swimApproach,q(entry.x-2.05,30.44))
  pass(q(entry.x+2.05,42),q(entry.x+2.05,30.44))
  pass(q(-32.67,28.6),q(-32.67,-30.76))
  pass(q(-40.5,21.74),q(-30.51,21.74))
  pass(q(-40.51,29.63),q(-32.67,29.63))
  pass(q(-17.22,39),q(-17.22,30.31))
  const rooted=([u,,v]:Vec)=>{
    assert(swimBeds.some(([a,b,c,d])=>u>a+.11&&u<b-.11&&v>c+.11&&v<d-.11))
    assert.equal(ground.at(...q(u,v)),null)
  }
  for(const c of swimCrowns)rooted([c.x,c.base,c.v])
  for(const stem of stems)rooted(stem.root)
  for(const c of topiary)assert(c.base>1.75&&c.top>4.8)
  // Walk under the last flight, continue into the arcade and return
  // behind the stair foot. The two lower flights are not a doorway.
  const path=[q(-40.6,-8.26),q(-37.71,-8.26),q(-37.71,-2.54),
    q(-32.7,-2.54),q(-32.7,-21.29),q(-40.9,-24.13)]
  for(let i=1;i<path.length;i++)pass(path[i-1],path[i])
  for(const [u,v] of [[-38.1,-20.5],[-38,-15.24],[-37.2,-11.3]])
    assert.equal(ground.at(...q(u,v)),null)
  for(const z of piers)assert.equal(ground.at(...q(-35.44,z-.56)),null)
  for(const [a,b,c,d] of swimBeds)assert.equal(ground.at(...q((a+b)/2,(c+d)/2)),null)
  for(const {x,foot,half,rails} of entrances){
    for(const du of rails){
      for(const v of [30.16,foot-.51,foot])assert.equal(ground.at(...q(x+du,v)),null)
      // Two beds continue in front of the neighbouring rail. They still
      // block movement until the front kerb is cleared.
      const end=approachBeds.reduce((v,[a,b,,d])=>
        x+du>a-.2&&x+du<b+.2?Math.max(v,d):v,foot)
      if(end>foot)assert.equal(ground.at(...q(x+du,end)),null)
      assert.notEqual(ground.at(...q(x+du,end+.58)),null)
      assert.notEqual(ground.at(...q(x+du*.76,foot+.58)),null)
    }
    for(const du of [-half*.54,half*.54])pass(q(x+du,39),q(x+du,30.32))
  }
  assert.equal(ground.at(...q(-38,-19)),null)
  assert.equal(ground.at(...q(-30.01,21.74)),null)
  for(const detail of [false,true]){
    const mat=new T.MeshBasicMaterial({side:T.DoubleSide})
    const batch=new Batch({use:()=>mat,floor:()=>mat} as unknown as Materials)
    const marks:Record<string,Vec>={},corners:Vec[]=[],posts:Post[]=[]
    const box=batch.box.bind(batch),quad=batch.quad.bind(batch)
    let columns=0,beams=0
    const front:FinEdge[]=[],west:FinEdge[]=[],cuts:FinEdge[]=[]
    const notches:Vec[]=[],upper:Vec[]=[]
    const mounts:{inside:number,outside:number,v:number,y:number}[]=[]
    const rails:{left:number,right:number,u:number,y:number}[]=[]
    batch.box=(xyz,size,c,yaw,s)=>{
      const [u,v]=local([xyz[0],xyz[2]]),[w,h,d]=size
      const y=xyz[1]
      if(close(w,.054)&&close(d,.054)&&close(h,.84)&&v>29.9){
        posts.push({u,v,top:p(u,y+h/2,v),bottom:p(u,y-h/2,v)})
      }
      if(close(w,74.9)&&close(h,.092)){
        marks.tip=p(-w/2,y+h/2,d/2)
        marks.west=p(-w/2,y+h/2,-d/2)
        marks.front=p(w/2,y+h/2,d/2)
      }
      if(close(w,68)&&s==='glass')marks.eave=p(-w/2,y+h/2,d/2)
      if(close(w,1.16)&&close(h,4.84))marks['post'+columns++]=p(u-w/2,y-h/2,v+d/2)
      if(close(h,.069)&&v>29&&w>70)marks.rail=p(u-w/2,y,v)
      if(close(h,4.84)&&close(d,.504)&&v>29&&close(yaw!,swimYaw)){
        const i=Math.round((u-lower.left)/lower.bay)
        if(i<3)marks[['wall','next','bay'][i]]=p(u,y+h/2,v)
      }
      if(close(w,8.16)&&s==='lit')marks.portal=p(u,y+h/2,v+d/2)
      const top=y+h/2
      if(close(w,fins.width)){
        if(close(yaw!,swimYaw)){
          const i=Math.round((u+34)/.85-.65)
          const tip=p(u,top,v+d/2)
          const previous=front[i]
          if(!previous||top>previous.tip[1])front[i]={root:p(u,top,v-d/2),tip}
          if(i<8&&close(d,fins.notch)&&top>12&&top<14)notches[i]=tip
          if(i<8&&d>fins.notch&&y-h/2>12&&y-h/2<14)upper[i]=p(u,y-h/2,v+d/2)
        }
        if(close(yaw!,swimYaw+1.5*Math.PI)){
          const i=Math.round((v+26.25)/.875-.65)
          const previous=west[i]
          if(!previous||top>previous.tip[1])west[i]={root:p(u+d/2,top,v),tip:p(u-d/2,top,v)}
        }
      }
      if(close(yaw!,swimYaw-Math.PI/2)){
        if(close(w,8.78))rails.push({left:v-w/2,right:v+w/2,u:u+d/2,y})
        if(close(w,.082))mounts.push({inside:u+d/2,outside:u-d/2,v,y})
      }
      if(close(h,.192)&&close(d,.396)&&w>4){
        assert.ok(u-w/2>-36.04&&u-w/2<-34.88,'pier/beam overlap')
        beams++
      }
      box(xyz,size,c,yaw,s)
    }
    batch.quad=(a,b,c,d,t,s)=>{
      if(s==='plaster')for(const pt of [a,b,c,d]){
        const [x,z]=local([pt[0],pt[2]])
        if(close(x,-39)&&z<-5.98)corners.push(pt)
      }
      const [u,v]=local([a[0],a[2]])
      if(close(u,-39.3)&&close(v,29.9))marks.soffit=a
      if(close(u,-39.3)&&close(v,-6))marks.farW=a
      const [x,z]=local([d[0],d[2]])
      if(close(x,-38.64)&&close(z,29.24))marks.lip=d
      if(s==='glass'&&close(x,entry.x)&&z>28)marks.arch=d
      quad(a,b,c,d,t,s)
    }
    batch.sign=()=>{}
    aquatic(batch,block,detail)
    const root=batch.build(block.id)
    root.updateMatrixWorld(true)
    assert.equal(columns,5)
    assert.equal(beams,detail?5:0)
    assert.equal(rails.length,2)
    assert.equal(mounts.length,8)
    for(const rail of rails){
      const pins=mounts.filter(m=>close(m.y,rail.y))
      assert.equal(pins.length,4)
      for(const pin of pins){
        assert.ok(close(pin.inside,-34)&&pin.outside<rail.u)
        assert.ok(rail.left<pin.v&&pin.v<rail.right)
        assert.ok(west.some(e=>close(local([e.root[0],e.root[2]])[1],pin.v)))
      }
    }
    assert.deepEqual([front.filter(Boolean).length,west.filter(Boolean).length],[80,60])
    if(detail)for(let i=0;i<8;i++){
      assert.ok(upper[i]&&notches[i]&&close(upper[i][1],notches[i][1]))
      cuts.push({root:notches[i],tip:upper[i]})
    }
    Object.assign(marks,checkSwimName(root,detail))
    marks.glassF=front[79].tip
    marks.glassW=west[0].tip
    const report=(detail?compare(marks)+' ':'')+compareEdges(front,west,cuts)
    console.log('Pool west stair max px',compareStair(corners),stairRays(root,detail))
    compareApproaches(posts)
    checkLanding(root,ground,detail)
    checkDoorSpace(root,ground,detail)
    checkSwimKerbs(root,ground)
    checkSwimWindows(root,detail,poolPixel)
    const targets=root.children.filter(o=>o.name==='stone'||o.name==='paving')
    const ray=new T.Raycaster(),down=new T.Vector3(0,-1,0)
    let max=0,n=0
    for(const {x,half,foot} of entrances)for(const offset of
      (x===entry.x?[-.54,-.375,-.177,.26,.54,.78]:[-.78,-.54,-.26,.26,.54,.78])){
      for(let j=0;j<=86;j++){
        const u=x+half*offset,v=foot-(foot-30.33)*(j+.5)/87
        const level=ground.at(...q(u,v))
        assert.notEqual(level,null)
        ray.set(new T.Vector3(...p(u,1,v)),down)
        const hit=ray.intersectObjects(targets,false)[0]
        assert.ok(hit,'missing swim step '+u+'/'+v)
        max=Math.max(max,Math.abs(level!-hit.point.y))
        n++
      }
    }
    assert.ok(max<.01,'swim stair error '+max)
    const tris=root.children.reduce((sum,o)=>sum+
      ((o as T.Mesh).geometry.index!.count/3)*(o instanceof T.InstancedMesh?o.count:1),0)
    console.log('Aquatic',detail?'near':'far',tris,'triangles',n,'steps',max.toFixed(4),report)
    release(root)
    mat.dispose()
  }
}
