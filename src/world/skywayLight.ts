import {linkFrame as f,linkOpening as gap} from '../model/mingyuanLink'
import {officeFrame} from '../model/mingyuanPlaza'

// Intersect the two viewing rays with the *same* sunshade tips used by
// Yiming. There is a small skew between the mapped fronts of the two halls.
const [x0,z0]=officeFrame.local([101.4,326.64])
const [x1,z1]=officeFrame.local([150.42,290.17])
const width=Math.hypot(x1-x0,z1-z0)
const u=(x1-x0)/width,v=(z1-z0)/width
const x=x0-.87*v,z=z0+.87*u

export const linkGlass=/* glsl */`
vec3 linkHit(vec3 p,vec3 ray){
  const vec2 origin=vec2(${x.toFixed(6)},${z.toFixed(6)});
  const vec2 tangent=vec2(${u.toFixed(8)},${v.toFixed(8)});
  vec2 n=vec2(-tangent.y,tangent.x);
  float cosine=dot(ray.xz,n);
  float t=dot(origin-p.xz,n)/min(-.018,cosine);
  float along=dot(p.xz+t*ray.xz-origin,tangent);
  float h=p.y+t*ray.y;
  float hit=step(cosine,-.018)*step(0.,t)*step(0.,along)*step(along,${width.toFixed(3)})
           *step(.16,h)*step(h,20.21);
  hit*=1.-step(${gap.left},along)*step(along,${gap.right})*step(${gap.low},h)*step(h,${gap.high});
  return vec3(along,h,hit);
}
vec3 linkFins(vec3 at,float blur,float cloud){
  float phase=6.283185*(at.x-.041)/.35940268;
  float detail=1.-smoothstep(.058,.314,blur);
  float rhythm=cos(phase)*detail;
  float level=(at.y-1.65)/3.626;
  float ribs=smoothstep(.918,.998,cos(6.283185*level));
  float ledge=smoothstep(.765,.95,fract(level));
  float bay=floor(at.x/3.69);
  float lit=.84+.16*fract(bay*.736+floor(level)*.481);
  vec3 wall=vec3(.562,.495,.316)*(.91-.42*rhythm+.35*ribs-.26*ledge)*lit;
  return wall*mix(1.,.64,cloud);
}
bool onLink(vec3 p,vec3 n){
  return p.x<.226&&p.x>${f.start-.02}&&p.y>${f.sill-.025}&&p.y<${f.raised+.01}
    &&p.z>${f.back-.05}&&p.z<${f.front+.06}&&abs(n.z)>.82;
}
vec3 linkPane(vec3 p,vec3 viewRay,vec3 refl,vec3 sky,vec3 rgb,vec3 outside,vec3 inside,
              vec2 blur,float cloud,float nightMix,float dusk,float noise){
  // A reflected ray looks back towards the plaza. A transmitted ray must
  // also clear the second mullion, ceiling and opaque sill before it can
  // see Yiming. Neither ray is a screen-space copy of the other.
  float high=step(${f.head+.04},p.y);
  float direction=viewRay.z<0.?-1.:1.;
  float backZ=direction<0.?${(f.back+f.depth).toFixed(3)}:${(f.front-f.depth).toFixed(3)};
  vec3 farPane=p+viewRay*((backZ-p.z)/(direction*max(.055,abs(viewRay.z))));
  float bay=(farPane.x+${-f.first})/${f.pitch};
  float post=1.-smoothstep(.024,.054,abs(fract(bay+.5)-.5));
  float rail=1.-smoothstep(.029,.074,abs(farPane.y-${f.waist}));
  float clear=step(${f.sill},farPane.y)*step(farPane.y,${f.head})*step(${f.start},farPane.x)
    *step(farPane.x,${f.end})*(1.-high);
  float end=1.-smoothstep(.04,3.15,p.x+${-f.start});
  float rib=1.-smoothstep(.024,.087,abs(fract((p.x+${-f.first})/${f.pitch}+.5)-.5));
  float rim=pow(1.-clamp(abs(refl.z),0.,1.),3.);
  vec3 front=mix(sky,linkFins(outside,blur.x,cloud),outside.z);
  vec3 rear=mix(vec3(.136,.218,.281),linkFins(inside,blur.y,cloud),inside.z);
  // The fins seen beyond the far pane become less prominent behind the
  // blue reflection as the intersection recedes down the side of Yiming.
  float receding=smoothstep(17.,36.,inside.x)*inside.z;
  rear*=vec3(.657,.944,.776)*mix(vec3(1.),vec3(.237,.467,.746),receding);
  rear*=1.-.83*max(post,rail);
  vec3 corridor=mix(vec3(.062,.092,.108),rear,clear);
  float ceiling=step(${f.head},farPane.y)*(1.-high);
  corridor+=vec3(.047,.079,.077)*(1.-.72*post)*ceiling;
  vec3 tint=vec3(.394,.621,.617);
  vec3 daylight=(front*tint*(.53+.31*rim)+corridor*(.86-.35*rim))
    *(.83+.25*noise)*(.98-.36*end-.33*rib)*(.94-.48*dusk)+rgb*.061;
  // Deeper shade and green double glazing at the junction with Yiming.
  float recess=1.-smoothstep(2.2,10.6,p.x+${-f.start});
  vec3 glass=mix(vec3(.924,.975,.906),vec3(.59,.619,.423),recess);
  daylight*=mix(glass,vec3(.913,.96,.952),max(cloud,dusk));
  #ifdef OFFICE_GLASS
    // Match the lower contrast of the moving film curve on this glass.
    daylight*=vec3(1.213,1.227,1.206);
  #endif
  float lamp=smoothstep(.95,.997,cos((p.x+${-f.first})*1.785-1.57));
  vec3 glow=vec3(.644,.421,.219)*(.19+.25*noise+.44*ceiling*lamp+.14*clear);
  glow*=1.-.63*max(post*clear,rib);
  return mix(daylight,glow*(1.-.56*high)+.10*rgb,nightMix);
}
`
