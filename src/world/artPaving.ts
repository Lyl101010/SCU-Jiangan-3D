import courses from '../../data/art-courses.json'
import {tiles,hedge,stations} from '../model/artCourtPlan'

const f=(n:number)=>'('+n.toFixed(5)+')'

// Follow the kerb and display with short chords. Plan distances are
// only needed in the first half metre, where ambient light is occluded.
function contact(line:number[][]){
  const point=([x,z]:number[])=>'vec2('+f(x)+','+f(z)+')'
  return line.slice(1).map((b,i)=>
    'd=min(d,edgeSquared(p.xz,'+point(line[i])+','+point(b)+'));').join('\n    ')
}
const display=stations.filter((_,i)=>i%6===0||i===stations.length-1).map(s=>[s.x,s.z])

// The two inlaid strips are flush with the entrance path. Use the
// same colour function while walking and at rest. Screen derivatives
// soften the edges at distance. Sample existing noise at physical scales.
export const artPaving=/* glsl */`
uniform sampler2D courtNoise;
float edgeSquared(vec2 x, vec2 a, vec2 b){
  vec2 v=b-a,w=x-a;
  vec2 off=w-v*clamp(dot(w,v)/dot(v,v),0.,1.);
  return dot(off,off);
}
vec3 artPath(vec3 p, vec3 base,float soft,bool moving){
  vec2 q=p.xz-vec2(${f(courses.crossX)},${f(courses.crossZ)});
  vec2 dx=dFdx(q),dz=dFdy(q);
  if(abs(p.y-${f(tiles)})>.0004||p.x< -591.5||p.x> -541.7||p.z<178.||p.z>189.2)return base;
  vec2 broad=textureGrad(courtNoise,q*.021,dx*.021,dz*.021).rg-.5;
  vec2 stone=textureGrad(courtNoise,q*.16,dx*.16,dz*.16).gb-.5;
  vec2 fleck=textureGrad(courtNoise,q*.74,dx*.74,dz*.74).br-.5;
  float pale=smoothstep(.17,.42,stone.y+.46*fleck.y);
  float worn=smoothstep(.235,.45,stone.y-.39*fleck.x)*smoothstep(.08,.34,broad.x);
  float tone=broad.x*.31+stone.x*.51+fleck.x*.79+fleck.y*.33+.43*pale-.71*worn;
  float entrance=smoothstep(-561.,-557.2,p.x)*(1.-smoothstep(-550.4,-545.6,p.x));
  vec3 gallery=mix(vec3(.99,.92,.94),base,.14)+tone*.47;
  vec3 grit=vec3(1.13,1.02,.855)+tone*1.18+vec3(.08,.014,-.09)*(broad.y+stone.y);
  float across=q.x-${f(courses.crossSlope)}*q.y;
  float stem=p.z-${f(courses.returnZ)}-(${f(courses.returnSlope)})*(p.x-${f(courses.returnX)});
  float edge=max(abs(across)-${f(courses.crossWidth/2)},max(179.14-p.z,p.z-184.76));
  float side=max(abs(stem)-${f(courses.returnWidth/2)},max(-557.14-p.x,across));
  float cut=min(edge,side);
  float size=clamp(length(dx)+length(dz),.002,.28);
  float rose=1.-smoothstep(-size*.48,size*.48,cut);
  vec3 strip=vec3(1.19,.937,.928)+.63*tone;
  vec3 rgb=mix(mix(gallery,grit,entrance),strip,rose);
  // Shade next to the raised sides. The bend turns under the soffit.
  if(p.x> -558.){
    float d=.36;
    ${contact(display)}
    ${contact(hedge.slice(0,7))}
    rgb*=1.-.29*(1.-smoothstep(.0,.37,sqrt(d)))-.19*(1.-smoothstep(0.,.014,d));
  }
  float open=entrance*(1.-smoothstep(-.03,2.02,q.x));
  float bend=entrance*smoothstep(.46,2.88,q.x);
  vec3 daylight=moving?vec3(1.85,1.89,2.16):vec3(2.48,2.06,1.55);
  vec3 shade=moving?vec3(.73,.72,.78):vec3(.708,.628,.506);
  rgb*=mix(mix(vec3(1.),daylight,open*soft),shade,bend*soft);
  return max(vec3(.025),rgb)*(1.-.23*(1.-smoothstep(.001,.007+size,abs(cut)))*min(1.,.017/size));
}
`
