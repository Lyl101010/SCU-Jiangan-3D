import * as T from 'three'
import {Triangles} from '../core/geometry'
import type {Vec} from '../core/types'
import type {Model} from './api'
import {Batch} from './batch'
import {bridgeFrame,bridgeYaw} from './axialPlan'

// Dimensions in the bridge frame, heights above the deck. SCU photos
// 1700, 35705 and 35749. The spacing within a railing bay is estimated.
export const mast={first:-.24,pitch:13.4,count:29,v:13.54,height:5.90,arm:4.65,box:5.04}
export const mastU=(index:number)=>mast.first-index*mast.pitch
export const railAxis=13.67,gripY=1.275,railBars=[.38,.604,.828,1.052]
export const railTint=0xdee4e3,postTint=0xbfcacb
// Paired cheeks at the mast, with six regular intermediate supports.
export const forePosts=[-.17,.17,1.35,3.49,5.63,-5.63,-3.49,-1.35]

export function railCentres(from:number,to:number,outer:boolean){
  const regular=(n:number)=>Array.from({length:n+1},(_,i)=>from+.08+(to-from-.16)*i/n)
  if(!outer)return regular(Math.max(1,Math.round((to-from)/2.48)))
  const centres:number[]=[]
  for(let i=0;i<mast.count;i++)for(const x of forePosts){
    const u=mastU(i)+x
    if(u>=from+.064&&u<=to-.064)centres.push(u)
  }
  centres.sort((a,b)=>a-b)
  if(centres[0]-from>.77)centres.unshift(from+.08)
  if(to-centres[centres.length-1]>.77)centres.push(to-.08)
  return centres
}

// Two separate plates bend around the top tube. The negative space
// between the plates shows the lower bars when viewed along the bridge.
function bracket(){
  const g=new Triangles()
  const shape=[
    [.168,.071],[1.167,.071],[1.224,.092],[1.288,.097],
    [1.333,.073],[1.362,.029]
  ]
  for(const sign of [-1,1]){
    const a=sign*.068,b=sign*.039
    for(let i=1;i<shape.length;i++){
      const [lo,r]=shape[i-1],[hi,s]=shape[i]
      const tint=i===1?postTint:railTint
      // Outside and the recessed inner wall of each cheek.
      g.quad([a,lo,-r],[a,lo,r],[a,hi,s],[a,hi,-s],tint,.78)
      if(i===1)g.quad([b,lo,-r],[b,lo,r],[b,hi,s],[b,hi,-s],0x788585,.77)
      for(const k of [-1,1])
        g.quad([a,lo,k*r],[b,lo,k*r],[b,hi,k*s],[a,hi,k*s],tint,.81)
    }
    g.quad([a,1.362,-.029],[b,1.362,-.029],[b,1.362,.029],[a,1.362,.029],railTint)
  }
  return g.bake()
}

// Sorted instances let us move the two limits of the detailed band without
// building any more meshes. The remaining two runs form one cheap draw.
// The original, whole-bridge bounding spheres remain conservative.
class RailBands {
  private cache:Float32Array
  private left=0
  private right:number
  constructor(private shaft:number[],private near:T.InstancedMesh,private far:T.InstancedMesh){
    this.cache=new Float32Array(near.instanceMatrix.array)
    this.right=shaft.length
    far.count=0
    far.visible=false
    for(const mesh of [near,far])mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  }
  update(camera:T.PerspectiveCamera,height:number){
    const eye=camera.position
    const [u,v]=bridgeFrame.local([eye.x,eye.z])
    // Keep the detailed 136 mm double plate while it can occupy about
    // two pixels. Round outwards to avoid changing a batch at each step.
    const range=T.MathUtils.clamp(height*camera.projectionMatrix.elements[5]*.034,32,152)
    const r2=range**2-Math.max(0,Math.abs(v)-14)**2-Math.max(0,eye.y-1.6)**2
    const span=Math.sqrt(Math.max(0,r2))
    const low=4*Math.floor((u-span)/4),high=4*Math.ceil((u+span)/4)
    const {shaft,cache,near,far}=this
    let left=0,right=0
    if(r2>0){
      while(left<shaft.length&&shaft[left]<low)left++
      right=left
      while(right<shaft.length&&shaft[right]<=high)right++
      if(left===right)left=right=0
    }
    if(this.left===left&&this.right===right)return
    this.left=left
    this.right=right
    near.count=right-left
    far.count=shaft.length-near.count
    near.instanceMatrix.array.set(cache.subarray(16*left,16*right))
    far.instanceMatrix.array.set(cache.subarray(0,16*left))
    far.instanceMatrix.array.set(cache.subarray(16*right),16*left)
    for(const mesh of [near,far]){
      mesh.visible=mesh.count>0
      const matrix=mesh.instanceMatrix
      matrix.clearUpdateRanges()
      if(mesh.visible){
        matrix.addUpdateRange(0,16*mesh.count)
        matrix.needsUpdate=true
      }
    }
  }
}
const bands=new WeakMap<T.Group,RailBands>()
export function focusBridge(root:T.Group,camera:T.PerspectiveCamera,height:number){
  bands.get(root)?.update(camera,height)
}

export class RailPosts {
  private pipes:{mat:T.Matrix4,color:number}[]=[]
  private placements:{mat:T.Matrix4,color:number,u:number}[]=[]
  constructor(private m:Model,private detail:boolean,private deck:number){}
  tube(from:number,to:number,offset:number,across:boolean,y:number,r:number){
    const center=(from+to)/2
    const point=(t:number)=>across?bridgeFrame.p(offset,this.deck+y,t):bridgeFrame.p(t,this.deck+y,offset)
    if(!(this.m instanceof Batch)){
      this.m.beam(point(from),point(to),2*r,2*r,railTint)
      return
    }
    // One shared tube with radial normals for every span, including
    // all the short return rails. The cylinder starts out along Y.
    const mat=new T.Matrix4().makeRotationY(bridgeYaw-(across?Math.PI/2:0))
    mat.multiply(new T.Matrix4().makeRotationZ(-Math.PI/2))
      .scale(new T.Vector3(r,to-from,r)).setPosition(...point(center))
    this.pipes.push({mat,color:railTint})
  }
  place(t:number,offset:number,across:boolean){
    const position=across?bridgeFrame.p(offset,this.deck,t):bridgeFrame.p(t,this.deck,offset)
    if(this.detail&&this.m instanceof Batch){
      this.placements.push({mat:new T.Matrix4().makeRotationY(bridgeYaw-(across?Math.PI/2:0))
        .setPosition(...position),color:0xffffff,u:across?offset:t})
      return
    }
    const point=(u:number,r:number,h:number)=>across
      ?bridgeFrame.p(offset-r,this.deck+h,t+u):bridgeFrame.p(t+u,this.deck+h,offset+r)
    for(const [u,r] of [[.064,0],[0,.087]])
      this.m.quad(point(-u,-r,.168),point(u,r,.168),point(u,r,gripY),point(-u,-r,gripY),postTint,'metal')
  }
  finish(){
    if(!(this.m instanceof Batch)||!this.placements.length)return
    const tube=new T.CylinderGeometry(1,1,1,12,1,false)
    tube.setAttribute('color',new T.BufferAttribute(new Float32Array(tube.attributes.position.count*3).fill(1),3))
    this.m.instances(tube,'metal','long',this.pipes,'长桥 · 圆管')
    const strip=new Triangles(),h=gripY+.054
    strip.quad([-.068,.168,0],[.068,.168,0],[.068,h,0],[-.068,h,0],postTint,.84)
    strip.quad([0,.168,-.079],[0,.168,.079],[0,h,.079],[0,h,-.079],postTint,.84)
    const array=this.placements.sort((a,b)=>a.u-b.u)
    const near=this.m.instances(bracket(),'metal','long',array,'长桥 · 夹板')!
    const far=this.m.instances(strip.bake(),'metal','long',array,'长桥 · 远立柱')!
    bands.set(this.m.root,new RailBands(array.map(item=>item.u),near,far))
  }
}

// Local lamp coordinates are positive towards the middle of the bridge.
// The luminous face, glow point and the shadow study use the same centre.
export const faceDrop=.676*.149,faceReach=.692+.737*.149
export function casePoint(i:number,h:number):Vec{
  const size=(h+.139)/.288
  const x=(i===0||i===3?-1:1)*(.148+size*.079)
  const t=(i<2?-1:1)*(.124+size*.083)
  return [x,mast.box+.737*t-.676*h,.692+.676*t+.737*h]
}

export function bridgeMast(m:Model,u:number,side:number,deck:number,detail:boolean){
  const p=(x:number,y:number,r:number)=>bridgeFrame.p(u+x,deck+y,(mast.v-r)*side)
  const box=(h:number,r:number,w:number,y:number,d:number,color:number)=>
    m.box(p(0,h,r),[w,y,d],color,bridgeYaw,'metal')
  if(detail){
    // The heel sits beside the stone sill, leaving the entire path clear.
    box(.085,.048,.249,.17,.119,0x979f9f)
    m.cylinder(p(0,.237,0),.096,.15,0x939e9f,'metal',.091,10)
    m.cylinder(p(0,(mast.height+.302)/2,0),.072,mast.height-.302,railTint,'metal',.055,10)
    for(const [h,r,w] of [[mast.height-.328,.058,.118],[mast.arm,.073,.101],[1.05,.074,.035]])
      m.cylinder(p(0,h,0),r,w,0x626e70,'metal',r,10)
    box(mast.height-.128,.055,.031,.082,.012,0x475356)
  }else box(mast.height/2,0,.133,mast.height,.133,railTint)
  box(mast.arm+.109,.603,.058,.248,.063,0x71797a)
  m.beam(p(0,mast.arm,0),p(0,mast.arm+.074,.627),.064,.081,postTint)
  const corner=(i:number,h:number)=>p(...casePoint(i,h))
  const bands=detail?[-.139,-.075,-.056,.022,.044,.109,.149]:[-.139,.149]
  for(let i=1;i<bands.length;i++){
    const a=bands[i-1],b=bands[i]
    const color=detail&&!(i%2)?0x626d74:0xb9c4c6
    for(let k=0;k<4;k++){
      const j=(k+1)%4
      m.quad(corner(k,a),corner(j,a),corner(j,b),corner(k,b),color,'metal')
    }
  }
  for(const h of [-.139,.149])
    m.quad(corner(0,h),corner(1,h),corner(2,h),corner(3,h),
      h>0?0xffdf9e:postTint,h>0?'lit':'metal')
}
