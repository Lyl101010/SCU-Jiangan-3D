import * as T from 'three'
import type {Point} from '../core/types'
import {vergeOutline} from '../model/jingxingGarden'
import {caseShapes} from '../model/qimingCases'
import {gardenHedges} from '../model/qimingGarden'
import type {Model} from '../model/api'
import {eastForecourt} from '../model/axial'
import {frame} from '../model/api'

/** Use the actual high detail profiles of the lamps, paired beds, stone
 * piers and railings. Only their contact on the plaza floor is wanted.
 * A circular shaft projects to a taper with round ends. At low sun, the
 * width across the shaft matters much more than the cap at each joint. */
export function forecourtGeometry(){
  const vertices:number[]=[],profile:number[]=[],indices:number[]=[]
  const point=(x:number,y:number,z:number,shade:number,side=0)=>{
    const i=vertices.length/3
    vertices.push(x,y,z)
    profile.push(shade,side)
    return i
  }
  function prism(ring:Point[],lo:number,hi:number,shade:number){
    // All the raised solids in this model are convex. Omit the underside.
    const n=ring.length
    const a=vertices.length/3
    for(const y of [lo,hi])for(const [x,z] of ring)point(x,y,z,shade)
    for(let i=0;i<n;i++){
      const left=a+i,right=a+(i+1)%n
      indices.push(left,right,right+n,left,right+n,left+n)
      if(i>0&&i<n-1)indices.push(a+n,left+n,right+n)
    }
  }
  const shapes:Pick<Model,'box'|'prism'|'cylinder'>={
    box([x,y,z],[w,h,d],_,yaw=0,surface){
      if(y+h*.5<.18)return
      const {q}=frame([x,z],yaw),r=w*.5,b=d*.5
      prism([q(-r,-b),q(-r,b),q(r,b),q(r,-b)],y-h*.5,y+h*.5,surface==='metal'?.75:.92)
    },
    prism([ring],base,height,_,surface){
      if(base+height<.18)return
      prism(ring,base,base+height,surface==='foliage'?.81:.92)
    },
    cylinder([x,y,z],r,h,_,surface,top=r){
      if(y+h*.5<.18)return
      const a=vertices.length/3
      for(const s of [-1,1]){
        const width=s<0?r:top
        const shade=surface==='lit'?.66:.93
        for(const side of [-1,1])point(x,y+s*h*.5,z,shade,side*width)
      }
      indices.push(a,a+1,a+3,a,a+3,a+2)
    }
  }
  eastForecourt(shapes,true)
  gardenHedges(shapes)
  caseShapes(shapes)
  vergeOutline(shapes)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  g.setAttribute('shape',new T.Float32BufferAttribute(profile,2))
  g.setIndex(indices)
  g.computeBoundingSphere()
  return g
}

export const forecourtVertex=/* glsl */`
attribute vec2 shape;
uniform vec3 shadeAxes;
uniform vec2 halfArea,origin;
varying vec3 values;
void main(){
  vec2 p=vec2(dot(position.xz,shadeAxes.xy)-position.y*shadeAxes.z,
              dot(position.xz,vec2(-shadeAxes.y,shadeAxes.x)));
  // Add one more sample across fine poles, then integrate coverage
  // across a texel. A narrow shaft survives even between pixel centres.
  float side=shape.y+sign(shape.y)*.12;
  p.y+=side;
  gl_Position=vec4((p-origin)/halfArea,0.,1.);
  values=vec3(shape.x,side,abs(shape.y));
}`
export const forecourtFragment=/* glsl */`
varying vec3 values;
void main(){
  float a=values.z>0.?smoothstep(-.12,.12,values.z-abs(values.y)):1.;
  gl_FragColor=vec4(values.x*a,0.,0.,1.);
}`
