import type {Polygon} from '../core/types'
import type {Model} from './api'
import {at,type Pass} from './placeFrame'
import {hillFrame,hillSpec,hillGround,hillYaw,streetKerb} from './hillPlan'
import {palms,type Palm} from './palms'
import {stones} from './hillStone'

const [u,v]=hillSpec.low
const ground=hillGround(...hillFrame.q(u,v))
export const hillBulb=hillFrame.p(u,ground+.576,v)

function fixtures(pass:Pass){
  const {m,detail}=pass
  const lamp=at(pass,hillFrame.q(u,v),hillYaw)
  const [s,t]=hillSpec.pole
  const pole=at(pass,hillFrame.q(s,t),hillYaw)
  lamp.barrier(0,0,.272,.272)
  pole.barrier(0,0,.211,.211)
  if(!m)return
  // Short lawn light. The ribs end underneath the projecting metal lip.
  const ring=(y:number,r:number,h:number,c:number,top=r,lit=false)=>
    m.cylinder(lamp.p(0,ground+y,0),r,h,c,lit?'lit':'metal',top,detail?24:9)
  ring(.214,.139,.615,0x90988f,.135)
  ring(.576,.123,.112,0xffedcc,.12,true)
  ring(.637,.16,.029,0xe7decc,.124)
  if(detail){
    ring(.513,.154,.023,0xb0ad9b,.163)
    ring(.535,.158,.019,0xded1b4,.142)
    ring(.618,.154,.009,0x474643)
    for(let k=0;k<42;k++){
      const a=k*Math.PI/21
      m.box(lamp.p(.137*Math.sin(a),ground+.242,.137*Math.cos(a)),[.008,.525,.009],0xadb4ad,a+hillYaw,'metal')
    }
  }
  const h=hillGround(...hillFrame.q(s,t)),white=0xe4e6e7
  m.cylinder(pole.p(0,h+.496,0),.106,1.076,white,'metal',.098)
  m.cylinder(pole.p(0,h+1.999,0),.058,2.018,white,'metal',.051)
  pole.box(.034,h+3.23,.212,.414,.703,.298,0xd8dfe3,'metal')
  if(!detail)return
  m.cylinder(pole.p(0,h+1.028,0),.118,.049,0xd4d9db,'metal',.073)
  pole.box(.034,h+3.59,.212,.438,.032,.337,white,'metal')
  pole.box(.034,h+3.23,.367,.396,.671,.016,white,'metal')
  pole.box(.189,h+3.2,.386,.022,.039,.024,0x93989b,'metal')
  pole.beam([0,h+2.594,0],[0,h+2.891,.266],.034,white)
  for(let j=0;j<5;j++){
    const y=h+2.965+.029*j
    pole.box(.015,y,.376,.136,.014,.003,0x838387,'metal')
    pole.box(.015,y+.012,.382,.146,.011,.018,white,'metal')
  }
  // The road marking is 12 cm wide and centred at V -5.78. Leave
  // it intact by fitting the grate within the drainage strip.
  const drain=at(pass,hillFrame.q(hillSpec.drain[0],streetKerb+.191),hillYaw)
  drain.box(0,.045,0,.741,.018,.366,0x837d71,'metal')
  drain.box(0,.053,0,.694,.006,.316,0x2d3034,'metal')
  for(let i=-12;i<=12;i++)drain.box(.027*i,.057,0,i?.011:.031,.007,.317,0x75716c,'metal')
  for(const j of [-1,0,1])drain.box(0,.057,j*.102,.686,.005,.011,0x64615b,'metal')
}

export function hillPalms(){
  const sites:Palm[]=[]
  for(const feather of [false,true]){
    const group=feather?hillSpec.cycads:hillSpec.palms
    for(const [i,[u,v,h,r]] of group.entries()){
      const [x,z]=hillFrame.q(u,v)
      sites.push({root:[x,hillGround(x,z),z],h,r,feather,seed:(feather?5014:1419)+113*i})
    }
  }
  return sites
}

function garden(pass:Pass){
  stones(pass)
  fixtures(pass)
  palms(pass,hillPalms())
}
export function hillGarden(m:Model,detail:boolean){garden({m,detail})}
export function hillBarriers(){
  const obstacles:Polygon[]=[]
  garden({detail:false,obstacles})
  return obstacles
}
