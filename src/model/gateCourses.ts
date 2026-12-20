import type { BufferGeometry } from 'three'
import { eastGateCenter,gateYaw } from './axialPlan'

// Wall piers in the university's frontal view measure about 79 courses
// between plinth and cornice. This is an optical estimate, in model metres.
export const brickCourse=(8.24-1.48)/79
export const brickPitch=.30
const c=Math.cos(gateYaw),s=Math.sin(gateYaw)

/** The generic brick atlas spans eight staggered bricks and 24 courses.
 * Use physical coordinates across adjacent panels. In particular, do not
 * squeeze brick widths with the taper of the outermost piers. */
export function gateCourses(g:BufferGeometry){
  const {position:p,normal:n,uv}=g.attributes
  for(let i=0;i<p.count;i++){
    const dx=p.getX(i)-eastGateCenter[0],dz=p.getZ(i)-eastGateCenter[1]
    const u=c*dx-s*dz,v=s*dx+c*dz
    const side=Math.abs(c*n.getX(i)-s*n.getZ(i))>.7
    const across=side?v:u
    const y=Math.abs(n.getY(i))>.7?v:p.getY(i)-1.48
    uv.setXY(i,across*2.24/(brickPitch*8),y*2.24/(brickCourse*24))
  }
}
