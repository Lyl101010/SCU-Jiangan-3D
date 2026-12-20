import {gateFrame} from '../model/axialPlan'
import {eastEntry} from '../model/eastEntry'
import type {Point} from '../core/types'
import {paving,pavilions} from '../../data/east-entrance.json'

/** Second strip of the plaza atlas, 9 px/m at the street gate. Project
 * the same small convex volumes used to keep the camera outside roofs and
 * piers. Multiply the solar term just once where their shadows overlap. */
export function entranceShade(ctx:CanvasRenderingContext2D,du:number,dv:number){
  ctx.save()
  ctx.setTransform(9,0,0,9,576,780-48*9)
  ctx.beginPath()
  ctx.rect(-64,47,128,38)
  ctx.clip()
  ctx.globalCompositeOperation='darken'
  ctx.lineJoin='round'
  function path(points:Point[]){
    ctx.beginPath()
    ctx.moveTo(...points[0])
    for(let j=1;j<points.length;j++)ctx.lineTo(...points[j])
    ctx.closePath()
  }
  const project=([u,v]:Point,h:number):Point=>[u+du*Math.max(0,h-paving),v+dv*Math.max(0,h-paving)]
  eastEntry({detail:false,volume:(shape,b,t)=>{
    const foot=shape[0].map(gateFrame.local)
    const base=foot.map(p=>project(p,b)),top=foot.map(p=>project(p,t))
    const high=t>3,penumbra=high?.265:.137
    if(b<.235||b>3){
      path(foot)
      ctx.fillStyle=b<.235?'#58ffdf':'#bfffea'
      ctx.fill()
      for(const [i,tone] of ['#eefff5','#dbffea','#c3ffe5','#a2ffde'].entries()){
        ctx.strokeStyle=tone
        ctx.lineWidth=(b<.235?1:1.62)*(4-i)*.144
        ctx.stroke()
      }
    }
    ctx.lineWidth=penumbra
    ctx.strokeStyle=high?'#ffbaff':'#ffbbff'
    ctx.fillStyle=high?'#ff54ff':'#ff72ff'
    for(const row of [base,top]){
      path(row)
      ctx.stroke()
      ctx.fill()
    }
    for(let j=0;j<base.length;j++){
      const k=(j+1)%base.length
      path([base[j],base[k],top[k],top[j]])
      ctx.stroke()
      ctx.fill()
    }
  }})
  ctx.restore()
}

const mid=pavilions.map(p=>((p.near+p.far)*.5).toFixed(3))
const axis=pavilions.map(p=>((p.axis+10.28)*.5).toFixed(3))

/** Two lighting strips under each roof. Use local horizontal metres
 * both on the stone and in the simplified material during movement. */
export const porchLight=/* glsl */`
vec3 entryLight(vec2 p,float height){
  if(p.y<45.||p.y>69.||abs(p.x)>19.)return vec3(0.);
  vec2 centre=p.x>0.?vec2(${axis[0]},${mid[0]}):vec2(${axis[1]},${mid[1]});
  vec2 off=abs(vec2(abs(p.x),p.y)-centre);
  vec2 d=max(vec2(0.),off-vec2(.45,1.23));
  float top=1.-smoothstep(3.79,4.16,height);
  float cone=.06+.94*top;
  vec2 spread=vec2(.25,.184)*mix(1.,1.96,smoothstep(0.,3.8,height));
  float spot=1./(1.+dot(d*d,spread));
  vec3 light=vec3(.572,.438,.283)*spot*spot*cone;
  return light*(1.-smoothstep(4.5,9.,length(d)));
}
`

export const porchFinish=/* glsl */`
uniform float pavilionMetal;
vec3 stoneReveal(vec3 rgb,vec3 pos,vec3 colour,float dark,float cloud){
  vec3 q=portalCoordinates(pos);
  vec2 g=q.xz;
  float u=abs(q.x),v=q.z,y=q.y;
  float piers=smoothstep(5.,6.9,u)*(1.-smoothstep(10.31,10.87,u));
  float roof=smoothstep(53.38,54.63,v)*(1.-smoothstep(58.98,60.34,v));
  float shade=piers*roof*(1.-smoothstep(3.91,4.24,y));
  float sill=1.-smoothstep(.06,.72,y);
  float ambient=(1.-.29*sill)*(1.-.22*shade);
  float day=(1.-dark)*(1.-cloud*.74);
  if(pavilionMetal<.5){
    float recess=smoothstep(14.1,17.,u)*(1.-smoothstep(60.16,61.6,v))*smoothstep(59.1,59.99,v);
    ambient*=1.-.16*recess*(.5+.5*smoothstep(1.,4.3,y));
    rgb*=vec3(1.068,1.063,1.054);
  }else{
    vec3 n=normalize(cross(dFdx(pos),dFdy(pos)));
    vec3 reflected=reflect(normalize(pos-cameraPosition),n);
    float gleam=mix(.006,.058,smoothstep(-.399,.674,reflected.y));
    rgb+=day*(1.-shade*.57)*gleam*(colour+vec3(.079,.095,.127));
  }
  return rgb*ambient+dark*entryLight(g,y)*(.15+colour);
}
`
