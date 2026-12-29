import {classroomEnd,hallFrame,panel,returnWall} from '../model/auditoriumPlan'
import {teachingFrame} from './qimingLight'
import {seeded} from '../core/geometry'

/** One panel spans 8 pairs of long and short stones and 32 courses.
 * Light pointing is visible in SCU 35749. Width and wear are estimates.
 * The rough concrete relief stays on its existing, independent UV scale. */
export const stoneSpan=9.6
export function quayStone(ctx:CanvasRenderingContext2D,n:number){
  const rng=seeded(31179)
  const step=n/8,h=n/32
  ctx.fillStyle='#fffdf5'
  ctx.fillRect(0,0,n,n)
  for(let j=0;j<32;j++)for(let i=0;i<8;i++){
    const x=step*(i+(j%2)*.5)
    const y=j*h,split=step*(.645+.063*rng())
    for(const [u,w] of [[x,split],[x+split,step-split]]){
      const v=Math.floor(133+68*rng())
      const grad=ctx.createLinearGradient(0,y,0,y+h)
      for(const [p,k] of [[0,.51],[.27,.736],[.52,.925],[.88,1],[1,1.18]]){
        const c=Math.round(v*k)
        grad.addColorStop(p,'rgb('+c+','+(c-6)+','+(c-11)+')')
      }
      ctx.fillStyle=grad
      ctx.fillRect(u+1.67,y+2.32,w-3.34,h-4.18)
      if(u+w>n)ctx.fillRect(u-n+1.67,y+2.32,w-3.34,h-4.18)
    }
  }
  // Mineral streaks from the coping, with a broken edge at individual
  // courses. Coarser damp patches along the bank live in vertex colours.
  const pixels=ctx.getImageData(0,0,n,n)
  const data=pixels.data
  for(let x=0;x<n;x++){
    const s=x*Math.PI*2/n
    const run=Math.max(0,.86*Math.cos(9*s+.7)+.48*Math.cos(24*s-1.1)+.55*Math.sin(13*s)-.68)
    const stripe=Math.max(0,Math.sin(30*s)*.71+Math.sin(19*s)*.47-.63)
    for(let y=0,k=x*4;y<n;y++,k+=n*4){
      const mix=(rng()-.5)*38-(run*34+stripe*39)*(.67+rng()*.53)
      data[k]+=mix
      data[k+1]+=mix*.97
      data[k+2]+=mix*.91
    }
  }
  ctx.putImageData(pixels,0,0)
}

// A shallow west sun reaches the wall across the two pairs of columns.
// Keep the existing shadow map where it is darker. Rain streaks and the
// warm response of the damp stone are inferred, not measured reflectance.
const obstacles=panel.cols.flatMap(u=>panel.rows.map(v=>{
  const [x,z]=hallFrame.q(u,v)
  return 'shade=max(shade,stonePillar(vec2('+x.toFixed(4)+','+z.toFixed(4)+')-p.xz,p.y,beam));'
})).join('\n')

export const quaySun=teachingFrame+/* glsl */`
uniform bool quayMasonry;
float stonePillar(vec2 delta,float y,vec3 beam){
  float t=dot(delta,beam.xz);
  float across=dot(delta,vec2(-beam.z,beam.x));
  return step(0.,t)*(1.-smoothstep(5.87,6.77,y+t*beam.y))*(1.-smoothstep(.536,.822,abs(across)));
}
// Project the ray to the far edge of the sloping box. For the afternoon,
// west and night lights both axes point towards increasing u and v.
// A ray past the roof before the near edge never reaches the soffit.
float stoneCanopy(vec3 point,vec3 light){
  vec3 p=teachingPoint(point),v=teachingAxis(light);
  if(min(min(v.x,v.z),v.y)<=.001)return 0.;
  float end=min((${panel.b}-p.x)/v.x,(${panel.nose}-p.z)/v.z);
  vec3 exitPoint=p+v*min(end,(${panel.top}+.06-p.y)/v.y);
  float fold=clamp((exitPoint.z-(${panel.root}))/${(panel.bend-panel.root).toFixed(3)},0.,1.);
  float low=mix(${panel.low},${panel.deck},fold)-.22;
  float inside=min(end,min(exitPoint.x-${panel.a},exitPoint.y-low));
  return smoothstep(-.19,.18,inside);
}
float stoneScreen(vec3 p,vec3 beam){
  float shade=0.;
  ${obstacles}
  return max(.895*shade,stoneCanopy(p,beam));
}
vec3 stoneExposure(vec3 p,vec3 sun,float afternoonMix,float goldenMix){
  vec3 beam=sun/max(.001,length(sun.xz));
  vec3 warm=mix(vec3(1.),vec3(.442,.171,.094),goldenMix);
  float cover=stoneScreen(p,beam);
  return (1.-cover)*warm*(1.-.28*afternoonMix);
}
`

export const quayPath=/* glsl */`
// Walking level beside Qiming A. Use the teaching wing for the
// south-east light. The stage and piers are on the opposite side.
// Both bar and pavement use the same Lambert and GGX terms as stone.
uniform int quayPart;
vec3 quayWalk(vec3 point,vec3 pigment,float direct,float rainMix){
  vec3 light=teachingAxis(sunDirection);
  if(direct>0.&&rainMix<.5){
    if(light.z<-.001){
      vec3 p=teachingPoint(point);
      float t=-p.z/light.z;
      vec3 hit=p+light*t;
      float roof=hit.x<${classroomEnd}?26.08:${returnWall.head};
      float cover=min(min(hit.x,${returnWall.outer}-hit.x),min(t,roof-hit.y));
      // A grazing ray from the western approach can miss the front
      // then hit the return before it escapes over the rear parapet.
      float farEnd=min((p.z+27.24)/-light.z,(16.74-p.y)/max(.001,light.y));
      vec3 back=p+light*farEnd;
      float rear=min(min(178.36-back.x,back.x-120.),min(farEnd-t,-back.z));
      direct*=1.-smoothstep(-.22,.21,max(cover,rear));
    }else if(light.x>.001){
      vec3 beam=sunDirection/max(.001,length(sunDirection.xz));
      direct*=1.-stoneScreen(point,beam);
    }
  }
  vec3 top=roughFace(point,pigment,direct);
  return quayPart==2?top*.695:top;
}
`
