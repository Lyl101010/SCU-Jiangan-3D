import * as T from 'three'
import {eastHead,eastReach,eastSeatHeight} from '../model/eastFixtures'
import {benchHalf,lightBase} from '../model/streetFurniture'

type Add=(g:T.BufferGeometry,colour:number,finish?:number)=>void

/** Front and rear aprons are narrow staves folded over the seat.
 * Retain the same envelope as the navigation footprint. */
export function courtBench(add:Add){
  const y=eastSeatHeight
  const stone=0xbcbab6,span=2*benchHalf
  const box=(w:number,h:number,d:number,x:number,bottom:number,z:number,colour:number,finish=0)=>
    add(new T.BoxGeometry(w,h,d).translate(x,bottom+h*.5,z),colour,finish)
  // Feet are dark, recessed and embedded in the paving.
  for(const sign of [-1,1]){
    box(.196,.159,.41,sign*.726,-.019,-.011,0x625f58)
    box(.198,y-.249,.534,sign*(benchHalf-.099),.245,-.012,stone)
  }
  box(span,.11,.534,0,.135,-.012,0xb8b6ae)
  // A dark recess remains visible between each pair of wooden slats.
  const clear=span-2*.198
  box(clear,y-.27,.477,0,.245,-.012,0x644834)
  const step=clear/14
  for(let j=0;j<14;j++){
    const colour=[0xd9954d,0xcc8843,0xd18a41,0xcf904a,0xd69753][j%5]
    box(step-.006,.254,.544,step*(j-6.5),y-.254,-.012,colour,1.25)
  }
}

/** SCU 12556. Slim tapered post, short projecting tail, shallow upturned
 * curve and narrow inclined fitting. The emitter uses the same local
 * centre as the halo, tree lighting and baked ground pool. */
export function courtLamp(add:Add){
  const grey=0x969da1,pale=0xbfc2bf
  const post=(r:number,t:number,a:number,b:number,colour:number)=>
    add(new T.CylinderGeometry(t,r,b-a,12).translate(0,(b+a)/2,0),colour)
  post(lightBase,.155,-.027,.154,0x666866)
  post(.143,.083,.154,.235,0x7c8080)
  post(.073,.037,.235,5.756,grey)
  post(.049,.047,5.253,5.365,0x747876)
  post(.049,.049,5.73,5.772,pale)
  add(new T.SphereGeometry(.046,8,5).translate(0,5.778,0),0xebeeeb)
  const arc=new T.QuadraticBezierCurve3(
    new T.Vector3(-.32,5.129,0),new T.Vector3(.278,5.515,0),new T.Vector3(1.094,5.76,0))
  add(new T.TubeGeometry(arc,7,.022,7,false),0x93999a)
  const tilt=.308
  const blade=(w:number,h:number,d:number,up:number,colour:number,finish=0)=>
    add(new T.BoxGeometry(w,h,d).rotateZ(tilt)
      .translate(eastReach-up*Math.sin(tilt),eastHead+up*Math.cos(tilt),0),colour,finish)
  blade(.55,.068,.198,.050,0x858b8d)
  blade(.42,.032,.152,0,0xffebce,2)
  blade(.399,.024,.145,.094,pale)
}
