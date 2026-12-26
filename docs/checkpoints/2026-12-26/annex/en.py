from maps import *
I=np.array([[488.74,132.29],[243.85,316.36],[534.05,192.21],[417.27,39.08]])
for a in L['ways']:
 if a['id']=='w484339158':
  p=min(a['path'],key=lambda q:np.linalg.norm(q-xz(np.array([-1.1,-117.6]))))
  print('north',p,uv(p));I[-1]=p
E=np.array([[236,142],[342,425.5],[320,110],[122,185]])
F=[[[294,253],[322,243],[330,262],[301,272]],[[282,224],[310,213],[317,233],[290,243]]]
if __name__=='__main__':
 report(I,E,F)
 for j in [3,2]:
  report(np.delete(I,j,axis=0),np.delete(E,j,axis=0),F)
