import {strict as assert} from 'node:assert'
import * as T from 'three'
import {views} from '../src/core/views'
import {frame} from '../src/model/api'
import {rimSections} from '../src/model/libraryRim'
import study from '../data/library-arc-piers-study.json'
import lens from '../data/library-covers-study.json'

const front=frame([-107.5,88.225],Math.atan2(60.63,62.72))
const [w,h]=lens.crop,[x0,y0]=study.crop
const view=views.libraryAerial
const camera=new T.PerspectiveCamera(view.fov,w/h,.1,1100)
camera.position.fromArray(view.eye)
camera.lookAt(...view.aim)
camera.updateMatrixWorld()
function screen(p:T.Vector3){
  const {x,y}=p.clone().project(camera)
  return [(lens.size[0]+w*x)/2-x0,(lens.size[1]-h*y)/2-y0]
}

type Anchor=(x:number,y:number,z:number)=>T.Vector3
const mean=(a:number[])=>a.reduce((s,v)=>s+v,0)/a.length

export function libraryPiersCheck(group:T.Group,point:Anchor){
  // Repeat the reading in the actual rendered mesh, including its joins.
  const arc=rimSections[2]
  const scores:string[]=[]
  for(const key of ['top','bottom'] as const){
    const projected=arc.map(q=>screen(point(q.x,key==='top'?q.h:27.14,q.z)))
    const errors=study[key].map(([x,y])=>{
      const i=projected.findLastIndex(p=>p[0]<x)
      assert.ok(i>=0&&i+1<projected.length)
      const [a,b]=projected[i],[c,d]=projected[i+1]
      return Math.abs(b+(d-b)*(x-a)/(c-a)-y)
    })
    scores.push(mean(errors).toFixed(2)+'/'+Math.max(...errors).toFixed(2))
    assert.ok(mean(errors)<(key==='top'?4.78:1.74)&&Math.max(...errors)<(key==='top'?8.52:5.37),key+' '+scores)
  }
  assert.ok(Math.min(...arc.map(q=>q.h-27.14))>1.45)

  // Intersect all surfaces along five verticals through each support.
  // Detect the cap and base even when they are inside the slab. At the
  // lake end a sloping roof crosses these lines below the flat deck.
  const stations=[[6,8,10],[0,2,4,6,8,10,12,14,16],[0,2,4,6,8,9,10,11,12,13,14,16,18],[0]]
  const ray=new T.Raycaster(),down=new T.Vector3(0,-1,0)
  const feet:number[]=[]
  let rays=0
  for(const [part,ids] of stations.entries())for(const i of ids){
    const q=rimSections[part][i],x=q.x-.23*q.dx,z=q.z-.23*q.dz
    const bottom=z< -61.12?25.47:25.755
    for(const [dx,dz] of [[0,0],[.16,0],[-.16,0],[0,.16],[0,-.16]]){
      const p=new T.Vector3(...front.p(x+dx,27.52,z+dz))
      ray.set(p,down)
      const hits=ray.intersectObject(group,true).map(v=>v.point.y)
      const at=(y:number)=>hits.some(value=>Math.abs(value-y)<.002)
      assert.ok(at(bottom)&&at(27.186),'incomplete pier '+[part,i,dx,dz,hits])
      assert.ok(at(27.14),'missing bearing '+[part,i,dx,dz,hits])
      const surface=hits.find(y=>y<26&&y>bottom+.008)
      assert.ok(surface,'detached base '+[part,i,dx,dz,hits])
      if(!dx&&!dz&&part===2&&i>=9){
        const [u,v]=screen(p.setY(surface))
        const [a,b]=study.feet[feet.length]
        feet.push(Math.hypot(u-a,v-b))
      }
      rays++
    }
  }
  assert.equal(rays,130)
  assert.equal(feet.length,8)
  assert.ok(mean(feet)<2.96&&Math.max(...feet)<3.55,'column foot positions '+feet)
  console.log('Low arc top/bottom px',scores.join(' '),'eight feet',mean(feet).toFixed(2),Math.max(...feet).toFixed(2),rays,'seat rays')
}
