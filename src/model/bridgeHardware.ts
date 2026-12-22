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
  if(to-centres.at(-1)!>.77)centres.push(to-.08)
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

export class RailPosts {
  private placements:{mat:T.Matrix4,color:number}[]=[]
  constructor(private m:Model,private detail:boolean,private deck:number){}
  place(t:number,offset:number,across:boolean){
    const position=across?bridgeFrame.p(offset,this.deck,t):bridgeFrame.p(t,this.deck,offset)
    if(this.detail&&this.m instanceof Batch){
      this.placements.push({mat:new T.Matrix4().makeRotationY(bridgeYaw-(across?Math.PI/2:0))
        .setPosition(...position),color:0xffffff})
      return
    }
    const point=(u:number,r:number,h:number)=>across
      ?bridgeFrame.p(offset-r,this.deck+h,t+u):bridgeFrame.p(t+u,this.deck+h,offset+r)
    for(const [u,r] of [[.064,0],[0,.087]])
      this.m.quad(point(-u,-r,.168),point(u,r,.168),point(u,r,gripY),point(-u,-r,gripY),postTint,'metal')
  }
  finish(){
    if(this.m instanceof Batch&&this.placements.length)
      this.m.instances(bracket(),'metal','long',this.placements,'长桥 · 夹板')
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
