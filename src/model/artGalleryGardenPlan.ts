import type {Polygon,Ring} from '../core/types'
import {beds,ground,trees,portrait} from '../../data/art-gallery-garden.json'

export {ground}
export const shrubs=beds.map((ring):Polygon=>[ring as Ring])
export const figure=portrait.position
export const saplings=trees.map(({position:[x,z,h]},i)=>{
  const south=i>=5
  const staked=south||i<3
  const radius=staked?(south?.82:.56):.09
  const angle=i*2.41
  const base=Array.from({length:8},(_,k)=>{
    const a=k*Math.PI/4
    const r=(radius+.035)/Math.cos(Math.PI/8)
    return [x+r*Math.cos(a),z+r*Math.sin(a)]
  }) as Ring
  return {x,z,h,i,south,staked,radius,angle,base}
})

const [x,z,h]=figure
const sculpture:Polygon=[[[x-.41,z-.44],[x+.42,z-.44],[x+.42,z+.45],[x-.41,z+.45]]]
export const canopyTrunk:Polygon=[[[-588.97,180.8],[-588.23,180.8],[-588.23,181.91],[-588.97,181.91]]]
export const galleryObstacles=[
  ...shrubs.map(base=>({base,height:1.06})),
  {base:sculpture,height:h},
  ...saplings.map(tree=>({base:[tree.base],height:tree.h}))
]
