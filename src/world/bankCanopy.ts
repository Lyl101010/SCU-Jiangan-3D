import * as T from 'three'
import type {Campus} from '../core/types'
import {bankPlants,type BankPlant} from '../model/bankPlants'
import {shoreSlopes} from '../model/shore'
import type {Plant,Planting} from './planting'

/** A single herb or small shrub stands in for a patch once its crossed
 * sprigs are too small. Keep a real root on a real triangle. A centroid
 * could land on a step or out in the lake at a convex corner. */
export function bankCanopy(data:Campus){
  const cells=new Map<number,BankPlant>()
  for(const strip of shoreSlopes(data)){
    const library=strip.profile.seed===1
    for(const p of bankPlants(strip)){
      const [x,,z,h,,,,cell,,special]=p
      // Leave the matched autumn beds and steps to their own geometry.
      if(special)continue
      const meadow=library&&z>89
      if(h<(meadow?.34:cell<3?.57:.66))continue
      const size=meadow?1.2:1.62
      const key=Math.floor(x/size)*4096+Math.floor(z/size)+(meadow?1e7:0)
      const other=cells.get(key)
      if(!other||h*(cell<3?1.2:1)>other[3]*(other[7]<3?1.2:1))cells.set(key,p)
    }
  }
  return [...cells.values()]
}

/** Reuse the resident shrub atlas and normal foliage program. No close
 * tree geometry or leaf textures are requested by an aerial view. */
export class BankCanopy{
  readonly root=new T.Group()
  private samples:BankPlant[]=[]
  private size=new Float32Array(0)
  private patch?:ReturnType<Planting['make']>
  private bounds=new T.Box3()
  private eye=new T.Vector3()
  private lens=0
  private detailed=false
  constructor(private data:Campus,private trees:Planting){
    this.root.name='湖岸远景'
    this.root.layers.set(1)
    for(const b of data.banks)for(const [x,z] of b.rows)this.bounds.expandByPoint(this.eye.set(x,0,z))
    this.bounds.expandByScalar(42)
  }
  private build(){
    this.samples=bankCanopy(this.data)
    const plants=this.samples.map(([x,,z,h,,,,cell]):Plant=>[x,z,h,cell<3?6:7])
    this.size=new Float32Array(plants.length)
    const mesh=this.patch=this.trees.make(plants)
    mesh.name='明远湖 · 远岸草丛'
    mesh.layers.set(1)
    const a=mesh.geometry.attributes
    for(const [i,[x,y,z,h,,,,cell,hue]] of this.samples.entries()){
      // The open field meets trees along a sloping edge. Break up the
      // straight cross-section without moving any of the surveyed shore.
      const fringe=z-108.3+(x+229.2)*.6+2*Math.cos(x*.43)+1.6*Math.sin(z*.66)
      const border=z>86&&x> -240&&x< -126&&z<149?T.MathUtils.smoothstep(fringe,-2,14):1
      const shrub=cell<3
      const k=.81+.37*hue
      this.size[i]=h*(shrub?1.19:1.05)*(.44+.56*border)
      a.profile.setXY(i,y-.055*h,shrub?1.22:1.55)
      if(shrub)a.pigment.setXYZ(i,.59*k,.77*k,.58*k)
      else a.pigment.setXYZ(i,(cell===3?1.10:.66)*k,.86*k,.53*k)
    }
    if(a.stem instanceof T.BufferAttribute)a.stem.setUsage(T.DynamicDrawUsage)
    this.root.add(mesh)
    this.lens=0
  }
  update(cam:T.PerspectiveCamera,frustum:T.Frustum,near:boolean,fast:boolean){
    const eye=cam.position,lens=Math.min(1,1.86/cam.projectionMatrix.elements[5])
    const distance=this.bounds.distanceToPoint(eye)*lens
    this.root.visible=!fast&&distance<423&&frustum.intersectsBox(this.bounds)
    if(!this.root.visible){
      if(this.patch&&distance>525){
        this.patch.removeFromParent()
        this.patch.geometry.dispose()
        this.patch=undefined
        this.samples=[]
        this.size=new Float32Array(0)
      }
      return
    }
    if(!this.patch)this.build()
    if(near===this.detailed&&lens===this.lens&&this.eye.distanceToSquared(eye)<1)return
    this.eye.copy(eye);this.detailed=near;this.lens=lens
    const stem=this.patch!.geometry.attributes.stem
    const fade=T.MathUtils.smoothstep
    let any=false
    for(let i=0;i<this.samples.length;i++){
      const [x,y,z,h]=this.samples[i]
      const d=lens*Math.hypot(eye.x-x,eye.y-y,eye.z-z)
      const reach=Math.min(189,78+h*222)
      const enter=near?fade(d,reach*.69,reach*.93):fade(d,21,54)
      const size=this.size[i]*enter*(1-fade(d,230+h*82,420))
      stem.setZ(i,size)
      if(size>0)any=true
    }
    stem.needsUpdate=true
    this.patch!.visible=any
  }
}
