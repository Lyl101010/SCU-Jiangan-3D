"""Compact branch graphs and original botanical sprites for the walking LOD.

Only basic shape data and four reusable leaf types are sent to the browser.
They share species and deterministic branch points with trees.py. The
individual 3D leaves that produced the distant views are not distributed.
"""
from math import sin, cos, pi
from PIL import Image, ImageDraw
import json, random
import numpy as np
from trees import OUT, Crown, WIDTH
from lake_trees import LakeCypress, LakeBroadleaf

def boughs(k, tree=None):
    if tree is None:tree=Crown(k)
    leaves=np.concatenate(tree.sprays)
    w=.466*WIDTH[k]/max(abs(leaves[:,0]).max(),.18)
    h=.96/max(leaves[:,1]*cos(.088)-leaves[:,2]*sin(.088))
    def point(p):
        return [round(1e4*p[j]*(h if j==1 else w)) for j in range(3)]
    branches=[]
    for a,b,r,t in tree.limbs+[x for x in tree.twigs if x[2]>=.00325 and k not in (2,3)]:
        branches+=point(a)+point(b)+[round(1e4*w*r),round(1e4*w*t)]
    clusters=[]
    for p,s in tree.clusters:
        clusters+=point(p)+[round(1e4*s*w)]
    return [branches,clusters]

def ground_cover(pen, n, rng, tall):
    """Small clumps of arching blades. As for trees, RGB carries relative
    lighting. The shader supplies the seasonal colour, slope and wind."""
    u = rng.uniform
    blades = []
    # Several fans share a root. Younger, upright blades between them
    # leave gaps in the silhouette of each sprite.
    for i in range(12):
        root = .225 + (i + u(.1, .9)) * .55 / 12
        vigour = u(.61, 1.)
        yaw = (root - .5) * .78 + u(-.116, .116)
        for j in range(16 if tall else 11):
            x = root + u(-.053, .053)
            y = u(.943, .99)
            reach = vigour * u(.4, 1.) * (.965 if tall else .667)
            curl = yaw + u(-.223, .223)
            # Keep neighbouring cells clear of stems, including mip borders.
            curl = min(.966 - x, max(.034 - x, curl))
            pitch = curl * u(-.24, .36) + u(-.073, .073)
            droop = abs(curl) * u(.49, 1.46)
            if j % 5 == 0:
                droop = u(.006, .066)
            span = u(.0055, .0185) if tall else u(.004, .013)
            blades.append((u(0, 1), x, y, reach, pitch, curl, droop, span))
    def vertex(x, y):
        return (round(n * x), round(n * y))
    for depth, x, y, reach, pitch, curl, droop, span in sorted(blades):
        light = u(152, 222) * (.78 + .23 * depth)
        fold = u(.59, .88)
        warm = u(.90, 1.085)
        def colour(value):
            return tuple(min(255, round(value * k)) for k in (warm, 1, .95 / warm))
        for j in range(10):
            t = j / 9
            # A quadratic spine with a tapered cross section and two faces.
            a = x + 2 * t * (1 - t) * pitch + curl * t * t
            b = y - reach * t * (1 + droop * (1 - 2 * t))
            dx = 2 * (pitch * (1 - 2 * t) + curl * t)
            dy = -reach * (1 + droop * (1 - 4 * t))
            w = span * (1 - t * t) ** .73 / max(.06, (dx * dx + dy * dy) ** .5)
            face = [vertex(a - w * dy, b + w * dx), vertex(a, b),
                    vertex(a + w * dy, b - w * dx)]
            if j:
                v = light * (.83 + .48 * t)
                pen.polygon([last[0], last[1], face[1], face[0]], colour(v * fold))
                pen.polygon([last[1], last[2], face[2], face[1]], colour(v * 1.13))
            last = face

def sprites(size=192):
    # Three broad-leaved shoots, a conifer fan, two hanging willow sprays
    # and two low ground covers. RGB describes light relative to a base hue.
    atlas=Image.new('RGBA',(size*4,size*2))
    for species in range(8):
        N=3*size
        rng=random.Random(448+species*17)
        u=rng.uniform
        def stroke(a,b,w,c):
            pen.line((a[0]*N,a[1]*N,b[0]*N,b[1]*N),c,round(w*N) or 1)
        def leaf(x,y,L,angle,w):
            lum=round(min(255,u(123,252)*(1.04-y*.15)))
            warm=u(.91,1.065)
            def shade(scale):
                return tuple(max(1,min(255,round(lum*c*scale))) for c in [warm,1,1.01/warm])
            dx=L*cos(angle);dy=L*sin(angle)
            def xy(a,b):
                return ((x+dx*a-dy*b*w)*N,(y+dy*a+dx*b*w)*N)
            main=[xy(0,0),xy(.23,-.82),xy(.58,-1),xy(1,0),xy(.56,.95),xy(.26,.89)]
            pen.polygon(main,shade(1))
            pen.polygon([main[j] for j in [0,1,2,3]],shade(u(1.05,1.33)))
            if L>.045:pen.line([main[0],xy(.74,.03)],shade(1.35),1)
        im=Image.new('RGBA',(N,N))
        pen=ImageDraw.Draw(im)
        if species<4:
            pine=species==3
            origin=(.5,.73 if not pine else .84)
            for j in range(17 if pine else 21):
                ang=j*2.39996+u(-.38,.38)
                reach=u(.22,.44)
                tip=(.5+reach*cos(ang),.432+reach*.78*sin(ang))
                joint=(origin[0]+(tip[0]-origin[0])*u(.26,.61),origin[1]+(tip[1]-origin[1])*.54+u(-.051,.051))
                stroke(origin,joint,.007,(115,113,94));stroke(joint,tip,.003,(135,132,126))
                for i in range(8):
                    t=u(.15,1)
                    a=(joint[0]+(tip[0]-joint[0])*t,joint[1]+(tip[1]-joint[1])*t)
                    angle=ang+u(-1.47,1.47)
                    L=u(.04,.107)
                    b=(a[0]+L*cos(angle),a[1]+L*sin(angle))
                    stroke(a,b,.0027,(142,136,126))
                    for n in range(10 if pine else 5):
                        p=u(.05,1)
                        x=a[0]+p*(b[0]-a[0]);y=a[1]+p*(b[1]-a[1])
                        angle2=angle+(-1 if n%2 else 1)*u(.32,1.52)
                        sizeLeaf=u(.021,.064) if pine else u(.031,.092)
                        leaf(x,y,sizeLeaf,angle2,.10 if pine else u(.19,.37))
        elif species<=5:
            # Willow fans are about three times taller than they are wide in 3D.
            # Counter their aspect ratio in the atlas. Leave space between twigs.
            for i in range(7):
                x=.5+u(-.35,.35)
                phase=u(0,2*pi);rise=u(.6,.957);amp=u(.013,.095)
                last=(.5,.04)
                for j in range(36):
                    t=j/35
                    a=(x+.067*sin(phase+t*6)+amp*t,.061+rise*t)
                    stroke(last,a,.003,(153,154,126))
                    for side in (-1,1):
                        leaf(a[0],a[1],u(.025,.061),pi*.5+side*u(.62,1.35),.117)
                    last=a
        else:
            ground_cover(pen, N, rng, species == 7)
        im=im.resize((size,size),Image.Resampling.LANCZOS)
        atlas.paste(im,(size*(species%4),size*(species//4)))
    atlas.save(OUT/'sprays.webp',quality=85,method=6,alpha_quality=85)

if __name__=='__main__':
    species=[boughs(k) for k in range(6)]+[boughs(2,LakeCypress()),boughs(1,LakeBroadleaf())]
    (OUT/'boughs.json').write_text(json.dumps(species,separators=(',',':')))
    print('limbs, sprays',[(len(x)//8,len(y)//4) for x,y in species])
    sprites()
