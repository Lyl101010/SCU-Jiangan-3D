import assert from 'node:assert/strict'
import * as T from 'three'
import {views,frameView,type View} from '../src/core/views'
import type { Vec } from '../src/core/types'
import {eyeLevel,type Ground} from '../src/navigation/ground'
import study from '../data/library-grove-study.json'
import grove from '../data/library-grove.json'
import back from '../data/library-back.json'

const {size:[w,h],marks,baseColumns}=study.summer
function camera(aspect:number,v:View=frameView('lakeSummer',aspect)??views.lakeSummer){
  const eye=new T.PerspectiveCamera(v.fov,aspect,.1,950)
  eye.position.fromArray(v.eye)
  eye.lookAt(...v.aim)
  eye.rotateZ(T.MathUtils.degToRad(v.roll||0))
  eye.updateMatrixWorld()
  return eye
}
const lens=camera(w/h)
// Preserve the pre-registration regression on the building geometry and
// original alignment. Separately test the actual view across both buildings.
const prior=camera(w/h,{eye:[-366.968,1.634,13.641],aim:[-193.490,43.749,103.817],fov:52.77854,roll:.45996})

function residuals(subject:string,points:Record<string,T.Vector3>,n:number){
  for(const view of [prior,lens]){
    const errors=Object.entries(marks).flatMap(([k,[x,y]])=>{
      if(!points[k])return []
      const v=points[k].clone()
      if(view===prior&&subject==='Qiming A')v.z+=10
      v.project(view)
      return [Math.hypot((1+v.x)*w/2-x,(1-v.y)*h/2-y)]
    })
    assert.equal(errors.length,n)
    const mean=errors.reduce((a,b)=>a+b,0)/n,peak=Math.max(...errors)
    console.log('Across Mingyuan Lake',view===prior?'previous':'current',subject,n,'mean/max px',mean.toFixed(2),peak.toFixed(2))
    if(view===prior)assert.ok(mean<5.8&&peak<7)
    else assert.ok(mean<(subject==='library'?5.9:6.3)&&peak<.01*w)
  }
}

export function summerLibrary(point:(x:number,y:number,z:number)=>T.Vector3){
  const at=([x,y,z]:number[])=>point(x,y,z)
  // Query the baked library, including the smaller of the two eaves.
  const corners={
    eastBay:at(back.upper.at(-1)!),eastFold:point(4.675,26.075,-74.65),
    waist:at(back.middle[0]),inner:at(back.middle.at(-1)!),
    peak:at(back.right[0]),end:at(back.right.at(-1)!),west:point(-38.39,27,-63.3)
  }
  residuals('library',corners,7)
  const rows=[grove.east,grove.west].map(row=>row.map(([x,z])=>new T.Vector3(x,0,z)))
  for(const view of [prior,lens]){
    const edges=rows.flatMap(row=>{
      const x=row.map(p=>(1+p.clone().project(view).x)*w/2)
      return [Math.min(...x),Math.max(...x)]
    })
    edges.forEach((x,i)=>assert.ok(Math.abs(x-baseColumns[i])<(view===prior?11:15)))
  }
  // Both groups and the main roof must fit even on a narrow touch screen.
  for(const ratio of [.38,.46,.62,.94]){
    const mobile=camera(ratio)
    for(const p of [...rows.flat(),...Object.values(corners)]){
      const v=p.clone().project(mobile)
      assert.ok(Math.abs(v.x)<.96&&Math.abs(v.y)<.86)
    }
  }
}

export function summerQiming(actual:Record<string,Vec>,ground:Ground){
  const points=Object.fromEntries(Object.entries(actual).map(([k,p])=>[k,new T.Vector3(...p)]))
  residuals('Qiming A',points,13)
  assert.equal(ground.at(lens.position.x,lens.position.z),null)
  const {eye:[x,y,z],aim:[a,,b]}=views.lakeBend
  const f=ground.at(x,z)
  assert.ok(f!==null&&Math.abs(f+eyeLevel-y)<.001)
  for(let i=0;i<32;i++){
    const angle=i*Math.PI/16
    const [u,v]=ground.move([x,z],2*Math.cos(angle),2*Math.sin(angle),f)
    assert.ok(Math.hypot(u-x,v-z)>1.99)
  }
  const heading=Math.atan2(b-z,a-x),dx=6*Math.cos(heading),dz=6*Math.sin(heading)
  const [u,v]=ground.move([x,z],dx,dz,f)
  assert.ok(Math.hypot(u-x-dx,v-z-dz)<.02)
}
