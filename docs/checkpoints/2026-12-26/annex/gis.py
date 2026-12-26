from maps import *
def wall(q):
 v=np.array([127.94,-98.83]);v/=np.linalg.norm(v)
 return ref[0]+q@np.array([v,[-v[1],v[0]]])
E=wall(np.array([[94.4,76.8],[117.2,76.76]]))
I=np.array([[488.74,132.29],[534.05,192.21],[417.22,38.99]])
W=np.vstack([I,ref[14],ref[10],E])
P=np.array([[411,270],[382,339],[455,110],[331,235],[280,230],[117,212],[152,215]])
blocks=[[[164,263],[201,267],[197,291],[161,288]],[[227,266],[256,268],[250,296],[220,293]]]
if __name__=='__main__':
 print('porch',E,uv(E))
 report(W,P,blocks)
 report(np.delete(W,2,axis=0),np.delete(P,2,axis=0),blocks)
