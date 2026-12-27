import type {Point,Vec} from '../core/types'
import type {Model,Surface} from './api'
import {spur} from './artLawnPlan'
import {balcony,corner,flightTop,flightFoot,piers,postRows,soffit,stairWest} from './artSkylightPlan'
import {north} from './artPassagePlan'

const rail=0x898c8b,glazing=0x424746,warm=0x9a775e,shade=0x726250
const landing=3.46,low=.117
const x=balcony
export const rise=(landing-low)/17,tread=(flightFoot-flightTop)/17

/** Looking down from the tower, the last open bay of the river loggia
 * contains a descending stair. The exposed side faces west. The steps
 * are architectural detail. There is no public entrance at the top. */
export function artLoggia(m:Model,detail:boolean){
  const box=(a:number,b:number,c:number,d:number,y:number,t:number,col:number,s:Surface='plaster')=>
    m.box([(a+b)/2,(y+t)/2,(c+d)/2],[b-a,t-y,d-c],col,0,s)
  courtyard(m,detail)
  const foot=postRows[0]
  const panel=(a:number,b:number,base:number,h:number,dx:number,col:number,material:Surface,l:number,r:number)=>{
    const wall=spur-dx
    m.quad([wall,base,a],[wall,base,b],[wall,h,b],[wall,h,a],col,material,
      [a,base,b,h],[l,l,r,r])
  }

  // Continuous warm strip of paving and a narrow drain along the yard.
  box(x-.24,spur,foot,corner,.086,low,0x9a806a,'paving')
  box(x-.43,x-.22,foot,corner,.085,.123,0x5f605e,'metal')
  box(x-.2,spur,foot,flightTop,3.065,landing,0x9e978b)
  box(x-.28,x+.013,foot,flightTop,2.892,landing,0xc6c4bd)
  box(x-.296,x+.022,foot,flightTop,landing-.043,landing+.024,rail,'metal')
  panel(foot,corner,.112,soffit,.012,0xb8a993,'plaster',.58,.39)
  panel(foot,corner,low,.29,.028,0x444744,'stone',.81,.8)

  for(const [i,z] of postRows.entries()){
    box(x-.286,x+.286,z-.266,z+.266,.101,soffit+.004,0xd0cfc6)
    if(detail)box(x-.3,x+.3,z-.282,z+.282,.105,.204,0x706d68,'stone')
    if(z>=flightTop-.002)continue
    const end=postRows[i+1],a=z+.33,b=end-.33
    const bay=end-z
    box(x-.03,x+.045,z,end,4.37,4.445,rail,'metal')
    const bars=detail?19:5
    for(let k=1;k<=bars;k++){
      const v=z+.2+(bay-.4)*k/(bars+1),s=detail?.022:.039
      box(x-s,x+s,v-s,v+s,landing,4.37,rail,'metal')
    }
    if(detail)box(x-.028,x+.023,z,end,3.534,3.59,rail,'metal')
    for(const start of [low,landing]){
      const door=i%3===1
      panel(a,b,start+(door?.03:.74),start+2.59,.025,glazing,'darkGlass',.6,.5)
      if(door)panel(a,a+1.065,start+.046,start+2.22,.04,warm,'wood',.68,.52)
      if(!detail)continue
      for(const level of [2.21,2.57])panel(a,b,start+level,start+level+.048,.041,rail,'metal',.62,.53)
      for(let j=0;j<4;j++){
        const v=a+(b-a)*j/3
        box(spur-.086,spur-.034,v-.022,v+.022,start+(door?.031:.735),start+2.61,rail,'metal')
      }
    }
  }

  // The stairs fill only the final bay. The top landing continues to
  // the rest of the gallery. Exact tread dimensions are inferred.
  for(let i=0;i<17;i++){
    const a=flightTop+i*tread,h=landing-i*rise
    box(stairWest,spur-.06,a,a+tread,h-rise-.17,h,0x7d796f,'stone')
    if(detail)box(stairWest,spur-.054,a+tread-.029,a+tread+.008,h-.035,h+.006,0xb0aaaa,'metal')
  }
  for(const y of [1.015,...(detail?[.464]:[])]){
    m.beam([stairWest,landing+y,flightTop],[stairWest,low+y,flightFoot],.052,.063,rail,'metal')
  }
  for(let i=0;i<=16;i+=detail?1:4){
    const z=flightTop+(i+.5)*tread,y=landing-i*rise
    box(stairWest-.023,stairWest+.023,z-.022,z+.022,y-.03,y+.96,rail,'metal')
  }
  m.beam([stairWest,landing+1.015,flightTop],[x,4.401,flightTop],.062,.072,rail,'metal')
  box(x-.14,spur,flightFoot,corner,.116,soffit,0xa9a69c,'plaster')

  // Continue the masonry into the open court. Only the high glazing
  // and a short section of this return are visible in the entrance photo.
  panel(corner,north,.107,soffit,.018,0xd2bda1,'artStone',.72,.35)
  panel(corner,north,.113,.31,.027,0x5c5852,'stone',.67,.64)
  for(let i=1;i<piers.length;i++){
    const a=piers[i-1]+.65,b=piers[i]-.67
    const mid=(a+b)*.5
    for(const y of [.13,3.423]){
      const door=y<1&&(i===2||i===4)
      const sill=door?y:y+.635
      panel(a,b,sill,y+2.781,.036,0x393e40,'darkGlass',.73,.62)
      if(door)panel(mid-.98,mid+.98,y+.06,y+2.24,.049,shade,'wood',.9,.61)
      for(const h of [y+2.215,y+2.78])panel(a,b,h,h+.079,.054,rail,'metal',.61,.51)
      const n=detail?6:3
      for(let k=0;k<=n;k++){
        const u=a+(b-a)*k/n
        box(spur-.101,spur-.05,u-.041,u+.041,sill,y+2.859,0x777570,'metal')
      }
      if(detail&&door)for(const q of [-.112,.112])
        box(spur-.127,spur-.052,mid+q-.02,mid+q+.02,y+.864,y+1.316,rail,'metal')
    }
  }
}

// The northern court shows an ochre inlay, a rectangular drain and a
// round cover. Continue the motif under the arcade with softer contrast.
function courtyard(m:Model,detail:boolean){
  const floor=(a:Point,b:Point,width:number,y:number,c:number,s:Surface='stone')=>{
    const [x,z]=a,[u,v]=b
    const d=width*.5/Math.hypot(u-x,v-z)
    const dx=(v-z)*d,dz=(x-u)*d
    m.quad([x-dx,y,z-dz],[u-dx,y,v-dz],[u+dx,y,v+dz],[x+dx,y,z+dz],c,s)
  }
  floor([-548.14,102.16],[-548.14,corner],8.29,.115,0xd6cfbd,'paving')
  floor([-548.12,corner],[-548.12,178],13.18,.115,0xb4a998,'paving')
  const joints:[Point,Point][]=[
    [[-548.36,103.1],[-548.36,177.28]],
    [[-551.85,118],[-548.36,141.87]],
    [[-544.04,120],[-548.36,141.87]],
    [[-544.03,133.53],[-554.68,141.16]],
    [[-544.03,137.87],[-552.24,129.13]],
    [[-552.23,126.29],[-544.03,131.28]]
  ]
  joints.forEach(([a,b],i)=>floor(a,b,i?.078:.19,.12+.00065*i,0xc6a891))
  for(const z of piers.slice(0,-1)){
    const n=detail?36:12
    const pt=(i:number,r:number,y:number):Vec=>[-548.36+r*Math.cos(6.283185*i/n),y,z+r*Math.sin(6.283185*i/n)]
    for(let i=0;i<n;i++){
      m.quad(pt(i,1.21,.125),pt(i+1,1.21,.125),pt(i+1,1.76,.125),pt(i,1.76,.125),
        0xa0785c,'stone',[0,0,.282,.47],[.35,.35,1.37,1.37])
      if(detail)m.quad(pt(i,1.76,.125),pt(i+1,1.76,.125),pt(i+1,1.91,.125),pt(i,1.91,.125),
        0xdfbe97,'stone')
    }
  }
  // Outer faces of the loggia columns cast a small contact shadow.
  if(!detail)return
  for(const z of postRows.slice(1,-1)){
    m.quad([x-.715,.122,z-.63],[x-.715,.122,z+.63],[x-.433,.122,z+.38],[x-.433,.122,z-.38],
      0xd6cfbd,'paving',[x-.715,z-.63,x-.715,z+.63,x-.433,z+.38,x-.433,z-.38],[1,1,.36,.36])
  }
  const a=-547.39,b=133.94
  m.box([a,.126,b],[.46,.021,.813],0x424346,0,'metal')
  for(let i=0;i<=7;i++)m.box([a,.141,b-.383+i*.11],[.427,.018,.042],0x7e7d77,0,'metal')
  m.cylinder([-548.12,.122,138.57],.318,.032,0x565959,'metal',.31,16)
  m.cylinder([-548.12,.139,138.57],.271,.014,0x77746e,'metal',.269,16)
}
