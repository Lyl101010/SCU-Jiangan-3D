import * as T from 'three'

type Mesh=T.Mesh<T.BufferGeometry,T.Material>
type Boxes=T.InstancedMesh<T.BufferGeometry,T.Material>
type Piece={mesh:Mesh,center:T.Vector3,z:number}

const attributes=['position','normal','color','uv']
const identity=new T.Matrix4()

/** Build a common vertex table, keeping the separate draw indices and
 * culling bounds of each building. Moving views use those indices directly.
 * Only the short list of indices to draw needs a second buffer. */
function surfaces(items:Mesh[]){
  const geometry=new T.BufferGeometry()
  const count=items.reduce((n,m)=>n+m.geometry.attributes.position.count,0)
  if(count>65535)return
  let offset=0,length=0
  for(const {geometry:g} of items){
    if(!g.boundingBox)g.computeBoundingBox()
    if(!g.boundingSphere)g.computeBoundingSphere()
    const indices=g.index!
    for(let i=0;i<indices.count;i++)indices.array[i]+=offset
    offset+=g.attributes.position.count
    length+=indices.count
  }
  for(const key of attributes){
    const size=items[0].geometry.attributes[key].itemSize
    const array=new Float32Array(count*size)
    const full=new T.BufferAttribute(array,size)
    offset=0
    for(const {geometry:g} of items){
      const part=g.attributes[key]
      array.set(part.array,offset)
      offset+=part.array.length
      g.setAttribute(key,full)
    }
    geometry.setAttribute(key,full)
  }
  const index=new T.BufferAttribute(new Uint16Array(length),1).setUsage(T.DynamicDrawUsage)
  geometry.setIndex(index)
  const mesh=new T.Mesh(geometry,items[0].material)
  return {mesh,write(parts:Piece[]){
    let used=0
    for(const part of parts){
      const src=part.mesh.geometry.index!
      index.array.set(src.array,used)
      used+=src.count
    }
    update(index,used)
    geometry.setDrawRange(0,used)
  }}
}

function update(a:T.BufferAttribute,n:number){
  a.clearUpdateRanges()
  a.addUpdateRange(0,n)
  a.needsUpdate=true
}

function boxes(items:Boxes[]){
  const n=items.reduce((s,m)=>s+m.count,0)
  const mesh=new T.InstancedMesh(items[0].geometry,items[0].material,n)
  const colours=mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(n*3),3)
  const matrices=mesh.instanceMatrix
  for(const a of [colours,matrices])a.setUsage(T.DynamicDrawUsage)
  return {mesh,write(parts:Piece[]){
    let used=0
    for(const part of parts){
      const src=part.mesh as Boxes
      matrices.array.set(src.instanceMatrix.array,used*16)
      colours.array.set(src.instanceColor!.array,used*3)
      used+=src.count
    }
    update(matrices,used*16)
    update(colours,used*3)
    mesh.count=used
  }}
}

function collect(roots:T.Group[]){
  const faces=new Map<T.Material,Mesh[]>(),cubes=new Map<T.Material,Mesh[]>()
  for(const root of roots){
    root.updateMatrixWorld(true)
    for(const o of root.children){
      if(!(o instanceof T.Mesh)||!o.frustumCulled||!o.receiveShadow||o.renderOrder||
         o.children.length||o.userData.stationary||!o.matrixWorld.equals(identity))continue
      const m=o.material,g:T.BufferGeometry=o.geometry
      if(Array.isArray(m)||m.transparent||!m.depthTest||!m.depthWrite)continue
      const instanced=o instanceof T.InstancedMesh
      if(instanced){
        if(!o.userData.fixedBoxes||o.count!==o.instanceMatrix.count||o.count!==o.instanceColor?.count)continue
      }else if(!o.userData.fixedSurface||!g.index||g.groups.length||g.drawRange.start||
               g.drawRange.count!==Infinity||Object.keys(g.attributes).length!==4||
               attributes.some(k=>!(g.attributes[k]?.array instanceof Float32Array)))continue
      const map=instanced?cubes:faces
      const list=map.get(m)
      if(list)list.push(o)
      else map.set(m,[o])
    }
  }
  return [...faces.values(),...cubes.values()].flatMap(items=>{
    if(items.length<8)return []
    const cube=items[0] instanceof T.InstancedMesh
    if(cube&&items.some(m=>m.geometry!==items[0].geometry))return []
    const batch=cube?boxes(items as Boxes[]):surfaces(items)
    if(!batch)return []
    const {mesh}=batch
    mesh.name='远楼 · '+items[0].name
    mesh.receiveShadow=true
    mesh.frustumCulled=false
    mesh.visible=false
    const pieces:Piece[]=items.map(mesh=>{
      const body=mesh instanceof T.InstancedMesh?mesh:mesh.geometry
      if(!body.boundingSphere)body.computeBoundingSphere()
      return {mesh,center:body.boundingSphere!.center,z:0}
    })
    return [{...batch,pieces,parts:[] as Piece[],previous:[] as Piece[]}]
  })
}

const depthOrder=(a:Piece,b:Piece)=>a.z-b.z||a.mesh.id-b.mesh.id

/** A selection lives for a single render of one camera. The lake, wet road,
 * main camera and each refinement pass may have different masks. Objects
 * seen by an updating shadow map keep their original shadow and colour draws. */
export class StaticBuildings{
  readonly root=new T.Group()
  private groups:ReturnType<typeof collect>
  private matrix=new T.Matrix4()
  private frustum=new T.Frustum()
  private projected=new T.Vector4()
  constructor(roots:T.Group[]){
    this.groups=collect(roots)
    this.root.name='远景楼群'
    this.root.visible=false
    for(const g of this.groups)this.root.add(g.mesh)
  }
  select(camera:T.Camera,shadow?:T.Frustum){
    const worldToClip=this.matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    const frustum=this.frustum.setFromProjectionMatrix(worldToClip)
    for(const g of this.groups){
      const {pieces,parts,mesh,previous}=g
      parts.length=0
      for(const piece of pieces){
        const o=piece.mesh
        if(!o.parent?.visible||!o.visible||!o.layers.test(camera.layers)||o.material!==mesh.material||
           !frustum.intersectsObject(o)||shadow&&o.castShadow&&shadow.intersectsObject(o))continue
        // Match r180's opaque depth ordering within this material.
        const v=piece.center
        piece.z=this.projected.set(v.x,v.y,v.z,1).applyMatrix4(worldToClip).z
        parts.push(piece)
      }
      if(parts.length<3)continue
      parts.sort(depthOrder)
      if(parts.length!==previous.length||parts.some((p,i)=>p!==previous[i])){
        g.write(parts)
        previous.length=0
        for(const p of parts)previous.push(p)
      }
      mesh.layers.mask=camera.layers.mask
      mesh.visible=this.root.visible=true
      for(const p of parts)p.mesh.visible=false
    }
  }
  restore(){
    if(!this.root.visible)return
    for(const {mesh,parts} of this.groups)if(mesh.visible){
      for(const p of parts)p.mesh.visible=true
      mesh.visible=false
    }
    this.root.visible=false
  }
}
