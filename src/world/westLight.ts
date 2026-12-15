import { westCourtLamps } from '../model/westCourts'

// Both entrances use a pool on the stone post and a wider pool on the
// pavers. Derive the centres directly from the code which places the lamps.
// These four lamps are nowhere near the other apartment groups.
const centres=[...westCourtLamps(8),...westCourtLamps(10)].map(v=>
  'vec3('+v.map(n=>n.toFixed(4)).join(',')+')')
export const gateLight=/* glsl */`
float gateFalloff(vec3 r){
  float dist=dot(r,r);
  return (1.-smoothstep(12.,35.,dist))*(1.28/(1.57+dist)+.103*exp(-.2*dist));
}
vec3 gateLights(vec3 p){
  float power=0.;
  if(p.y<6.){
    ${centres.map(c=>'power+=gateFalloff(p-'+c+');').join('\n    ')}
  }
  return power*vec3(1.,.774,.491);
}`
