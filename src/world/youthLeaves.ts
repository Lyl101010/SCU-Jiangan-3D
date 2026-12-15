import type * as T from 'three'
import {seeded} from '../core/geometry'
import {dining,signBed,youthBeds} from '../model/youthPlan'
import type {Materials} from './materials'
import {hedgeShoots} from './hedgeShoots'
import {hedgeMesh} from './quayLeaves'

/** Clipped masses keep their silhouette from a distance. At walking
 * height a single mesh supplies the green sides and reddish new growth. */
export function youthLeaves(atlas:T.Texture,m:Materials){
  const random=seeded(925856181)
  const {shoot,geometry}=hedgeShoots(dining.p,random)
  for(const bed of youthBeds){
    const {x,v,w,d,top,tip}=bed
    const height=bed===signBed?.646:.498
    for(const across of [true,false]){
      const length=(across?w:d)-.19,span=(across?d:w)-.19
      const n=Math.ceil(length*8)
      for(let i=0;i<n;i++){
        const t=length*((i+.5)/n-.5)
        const push=(distance:number,y:number,tilt:number,tone:number,light:number)=>{
          shoot(x+(across?t:distance),y,v+(across?distance:t),.279+random()*.181,
            (across?0:Math.PI/2)+(random()-.5)*1.15,tilt,tone,light)
        }
        for(const s of [-1,1]){
          const level=random(),y=height+level*(top-height)
          const hue=level>.76?tip:random()>.48?0x617733:0x70822f
          push(s*(span*.49+random()*.07-.013),y,s*(random()*.59+.08),hue,.74+level*.63)
        }
        if(across!==(w>d))continue
        const count=Math.ceil(span/.298)
        for(let k=0;k<count;k++){
          const off=span*((k+.23+.54*random())/count-.5)
          push(off,top+random()*.109-.025,(k%2?1:-1)*(.80+random()*.74),
            random()>.14?tip:0x65812f,1.37)
        }
      }
    }
  }
  return hedgeMesh(geometry,atlas,m,'青春广场树池、苏铁花池与彩叶绿篱')
}
