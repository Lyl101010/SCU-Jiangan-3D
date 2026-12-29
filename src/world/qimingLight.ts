import roof from '../../data/qiming-roof.json'
import {bay,clayBays,classroomShift,goldEnd,grid,midDoor,porch,notchFraction,qimingStorey,slotL,slotR,start,steppedFloors} from '../model/qimingArcade'
import {northEnd,southEnd,panel,returnWall,classroomEnd,waterLobby} from '../model/auditoriumPlan'
import {rearGlass} from './returnGlass'
import {avenueLight} from './avenueLight'
import {glassHeight,stations,layers} from './hallView'

/** Light seen from the three separate sides of Qiming A. The glass at
 * the lake leans outwards. It reflects water and the opposite shore, not
 * just sky. The hall, blinds and seating are optical depth approximations. */
export const teachingFrame=/* glsl */`
vec3 teachingAxis(vec3 v){
  vec2 u=normalize(vec2(${(southEnd[0]-northEnd[0]).toFixed(4)},${(southEnd[1]-northEnd[1]).toFixed(4)}));
  return vec3(dot(v.xz,u),v.y,dot(v.xz,vec2(-u.y,u.x)));
}
vec3 teachingPoint(vec3 pos){
  return teachingAxis(pos-vec3(${northEnd[0]},0.,${northEnd[1]}));
}
`

// The roof slab is darker than the parapet. Stagger weathering across
// the long seams without repeating a photographed patch or baking the sun.
const fixed=(n:number)=>n.toFixed(3)
const contacts=[
  ...roof.rooms.map(([x,z,,w,d])=>[x,z,w,d,.41]),
  ...roof.rows.flatMap(({x,z,pitch,count,gap,depth,groups})=>
    Array.from({length:groups},(_,i)=>[x+i*(pitch*count+gap),z,pitch*count,depth,.25])),
  [roof.cap.x-1.38,roof.cap.z+1.56,2.76,2.86,.31]
]
export const teachingRoof=/* glsl */`
uniform sampler2D qimingNoise;
float roofBox(vec2 p,vec4 shape){
  vec2 d=abs(p-shape.xy)-shape.zw;
  return 1.-smoothstep(-.22,.71,max(d.x,d.y));
}
vec3 roofTint(vec3 colour,vec3 world){
  vec3 p=teachingPoint(world);
  // The three classroom wings have a lower membrane, interrupted by
  // the glazed caps. Sample the same aggregate at different scales.
  bool backRoof=abs(p.y-17.065)<.011;
  bool lightRoof=abs(p.y-15.13)<.005;
  if(abs(p.y-21.08)<.009||backRoof||lightRoof){
    vec2 uv=mat2(.968,.25,-.25,.968)*world.xz;
    vec2 bloom=texture2D(qimingNoise,uv*.00068).rg-.5;
    vec2 stain=texture2D(qimingNoise,uv*.0049+bloom*.012).gb-.5;
    vec2 rough=texture2D(qimingNoise,uv*.063+.042*stain).ra-.5;
    float dust=smoothstep(.11,.53,bloom.x+.49*stain.y+rough.x*.47);
    float speck=clamp(.91+bloom.y*.45+stain.x*.66+rough.y*.82+dust*.55,.36,1.96);
    if(backRoof||lightRoof){
      float d=min(p.x-146.52,164.11-p.x);
      float edge=lightRoof?min(d,23.92-p.z):min(-p.z-1.75,p.z+20.04);
      float curb=mix(.56,1.,smoothstep(-.08,1.1,abs(edge)+stain.x*.4));
      speck=mix(1.,speck,lightRoof?.47:.62)*curb;
    }
    return colour*speck*mix(vec3(.964,.993,1.),vec3(1.16,1.073,.98),dust);
  }
  if(abs(p.y-${fixed(roof.slab)})>.006)return colour;
  vec2 q=p.xz;
  vec2 grain=texture2D(qimingNoise,q*vec2(.00054,.00078)).rg-.5;
  // Offset and rotate the two finer scales. The small aggregate fades
  // into the mottled concrete in the distance via the existing mipmaps.
  vec2 wash=texture2D(qimingNoise,q*vec2(.0022,.0035)+grain*.004).gb-.5;
  vec2 chip=texture2D(qimingNoise,mat2(.029,-.019,.019,.029)*q+wash*.011).ra-.5;
  float flecks=texture2D(qimingNoise,q*.072+chip*.015).b-.5;
  float d=grain.x*.47+grain.y*.26+wash.y*.37+chip.y*.51+flecks*.38;
  // Irregular pale patches around the long joint and below the round top.
  float seam=1.-smoothstep(.15,2.55,abs(q.y+11.95+.009*q.x+wash.x*.83));
  float repair=1.-smoothstep(.4,6.7,length((q-vec2(92.4,-8.3))*vec2(.77,1.)));
  float wear=smoothstep(.17,.59,wash.x+chip.x*.67+grain.y*.31);
  float t=clamp(.79+d+(repair+.28*seam)*(.38+wash.x*.69)+wear*.47,.29,1.81);
  float edge=min(min(q.x-5.5,${fixed(classroomEnd-.23)}-q.x),min(-q.y,q.y+22.96+.01925*q.x));
  float shade=.38*(1.-smoothstep(.06,1.12,edge));
  ${contacts.map(([x,z,w,d,k])=>
    'shade=max(shade,'+fixed(k)+'*roofBox(q,vec4('+[x+w*.5,z-d*.5,w*.5,d*.5].map(fixed).join(',')+')));').join('\n  ')}
  vec3 stone=mix(vec3(.98,1.,1.),vec3(1.11,1.07,.89),wear*.56+repair*.36);
  return colour*t*(1.-shade)*stone;
}
`
// The angled gable is measured from the first corner in the classroom plan.
const endAxis=[Math.cos(goldEnd.yaw),-Math.sin(goldEnd.yaw)].map(n=>n.toFixed(7)).join(',')
const goldFrame=/* glsl */`
// SCU 34851. All panels on both sides of the notch must use the
// same seam origin. Project onto the wall, not the camera or each box.
vec2 goldAxes(vec3 p){
  vec2 offset=p.xz-vec2(${fixed(goldEnd.u)},${fixed(goldEnd.v)});
  const vec2 axis=vec2(${endAxis});
  return vec2(dot(offset,axis),dot(offset,vec2(-axis.y,axis.x)));
}
`
export const rearPanels=avenueLight+goldFrame+/* glsl */`
vec3 endSheet(vec3 p){
  // The continuous strip and its narrow return meet at a shared joint.
  // Exclude the shaded reveals and the recessed frame of each light.
  if(p.x>${fixed(classroomEnd-.01)}){
    float front=step(abs(p.z-${fixed(returnWall.face)}),.002);
    float side=step(abs(p.x-${fixed(returnWall.outer)}),.002)*
               step(${fixed(returnWall.side-.001)},p.z);
    float span=mix(${fixed(returnWall.face)}-p.z,p.x-${fixed(returnWall.outer)},front);
    return vec3(span/1.12,(${fixed(returnWall.head)}-p.y)/.623,max(front,side));
  }
  vec2 endPoint=goldAxes(p);
  float x=endPoint.x,z=endPoint.y;
  float face=step(-.081,x)*step(x,${fixed(goldEnd.span+.041)})*step(abs(z-${fixed(goldEnd.face)}),.002);
  return vec3((x-${fixed(goldEnd.span*notchFraction)})/1.21,(26.13-p.y)/.623,face);
}
vec3 goldSheet(vec3 rgb,vec3 cell,vec2 pixel,float sunny,bool moving){
  // Fraction of this pixel covered by a dark joint. Fade the grid
  // before an entire repeat collapses to one pixel.
  vec2 halfGap=vec2(.0115,.0205);
  vec2 d=abs(fract(cell.xy+.5)-.5);
  vec2 edge=.5*pixel;
  vec2 gap=(clamp(d+edge,-halfGap,halfGap)-clamp(d-edge,-halfGap,halfGap))/pixel;
  gap*=(1.-smoothstep(.48,.92,pixel))*mix(.39,1.,sunny);
  float satin=fract(dot(floor(cell.xy),vec2(.618034,.3531)))-.5;
  float gain=1.+.068*satin*(1.-smoothstep(.36,.89,max(pixel.x,pixel.y)));
  // Match the two tone curves in the bright highlights, where the
  // fast filmic fit saturates differently from the ACES transform.
  vec3 colour=moving?vec3(5.03,2.33,1.63):vec3(2.56,1.73,.294);
  return rgb*mix(vec3(1.),colour,sunny)*gain*(1.-.89*gap.x)*(1.-.88*gap.y);
}
// The parapet shades the lake side. Project from the cladding into
// the same classroom envelope for the normal and dawn motion paths.
float hallExposure(vec3 p,vec3 light){
  vec3 ray=teachingAxis(light);
  float edge=.24+(26.14-p.y)*max(-ray.z,0.)/max(ray.y,.04);
  float reach=(26.14-p.y)*max(-ray.x,0.)/max(ray.y,.04);
  float gap=p.x-${fixed(classroomEnd)};
  return max(smoothstep(edge-.46,edge+.46,p.z),1.-smoothstep(gap-.35,gap+.35,reach));
}
bool isHallCheek(vec3 p){
  return abs(p.x-${fixed(panel.a)})<.017&&p.z> ${fixed(panel.root-.01)}&&p.z<${fixed(panel.lip+.03)}&&p.y>${fixed(panel.low-.06)}&&p.y<${fixed(panel.top+.03)};
}
vec3 hallCheek(vec3 rgb,vec3 p,vec3 light,float sunny,bool moving){
  float sun=hallExposure(p,light);
  float openSky=smoothstep(-1.6,20.5,p.z);
  vec3 shade=moving?mix(vec3(.143,.166,.217),vec3(.286,.315,.395),openSky)
                   :mix(vec3(.27,.305,.382),vec3(.538,.573,.665),openSky);
  vec3 lit=moving?vec3(.913,.932,.97):vec3(.766,.814,.901);
  return rgb*mix(vec3(1.),mix(shade,lit,sun),sunny);
}
vec3 rearCladding(vec3 rgb,vec3 pos,vec3 pigment,float shade,float sunny,bool moving,vec3 sunVector){
  vec3 p=teachingPoint(pos);
  float rear=p.z+23.13+.01925*(p.x-9.08);
  float course=p.y/.66;
  float joint=p.x/.632;
  float radius=clamp(fwidth(joint),.001,1.);
  float width=clamp(fwidth(course),.004,1.45);
  vec3 endPanel=endSheet(p);
  vec2 pixel=max(vec2(.0001),fwidth(endPanel.xy));
  if(endPanel.z>.5)return goldSheet(rgb,endPanel,pixel,sunny,moving);
  if(p.x>5.51&&p.x<5.70&&p.z> -1.51&&p.z<.06){
    vec3 light=moving?vec3(.25,.33,.55):vec3(.50,.61,.84);
    return rgb*mix(vec3(1.),light,sunny);
  }
  if(sunny>.001&&isHallCheek(p))
    return hallCheek(rgb,p,sunVector,sunny,moving);
  if(p.x<29.74||p.x>94.58||rear<-.06||rear>.54||p.y>16.81)return rgb;
  // The red recesses and the pale wall have independent courses.
  float red=smoothstep(.093,.28,pigment.r-pigment.g);
  float slit=abs(fract(course+.5)-.5);
  float shadow=(1.-smoothstep(.018-width*.53,.018+width*.53,slit))*
    min(1.,.061/width);
  float inner=mix(1.,.47,smoothstep(.0,.53,rear));
  vec3 paint=rgb*(1.-.818*red*shadow)*mix(1.,inner,red);
  paint*=mix(vec3(1.),vec3(.466,.557,.673),shade);
  if(sunny>.01){
    float lift=smoothstep(1.,10.,p.y);
    vec3 light=paint*mix(mix(vec3(2.02,1.17,1.33),vec3(2.83,2.49,3.01),lift),
                          mix(vec3(.63,.83,1.12),vec3(.84,1.17,1.54),lift),red);
    light+=red*vec3(.004,.003,.004);
    light*=mix(vec3(1.),vec3(.187,.261,.492),ginkgoShade(p));
    paint=mix(paint,light,sunny);
  }
  // Light ashlar with fine staggered vertical joints at floor level.
  float edge=abs(fract(joint+.5+.5*floor(p.y/4.2))-.5);
  float line=(1.-smoothstep(.008-radius*.52,.008+radius*.52,edge))*min(1.,.024/radius);
  float band=1.-smoothstep(.995,1.12,mod(p.y,4.2));
  return paint*(1.-.52*line*band*(1.-red));
}
`
// The lake frontage faces northwest. On a clear morning its recessed
// bays see cool skylight, the deep terrace sees even less. Apply in the
// building frame so the openings do not brighten as the camera turns.
const soffitHeight=`${fixed(panel.low)}+${fixed(panel.deck-panel.low)}*clamp((p.z-(${fixed(panel.root)}))/${fixed(panel.bend-panel.root)},0.,1.)`
export const hallOverhang=/* glsl */`
// Project the ray to the far edge of the sloping box. For the afternoon,
// west and night lights both axes point towards increasing u and v.
// A ray past the roof before the near edge never reaches the soffit.
float hallOverhang(vec3 p,vec3 v){
  if(min(min(v.x,v.z),v.y)<=.001)return 0.;
  // The glazing is raked. Intersect its leaning plane as well as the
  // bottom vertical trim, then clip the ray to the side and cap.
  const float slope=${((panel.lip-panel.nose)/(panel.top-panel.deck)).toFixed(7)};
  float pane=(${panel.nose}-p.z+(p.y-${panel.deck})*slope)/max(.001,v.z-slope*v.y);
  float end=min((${panel.b}-p.x)/v.x,max((${panel.nose}-p.z)/v.z,pane));
  vec3 exitPoint=p+v*min(end,(${panel.top}+.06-p.y)/v.y);
  float fold=clamp((exitPoint.z-(${panel.root}))/${(panel.bend-panel.root).toFixed(3)},0.,1.);
  float low=mix(${panel.low},${panel.deck},fold)-.22;
  float inside=min(end,min(exitPoint.x-${panel.a},exitPoint.y-low));
  return smoothstep(-.19,.18,inside);
}
`
export const classroomShade=goldFrame+hallOverhang+/* glsl */`
// The three-storey red wall has solid backing immediately behind the
// glazing. Sunrise cannot reach the projecting sides of the brick piers.
// In the afternoon the sloping hall shades the opposite end of the row.
float bayExposure(vec3 p,vec3 light){
  // No direct sun through the rear wall or overhanging ceiling. This
  // is used only where there is no shadow-map sample.
  if(p.x>${fixed(porch.left)}&&p.x<${fixed(porch.right)}&&p.y<${fixed(porch.soffit)}&&
      p.z> ${fixed(porch.wall-.24)}&&p.z<${fixed(porch.lip)}){
    if(light.z<.0)return 0.;
    float v=p.z+light.z*(${fixed(porch.soffit)}-p.y)/max(.02,light.y);
    return smoothstep(${fixed(porch.lip-.06)},${fixed(porch.lip+.06)},v);
  }
  if(p.x<${fixed(clayBays.left-.23)}||p.x>${fixed(clayBays.right+.23)}||
     p.y>12.88||p.z<-.46||p.z>.23)return 1.;
  if(light.z<-.001)return 0.;
  return 1.-hallOverhang(p,light);
}
// The slab rises towards the lake. The soffit sees very little open sky
// at the back. The round supports receive side light from the nearest
// unblocked bank and a warmer reflection from the brick wall behind.
// At dawn a sun ray from any side of these supports runs into the
// classroom front or the underside of the hall. The motion pass can
// precede the first shadow map or move out of its coverage. Limit the
// fallback to the two rows under the hall.
bool shelteredSupport(vec3 p){
  vec2 d1=abs(p.xz-vec2(${fixed(panel.cols[0])},${fixed(panel.rows[0])}));
  vec2 d2=abs(p.xz-vec2(${fixed(panel.cols[1])},${fixed(panel.rows[1])}));
  vec2 d=min(d1,d2);
  return p.y<${fixed(panel.deck)}&&max(d.x,d.y)<.78;
}
// Estimate the warm return from the west bank. Use the hall axis and
// the radius of each column. Turning the camera must not turn the light.
vec3 dawnSupport(vec3 rgb,vec3 p,vec2 normal,vec2 toBank,float drop,float end,float lakeRow,bool moving){
  float shore=(1.-end)*(1.-lakeRow);
  float water=smoothstep(.51,6.19,drop);
  float foot=smoothstep(4.25,7.834,drop);
  float up=smoothstep(3.52,5.47,p.y);
  float side=dot(normal,toBank);
  // Open side facing the nearer classroom receives a cooler fill.
  // The remaining supports are more sheltered by the red colonnade.
  float wrap=smoothstep(-1.02,.38,side);
  vec3 shade=vec3(.422,.176,.125)+vec3(.44,.26,.181)*wrap;
  shade+=vec3(.235,.115,.092)*water+vec3(.502,.567,.418)*foot*(.36+.79*wrap);
  vec3 open=vec3(.641,.56,.478)+vec3(1.02,.934,.854)*smoothstep(.61,4.19,drop)*(.79+.42*wrap)+vec3(.28)*foot;
  vec3 fill=mix(shade,open,shore);
  float indirect=shore+end*lakeRow;
  float glow=smoothstep(.044+.236*indirect,.346+.244*indirect,side)*up*(1.-.4*indirect);
  vec3 gold=(moving?vec3(1.47,.173,.006):vec3(1.19,.132,.0))*glow;
  return rgb*fill*(moving?vec3(1.017,.873,.853):vec3(1.))+gold;
}
vec3 shadeBelowHall(vec3 rgb,vec3 p,float daylight,float morning,vec2 toBank,bool moving){
  if(daylight<.001&&morning<.001)return rgb;
  float side=min(p.x-${fixed(panel.a)},${fixed(panel.b)}-p.x);
  float depth=${fixed(panel.nose)}-p.z;
  float height=${soffitHeight};
  float drop=height-p.y;
  if(side<-.002||p.z<${fixed(panel.root)}||depth<.015||drop<.021)return rgb;
  vec2 centre=vec2(p.x<${fixed((panel.a+panel.b)/2)}?${fixed(panel.cols[0])}:${fixed(panel.cols[1])},
                   p.z<${fixed((panel.rows[0]+panel.rows[1])/2)}?${fixed(panel.rows[0])}:${fixed(panel.rows[1])});
  vec2 normal=(p.xz-centre)/.68;
  float radial=dot(normal,normal);
  if(morning>.5&&drop<=.47&&radial<5.76){
    // Warm fill above the lake-facing quadrant of each bearing, in
    // continuation of the reflection on the support beneath it.
    vec2 offset=normal-toBank*.846;
    float warm=1.-smoothstep(.09,2.21,dot(offset,offset));
    float beam=smoothstep(.048,.33,drop);
    return rgb+vec3(.377,.072,.005)*warm*beam;
  }
  if(drop>.47&&radial>.88&&radial<1.22){
    // At the far row the open shore lights the curved side, while
    // the nearer row also sees the long red classroom front.
    float lake=smoothstep(.57,4.26,drop);
    float end=smoothstep(${fixed(panel.cols[0]+.85)},${fixed(panel.cols[1]-.85)},p.x);
    float sideLight=dot(normal,vec2(mix(-.75,.91,end),.43));
    float downstage=smoothstep(${fixed(panel.rows[0]-.7)},${fixed(panel.rows[1]+.7)},p.z);
    if(morning>.5)return dawnSupport(rgb,p,normalize(normal),toBank,drop,end,downstage,moving);
    float light=.472+.314*lake+.132*sideLight-.067*end-.164*downstage;
    light=(light+.079*end*(1.-downstage))*(moving?1.072:1.);
    vec3 warm=mix(vec3(1.151,.887,.545),vec3(1.108,.948,.691),end);
    vec3 fill=warm*clamp(light,.143,1.);
    return rgb*mix(vec3(1.),fill,daylight);
  }
  if(drop>.56||morning>.5)return rgb;
  float openSide=1.-smoothstep(.09,5.68,min(side,depth));
  float water=smoothstep(1.27,21.23,p.z);
  float rim=1.-smoothstep(.047,.318,side);
  float ambient=.174+.187*water+openSide*(.093+.109*water);
  ambient=mix(ambient,.76,rim);
  vec3 shade=vec3(1.035,.998,1.062)*ambient*(moving?.974:1.);
  return rgb*mix(vec3(1.),shade,daylight);
}
vec3 classroomLight(vec3 rgb,vec3 p,float sunny,float daylight,float morning,vec2 toBank,float glass,bool moving){
  if(glass<.5&&p.x>${fixed(panel.a-.1)}&&p.x<${fixed(panel.b+.1)}&&p.y<${fixed(panel.deck+.04)})
    return shadeBelowHall(rgb,p,daylight,morning,toBank,moving);
  if(sunny<.001)return rgb;
  if(glass>.5){
    // A gilded recess around the rear curtain reflects warm ground
    // and the opposite trees. The corner glass faces the shade.
    vec2 endPoint=goldAxes(p);
    if(endPoint.x> -1.20&&endPoint.x<${fixed(goldEnd.span*notchFraction+.01)}&&
       endPoint.y> -3.23&&endPoint.y< -3.01&&p.y<15.65){
      float high=smoothstep(1.65,6.24,p.y);
      vec3 lift=moving?mix(vec3(1.34,.91,.55),vec3(2.61,1.75,1.07),high)
                      :mix(vec3(2.01,1.39,.81),vec3(4.34,2.90,1.50),high);
      return rgb*mix(vec3(1.),lift,sunny);
    }
    if(p.x>.18&&p.x<5.64&&p.z> -1.59&&p.z< -1.35){
      vec3 tint=moving?vec3(1.38,.82,.58):vec3(1.77,1.03,.69);
      return rgb*mix(vec3(1.),tint,sunny);
    }
  }
  if(p.x<5.51||p.x>${fixed(classroomEnd+.15)}||p.y<.01||p.y>26.2||p.z< -10.1||p.z>.68)return rgb;
  float high=smoothstep(.48,25.4,p.y);
  float bay=smoothstep(.018,.39,-p.z);
  bool clay=p.x>${fixed(clayBays.left)}&&p.x<${fixed(clayBays.right)}&&p.y<12.82;
  vec3 fill=clay?(moving?vec3(.181,.46,.91):vec3(.285,.696,1.29))
                :(moving?vec3(.32,.353,.431):vec3(.35,.405,.51));
  fill*=mix(.88,1.1,high);
  fill*=1.-.127*bay;
  if(moving&&p.y>4.25&&p.z>.039&&p.z<.12&&(p.x<${fixed(grid(16))}||p.y>17.08))
    fill*=1.24;
  fill=mix(fill,vec3(.422,.439,.49),glass*(clay?.23:.58));
  // Between the side cheeks of the two-storey opening and under
  // the entrance soffit, less of the sky is visible at the back.
  float terrace=step(${fixed(slotL-.21)},p.x)*step(p.x,${fixed(slotR+.21)})*
    step(12.89,p.y)*step(p.y,20.54);
  float arcade=step(p.x,${fixed(slotL+.1)})*step(p.y,4.1);
  float shelter=max(terrace,arcade);
  float deep=smoothstep(.02,3.51,-p.z);
  // The glazing includes light from the square, even at the back.
  // The columns and jambs receive a weaker, warmer bounce off the steps.
  fill*=1.-shelter*(.062+.405*deep);
  if(arcade>.5){
    // Match the reflected fill on the shaded horizontal treads.
    if(p.y<.47&&p.z< ${fixed(porch.front+.03)}&&p.x>${fixed(porch.left-.01)}&&p.x<${fixed(porch.right+.01)}){
      vec3 floorFill=moving?vec3(1.49,1.51,1.61):vec3(1.);
      fill=mix(floorFill,fill,step(p.z,-.49)*step(-1.25,p.z)*
        (1.-smoothstep(.327,.341,abs(mod(p.x-${fixed(start)},${fixed(bay)})-${fixed(bay*.5)}))));
      return mix(rgb,rgb*fill,sunny);
    }
    if(glass<.5&&p.z> ${fixed(porch.wall+porch.grip-.021)}&&p.z< ${fixed(porch.wall+porch.grip+.021)}&&p.y>1.02&&p.y<1.98){
      float shine=smoothstep(${fixed(porch.wall+porch.grip-.005)},${fixed(porch.wall+porch.grip+.019)},p.z);
      return rgb+vec3(.166,.113,.044)*(.17+.83*shine)*sunny;
    }
    vec3 bounce=mix(vec3(.131,.117,.103),vec3(.256,.249,.229),glass);
    fill+=bounce*(.74+.26*deep)*(1.-smoothstep(2.81,4.09,p.y)*.47);
  }
  vec3 soffit=mix(vec3(1.88,1.55,1.39),vec3(.48,.42,.36),smoothstep(16.57,19.66,p.y));
  fill*=mix(vec3(1.),soffit,terrace*deep);
  return mix(rgb,rgb*fill,sunny);
}
`
export const teachingSpill=/* glsl */`
// Light returned from glazing and water is strongest at the sill and
// on the folded soffit. Leave the long shaded cheek and the pier feet dark.
vec3 hallBounce(vec3 rgb,vec3 point){
  vec3 p=teachingPoint(point);
  vec3 face=cross(dFdx(p),dFdy(p));
  if(p.x<${fixed(panel.a-.54)}||p.x>${fixed(panel.b+.54)}||p.z< ${fixed(panel.root-.3)}||p.z>${fixed(panel.lip+.41)}||p.y>${fixed(panel.top+.3)})return rgb;
  vec3 n=abs(face)/max(.000001,length(face));
  float rim=smoothstep(${fixed(panel.nose-.98)},${fixed(panel.nose-.2)},p.z);
  float upper=smoothstep(${fixed(panel.deck-1)},${fixed(panel.deck-.05)},p.y);
  float height=smoothstep(2.78,6.94,p.y);
  float top=smoothstep(8.22,14.36,p.y);
  float light=smoothstep(1.42,${fixed(panel.bend+.48)},p.z);
  float edge=1.-smoothstep(.07,.35,min(abs(p.x-${fixed(panel.a)}),abs(p.x-${fixed(panel.b)})));
  // Dark reveal immediately inside the cheek and behind the drip
  // edge. Only the folded underside sees light from the open water.
  if(p.y<${fixed(panel.deck+.012)}&&p.y>${fixed(panel.low-.64)}){
    float drop=${soffitHeight}-p.y;
    float end=min(p.x-${fixed(panel.a)},${fixed(panel.b)}-p.x);
    float inset=${fixed(panel.nose)}-p.z;
    // The cross beam extends .407 m below its centreline elevation, plus
    // .073 m at the sloped edge. Leave room for subpixel extrapolation
    // along shared faces, including the front sill at negative inset.
    if(drop>.012&&drop<.62&&inset>-.32&&end>-.29){
      float edge=smoothstep(.37,5.77,end)*smoothstep(.282,1.194,inset);
      float faceLight=.375+.625*n.y;
      float plane=smoothstep(.054,.116,drop);
      float under=faceLight*plane*edge*(.48+.46*light);
      float drip=1.-smoothstep(.36,1.92,inset);
      float inner=smoothstep(.08,3.62,end);
      vec3 ambient=mix(vec3(.019,.008,.004),vec3(.064,.021,.011),drip*inner);
      return rgb*mix(vec3(.039,.037,.033),vec3(.349,.158,.087),edge)
             +ambient+vec3(.39,.078,.003)*under;
    }
  }
  // Separate the shaded end wall from the glass returns and the
  // soffit. Do not extend a bright horizontal band round the corner.
  float cheek=edge*smoothstep(.81,.975,n.x);
  float lip=rim*upper*(.23+.42*n.z)*(.784+.38*top);
  float sill=1.-smoothstep(${fixed(panel.deck+.57)},${fixed(panel.deck+.71)},p.y);
  float warmth=smoothstep(${fixed(panel.a+.42)},${fixed(panel.cols[1])},p.x);
  lip*=mix(1.,.91+1.482*warmth,sill);
  // The bright upper crossbars are in front of the tilted glass.
  // Their lower faces and the thin sill stay in shade.
  float upperGrid=smoothstep(11.25,12.19,p.y)*(1.-smoothstep(13.94,14.13,p.y));
  lip*=1.+.562*upperGrid;
  float recess=smoothstep(${fixed(panel.top-.98)},${fixed(panel.top-.84)},p.y)
               *(1.-smoothstep(${fixed(panel.top-.693)},${fixed(panel.top-.66)},p.y));
  lip*=1.-.86*recess;
  float fold=height*(1.-smoothstep(${fixed(panel.deck-.53)},${fixed(panel.deck+.25)},p.y))*(.076+.113*light)*(.51+.49*n.y);
  float glow=mix(lip+fold,.057,cheek);
  float lower=(1.-rim)*height*(1.-smoothstep(${fixed(panel.deck-.4)},${fixed(panel.deck+.02)},p.y))*(1.-cheek);
  vec3 reflected=vec3(1.12,.269,.018)*glow;
  return rgb*mix(vec3(1.),vec3(.876,.598,.434),lower)+reflected;
}
vec3 teachingLights(vec3 world){
  vec3 a=teachingPoint(world);
  if(a.z< -3.66||a.z>15.||a.x< -.5||a.x>34.||a.y>5.)return vec3(0.);
  vec2 p=a.xz;
  float bay=clamp(floor((p.x-${fixed(grid(.5))})/${bay.toFixed(6)}),0.,5.);
  float u=p.x-${fixed(grid(1))}-bay*${bay.toFixed(6)};
  vec2 d=vec2(u*.53,(p.y+.57)*.318);
  float light=.57/(1.+dot(d,d));
  float span=1.-smoothstep(10.4,14.81,abs(p.x-${fixed(grid(3.5))}));
  float front=1.-smoothstep(2.,9.,p.y);
  float approach=1.-smoothstep(3.,14.,distance(p,vec2(16.11,-2.3)));
  float spill=span*front*(.136+light)+.153*approach;
  return vec3(.442,.327,.183)*spill*(1.-smoothstep(3.7,4.64,a.y));
}
`
// Shared with the reflected view in the library's bowed windows.
export const classroomOffset=/* glsl */`
float classroomShiftAt(float x,float y){
  float level=floor(y/${fixed(qimingStorey)});
  bool shifted=level==${fixed(steppedFloors[1])}||
    (level==${fixed(steppedFloors[0])}&&x<${fixed(grid(16))});
  return shifted?${fixed(classroomShift)}:0.;
}
`
export const teachingGlass=classroomOffset+/* glsl */`
uniform sampler2D hallView;
// Undo the perspective compression of the skyline. Move the ray's
// origin from the middle of the glazing to the height of this pixel.
float shoreMask(vec4 hit,float incline,float y,float soft){
  float invD=hit.g/(110.*max(.006,1.-hit.g));
  float h=.5+atan(4.*(incline+(y-${glassHeight.toFixed(4)})*invD))*.318309886;
  float altitude=hit.r+hit.a/256.;
  return smoothstep(0.,.05,hit.g)*smoothstep(-soft,soft,altitude-h)*smoothstep(-.006,.006,incline+y*invD);
}
float qimingBar(float x,float w){
  float fw=clamp(fwidth(x),.001,.49);
  return 1.-smoothstep(w-fw*.48,w+fw*.5,abs(fract(x)-.5));
}
${rearGlass}
vec3 teachingPane(vec3 initial,vec3 point,vec3 gaze,vec3 reflectedRay,vec3 sunVector,
                 float nights,float cloud,float dusk,float morning,float afternoon,float late){
  vec3 p=teachingPoint(point);
  vec3 d=teachingAxis(gaze);
  vec2 tilt=d.xy/max(.18,-d.z);
  if(p.x>11.&&p.x<183.&&p.z< -29.&&p.y<1.068)
    return initial*.69+vec3(1.806,1.187,.529)*nights;
  if(p.x>12.44&&p.x<168.87&&p.y<25.25&&p.z< -21.91&&p.z> -28.1)
    return classroomReturn(initial,p,d,teachingAxis(reflectedRay),nights,cloud,max(dusk,morning));
  if(p.x>${fixed(panel.a-.1)}&&p.x<${fixed(panel.b+.11)}&&p.z>${fixed(panel.nose-panel.inset-.012)}&&p.y>${fixed(panel.deck-.06)}&&p.y<${fixed(panel.top+.085)}){
    // Above the stage, rows of lights are successively further away in
    // the glass. Two framing layers move relative to the outer curtain.
    vec2 bay=p.xy+tilt*2.48;
    vec2 rear=p.xy+tilt*5.74;
    float glow=textureLod(skyNoise,(vec2(floor((p.x-${fixed(panel.a+.06)})*.5),39.)+.5)/256.,0.).g;
    float col=qimingBar((bay.x-${fixed(panel.a-.08)})*.166+.5,.025);
    float second=qimingBar((rear.x-${fixed(panel.a)})/2.02+.5,.021);
    float cap=smoothstep(${fixed(panel.top-1.345)},${fixed(panel.top-1.145)},bay.y);
    float glassTrim=qimingBar((bay.y-1.21)*.585,.024);
    float lamp=qimingBar((rear.x+.31)*.314,.104)*smoothstep(${fixed(panel.top-1.2)},${fixed(panel.top-.98)},rear.y);
    float rail=smoothstep(.917,.991,cos((bay.y-8.98)*6.24));
    float backs=abs(fract((bay.x+1.736)*1.747)-.5);
    float seat=smoothstep(.294,.402,backs);
    float chair=(1.-smoothstep(8.91,9.03,bay.y+.21*seat))*(1.-.61*seat);
    float bright=.53+.47*glow;
    vec3 steel=mix(vec3(.039,.057,.052),vec3(.174,.23,.214),smoothstep(8.55,13.42,bay.y));
    vec3 space=mix(steel,vec3(.385,.351,.277),cap);
    space+=vec3(.107,.079,.052)*rail;
    space=mix(space,vec3(.082,.045,.028),chair);
    space*=bright*(1.-.39*second)*(.98-.47*col)*(1.-.22*glassTrim);
    vec3 r=reflectedRay;
    float shimmer=texture2D(skyNoise,r.xz*vec2(.15,.052)+vec2(r.y*.19,.06)).r;
    float skyline=smoothstep(-.125,-.057,r.y+.047*(shimmer-.4));
    vec3 lake=mix(vec3(.034,.11,.147),vec3(.133,.263,.342),shimmer);
    vec3 trees=mix(vec3(.041,.092,.054),vec3(.166,.238,.172),glow);
    vec3 reflected=mix(lake,trees,skyline);
    reflected=mix(reflected,vec3(.159,.275,.363),smoothstep(.013,.106,r.y));
    // Three rows per eye position. A roof beyond the first facade
    // may be seen above it. Compare tree depth only to the visible wall.
    vec3 outRay=teachingAxis(r);
    float az=.5+atan(outRay.x,max(.00001,outRay.z))*.318309886;
    float elevation=outRay.y/max(length(outRay.xz),.001);
    float station=clamp((p.x-${panel.a})/${(panel.b-panel.a).toFixed(4)},0.,1.);
    vec2 uv=vec2(az,(.5+station*${stations-1}.)/${layers*stations}.);
    vec4 high=texture2D(hallView,uv);
    vec4 nearWall=texture2D(hallView,uv+vec2(0.,1./3.));
    vec4 crown=texture2D(hallView,uv+vec2(0.,2./3.));
    float roof=shoreMask(high,elevation,p.y,.002);
    float wall=shoreMask(nearWall,elevation,p.y,.002);
    float outline=max(roof,wall);
    float colour=mix(high.b,nearWall.b,wall);
    float depth=mix(high.g,nearWall.g,wall)*outline;
    float leaves=shoreMask(crown,elevation,p.y,.008)*smoothstep(-.016,.014,crown.g-depth);
    vec3 facade=mix(vec3(.112,.141,.172),vec3(.375,.328,.272),colour);
    vec3 bank=mix(lake,vec3(.349,.478,.613),smoothstep(-.013,.009,r.y));
    bank=mix(bank,facade,outline);
    bank=mix(bank,trees*(.707+.422*crown.b),leaves);
    reflected=mix(reflected,bank,.84*smoothstep(0.,.05,max(high.g,crown.g)));
    reflected=mix(reflected,vec3(.227,.276,.305),.63*cloud);
    float fresnel=pow(clamp(1.+d.z,0.,1.),3.);
    // A downward-facing curtain reflects the water rather than a flat
    // patch of sky. The upper row also transmits diffuse skylight. Use
    // the glazing normal, the backing wall and the two interior frames.
    float topLight=smoothstep(11.02,12.43,p.y);
    float wet=smoothstep(.055,.254,-r.y);
    vec3 tint=mix(vec3(.507,.618,.361),vec3(.39,.686,.625),topLight);
    vec3 pane=reflected*tint*mix(.82,.63,wet)*(.986+fresnel);
    vec3 through=space*mix(vec3(.91,.74,.315),vec3(.194,.397,.424),topLight);
    float bayShade=(1.-.424*col)*(1.-.235*second);
    float upper=.873+.236*topLight+.094*(1.-smoothstep(8.59,10.12,p.y));
    vec3 day=(through*(.466+.20*cap)+pane*(.753+.34*glow))*bayShade*upper;
    if(morning>.5){
      // The sun is behind the hall. Across the lake, east-facing walls
      // are lit. The glowing clerestory is transmitted light, not a disc.
      float alignment=clamp(dot(normalize(r.xz+vec2(.00001)),-normalize(sunVector.xz)),0.,1.);
      float belt=exp(-5.2*abs(r.y-.014))*pow(alignment,3.);
      float sunlit=outline*colour*(1.-leaves);
      float path=.28+.786*cap+.31*bright+.511*sunlit-.283*leaves;
      float framing=(1.-.46*col)*(1.-.21*glassTrim)*(1.-.21*second);
      vec3 warmth=vec3(1.425,.251,.002)*path*belt*framing;
      day=space*vec3(.894,.345,.011)+reflected*vec3(.303,.111,.008)+warmth;
      day+=vec3(.038,.09,.002)*cap;
      float sillLight=1.-smoothstep(8.73,9.87,p.y);
      day+=vec3(.413,.103,.005)*sillLight*(.41+.52*sunlit+.47*glow);
      if(p.y<9.57){
        // A rail close to the pane, staggered silhouettes deeper in the
        // hall. These are optical cues only, not an interior survey.
        vec2 front=p.xy+tilt*.96;
        float bar=qimingBar(front.x/1.76,.024);
        float rung=qimingBar((front.y-8.434)/.327,.063);
        float run=smoothstep(8.046,8.141,front.y)*(1.-smoothstep(8.968,9.038,front.y));
        float edge=run*max(bar,rung);
        float dy=max(.034,fwidth(front.y)*.81);
        float line=1.-smoothstep(.044-dy,.044+dy,abs(front.y-8.918));
        float row=(bay.x-${fixed(panel.a)})/.592;
        float seed=textureLod(skyNoise,vec2(floor(row)+.5,96.5)/256.,0.).g;
        float top=8.935+seed*.55-.662*abs(fract(row)-.5);
        float aa=clamp(fwidth(row),.105,.68);
        float profile=1.-smoothstep(top-.44*aa,top+.44*aa,bay.y);
        float back=profile*smoothstep(.138-.68*aa,.138+.68*aa,min(fract(row),1.-fract(row)))*smoothstep(.12,.56,seed);
        float ink=max(.915*back,max(.734*line,.674*edge));
        // Lose the fine stripes as one pixel starts to span a whole row.
        float fine=1.-smoothstep(.141,.577,aa);
        float average=.388*(1.-smoothstep(8.93,9.27,bay.y));
        ink=mix(average,ink,fine);
        vec3 silhouette=vec3(.045,.014,.005)+.075*reflected;
        day=mix(day,silhouette,ink);
      }
      #ifdef TEACHING_GLASS
        // The reduced motion pass uses the compact per-channel film curve.
        day*=vec3(1.348,1.373,2.38);
        day.b+=.043*cap+.019*smoothstep(.124,.51,day.g);
      #endif
    }
    // At sundown the warm light arrives from the long bridge. The
    // tilt and bearing of the panel determine the strength of the band.
    float west=max(0.,dot(normalize(r.xz+vec2(.00001)),normalize(sunVector.xz)));
    float sunset=pow(west,6.)*(.58+.56*shimmer);
    vec3 amber=vec3(1.,.404,.071)*(.22+.83*sunset)*(.32+.85*cap+.45*bright);
    vec3 evening=space*vec3(1.07,.48,.25)+reflected*.31+amber*(1.-.4*col-.17*glassTrim);
    vec3 nightPane=vec3(.014,.028,.045)+space*vec3(1.05,.641,.307)*(.67+.41*glow)
                    +vec3(1.41,.73,.268)*lamp*bright*(1.-col);
    vec3 result=mix(day,nightPane,nights);
    result=mix(result,evening,dusk);
    return mix(initial,result,.954);
  }
  // The rear lobby is visible across the pillars, through a long strip
  // below the folding slab. A second curtain and soffit sit inside it.
  if(p.x>${fixed(classroomEnd-.08)}&&p.x<${fixed(returnWall.inner+.02)}&&p.z> ${fixed(waterLobby.face-.21)}&&p.z< ${fixed(waterLobby.face+.015)}&&p.y<${fixed(returnWall.rail)}){
    vec2 rear=p.xy+tilt*3.24;
    float grid=qimingBar((rear.x-${fixed(classroomEnd-.02)})/1.82+.5,.028);
    float head=smoothstep(3.46,3.57,rear.y);
    float slab=smoothstep(4.24,4.54,p.y);
    float band=1.-smoothstep(.021,.096,abs(p.y-${fixed(waterLobby.bars[0])}));
    float line=smoothstep(.923,.991,cos((rear.x+.7)*1.39));
    float seed=textureLod(skyNoise,vec2(floor(rear.x/1.82),121.)/256.,0.).r;
    vec3 room=mix(vec3(.054,.111,.112),vec3(.159,.183,.149),seed);
    room=mix(room,vec3(.293,.259,.181),head);
    vec3 lights=vec3(.651,.328,.12)*(.31+.58*seed+line*head);
    room=mix(room,lights,nights);
    float horizon=smoothstep(-.07,.063,reflectedRay.y);
    vec3 light=mix(vec3(.129,.188,.196),vec3(.064,.109,.05),horizon);
    light=mix(light,vec3(.27,.366,.402),smoothstep(.013,.24,reflectedRay.y));
    vec3 reflected=mix(light,vec3(.54,.282,.086),dusk*.714)*(1.-.956*nights);
    // Daylight openings behind the panes. The two dark returns stay
    // just inside the mullions, the back wall has stronger parallax.
    vec2 post=p.xy+tilt*.1;
    float column=1.-smoothstep(.366,.894,min(abs(post.x-${fixed(panel.cols[0]+.8)}),abs(post.x-${fixed(panel.cols[1]-.28)})));
    float reveal=smoothstep(155.56,156.61,rear.x)*(1.-smoothstep(158.17,159.68,rear.x));
    float transom=smoothstep(${fixed(waterLobby.bars[1]-.075)},${fixed(waterLobby.bars[1]+.075)},p.y);
    float upper=smoothstep(3.18,3.95,p.y);
    float rimLight=smoothstep(4.02,4.52,p.y);
    if(max(morning,late)>.5){
      float facet=smoothstep(-.65,.63,d.x);
      float sky=1.-smoothstep(.06,.51,abs(d.y));
      float shade=1.-.949*column;
      float open=smoothstep(1.26,2.23,rear.y)*(1.-smoothstep(4.51,5.06,rear.y));
      float blaze=(.79+.28*seed)*open*(1.-.22*slab);
      if(morning>.5){
        float window=1.-smoothstep(154.98,157.63,rear.x);
        float fan=1.-smoothstep(157.67,160.44,post.x);
        float halfLight=smoothstep(157.41,159.28,rear.x)*(1.-smoothstep(162.28,164.82,rear.x));
        float jamb=qimingBar((rear.x-155.23)/2.11+.5,.073);
        float access=mix(window+.117*halfLight*(1.-jamb),fan,transom)*shade;
        float shimmer=.81+.19*cos(13.32*rear.x);
        float strip=(.028+.972*access)*blaze*(.18+.82*facet)*(.36+.64*sky);
        vec3 amber=mix(vec3(1.61,.104,.001),vec3(2.03,.392,.002),upper);
        amber*=mix(vec3(1.),vec3(.457,.261,.27),smoothstep(152.01,156.5,post.x));
        room=room*vec3(.39,.228,.064)+amber*strip*mix(1.,shimmer,.7*transom);
        room+=vec3(.76,.161,.006)*rimLight*(.11+.89*facet);
        room+=vec3(.046,.039,.024)*smoothstep(162.,168.,post.x);
        initial*=vec3(.298,.161,.038);
        reflected*=vec3(.42,.267,.104);
      }else{
        float centre=smoothstep(140.97,144.43,rear.x)*(1.-smoothstep(155.71,160.94,rear.x));
        float strip=(.044+.956*centre)*(shade+.09*transom*column)*blaze*(.26+.74*sky)*(.19+.81*(1.-facet));
        float base=1.-smoothstep(2.49,2.78,p.y);
        vec3 amber=mix(vec3(1.02,.107,.013),vec3(2.93,.477,.073),max(base,smoothstep(3.34,3.91,p.y)));
        float flank=smoothstep(143.8,145.61,rear.x);
        float pier=1.-smoothstep(.25,.68,abs(rear.x-147.38));
        float edging=1.-smoothstep(.42,.83,abs(rear.x-156.23));
        room=room*vec3(.653,.304,.143)+amber*strip*(.75+.25*flank);
        room+=vec3(1.13,.277,.056)*(1.-upper)*(pier+edging);
        room+=vec3(.421,.092,.008)*smoothstep(159.91,164.43,rear.x)*(1.-.7*facet);
        initial*=vec3(.423,.208,.044);
        reflected*=vec3(.286,.136,.032);
      }
    }else if(max(dusk,nights)<.5){
      room+=vec3(1.30,.84,.186)*reveal;
      room+=vec3(.064,.133,.194)*(1.-.41*head);
    }
    vec3 lobby=(.83*room+reflected*.54)*(1.-.588*grid)*(1.-.496*band)*(1.-.34*slab)+initial*.133;
    #ifdef TEACHING_GLASS
      // The motion curve works on each channel separately. Add the
      // small cross-channel response of bright amber glazing.
      if(morning>.5){
        lobby*=vec3(1.47,1.47,1.397);
        lobby+=vec3(0.,.043,.016)*smoothstep(.066,1.42,lobby.r);
        lobby.b+=.064*smoothstep(.08,.83,lobby.g);
      }
      if(late>.5){
        lobby*=vec3(1.26,1.22,1.047);
        lobby.b+=.032*smoothstep(.083,.56,lobby.g);
      }
    #endif
    float returnEdge=min(p.x-${fixed(panel.a)},${fixed(panel.b)}-p.x);
    float openSide=1.-smoothstep(-.8,5.7,returnEdge);
    float high=smoothstep(4.33,5.43,p.y);
    float floorLight=1.-smoothstep(.46,2.83,p.y);
    float ambient=.122+.049*floorLight+.236*openSide;
    ambient=mix(ambient,.91,smoothstep(4.48,8.04,p.y));
    float daylight=1.-max(max(morning,nights),max(dusk,late));
    vec3 occlusion=vec3(.852,.994,.936)*ambient;
    return mix(lobby,initial,high)*mix(vec3(1.),occlusion,daylight);
  }
  // The narrow slots nearest the lake admit more warm light.
  if(morning>.5&&p.x>${fixed(panel.a-.34)}&&p.x<${fixed(panel.b+.33)}&&p.z> -.2&&p.z<${fixed(panel.nose-.76)}&&p.y>6.32&&p.y<14.14){
    float sunward=smoothstep(${fixed(panel.nose-12.1)},${fixed(panel.nose-1.88)},p.z);
    float shade=1.-smoothstep(12.27,12.74,p.y);
    initial+=vec3(1.33,.391,.046)*sunward*(.055+.69*shade);
  }
  // Front doors. Show the shaded interior and layers of the reflection
  // in different planes so walking sideways reveals the second mullions.
  if(p.x>${fixed(start-.04)}&&p.x<${fixed(slotL+.04)}&&p.z< -2.72&&p.z> -3.27&&p.y<4.01){
    // The image of each pier lies the same distance behind the pane
    // as the real pier stands in front. Reflection reverses Z only.
    vec2 room=p.xy+tilt*(p.z+7.78);
    vec2 across=p.xy+tilt*(-.85-p.z);
    float glassWall=qimingBar((room.x-${fixed(start)})/${fixed(bay)},.027);
    float line=qimingBar((room.x-.46)*.401,.009);
    float doorway=1.-smoothstep(1.23,1.32,abs(mod(room.x-${fixed(midDoor-bay)},${fixed(2*bay)})-${fixed(bay)}));
    float lamp=step(3.06,room.y)*qimingBar((room.x-${fixed(start)})/${fixed(bay)}+.5,.132);
    float ceiling=smoothstep(3.19,3.27,room.y);
    float hallFloor=1.-smoothstep(.47,.54,room.y);
    float posts=qimingBar((across.x-${fixed(start)})/${fixed(bay)},.078)
      *step(${fixed(start)},across.x)*step(across.x,${fixed(slotL+.5*bay)});
    float tiles=qimingBar(room.x/.68,.014);
    vec3 inside=mix(vec3(.34,.277,.198),vec3(.082,.121,.139),doorway);
    inside=mix(inside,vec3(.489,.45,.383),hallFloor*(1.-.12*tiles));
    inside=mix(inside,vec3(.529,.466,.371),ceiling);
    inside*=(1.-.46*glassWall)*(1.-.23*line);
    inside=inside*mix(vec3(.32,.367,.391),vec3(1.35,1.03,.73),nights)
          +vec3(1.,.882,.681)*lamp*(.21+1.18*nights);
    float horizon=smoothstep(-.023,.087,reflectedRay.y);
    vec3 sky=mix(vec3(.111,.245,.377),vec3(.252,.278,.302),cloud);
    float treeLine=texture2D(skyNoise,vec2(reflectedRay.x*.12+reflectedRay.z*.086,.413)).r;
    vec3 street=mix(vec3(.174,.126,.096),sky,horizon);
    float band=1.-smoothstep(.008,.069,abs(reflectedRay.y-.021));
    street=mix(street,mix(vec3(.018,.046,.032),vec3(.084,.141,.074),treeLine),
               band*(.61+.39*smoothstep(.26,.52,treeLine)));
    float beam=smoothstep(3.77,3.91,across.y);
    street=mix(street,vec3(.215,.217,.213)*(.54+.46*smoothstep(.53,.61,across.y)),posts);
    street=mix(street,vec3(.04,.041,.042),beam);
    street=mix(street,vec3(.297,.248,.211),1.-smoothstep(.41,.47,across.y));
    float crossBar=qimingBar((room.y+.18)*.909,.029);
    inside*=.976-.42*crossBar;
    return inside+street*(.506-.45*nights)+initial*.061;
  }
  // The narrow corner and stair wells have dark spandrel glass.
  if(p.z> -1.64&&p.x<5.68&&p.y<26.05){
    float ribbon=smoothstep(.84,.95,cos(p.y*1.4466));
    return initial*.422+mix(vec3(.016,.036,.038),vec3(.087,.128,.118),ribbon)
         *(.8+.54*nights);
  }
  if(p.x>5.66&&p.x<${fixed(classroomEnd+.01)}&&p.z>-.54&&p.z<.152&&p.y<25.71){
    vec2 pane=vec2((p.x-${fixed(start)}+classroomShiftAt(p.x,p.y))/${bay.toFixed(6)},p.y/${fixed(qimingStorey)});
    // One state per pane, including when neighbouring fragments fall
    // outside this branch in the oblique lake view. Do not interpolate
    // between the window ids in coarser levels of the noise texture.
    float pattern=textureLod(skyNoise,(floor(pane+vec2(.5,0.))+.5)/256.,0.).g;
    float at=fract(pane.y);
    float blind=step(.59,pattern)*smoothstep(.312+.34*pattern,.351+.34*pattern,at);
    float interior=qimingBar((p.x+tilt.x*1.48)/${bay.toFixed(6)},.053);
    float rowLight=smoothstep(.98,.997,cos((p.y+tilt.y*.33-3.157)*1.496));
    vec3 indoor=mix(vec3(.025,.043,.056),vec3(.084,.092,.096),pattern);
    indoor=mix(indoor,vec3(.16,.17,.16),blind*.86)*(1.-.49*interior);
    float spill=step(.72,pattern)*rowLight*(1.-interior);
    // The first two windows above the entrance have light screens
    // on both levels in SCU 34851. Keep the interior behind the glass.
    if(pane.y>1.&&(pane.x<16.||pane.y>4.)){
      float shut=step(.5,pane.x)*(1.-step(2.5,pane.x))*(1.-step(3.,pane.y));
      float light=1.-max(nights,max(afternoon,cloud));
      float variation=smoothstep(.23,.74,pattern);
      // Limit the change in transmitted light between blinds and
      // neighbouring panes. The upper floors reflect less of the plaza.
      float upper=smoothstep(2.6,5.5,pane.y);
      initial*=mix(1.,.98-.28*variation-.07*upper,light);
      indoor*=mix(1.,1.19-.46*variation-.08*upper,light);
      vec3 screen=vec3(.15,.146,.13)*(.89+.103*floor(pane.y)-.15*pattern);
      indoor=mix(indoor,screen,shut);
    }
    // The clay bays are deep. Their reveals fill the glass at this
    // angle. Above them the openings keep a more neutral sky colour.
    if(afternoon>.5){
      bool clay=p.x>${clayBays.left.toFixed(4)}&&p.x<${clayBays.right.toFixed(4)}&&p.y<12.81;
      float veil=.87+.26*pattern;
      vec3 wash=clay?vec3(.72,.32,.23):vec3(.84,.64,.52);
      initial*=wash*veil;
      indoor*=wash*veil;
    }
    return initial*(.751+.121*pattern)+indoor*(1.-.81*nights)
          +nights*spill*vec3(.747,.561,.358);
  }
  return initial;
}
`
