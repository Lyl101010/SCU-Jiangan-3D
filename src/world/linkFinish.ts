// Closed bridge fascia, tiled stair risers, painted columns and polished
// inner sleeves. Share noise with the panes but keep the steel opaque.
export const finishVarying='varying vec2 linkUV;\n'
export const bridgeFinish=finishVarying+/* glsl */`
uniform sampler2D linkNoise;
vec3 linkCoating(vec3 p,vec3 n,vec3 lit,vec3 base,float cloud,float low,float nights){
  // Two projections prevent bands when a cylinder turns away from one
  // texture axis. Use planar coordinates on the deck and its underside.
  vec2 grain=abs(n.y)>.6?p.xz:vec2(p.x+.42*p.z,p.y);
  vec2 across=abs(n.y)>.6?p.zx:vec2(p.z-.42*p.x,p.y);
  vec3 dust=.514*texture2D(linkNoise,grain*.037).rgb+.486*texture2D(linkNoise,across*.052).rgb;
  vec3 stain=.59*texture2D(linkNoise,grain*vec2(.034,.0081)).rgb+
             .41*texture2D(linkNoise,across*vec2(.038,.0063)).rgb;
  float specks=texture2D(linkNoise,across*.32).a;
  float rough=.762+.166*dust.b+.232*stain.r+.082*specks;
  vec3 tint=mix(vec3(.78,.80,.97),vec3(.98,1.,1.04),cloud);
  // Coating is evaluated in metres. Evaluate derivatives before any
  // branches, including where the plate meets the edge of a cylinder.
  vec2 cell=vec2(linkUV.x,p.y)*vec2(12.,13.);
  vec2 fw=max(vec2(.032),fwidth(cell));
  vec2 rim=smoothstep(vec2(.43)-.54*fw,vec2(.5)+.54*fw,abs(fract(cell)-.5));
  float joint=mix(max(rim.x,rim.y),.175,smoothstep(.52,1.4,max(fw.x,fw.y)));
  if(linkUV.y<.5){
    if(p.y<1.){
      vec3 tile=mix(base*vec3(.419,.452,.524),lit,.16)*(.82+.34*dust.r);
      tile*=.975-.47*joint;
      return mix(tile,lit*(1.-joint*.45),max(low,nights));
    }
    if(n.y>.6)return lit;
    if(n.y<-.6){
      // The ceiling faces the ground. Occlusion from its own deck
      // leaves bounced light in shade even without a shadow map.
      vec3 indirect=base*mix(vec3(.187,.193,.213),vec3(.256,.269,.301),cloud);
      return mix(indirect*rough,lit,max(low,nights));
    }
    float edges=smoothstep(.0,.168,min(p.y-8.14,8.72-p.y));
    float runs=texture2D(linkNoise,vec2(grain.x*.15,p.y*.003)).b;
    vec3 concrete=(lit*.287+base*.569)*rough*tint;
    concrete*=.713+.27*edges+.09*(runs-.5);
    return mix(concrete,lit*rough,max(nights,low));
  }
  vec3 eye=normalize(p-cameraPosition);
  vec3 ray=reflect(eye,n);
  // Soft occlusion at the foot and the two bearing collars.
  float contact=smoothstep(.71,1.34,p.y)*smoothstep(.0,.78,8.14-p.y);
  float exposure=.583+.417*contact;
  vec3 cold=vec3(.391,.51,1.127);
  vec3 bounce=mix(cold,vec3(1.302,1.248,1.573),smoothstep(.64,6.62,p.y));
  vec3 rgb=(lit*.356+base*.35)*exposure;
  if(linkUV.y<1.5){
    float weathered=1.-smoothstep(3.1,7.76,p.y+1.43*(stain.g-.5));
    float paint=smoothstep(.32,.64,.42*stain.g+.41*dust.g+.17*specks);
    float damp=.975-.446*weathered*paint;
    rgb*=mix(bounce,vec3(.92,.971,1.),cloud*.63)*rough*damp;
  }else{
    // Broad vertical reflections of sky, wall, and the opposite dark
    // return. The highlights travel round the shaft with the eye.
    float lane=dot(ray.xz,vec2(.851,-.525));
    float gleam=exp(-16.*(lane-.74)*(lane-.74))+.535*exp(-64.*(lane+.4)*(lane+.4));
    vec3 sheen=vec3(.146,.177,.226)*gleam*(.85+.24*dust.g);
    vec3 vertical=mix(vec3(.345,.413,.66),vec3(.845,.818,.779),smoothstep(1.,7.5,p.y));
    rgb=rgb*vertical*.72+sheen*exposure*(.71+.25*contact);
    rgb*=mix(vec3(.81,.89,1.224),vec3(1.54,1.48,1.628),smoothstep(2.9,7.32,p.y));
  }
  return mix(rgb,lit*(exposure*.92),max(low,nights));
}
`
