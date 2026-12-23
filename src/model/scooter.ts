import type {frame,Model} from './api'
import type {Vec} from '../core/types'

type Basis=Pick<ReturnType<typeof frame>,'p'|'q'>&{yaw:number}
const black=0x282d31,gray=0x6d7371,steel=0xaaa69b

/** A parked scooter for the commercial street and the south gate. All wheel
 * segments share a mitre at the outer edge, including the two on the ground. */
export function scooter(m:Model,f:Basis,level:number,c:number,detail:boolean){
  const p=(x:number,y:number,z:number)=>f.p(x,y+level,z)
  const box=(x:number,y:number,z:number,w:number,h:number,d:number,t:number)=>
    m.box(p(x,y,z),[w,h,d],t,f.yaw,'metal')
  const tube=(a:Vec,b:Vec,w:number,h:number,t:number)=>m.beam(p(...a),p(...b),w,h,t)
  const n=detail?16:8, r=.242-.036/Math.cos(Math.PI/n)
  for(const z of [-.52,.536]){
    const rim=(i:number,s=0):Vec=>{
      const a=i*2*Math.PI/n,t=s*(.036*Math.tan(Math.PI/n)+.0003)
      // Extend along the chord, not the tangent at the vertex.
      const direction=a-s*Math.PI/n
      return [0,.242-r*Math.cos(a)+t*Math.sin(direction),z+r*Math.sin(a)+t*Math.cos(direction)]
    }
    for(let i=0;i<n;i++){
      tube(rim(i,-1),rim(i+1,1),.123,.072,0x222126)
      if(detail&&i<n/2)tube(rim(i),rim(i+n/2),.052,.031,steel)
    }
    box(0,.242,z,.157,.17,.169,gray)
  }
  box(0,.249,-.016,.299,.083,1.002,black)
  box(0,.344,-.434,.369,.201,.526,c)
  const cushion=(z:number,w:number,d:number,low:number,h:number,paint:number)=>{
    const n=detail?5:3
    const outline=[]
    for(const s of [-1,1])for(let i=0;i<=n;i++){
      const t=Math.PI*i/n
      outline.push(f.q(s*w*.5*Math.cos(t),z+s*((d-w)+w*Math.sin(t))*.5))
    }
    m.prism([outline],level+low,h,paint,'metal')
  }
  cushion(-.373,.454,.831,.391,.267,c)
  cushion(-.372,.443,.796,.658,.123,black)
  cushion(-.599,.32,.387,.781,.098,0x393836)
  tube([0,.294,.294],[0,.882,.396],.414,.113,c)
  cushion(.536,.18,.393,.413,.088,c)
  tube([0,.258,.539],[0,.956,.361],.118,.071,gray)
  box(0,.932,.383,.369,.178,.268,c)
  box(0,.935,.517,.226,.122,.075,0xffefce)
  box(0,.94,.309,.679,.055,.051,black)
  if(!detail)return
  box(0,.486,-.847,.203,.084,.052,0xa91e22)
  for(const side of [-1,1]){
    const x=.214*side
    tube([x,.939,.338],[1.32*x,1.201,.351],.019,.019,gray)
    box(1.317*x,1.211,.355,.141,.088,.047,black)
    box(1.317*x,1.211,.331,.107,.063,.009,steel)
    tube([.091*side,.244,-.095],[.191*side,.012,-.156],.03,.033,gray)
  }
}
