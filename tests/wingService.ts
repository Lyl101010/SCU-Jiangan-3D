import assert from 'node:assert/strict'
import * as T from 'three'
import {views} from '../src/core/views'
import study from '../data/wing-service-study.json'

const close=(a:number,b:number)=>Math.abs(a-b)<.00015
const average=(a:number[])=>a.reduce((s,x)=>s+x,0)/a.length

/** Read both sides of each louvre from the final triangles. A change of
 * direction inside a grille should not count as a new architectural bay. */
export function checkServiceWall(root:T.Group,detail:boolean){
  const shot=views.wingLouvres,[w,h]=study.size
  const camera=new T.PerspectiveCamera(shot.fov,w/h,.08,270)
  camera.position.fromArray(shot.eye)
  camera.lookAt(...shot.aim)
  camera.rotateZ(T.MathUtils.degToRad(shot.roll??0))
  camera.updateMatrixWorld()
  const project=(v:T.Vector3)=>{
    const p=v.clone().project(camera)
    return [(1+p.x)*w*.5,(1-p.y)*h*.5]
  }
  const material=detail?'courtVent':'metal'
  const mesh=root.getObjectByName(material) as T.Mesh
  const {position,uv}=mesh.geometry.attributes
  const vertex=(i:number)=>new T.Vector3().fromBufferAttribute(position,i)
  const left:T.Vector3[]=[],right:T.Vector3[]=[]
  let units=0,panels=0
  for(let i=0;i<position.count;i+=4){
    if(detail&&close(uv.getX(i),.011)){units++;continue}
    if(!close(uv.getY(i),0)||!close(uv.getY(i+2),1))continue
    if(uv.getX(i)<.535||uv.getX(i+1)>.964)continue
    if(close(uv.getX(i),.536))left.push(vertex(i))
    if(close(uv.getX(i+1),.963))right.push(vertex(i+2))
    panels++
  }
  assert.equal(units,detail?24:0)
  assert.equal(panels,44,'one grille bends at a mapped corner on each level')
  assert.equal(left.length,40)
  assert.equal(right.length,40)
  const errors:number[]=[],other:number[]=[]
  for(const [k,row] of study.bands.entries()){
    for(const [j,[x,y]] of row.entries()){
      const t=j*4+k,edge=right[t].clone()
      // The lower three observations are the centre of the silver
      // flashing between two storeys. The last is the upper lintel.
      if(k<3)edge.y=(edge.y+left[t+1].y)*.5
      else edge.y+=.036
      const [u,v]=project(edge)
      errors.push(Math.hypot(u-x,v-y))
    }
  }
  for(const {x,y} of study.leftAt){
    for(let j=0;j<10;j++){
      const [a,b]=project(left[4*j])
      const [c,d]=project(left[4*j+3])
      other.push(Math.abs(a+(c-a)*(y-b)/(d-b)-x[j]))
    }
  }
  const checks=[average(errors),Math.max(...errors),average(other),Math.max(...other)]
  console.log('B service wall',detail,'40 corners, 20 widths, mean/max px',checks.map(x=>x.toFixed(2)))
  assert.ok(checks[0]<5.7&&checks[1]<16.4&&checks[2]<1.1&&checks[3]<1.55)
}
