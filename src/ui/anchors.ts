import {frame} from '../model/api'
import type {Building,Vec} from '../core/types'
import {lakeLevel} from '../core/elevation'
import {bridgeFrame} from '../model/axial'
import {qimingFrame} from '../model/qimingArcade'
import {hallBay} from '../model/auditoriumPlan'
import {front,west,doorR} from '../model/artGalleryPlan'
import {gallery} from '../../data/art-gallery.json'

// Pin the dot to the solid part of each arc. An elevated centroid
// can project above the eaves onto the next building in low views.
export function wingAnchor(b:Building):Vec{
  const r=b.plan[0],a=r[r.length-1]
  const front=frame(a,Math.atan2(a[1]-r[0][1],r[0][0]-a[0]))
  return b.id==='w604436543'?front.p(-6.35,b.height+.12,-25.55):front.p(-1.78,b.height+.12,-25.77)
}

// From the arcade outside B the roof-centre ray cuts through the
// ginkgos. Prefer the entrance curtain, then its return below the bridge.
// A narrow field of view can miss the whole corner. In that case don't
// fall back to a label over the trees or over the elevated walkway.
const hallPin=[hallBay.p(21.5,7.66,.11),hallBay.returnFace.p(2.62,6.54,.11),
  hallBay.returnFace.p(4.68,6.54,.11)]
// On the gallery path the centre of the entire Arts College projects
// onto the metal lettering. Use the top of the tiled fascia above it.
const galleryPin:Vec[]=[[west+2.43,gallery.height-.075,front+.024]]
export function entranceAnchors(id:string,eye:{x:number;y:number;z:number}){
  if(id==='w604434193'&&eye.y<7&&eye.x>west-14&&eye.x<doorR&&
    eye.z>front&&eye.z<front+23)return galleryPin
  if(id!=='w604436540'||eye.y>15)return
  const [u,v]=qimingFrame.local([eye.x,eye.z])
  if(u>181&&u<225&&v< -27.4&&v> -68)return hallPin
}

// Cross-links sit between the two decks. The last two sit over the
// north deck near the library end, which also fits very narrow phones.
const bridge=[
  bridgeFrame.p(-148.65,4.2,0),bridgeFrame.p(-118.45,4.2,0),
  bridgeFrame.p(-78.05,3.2,0),bridgeFrame.p(-39.2,3.2,0),
  bridgeFrame.p(-25,3.2,-8.5),bridgeFrame.p(-15,3.2,-8.5)
]
const phoneBridge=bridge.slice(2)
const lake:Vec[]=[[-278,lakeLevel+.07,114],[-268,lakeLevel+.07,91],
  [-171,lakeLevel+.07,164],[-225,lakeLevel+.07,-21]]
// A short viewport can leave the central channel occupied by the
// bridge label. Remain in open water, away from the reed margins.
const channel:Vec[]=[[-258,lakeLevel+.07,52],[-297,lakeLevel+.07,76],[-143,lakeLevel+.07,164]]
const wideLake=[...lake,...channel]
// In portrait, keep a second point in open water slightly closer to
// the library when the first would hit the edge or the bridge pin.
const nearLake:Vec[]=[lake[2],[-160,lakeLevel+.07,152],lake[0],lake[1],lake[3],...channel]
// Looking across the lake, the centre pin would cover the white dome
// and its support. Keep the dot inside the rear roof edge instead. The
// alternate point also fits the narrow view along the roof racks.
const classroom=[74,110].map(x=>qimingFrame.p(x,26.75,-18.5))
// The centre of the footprint lies over the open roof well. Aim at
// the crown, then the parapet and west terrace if controls cover it.
const libraryRoof:Vec[]=[[-130.227,36.489,69.214],[-139,25.79,85],[-154,25.79,84]]
export function aerialAnchors(id:string,aspect:number,altitude:number){
  if(altitude<38)return
  if(id==='w604436540')return classroom
  if(id==='w599647565')return libraryRoof
  if(id==='long')return aspect<1.32?phoneBridge:bridge
  if(id==='r9454822')return aspect<.79?nearLake:wideLake
}
