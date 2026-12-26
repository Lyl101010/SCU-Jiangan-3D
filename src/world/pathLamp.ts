import {centre,lamps,sides} from '../../data/qiming-avenue.json'

// Small light pools in the avenue are narrower than a metre-wide
// texel of the campus light mask. Retain that map away from the lamps.
const lights=lamps.map(x=>x.toFixed(4))
export const pathLights=/* glsl */`
const float pathLamps[${lamps.length}]=float[${lamps.length}](${lights.join(',')});
float pathBulb(vec2 pt){
  int i=0,b=${lamps.length-1};
  for(int j=0;j<${Math.ceil(Math.log2(lamps.length))};j++){
    int mid=(i+b)/2;
    if(pt.x>=pathLamps[mid])i=mid;
    else b=mid;
  }
  float x=min(abs(pt.x-pathLamps[i]),abs(pt.x-pathLamps[b]));
  float y=min(abs(pt.y-(${sides[0]})),abs(pt.y-(${sides[1]})));
  return x*x+y*y;
}

float avenueNight(vec3 a,float baked){
  vec2 pt=vec2(a.x,a.z-(${centre[0]}+${centre[1]}*a.x));
  if(pt.x<9.||pt.x>185.||abs(pt.y)>7.)return baked;
  float ds=pathBulb(pt);
  float n=.42/(.763+ds);
  return mix(baked,max(.333*baked,n+.022),1.-smoothstep(6.3,16.,ds));
}
`

// Only used by A's metal and stone. The curb is low and lit from above.
// The folded sides pick up a smaller, warmer bounce around the lens.
export const fixtureLights=pathLights+/* glsl */`
vec3 teachingFixture(vec3 pos){
  vec3 a=teachingPoint(pos);
  if(a.y>1.06||a.z> -28.||a.z< -40.)return teachingLights(pos);
  vec2 pt=vec2(a.x,a.z-(${centre[0]}+${centre[1]}*a.x));
  float ds=pathBulb(pt);
  float falloff=.369/(.794+ds)*(1.-smoothstep(6.,13.,ds));
  float rim=smoothstep(.027,.047,ds)*(1.-smoothstep(.132,.27,a.y));
  float reach=.046+.194/(1.+58.*(a.y-.927)*(a.y-.927));
  reach*=1.-.78*smoothstep(.014,.024,ds);
  reach*=.43+.57*smoothstep(.092,.24,a.y);
  reach*=1.-smoothstep(1.02,1.042,a.y);
  float lit=mix(reach,falloff,rim);
  return vec3(1.49,.753,.29)*lit*(1.-smoothstep(.03,.067,ds)*(1.-rim));
}
`
