import type {Campus,Polygon,Vec} from '../core/types'
import {gradeAt} from '../core/grades'
import placements from '../../data/river-garden.json'
import {at,type Pass} from './placeFrame'
import {riverBeds} from './riverBeds'
import {riverSite} from './riverPlan'
import {riverRailing} from './riverRail'
import type {Model} from './api'

const green=0x267463,foot=0x375c4c,trim=0x569980,light=0xffedb9
const row=(data:Campus,[x,z]:number[])=>{
  const y=gradeAt(riverSite(data).walkable,x,z)
  if(y===undefined)throw Error('Missing river slope at '+[x,z])
  return y
}
const bulb=2.342
export const riverBulbs=(data:Campus):Vec[]=>placements.lamps.map(([x,z])=>[x,row(data,[x,z])+bulb,z])

function fittings(data:Campus,pass:Pass){
  const {m,detail}=pass
  riverBeds(pass,data)
  for(const [x,z,yaw] of placements.lamps){
    const {barrier,p,box}=at(pass,[x,z],yaw)
    barrier(0,0,.36,.36)
    if(!m)continue
    const y=row(data,[x,z])
    box(0,y+.013,0,.356,.223,.356,0x847765)
    m.cylinder(p(0,y+1.14,0),.046,2.18,green,'metal',.027,detail?9:5)
    m.cylinder(p(0,y+bulb,0),.102,.24,light,'lit',.207,detail?16:7)
    m.cylinder(p(0,y+2.494,0),.342,.085,green,'metal',.157,detail?16:7)
    if(!detail)continue
    m.cylinder(p(0,y+.166,0),.139,.09,foot,'metal',.112,10)
    m.cylinder(p(0,y+.337,0),.094,.256,green,'metal',.051,10)
    for(const level of [.223,.434,2.071])m.cylinder(p(0,y+level,0),level<.3?.111:.066,.039,trim,'metal')
    m.cylinder(p(0,y+2.159,0),.063,.159,foot,'metal',.137)
    m.cylinder(p(0,y+2.442,0),.325,.025,trim,'metal',.341,16)
    m.cylinder(p(0,y+2.545,0),.109,.056,foot,'metal',.067,10)
    for(let i=0;i<5;i++){
      const a=i*Math.PI*2/5,cos=Math.cos(a),sin=Math.sin(a)
      m.beam(p(cos*.115,y+2.221,sin*.115),p(cos*.21,y+2.465,sin*.21),.016,.016,foot)
    }
  }
  for(const [x,z,yaw] of placements.benches){
    const {barrier,box,p}=at(pass,[x,z],yaw)
    barrier(0,0,1.83,.56)
    if(!m)continue
    const y=row(data,[x,z]),slats=[0x905e3b,0xad7347,0x885538,0xaf7449,0x956241]
    for(const u of [-.633,.633]){
      box(u,y+.168,0,.107,.45,.447,0x534f44,'metal')
      box(u,y+.385,0,.116,.067,.553,0x3d5049,'metal')
      m.beam(p(u,y+.364,-.176),p(u,y+.867,-.285),.067,.055,0x384c44)
    }
    if(!detail){
      box(0,y+.441,0,1.805,.052,.514,slats[2],'wood')
      box(0,y+.728,-.196,1.805,.26,.042,slats[3],'wood')
      continue
    }
    for(let j=0;j<5;j++)box(0,y+.444,(j-2)*.107,1.799,.05,.093,slats[j],'wood')
    for(let j=0;j<3;j++)box(0,y+.614+.099*j,-.192-.02*j,1.799,.084,.056,slats[j+1],'wood')
    for(const u of [-.633,.633])for(const v of [-.214,.214])
      m.cylinder(p(u,y+.473,v),.011,.013,0x686c67,'metal',.012,6)
  }
  for(const [x,z,yaw] of placements.markers){
    const {barrier,box}=at(pass,[x,z],yaw)
    barrier(0,0,.533,.12)
    if(!m)continue
    const y=row(data,[x,z])
    box(0,y+.507,0,.037,1.27,.037,0x697569,'metal')
    box(0,y+1.095,0,.539,.327,.046,0x315869,'metal')
    // Only the coloured panel is legible from the bridge.
    if(detail)box(0,y+.973,.024,.496,.021,.004,0xadcebd,'metal')
  }
}
export function riverside(m:Model,data:Campus,detail:boolean){
  riverRailing(m,data,detail)
  fittings(data,{m,detail})
}
export function riverReservations(data:Campus){
  const obstacles:Polygon[]=[]
  fittings(data,{detail:false,obstacles})
  return obstacles
}
