"""Seeded three-dimensional tree models, viewed from the street and overhead.

The source is geometry, not photographs. Branch taper, shoot distribution and
drooping fronds distinguish the trees. The same limbs support near-field leaf
clusters. Canopies attenuate sunlight and skylight along two light directions.
"""
from __future__ import annotations
import math, random, json
from pathlib import Path
from math import sin, cos, pi, sqrt
from PIL import Image, ImageDraw
import numpy as np

OUT=Path(__file__).resolve().parents[1]/'public'/'data'
PALETTE=[(101,139,63),(84,126,62),(69,119,74),(134,163,82),
         (150,166,67),(84,132,74),(97,137,56),(135,164,68)]
WIDTH=[.99,.96,.43,1.14,.76,.9,1.52,1.47]
GOLDEN=pi*(3-sqrt(5))
def v(x=0,y=0,z=0):return np.array([x,y,z],float)
def vec(a,r,h):return v(cos(a)*r,h,sin(a)*r)
def unit(t):return t/max(1e-7,np.linalg.norm(t))
def mix(a,b,t):return a*(1-t)+b*t

class Crown:
    def __init__(self,k):
        self.k=k
        self.r=random.Random(8914+k*19)
        self.u=self.r.uniform
        self.np=np.random.default_rng(1498+23*k)
        self.limbs=[]
        self.twigs=[]
        self.sprays=[]
        self.clusters=[]
        self.habit=WIDTH[k]
        if k==2:self.redwood()
        elif k==3:self.willow()
        else:self.broadleaf()
    def limb(self,a,b,r,t,small=False):
        (self.twigs if small else self.limbs).append((a,b,r,t))
    def curving(self,a,b,r,t,bend,d=3,small=False):
        pts=[a]
        for i in range(1,d):
            s=i/d
            pts.append(mix(a,b,s)+bend*sin(pi*s)+vec(6.28*self.r.random(),r*.27,0))
        pts.append(b)
        for i in range(d):self.limb(pts[i],pts[i+1],mix(r,t,i/d),mix(r,t,(i+1)/d),small)
        return pts
    def spray(self,center,spread,num,angle=None):
        # Elongated sprays have their own orientation. Leaf-size variation
        # breaks up the silhouettes even several pixels beyond the densest mass.
        g=self.np
        a=self.u(0,6.28) if angle is None else angle
        par=g.normal(0,.42,(num,3))
        par[:,1]*=.7
        par[:,2]*=.87
        par[:,0]=np.clip(par[:,0],-1.1,1.1)
        q=center+par*spread
        size=self.u(.0037,.0076) if self.k<6 else self.u(.009,.019)
        L=g.uniform(.59,1.53,num)*size
        phi=a+g.uniform(-1.65,1.65,num)
        rise=g.uniform(-.65,1.12,num)
        self.sprays.append(np.column_stack([q,L,phi,rise,g.uniform(.72,1.25,num)*self.u(.82,1.19)]))
    def rosette(self,a,b,scale,num,lean=.16):
        rng=self.r
        self.clusters.append((b,scale))
        # The outer tips share a leader and split into smaller twig fans.
        self.curving(a,b,.0033,.0014,v(0,-scale*.14),2,True)
        phase=self.u(0,6.28)
        for j in range(num):
            axis=j*GOLDEN+phase+self.u(-.25,.25)
            sp=scale*self.u(.68,1.15)
            tip=b+vec(axis,sp*.67,sp*self.u(lean-.53,lean+.59))
            base=mix(a,b,self.u(.66,.95))
            self.limb(base,tip,.00154,.0005,True)
            for k in (0,1,2):
                ang=axis+(k-1)*.87
                end=tip+vec(ang,sp*self.u(.2,.63),sp*self.u(-.32,.49))
                self.limb(tip,end,.00073,.00016,True)
                self.spray(mix(tip,end,.79),sp*self.u(.35,.58),rng.randint(22,48),ang)
        self.spray(b,scale*.92,147)
    def broadleaf(self):
        k,r,u=self.k,self.r,self.u
        shrub=k>=6
        foot=.048 if shrub else [.265,.235,.19,.22,.29,.269][k]
        h=.57 if shrub else [.674,.652,.6,.68,.684,.726][k]
        girth=.002 if shrub else .015 if k==1 else .012
        spine=self.curving(v(),v(u(-.02,.024),h,u(-.014,.022)),girth,.004,vec(1.2,.019,0),6)
        sets=19 if shrub else 13 if k==4 else 11
        for i in range(sets):
            phi=i*GOLDEN+u(-.2,.2)
            climb=i/(sets-1)
            if shrub:
                start=v(0,.03,0)
                finish=vec(phi,self.habit*.43*sqrt(1-climb*.88),.12+.58*climb)
            else:
                start=mix(spine[0],spine[-1],(foot+climb*(h-foot))/h)
                start+=vec(1.2,.018*sin(pi*start[1]/h),0)
                crown=h+u(-.062,.055)+.26*climb
                if k==0:crown-=.118*(1-climb)**2
                if k==4:crown-=.14*(1-climb)
                radius=self.habit*.37*sqrt(1-climb**1.42)*u(.81,1.09)
                finish=vec(phi,radius,crown)
            trunk=mix(start,finish,.71)-vec(phi,u(.024,.08),u(-.03,.06))
            shaft=self.curving(start,trunk,.004 if shrub else .0092-.0055*climb,.00345,
                               vec(phi+u(1.7,4.7),.025,-.025),3)
            for j in range(4 if not shrub else 3):
                side=phi+(j-1.5)*.74+u(-.35,.35)
                base=shaft[1+j%2]
                spread=u(.063,.122) if not shrub else u(.109,.153)
                if j==2:tip=finish
                else:tip=mix(trunk,finish,u(.05,.82))+vec(side,spread,u(-.119,.055))
                self.curving(base,tip,.0038,.0018,vec(side+1.3,.017,-.022),2,True)
                for q in range(3):
                    sub=side+q*2.07+u(-.38,.38)
                    pos=tip+vec(sub,spread*u(.13,.76),spread*u(-.37,.78))
                    self.rosette(tip,pos,spread*u(.53,.84),5 if shrub else 6)
    def willow(self):
        u=self.u
        bends=self.curving(v(),v(-.049,.408,.007),.019,.010,v(.028),4)
        for i in range(15):
            a=i*GOLDEN+u(-.25,.25)
            up=i/15
            branch=bends[3+i%2]
            tip=vec(a,u(.32,.48)*(1-.6*up*up),.54+up*.366+u(-.07,.04))
            base=mix(branch,tip,.77)+vec(a+pi*.5,.03,.019)
            self.curving(branch,base,.0089,.004,vec(a,-.029,.047),3)
            for j in range(3):
                b=tip+vec(a+GOLDEN*j,u(.043,.119),u(-.06,.056))
                self.rosette(base,b,u(.074,.092),6,0.)
                for q in range(13):
                    ph=q*2.4+u(-.07,.07)
                    s=b+vec(ph,u(.032,.095),u(-.06,.053))
                    length=u(.145,min(s[1]-.045,.61))
                    sway=u(.013,.047)
                    freq=u(4,8)
                    last=s
                    for j1 in range(1,11):
                        t=j1*.1
                        dest=s+vec(a,sway*math.sin(t*freq)+.039*t,-length*t)
                        self.limb(last,dest,.00094,.00075,True)
                        points=np.linspace(last,dest,11)
                        points+=self.np.uniform(-.009,.009,size=(11,3))
                        self.sprays.append(np.column_stack([points,self.np.uniform(.0045,.009,11),
                            self.np.uniform(0,6.28,11),self.np.uniform(-3.2,-1.3,11),self.np.uniform(.7,1.14,11)]))
                        last=dest
    def redwood(self):
        u=self.u
        self.curving(v(),v(.006,.97),.013,.0011,v(-.009),9)
        for i in range(126):
            a=i*GOLDEN+u(-.1,.1)
            t=i/126
            y=.132+.843*t
            radius=.165*(1-t)**.72*u(.65,1.17)
            base=v(-.004,y,0)
            end=base+vec(a,radius,radius*(t-.62)+.026)
            self.curving(base,end,.0032,.00042,v(0,-radius*.13),2,i%5!=0)
            if i%2==0:self.clusters.append((mix(base,end,.72),.069-.032*t))
            for j in range(1,10):
                e=a+(1 if j%2 else -1)*u(.65,1.23)
                h=mix(base,end,j/10)
                tip=h+vec(e,u(.008,.046)*(1.2-t),u(-.023,.025))
                self.limb(h,tip,.00097,.00037,True)
                self.spray(tip,.042*(1.2-.6*t),94,e)
                self.spray(h,.03,37,a)
    def illuminate(self):
        # Order samples by height, march density down two parallel bundles
        # of rays. A thin secondary layer softens shadows between sprays.
        L=np.concatenate(self.sprays)
        idx=np.argsort(-L[:,1])
        L=L[idx]
        x,y,z=L[:,:3].T
        def shade(scale,a,b):
            i=np.maximum(0,np.minimum(6*scale-1,((x-y*a+3)*scale).astype(int)))
            j=np.maximum(0,np.minimum(6*scale-1,((z-y*b+3)*scale).astype(int)))
            bucket=j*scale*6+i
            order=np.argsort(bucket,kind='stable')
            sorted_id=bucket[order]
            start=np.r_[True,sorted_id[1:]!=sorted_id[:-1]]
            depth=np.arange(len(order))
            layers=depth-np.maximum.accumulate(np.where(start,depth,0))
            inv=np.empty_like(order);inv[order]=depth
            return np.exp(-layers[inv]*(scale/65)**2*.146)
        sun=shade(113,1.03,.21)*.71+shade(45,1.03,.21)*.29
        sky=shade(68,0,0)
        trans=np.clip(.80+.36*y+.11*x,.72,1.26)
        power=(.405+.365*sky+.632*sun)*L[:,6]*trans
        color=np.asarray(PALETTE[self.k],float)
        lit=color[None,:]*power[:,None]*np.stack((.86+sun*.16,np.ones_like(y),1.06-sun*.21),axis=1)
        self.colors=np.uint8(np.clip(lit,0,255))
        self.leaves=L
    def render(self,edge,above=False,outline=None):
        W=edge*3
        canvas=Image.new('RGBA',(W,W))
        d=ImageDraw.Draw(canvas)
        # Scale in one shared frame rather than cutting an off-centre trunk.
        L=self.leaves
        a=1.37 if above else .088
        eye=v(0,sin(a),cos(a));right=v(1);up=v(0,cos(a),-sin(a))
        x,y,z=(L[:,:3]@np.stack([right,up,eye]).T).T
        if above:
            s=.465*W/max(abs(x).max(),abs(y-.1).max())
            scaleX=scaleY=s
            floor=.5*W+.1*s
        else:
            scaleX=.466*W/max(abs(x).max(),.18)
            scaleY=.96*W/y.max()
            floor=.992*W
        def project(pt):
            return (.5*W+np.dot(pt,right)*scaleX,floor-np.dot(pt,up)*scaleY)
        x=.5*W+x*scaleX
        y=floor-y*scaleY
        # Painter's algorithm with interleaved twigs and leaf slices.
        stems=[[] for _ in range(104)]
        bucket=lambda w:np.int32(np.clip((w+1.)*49,0,len(stems)-1))
        for start,tip,s0,s1 in self.limbs+self.twigs:
            x0,y0=project(start);x1,y1=project(tip)
            x2=x1-x0;y2=y1-y0
            mag=math.hypot(x2,y2)
            if mag<.0001 or s0*scaleX<.39:continue
            i,j=y2/mag*scaleX,-x2/mag*scaleX
            f=math.sqrt(s0/.014)
            swatch=tuple(round(l*min(1,1.18-f*.29)) for l in (88,70,49))
            shade=tuple(round(l*1.52) for l in swatch)
            k=bucket(np.dot(.5*(start+tip),eye))
            points=[(x0+i*s0,y0+j*s0),(x1+i*s1,y1+j*s1),(x1-i*s1,y1-j*s1),(x0-i*s0,y0-j*s0)]
            stems[k].append((points,swatch,shade,s0*scaleX))
        s=L[:,3]
        direction=np.stack([np.cos(L[:,4]),L[:,5],np.sin(L[:,4])],1)
        direction/=np.linalg.norm(direction,axis=1)[:,None]
        dx=(direction@right)*s*scaleX
        dy=-(direction@up)*s*scaleY
        thick=self.np.uniform(*((.12,.32) if self.k==3 else (.28,.65)),size=len(s))
        u=-dy*thick;w=dx*thick
        pts=(outline(x,y,dx,dy,u,w) if outline else
             np.stack([x-dx,y-dy,x+u,y+w,x+dx,y+dy,x-u,y-w],1))
        depths=bucket(z)
        order=np.argsort(depths,kind='stable')
        runs=np.searchsorted(depths[order],np.arange(len(stems)+1))
        for j,items in enumerate(stems):
            for rect,c,bright,r in items:
                d.polygon(rect,c)
                if r>2.25:d.line(rect[0:2],bright,max(1,int(.48*r)))
            idx=order[runs[j]:runs[j+1]]
            for pts0,col in zip(pts[idx].tolist(),self.colors[idx].tolist()):
                d.polygon(pts0,tuple(col))
        return canvas.resize((edge,edge),Image.Resampling.LANCZOS)

def make(side=400,top=192):
    outlines=Image.new('RGBA',(4*side,2*side))
    birds=Image.new('RGBA',(4*top,2*top))
    for i in range(8):
        tree=Crown(i);tree.illuminate()
        for atlas,n,angle in [(outlines,side,False),(birds,top,True)]:
            atlas.paste(tree.render(n,angle),(i%4*n,i//4*n))
        print('species',i,'limbs',len(tree.limbs),'leaves',len(tree.leaves),flush=True)
    outlines.save(OUT/'trees.webp',quality=82,method=6,alpha_quality=80)
    birds.save(OUT/'crowns.webp',quality=77,method=6,alpha_quality=74)
if __name__=='__main__':make()
