import raw from '../../data/geo/campus.geojson?raw'
const data = JSON.parse(raw)
const map = document.querySelector<HTMLCanvasElement>('#map')!
const ctx = map.getContext('2d')!
const { lon0, lat0, xk, zk } = data.local
function draw() {
  const w = map.width = innerWidth * devicePixelRatio
  const h = map.height = innerHeight * devicePixelRatio
  const scale = Math.min(w/2600,h/1700)
  ctx.setTransform(scale,0,0,scale,w/2,h/2)
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  for (const [layer,color] of Object.entries({boundary:'#d2e5c9',green:'#91be8b',water:'#78bec9',sport:'#d9937f',road:'#fffefa',building:'#ac9991'})) {
    for (const f of data.features) {
      if (f.properties.layerName !== layer) continue
      const { type, coordinates } = f.geometry
      const parts = type === 'Polygon' ? [coordinates] : type === 'MultiPolygon' ? coordinates : type === 'MultiLineString' ? [coordinates] : [[coordinates]]
      for (const rings of parts) {
        ctx.beginPath()
        for (const ring of rings) for (const [i,[lon,lat]] of ring.entries()) {
          const x=(lon-lon0)*xk,z=(lat0-lat)*zk
          i ? ctx.lineTo(x,z) : ctx.moveTo(x,z)
        }
        if (layer === 'road') { ctx.strokeStyle=color;ctx.lineWidth=10;ctx.stroke() }
        else { ctx.fillStyle=color;ctx.fill('evenodd') }
      }
    }
  }
}
window.onresize = draw
draw()
