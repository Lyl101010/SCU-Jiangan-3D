import {seeded} from '../core/geometry'

/** A tile of clipped shoots, roughly one metre across. The plant colour
 * comes from the bed, these values give the shading between its leaves. */
export function hedgeLeaf(c:CanvasRenderingContext2D,n:number){
  const rnd=seeded(117024)
  c.fillStyle='#6d7767'
  c.fillRect(0,0,n,n)
  // Paint small groups of neighbouring leaves, with occasional bright
  // tips and a slightly lighter vein. Wrap the same stroke at the edges.
  const palette=['#859083','#a4afa1','#bebfa8','#c5d0b7','#dddec4','#e2ead5','#f8ffe3']
  for(let k=0;k<306;k++){
    const x=rnd()*n,y=rnd()*n,bend=rnd()*Math.PI*2
    const light=1+Math.floor(5*rnd())
    for(let j=0;j<4;j++){
      const a=bend+2.38*j+.52*rnd(),s=Math.sin(a),t=Math.cos(a)
      const r=n*(.019+.02*rnd()),b=r*(.34+.27*rnd())
      const tone=light+Math.floor(rnd()*3)-1
      const u=(x+t*r+n)%n,v=(y+s*r+n)%n
      const leaf=(i:number,h:number)=>{
        c.fillStyle=palette[tone]
        c.beginPath();c.ellipse(i,h,r,b,a,0,2*Math.PI);c.fill()
        c.strokeStyle=tone>=4?'#ffffec77':'#3d463e66';c.lineWidth=.71
        c.beginPath();c.moveTo(i-.93*r*t,h-.93*r*s)
        c.lineTo(i+.61*r*t,h+.61*r*s);c.stroke()
      }
      const dx=u<r?n:u>n-r?-n:0,dy=v<r?n:v>n-r?-n:0
      leaf(u,v)
      if(dx)leaf(u+dx,v)
      if(dy)leaf(u,v+dy)
      if(dx&&dy)leaf(u+dx,v+dy)
    }
  }
}
