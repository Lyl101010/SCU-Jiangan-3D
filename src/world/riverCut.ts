import * as T from 'three'
import {turfBase} from '../core/groundCover'
import {Triangles} from '../core/geometry'
import type {Polygon} from '../core/types'

/** These streams lie inside the main soil polygon and are mutually
 * disjoint. Keep the original islands; any island in the new water adds
 * its own patch of dry ground. The source polygons stay unchanged. */
export function riverCut(earth:Polygon[],water:Polygon[]):Polygon[]{
  const [plain,...islands]=earth
  return [
    [...plain,...water.map(p=>p[0])],
    ...islands,
    ...water.flatMap(p=>p.slice(1).map(ring=>[ring]))
  ]
}

export function groundPlane(plans:Polygon[]){
  const g=new Triangles()
  for(const p of plans)g.face(p,0,turfBase.plain)
  return g
}

/** Arrive with the optional city data, never ahead of it. The inset and
 * its water meet at the very same vertices. Keep the channel visible
 * when the software motion path hides most of the surrounding city. */
export function outsideRiver(earth:Polygon[],water:Polygon[]){
  const channel=new Triangles()
  for(const plan of water)channel.face(plan,0,0x518896)
  const river=new T.Mesh(channel.bake(),new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
  river.name='校外水系'
  river.layers.set(1)
  const ground=groundPlane(riverCut(earth,water)).bake()
  return {ground,river}
}
