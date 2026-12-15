import {seeded} from '../core/geometry'
import type {Vec} from '../core/types'
import type {Model} from './api'
import type {BankPlant} from './bankPlants'
import {terraceFrame} from './libraryTerrace'

// A sparse, leaning plant between the steps and open water, left of
// centre in 40394. The soil height is checked against the graded slope.
const U=-20.67,V=-133.88,Y=-1.849
export const vergeRoot=terraceFrame.p(U,Y,V)

function buildTree(){
  const rand=seeded(949521)
  const sprays:BankPlant[]=[],wood:[Vec,Vec,number,boolean][]=[]
  const at=(du:number,h:number,dv:number)=>terraceFrame.p(U+du,Y+h,V+dv)
  const tuft=(base:Vec,h:number,wing:boolean)=>{
    const [x,y,z]=base
    // Put the joint inside the spray. Drooping sprays use the willow cell.
    const cell=wing?4:rand()<.19?3:Math.floor(rand()*3)
    sprays.push([x,y-h*(wing?.73:.21),z,h,Math.PI*rand(),0,0,cell,rand(),4])
  }
  // A tall central stem, two spreading branches and a short outer stem.
  for(const [h,u,v,count] of [[5.43,.61,.06,17],[3.15,-1.89,-.39,10],[2.72,1.54,.31,9],[1.95,-.76,.42,7]]){
    const stem=(a:number)=>at(u*(.35*a+.65*a*a)+.11*Math.sin(9*a),a*h,v*a+.115*Math.sin(a*6.2))
    let prev=at(0,-.118,0)
    const points=[prev]
    const n=6
    for(let j=1;j<=n;j++){
      const end=stem(j/n)
      wood.push([prev,end,.078*(1-j/(n+1))+.014,false])
      prev=end
      points.push(end)
    }
    tuft(prev,.542,false)
    for(let i=0;i<count;i++){
      const t=(i+.4)/count,f=.139+.827*t
      const angle=2.39996*i+u*19
      const r=(1-t*t*.793)*(.59+.826*rand())*(h>5?1:.67)
      const index=Math.floor(f*n),part=f*n-index
      const origin=points[index].map((v,j)=>v+(points[index+1][j]-v)*part)
      const du=1.25*r*Math.cos(angle),dv=.7*r*Math.sin(angle)
      const rise=.27+.345*rand()
      const pos=(k:number):Vec=>{
        const [x,y,z]=origin
        const [dx,dy,dz]=terraceFrame.p(du*k,rise*k+.17*Math.sin(k*Math.PI),dv*k)
        const [x0,,z0]=terraceFrame.p(0,0,0)
        return [x+dx-x0,y+dy,z+dz-z0]
      }
      const mid=pos(.49),tip=pos(1)
      wood.push([pos(0),mid,.028,t<.42],[mid,tip,.017,true])
      const size=.454+.338*rand()
      tuft(mid,size*.81,false)
      tuft(tip,size,false)
      tuft(tip,size*1.26,true)
      if(t<.72)tuft(pos(.73),size*.93,true)
    }
  }
  return {sprays,wood}
}

const tree=buildTree()
export const vergeSprays=tree.sprays
export function terraceTree(m:Model,detail:boolean){
  for(const [a,b,w,small] of tree.wood){
    m.beam(a,b,w,w,small?0x786337:0x64502e,'wood')
  }
  // The moving pass omits alpha cards. Keep a centre vein and two
  // tapered leaflets at the branch tips even in the cheapest tier.
  const rand=seeded(940237)
  for(const [x,y,z,h,spin,,,cell] of vergeSprays){
    if(cell===4)continue
    const base:Vec=[x,y+.21*h,z]
    const count=detail?5:2
    for(let i=0;i<count;i++){
      const a=spin+i*2.4,c=Math.cos(a),s=Math.sin(a)
      const r=h*(.25+rand()*.32),w=r*.176
      const mid:Vec=[x+r*c*.5,y+.38*h,z+r*s*.5]
      const left:Vec=[mid[0]+w*s,mid[1],mid[2]-w*c]
      const right:Vec=[mid[0]-w*s,mid[1]-.022,mid[2]+w*c]
      const tip:Vec=[x+r*c,y+h*(.12+.37*rand()),z+r*s]
      m.quad(base,left,tip,right,rand()<.68?0x536b28:0x859445,'foliage')
    }
  }
}
