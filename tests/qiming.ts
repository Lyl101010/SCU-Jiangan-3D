import assert from 'node:assert/strict'
import * as T from 'three'
import {Batch,release} from '../src/model/batch'
import {qiming} from '../src/model/teaching'
import {midDoor} from '../src/model/qimingArcade'
import {frame} from '../src/model/api'
import type {Ground} from '../src/navigation/ground'
import type {Campus, Point} from '../src/core/types'
import type {Materials} from '../src/world/materials'

const {p,q,local}=frame([-62.49,197.81],Math.atan2(-79.89,-110.65))
const distance=(a:Point,b:Point)=>Math.hypot(a[0]-b[0],a[1]-b[1])

export function checkQiming(data:Campus,ground:Ground){
  const building=data.buildings.find(b=>b.kind==='qiming')!
  for(const detail of [false,true]){
    const mat=new T.MeshBasicMaterial({side:T.DoubleSide})
    const model=new Batch({use:()=>mat,floor:()=>mat} as unknown as Materials)
    const piers:number[]=[]
    const box=model.box.bind(model)
    model.sign=()=>{}
    model.box=(pos,size,c,...args)=>{
      const [u,v]=local([pos[0],pos[2]])
      if(v> -1.18&&v<-.51&&size[1]>3.9&&size[1]<4&&u<29&&size[0]<.55)piers.push(u)
      box(pos,size,c,...args)
    }
    qiming(model,building,detail)
    assert.equal(piers.length,7)
    const root=model.build(building.id)
    root.updateMatrixWorld(true)
    const ray=new T.Raycaster()
    const down=new T.Vector3(0,-1,0)
    const target=root.children.filter(o=>o.name==='paving')
    const physical=(u:number,v:number)=>{
      ray.set(new T.Vector3(...p(u,1,v)),down)
      return ray.intersectObjects(target,false)[0]?.point.y
    }
    const pass=(u:number,v:number,x:number,z:number)=>{
      const a=q(u,v),b=q(x,z)
      const end=ground.move(a,b[0]-a[0],b[1]-a[1])
      assert.ok(distance(end,b)<.02,'blocked at '+local(end))
    }
    let maxError=0
    for(let i=0;i<piers.length;i++){
      const x=piers[i]
      assert.equal(ground.at(...q(x,-.83)),null)
      if(!i)continue
      const u=(piers[i-1]+x)/2
      pass(u,2,u,-2.19)
      pass(u,-2.19,u,2)
      assert.equal(ground.at(...q(u,-2.91)),null)
      for(let j=0;j<=70;j++){
        const v=-.159-j*.032
        const height=ground.at(...q(u,v))
        assert.notEqual(height,null)
        const floor=physical(u,v)
        assert.ok(floor!==undefined,'missing tread '+u+'/'+v)
        maxError=Math.max(maxError,Math.abs(floor-height!))
      }
    }
    pass(piers[0]+.7,-2.08,piers.at(-1)!-.7,-2.08)
    pass(piers.at(-1)!-.7,-2.08,piers[0]+.7,-2.08)
    pass(midDoor,6.57,midDoor,-2.35)
    assert.ok(maxError<.09,'stair mismatch '+maxError)
    const triangles=root.children.reduce((n,o)=>{
      const g=(o as T.Mesh).geometry
      return n+(g.index!.count/3)*(o instanceof T.InstancedMesh?o.count:1)
    },0)
    console.log('Qiming',detail?'near':'far',triangles,'triangles, 6 clear bays, tread error',maxError.toFixed(3),'m')
    release(root)
    mat.dispose()
  }
}
