import type {Point,Polygon,Vec} from '../core/types'
import {frame,type Model,type Surface} from './api'

export type Volume=(shape:Polygon,bottom:number,top:number)=>void
export type Pass={m?:Model;detail:boolean;obstacles?:Polygon[];volume?:Volume}
// Mark only the parts of the model that actually touch the walking surface.
// Generating the collision pass never builds meshes, textures or canvas signs.
export function at(pass:Pass,origin:Point,yaw:number){
  const {p,q}=frame(origin,yaw)
  const footprint=(u:number,v:number,w:number,d:number):Polygon=>[[
    q(u-w/2,v-d/2),q(u+w/2,v-d/2),q(u+w/2,v+d/2),q(u-w/2,v+d/2)
  ]]
  const volume=(u:number,v:number,w:number,d:number,bottom:number,top:number)=>
    pass.volume?.(footprint(u,v,w,d),bottom,top)
  const barrier=(u:number,v:number,w:number,d:number,top?:number)=>{
    pass.obstacles?.push(footprint(u,v,w,d))
    if(top!==undefined)volume(u,v,w,d,0,top)
  }
  const box=(u:number,y:number,v:number,w:number,h:number,d:number,c:number,
             surface:Surface='stone',solid=false)=>{
    if(solid)barrier(u,v,w,d,y+h*.5)
    pass.m?.box(p(u,y,v),[w,h,d],c,yaw,surface)
  }
  const beam=(a:Vec,b:Vec,t:number,c:number,h=t,surface:Surface='metal')=>
    pass.m?.beam(p(...a),p(...b),t,h,c,surface)
  return {p,q,yaw,box,barrier,beam,volume}
}
export type Site=ReturnType<typeof at>
