"""Generate cutouts from seeded branch structures and thousands of painted leaves.
No photographic inputs. Runtime adds geometry for nearby branches and crowns.
"""
import random,math
import numpy as np
from PIL import Image,ImageDraw
from pathlib import Path
OUT=Path(__file__).resolve().parents[1]/'public'/'data'
r=random.Random(4452)
un=r.uniform
sin,cos=math.sin,math.cos
SIZE=432
def tint(col,b):
    return tuple(round(min(255,max(0,x*b))) for x in col)
def plant(k):
    canvas=Image.new('RGBA',(SIZE*2,SIZE*2),(0,0,0,0))
    d=ImageDraw.Draw(canvas)
    colors=[(102,142,66),(82,126,68),(61,113,70),(135,165,75),(164,177,68),(78,131,87),(103,153,61),(143,171,69)]
    leaf=colors[k]; bark=(91,78,60)
    size=SIZE*2/512
    def pos(x,y):return (x*size,(512-y)*size)
    def branch(x,y,ex,ey,w):
        if w<=0:return
        d.line((pos(x,y),pos(ex,ey)),fill=tint(bark,.74),width=max(1,int(w*size)))
        if w>=3:d.line((pos(x+w*.25,y),pos(ex+w*.23,ey)),fill=tint(bark,1.16),width=max(1,int(w*.37*size)))
    def ellipse(x,y,rx,ry,c):
        d.ellipse([pos(x-rx,y+ry),pos(x+rx,y-ry)],c)
    def clump(x,y,rx,ry,col,base=1.):
        count=max(100,int(rx*ry*.36))
        ellipse(x,y,rx*.75,ry*.7,tint(col,.66*base))
        pts=[]
        for _ in range(count):
            theta=un(0,6.283);rad=math.sqrt(r.random())
            u=cos(theta)*rad; v=sin(theta)*rad
            depth=math.sqrt(max(0,1-rad*rad))
            b=(.78+u*.14+v*.41+depth*.12)*un(.65,1.42)*base
            pts.append((v,u,b))
        for v,u,b in sorted(pts):
            a=x+rx*u;h=y+ry*v
            w=un(1.8,4.8) if k<6 else un(3.4,8.8)
            ellipse(a,h,w*un(.5,1.6),w*un(.44,1.24),tint(col,b))
    if k==2: # Metasequoia
        branch(256,0,256,470,11.5)
        for y in range(98,494,7):
            rad=(1-(y-92)/410)**.75*145
            for sign in [-1,1]:
                l=rad*un(.65,1.12)*sign
                branch(256,y,256+l,y-18,2)
                for j in [1,.65,.32,0]:
                    clump(256+j*l,y-14*j,un(14,24),un(10,22),leaf,un(.82,1.16))
    elif k==3: # Willow, drooping streamers
        branch(256,0,244,180,16)
        for i in range(24):
            theta=.1+3.0*i/24
            x=254+cos(theta)*un(105,198);y=215+sin(theta)*un(115,197)
            branch(244,159,x,y,un(3,8))
            clump(x,y,45,48,leaf)
            for _ in range(13):
                xx=x+un(-33,33);yy=y+un(-27,35);length=un(60,min(238,y-43))
                phase=un(0,5)
                for j in range(0,int(length),3):
                    ellipse(xx+sin(j*.03+phase)*5, yy-j,un(.7,2.8),un(2,5),tint(leaf,un(.60,1.16)))
    else:
        shrub=k>=6
        tx=un(246,268);ty=155 if not shrub else 52
        if not shrub:branch(256,0,tx,ty,12 if k!=1 else 16)
        mid=275 if not shrub else 237
        ry=150 if not shrub else 174
        span=187 if k!=4 else 152
        if k==5:span=173;mid=291
        blobs=[]
        for b in range(25):
            angle=un(-.34,3.48)
            dx=cos(angle)*un(.35,1)*span
            dy=sin(angle)*un(.4,1.04)*ry
            x,y=tx+dx,mid+dy
            if b%5==0:y=un(175,294) if not shrub else un(98,246)
            ax=tx+dx*.46+un(-10,10); ay=ty+(y-ty)*.55
            branch(tx,ty-un(0,22),ax,ay,un(3,8))
            branch(ax,ay,x,y,un(1.4,5.2))
            for j in range(5):
                ex=x+un(-34,34);ey=y+un(-25,29)
                branch(x,y,ex,ey,1.6)
                blobs.append((un(-1,1),ex,ey,un(19,41),un(18,38)))
        if shrub:blobs.extend([(0,un(126,392),un(60,217),45,48) for _ in range(32)])
        for depth,x,y,a,b in sorted(blobs):
            clump(x,y,a,b,leaf, (.58+.37*y/420+.18*x/490+.19*depth)*un(.92,1.15))
    crop=canvas.getbbox()
    out=canvas.crop(crop).resize((SIZE-6,SIZE-5),Image.Resampling.LANCZOS)
    return out
if __name__=='__main__':
    atlas=Image.new('RGBA',(4*SIZE,2*SIZE))
    for k in range(8):atlas.paste(plant(k),((k%4)*SIZE+3,(k//4)*SIZE+3))
    atlas.save(OUT/'trees.webp',quality=84,method=6,alpha_quality=82)
