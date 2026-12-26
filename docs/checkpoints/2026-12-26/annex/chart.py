from local import *
edge=np.array([244.89,-184.07]);edge/=np.linalg.norm(edge)
frame=np.array([edge,[-edge[1],edge[0]]])
origin=np.array([488.74,132.29])
def uv(q):return (q-origin)@frame.T
def xz(q):return q@frame+origin
if __name__=='__main__':
 print('targets')
 for k in targets:print(k,uv(B[k]['center']).round(2),uv(B[k]['plan'][0]).round(2).tolist())
 T=B['w604461378'];print(T['height']);print('qz',[(i,x.round(2).tolist())for i,x in enumerate(uv(T['plan'][0]))if i in [0,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,32,34,35,39]])
 for a in L['ways']:
  q=sh.LineString(a['path'])
  if q.distance(sh.Point(origin))<132 and not a.get('side'):
   print(a['id'],a.get('name'),uv([p for p in a['path']if np.linalg.norm(p-origin)<270]).round(1).tolist()[:16] if any(np.linalg.norm(p-origin)<270 for p in a['path'])else '.')
