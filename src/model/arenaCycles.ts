import {frame,type Model} from './api'
import type {Point} from '../core/types'
import {arenaYaw,parkedBikes,stadium} from './arenaPlan'

export function arenaCycles(m:Model,detail:boolean){
  for(const [u,v,turn,color] of parkedBikes)
    parkedCycle(m,detail,stadium.q(u,v),.056,arenaYaw+turn,color)
}

// Local z points towards the front wheel. The hosting landmark owns
// the metal instances, floor elevation and parking clearance.
export function parkedCycle(m:Pick<Model,'box'|'beam'>,detail:boolean,origin:Point,level:number,yaw:number,color:number){
  const rubber=0x202029,chrome=0xbccbd4
  const at=frame(origin,yaw)
  const p=(x:number,y:number,z:number)=>at.p(x,level+y,z)
  const tube=(z:number,y:number,a:number,b:number,r:number,tint=color)=>
    m.beam(p(0,y,z),p(0,b,a),r,r,tint)
  const n=detail?18:10
  for(const axis of [-.527,.527]){
    // Extend each chord to its outer mitre so neighbouring tyre blocks
    // meet along the outside edge. The lowest joint rests on the paving.
    const rim=(i:number,r:number,t=0)=>{
      const a=i*Math.PI*2/n
      return p(0,.329-r*Math.cos(a)+t*Math.sin(a),axis+r*Math.sin(a)+t*Math.cos(a))
    }
    const overlap=.018*Math.tan(Math.PI/n)+.0003
    const radius=.329-.018/Math.cos(Math.PI/n)
    for(let i=0;i<n;i++){
      m.beam(rim(i,radius,-overlap),rim(i+1,radius,overlap),.037,.036,rubber)
      if(!detail)continue
      m.beam(rim(i,.286,-overlap*.55),rim(i+1,.286,overlap*.55),.024,.019,color)
      if(i<n/2)m.beam(rim(i,.277),rim(i+n/2,.277),.009,.009,chrome)
    }
    m.box(p(0,.329,axis),[.149,.072,.074],color,yaw,'metal')
  }
  tube(-.527,.329,-.071,.296,.04)
  tube(-.527,.329,-.186,.654,.032)
  tube(-.071,.296,-.238,.863,.047)
  tube(-.071,.296,.38,.724,.064)
  tube(-.135,.515,.359,.785,.036)
  tube(.527,.329,.336,.871,.044)
  tube(.336,.866,.308,1.012,.033,chrome)
  m.box(p(0,.881,-.251),[.172,.069,.226],rubber,yaw,'metal')
  m.box(p(0,1.012,.309),[.53,.033,.036],chrome,yaw,'metal')
  if(!detail)return
  m.beam(p(.005,.324,-.115),p(-.194,.01,-.144),.017,.021,rubber)
  for(const side of [-1,1]){
    const x=side*.238
    m.beam(p(x,1.012,.309),p(x,1.027,.171),.041,.039,rubber)
    m.beam(p(.07*side,.296,-.071),p(.07*side,.296,-.071+.17*side),.021,.023,chrome)
    m.box(p(side*.134,.296,-.071+.17*side),[.147,.031,.078],rubber,yaw,'metal')
  }
  for(const y of [.741,.827,.904])m.box(p(0,y,.558),[.364,.018,.018],rubber,yaw,'metal')
  for(let i=-3;i<=3;i++)m.beam(p(.046*i,.719,.526),p(.06*i,.939,.686),.011,.011,rubber)
  for(const x of [-.18,.18]){
    m.beam(p(x,.939,.686),p(x,.939,.417),.018,.021,rubber)
    m.beam(p(x,.939,.417),p(x*.76,.719,.526),.018,.016,rubber)
  }
  m.box(p(0,.939,.686),[.38,.024,.019],rubber,yaw,'metal')
  m.box(p(0,.939,.417),[.38,.024,.019],rubber,yaw,'metal')
}
