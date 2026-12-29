import {qimingFrame,start,end,bay,slotL,slotR,qimingStorey,classroomPier,classroomShift,classroomRib,grid,clayBays,clayPitch} from '../model/qimingArcade'
import {classroomOffset} from './qimingLight'
import {forecourt} from './libraryView'

// Transform the actual teaching block into the same two axes as
// libraryWindows. Calculate these coefficients once, not per fragment.
const origin=forecourt.frame.local(qimingFrame.q(0,0))
const along=forecourt.frame.local(qimingFrame.q(1,0)).map((v,i)=>v-origin[i])
const pair=(a:number[])=>'vec2('+a.map(x=>x.toFixed(6)).join(',')+')'
const n=(x:number)=>x.toFixed(5)
export const oppositeSchool=classroomOffset+/* glsl */`
// Integral of a repeating opaque band. Use the covered fraction on the
// reflected wall rather than toggling a single mullion at a distance.
float solidEdge(float x,float fill){
  return floor(x)*fill+min(fract(x),fill);
}
float solidFraction(float x,float fill,float pixel){
  float w=max(.036,pixel);
  return (solidEdge(x+.5*w,fill)-solidEdge(x-.5*w,fill))/w;
}
vec3 oppositeLight(vec3 background,vec3 p,vec3 r,PanePixel px,float distanceToWall,float direct){
  const vec2 origin=${pair(origin)},axis=${pair(along)};
  vec2 n=vec2(-axis.y,axis.x);
  float facing=-dot(n,r.xz);
  if(facing<=.08)return background;
  float t=dot(p.xz-origin,n)/facing;
  float distanceError=abs(t*length(r.xz)-distanceToWall);
  if(t<=0.||distanceError>9.)return background;
  vec3 hit=p+t*r;
  float x=dot(hit.xz-origin,axis);
  if(x<0.||x>${n(end)}||hit.y<0.||hit.y>26.)return background;
  // Differentiate the ray-plane intersection using inputs computed
  // before selecting the facade, including on the software path.
  vec3 dx=px.dx+t*px.rx,dy=px.dy+t*px.ry;
  dx+=r*dot(dx.xz,n)/facing;
  dy+=r*dot(dy.xz,n)/facing;
  float du=abs(dot(dx.xz,axis))+abs(dot(dy.xz,axis));
  float dh=abs(dx.y)+abs(dy.y);
  const float pitch=${n(bay)},level=${n(qimingStorey)};
  // A half-bay at the east end, then full width openings. A student
  // on the square sees the piers and dark glass in reversed order.
  float u=x-${n(start)};
  const float pierWidth=${n(classroomPier)};
  // The reflected openings and the blinds face the same way.
  float aligned=u+classroomShiftAt(x,hit.y);
  float pier=solidFraction(aligned/pitch-.5+.5*pierWidth/pitch,pierWidth/pitch,du/pitch);
  float slab=solidFraction((hit.y+.462)/level,1.018/level,dh/level);
  float covered=1.-(1.-pier)*(1.-slab);
  vec3 pane=vec3(.058,.068,.073);
  vec3 wall=vec3(.11,.094,.067)+direct*vec3(.486,.411,.302);
  if(u>0.&&hit.y>(x<${n(grid(16))}?level+.06:17.084)&&hit.y<25.22&&
      (x<${n(slotL)}||x>${n(slotR)}||hit.y<12.77||hit.y>20.45)){
    const float width=${n(classroomRib.width)},stagger=${n(classroomShift)};
    float rib=solidFraction((u+.5*(stagger+width))/pitch-.5,width/pitch,du/pitch);
    wall*=1.+.31*rib;
  }
  if(x<${n(start)})wall*=vec3(1.08,.932,.53);
  if(x>${n(clayBays.left)}&&x<${n(clayBays.right)}){
    float s=x-${n(clayBays.left)};
    if(hit.y<12.81){
      const float w=${n(clayPitch)};
      float wide=solidFraction((s-${n(clayBays.first)})/w,${n(clayBays.wide)}/w,du/w);
      float narrow=solidFraction((s+${n(clayBays.narrow)})/w,${n(clayBays.narrow)}/w,du/w);
      narrow*=1.-smoothstep(${n(clayPitch*(clayBays.count-1))}-du*.5,${n(clayPitch*(clayBays.count-1))}+max(du*.5,.005),s);
      float closed=1.-smoothstep(.5*w-du*.5,.5*w+max(.005,du*.5),abs(s-${n((clayBays.blind+.5)*clayPitch)}));
      covered=1.-clamp(wide+narrow,0.,1.)*(1.-slab)*(1.-closed);
      wall*=vec3(.73,.312,.217);
    }else if(hit.y<16.65){
      const float stepWidth=${n((clayBays.right-clayBays.left-.12)/clayBays.grille)};
      covered=solidFraction((s-.06)/stepWidth+.062,.124,du/stepWidth);
    }
  }
  if((x>${n(slotL)}&&x<${n(slotR)}&&hit.y>12.77&&hit.y<20.44)||
      (u>0.&&x<${n(slotL)}&&hit.y<level))
    covered*=.16;
  vec3 school=mix(pane,wall,covered);
  return mix(school,background,smoothstep(2.2,9.,distanceError));
}
`
