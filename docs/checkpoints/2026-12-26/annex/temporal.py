from local import *
import sys
sys.path.insert(0,'scripts/geo')
from check_footprint_canopy import local,sentinel
from hashlib import sha256
def scenes():
 for folder in ('../survey574/artifacts/footprints','../gis/veg_work'):
  for file in Path(folder).glob('S2*_1_L2A_red.npy'):
   prefix=file.stem[:-4]
   try:
    arrays=[np.load(file.parent/(prefix+'_'+k+'.npy')) for k in ('red','nir','scl')]
    digest=sha256(b''.join(a.tobytes()for a in arrays)).hexdigest()
    ndvi,nir,valid=sentinel(file.parent,False,prefix,digest)
   except Exception as e: print('skip',prefix,str(e));continue
   yield prefix,digest,ndvi,arrays[0],nir,valid
N=3382340-(np.arange(216)+.5)*10
E=402420+(np.arange(316)+.5)*10
X,Z=local(32648,*np.meshgrid(E,N))
F=sorted(list(scenes()),key=lambda p:p[0].split('_')[2])
if __name__=='__main__':
 for k in targets:
  g=R[k];m=sh.contains_xy(g,X,Z)
  bg=sh.contains_xy(g.buffer(18).difference(g.buffer(6)),X,Z)
  print(k,'centres',np.c_[X[m],Z[m]].round(1).tolist())
  for tag,digest,d,red,nir,v in F:
   print(tag.split('_')[2],v[m].sum(),d[m].round(3),round(np.median(d[bg&v]),2),red[m],nir[m])
 for tag,digest,*q in F:print(tag,digest)
