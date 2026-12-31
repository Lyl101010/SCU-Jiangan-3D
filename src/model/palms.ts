import * as T from 'three'
import type {Vec,Point} from '../core/types'
import {seeded} from '../core/geometry'
import type {Model} from './api'
import {Batch} from './batch'
import {distantFrond,fanLeaf,featherLeaf,spray,type Spray} from './fronds'
import type {Pass} from './placeFrame'

export type Palm={root:Vec;h:number;r:number;feather:boolean;seed:number;raised?:number;flatten?:number;wall?:Vec}

const frond=[0x659239,0x769847,0x548335,0x597d32,0x47732a]
const old=[0x857431,0x8b713c,0x967342,0x7b6a2e]
const leaves=[0x366538,0x406b36,0x4f752f,0x4e793f,0x305d31]
const bark=[0x785f43,0x735c42,0x74583e,0x715741]
const scales=[0x533a28,0x503b26,0x5d3c24,0x60472b]
const tau=2*Math.PI
function stem(pass:Pass,plant:Palm){
  const {root:[x,y,z],h,r,feather,seed}=plant
  const rand=seeded(seed),radius=feather?.124+r*.027:.076+r*.031
  const a=rand()*tau,lean=h*(.036+.182*rand())
  const dx=lean*Math.cos(a),dz=lean*Math.sin(a)
  const bend=(t:number)=>t*(1.584-.584*t)
  const point=(t:number,r:number,angle:number):Point=>[
    x+bend(t)*dx+r*Math.cos(angle),z+bend(t)*dz-r*Math.sin(angle)
  ]
  if(pass.obstacles){
    const fraction=Math.min(1,1.7/h)
    // The visitor may be beside a trunk leaning as much as forty cm.
    // Sweep the trunk up to eye level, including the wider root collar.
    const edge:Point[]=[]
    for(let i=0;i<10;i++){
      const j=tau*i/10
      edge.push(point(dx*Math.cos(j)-dz*Math.sin(j)>0?fraction:0,radius*1.1,j))
    }
    pass.obstacles.push([edge])
  }
  const {m,detail}=pass
  if(m){
    const rings=detail?Math.round(h/(feather?.138:.31)):3,count=detail?12:6
    const c=feather?scales:bark
    let last:Vec[]=[]
    for(let i=0;i<=rings;i++){
      const t=i/rings,w=radius*(.893+.207*Math.pow(1-t,2)+.26*t**6)
      const row=Array.from({length:count},(_,j):Vec=>{
        const [u,v]=point(t,w*(1+.056*Math.cos(i*2+j*3)),tau*(j+.145*Math.sin(i))/count)
        return [u,y+t*h+(i===0?-.136:.028*Math.sin(i*1.94+j)),v]
      })
      if(i)for(let j=0;j<count;j++){
        const k=(j+1)%count
        m.quad(last[j],last[k],row[k],row[j],c[(j+seed+i)%4],'wood',[j/count,h*(i-1)/rings,(j+1)/count,h*t])
      }
      last=row
    }
    const crown:Vec=[x+dx,y+h+.014,z+dz]
    for(let i=0;i<count;i+=2){
      const a=last[i],b=last[(i+1)%count],d=last[(i+2)%count]
      m.quad(crown,a,b,d,c[0],'wood')
    }
  }
  return [x+dx,y+h,z+dz] as Vec
}

function frondOutline(m:Model,{mat,color}:Spray,feather:boolean){
  const p=(x:number,y:number,z:number):Vec=>new T.Vector3(x,y,z).applyMatrix4(mat).toArray()
  const tip=p(0,feather?-.067:-.118,.971)
  if(feather){
    const l=p(-.142,.263,.53),r=p(.142,.263,.53)
    m.quad(p(-.033,0,0),l,r,p(.033,0,0),color,'foliage')
    m.quad(l,p(-.019,-.061,.969),tip,r,color,'foliage')
    return
  }
  const left=p(-.091,.113,.444),right=p(.091,.113,.444)
  const a=p(-.434,-.066,.647),b=p(.434,-.066,.647),peak=p(0,.189,.799)
  m.quad(p(-.021,0,0),left,right,p(.021,0,0),color,'foliage')
  m.quad(left,a,peak,right,color,'foliage')
  m.quad(a,p(-.285,-.129,.878),tip,peak,color,'foliage')
  m.quad(right,peak,tip,b,color,'foliage')
}

export function palms(pass:Pass,sites:Palm[],understorey=false){
  const {m,detail}=pass
  const sets:Spray[][]=[[],[],[],[]]
  for(const plant of sites){
    const tip=stem(pass,plant)
    if(!m)continue
    const {seed,r,feather}=plant
    const rand=seeded(7919*seed)
    const n=feather?24:25+seed%6
    const phase=rand()*tau
    for(let j=0;j<n;j++){
      // New leaves emerge upward in the middle of the crown. The
      // yellowing skirt has a longer, more steeply descending petiole.
      const y=(j+rand())/n
      const origin:Vec=[tip[0],tip[1]-(feather?.273:.588)*(1-y)+.088,tip[2]]
      const azimuth=phase+2.399963*j+.13*(rand()-.5)
      const angle=feather?-.547+y*(1.35-(plant.flatten??0)):-.837+2.223*y
      const pitch=angle+.188*(rand()-.5)+(plant.raised??0)*(1-y)
      const twist=(feather?.692:1.284)*(rand()-.5)
      let size=(feather?1.278:1.13)*r*(.833+.298*rand())*(1-.273*Math.pow(y,5))
      const width=.847+.427*rand()
      if(plant.wall){
        // A bed beside a wall has shorter fronds on the shaded side.
        // The plane uses a horizontal unit normal and its signed offset.
        const [u,v,d]=plant.wall,space=origin[0]*u+origin[2]*v-d
        const toward=-(u*Math.sin(azimuth)+v*Math.cos(azimuth))
        const reach=1.09*Math.max(0,toward)+.32*width
        size=Math.min(size,Math.max(.12,space/reach))
      }
      const colours=feather?leaves:y<.143&&Math.sin(seed*3+j*5.416)>.05?old:frond
      const tint=new T.Color(colours[Math.floor(rand()*colours.length)])
      tint.multiplyScalar((.45+.636*y)*(.772+.582*rand()))
      if(understorey)tint.multiplyScalar(.49+.32*y)
      const variant=feather?3:Math.floor(rand()*3)
      if(!detail&&j%2)continue
      const leaf=spray(origin,azimuth,pitch,twist,size,width,tint.getHex())
      if(m instanceof Batch)sets[detail||feather?variant:0].push(leaf)
      else frondOutline(m,leaf,feather)
    }
    if(feather){
      m.cylinder(tip,.15,.29,0x997233,'wood',.076,9)
      if(detail)for(let j=0;j<16;j++){
        const a=j*tau/16
        m.cylinder([tip[0]+.112*Math.sin(a),tip[1]+.044,tip[2]+.112*Math.cos(a)],
          .037,.113+.071*rand(),0xc2954d,'wood',.011,4)
      }
    }
  }
  if(m instanceof Batch)for(const [i,items] of sets.entries()){
    if(!items.length)continue
    const shape=detail?i===3?featherLeaf(understorey):fanLeaf(i):distantFrond(i===3)
    const label=i===3?'羽状叶':'扇状叶 '+i
    if(detail)m.instances(shape,'foliage','palms',items,label)
    else{
      // The packed moving pass uses the original vertex positions. At
      // rest they move in the breeze, so never mark these fixedSurface.
      const packed=m.packed(shape,'foliage','palms',items,label)
      if(packed)packed.userData.motionFronds=true
    }
  }
}
