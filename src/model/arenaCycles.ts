import {frame,type Model} from './api'
import {arenaYaw,parkedBikes,stadium} from './arenaPlan'

// Grouped into the arena's metal instance batch. The same poses drive
// collision in both detail tiers. Local z points towards the front wheel.
export function arenaCycles(m:Model,detail:boolean){
  const rubber=0x202029,chrome=0xbccbd4
  for(const [u,v,turn,color] of parkedBikes){
    const yaw=arenaYaw+turn
    const at=frame(stadium.q(u,v),yaw)
    const p=(x:number,y:number,z:number)=>at.p(x,.056+y,z)
    const tube=(z:number,y:number,a:number,b:number,r:number,tint=color)=>
      m.beam(p(0,y,z),p(0,b,a),r,r,tint)
    const n=detail?18:10
    for(const axis of [-.527,.527]){
      const rim=(i:number,r:number)=>p(0,.329-r*Math.cos(i*Math.PI*2/n),axis+r*Math.sin(i*Math.PI*2/n))
      for(let i=0;i<n;i++){
        m.beam(rim(i,.312),rim(i+1,.312),.037,.036,rubber)
        if(!detail)continue
        m.beam(rim(i,.286),rim(i+1,.286),.024,.019,color)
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
    if(!detail)continue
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
}
