import type {Model} from './api'
import {caseBase,caseFrame,caseHead,casePosts,cases,caseShaft,caseSill} from './qimingCasePlan'

const {p,yaw}=caseFrame
const chalk=0xf0efdf,rail=0x736e5d,lip=0xd5d2c1,lining=0x838682

// The low-detail silhouette also casts the projected ground shadow.
export function caseShapes(m:Pick<Model,'box'>){
  const block=(item:typeof caseBase,tint:number)=>{
    const {s,d,low,top,w,l}=item
    m.box(p(s,(low+top)/2,d),[w,top-low,l],tint,yaw,'metal')
  }
  block(caseBase,0x867d6b)
  for(const item of cases)block(item,chalk)
  for(const {s,d,low,top} of casePosts)
    m.box(p(s,(low+top)/2,d),[caseShaft,top-low,caseShaft],rail,yaw,'metal')
  block(caseHead,rail)
  block(caseSill,rail)
}

export function qimingCases(m:Model,detail:boolean){
  caseShapes(m)
  const box=(s:number,y:number,d:number,w:number,h:number,l:number,tint:number)=>
    m.box(p(s,y,d),[w,h,l],tint,yaw,'metal')
  for(const {s,d,w,l,r,t,top} of cases){
    // Each side has a pale rim around a darker vertical field.
    for(const side of [-1,1]){
      const x=s+side*(w/2+.007)
      box(x,1.032,d,.025,1.495,l-.35,side>0?lining:0x9b9e93)
      if(!detail)continue
      for(const i of [-1,1]){
        box(x+side*.025,1.045,d+i*(l*.5-.124),.049,1.71,.112,lip)
        box(x+side*.016,1.028,d+i*.16,.041,1.49,.044,0xa3a497)
      }
      for(let i=0;i<10;i++){
        const y=.341+i*.148,a=x+side*.015,b=x+side*.028
        const u=d+side*(l/2-.19),v=2*d-u
        m.quad(p(a,y,u),p(a,y,v),p(b,y+.03,v),p(b,y+.03,u),0x969b90,'metal')
      }
    }
    if(!detail)continue
    box(s,top+.012,d,w+.056,.036,l+.055,chalk)
    box(s,.244,d,w+.026,.072,l+.02,0x77786c)
    for(const z of [r-.006,t+.006]){
      box(s,1.066,z,.021,1.55,.018,0x94968e)
      box(s,1.874,z,w-.09,.023,.02,lip)
    }
  }
  // Only the observed colour accent. No lettering or inferred branding.
  const {s,t}=cases[cases.length-1]
  box(s,1.56,t+.024,.62,.652,.038,0x607d7d)
  box(s,1.56,t+.045,.553,.574,.017,0x9ddde1)
  for(const {s,d,w,l} of casePosts)
    box(s,.109,d,w,.137,l,0x615f52)
}
