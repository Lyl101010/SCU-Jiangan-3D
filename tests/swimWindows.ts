import assert from 'node:assert/strict'
import * as T from 'three'
import study from '../data/aquatic.json'
import marks from '../data/aquatic-windows.json'
import type {Point,Vec} from '../src/core/types'
import {swimFrame,fins,roof} from '../src/model/swimPlan'

const {local,p}=swimFrame
const pitch=roof.x*2/fins.count
const pos=(a:T.Vector3)=>{
  const [x,z]=local([a.x,a.z])
  return new T.Vector3(x,a.y,z)
}
const point=(m:T.Matrix4,x=0,y=0,z=0)=>pos(new T.Vector3(x,y,z).applyMatrix4(m))
const close=(a:number,b:number)=>Math.abs(a-b)<.00016

/** Check the actual moving panes, sides and arms after batching.
 * Use right-hand frame corners for all comparisons with the photograph.
 */
export function checkSwimWindows(root:T.Group,detail:boolean,pixel:(ref:typeof study.summer,v:Vec)=>Point){
  const glass=root.children.find(o=>o.name==='glass') as T.Mesh|undefined
  const metal=root.children.find(o=>o.name==='metal-instances') as T.InstancedMesh
  const positions=glass?.geometry.getAttribute('position')
  const points:T.Vector3[]=[]
  if(positions)for(let i=0;i<positions.count;i++){
    const a=pos(new T.Vector3().fromBufferAttribute(positions,i))
    if(a.z>roof.z+.04&&a.z<roof.z+.9&&a.y>10.4&&a.y<11.57)points.push(a)
  }
  assert.equal(points.length,detail?32:0)
  if(!detail)return

  const panels:T.Matrix4[]=[]
  for(let i=0;i<metal.count;i++){
    const m=new T.Matrix4()
    metal.getMatrixAt(i,m)
    const a=point(m)
    if(a.z>roof.z&&a.z<roof.z+.89&&a.y>10.39&&a.y<11.59)panels.push(m)
  }
  const error=(v:T.Vector3,pt:number[])=>{
    const [x,y]=pixel(study.summer,p(v.x+.018,v.y,v.z))
    const [w,h]=study.summer.viewport
    return Math.hypot(x-pt[0]*w/marks.size[0],y-pt[1]*h/marks.size[1])
  }
  const bays=[...marks.pair.map(q=>q.bay),...marks.distant.map((_,i)=>32+i*2)]
  const pair:number[]=[],far:number[]=[]
  let gap=1,stays=0
  for(const [index,bay] of bays.entries()){
    const left=-roof.x+(bay+.65)*pitch,right=left+pitch
    const cell=(x:number)=>x>left+.045&&x<right-.045
    const pane=points.filter(v=>cell(v.x)).sort((a,b)=>a.y-b.y)
    assert.equal(pane.length,4,'missing projecting pane '+bay)
    const fixed=panels.filter(m=>cell(point(m).x))
    assert.equal(fixed.length,11,'missing frame or stay '+bay)
    for(const m of fixed)for(const x of [-.5,.5])for(const y of [-.5,.5])for(const z of [-.5,.5]){
      const at=point(m,x,y,z)
      gap=Math.min(gap,at.x-left-fins.width/2,right-fins.width/2-at.x)
      assert(at.z>roof.z,'crosses curtain wall')
    }
    for(const tip of pane.slice(0,2)){
      const hinge=pane.find(b=>close(b.x,tip.x)&&b.y>tip.y+.1)!
      assert(hinge&&close(hinge.distanceTo(tip),.9))
      const arm=fixed.find(m=>point(m,.5).distanceTo(tip)<.00016&&point(m,-.5).y<tip.y-.002)
      assert(arm,'missing arm '+bay)
      const pin=point(arm,-.5)
      const jamb=fixed.find(m=>{
        const centre=point(m)
        return close(centre.x,tip.x)&&close(centre.y,hinge.y-.45)&&centre.z<hinge.z
      })
      assert(jamb)
      // Check the foot lies inside the fixed metal and that the moving
      // end and the hinge are attached to their respective rails.
      const contains=(m:T.Matrix4,v:T.Vector3)=>{
        const a=new T.Vector3(...p(v.x,v.y,v.z)).applyMatrix4(m.clone().invert())
        return Math.max(Math.abs(a.x),Math.abs(a.y),Math.abs(a.z))<.503
      }
      assert(contains(jamb,pin)&&contains(jamb,hinge))
      assert(fixed.some(m=>contains(m,tip)&&contains(m,hinge)))
      stays++
    }
    const outer=pane.slice(0,2).sort((a,b)=>b.x-a.x)[0]
    if(index<marks.pair.length){
      const ref=marks.pair[index]
      const high=pane.slice(2).sort((a,b)=>b.x-a.x)[0]
      const sill=high.clone()
      sill.y-=high.distanceTo(outer)
      pair.push(error(high,ref.hinge),error(sill,ref.sill),error(outer,ref.tip))
    }else far.push(error(outer,marks.distant[index-marks.pair.length]))
  }
  assert(stays===16&&gap>.009)
  assert(Math.max(...pair)<5.1&&Math.max(...far)<2.35)
  console.log('Pool windows',stays,'stays, min mm',(gap*1000).toFixed(2),
    'max px near/distant',Math.max(...pair).toFixed(2),Math.max(...far).toFixed(2))
}
