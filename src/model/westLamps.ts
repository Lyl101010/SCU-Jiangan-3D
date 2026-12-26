import type {Polygon,Vec} from '../core/types'
import {frame,type Model,type Surface} from './api'
import {lanePoint,lawnGrade,westLane,westLaneYaw} from './westLanePlan'

export const laneLamps=westLane.lights.map(([x,s,top,round],i)=>{
  const center=lanePoint(x,s)
  const {p,q}=frame(center,westLaneYaw)
  const base=i===0?.074:lawnGrade(center)
  const r=round?.133:.165
  const plinth:Polygon=[[q(-r,-r),q(r,-r),q(r,r),q(-r,r)]]
  const radius=round?.187:.355
  const shade:Polygon=[Array.from({length:14},(_,i)=>
    q(radius*Math.cos(i*Math.PI/7),radius*Math.sin(i*Math.PI/7)))]
  const bulb=p(0,top-(round?.186:.264),0)
  return {p,center,plinth,shade,base,top,round,bulb,r}
})
export const laneBulbs:Vec[]=laneLamps.map(l=>l.bulb)

const paint=0x323e48,baseCoat=0x414854,steel=0x93969a
const milk=0xf8f6eb

/** Tapered dark green-grey posts, stepped collars, shallow spun caps.
 * Lamp 4 has only a small white disc visible through the foliage. */
export function westLamps(m:Model,detail:boolean){
  for(const {p,base,top,round,r} of laneLamps){
    const tube=(y:number,h:number,a:number,b:number,c:number,s:Surface='metal',n=detail?10:6)=>
      m.cylinder(p(0,y+h/2,0),a,h,c,s,b,n)
    const shoulder=top-(round?.352:.437)
    m.box(p(0,base+.017,0),[2*r,.052,2*r],0x858077,westLaneYaw,'stone')
    tube(base+.041,shoulder-base-.039,.064,.043,paint)
    if(detail){
      tube(base+.044,.65,.088,.079,baseCoat)
      tube(base+.691,.042,.096,.085,steel)
      tube(base+.732,.077,.085,.061,baseCoat)
      tube(base+1.34,.03,.067,.067,steel)
      tube(shoulder-.127,.13,.049,round?.084:.108,baseCoat)
      for(const u of [-1,1])for(const v of [-1,1]){
        m.cylinder(p(u*r*.72,base+.051,v*r*.72),.012,.022,steel,'metal',.012,6)
      }
    }
    if(round){
      const rad=.186
      const n=detail?8:4
      const ring=(i:number)=>Math.PI*i/n
      const size=(i:number)=>Math.max(.004,rad*Math.sin(ring(i)))
      const level=(i:number)=>top-rad*(1+Math.cos(ring(i)))
      for(let i=0;i<n;i++){
        tube(level(i),level(i+1)-level(i),size(i),size(i+1),milk,'opal',detail?14:8)
      }
      continue
    }
    tube(shoulder,.025,.125,.122,paint)
    tube(top-.412,.282,.117,.158,milk,'opal')
    tube(top-.137,.026,.352,.352,steel,'metal',detail?20:10)
    tube(top-.111,.025,.347,.166,0xb5b9bd,'metal',detail?20:10)
    tube(top-.086,.086,.105,.085,0xebeae2,'plaster')
    if(!detail)continue
    for(let i=0;i<4;i++){
      const a=Math.PI*.5*i+.29
      const at=(d:number,y:number)=>p(d*Math.sin(a),y,d*Math.cos(a))
      m.beam(at(.104,shoulder-.023),at(.282,top-.128),.012,.014,paint,'metal')
    }
  }
}
