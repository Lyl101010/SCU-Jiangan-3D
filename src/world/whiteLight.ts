import {whiteOrigin,whiteYaw,whitePlan as plan,whiteLength,whiteSpan} from '../model/whitePlan'

/** Match the lamp pools to the pavement, the foot of each post and the
 * two rails. Run the same small function on the motion path. */
export const whiteLight=/* glsl */`
vec2 whiteCoordinates(vec3 p){
  vec2 t=p.xz-vec2(${whiteOrigin.join(',')});
  vec2 axis=vec2(${Math.cos(whiteYaw).toFixed(8)},-${Math.sin(whiteYaw).toFixed(8)});
  return vec2(dot(t,axis),dot(t,vec2(-axis.y,axis.x)));
}

float whitePost(float u){
  return abs(fract((u-${plan.inset})/${whiteSpan.toFixed(8)}+.5)-.5)*${whiteSpan.toFixed(8)};
}

vec3 whiteFinish(vec3 rgb,vec3 colour,vec3 p,float lamps,float evening){
  vec2 uv=whiteCoordinates(p);
  float rail=uv.y>0.?${plan.rail[1]}:${plan.rail[0]};
  float side=abs(uv.y-rail);
  float foot=1.-smoothstep(.282,.62,side);
  float post=1.-smoothstep(.08,.23,whitePost(uv.x));
  float shadow=.0;
  if(p.y<.24){
    shadow=.23*foot+.24*post*foot;
  }else{
    // Dark seam beneath the handrail and above the plinth.
    shadow=.22*exp(-abs(p.y-.47)*16.)+.14*exp(-abs(p.y-1.083)*21.);
    shadow+=.171*post*(1.-smoothstep(.082,.124,side));
  }
  rgb*=1.-shadow;
  if(evening>.001){
    float kerb=uv.y>0.?${plan.kerb[1]}:${plan.kerb[0]};
    float along=abs(fract((uv.x-5.43)/${((whiteLength-10.86)/10).toFixed(8)}+.5)-.5);
    float edge=max(0.,abs(uv.y-kerb)-.07);
    float spill=(1.-smoothstep(.012,.12,along))*(1.-smoothstep(.0,.71,edge));
    spill*=step(4.8,uv.x)*step(uv.x,${(whiteLength-4.8).toFixed(5)});
    vec3 beam=vec3(1.31,.83,.42)*(.74*lamps+.16*spill);
    rgb+=evening*(.095+colour)*beam*(1.-shadow);
  }
  return rgb;
}`

/** Grain and stone joints use local metres, independent of the UVs on
 * the instanced posts. Keep paint continuous across the split quads. */
export const whiteStone=/* glsl */`
uniform sampler2D whiteNoise,whiteGround;
float pavingJoints(vec2 st,vec2 width){
  vec2 d=abs(fract(st+.5)-.5);
  vec2 px=clamp(fwidth(st)*.5,.001,.4);
  vec2 joint=(1.-smoothstep(width-px,width+px,d))*min(vec2(1.),width/px);
  return max(joint.x,joint.y);
}
vec3 whiteSurface(vec3 rgb,vec3 colour,vec3 p,float wet){
  vec2 uv=whiteCoordinates(p);
  float z=uv.y;
  float v=abs(z-(z>0.?${plan.rail[1]}:${plan.rail[0]}));
  float distanceToEye=length(cameraPosition-p);
  float detail=1.-smoothstep(9.,42.,distanceToEye);
  vec2 plane=vec2(uv.x+p.y*.624,uv.y+p.y*1.123);
  vec3 fine=texture2D(whiteNoise,plane*.547).rgb;
  vec3 grit=texture2D(whiteNoise,plane*.119+vec2(.081,.06)).rgb;
  vec3 smoke=texture2D(whiteNoise,plane*.012).rgb;
  if(p.y<.24&&v>.281){
    float strip=abs(z-${plan.lane});
    float walk=1.-smoothstep(1.,2.,abs(uv.x-${(whiteLength*.5).toFixed(5)})-${(whiteLength*.5-2).toFixed(5)});
    if(colour.r>colour.g*1.85){
      if(strip>.838&&walk>.5){
        float joint=pavingJoints(uv/vec2(.218,.18),vec2(.014,.005));
        rgb*=(1.+(grit.g-.5)*.207-.42*joint*detail);
      }else{
        // Pale flakes embedded in the red aggregate. Avoid bright specks
        // once a pixel covers multiple grains.
        rgb*=1.+(grit.r-.5)*.244+(fine.g-.5)*.67;
        float bounce=clamp(dot(rgb,vec3(1.8,1.6,.65)),.018,1.);
        rgb+=vec3(.104,.088,.071)*smoothstep(.69,.938,fine.r)*detail*bounce;
      }
    }else if(colour.g<.72){
      float curb=abs(z-(z>0.?${plan.kerb[1]}:${plan.kerb[0]}));
      if(curb<.218&&walk>.5){
        rgb*=1.+(grit.g-.49)*.704+(fine.b-.51)*.96;
      }else{
        vec2 cell=uv/vec2(.575,.327);
        cell.x+=.5*mod(floor(cell.y),2.);
        float joint=pavingJoints(cell,vec2(.0055,.009));
        float tile=fract(dot(floor(cell),vec2(.127,.786)));
        rgb*=1.+detail*((tile-.5)*.203-.43*joint)+.137*(grit.b-.5);
      }
    }
    rgb*=1.-wet*.156;
  }else{
    rgb*=1.054+.11*(smoke.g-.5)+.074*(grit.b-.5)+.16*(fine.b-.5);
    // Shallow paired loops around the round stone caps. The ornament
    // is an approximation rather than a traced inscription.
    if(detail>.001&&p.y>1.448&&p.y<1.708){
      vec2 a=vec2(whitePost(uv.x),v);
      float turn=atan(a.x,max(.0001,a.y))/1.5707963;
      vec2 loop=vec2((turn-.5)*1.14,fract((p.y-1.445)/.089)-.5);
      float ring=length(loop);
      float shade=exp(-76.*abs(ring-.305))-exp(-63.*abs(ring-.246));
      rgb*=1.+detail*.24*shade;
    }
  }
  return rgb;
}
`
