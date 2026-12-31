import json,struct,numpy as np
b=open('/mnt/user-data/uploads/bikini.glb','rb').read();l=struct.unpack('<I',b[12:16])[0];J=json.loads(b[20:20+l].decode('utf8','replace'));bin_=b[28+l:]
def acc(i):
    a=J['accessors'][i];v=J['bufferViews'][a['bufferView']];t={5126:np.float32,5125:np.uint32,5123:np.uint16}[a['componentType']];n={'SCALAR':1,'VEC2':2,'VEC3':3}[a['type']]
    o=v.get('byteOffset',0)+a.get('byteOffset',0);st=v.get('byteStride',0) or n*t().itemsize
    return np.stack([np.frombuffer(bin_,t,n,o+k*st) for k in range(a['count'])])
M=np.eye(4)
for i in range(4): M=M@np.array(J['nodes'][i].get('matrix',np.eye(4).ravel()),float).reshape(4,4).T
pr=J['meshes'][0]['primitives'][0];P=acc(pr['attributes']['POSITION']).astype(float)@M[:3,:3].T+M[:3,3];F=acc(pr['indices']).astype(int).reshape(-1,3)
