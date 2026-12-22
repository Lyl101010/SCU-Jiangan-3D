import assert from 'node:assert/strict'
import * as T from 'three'
import study from '../data/aquatic.json'
import {views} from '../src/core/views'
import {aquatic} from '../src/model/aquatic'
import {swimFrame,swimYaw,entry,lower,piers,swimBeds,swimApproach} from '../src/model/swimPlan'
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

export function checkAquatic(data:Campus,ground:Ground){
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
  for(const z of piers)assert.equal(ground.at(...q(-35.44,z-.56)),null)
  for(const [a,b,c,d] of swimBeds)assert.equal(ground.at(...q((a+b)/2,(c+d)/2)),null)
  for(const du of entry.rails)assert.equal(ground.at(...q(entry.x+du,32.81)),null)
  assert.equal(ground.at(...q(-38,-19)),null)
  assert.equal(ground.at(...q(-30.01,21.74)),null)
  for(const detail of [false,true]){
    const mat=new T.MeshBasicMaterial({side:T.DoubleSide})
    const batch=new Batch({use:()=>mat,floor:()=>mat} as unknown as Materials)
    const marks:Record<string,Vec>={}
    const box=batch.box.bind(batch),quad=batch.quad.bind(batch)
    let columns=0,front=0,west=0
    batch.box=(xyz,size,c,yaw,s)=>{
      const [u,v]=local([xyz[0],xyz[2]]),[w,h,d]=size
      const y=xyz[1]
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
      if(close(d,.81)&&close(y-h/2,6.414)){
        if(close(yaw!,swimYaw)){
          front++
          marks.glassF=p(u,15.44,v+d/2)
        }
        if(close(yaw!,swimYaw+1.5*Math.PI)){
          if(!west)marks.glassW=p(u-d/2,15.44,v)
          west++
        }
      }
      box(xyz,size,c,yaw,s)
    }
    batch.quad=(a,b,c,d,t,s)=>{
      const [u,v]=local([a[0],a[2]])
      if(close(u,-39.3)&&close(v,29.9))marks.soffit=a
      if(close(u,-39.3)&&close(v,-6))marks.farW=a
      const [x,z]=local([d[0],d[2]])
      if(close(x,-38.64)&&close(z,29.24))marks.lip=d
      if(s==='glass'&&close(x,entry.x)&&z>28)marks.arch=d
      quad(a,b,c,d,t,s)
    }
    batch.sign=(text,xyz,w,h)=>{
      const [u,v]=local([xyz[0],xyz[2]])
      if(text==='未来游泳馆'){
        marks.signL=p(u,xyz[1]+h/2,v-w/2)
        marks.signR=p(u,xyz[1]+h/2,v+w/2)
      }
      if(text.startsWith('FUTURE'))marks.signB=p(u,xyz[1]-h/2,v+w/2)
    }
    aquatic(batch,block,detail)
    const root=batch.build(block.id)
    root.updateMatrixWorld(true)
    assert.equal(columns,5)
    if(detail)assert.deepEqual([front,west],[80,60])
    const report=detail?compare(marks):''
    const targets=root.children.filter(o=>o.name==='stone'||o.name==='paving')
    const ray=new T.Raycaster(),down=new T.Vector3(0,-1,0)
    let max=0,n=0
    for(const offset of [-4.04,-2.05,-.61,.61,2.05,4.04]){
      for(let j=0;j<=86;j++){
        const u=entry.x+offset,v=30.33+j*.04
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
