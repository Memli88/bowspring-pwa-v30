# Moves the closed-lash shape down to the lower lid; the lid itself is painted over the eyeball in gl.js.
import json,struct,numpy as np
raw=open('assets/figure.bin','rb').read();n=struct.unpack('<I',raw[:4])[0];H=json.loads(raw[4:4+n]);D=bytearray(raw[4+n:])
T={'i2':'<i2','u2':'<u2','i1':'i1'}
def g(k,f,w):o,c,t=H[k][f];return np.frombuffer(bytes(D),T[t],c,o).reshape(-1,w)
P=g('body','pos',3)*1e-4;N=g('body','nor',3)/127;E=g('eyes','pos',3)*1e-4;L=g('lash','pos',3)*1e-4
def close(X,Nr,reach,clear):
    Y=X.copy();M=Nr.copy() if Nr is not None else None
    for s in(-1,1):
        e=E[E[:,0]*s>0];c=(e.min(0)+e.max(0))/2;d=X-c
        q=np.clip(1-(d[:,0]/.017)**2,0,1);up=np.arctan2(.0045*q,.0145);lo=np.arctan2(-.005*q,.0145);phi=np.arctan2(d[:,1],d[:,2])
        t=np.clip((phi-up-.09)/.62,0,1);w=(1-t*t*(3-2*t))*(phi>(up+lo)/2+.02)*(q>0)*(np.linalg.norm(d,axis=1)<reach)*(d[:,2]>.004)
        a=phi-(up-lo)*1.12*w;r=np.hypot(d[:,1],d[:,2])
        if clear: r=np.where(w>0,r+w*(np.maximum(r,np.sqrt(np.maximum(clear**2-d[:,0]**2,0)))-r),r)
        k=w>0;Y[k,1]=c[1]+(r*np.sin(a))[k];Y[k,2]=c[2]+(r*np.cos(a))[k]
        if M is not None:
            th=-(up-lo)*1.12*w;M[k,1]=(Nr[:,1]*np.cos(th)+Nr[:,2]*np.sin(th))[k];M[k,2]=(-Nr[:,1]*np.sin(th)+Nr[:,2]*np.cos(th))[k]
    return Y,M
LS,_=close(L,None,.03,0)
def put(k,f,a,t):
    a=np.ascontiguousarray(np.asarray(a).ravel()).astype(t);H[k][f]=[len(D),a.size,a.dtype.str[1:]];D.extend(a.tobytes());D.extend(b'\0'*(-a.nbytes%4))
put('lash','shut',np.round(LS*1e4),'<i2')
h=json.dumps(H,separators=(',',':')).encode();h+=b' '*(-len(h)%4);open('assets/figure.bin','wb').write(struct.pack('<I',len(h))+h+bytes(D))
print('lashes rebuilt')
