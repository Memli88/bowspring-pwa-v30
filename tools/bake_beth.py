#!/usr/bin/env python3
"""Retargets "Beth" (patromes, CC-BY-4.0) onto the app skeleton. Bone schematic is copied from the old figure.bin.
Usage: bake_beth.py <beth_dir> <old_figure.bin> <app_dir> <bikini_dir>   (numpy, scipy, Pillow)"""
import json,struct,sys,numpy as np
from scipy.spatial import cKDTree
from scipy.spatial.transform import Rotation as Rot
from PIL import Image
SRC,OLD,APP=sys.argv[1:4]
g=json.load(open(SRC+'/scene.gltf'));raw=open(SRC+'/scene.bin','rb').read()
T={5126:'<f4',5125:'<u4',5123:'<u2',5121:'u1'};NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
def acc(i):
    a=g['accessors'][i];v=g['bufferViews'][a['bufferView']];t=np.dtype(T[a['componentType']]);n=NC[a['type']]
    o=v.get('byteOffset',0)+a.get('byteOffset',0);st=v.get('byteStride',0) or n*t.itemsize
    b=np.frombuffer(raw,np.uint8,(a['count']-1)*st+n*t.itemsize,o)
    return np.lib.stride_tricks.as_strided(b,(a['count'],n*t.itemsize),(st,1)).copy().view(t).reshape(a['count'],n)
sk=g['skins'][0];names=[g['nodes'][j]['name'].replace('CC_Base_','').rsplit('_',1)[0] for j in sk['joints']]
JP={n:p for n,p in zip(names,np.linalg.inv(acc(sk['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1))[:,:3,3])}
parts={}
for n in g['nodes']:
    if 'mesh' not in n: continue
    for p in g['meshes'][n['mesh']]['primitives']:
        a=p['attributes'];P=acc(a['POSITION']).astype(float);w=np.zeros((len(P),len(names)))
        jj=acc(a['JOINTS_0']).astype(int);ww=acc(a['WEIGHTS_0']).astype(float)
        for k in range(4): np.add.at(w,(np.arange(len(P)),jj[:,k]),ww[:,k])
        parts[g['materials'][p['material']]['name']]=dict(P=P,N=acc(a['NORMAL']).astype(float),uv=acc(a['TEXCOORD_0']).astype(float),
          F=acc(p['indices']).reshape(-1,3).astype(int),w=w/w.sum(1,keepdims=True),t=p.get('targets') or [])
# ---- the face is made left/right symmetric
MX=np.array([-1.,1,1])
def mirror_of(P):
    dist,j=cKDTree(P).query(P*MX);return np.where(dist<.008,j,-1)
for n in('Std_Skin_Head','Std_Eyelash','Std_Upper_Teeth','Std_Lower_Teeth'):
    d=parts[n];j=mirror_of(d['P']);ok=j>=0;d['mir']=j
    for k in('P','N'): v=d[k].copy();v[ok]=(d[k][ok]+d[k][j[ok]]*MX)/2;d[k]=v
# ---- old model
ob=open(OLD,'rb').read();hn=struct.unpack_from('<I',ob)[0];H=json.loads(ob[4:4+hn])
def old(n,k):
    off,c,dt=H[n][k];return np.frombuffer(ob,dt,c,4+hn+off)
meta=H['meta'];XB,TOE=meta['xbone'],meta['toe'];NB=meta['nbones']
J=json.load(open(APP+'/tools/bind.json'))
A=np.array;unit=lambda v:v/(np.linalg.norm(v,axis=-1,keepdims=True)+1e-12)
def align(a,b):
    a,b=unit(a),unit(b);v=np.cross(a,b);s=np.linalg.norm(v)
    return np.eye(3) if s<1e-8 else Rot.from_rotvec(v/s*np.arctan2(s,a@b)).as_matrix()
def xf(sa,ta,R,axis=None,k=1.0):
    M=np.eye(3)
    if axis is not None: u=unit(axis);M=M+(k-1)*np.outer(u,u)
    X=np.eye(4);X[:3,:3]=R@M;X[:3,3]=ta-X[:3,:3]@sa;return X
def seg(sa,sb,ta,tb,pre=np.eye(3)):
    R=align(pre@(sb-sa),tb-ta)@pre;return xf(sa,ta,R,sb-sa,np.linalg.norm(tb-ta)/np.linalg.norm(sb-sa)),R
X={}
for n,p in JP.items():
    dy=np.interp(p[1],[.95,1.06,1.19,1.43],[-.017,-.012,-.006,.003]);X[n]=xf(p,p+[0,dy,0],np.eye(3))
def setx(keys,M):
    for k in keys:
        if k in X: X[k]=M
fz=[old('footR',k) for k in ['pos']][0].reshape(-1,3)*1e-4
for S in 'RL':
    j={k:A(v) for k,v in J[S].items()};p=lambda n:JP[S+'_'+n]
    s=lambda *n:[S+'_'+x for x in n]
    setx(s('Clavicle'),seg(p('Clavicle'),p('Upperarm'),j['cl'],j['sh'])[0])
    setx(s('Upperarm','UpperarmTwist01','UpperarmTwist02'),seg(p('Upperarm'),p('Forearm'),j['sh'],j['elbow'])[0])
    Xf,Rf=seg(p('Forearm'),p('Hand'),j['elbow'],j['wrist']);setx(s('Forearm','ElbowShareBone'),Xf)
    Qh=Rot.from_quat(j['qHand']).as_matrix()
    z=unit(p('Mid1')-p('Hand'));x=p('Index1')-p('Pinky1');x=unit(x-z*(x@z));y=np.cross(z,x)
    if y[1]<0: y=-y
    Fs=np.stack([x,y,z],1);mx=A([1 if S=='R' else -1,1,1])
    ft=np.stack([Qh[:,0]*mx[0],Qh[:,1],Qh[:,2]],1);Rh=ft@Fs.T
    U,_,Vt=np.linalg.svd(Rh);Rh=U@Vt
    W=lambda l:j['wrist']+Qh@(A(l)*mx)
    ch=J['hand']['joints']
    setx(s('Hand'),xf(p('Hand'),j['wrist'],Rh,p('Mid1')-p('Hand'),np.linalg.norm(W(ch[1][1])-j['wrist'])/np.linalg.norm(p('Mid1')-p('Hand'))))
    ax=unit(j['wrist']-j['elbow']);q=Rot.from_matrix(Rh@Rf.T).as_quat();ang=2*np.arctan2(q[:3]@ax,q[3]);ang=(ang+np.pi)%(2*np.pi)-np.pi
    for n,k in (('ForearmTwist01',.4),('ForearmTwist02',.75)):
        M=seg(p('Forearm'),p('Hand'),j['elbow'],j['wrist'])[0];R=Rot.from_rotvec(ax*ang*k).as_matrix()
        C=np.eye(4);C[:3,:3]=R;C[:3,3]=j['elbow']-R@j['elbow'];setx(s(n),C@M)
    for f,nm in enumerate(['Index','Mid','Ring','Pinky','Thumb']):
        src=[p(nm+str(i)) for i in (1,2,3)];src.append(src[2]+(src[2]-src[1])*.95)
        tgt=[W(c) for c in ch[f]][(1 if f<4 else 0):]
        for i in range(3): setx(s(nm+str(i+1)),seg(src[i],src[i+1],tgt[i],tgt[i+1],Rh)[0])
    setx(s('Thigh','ThighTwist01','ThighTwist02'),seg(p('Thigh'),p('Calf'),j['hip'],j['knee'])[0])
    setx(s('Calf','CalfTwist01','CalfTwist02','KneeShareBone'),seg(p('Calf'),p('Foot'),j['knee'],j['ankle'])[0])
    Qf=Rot.from_quat(j['qFoot']).as_matrix()
    d=p('ToeBase')-p('Foot');yaw=np.arctan2(d[0],d[2]);Ry=Rot.from_euler('y',-yaw).as_matrix()
    leg=parts['Std_Skin_Leg']['P'];leg=(leg[(leg[:,0]*p('Foot')[0]>0)&(leg[:,1]<.13)]-p('Foot'))@Ry.T
    old_y,old_z=fz[:,1].min(),fz[:,2].max()-fz[:,2].min()
    Sc=np.diag([1,old_y/leg[:,1].min(),old_z/(leg[:,2].max()-leg[:,2].min())])
    M=np.eye(4);M[:3,:3]=Qf@Sc@Ry;M[:3,3]=j['ankle']-M[:3,:3]@p('Foot')
    setx([n for n in names if n.startswith(S+'_') and ('Toe' in n or n.endswith('_Foot'))],M)
XM=np.stack([X[n] for n in names])
def bone(n):
    S=n[0] if n[:2] in('R_','L_') else None;b=n[2:] if S else n
    B=['pelvis','s0','s1','s2','s3','neck','head','clavR','clavL','uaR','faR','twR','uaL','faL','twL','thR','snR','ftR','thL','snL','ftL','handR','handL','hipR','hipL','kneeR','kneeL','elbR','elbL','shoR','shoL']
    if S:
        if b.startswith('Clav'): return B.index('clav'+S)
        if b.startswith('Upperarm'): return B.index('ua'+S)
        if b.startswith('Forearm') or b.startswith('Elbow'): return B.index('fa'+S)
        if b=='Hand': return B.index('hand'+S)
        for f,nm in enumerate(['Index','Mid','Ring','Pinky','Thumb']):
            if b.startswith(nm) and b[-1] in '123' and 'Toe' not in b: return XB[S]+f*4+int(b[-1])-(1 if f==4 else 0)
        if 'Toe' in b: return B.index('ft'+S) if 'Share' in b else TOE[S]
        if b.startswith('Thigh'): return B.index('th'+S)
        if b.startswith('Calf') or b.startswith('Knee'): return B.index('sn'+S)
        if b=='Foot': return B.index('ft'+S)
        if b=='Eye': return 6
    if any(k in n for k in('Head','Facial','Jaw','Tongue','Teeth','Eye')): return 6
    return -1   # trunk: weighted by height
BM=A([bone(n) for n in names]);Bi={n:i for i,n in enumerate(['pelvis','s0','s1','s2','s3','neck','head'])}
def weights(P,w):
    W=np.zeros((len(P),NB))
    for i,b in enumerate(BM):
        if b>=0: W[:,b]+=w[:,i]
    ax=w[:,BM<0].sum(1);hs=A([.93,1.035,1.135,1.24,1.35,1.455,1.525])
    for k in range(7): W[:,k]+=ax*np.interp(P[:,1],hs,np.eye(7)[k])
    for S,i in (('R',0),('L',1)):
        e,wr=A(J[S]['elbow']),A(J[S]['wrist']);t=np.clip(((P-e)@(wr-e)/((wr-e)@(wr-e))-.15)/.7,0,1)
        fa,tw=(10,11) if S=='R' else (13,14);m=W[:,fa].copy();W[:,fa]=m*(1-t);W[:,tw]+=m*t
        for half,a,b,k in((23+i,0,15+3*i,.8),(25+i,15+3*i,16+3*i,.9),(27+i,9+3*i,10+3*i,.9),(29+i,7+i,9+3*i,.7)):
            m=np.minimum(W[:,a],W[:,b])*k;W[:,a]-=m;W[:,b]-=m;W[:,half]+=2*m
    return W
def top4(W):
    i=np.argsort(-W,1)[:,:4]
    if i.shape[1]<4: i=np.pad(i,((0,0),(0,4-i.shape[1])))
    w=np.take_along_axis(W,np.minimum(i,W.shape[1]-1),1);w[:,W.shape[1]:]=0 if W.shape[1]<4 else w[:,W.shape[1]:]
    w=w/w.sum(1,keepdims=True);b=np.round(w*255).astype(int);b[:,0]+=255-b.sum(1);return i,b
for d in parts.values():
    M=np.einsum('vj,jab->vab',d['w'],XM)
    d['Q']=np.einsum('vab,vb->va',M[:,:3,:3],d['P'])+M[:,:3,3];d['QN']=unit(np.einsum('vab,vb->va',M[:,:3,:3],d['N']));d['M']=M
# ---- texture atlas (app v = 0 is the bottom)
tx=lambda n,e:Image.open(f'{SRC}/textures/{n}_baseColor.{e}')
AT=4096;atlas=Image.new('RGB',(AT,AT),(218,170,152))
lay=[('Std_Skin_Head','jpeg',0,0,2048),('Std_Skin_Body','jpeg',2048,0,2048),('Std_Skin_Arm','jpeg',0,2048,2048),('Std_Skin_Leg','jpeg',2048,2048,1024),
 ('Std_Nails','jpeg',3072,2048,1024),('Std_Upper_Teeth','jpeg',3072,3072,512),('Std_Lower_Teeth','jpeg',3584,3072,512),('Std_Tongue','jpeg',3072,3584,512)]
for n,e,x,y,s in lay: atlas.paste(tx(n,e).convert('RGB').resize((s,s),Image.LANCZOS),(x,y))
img=np.array(atlas)
def frac(u): return np.clip(u if (u.min()>-.001 and u.max()<1.001) else u%1,0,1)
for n,e,x,y,s in lay: d=parts[n];d['a']=(A([x,y])+frac(d['uv'])*s)/AT
# ---- bikini ("Bikini" by danigamer495channel, CC-BY-4.0) fitted onto the retargeted body
BK=sys.argv[4]
bg=json.load(open(BK+'/scene.gltf'));braw=open(BK+'/scene.bin','rb').read()
def bacc(i):
    a=bg['accessors'][i];v=bg['bufferViews'][a['bufferView']];t=np.dtype({5126:'<f4',5125:'<u4',5123:'<u2',5121:'u1'}[a['componentType']]);n={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[a['type']]
    o=v.get('byteOffset',0)+a.get('byteOffset',0);st=v.get('byteStride',0) or n*t.itemsize
    b=np.frombuffer(braw,np.uint8,(a['count']-1)*st+n*t.itemsize,o)
    return np.lib.stride_tricks.as_strided(b,(a['count'],n*t.itemsize),(st,1)).copy().view(t).reshape(a['count'],n)
def blocal(n):
    if 'matrix' in n: return np.array(n['matrix']).reshape(4,4).T
    return np.eye(4)
bpar={c:i for i,n in enumerate(bg['nodes']) for c in n.get('children',[])}
def bworld(i): return (bworld(bpar[i])@blocal(bg['nodes'][i])) if i in bpar else blocal(bg['nodes'][i])
pieces=[]
for i,n in enumerate(bg['nodes']):
    if 'mesh' in n:
        for p in bg['meshes'][n['mesh']]['primitives']:
            M=bworld(i);P=bacc(p['attributes']['POSITION']).astype(float)
            pieces.append((P@M[:3,:3].T+M[:3,3],bacc(p['indices']).reshape(-1,3).astype(int)))

# the old underwear is gone; the skin texture is retouched to be featureless at the chest
yy,xx=np.mgrid[0:AT,0:AT]
for u,v in((.395,.74),(.601,.74)):
    cx,cy=int(2048+u*2048),int(v*2048);R=95
    y0,y1,x0,x1=cy-R,cy+R,cx-R,cx+R
    d2=np.hypot(xx[y0:y1,x0:x1]-cx,yy[y0:y1,x0:x1]-cy);ring=img[y0:y1,x0:x1][(d2>R*.82)&(d2<R)]
    m=np.clip((R*.82-d2)/(R*.3),0,1)[...,None]
    img[y0:y1,x0:x1]=(img[y0:y1,x0:x1]*(1-m)+np.median(ring,0)*m).astype(np.uint8)
Image.fromarray(img).save(APP+'/assets/skin.jpg',quality=88)
# flatten the chest tips so the figure is smooth under the cups
_d=parts['Std_Skin_Body'];_Q,_F=_d['Q'],_d['F']
_u,_w=np.unique(np.round(_Q*1e5).astype(np.int64),axis=0,return_inverse=True);_w=_w.ravel()
_V=np.zeros((len(_u),3));_V[_w]=_Q
_E=_w[np.r_[_F[:,[0,1]],_F[:,[1,2]],_F[:,[2,0]]]];_E=np.r_[_E,_E[:,::-1]];_dg=np.maximum(np.bincount(_E[:,0],minlength=len(_V)),1)[:,None]
_m=np.zeros((len(_V),1))
for sg in(1,-1):
    c=_V[(_V[:,0]*sg>.035)&(_V[:,0]*sg<.15)&(_V[:,1]>1.17)&(_V[:,1]<1.36)];c=c[c[:,2].argmax()]
    _m=np.maximum(_m,np.clip((.046-np.linalg.norm(_V-c,axis=1))/.018,0,1)[:,None])
for _ in range(400):
    s_=np.zeros_like(_V);np.add.at(s_,_E[:,0],_V[_E[:,1]]);_V=_V+_m*.6*(s_/_dg-_V)
_d['Q']=_V[_w]
_T=_w[_F];_fn=np.cross(_V[_T[:,1]]-_V[_T[:,0]],_V[_T[:,2]]-_V[_T[:,0]]);_vn=np.zeros_like(_V)
for _k in range(3): np.add.at(_vn,_T[:,_k],_fn)
_b=np.clip(_m*3,0,1)[_w];_d['QN']=unit(_d['QN']*(1-_b)+unit(_vn)[_w]*_b)
SP,SN,SW=[],[],[]
g8=np.array([(i,j,8-i-j) for i in range(9) for j in range(9-i)])/8
for n in('Std_Skin_Body','Std_Skin_Leg'):
    d=parts[n]
    for k,L in(('Q',SP),('QN',SN),('w',SW)): L.append(np.einsum('sc,fcx->fsx',g8,d[k][d['F']].astype(np.float32)).reshape(-1,d[k].shape[1]))
SP,SN,SW=np.concatenate(SP),unit(np.concatenate(SN)),np.concatenate(SW);tree=cKDTree(SP)
def subdivide(P,F):
    E=np.sort(F[:,[0,1,1,2,2,0]].reshape(-1,2),1);u,inv=np.unique(E,axis=0,return_inverse=True);m=len(P)+inv.reshape(-1,3)
    a,b,c=F.T;x,y,z=m.T
    return np.r_[P,P[u].mean(1)],np.r_[np.c_[a,x,z],np.c_[x,b,y],np.c_[z,y,c],np.c_[x,y,z]]
def apex(P):
    s=P[(P[:,0]>.035)];return s[s[:,2].argmax()]
body=parts['Std_Skin_Body']['Q'];ba=apex(body[(body[:,1]>1.17)&(body[:,1]<1.36)&(body[:,0]<.15)])
for idx,(P,F) in enumerate(pieces):
    lo,hi=P.min(0),P.max(0);raw_=P.copy()
    if idx==0:   # top: cup apex on the chest apex, strings round neck and back
        a=apex(P);zb=lo[2]+.015
        Q=np.c_[P[:,0]*abs(ba[0]/a[0]),ba[1]+.017+(P[:,1]-a[1])*1.14,ba[2]+.008+(P[:,2]-a[2])*(ba[2]+.11)/(a[2]-zb)]
        free=(np.abs(Q[:,0])<.035)&(Q[:,2]>.05)&(Q[:,1]<ba[1])
    else:        # bottom: crotch to hip line, side ties left hanging
        cr=body[(np.abs(body[:,0])<.02)&(body[:,1]<1.0),1].min();cr=min(cr,.84)
        mid=(lo[2]+hi[2])/2
        Q=np.c_[P[:,0]*1.34,cr-.004+(P[:,1]-lo[1])/(-.115-lo[1])*(.975-cr),-.037+(P[:,2]-mid)*1.18]
        free=(np.abs(P[:,0])>.112)&(P[:,1]<-.135)
    Q,F=subdivide(Q,F);free=np.r_[free,np.zeros(len(Q)-len(free),bool)]
    fr=subdivide(free.astype(float)[:len(P),None],pieces[idx][1])[0][:,0]>.5
    dist,i=tree.query(Q);n=SN[i];d=((Q-SP[i])*n).sum(1)
    want=np.clip(d,.004,.009);want[fr]=np.maximum(d[fr],.004)
    delta=(want-d)[:,None]*n
    E=np.r_[F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]];E=np.r_[E,E[:,::-1]]
    deg=np.bincount(E[:,0],minlength=len(Q))[:,None]
    for _ in range(4):
        acc_=np.zeros_like(Q);np.add.at(acc_,E[:,0],delta[E[:,1]]);delta=.5*delta+.5*acc_/np.maximum(deg,1)
    Q=Q+delta;i=tree.query(Q)[1];d=((Q-SP[i])*SN[i]).sum(1);Q=Q+np.maximum(.0035-d,0)[:,None]*SN[i]
    nv=len(Q);uv=np.tile([(2048+512)/AT,(3072+512)/AT],(nv,1))
    parts['Bikini%d'%idx]=dict(P=Q,Q=Q,QN=SN[i].astype(float),a=uv,w=SW[i].astype(float),F=F,M=np.repeat(np.eye(4)[None],nv,0),t=[])
    print('bikini',idx,nv,len(F))
bk_=[parts.pop('Bikini%d'%i) for i in(0,1)];n0=len(bk_[0]['Q'])
wears=[dict(Q=np.r_[bk_[0]['Q'],bk_[1]['Q']],N=np.r_[bk_[0]['QN'],bk_[1]['QN']],F=np.r_[bk_[0]['F'],bk_[1]['F']+n0],a=np.r_[bk_[0]['a'],bk_[1]['a']],w=np.r_[bk_[0]['w'],bk_[1]['w']],ctype=1000)]
# ---- sports set ("Female Lingerie Sports Outfit" by pranav753g, CC-BY-4.0): wrapped like taut fabric
from scipy.spatial import ConvexHull
SP_=sys.argv[5];sg_=json.load(open(SP_+'/scene.gltf'));sraw=open(SP_+'/scene.bin','rb').read()
def sacc(i):
    a=sg_['accessors'][i];v=sg_['bufferViews'][a['bufferView']];t=np.dtype(T[a['componentType']]);n=NC[a['type']]
    o=v.get('byteOffset',0)+a.get('byteOffset',0);st=v.get('byteStride',0) or n*t.itemsize
    b=np.frombuffer(sraw,np.uint8,(a['count']-1)*st+n*t.itemsize,o)
    return np.lib.stride_tricks.as_strided(b,(a['count'],n*t.itemsize),(st,1)).copy().view(t).reshape(a['count'],n)
par={c:i for i,n in enumerate(sg_['nodes']) for c in n.get('children',[])}
def world(i):
    M=A(sg_['nodes'][i].get('matrix',np.eye(4).ravel())).reshape(4,4).T
    return world(par[i])@M if i in par else M
P,F,U=[],[],[];base_=0
for i,n in enumerate(sg_['nodes']):
    if 'mesh' in n:
        for p in sg_['meshes'][n['mesh']]['primitives']:
            M=world(i);v=sacc(p['attributes']['POSITION']).astype(float)
            P.append(v@M[:3,:3].T+M[:3,3]);U.append(sacc(p['attributes']['TEXCOORD_0']));F.append(sacc(p['indices']).reshape(-1,3).astype(int)+base_);base_+=len(v)
P,F,U=np.concatenate(P),np.concatenate(F),frac(np.concatenate(U).astype(float))
stex=Image.open(SP_+'/textures/Scene_-_Root_baseColor.jpeg').convert('RGB').resize((1024,1024))
img[3072:4096,2048:3072]=np.array(stex);Image.fromarray(img).save(APP+'/assets/skin.jpg',quality=88)
mid=(P.min(0)+P.max(0))/2;split=mid[1]-.01;top=P[:,1]>split
rgb=np.array(stex)[(U[:,1]*1023).astype(int),(U[:,0]*1023).astype(int)].astype(int)
off=.0065+.0014*(rgb[:,1]-rgb[:,0]>40)+.0006*(rgb[:,0]>30)
Q=np.zeros_like(P)
for m,y0,y1,w,d,zc in((top,1.19,1.425,.30,.255,.0),(~top,.775,1.02,.35,.235,-.035)):
    lo,hi=P[m].min(0),P[m].max(0);c=(lo+hi)/2
    Q[m]=np.c_[(P[m,0]-c[0])*w/(hi[0]-lo[0]),y0+(P[m,1]-lo[1])*(y1-y0)/(hi[1]-lo[1]),zc+(P[m,2]-c[2])*d/(hi[2]-lo[2])]
crotch=SP[(np.abs(SP[:,0])<.012)&(SP[:,1]<1.0),1].min()
torso=SP[np.abs(SP[:,0])<.19];cache={}
def hull(k,side):
    if (k,side) not in cache:
        s=torso[np.abs(torso[:,1]-k*.006)<.008]
        if side: s=s[s[:,0]*side>0]
        h=ConvexHull(s[:,[0,2]]);cache[k,side]=(s[:,[0,2]][h.vertices].mean(0),h.equations)
    return cache[k,side]
wrap=Q[:,1]<1.325
for v in np.where(wrap)[0]:
    y=Q[v,1];side=0 if y>crotch+.012 else (1 if Q[v,0]>0 else -1)
    c,eq=hull(int(round(y/.006)),side);u=unit(Q[v,[0,2]]-c)
    den=eq[:,:2]@u;t=-(eq[:,:2]@c+eq[:,2])[den>1e-9]/den[den>1e-9]
    Q[v,[0,2]]=c+u*(t.min()+off[v])
dist,i=tree.query(Q);d=((Q-SP[i])*SN[i]).sum(1)
Q=np.where((~wrap)[:,None],Q+(off-d)[:,None]*SN[i],Q)
i=tree.query(Q)[1];d=((Q-SP[i])*SN[i]).sum(1);Q=Q+np.maximum(.0045-d,0)[:,None]*SN[i]
a_=(A([2048,3072])+U*1024)/AT
wears.append(dict(Q=Q,N=SN[i].astype(float),F=F,a=a_,w=SW[i].astype(float),ctype=2000))
print('sport',len(Q),len(F))
# ---- garments cut straight from the body surface, so they can never gap or poke through
def midsub(a,F):
    P=a;E=np.sort(F[:,[0,1,1,2,2,0]].reshape(-1,2),1);u,inv=np.unique(E,axis=0,return_inverse=True);m=len(P)+inv.reshape(-1,3)
    x,y,z=F.T;p,q,r=m.T
    return np.r_[P,P[u].mean(1)],np.r_[np.c_[x,p,r],np.c_[p,y,q],np.c_[r,q,z],np.c_[p,q,r]]
base_list=[]
for n,levels in(('Std_Skin_Body',2),('Std_Skin_Leg',1)):
    d=parts[n];att=np.c_[d['Q'],d['QN'],weights(d['Q'],d['w'])];F=d['F']
    q=d['Q'][F];F=F[((q[:,:,1]>.08)&(q[:,:,1]<1.47)&(np.abs(q[:,:,0])<.24)).any(1)]
    for _ in range(levels): att,F=midsub(att,F)
    base_list.append(att[F])
TRI=np.concatenate(base_list)     # (tris, 3 corners, xyz+normal+weights)
def cut(field):
    v=field(TRI[:,:,:3].reshape(-1,3)).reshape(-1,3);out=[TRI[(v>=0).all(1)]]
    mix=np.where((v>=0).any(1)&(v<0).any(1))[0];ex=[]
    for t in mix:
        poly=[]
        for i in range(3):
            a,b,fa,fb=TRI[t,i],TRI[t,(i+1)%3],v[t,i],v[t,(i+1)%3]
            if fa>=0: poly.append(a)
            if (fa>=0)!=(fb>=0): poly.append(a+(b-a)*fa/(fa-fb))
        ex+=[[poly[0],poly[i],poly[i+1]] for i in range(1,len(poly)-1)]
    if ex: out.append(np.array(ex))
    return np.concatenate(out)
SW_={'green':(34,158,46),'black':(24,24,26),'band':(40,40,44),'wine':(152,36,66),'wine2':(122,26,50)}
for k_,c in enumerate(SW_.values()): img[3072+930:3072+990,2048+40+k_*80:2048+100+k_*80]=c
def garment(layers):
    P,N,W_,UV=[],[],[],[]
    for field,colour,off in layers:
        t=cut(field).reshape(-1,TRI.shape[2]);n=unit(t[:,3:6]);i=list(SW_).index(colour)
        P.append(t[:,:3]+n*off);N.append(n);W_.append(t[:,6:]);UV.append(np.tile([(2048+70+i*80)/AT,(3072+960)/AT],(len(t),1)))
    P,N,W_,UV=map(np.concatenate,(P,N,W_,UV))
    _,first,inv=np.unique(np.c_[np.round(P*2e4),np.round(UV*1e4)].astype(np.int64),axis=0,return_index=True,return_inverse=True)
    F=inv.reshape(-1,3);F=F[(F[:,0]!=F[:,1])&(F[:,1]!=F[:,2])&(F[:,2]!=F[:,0])]
    return dict(Q=P[first],N=N[first],F=F,a=UV[first],W=W_[first],ctype=2000)
box=lambda p,lo,hi,xm=.215:np.minimum(np.minimum(p[:,1]-lo,hi-p[:,1]),xm-np.abs(p[:,0]))
def waist(p,h): return h-np.where(p[:,2]<-.02,.028*np.clip(1-np.abs(p[:,0])/.1,0,1),0)
# sport shorts
short=lambda p:box(p,.775,waist(p,1.005))
stripe=lambda zc:lambda p:np.minimum.reduce([short(p),np.abs(p[:,0])-.12,.0065-np.abs(p[:,2]-zc)])
shorts=garment([(short,'black',.004),(lambda p:box(p,.775,.791),'green',.0052),(lambda p:box(p,waist(p,1.005)-.035,waist(p,1.005)),'band',.0052),
    (stripe(-.018),'green',.0056),(stripe(-.050),'green',.0056)])
# burgundy set: leggings, waistband, seam, bra with crossed back straps
legg=lambda p:box(p,.115,waist(p,1.035))
surf=cKDTree(TRI[:,:,:3].reshape(-1,3))
def strap(pts,r=.0048):
    pts=np.array(pts,float);line=np.concatenate([a+(b-a)*np.linspace(0,1,60)[:,None] for a,b in zip(pts[:-1],pts[1:])])
    line=surf.data[surf.query(line)[1]]
    for _ in range(12): line[1:-1]=(line[:-2]+line[1:-1]*2+line[2:])/4
    t=cKDTree(line)
    return lambda p:r-t.query(p)[0]
def bra(p):
    x,y,z=np.abs(p[:,0]),p[:,1],p[:,2]
    top=1.298+np.clip(x-.015,0,.06)*.75-np.clip(x-.105,0,.05)*1.2
    front=np.minimum.reduce([y-1.192,top-y,z-.0,.152-x]);band=np.minimum.reduce([y-1.192,1.214-y,.17-x])
    return np.maximum(front,band)
layers=[(legg,'wine',.004),(lambda p:box(p,waist(p,1.035)-.048,waist(p,1.035)),'wine2',.0052),
    (lambda p:box(p,.115,.135),'wine2',.0052),(lambda p:np.minimum.reduce([legg(p),.0022-np.abs(p[:,0]),-p[:,2]]),'wine2',.0056),
    (bra,'wine',.0045),(lambda p:box(p,1.192,1.208,.17),'wine2',.0056)]
for s_ in(1,-1):
    layers.append((lambda p,w=.0046,s_=s_:np.minimum.reduce([w-np.abs(p[:,0]-s_*(.07+(p[:,1]-1.30)*.17)),p[:,1]-1.29,1.428-p[:,1],p[:,2]]),'wine',.006))
    layers.append((strap([[s_*.092,1.42,.03],[s_*.09,1.43,-.02],[s_*.07,1.38,-.10],[-s_*.04,1.28,-.12],[-s_*.13,1.215,-.07]]),'wine',.006))
    layers.append((strap([[s_*.15,1.255,.02],[s_*.10,1.245,-.10],[-s_*.02,1.215,-.11],[-s_*.10,1.20,-.09]]),'wine',.0062))
burg=garment(layers)
# sport set: the crop top is cut from the body too (black, green band, crossed green straps)
def crop(p):
    x,y,z=np.abs(p[:,0]),p[:,1],p[:,2]
    front=np.minimum.reduce([y-1.175,1.312+np.clip(x-.015,0,.06)*.6-np.clip(x-.105,0,.05)-y,z,.158-x])
    return np.maximum(front,np.minimum.reduce([y-1.175,1.25-y,.17-x]))
tl=[(crop,'black',.0045),(lambda p:box(p,1.175,1.197,.17),'green',.0058)]
for s_ in(1,-1):
    tl.append((lambda p,w=.0065,s_=s_:np.minimum.reduce([w-np.abs(p[:,0]-s_*(.07+(p[:,1]-1.30)*.17)),p[:,1]-1.29,1.428-p[:,1],p[:,2]]),'green',.0062))
    tl.append((strap([[s_*.092,1.42,.03],[s_*.09,1.43,-.02],[s_*.07,1.38,-.10],[-s_*.05,1.29,-.12],[-s_*.11,1.245,-.09]],.0075),'green',.0062))
top_=garment(tl);n0=len(top_['Q'])
sport={k:np.r_[top_[k],shorts[k]] for k in('Q','N','a','W')};sport.update(F=np.r_[top_['F'],shorts['F']+n0],ctype=2000)
wears[0]['W']=weights(wears[0]['Q'],wears[0]['w'])
wears=[sport,wears[0],burg]
Image.fromarray(img).save(APP+'/assets/skin.jpg',quality=90)
for d in wears: print('wear',len(d['Q']),len(d['F']))

# ---- expressions: pick the matching shape keys
head,lash=parts['Std_Skin_Head'],parts['Std_Eyelash']
eyec=[parts['Std_Eye_'+s]['P'].mean(0) for s in 'RL']
def dl(d,k): return acc(d['t'][k]['POSITION']).astype(float)
def sym(d,k):
    D=dl(d,k);j=d['mir'];ok=j>=0;R=D.copy();R[ok]=(D[ok]+D[j[ok]]*MX)/2;return R
def near(c,r): return np.linalg.norm(head['P']-c,axis=1)<r
my=(parts['Std_Upper_Teeth']['P'][:,1].min()+parts['Std_Lower_Teeth']['P'][:,1].max())/2;mz=head['P'][near([0,my,.08],.03),2].max()
corn=[near([s*.024,my,mz-.012],.013) for s in(-1,1)];brow=[near(e+[0,.022,.022],.014) for e in eyec]
sm,fr=[],[]
for k in range(len(head['t'])):
    h=sym(head,k);pen=np.linalg.norm(h,axis=1).mean()
    sm.append(min((h[m,1]+.8*sg*h[m,0]).mean() for m,sg in zip(corn,(-1,1)))-2*pen)
    fr.append(-max(h[m,1].mean() for m in brow)-pen)
pick={'blink':31,'smile':int(np.argmax(sm)),'frown':int(np.argmax(fr))};print('shape keys',pick)
# eyelids follow their own lashes when they close (the skin has no blink shape of its own)
LD=sym(lash,31);mv=np.linalg.norm(LD,axis=1)>.0015;dist,j=cKDTree(lash['P'][mv]).query(head['P'])
lid=LD[mv][j]*np.clip((.011-dist)/.0075,0,1)[:,None]
def morph(n,e):
    d=parts[n]
    if n=='Std_Skin_Head': return lid if e=='blink' else sym(d,pick[e])
    if n=='Std_Eyelash': return sym(d,pick[e])
    return np.zeros((len(d['P']),3))
# ---- assemble
out={};blobs=[];off=0
def add(n,k,a,dt):
    global off
    a=np.ascontiguousarray(np.asarray(a).ravel().astype(dt));r=a.tobytes();pad=-len(r)%4
    out.setdefault(n,{})[k]=[off,a.size,a.dtype.str[1:]];blobs.append(r+b'\0'*pad);off+=len(r)+pad
def geo(n,P,N,F):
    assert len(P)<65536;add(n,'pos',np.round(P*1e4),'<i2');add(n,'nor',np.round(np.clip(N,-1,1)*127),'i1');add(n,'idx',F,'<u2')
order=[x[0] for x in lay];base=0;cat={k:[] for k in('Q','QN','a','w','F','mz','d_blink','d_smile','d_frown','teeth')}
for n in order:
    d=parts[n];nv=len(d['P'])
    Q=d['Q'];cat.setdefault('cloth',[]).append(np.full(nv,n.startswith('Bikini')))
    cat['Q'].append(Q);cat['QN'].append(d['QN']);cat['a'].append(d['a']);cat['w'].append(d['w']);cat['F'].append(d['F']+base);base+=nv
    cat['teeth'].append(np.full(nv,'Teeth' in n or 'Tongue' in n))
    for e,k in pick.items():
        dd=morph(n,e);cat['d_'+e].append(np.einsum('vab,vb->va',d['M'][:,:3,:3],dd))
C={k:np.concatenate(v) for k,v in cat.items() if v};Q,N,F=C['Q'],C['QN'],C['F']
moving=np.zeros(len(Q),bool)
for e in pick: moving|=np.linalg.norm(C['d_'+e],axis=1)>6e-5
o=np.argsort(~moving,kind='stable');inv=np.argsort(o);F=inv[F]
for k in C:
    if k!='F': C[k]=C[k][o]
Q,N=C['Q'],C['QN'];W=weights(Q,C['w']);bi,bw=top4(W)
oP=old('body','pos').reshape(-1,3)*1e-4;oN=old('body','nor').reshape(-1,3)/127
nn=cKDTree(np.c_[oP,oN*.02]).query(np.c_[Q,N*.02])[1]
aux=old('body','aux').reshape(-1,4)[nn].copy();mus=old('body','mus').reshape(-1,4)[nn].copy();ext=old('body','ext').reshape(-1,4)[nn].copy()
th=C['teeth'];aux[th]=[120,0,90,0];mus[th]=0;ext[:,1]=-500;ext[:,2]=0;ext[:,3]=-500;cl=C['cloth'];ext[cl,1]=100;ext[cl,2]=1000;aux[cl,2]=40
up=np.c_[C['a'][:,0],1-C['a'][:,1]]
geo('body',Q,N,F);add('body','uv',np.round(up*65535),'<u2')
for k,a,dt in(('aux',aux,'u1'),('mus',mus,'u1'),('ext',ext,'<i2'),('bi',bi,'u1'),('bw',bw,'u1')): add('body',k,a,dt)
for e in pick:
    d=C['d_'+e];ids=np.where(np.linalg.norm(d,axis=1)>6e-5)[0]
    add('m_'+e,'i',ids,'<u2');add('m_'+e,'p',np.round(d[ids]*1e5),'<i2');add('m_'+e,'n',np.zeros((len(ids),3)),'i1')
for n_,d in enumerate(wears):
    q,qn=d['Q'],d['N'];k='wear%d'%n_;near_=cKDTree(np.c_[oP,oN*.02]).query(np.c_[q,qn*.02])[1]
    ax=old('body','aux').reshape(-1,4)[near_].copy();ex=old('body','ext').reshape(-1,4)[near_].copy();ax[:,2]=40
    ex[:,1]=100;ex[:,2]=d['ctype'];ex[:,3]=-500
    geo(k,q,qn,d['F']);add(k,'uv',np.round(np.c_[d['a'][:,0],1-d['a'][:,1]]*65535),'<u2')
    wi,ww_=top4(d['W'])
    for key_,arr,dt in(('aux',ax,'u1'),('mus',old('body','mus').reshape(-1,4)[near_],'u1'),('ext',ex,'<i2'),('bi',wi,'u1'),('bw',ww_,'u1')): add(k,key_,arr,dt)
col=img[np.clip((C['a'][:,1]*AT).astype(int),0,AT-1),np.clip((C['a'][:,0]*AT).astype(int),0,AT-1)]/255
for S in 'RL':
    j={k:A(v) for k,v in J[S].items()}
    for kind in('hand','foot'):
        M=Rot.from_quat(j['qHand' if kind=='hand' else 'qFoot']).as_matrix();h=21 if S=='R' else 22;a=1 if S=='R' else 2
        if kind=='hand':
            el,wr=j['elbow'],j['wrist'];u=unit(wr-el);wsum=W[:,h]+W[:,10 if S=='R' else 13]+W[:,11 if S=='R' else 14]+W[:,XB[S]:XB[S]+19].sum(1)
            sel=(wsum>.5)&((Q-wr)@u>-.042)&(np.linalg.norm(Q-wr,axis=1)<.24);org=wr
        else:
            org=j['ankle'];ft=17 if S=='R' else 20;wsum=W[:,ft]+W[:,ft-1]+W[:,TOE[S]]
            sel=(wsum>.5)&(((Q-org)@M)[:,1]<.032)&(np.linalg.norm(Q-org,axis=1)<.28)
        ids=np.where(sel)[0];r=-np.ones(len(Q),int);r[ids]=np.arange(len(ids));f=r[F[sel[F].all(1)]]
        lp=(Q[ids]-org)@M;ln=N[ids]@M
        if S=='L': lp[:,0]*=-1;ln[:,0]*=-1;f=f[:,[0,2,1]]
        if kind=='hand': V=np.zeros((len(ids),20));V[:,1:]=W[ids][:,XB[S]:XB[S]+19];V[:,0]=1-V[:,1:].sum(1)
        else: V=np.zeros((len(ids),4));V[:,1]=W[ids,TOE[S]];V[:,0]=1-V[:,1]
        b,w=top4(np.maximum(V,0));n=kind+S;geo(n,lp,ln,f);add(n,'col',np.round(col[ids]*255),'u1');add(n,'bi',b,'u1');add(n,'bw',w,'u1');add(n,'map',ids,'<u2')
        print(n,len(ids))
def uvapp(u): u=frac(u);return np.round(np.c_[u[:,0],1-u[:,1]]*65535)
E=[parts['Std_Eye_R'],parts['Std_Eye_L']]
ep=np.concatenate([d['Q'] for d in E]);geo('eyes',ep,np.concatenate([d['QN'] for d in E]),np.concatenate([E[0]['F'],E[1]['F']+len(E[0]['P'])]))
add('eyes','uv',uvapp(np.concatenate([d['uv'] for d in E])),'<u2')
cy=np.mean([d['Q'][:,1].mean() for d in E]);ao=1-.4*np.clip((ep[:,1]-cy-.001)/.006,0,1)
add('eyes','aux',np.round(np.c_[ao,ao*0,ao*0+1,ao*0]*255),'u1')
tx('Std_Eye_L','jpeg').convert('RGB').resize((512,512)).save(APP+'/assets/eye.jpg',quality=92)
for key,n,fn in(('lash','Std_Eyelash','lash'),('cap','Scalp_Transparency','scalp'),('cards','Hair_Transparency','hair')):
    d=parts[n];geo(key,d['Q'],d['QN'],d['F']);add(key,'uv',uvapp(d['uv']),'<u2')
    if key!='lash':
        down=A([0,-1,0.]);t=unit(down-d['QN']*(d['QN']@down)[:,None]);add(key,'tan',np.round(t*127),'i1')
    else: add(key,'shut',np.round((d['Q']+np.einsum('vab,vb->va',d['M'][:,:3,:3],morph(n,'blink')))*1e4),'<i2')
    im=tx(n,'png').convert('RGBA').resize((1024,1024),Image.LANCZOS);im.save(f'{APP}/assets/{fn}.png',optimize=True);print(fn,'alpha',im.getextrema()[3])
for n in('handB','footB','skel'):   # the skeleton is kept byte for byte
    for k in H[n]: add(n,k,old(n,k),'<'+H[n][k][2] if H[n][k][2] not in('u1','i1') else H[n][k][2])
out['meta']={'nbones':NB,'xbone':XB,'toe':TOE,'morphs':list(pick),'nmorph':int(moving.sum()),'skull':meta['skull']}
hd=json.dumps(out,separators=(',',':')).encode();hd+=b' '*(-len(hd)%4)
open(APP+'/assets/figure.bin','wb').write(struct.pack('<I',len(hd))+hd+b''.join(blobs));print('verts',len(Q),'tris',len(F))
# ---- normal-map atlas, same layout as the skin atlas at half size
import os
nm=Image.new('RGB',(2048,2048),(128,128,255))
for n,e,x,y,s in lay:
    for x_ in('jpeg','png'):
        f=f'{SRC}/textures/{n}_normal.{x_}'
        if os.path.exists(f): nm.paste(Image.open(f).convert('RGB').resize((s//2,s//2),Image.LANCZOS),(x//2,y//2))
from PIL import ImageDraw
for u,v in((.395,.74),(.601,.74)):
    cx,cy=1024+u*1024,v*1024;ImageDraw.Draw(nm).ellipse([cx-48,cy-48,cx+48,cy+48],fill=(128,128,255))
nm.save(APP+'/assets/normal.jpg',quality=90)
