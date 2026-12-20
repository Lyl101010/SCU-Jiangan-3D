import type {Point,Polygon,Vec} from '../core/types'
import {frame,type Model,type Surface} from './api'

export type Pass={m?:Model;detail:boolean;obstacles?:Polygon[]}
// Mark only the parts of the model that actually touch the walking surface.
// Generating the collision pass never builds meshes, textures or canvas signs.
export function at(pass:Pass,origin:Point,yaw:number){
  const {p,q}=frame(origin,yaw)
  const barrier=(u:number,v:number,w:number,d:number)=>{
    if(!pass.obstacles)return
    pass.obstacles.push([[
      q(u-w/2,v-d/2),q(u+w/2,v-d/2),q(u+w/2,v+d/2),q(u-w/2,v+d/2)
    ]])
  }
  const box=(u:number,y:number,v:number,w:number,h:number,d:number,c:number,
             surface:Surface='stone',solid=false)=>{
    if(solid)barrier(u,v,w,d)
    pass.m?.box(p(u,y,v),[w,h,d],c,yaw,surface)
  }
  const beam=(a:Vec,b:Vec,t:number,c:number,h=t,surface:Surface='metal')=>
    pass.m?.beam(p(...a),p(...b),t,h,c,surface)
  return {p,q,yaw,box,barrier,beam}
}
export type Site=ReturnType<typeof at>
