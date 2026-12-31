# Fits bikini.glb over the body as outfit wear3 (never closer than the clearance to the skin).
import json,struct,numpy as np,sys
from scipy.spatial import cKDTree
exec(open('tools/lg.py').read().replace('/mnt/user-data/uploads/bikini.glb',sys.argv[1] if len(sys.argv)>1 else '/mnt/user-data/uploads/bikini.glb'))
raw=open('assets/figure.bin','rb').read();n=struct.unpack('<I',raw[:4])[0];H=json.loads(raw[4:4+n]);data=bytearray(raw[4+n:])
T={'i2':'<i2','i1':'i1','u1':'u1','u2':'<u2'}
def g(k,f,w):o,c,t=H[k][f];return np.frombuffer(bytes(data),T[t],c,o).reshape(-1,w)
S=g('body','pos',3)*1e-4;N=g('body','nor',3)/127;N=N/np.maximum(np.linalg.norm(N,axis=1),1e-6)[:,None]
tor=np.where(np.abs(S[:,0])<.19)[0];tree=cKDTree(S[tor])
# weld, split long edges so no triangle chord can cut into the body
def split(P,F,maxlen):
    while True:
        E=np.sort(F[:,[[0,1],[1,2],[2,0]]],axis=2);L=np.linalg.norm(P[E[...,0]]-P[E[...,1]],axis=2)
        long=np.unique(E[L>maxlen],axis=0)
        if not len(long) or len(P)+len(long)>60000:return P,F
        mid={tuple(e):len(P)+i for i,e in enumerate(long)};P=np.r_[P,(P[long[:,0]]+P[long[:,1]])/2];out=[]
        for t,e in zip(F,E):
            m=[mid.get(tuple(x)) for x in e];a,b,c=t
            if all(v is None for v in m):out.append(t);continue
            poly=[a]+([m[0]] if m[0] is not None else [])+[b]+([m[1]] if m[1] is not None else [])+[c]+([m[2]] if m[2] is not None else [])
            s=next(i for i,v in enumerate(poly) if v>=len(P)-len(long));poly=poly[s:]+poly[:s]
            out+=[[poly[0],poly[i],poly[i+1]] for i in range(1,len(poly)-1)]
        F=np.array(out)
# mesh axes: y up, x front/back, z left/right
crotch=S[(np.abs(S[:,0])<.012)&(S[:,1]<1.0),1].min()
y=np.interp(P[:,1],[.73,1.5,3.33,4.0,4.44,5.76],[crotch-.004,.875,1.175,1.262,1.31,1.475])
Q=np.c_[P[:,2]*.135,y,(P[:,0]+.1)*.17]
# widen the narrow cups so they cover the front of each breast
w=np.clip((y-1.165)/.04,0,1)*np.clip((1.345-y)/.05,0,1)*(Q[:,2]>.03);c=np.sign(Q[:,0])*.086
Q[:,0]=np.where(w>0,c+(Q[:,0]-np.sign(Q[:,0])*(.093-.007*(1-w)))*(1+1.0*w)*1.0+(np.sign(Q[:,0])*(.007)*(1-w)),Q[:,0])
Q,F=split(Q,F,.014)
def zc(v):
    s=S[tor][np.abs(S[tor,1]-v)<.012];return (s[:,2].min()+s[:,2].max())/2
# radial placement: from outside the body, straight in toward the spine axis, onto the skin
for i,q in enumerate(Q):
    if q[1]<.875:   # crotch strip: keep its width, come in radially in the side plane
        c=np.array([q[0],.92,zc(.92)]);u=q-c
    else:
        c=np.array([0,q[1],zc(q[1])]);u=q-c;u[1]=0
    u/=np.linalg.norm(u)+1e-9
    for r in np.arange(.24,.0,-.002):
        p=c+u*r;d,j=tree.query(p)
        if d<.006 or (d<.03 and (p-S[tor[j]])@N[tor[j]]<.006):break
    Q[i]=p
def clear(Q,off):
    d,j=tree.query(Q);j=tor[j];s=((Q-S[j])*N[j]).sum(1);return Q+np.clip(off-s,-.05,.02)[:,None]*N[j],j
for k in range(3):
    Q,j=clear(Q,.0058)
    if k<2:   # relax so the straps stay clean
        acc_=np.zeros_like(Q);c=np.zeros(len(Q))
        for a,b in ((0,1),(1,2),(2,0)):
            np.add.at(acc_,F[:,a],Q[F[:,b]]);np.add.at(c,F[:,a],1);np.add.at(acc_,F[:,b],Q[F[:,a]]);np.add.at(c,F[:,b],1)
        Q=np.where(c[:,None]>0,Q*.5+.5*acc_/np.maximum(c,1)[:,None],Q)
d,j=cKDTree(np.c_[S,N*.02]).query(np.c_[Q,N[j]*.02]);nor=N[j]
def add(f,a,dt):
    a=np.ascontiguousarray(np.asarray(a).ravel()).astype(dt);H['wear3'][f]=[len(data),a.size,a.dtype.str[1:]];data.extend(a.tobytes());data.extend(b'\0'*(-a.nbytes%4))
if 'wear3' not in H:
    H['wear3']={}
    assert len(Q)<65536
    aux=g('body','aux',4)[j].copy();aux[:,2]=70;ext=g('body','ext',4)[j].copy();ext[:,1]=100;ext[:,2]=3000;ext[:,3]=-500
    add('pos',np.round(Q*1e4),'<i2');add('nor',np.round(nor*127),'i1');add('idx',F,'<u2');add('uv',np.zeros((len(Q),2)),'<u2');add('aux',aux,'u1');add('mus',g('body','mus',4)[j],'u1');add('ext',ext,'<i2');add('bi',g('body','bi',4)[j],'u1');add('bw',g('body','bw',4)[j],'u1')
    h=json.dumps(H,separators=(',',':')).encode();h+=b' '*(-len(h)%4);open('assets/figure.bin','wb').write(struct.pack('<I',len(h))+h+bytes(data))
print('bikini verts',len(Q),'tris',len(F))
