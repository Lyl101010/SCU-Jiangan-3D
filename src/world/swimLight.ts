import {fins,roof,frontSlots,sideSlots,stairSoffit,sideStair,floor,entrances,approachBeds,lawn,border,poolCycle} from '../model/swimPlan'
import {swimCrowns,sprout,topiary} from '../model/swimGarden'
import {mastLight} from './sportsLighting'

// West colonnade and the doors facing the square. Use metres in the
// building frame for both the stationary and movement shaders.
export const poolFrame=/* glsl */`
vec3 poolRotate(vec3 r){
  return vec3(dot(r.xz,vec2(.591402,.806377)),r.y,dot(r.xz,vec2(-.806377,.591402)));
}
vec3 poolLocal(vec3 p){
  return poolRotate(p-vec3(507.2,0.,-178.39));
}
vec3 poolLight(vec3 p){
  vec2 lamp=(p.xz-vec2(1.77,31.48))*vec2(.19,.33);
  float doors=.78/(1.+dot(lamp,lamp)*1.36);
  vec2 q=p.xz-vec2(-32.486,27.84);
  q.y+=9.73*clamp(floor(.5-q.y/9.73),0.,4.);
  float niche=abs(q.y)-1.45;
  float pools=.52/(1.+.246*q.x*q.x+.169*niche*niche);
  float under=(1.-smoothstep(1.4,6.35,p.y));
  float arcade=1.-smoothstep(3.9,8.4,abs(q.x));
  return (vec3(1.01,.731,.438)*doors+vec3(.88,.757,.58)*pools*arcade)*under;
}
`

// The front edges step out towards the eastern end. Share their
// extents with the walking surface, including spaces between flights.
function frontShadow(){
  const boxes=[...entrances.map(({x,half,foot})=>[x-half,x+half,foot]),
    ...[lawn,border,...approachBeds].map(([a,b,,d])=>[a,b,d])]
  return boxes.map(([a,b,d])=>
    '    occ=min(occ,max(abs(p.x-('+((a+b)/2).toFixed(3)+'))-'+((b-a)/2).toFixed(3)+',p.z-'+d.toFixed(3)+'));'
  ).join('\n')
}

// The asphalt shares the regular campus road material. Keep the
// shadow of the entrance beds and stairs on the concrete only.
export const poolApron=/* glsl */`
${mastLight('aquatic')}
vec3 poolGround(vec3 rgb,vec3 pos,float nights){
  vec3 p=poolLocal(pos);
  float occ=99.;
  if(p.z>29.71&&p.z<36.02&&p.x>-38.61&&p.x<33.47){
${frontShadow()}
  }
  float shade=1.-.43*(1.-smoothstep(.018,.668,occ))*smoothstep(29.2,30.12,p.z);
  vec3 lit=rgb*shade*mix(vec3(1.88,1.75,1.39),vec3(1.),nights);
  return plazaLamp(lit+nights*poolLight(p)*vec3(.31,.299,.29),p,nights);
}
`

// Compact affine segments for the underside. Use the same profile as
// the shell and both camera and pedestrian clearance checks.
const westRise=stairSoffit.slice(1).flatMap(([v,h],i)=>{
  const [start,y]=stairSoffit[i]
  return h===y?[]:[(h-y).toFixed(4)+'*clamp((p.z+'+(-start).toFixed(3)+')/'+(v-start).toFixed(3)+',0.,1.)']
}).join('+')

// Bias ambient light towards the open sky. In the raised lawn, keep
// the foot of a shrub darker than the grass around it in every weather.
const roots=[...swimCrowns,{...sprout,rx:sprout.r,rz:sprout.r,tree:true}]
const rootShadows=roots.filter(c=>c.x<0).map(c=>{
  const q='(p.xz-vec2('+c.x+','+c.v+'))*vec2('+(1/c.rx).toFixed(3)+','+(1/c.rz).toFixed(3)+')'
  return '      root=min(root,length('+q+')'+(c.tree?'+.16':'')+');'
}).join('\n')

export const poolMaterials=/* glsl */`
vec3 poolFinish(vec3 rgb,vec3 pos,vec3 paint,float nights,float cloud,float dusk,float vegetation){
  vec3 p=poolLocal(pos);
  if(p.z>36.65)return rgb;
  float day=(1.-nights)*(1.-.7*dusk);
  vec3 spill=poolLight(p)*nights;
  if(vegetation>.5){
    // Crown surfaces sample only their leaf colour and texture. Keep
    // ground occlusion on the paving below the canopy.
    float above=smoothstep(.18,1.59,p.y);
    float garden=smoothstep(29.92,30.3,p.z);
    vec3 bounce=paint*(.245+.157*above+.085*cloud);
    vec3 green=rgb*.61+bounce*day+paint*(spill*1.61+nights*.154);
    green*=1.+garden*day*(.13+.112*cloud);
    if(p.y<.209&&p.x<-17.7&&garden>.5){
      float root=4.;
${rootShadows}
      float edge=min(abs(p.z-30.34),abs(p.z-35.04));
      green*=.344+.656*smoothstep(.11,1.68,root);
      green*=.725+.275*smoothstep(.096,.41,edge);
    }
    return green;
  }
  float under=1.-smoothstep(4.93,5.04,p.y);
  float west=1.-smoothstep(-32.41,-28.9,p.x);
  float inward=1.-smoothstep(27.7,32.3,p.z);
  float shelter=under*inward*(.73+.27*west)*smoothstep(-39.3,-33.6,p.x);
  float stone=1.-smoothstep(.19,.56,p.y);
  float apron=1.-smoothstep(.08,1.12,abs(p.x+35.46));
  float along=p.z-27.84;
  along+=9.73*clamp(floor(.5-along/9.73),0.,4.);
  float contact=stone*apron*(1.-smoothstep(.48,1.52,abs(along)));
  float edge=1.-smoothstep(2.,5.,abs(p.x+34.));
  float up=smoothstep(6.,6.414,p.y);
  vec2 panel=abs(p.xz)-vec2(34.,26.25);
  float push=max(panel.x,panel.y);
  float red=step(.095,paint.r-paint.g)*up*step(push,.51)
    *step(-.02,push)*(1.-step(15.45,p.y));
  float strip=.5+.5*cos(p.y*1.52+.42*p.z);
  float leftCover=smoothstep(-6.02,-5.94,p.z)*smoothstep(38.58,38.65,-p.x);
  float perimeter=max(max(leftCover,smoothstep(38.58,38.65,p.x)),smoothstep(29.16,29.23,abs(p.z)));
  float rim=step(15.9,p.y)+perimeter*smoothstep(4.81,4.97,p.y)*(1.-smoothstep(6.38,6.53,p.y));
  float glow=smoothstep(8.,14.2,p.y)*(1.-smoothstep(14.9,17.9,p.y));
  vec3 diffuse=paint*vec3(.953,1.,1.06)*(.059+rim*.153+red*(.136+.04*strip))+red*vec3(.005,.01,.015);
  vec3 frameLight=paint*(.088*rim+red*glow*(.13+.03*strip)+.061*edge)*vec3(1.,.86,.736);
  vec3 finish=(rgb+day*diffuse)*(1.-shelter*.38)*(1.-.52*contact);
  vec3 n=cross(dFdx(p),dFdy(p));
  n=abs(n)*inversesqrt(max(dot(n,n),1.e-17));
  // Rolled edges receive much less of the sky at the roof soffit than
  // at the exposed lip. The terrace curves upwards in the other direction.
  float cornice=smoothstep(16.07,16.24,p.y);
  float turn=clamp((p.y-16.24)/1.668,0.,1.);
  float roofGain=.28+.815*pow(turn,.63);
  finish*=mix(vec3(1.),roofGain*vec3(.905,.999,1.021),day*cornice);
  float reveal=smoothstep(4.94,5.06,p.y)*(1.-smoothstep(6.31,6.46,p.y));
  reveal*=perimeter;
  float white=smoothstep(.45,.68,paint.g);
  float flare=smoothstep(0.,.95,n.y);
  finish+=paint*day*white*reveal*vec3(.474,.647,.67)*(.71+.29*flare);
  // West piers can see the open sky, unlike the soffit between them.
  float post=(1.-smoothstep(.586,.614,abs(p.x+35.46)))*(1.-smoothstep(.586,.614,abs(along)));
  float outside=post*(1.-n.y)*under;
  float front=smoothstep(22.,28.4,p.z);
  float clear=1.-smoothstep(3.3,5.21,p.y);
  float rear=smoothstep(-11.,22.,p.z);
  float wash=.016*rear+front*(.272*n.x+1.138*n.z);
  finish+=paint*day*outside*white*vec3(.99,1.11,1.036)*wash*clear*(1.-.72*contact);
  // Sky on the outside of the lower frames, with the upper edge and
  // the entrance itself sheltered by the balcony and the small canopy.
  float plaza=under*smoothstep(29.32,29.56,p.z);
  if(plaza>.001){
    float top=1.-smoothstep(3.7,5.03,p.y);
    float below=(1.-smoothstep(4.02,5.77,abs(p.x-1.77)))*(1.-smoothstep(3.46,3.79,p.y));
    float opening=1.-below*(1.-smoothstep(30.18,32.57,p.z));
    float metal=n.z+.68*n.x+.63*n.y;
    float soft=(.54+.46*top)*(.49+.51*opening);
    finish+=paint*white*day*plaza*(.116+.289*cloud)*metal*soft*vec3(.95,1.19,1.16);
    finish*=1.-day*plaza*below*(1.-opening)*.32;
    if(p.y<.566&&p.x<.24&&p.x>-2.3){
      vec2 uv=p.xz-vec2(${poolCycle.u},${poolCycle.v});
      vec2 turn=vec2(${Math.cos(poolCycle.turn).toFixed(5)},${Math.sin(poolCycle.turn).toFixed(5)});
      vec2 bike=vec2(dot(uv,vec2(turn.x,-turn.y)),dot(uv,turn.yx));
      float wheels=length((abs(bike)-vec2(0.,.527))*vec2(1.41,.77));
      float spot=1.-smoothstep(.016,.107,wheels);
      float frame=exp(-dot(bike*bike,vec2(23.4,1.95)));
      finish*=1.-(.57*spot+.337*frame)*smoothstep(.532,.55,p.y);
    }
  }
  // The open west apron can see the street. Directly above it the
  // soffit only gets bounce light, which tapers off towards the glazing.
  float back=(1.-smoothstep(-29.55,-29.27,p.x))*(1.-smoothstep(28.31,29.54,p.z));
  float porch=under*max(west,back)*(1.-smoothstep(29.69,29.91,p.z));
  float inset=max(0.,min(p.x+39.3,29.9-p.z));
  float exposure=1./(1.+inset*.59);
  float ceiling=smoothstep(4.48,4.83,p.y);
  float frame=(.135+.751*exposure)*mix(1.,.62,smoothstep(2.93,4.24,p.y));
  float corridor=mix(frame,.147+.416*exposure,ceiling);
  float apronLight=.17+2.31*exposure*exposure+.459*front;
  apronLight+=.915*inset*exp(-inset*.96);
  corridor=mix(corridor,apronLight,stone);
  corridor=mix(corridor,.68+.25*rear+.05*front+.09*n.z-.49*ceiling,outside);
  if(p.z<-3.9&&p.x<-36.26&&p.y<6.52){
    float entry=smoothstep(${(sideStair[2]-.36).toFixed(2)},${sideStair[2]},p.z);
    float face=${floor}+${westRise};
    float soffitY=face-p.y;
    float inside=smoothstep(-39.14,-38.15,p.x);
    float recess=(1.-smoothstep(-6.94,-3.91,p.z))*(1.-smoothstep(-36.64,-36.26,p.x));
    float ramp=recess*entry;
    float below=smoothstep(-.04,.04,soffitY);
    float foot=1.-smoothstep(.84,3.58,face);
    float obscure=clamp(.09+.25*inside+.54*foot,0.,.92);
    float underside=(1.-smoothstep(.009,.047,abs(soffitY)))*smoothstep(.47,.79,n.y);
    float bounced=(.61-.379*inside)*(1.-.38*foot);
    corridor*=1.-ramp*below*obscure;
    corridor=mix(corridor,bounced,underside*ramp);
    float stairTop=smoothstep(.05,.31,-soffitY);
    float street=(1.-smoothstep(-36.97,-36.47,p.x))*(1.-entry);
    porch*=1.-max(street,stairTop*ramp);
    float brace=inside*below*(1.-stone)*(1.-underside)*ramp;
    corridor+=brace*(.22+.12*foot)*(1.-smoothstep(1.19,2.87,p.y));
    // The white face sees the open street even above shaded flights.
    float cheek=(1.-smoothstep(-38.95,-38.63,p.x))*n.x*ramp;
    finish+=paint*day*cheek*white*vec3(.094,.141,.124)*(1.-.57*stone);
    corridor=mix(corridor,1.,cheek);
  }
  finish*=mix(vec3(1.),corridor*vec3(.955,1.03,.97),day*porch);
  // Small metal caps between the blades and the rolled roof sit
  // directly below the soffit. Only their outer lip sees the square.
  float cap=smoothstep(15.38,15.47,p.y)*(1.-smoothstep(16.09,16.19,p.y));
  float face=panel.x>panel.y?n.x:n.z;
  cap*=white*step(-.01,push)*step(push,.177);
  finish*=1.-day*cap*(.762-.562*face);
  // Separate the narrow leading edge of the oxide blades from their
  // shaded flanks. Both materials share this in still and motion frames.
  if(red>.001){
    float depth=panel.x>panel.y?${fins.side}:${fins.front};
    vec3 toward=poolRotate(normalize(cameraPosition-pos));
    float facing=abs(panel.x>panel.y?toward.x:toward.z);
    float ambient=smoothstep(.28,.69,facing);
    float rimLight=face*(.91+.09*strip);
    float occluded=1.-smoothstep(.02,depth,push);
    float openSide=smoothstep(.36,1.86,p.y-6.414);
    vec3 base=finish*vec3(.643,.867,.91)*(.967-.586*occluded);
    vec3 glint=(paint*vec3(.71,.775,.854)+vec3(.245,.182,.186))*(2.07-1.73*ambient);
    base+=vec3(.008,.008,.009)*cloud+rimLight*glint;
    base+=vec3(.009,.021,.024)*ambient*ambient*cloud*(1.-rimLight);
    float openEnd=1.-smoothstep(.25,6.42,-min(panel.x,panel.y));
    float lip=smoothstep(13.27,15.35,p.y);
    float side=step(panel.y,panel.x);
    base*=mix(1.,mix(.797,1.09,rimLight),side);
    base*=mix(.88,1.16,smoothstep(.008,depth,push));
    vec3 bounce=mix(vec3(.036,.073,.123),vec3(.076,.063,.052),cloud);
    base+=bounce*openEnd*(1.-.76*lip)*(1.-rimLight);
    base+=mix(vec3(.024,.019,.033),vec3(.003,.003,.001),cloud)*(1.-rimLight);
    base*=1.-rimLight*(.225*(1.-cloud)-.208*cloud+.29*(1.-ambient));
    finish=mix(finish,base,red*day);
    finish+=rgb*red*.117*openSide*day*rimLight;
  }
  // Near the west sign the rail shades the blades and the cool
  // outside edges still catch ambient light. Use the same occlusion
  // while walking. The illuminated faces only turn on after sunset.
  if(p.x<-33.97&&p.y>12.38&&p.y<15.66&&abs(p.z-19.75)<5.){
    float cover=1.-smoothstep(4.04,4.99,abs(p.z-19.75));
    cover*=smoothstep(12.38,13.05,p.y)*(1.-smoothstep(15.08,15.66,p.y));
    if(p.x>-34.77)finish*=1.-.87*cover;
    else{
      float face=smoothstep(.24,.72,paint.g);
      vec3 sky=mix(vec3(.224,.497,.74),vec3(.579,.807,1.103),cloud);
      vec3 letters=sky*day+vec3(.477,.439,.392)*nights+vec3(.128,.097,.08)*dusk;
      float lower=1.-smoothstep(13.46,13.59,p.y);
      finish+=paint*letters*face*(.86+.356*lower);
    }
  }
  return finish+nights*frameLight+spill*(.039+paint)*(.76+.16*stone);
}
`

// Same centre and half-height samples as the cut-outs in the mesh.
// Interpolate the neighbouring knots once for the blade hit by the ray.
function slotTable(name:string,rows:number[][][]){
  const columns=rows.flat()
  const values=columns[0].map((_,i)=>'vec4('+columns.map(row=>row[i].toFixed(2)).join(',')+')')
  return 'const vec4 '+name+'['+values.length+']=vec4[]('+values.join(',')+');'
}

// The reflected ray passes through the actual plant positions, even
// where a far-away observer sees the window at a very oblique angle.
const reflectionPlants=[...topiary,{...sprout,rx:sprout.r,rz:sprout.r,base:1.28}]
const reflections=reflectionPlants.map(c=>{
  const values=[c.x,c.v,c.rx,c.rz,c.base,c.top,c===reflectionPlants.at(-1)?.56:1.]
  return '    opacity=max(opacity,poolTree(p,r,f,vec4('+
    values.slice(0,4).map(v=>v.toFixed(3)).join(',')+'),vec3('+
    values.slice(4).map(v=>v.toFixed(3)).join(',')+')));'
}).join('\n')

export const poolGlazing=/* glsl */`
${slotTable('frontCuts',frontSlots)}
${slotTable('returnCuts',sideSlots)}
float poolCut(bool side,float index,float y,float halfSpan){
  float t=clamp(index,0.,1.)*${(frontSlots[0][0].length-1).toFixed(1)};
  int i=int(floor(min(t,${(frontSlots[0][0].length-2).toFixed(1)})));
  float f=t-float(i);
  vec4 cuts=side?mix(returnCuts[i],returnCuts[i+1],f):mix(frontCuts[i],frontCuts[i+1],f);
  vec2 band=cuts.yw-abs(cuts.xz-y)-halfSpan;
  return smoothstep(.001,.049,max(band.x,band.y));
}
float poolTree(vec3 p,vec3 ray,float roughness,vec4 plant,vec3 crown){
  vec2 oc=(plant.xy-p.xz)/plant.zw;
  vec2 travel=ray.xz/plant.zw;
  float t=dot(oc,travel)/max(.0001,dot(travel,travel));
  vec2 offset=oc-t*travel;
  float side=length(offset);
  float y=p.y+ray.y*t;
  float top=max(0.,y-crown.y+.92);
  float rough=roughness-.71;
  float rim=length(vec2(side,top))+.236*rough;
  float leaf=(1.-smoothstep(.86,1.09,rim))*smoothstep(crown.x-.19,crown.x+.36,y+.28*rough);
  float trunk=(1.-smoothstep(.026,.082,side))*(1.-smoothstep(crown.x-.08,crown.x+.08,y));
  return step(0.,t)*crown.z*max(.78*trunk,leaf);
}
vec3 poolPane(vec3 rgb,vec3 point,vec3 ray,vec3 bounced,float nights,float cloud,float dusk){
  vec3 p=poolLocal(point),r=poolRotate(bounced),d=poolRotate(ray);
  float day=(1.-nights)*(1.-.57*dusk);
  if(p.y>5.2){
    // Light trapped in the slots between the glass and the oxidised fins.
    bool side=abs(p.x)>33.8;
    float uv=(side?p.z:p.x)/(side?.875:.85);
    float slope=(side?d.z:d.x)/max(.19,abs(side?d.x:d.z));
    float inner=pow(max(0.,cos((uv-slope*.65)*6.283185)),3.);
    float haze=texture2D(skyNoise,r.xz*.17+vec2(0.,r.y*.074)).r;
    float behind=1.-smoothstep(.06,.84,abs(side?r.x:r.z));
    float room=.56+.35*sin(floor((uv+slope*.26)*.37)*13.81);
    vec3 shade=vec3(.06,.136,.177)*(1.+.51*inner+behind+.57*haze);
    vec3 glow=vec3(.537,.32,.142)*room*(.34+.39*inner);
    if(abs(p.x)<34.89 && abs(p.z)<27.32 && p.y>6.41){
      // Ray from a glass panel to the next fin. Its flank occludes the
      // reflected sky before the physical fin occludes the view itself.
      bool w=abs(p.x)>33.96 && abs(p.z)<26.24;
      float along=w?-sign(p.x)*p.z:sign(p.z)*p.x;
      float tangent=w?-sign(p.x)*r.z:sign(p.z)*r.x;
      float outwards=max(.055,abs(w?r.x:r.z));
      float spacing=w?${roof.z*2/fins.returnCount}:${roof.x*2/fins.count};
      float depth=w?${fins.side}:${fins.front};
      float cell=(along+(w?26.25:34.))/spacing-.65;
      float stepTo=step(0.,tangent);
      float last=w?${(fins.returnCount-1).toFixed(1)}:${(fins.count-1).toFixed(1)};
      float index=(floor(cell)+stepTo)/last;
      if(w&&p.x<0.)index=1.-index;
      float freeSpan=mix(fract(cell),1.-fract(cell),stepTo)*spacing-${fins.width/2};
      float rise=r.y/max(.001,abs(tangent));
      float at=p.y+freeSpan*rise;
      float push=w?abs(p.x)-34.:abs(p.z)-26.25;
      // The upper and lower edges of a notch shade the reflected
      // ray over the thickness of the fin. The open end has no next fin.
      float halfSpan=${fins.width/2}*rise;
      float notch=poolCut(w,index,at+halfSpan,abs(halfSpan));
      float blade=step(0.,index)*step(index,1.);
      float oblique=abs(tangent)/outwards;
      float reach=max(0.,depth-push)*oblique;
      float cut=max(0.,${fins.notch}-push)*oblique;
      float gap=1.-blade*(1.-smoothstep(-.032,.025,freeSpan-reach));
      // For a view through the cut on this side of the glass the
      // opposing cheek screens part of the reflected sky as well.
      float reverse=spacing-${fins.width}-freeSpan;
      float exposed=step(0.,cell)*step(cell,last);
      float returnShade=exposed*(1.-smoothstep(-.066,.012,reverse-reach));
      float slot=smoothstep(-.025,.041,freeSpan-cut)*notch*(1.-gap);
      float optical=.79+.28*haze+.067*room;
      float hood=smoothstep(16.11,16.38,p.y+3.28*r.y/outwards);
      float border=1.-smoothstep(0.,6.8,(w?26.25:34.)-abs(along));
      float soft=1.-smoothstep(.74,1.8,oblique);
      float shelter=1.-smoothstep(15.39,15.61,p.y);
      // Adjacent painted metal replaces the full sky in the recess.
      // The return at a corner admits light from both elevations.
      vec3 reflected=mix(vec3(.213,.578,1.04),vec3(.762,1.16,1.55),cloud);
      vec3 finish=mix(vec3(.033,.057,.084),vec3(.051,.055,.057),cloud);
      float cover=smoothstep(12.79,15.83,p.y)*(.63+.37*cloud);
      vec3 flank=finish*(.84+.31*behind+.31*soft+1.59*border)*(1.-.65*cover);
      float daylight=gap*(1.-.26*hood)*(1.-.283*returnShade)+slot*(.043+.113*soft*soft);
      // A nearly head-on view through the screen shows less sky.
      // A thin reflected strip stays bright near a corner.
      float slant=smoothstep(.29,1.41,oblique);
      float incidence=mix(.072+.739*slant,1.,border);
      daylight*=shelter*incidence;
      reflected*=1.+.16*border;
      shade=mix(flank,reflected,daylight)*optical*(1.-(.12+.32*cloud)*(1.-shelter));
      rgb*=.149+.747*daylight+.172*border*(1.-.64*cover);
      // Projecting glass below the high transoms can see a narrow
      // strip of bright sky at a grazing angle. Keep the hidden
      // underside dark when the reflected ray heads back into the hall.
      if(p.z>${roof.z}+.045&&p.y<11.56&&p.y>10.46){
        float rim=smoothstep(.211,.376,push)*(1.-smoothstep(.48,.83,abs(d.z)));
        float sky=smoothstep(.018,.137,r.z)*smoothstep(.057,.24,r.y);
        shade=mix(shade,reflected*(.78+.23*optical),rim*sky);
        shade*=.42+.58*smoothstep(-.23,.075,r.z);
      }
    }
    return rgb*.65+shade*day+nights*glow;
  }
  bool front=p.z>29.;
  float delta=front?p.x:p.z;
  float slant=(front?d.x:d.z)/max(.13,abs(front?d.z:d.x));
  float depth=delta+slant*2.37;
  float backPost=1.-smoothstep(.012,.043,abs(fract(depth/2.23)-.5));
  float band=p.y+2.37*d.y/max(.28,abs(front?d.z:d.x));
  float lamps=1.-smoothstep(.042,.21,abs(band-3.47));
  float ceiling=smoothstep(3.45,3.6,band);
  float shade=1.-smoothstep(3.,3.71,p.y);
  vec3 interior=mix(vec3(.014,.025,.034),vec3(.092,.096,.084),ceiling);
  interior+=vec3(.47,.331,.19)*lamps*(.34+.66*nights);
  interior*=1.-.53*backPost;
  vec3 reflected=rgb*(.85-.61*nights);
  if(front&&r.z>.078){
    // Approximate clipped trees in the panes. Move the reflected outlines
    // with the observer instead of painting them on the glazing.
    vec2 s=p.xy+r.xy*(32.11-p.z)/r.z;
    float f=texture2D(skyNoise,s*.097).g+.48*texture2D(skyNoise,s*.031).r;
    float opacity=0.;
${reflections}
    float horizon=1.-smoothstep(.013,.116,abs(r.y));
    float outer=texture2D(skyNoise,r.xy*vec2(.27,.205)).r;
    // The stadium and the planting across the forecourt occupy the low
    // band. Their lower edge, pavement and sky have distinct parallax.
    float skyline=.072+.105*max(0.,1.-abs(r.x+.11));
    float roof=smoothstep(.77,.89,r.z)*(1.-smoothstep(skyline-.006,skyline+.008,r.y));
    float onWall=roof*smoothstep(-.025,-.007,r.y);
    float pole=1.-smoothstep(.011,.036,abs(fract(r.x*7.8)-.5));
    float court=1.-smoothstep(-.04,-.009,r.y);
    reflected=mix(reflected,day*vec3(.083,.108,.14)*(.83+.33*outer+.35*pole),onWall*.78);
    reflected=mix(reflected,day*vec3(.126,.149,.162),.31*court);
    vec3 leaf=vec3(.014,.044,.028)*(.43+f*.73);
    reflected=mix(reflected,leaf*day,clamp(opacity*.84+.39*horizon*outer,0.,.94));
    reflected+=vec3(.094,.129,.141)*day*shade*(.29+.17*outer)*(1.-opacity*.82);
  }
  float gate=clamp(floor(.5+(p.x-1.77)/8.92),0.,3.);
  float gateWidth=gate<.5?2.78:1.19;
  float door=front?1.-smoothstep(gateWidth,gateWidth+.11,abs(p.x-1.77-8.92*gate)):
    1.-smoothstep(1.9,2.11,abs(p.z-22.37));
  if(front){
    // Block the high interior light strip just behind the lintel.
    float exterior=1.-door;
    interior*=vec3(.88,.92,.98)*(1.-.716*lamps*day);
    reflected*=1.+day*(.146+.282*cloud)*exterior*shade;
  }
  reflected*=1.-(front?.82:.61)*door;
  float inner=fract(depth*.469);
  float divider=1.-smoothstep(.018,.048,abs(inner-.5));
  float beam=1.-smoothstep(.035,.109,abs(band-2.76));
  float below=1.-smoothstep(.26,.52,band);
  interior+=door*(.041*divider+.037*beam+.026*below)*vec3(.906,.969,1.);
  vec3 glow=vec3(.489,.308,.143)*(.31+door*.69);
  glow*=.73+.18*sin(floor(depth*1.36)*13.915)+.09*ceiling;
  vec3 interiorPane=reflected*(.74+.26*shade)+interior*(.31+.65*day);
  if(!front&&p.x<-29.){
    // Columns reflected by the glazing behind the arcade.
    float dist=(p.x+35.46)/max(.001,-r.x);
    float s=p.z+dist*r.z-27.84;
    float y=p.y+dist*r.y;
    s+=9.73*clamp(floor(.5-s/9.73),0.,4.);
    float pier=(1.-smoothstep(.52,.65,abs(s)))*(1.-smoothstep(4.87,4.94,y))*step(.1,y);
    float light=smoothstep(21.,29.,p.z);
    float wash=.074+.163*light;
    interiorPane*=1.-day*(.68-.255*light);
    interiorPane+=day*(vec3(.112,.13,.12)*wash+vec3(.134,.151,.139)*pier)
      *(1.-smoothstep(3.27,4.93,y))*(.23+.77*light);
  }
  return interiorPane+nights*glow*(1.-.59*backPost);
}
`
