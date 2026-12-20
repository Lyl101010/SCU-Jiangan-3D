import * as T from 'three'
import {Triangles} from '../core/geometry'
import type {Vec} from '../core/types'
import {Batch} from './batch'
import {at,type Pass} from './placeFrame'
import {canalAxis,canalYaw} from './canalPlan'
import {canalLamps,type CausewayBlock} from './canalGardenPlan'
import {calendars} from './canalBooks'

const bronze=0x795135,brass=0xc28736

// A lathed root collar, white shaft and five leaf-shaped lanterns. All
// the lamps of a section share one pair of meshes in the detailed view.
function lampBody(detail:boolean){
  const metal=new Triangles(),glass=new Triangles()
  const tube=(x:number,z:number,profile:number[][],n:number,g=metal)=>{
    const at=(i:number,j:number):Vec=>[x+profile[i][0]*Math.cos(j*Math.PI*2/n),
      profile[i][1],z-profile[i][0]*Math.sin(j*Math.PI*2/n)]
    for(let i=1;i<profile.length;i++)for(let j=0;j<n;j++)
      g.quad(at(i-1,j),at(i-1,j+1),at(i,j+1),at(i,j),profile[i][2],.84)
  }
  if(!detail){
    tube(0,0,[[.112,.059],[.058,3.89,0xb1aa96]],5)
    tube(0,0,[[.074,3.68],[.289,3.99,0xcb8d34],[.04,4.384,0xe0b056]],5,glass)
    return {metal,glass}
  }
  tube(0,0,[[.216,.061],[.216,.135,bronze],[.135,.172,brass],[.106,.783,bronze],
    [.12,.811,brass],[.085,.865,bronze],[.056,3.236,0xd3cec1],[.093,3.321,brass],
    [.102,3.615,bronze],[.147,3.665,brass],[.048,3.714,bronze],[.034,4.032,brass]],10)
  for(let j=0;j<5;j++){
    const a=Math.PI*(.25+j*.5),x=j<4?.399*Math.cos(a):0,z=j<4?.399*Math.sin(a):0
    const level=j===4?4.217:3.995
    if(j<4){
      const at=(r:number,y:number,w:number):Vec=>[x*r+w*z,y,z*r-w*x]
      const rib=(r:number,y:number,q:number,h:number,t:number)=>{
        for(const s of [-1,1]){
          metal.quad(at(r,y-t,s*t),at(q,h-t,s*t),at(q,h+t,s*t),at(r,y+t,s*t),bronze)
          metal.quad(at(r,y+s*t,-t),at(q,h+s*t,-t),at(q,h+s*t,t),at(r,y+s*t,t),brass)
        }
      }
      rib(.18,3.55,.663,3.59,.019)
      rib(.663,3.59,1,3.799,.019)
      rib(.17,3.403,.85,3.708,.013)
    }
    tube(x,z,[[.041,level-.249],[.064,level-.19,bronze],[.131,level-.146,brass]],8)
    tube(x,z,[[.129,level-.146],[.148,level-.026,0xd8a13f],[.11,level+.125,0xebbb55],
      [.055,level+.183,0xdeaa4c]],8,glass)
    tube(x,z,[[.056,level+.18],[.034,level+.212,brass],[.008,level+.252,bronze]],8)
  }
  return {metal,glass}
}

export function canalGarden(pass:Pass,block:CausewayBlock){
  calendars(pass,block)
  const {m,detail}=pass
  const f=at(pass,canalAxis.q(0,0),canalYaw)
  const lights=canalLamps.filter(l=>l.u>=block.from&&l.u<block.to)
  for(const {u,v} of lights)f.barrier(u,v,.412,.412,4.469)
  if(!m)return
  if(!(m instanceof Batch)){
    for(const {u,v} of lights){
      m.cylinder(f.p(u,1.96,v),.108,3.82,0xb3ae9c,'metal',.069,5)
      m.cylinder(f.p(u,4.02,v),.287,.595,0xd6a146,'opal',.123,5)
    }
    return
  }
  const bodies=lampBody(detail)
  const units=lights.map(({u,v})=>({
    mat:new T.Matrix4().makeRotationY(canalYaw).setPosition(...canalAxis.p(u,0,v)),color:0xffffff
  }))
  for(const key of ['metal','glass'] as const){
    const g=bodies[key].bake(),surface=key==='metal'?'metal':'opal'
    const label=key==='metal'?'长廊 · 铸铜灯架':'长廊 · 金色灯罩'
    if(detail)m.instances(g,surface,'canal',units,label)
    else m.packed(g,surface,'canal',units,label)
  }
}
