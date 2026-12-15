/** Contact shade is evaluated on the terrain itself. At a step between
 * stone and grass a transparent plane would float above the lower side. */
export const contactLimit=4
export const contactLight=/* glsl */`
uniform vec4 mounts[${contactLimit}];
uniform int mountCount;
float groundContact(vec3 p){
  if(mountCount==0||abs(p.y)>.113)return 1.;
  float shade=0.;
  for(int i=0;i<${contactLimit};i++){
    if(i>=mountCount)break;
    vec4 item=mounts[i];
    vec2 d=p.xz-item.xy;
    float r2=dot(d,d);
    if(r2>2.89)continue;
    if(dot(item.zw,item.zw)<.5){
      shade=max(shade,.719*(1.-smoothstep(.023,.173,r2)));
    }else{
      // Along/across in bench metres, symmetric steel feet and seat.
      vec2 q=abs(vec2(dot(d,item.zw),dot(d,vec2(-item.w,item.z))));
      vec2 foot=max(vec2(0.),abs(q-vec2(.74,0.))-vec2(.049,.194));
      float join=1.-smoothstep(.0,.049,dot(foot,foot));
      vec2 cushion=max(vec2(0.),q-vec2(.51,.048));
      float base=1.-smoothstep(.0,.435,dot(cushion,cushion));
      shade=max(shade,.51*join+.364*base);
    }
  }
  return 1.-shade*(1.-smoothstep(11.,18.,distance(cameraPosition,p)));
}`
