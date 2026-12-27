import {lamp as post} from '../model/artCourtPlan'
import {ceilingDrop,ceilingColumns,ceilingRows} from '../model/artPassagePlan'
import {level,lamp,stations,rail,top,toe,foot as lawnBase,green} from '../model/artLawnPlan'
import {shaft,piers,soffit} from '../model/artSkylightPlan'
import {courtStep} from '../model/artStepPlan'

// Reuse model coordinates, including all six irregularly spaced bollards.
// Clip illumination at each slab. Beam angles, intensity, the unmeasured
// inner-court bounce and colour temperature are estimated from the model geometry.
const f=(n:number)=>n.toFixed(4)
const {foot,west,width,rise,run,landing,base}=courtStep
const start=ceilingColumns[0],span=ceilingColumns[1]-start
export const artLight=/* glsl */`
float artSquared(vec3 d){return dot(d,d);}
float artDisk(vec2 d,float r){
  float a=max(0.,1.-dot(d,d)/(r*r));
  return a*a;
}
vec3 artSpill(vec3 p,vec3 albedo){
  float warm=0.,soft=0.;
  // Two rows of seven in the underpass. A broad beam on the ground,
  // a small bright patch near the soffit and a dark return above it.
  if(p.y<${f(soffit)}&&p.z>176.1&&p.z<191.2&&p.x> -547.&&p.x< -514.){
    float x=p.x+abs(${f(start)});
    float d=x-clamp(floor(x/${f(span)}+.5),0.,${f(ceilingColumns.length-1)})*${f(span)};
    float z=min(abs(p.z-${f(ceilingRows[0])}),abs(p.z-${f(ceilingRows[1])}));
    float h=abs(${f(ceilingDrop)}-p.y);
    float floorLight=artDisk(vec2(d,z),.75+.57*h);
    float rim=artDisk(vec2(d,z),1.42)*(1.-smoothstep(.12,1.12,h));
    float bound=smoothstep(176.1,178.04,p.z)*(1.-smoothstep(189.07,191.2,p.z));
    float along=smoothstep(-547.,-540.55,p.x)*(1.-smoothstep(-519.,-514.,p.x));
    soft+=bound*((.19+.22*floorLight)*along+.185*rim);
    warm+=bound*.29*floorLight;
  }
  // The five paired lights stop before the last solid pier.
  if(p.x> -555.2&&p.x< -541.6&&p.z>136.&&p.z<177.9&&p.y<${f(soffit)}){
    float z=100.;
    ${piers.slice(0,-1).map(u=>'z=min(z,abs(p.z-'+f(u)+'));').join('\n    ')}
    float d=abs(p.x+abs(${f(shaft)}))-1.136;
    float h=max(.0,${f(soffit)}-p.y);
    warm+=.51*artDisk(vec2(d,z),.73+h*.68);
    soft+=.107*artDisk(vec2(.74*d,z*.89),5.35);
  }
  // Cone of the flared post in front of the bilingual sign.
  if(p.x< -541.75&&p.z>184.){
    vec2 a=p.xz-vec2(${f(post[0])},${f(post[1])});
    float h=${f(post[2]-.18)}-p.y;
    warm+=.664*artDisk(a,1.78+max(0.,h)*1.69)*smoothstep(-.79,.82,h);
    soft+=.117*artDisk(a,11.7)*(1.-smoothstep(2.,7.,abs(h)));
  }
  // Knee-height lamps at the outer stair. The foot is partly lit by
  // the path at the bottom. The interior below the stair stays dark.
  if(p.x> -525.&&p.x< -517.&&p.z>213.){
    float height=${f(green)}-${f(green-lawnBase)}*clamp((p.z-${f(top)})/${f(toe-top)},0.,1.);
    float side=abs(p.x+520.21);
    float floorMask=(1.-smoothstep(1.19,2.28,side))*(1.-smoothstep(.28,1.04,abs(p.y-height)));
    float d=100.;
    ${stations.map(z=>'d=min(d,artSquared(p-vec3('+[rail,level(z)+lamp-.03,z].map(f).join(',')+')));').join('\n    ')}
    float a=max(.0,1.-d/8.42);
    warm+=.73*a*a/(1.+d*.39)*floorMask;
    soft+=floorMask*smoothstep(213.,215.5,p.z)*(.051+.143*artDisk(p.xz-vec2(-520.24,247.65),7.83));
  }
  // Light from the two levels of the western studios and the rail.
  // Use the rise of each flight and keep the lower passage open.
  if(p.x> -575.5&&p.x< -567.2&&p.z>115.&&p.z<137.){
    float s=${f(foot)}-p.z;
    float y=${f(base)}+${f(rise)}*(clamp(s/${f(run)},0.,1.)+clamp((s-${f(run+landing)})/${f(run)},0.,1.));
    float fall=1.-smoothstep(.28,2.87,abs(p.y-y));
    float edge=smoothstep(115.,119.,p.z)*(1.-smoothstep(132.,137.,p.z));
    float width=1.-smoothstep(1.84,4.12,abs(p.x+abs(${f(west+width*.5)})));
    float source=1.-smoothstep(.12,3.73,abs(p.x+abs(${f(west+width-.19)})));
    soft+=fall*edge*width*(.067+.159*source);
    warm+=fall*edge*width*(.035+.106*source);
  }
  // Diffuse reflection beside the exhibition and the approach to the turn.
  if(p.y<3.23){
    float display=artDisk(p.xz-vec2(-553.42,182.28),7.05);
    soft+=.134*display*(1.-smoothstep(1.35,3.23,p.y));
  }
  // Transmitted light just outside the tall display windows.
  if(p.x< -555.&&p.x> -588.&&p.z>176.&&p.z<187.){
    float v=smoothstep(-588.,-582.,p.x)*(1.-smoothstep(-561.,-555.,p.x));
    warm+=.173*v*(1.-smoothstep(.22,7.47,abs(p.z-178.18)))*(1.-smoothstep(.7,7.,p.y));
  }
  return (warm*vec3(1.,.54,.223)+soft*vec3(.873,.714,.532))*(.047+albedo);
}
`
