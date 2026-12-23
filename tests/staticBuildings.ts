import * as T from 'three'
import assert from 'node:assert/strict'
import {Batch} from '../src/model/batch'
import {MovingLandmarks} from '../src/world/movingLandmarks'
import {StaticBuildings} from '../src/world/staticBuildings'
import type {Materials} from '../src/world/materials'

/** Compare the full stream seen by the shaders, including UV seams and
 * the separate per-instance matrix and tint. No depth-buffer assumptions. */
function stream(m:T.Mesh){
  if(m instanceof T.InstancedMesh){
    const transforms=m.instanceMatrix.array,colors=m.instanceColor!.array
    return Array.from({length:m.count},(_,i)=>[
      ...transforms.subarray(i*16,i*16+16),...colors.subarray(i*3,i*3+3)])
  }
  const g=m.geometry,index=g.index!.array,attrs=['position','normal','uv','color']
  const out:number[][]=[]
  for(let i=0;i<Math.min(index.length,g.drawRange.count);i++){
    const v=index[i]
    out.push(attrs.flatMap(key=>{
      const {array,itemSize:n}=g.attributes[key]
      return [...array.subarray(n*v,n*(v+1))]
    }))
  }
  return out
}

export function staticCheck(){
  const walls=new T.MeshStandardMaterial(),rail=new T.MeshStandardMaterial()
  const glass=new T.MeshStandardMaterial({transparent:true})
  const use=(key:string)=>key==='glass'?glass:key==='metal'?rail:walls
  const roots=Array.from({length:14},(_,k)=>{
    const m=new Batch({use} as unknown as Materials)
    const x=(k-7)*12,z=-57-k*1.27
    for(let i=0;i<12;i++){
      const u=x+8*i-44
      m.box([u,2,z],[4,4,1],0xab0095+i+k,k*.14,'stone')
      m.box([u,.4,z],[1,1,3],0xe028c4+i+k,k*.9123,'metal')
    }
    m.box([x,5,z],[3,2,1],0x11559c,.12,'glass')
    return m.build('block-'+k)
  })
  const all=roots.flatMap(o=>o.children) as T.Mesh[]
  const expected=new Map(all.map(m=>[m,stream(m)]))
  const bounds=all.map(m=>(m instanceof T.InstancedMesh?m:m.geometry).boundingSphere!.clone())
  const groups=new StaticBuildings(roots)
  const merged=groups.root.children as T.Mesh[]
  assert.equal(merged.length,2)
  const moving=new MovingLandmarks(roots)
  roots[1].visible=false
  roots[4].traverse(o=>o.layers.set(2))
  roots[8].traverse(o=>o.layers.set(1))
  const camera=new T.PerspectiveCamera(52,1,.1,1000)
  const sun=new T.OrthographicCamera(-28,34,22,-22,.1,380)
  const clip=new T.Matrix4(),frustum=new T.Frustum(),light=new T.Frustum()
  let shadowed=0,joined=0,cropped=0
  for(const x of [0,39,-85,750,40,0]){
    camera.position.x=x
    camera.updateMatrixWorld()
    sun.position.x=x+47
    sun.updateMatrixWorld()
    light.setFromProjectionMatrix(clip.multiplyMatrices(sun.projectionMatrix,sun.matrixWorldInverse))
    frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    for(const movingLayer of [1,2]){
      camera.layers.set(0)
      camera.layers.enable(movingLayer)
      const shadow=movingLayer===1?light:undefined
      const available=all.filter(o=>o.parent!.visible&&o.layers.test(camera.layers)&&frustum.intersectsObject(o))
      const keep=available.filter(o=>o.castShadow&&shadow?.intersectsObject(o))
      shadowed+=keep.length
      for(let iter=0;iter<2;iter++){
        groups.select(camera,shadow)
        for(const o of keep)assert(o.visible,'missing shadow caster')
        for(const o of all)if(!o.visible)assert(available.includes(o)&&o.material!==glass)
        for(const mesh of merged){
          const set=available.filter(o=>o.material===mesh.material&&!keep.includes(o))
          if(set.length<3){
            assert(!mesh.visible&&set.every(o=>o.visible))
            continue
          }
          assert(mesh.visible&&set.every(o=>!o.visible))
          const depth=(m:T.Mesh)=>-(m instanceof T.InstancedMesh?m:m.geometry).boundingSphere!.center.z
          set.sort((a,b)=>depth(a)-depth(b))
          assert.deepEqual(stream(mesh),set.flatMap(o=>expected.get(o)!))
          joined+=set.length
        }
        groups.restore()
        assert(!groups.root.visible&&all.every(o=>o.visible))
      }
    }
    moving.select(frustum)
    for(const m of all)if(m.visible&&m.parent!.visible){
      const before=expected.get(m)!
      const now=stream(m)
      if(now.length<before.length){
        cropped++
        const visible=new Set(before.map(row=>row.join()))
        assert(now.every(row=>visible.has(row.join())),'crossed a coarse building boundary')
      }
    }
    moving.restore()
    for(const [i,m] of all.entries()){
      assert.deepEqual(stream(m),expected.get(m))
      assert(bounds[i].equals((m instanceof T.InstancedMesh?m:m.geometry).boundingSphere!))
    }
  }
  assert(joined&&shadowed&&cropped&&!roots[1].visible)
  console.log('Building batches',joined,'pieces,',shadowed,'shadow casters,',cropped,'motion trims')
}
