import * as T from 'three'
import {eastHead,eastReach,eastSeatHeight} from '../model/eastFixtures'
import {benchHalf,lightBase} from '../model/streetFurniture'

type Add=(g:T.BufferGeometry,colour:number,finish?:number)=>void

// Cut the two exposed top edges. Duplicate the corners at each change
// in direction so that a thin bevel catches the light independently.
function bevel(width:number,height:number,depth:number,r:number){
  const a=width*.5,b=height*.5,c=depth*.5
  const shape=[[-c,-b],[c,-b],[c,b-r],[c-r,b],[-c+r,b],[-c,b-r]]
  const points:number[]=[],faces:number[]=[]
  for(let i=0;i<shape.length;i++){
    const [z,y]=shape[i],[v,w]=shape[(i+1)%shape.length]
    const offset=points.length/3
    points.push(-a,y,z,-a,w,v,a,w,v,a,y,z)
    for(const j of [0,2,1,0,3,2])faces.push(offset+j)
  }
  for(const side of [-1,1]){
    const offset=points.length/3
    for(const [z,y] of shape)points.push(side*a,y,z)
    for(let i=1;i<shape.length-1;i++){
      faces.push(offset,offset+(side===1?i+1:i),offset+(side===1?i:i+1))
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  g.setIndex(faces)
  g.computeVertexNormals()
  return g
}

/** Front and rear aprons are narrow staves folded over the seat.
 * Retain the same envelope as the navigation footprint. */
export function courtBench(add:Add){
  const y=eastSeatHeight
  const stone=0xbcbab6,span=2*benchHalf
  const box=(w:number,h:number,d:number,x:number,bottom:number,z:number,colour:number,finish=0)=>
    add(new T.BoxGeometry(w,h,d).translate(x,bottom+h*.5,z),colour,finish)
  // A low, continuous dark plinth with two broader feet embedded in
  // the paving, as seen under the light-coloured stone apron.
  box(1.10,.152,.466,0,-.017,-.012,0x575856)
  for(const sign of [-1,1]){
    box(.316,.154,.502,sign*.708,-.019,-.012,0x686965)
    const h=y-.249
    add(bevel(.198,h,.534,.009).translate(sign*(benchHalf-.099),.245+h/2,-.012),stone,.31)
  }
  box(span,.11,.534,0,.135,-.012,0xb8b6ae,.31)
  // A dark recess remains visible between each pair of wooden slats.
  const clear=span-2*.198
  box(clear,y-.27,.477,0,.245,-.012,0x644834)
  const step=clear/14
  for(let j=0;j<14;j++){
    const colour=[0xd9954d,0xcc8843,0xd18a41,0xcf904a,0xd69753][j%5]
    add(bevel(step-.006,.254,.544,.012).translate(step*(j-6.5),y-.127,-.012),colour,1.25)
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
