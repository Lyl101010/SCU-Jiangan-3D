"""Original branch graphs for the lake cypresses and spreading broadleaf trees."""
from math import sin, cos, pi
from PIL import Image
import numpy as np
from trees import Crown, OUT, GOLDEN, v, vec, mix


class LakeTree(Crown):
    def orient(self, step):
        a = 2*pi*step/self.headings
        rot = np.array([[cos(a),0,-sin(a)],[0,1,0],[sin(a),0,cos(a)]])
        for spray in self.sprays:
            spray[:,:3] = spray[:,:3] @ rot
            spray[:,4] -= a
        for parts in (self.limbs,self.twigs):
            parts[:] = [(a@rot,b@rot,r,t) for a,b,r,t in parts]


class LakeCypress(LakeTree):
    headings = 4

    def __init__(self):
        super().__init__(2)

    def redwood(self):
        u = self.u
        # Light, slightly crooked terminal leader. Attach every branch at
        # the actual interpolated stem centre, including compressed tiers.
        stem = self.curving(v(), v(.009, .999, .004), .0117, .00076, v(-.014, 0, .006), 14)
        for i in range(114):
            angle = i*GOLDEN + u(-.19, .19)
            t = (i + u(-.39, .39))/114
            y = .125 + .865*t + .008*sin(14*pi*t)
            j = int(y*14)
            start = mix(stem[j], stem[j+1], y*14-j)
            reach = .177*(1-t)**.79 * u(.64, 1.23) * (1+.082*sin(31*t))
            tip = start + vec(angle, reach, reach*(t*.51-.32) + u(.00, .023))
            mid = mix(start, tip, .57) - v(0, reach*.134)
            r = .0034*(1-.76*t)
            for a,b,p,q in [(start,mid,r,r*.61),(mid,tip,r*.61,r*.11)]:
                self.limb(a,b,p,q,i%2==1)
            width = .041*(1-t)**.65 + .007
            # Separate fans at the tips cast gaps between long branches.
            self.clusters.append((mix(mid,tip,.62), width))
            if i%3==0:
                self.clusters.append((mix(start,mid,.74), width*.89))
            for k in range(8):
                p = (k+.36)/8
                branch = mix(start,mid,p*2) if p<.5 else mix(mid,tip,p*2-1)
                spread = u(.45, 1.08)*width
                a = angle + (-1 if k%2 else 1)*u(.73, 1.41)
                end = branch + vec(a,spread,u(-.64,.75)*width)
                self.limb(branch, end, r*.33, r*.064, True)
                # Small lateral shoots split and rise toward the sky.
                for sign in (-1,1):
                    g = a + sign*u(.29,1.18)
                    point = end + vec(g,width*u(.08,.44),width*u(-.28,.58))
                    self.spray(point,width*u(.26,.72),self.r.randint(22,54),g)
                self.spray(branch,width*.53,self.r.randint(17,42),angle)
        # The thin leader can project beyond the last, shorter boughs.
        for i in range(8):
            self.spray(stem[-1]+vec(i*GOLDEN,.005,-.003*i),.009,29)

    def illuminate(self):
        super().illuminate()
        # More light passes through the fine sprays than through the
        # compact evergreen species. Leave room for changing leaf colours.
        rgb = self.colors.astype(float)*[1.24,1.15,.98] + [8.,11.,6.]
        self.colors = np.uint8(np.clip(rgb,0,255))


class LakeBroadleaf(LakeTree):
    """Asymmetric, low crown in the foreground of the right-hand glass."""
    headings = 3

    def __init__(self):
        super().__init__(1)

    def broadleaf(self):
        u = self.u
        # Low fork, smaller rising leaders and a hanging outer skirt.
        path = self.curving(v(), v(.04,.746,.004), .0204,.004, v(-.041,0,.015), 12)
        for i in range(18):
            a = i*GOLDEN + u(-.21,.21)
            h = i/17
            tier = int(2+9*h)
            origin = path[tier]
            radius = (.348+.045*sin(6.2*h))*(1-h**3)**.49*u(.86,1.07)
            crown = .418+.48*h + u(-.043,.039)
            tip = vec(a,radius,crown)
            bend = vec(a+1.57,u(-.044,.044),u(.015,.089))
            shaft = self.curving(origin,tip,.010-.005*h,.0029,bend,4)
            for j in range(4):
                start = shaft[1+j%3]
                angle = a+(.79 if j%2 else -.79)+u(-.41,.41)
                reach = u(.055,.147)
                spread = vec(angle,reach,u(-.043,.061))
                perch = mix(shaft[-2],tip,u(.15,1.1))+spread
                perch[1] += (.04 if j%2 else -.073)*(1-h)
                self.curving(start,perch,.0048,.0022,vec(angle,.024,.019),3,True)
                for k in range(3):
                    axis = angle + (k-1)*1.78
                    end = perch+vec(axis,u(.036,.089),u(-.062,.069))
                    end[1] = max(.321,end[1])
                    self.rosette(perch,end,u(.05,.083),self.r.randint(4,6),-.039)

        # Interior sprays retain a shaded canopy across the large forks.
        for i in range(8):
            axis = i*GOLDEN+u(-.19,.18)
            root = path[3+i%2]
            fork = vec(axis,u(.134,.214),u(.342,.397))
            self.curving(root,fork,.0061,.003,vec(axis+1.2,.047,.053),3)
            for j in range(3):
                tip = fork+vec(axis+2.09*j,.076,u(-.029,.059))
                self.rosette(fork,tip,.063,5,-.037)

    def illuminate(self):
        super().illuminate()
        # The light on the outside catches small clusters of yellow tips.
        g = self.colors[:,1].astype(float)
        warm = np.clip((g-73.)/117.,0.,1.)
        rgb = np.column_stack((g*(.625+.39*warm),g*(.78+.106*warm),g*(.57-.18*warm)+9.))
        self.colors = np.uint8(np.clip(rgb,0,255))


def make(width=192, height=576):
    size = width*4//3
    images = Image.new('RGBA', (4*width,height+size))
    for slot in range(4):
        crown = LakeCypress()
        crown.orient(slot)
        crown.illuminate()
        picture = crown.render(height).resize((width,height),Image.Resampling.LANCZOS)
        images.paste(picture,(slot*width,0))
        print('azimuth',slot*90,'branches',len(crown.limbs),'fans',len(crown.clusters),
              'leaves',len(crown.leaves),flush=True)
    for slot in range(3):
        crown = LakeBroadleaf()
        crown.orient(slot)
        crown.illuminate()
        picture = crown.render(size*2).resize((size,size),Image.Resampling.LANCZOS)
        images.paste(picture,(slot*size,height))
        print('broadleaf',slot*120,'fans',len(crown.clusters),'leaves',len(crown.leaves),flush=True)
    images.save(OUT/'lake-trees.webp',quality=89,method=6,alpha_quality=90)


if __name__=='__main__':
    make()
