import * as T from 'three'
import type {Vec} from '../core/types'
import {Batch} from './batch'
import {canalAxis,canalYaw,deckTop} from './canalPlan'
import {history,type CausewayBlock} from './canalGardenPlan'
import {at,type Pass} from './placeFrame'

// The long spine goes into the grove. Both sides have their own sloping
// page and a raised red stone frame. End faces point toward the water.
export function calendars(pass:Pass,block:CausewayBlock){
  const {m,detail}=pass
  const rings:{mat:T.Matrix4;color:number}[]=[]
  const half=history.bookDepth*.5
  const w=history.bookHalf
  const russet=0x873e32,rim=0xad6750,base=0x562e2a
  for(const [number,u] of history.books.entries()){
    if(u<block.from||u>=block.to)continue
    for(const side of [-1,1]){
      const yaw=canalYaw+(side>0?Math.PI:0)
      const f=at(pass,canalAxis.q(u,side*(history.edge+half)),yaw)
      const {box,barrier,p}=f
      barrier(0,0,w*2,half*2,1.43)
      if(!m)continue
      box(0,.136,0,w*2,.132,2*half,base,'plaster')
      box(0,.214,0,w*2,.065,2*half,rim,'plaster')
      for(const s of [-1,1]){
        const face=(x:number,t:number,bias=0):Vec=>p(s*(w-(w-.064)*t+.795*bias),.243+t*1.116+.61*bias,-s*x)
        const plate=(a:number,b:number,y:number,h:number,bias:number,
                     color:number,uv?:[number,number,number,number])=>
          m.quad(face(a,y,bias),face(b,y,bias),face(b,h,bias),face(a,h,bias),color,uv?'folio':'plaster',uv)
        plate(-half,half,0,1,0,russet)
        const topic=(number+(s>0?0:2))%history.topics.length
        if(detail){
          plate(.106-half,half-.106,.069,.946,.022,rim)
          plate(.161-half,half-.161,.106,.914,.038,0x432f26)
          plate(.192-half,half-.192,.128,.892,.047,0xffffff,
            [.004,1-(topic+.985)/5,.996,1-(topic+.015)/5])
        }else plate(.188-half,half-.188,.119,.886,.044,0xdccfb6)
        // Close both trapezoidal ends. The outer return is raised
        // clear of the red body, with a recessed circular medallion.
        const end=(x:number,h:number,d=0):Vec=>p(s*x,h,s*(half+d))
        m.quad(end(-w,.243),end(w,.243),end(.064,1.359),end(-.064,1.359),russet,'plaster')
        if(!detail)continue
        const corners:[number,number][]=[[-.819,.293],[.819,.293],[.046,1.293],[-.046,1.293]]
        corners.forEach(([x,h],j)=>{
          const [r,t]=corners[(j+1)%4]
          m.beam(end(x,h,.011),end(r,t,.011),.024,.023,rim,'metal')
        })
        const curve=(a:number,d:number)=>end(d*Math.cos(a),.657+d*Math.sin(a),.016)
        for(let j=0;j<24;j++){
          const a=Math.PI*j/12,b=a+Math.PI/12
          m.quad(curve(a,.231),curve(b,.231),curve(b,.207),curve(a,.207),0xd99b58,'metal')
          if(j%3===1)m.quad(curve(a,.164),curve(b,.164),curve(b+.26,.047),curve(a+.26,.047),0xf0c47d,'metal')
        }
      }
      box(0,1.362,0,.139,.039,2*half,0x763e33,'plaster')
      if(detail){
        box(0,deckTop+.006,0,2*w+.042,.011,2*half+.044,0x52382a,'plaster')
        for(let j=-2;j<=2;j++)for(let k=-1;k<=1;k++){
          const z=j*1.702+.171*k
          for(const s of [-1,1])box(s*.197,1.219,z,.077,.037,.078,0x4d413c,'metal')
          rings.push({mat:new T.Matrix4().makeRotationY(yaw).setPosition(...p(0,1.215,z)),
            color:k===0?0xd3c6b0:0xbcb8ad})
        }
      }
    }
  }
  if(m instanceof Batch&&rings.length){
    const g=new T.TorusGeometry(.194,.018,5,10,Math.PI*1.16)
    g.rotateZ(-Math.PI*.08)
    g.setAttribute('color',new T.BufferAttribute(new Float32Array(g.attributes.position.count*3).fill(1),3))
    m.instances(g,'metal','canal',rings,'日历 · 装订环')
  }
}
