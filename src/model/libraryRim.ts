import spec from '../../data/library-rim.json'
import type {frame,Model} from './api'

// Locally estimated in data/library-rim-study.json. Preserve the high
// front corner and the rod as landmarks in all four photographs.
const {radius,depth,east,west,fold,tall,short,low}=spec
const foot=27.14,thickness=.46
export const ringCentre={cx:-5.04,cz:-29.22-depth}
const {cx,cz}=ringCentre
function station(t:number,h:number,kick=0){
  const a=Math.PI*t,dx=Math.sin(a),dz=Math.cos(a)
  return {x:cx+radius*dx,z:cz+depth*dz+kick,h,dx,dz}
}
type Section=ReturnType<typeof station>
function blend(x:number,a:number[],b:number[]){
  let i=1
  while(i<a.length-1&&x>a[i])i++
  return b[i-1]+(b[i]-b[i-1])*(x-a[i-1])/(a[i]-a[i-1])
}
function sample(count:number,fn:(t:number)=>Section){
  return Array.from({length:count+1},(_,j)=>fn(j/count))
}
const crown=sample(12,t=>station(east*t,blend(t,[0,.25,.5,.75,1],tall)))
const shoulder=sample(18,t=>{
  const s=east+t*(1-east)
  return station(s,blend(s,[east,.6,.8,1],low))
})
const returnArc=sample(20,t=>{
  const s=-1+(1-west)*t
  return station(s,blend(s,[-1,-.55,-west],low.slice(3)))
})
const cheek=sample(8,t=>station(-west*(1-t),short[1]+(short[0]-short[1])*t,fold*t*t))
export const rimSections=[crown,shoulder,returnArc,cheek]
const band=0xd8bc9d,inside=0xc0aa97,stone=0xbaa594,metal=0x75624e

export function libraryRim(m:Model,{p,yaw}:ReturnType<typeof frame>&{yaw:number},detail:boolean){
  const at=(s:Section,y=s.h,inset=0)=>p(s.x-s.dx*inset,y,s.z-s.dz*inset)
  // Use the same envelope in both detail levels. The low model can
  // omit the panel joints, but its silhouette is visible across the lake.
  for(const [part,line] of rimSections.entries()){
    const high=part===0||part===3
    for(let i=0;i<line.length-1;i++){
      const a=line[i],b=line[i+1]
      const color=detail&&((7*i+part*17)%11)<3?0xd0b497:band
      m.quad(at(a,foot),at(b,foot),at(b),at(a),color,'stone')
      m.quad(at(a),at(b),at(b,b.h,thickness),at(a,a.h,thickness),stone,'metal')
      m.quad(at(b,foot,thickness),at(a,foot,thickness),
        at(a,a.h,thickness),at(b,b.h,thickness),inside,'stone')
      if(i%2===0){
        // Short piers are visible in the campus aerial panorama.
        m.cylinder(at(a,26.47,.23),.205,1.43,stone,'stone',.184,detail?8:5)
      }
      if(!detail)continue
      m.quad(at(a,foot),at(a,foot,thickness),at(b,foot,thickness),at(b,foot),metal,'metal')
      const strip=(y:number,gap:number)=>{
        if(Math.min(a.h,b.h)<y+.04)return
        m.quad(at(a,y-gap,-.016),at(b,y-gap,-.016),at(b,y+gap,-.016),
          at(a,y+gap,-.016),metal,'metal')
      }
      for(const y of [28.49,30.84,33.13,35.45])strip(y,high?.039:.035)
      m.beam(at(a,foot,-.015),at(a,a.h,-.015),.034,.034,0x947c61,'metal')
      m.beam(at(a,foot),at(b,foot),.12,.135,0x92775c,'metal')
      if(high){
        // A second vertical panel joint, ending at the sloping edge.
        const u=(a.x+b.x)/2+.012*(a.dx+b.dx),v=(a.z+b.z)/2+.012*(a.dz+b.dz)
        m.beam(p(u,foot,v),p(u,(a.h+b.h)/2,v),.026,.026,0x9a826a,'metal')
      }
    }
  }
  const cap=(s:Section,y:number)=>m.quad(at(s,y),at(s,y,thickness),
    at(s,s.h,thickness),at(s),stone,'stone')
  cap(crown.at(-1)!,shoulder[0].h)
  cap(cheek[0],returnArc.at(-1)!.h)
  // The service return is set well inside the free-standing band. In
  // the east photograph no sky shows through below the upper screen.
  // Keep the piers and the open light well visible from above.
  const x=cx+12.1,z=cz+8.70
  m.box(p(x,26.7,z),[.47,1.91,10.27],0x86796b,yaw,'metal')
  m.box(p(x-1.69,26.7,z+4.91),[3.36,1.91,.43],inside,yaw,'stone')
  if(detail){
    m.box(p(x,27.67,z),[.54,.083,10.32],stone,yaw,'metal')
    for(let j=0;j<6;j++)
      m.box(p(x+.242,26.32+.204*j,z),[.076,.075,10.27],0x726353,yaw,'metal')
  }
  // Looking from Shuiming the lower cheek ends ahead of the peak. The
  // short return between them appears as a separate vertical strip.
  const peak=crown[0],end=cheek.at(-1)!
  cap(peak,end.h)
  m.box(p(cx,(foot+end.h)*.5,peak.z+(fold-thickness)/2),
        [.5,end.h-foot,fold+thickness],inside,yaw,'stone')
  m.box(p(cx,35.21,peak.z-.104),[.79,3.58,.86],band,yaw,'stone')
  m.cylinder(p(cx,38.24,peak.z-.21),.062,2.89,0x52616a,'metal',.031,8)
}
