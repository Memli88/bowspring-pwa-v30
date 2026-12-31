// Tiny WebGL renderer + procedural geometry (no dependencies)
import { M, V } from './math.js';

// ------------------------------ geometry ------------------------------
function gridNormals(pos, rings, seg, flip) {
  const nor = new Float32Array(pos.length), P = (i, j) => { const k = (i * seg + ((j % seg) + seg) % seg) * 3; return [pos[k], pos[k + 1], pos[k + 2]]; };
  for (let i = 0; i < rings; i++) for (let j = 0; j < seg; j++) {
    const a = P(i, j + 1), b = P(i, j - 1), c = P(Math.min(i + 1, rings - 1), j), d = P(Math.max(i - 1, 0), j);
    let n = V.cross(V.sub(a, b), V.sub(c, d)); n = V.norm(n); if (flip) n = V.scale(n, -1);
    const k = (i * seg + j) * 3; nor[k] = n[0]; nor[k + 1] = n[1]; nor[k + 2] = n[2];
  }
  return nor;
}
// stations: {y, rx, rz, zc, c:[r,g,b]} along +Y. Returns indexed mesh, open ends capped by fans.
export function loft(stations, seg = 18, capEnds = true) {
  const R = stations.length, pos = new Float32Array((R * seg + 2) * 3), col = new Float32Array((R * seg + 2) * 3);
  stations.forEach((s, i) => {
    for (let j = 0; j < seg; j++) {
      const a = (j / seg) * Math.PI * 2, k = (i * seg + j) * 3;
      pos[k] = s.rx * Math.cos(a); pos[k + 1] = s.y; pos[k + 2] = (s.zc || 0) + s.rz * Math.sin(a);
      const c = s.c || [.8, .8, .8]; col[k] = c[0]; col[k + 1] = c[1]; col[k + 2] = c[2];
    }
  });
  const nor0 = gridNormals(pos.subarray(0, R * seg * 3), R, seg, false);
  const nor = new Float32Array(pos.length); nor.set(nor0);
  const idx = [];
  for (let i = 0; i < R - 1; i++) for (let j = 0; j < seg; j++) {
    const a = i * seg + j, b = i * seg + (j + 1) % seg, c = (i + 1) * seg + j, d = (i + 1) * seg + (j + 1) % seg;
    idx.push(a, c, b, b, c, d);
  }
  const c0 = R * seg, c1 = R * seg + 1;
  const s0 = stations[0], s1 = stations[R - 1];
  pos.set([0, s0.y, s0.zc || 0], c0 * 3); nor.set([0, -1, 0], c0 * 3); col.set(s0.c || [.8, .8, .8], c0 * 3);
  pos.set([0, s1.y, s1.zc || 0], c1 * 3); nor.set([0, 1, 0], c1 * 3); col.set(s1.c || [.8, .8, .8], c1 * 3);
  if (capEnds) for (let j = 0; j < seg; j++) {
    const n = (j + 1) % seg;
    idx.push(c0, j, n); idx.push(c1, (R - 1) * seg + n, (R - 1) * seg + j);
  }
  return { pos, nor, col, idx: new Uint16Array(idx), rings: R, seg };
}
export function sphere(lat = 14, lon = 22, color = [1, 1, 1]) {
  const pos = [], nor = [], col = [], idx = [];
  for (let i = 0; i <= lat; i++) {
    const th = (i / lat) * Math.PI, y = Math.cos(th), r = Math.sin(th);
    for (let j = 0; j <= lon; j++) {
      const ph = (j / lon) * Math.PI * 2, x = r * Math.cos(ph), z = r * Math.sin(ph);
      pos.push(x, y, z); nor.push(x, y, z); col.push(...color);
    }
  }
  for (let i = 0; i < lat; i++) for (let j = 0; j < lon; j++) {
    const a = i * (lon + 1) + j, b = a + lon + 1;
    idx.push(a, b, a + 1, a + 1, b, b + 1);
  }
  return { pos: new Float32Array(pos), nor: new Float32Array(nor), col: new Float32Array(col), idx: new Uint16Array(idx) };
}
export function torus(R = 1, r = .1, seg = 40, tseg = 12) {
  const pos = [], nor = [], col = [], idx = [];
  for (let i = 0; i <= seg; i++) {
    const a = (i / seg) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
    for (let j = 0; j <= tseg; j++) {
      const b = (j / tseg) * Math.PI * 2, cb = Math.cos(b), sb = Math.sin(b);
      pos.push((R + r * cb) * ca, r * sb, (R + r * cb) * sa); nor.push(cb * ca, sb, cb * sa); col.push(1, 1, 1);
    }
  }
  for (let i = 0; i < seg; i++) for (let j = 0; j < tseg; j++) {
    const a = i * (tseg + 1) + j, b = a + tseg + 1;
    idx.push(a, a + 1, b, a + 1, b + 1, b);
  }
  return { pos: new Float32Array(pos), nor: new Float32Array(nor), col: new Float32Array(col), idx: new Uint16Array(idx) };
}
export function disc(radius = 1, seg = 48, y = 0) {
  const pos = [0, y, 0], nor = [0, 1, 0], col = [1, 1, 1], idx = [];
  for (let i = 0; i < seg; i++) { const a = (i / seg) * Math.PI * 2; pos.push(Math.cos(a) * radius, y, Math.sin(a) * radius); nor.push(0, 1, 0); col.push(1, 1, 1); }
  for (let i = 0; i < seg; i++) idx.push(0, 1 + (i + 1) % seg, 1 + i);
  return { pos: new Float32Array(pos), nor: new Float32Array(nor), col: new Float32Array(col), idx: new Uint16Array(idx) };
}
export function roundedSlab(w, d, h, r, seg = 8) {   // yoga mat / bolster: rounded-rect prism centred on origin, top at +h/2
  const pts = [];
  const cs = [[w / 2 - r, d / 2 - r, 0], [-w / 2 + r, d / 2 - r, 90], [-w / 2 + r, -d / 2 + r, 180], [w / 2 - r, -d / 2 + r, 270]];
  for (const [cx, cz, a0] of cs) for (let i = 0; i <= seg; i++) { const a = (a0 + (i / seg) * 90) * Math.PI / 180; pts.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]); }
  const n = pts.length, pos = [], nor = [], col = [], idx = [];
  // top
  pos.push(0, h / 2, 0); nor.push(0, 1, 0); col.push(1, 1, 1);
  for (const p of pts) { pos.push(p[0], h / 2, p[1]); nor.push(0, 1, 0); col.push(1, 1, 1); }
  for (let i = 0; i < n; i++) idx.push(0, 1 + (i + 1) % n, 1 + i);
  // side
  const b = pos.length / 3;
  for (let i = 0; i < n; i++) {
    const p = pts[i], q = pts[(i + 1) % n], nx = p[0] - (cs[Math.floor(i / (seg + 1))][0]), nz = p[1] - cs[Math.floor(i / (seg + 1))][1], l = Math.hypot(nx, nz) || 1;
    pos.push(p[0], h / 2, p[1], p[0], -h / 2, p[1]); nor.push(nx / l, 0, nz / l, nx / l, 0, nz / l); col.push(1, 1, 1, 1, 1, 1);
  }
  for (let i = 0; i < n; i++) { const a = b + i * 2, c = b + ((i + 1) % n) * 2; idx.push(a, a + 1, c, c, a + 1, c + 1); }
  return { pos: new Float32Array(pos), nor: new Float32Array(nor), col: new Float32Array(col), idx: new Uint16Array(idx) };
}
export { gridNormals };

// ------------------------------ shaders ------------------------------
const LIT_VS = `attribute vec3 aPos,aNor,aCol;uniform mat4 uVP,uModel;uniform mat3 uNM;varying vec3 vN,vW,vC;
void main(){vec4 w=uModel*vec4(aPos,1.);vW=w.xyz;vN=normalize(uNM*aNor);vC=aCol;gl_Position=uVP*w;}`;
const LIT_FS = `precision mediump float;varying vec3 vN,vW,vC;uniform vec3 uCam,uColor,uEmis,uRimCol;
uniform float uAlpha,uSpec,uShin,uRim,uWrap,uFres,uVcol,uUnlit,uSSS;
void main(){
 vec3 N=normalize(vN);if(!gl_FrontFacing)N=-N;
 vec3 V=normalize(uCam-vW);
 vec3 base=uColor*mix(vec3(1.),vC,uVcol);
 float nv=clamp(dot(N,V),0.,1.);
 vec3 col;
 if(uUnlit>.5){col=base+uEmis;}
 else{
  vec3 L1=normalize(vec3(.45,.85,.55)),L2=normalize(vec3(-.75,.35,-.45)),L3=normalize(vec3(.1,.4,-.9));
  float hemi=.5+.5*N.y;vec3 amb=mix(vec3(.30,.27,.29),vec3(.66,.69,.76),hemi);
  float ndl=dot(N,L1);float w=clamp((ndl+uWrap)/(1.+uWrap),0.,1.);
  vec3 diff=base*(amb*.62+vec3(1.,.96,.9)*w*.88+vec3(.55,.62,.8)*clamp(dot(N,L2)*.5+.5,0.,1.)*.22);
  diff+=base*vec3(1.,.38,.28)*pow(clamp(1.-abs(ndl),0.,1.),2.)*uSSS*.35;
  vec3 H=normalize(L1+V);float sp=pow(max(dot(N,H),0.),uShin)*uSpec;
  float rim=pow(1.-nv,3.)*uRim+pow(clamp(dot(N,L3),0.,1.),2.)*uRim*.5*(1.-nv);
  col=diff+vec3(sp)+uRimCol*rim+uEmis;
  if(uVcol>.5&&vC.r>.6&&vC.b<.45){vec3 R=reflect(-V,N);float band=smoothstep(.1,.7,R.y)+.5*pow(max(dot(R,L2),0.),6.);
   col=vC*(.42+.5*w+.55*band)+vec3(1.,.93,.75)*pow(max(dot(N,H),0.),70.)*1.1;}
 }
 float a=uAlpha*mix(1.,.45+.55*pow(1.-nv,1.4),uFres);
 gl_FragColor=vec4(col,a);}`;
const BG_VS = `attribute vec2 aP;varying vec2 vP;void main(){vP=aP;gl_Position=vec4(aP,.9999,1.);}`;
const BG_FS = `precision mediump float;varying vec2 vP;uniform vec3 uTop,uBot,uGlow;uniform float uAsp;
void main(){float t=clamp(vP.y*.5+.5,0.,1.);vec3 c=mix(uBot,uTop,smoothstep(0.,1.,t));
 vec2 q=vec2(vP.x*uAsp,vP.y+.15);float g=exp(-dot(q,q)*1.4);c+=uGlow*g*.55;
 float v=smoothstep(1.7,.35,length(vP*vec2(uAsp*.7,1.)));c*=.72+.28*v;gl_FragColor=vec4(c,1.);}`;
const SH_VS = `attribute vec3 aPos;uniform mat4 uVP,uModel,uSh;void main(){gl_Position=uVP*uSh*uModel*vec4(aPos,1.);}`;
const SH_FS = `precision mediump float;uniform float uA;void main(){gl_FragColor=vec4(0.,0.,0.,uA);}`;
const SP_VS = `attribute vec2 aC;attribute vec3 aCen;attribute vec4 aCol;attribute vec2 aS;uniform mat4 uVP;uniform vec3 uR,uU;varying vec2 vC;varying vec4 vCol;varying float vT;
void main(){vC=aC;vCol=aCol;vT=aS.y;vec3 w=aCen+(uR*aC.x+uU*aC.y)*aS.x;gl_Position=uVP*vec4(w,1.);}`;
const SP_FS = `precision mediump float;varying vec2 vC;varying vec4 vCol;varying float vT;
void main(){float r=length(vC);if(r>1.)discard;float a;
 if(vT<.5){a=pow(1.-r,2.2);}else if(vT<1.5){a=smoothstep(.55,.75,r)*smoothstep(1.,.85,r);}else{a=pow(1.-r,3.5);}
 gl_FragColor=vec4(vCol.rgb*a*vCol.a,a*vCol.a);}`;

// ---------------- skinned figure ----------------
// dual-quaternion skinning in the vertex shader (body bones, finger bones and toes)
export const NB = 71;
const SKIN_FN = `attribute vec4 aBi,aBw;uniform vec4 uDQ[${NB * 2}];
void dqBlend(out vec4 r,out vec4 d){
 int i0=int(aBi.x+.5)*2,i1=int(aBi.y+.5)*2,i2=int(aBi.z+.5)*2,i3=int(aBi.w+.5)*2;
 vec4 r0=uDQ[i0],r1=uDQ[i1],r2=uDQ[i2],r3=uDQ[i3];
 float w1=dot(r0,r1)<0.?-aBw.y:aBw.y,w2=dot(r0,r2)<0.?-aBw.z:aBw.z,w3=dot(r0,r3)<0.?-aBw.w:aBw.w;
 r=r0*aBw.x+r1*w1+r2*w2+r3*w3;d=uDQ[i0+1]*aBw.x+uDQ[i1+1]*w1+uDQ[i2+1]*w2+uDQ[i3+1]*w3;
 float il=1./length(r);r*=il;d*=il;}
vec3 dqRot(vec4 r,vec3 v){return v+2.*cross(r.xyz,cross(r.xyz,v)+r.w*v);}
vec3 dqPoint(vec4 r,vec4 d,vec3 p){return dqRot(r,p)+2.*(r.w*d.xyz-d.w*r.xyz+cross(r.xyz,d.xyz));}`;
// skin, clothing and eyes, with the muscle map painted on the same surface
const FG_VS = `attribute vec3 aPos;attribute vec4 aNor,aCol,aUV,aMus,aExt;uniform mat4 uVP;uniform vec4 uMus[48];uniform float uBreath,uOff;
varying vec3 vN,vW,vB,vM,vK;varying vec4 vC,vUV,vE;varying float vD,vTone;
${SKIN_FN}
uniform vec3 uS[7],uFw;uniform vec4 uCap[12];uniform vec2 uAir;uniform vec3 uKn[2],uKp[2],uKi[2];uniform float uKy;uniform vec3 uTie[2];
float blob(vec3 p,vec3 c,vec3 r){vec3 q=(p-c)/r;return exp(-dot(q,q)*1.5);}
uniform vec4 uAb;
float gs(float v){return exp(-v*v);}
// quad, glute max, calf, triceps, biceps
float sel(float i){float m=mod(floor(i+.5),24.);return (m<.5||abs(m-2.)<.5||abs(m-5.)<.5||abs(m-16.)<.5||abs(m-17.)<.5)?1.:0.;}
// displacement of the trunk: vacuum, nauli ridge, and 360 degree breathing
float abD(vec3 p){float m=blob(p,vec3(0.,1.045,.09),vec3(.115,.095,.09))*step(-.01,p.z),x=p.x-uAb.z;
 float torso=1.-smoothstep(.15,.19,abs(p.x));float ry=(p.y-1.175)/.085,by=(p.y-1.035)/.075;
 float yc=1.135-abs(p.x)*.5,front=step(.02,p.z)*torso*smoothstep(.015,.04,abs(p.x));
 return m*(-uAb.x*.042+uAb.y*(.036*gs(x/.022)-.014*(gs((x-.04)/.013)+gs((x+.04)/.013))-.006*gs(x/.006)))
  +front*uAb.x*(.007*gs((p.y-yc)/.012)-.012*gs((p.y-yc+.032)/.022))+uAb.x*.01*blob(p,vec3(0.,1.17,.02),vec3(.18,.055,.15))
  +uAb.w*torso*(.02*exp(-ry*ry)+.014*exp(-by*by));}
void main(){vec4 r,d;dqBlend(r,d);vec3 p=aPos+aNor.xyz*(aNor.w*uBreath+uOff);
 vec3 cr=vec3(.078,.078,.09),gr=vec3(.095,.1,.09);
 float cR=blob(aPos,vec3(-.084,1.265,.11),cr),cL=blob(aPos,vec3(.084,1.265,.11),cr);
 float gR=blob(aPos,vec3(-.085,.89,-.11),gr),gL=blob(aPos,vec3(.085,.89,-.11),gr);
 float be=blob(aPos,vec3(0.,1.055,.085),vec3(.1,.085,.085)),rib=blob(aPos,vec3(0.,1.165,.0),vec3(.19,.07,.16));
 p+=aNor.xyz*(be*(uAir.x*.009-uAir.y*.024)+rib*(uAir.x*.006+uAir.y*.005));
 float D=abD(aPos);vec3 nb=aNor.xyz;
 if(aPos.y>.9&&aPos.y<1.32&&abs(aPos.x)<.2){p+=aNor.xyz*D;nb=normalize(nb-vec3(abD(aPos+vec3(.006,0.,0.))-D,abD(aPos+vec3(0.,.006,0.))-D,0.)/.006);}
 vTone=aMus.y*sel(aMus.x)*uMus[int(aMus.x+.5)].a+aMus.w*sel(aMus.z)*uMus[int(aMus.z+.5)].a;
 p+=aNor.xyz*smoothstep(.12,.85,vTone)*.0035;
 vec3 w=dqPoint(r,d,p);
 vec3 tr=vec3(.08,.13,.09);w+=uS[5]*blob(aPos,vec3(-.095,.66,-.02),tr)+uS[6]*blob(aPos,vec3(.095,.66,-.02),tr);
 w+=uS[0]*cR+uS[1]*cL+uS[2]*gR+uS[3]*gL+uS[4]*be;
 float soft=clamp(cR+cL+be*.6,0.,1.);
 if(soft>.02)for(int i=0;i<6;i++){vec3 a=uCap[i*2].xyz,ab=uCap[i*2+1].xyz-a;float R=uCap[i*2].w;
  vec3 rel=w-a-ab*clamp(dot(w-a,ab)/max(dot(ab,ab),1e-5),0.,1.);float l=length(rel);
  if(l<R)w+=normalize(rel-uFw*R)*(R-l)*soft*.85;
  else if(l<R*1.35)w+=dqRot(r,aNor.xyz)*sin((l-R)/(R*.35)*3.14159)*.004*soft;}
 int k=aPos.x<0.?0:1;float f=length(uKp[k]);vec3 kr=w-uKn[k];
 if(f>.001&&aPos.y<.8&&abs(aPos.y-uKy)<.3&&length(kr)<.28){vec3 n=uKp[k]/f;float sd=aPos.y>uKy?1.:-1.;
  vec3 push=-n*sd*min(0.,dot(kr,n)*sd)*f*smoothstep(-.01,.035,dot(kr,uKi[k]));
  vec3 nn=dqRot(r,aNor.xyz);w+=push+(nn-n*dot(nn,n))*length(push)*.3;}
 if(aExt.z>.5&&aExt.z<2.5&&aCol.a==0.&&aCol.r>0.)w+=uTie[aPos.y>1.08?0:1]*aCol.r;
 vW=w;vB=aPos;vN=dqRot(r,nb);vC=aCol;vUV=aUV;vD=clamp(1.+D*17.,.42,1.25);vE=aExt;
 vec4 a=uMus[int(aMus.x+.5)],b=uMus[int(aMus.z+.5)];float s=aMus.y+aMus.w;
 vM=s>.001?(a.rgb*aMus.y+b.rgb*aMus.w)/s:a.rgb;
 vK=vec3(max(aMus.y,aMus.w),s>.001?(a.a*aMus.y+b.a*aMus.w)/s:0.,aMus.y);
 gl_Position=uVP*vec4(w,1.);}`;
const HIGHP = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
`;
const LIGHTS = `const vec3 L1=vec3(.3836,.7245,.4688);const vec3 L2=vec3(-.8188,.3821,-.4913);const vec3 L3=vec3(.1010,.4041,-.9091);
vec3 lin(vec3 c){return pow(c,vec3(2.2));}
vec3 out8(vec3 c){c*=.92;c=clamp(c*(2.51*c+.03)/(c*(2.43*c+.59)+.14),0.,1.);return pow(max(c,0.),vec3(.4545));}`;
const FG_FS = '#extension GL_OES_standard_derivatives : enable\n' + HIGHP + `uniform vec2 uLid;uniform sampler2D uTexN;varying float vTone,vD;varying vec3 vN,vW,vB,vM,vK;varying vec4 vC,vUV,vE;uniform vec3 uCam;uniform float uSkin,uMusOn,uMode,uOff;uniform sampler2D uTex;
${LIGHTS}
float hash(vec3 p){p=fract(p*.3183099+vec3(.11,.17,.23));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float noise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
void main(){
 vec3 N=normalize(vN);if(!gl_FrontFacing&&vE.z<1.5)N=-N;vec3 Vd=uCam-vW;float dist=length(Vd);vec3 V=Vd/dist;
 float ao=vUV.z,gloss=vUV.w;vec4 tx=texture2D(uTex,vUV.xy);
 float hemi=.5+.5*N.y;vec3 amb=mix(vec3(.30,.235,.215),vec3(.56,.62,.74),hemi);
 if(uMode>.5){   // eyes: wet, sharp highlights, shaded by the lids
  vec3 alb=lin(tx.rgb);float d1=clamp((dot(N,L1)+.5)/1.5,0.,1.);
  vec3 col=alb*(amb*.80+vec3(1.,.95,.9)*d1*.75)*(.25+.75*ao);
  vec3 H=normalize(L1+V),H2=normalize(normalize(V+vec3(-.25,.42,0.))+V);
  col+=vec3(pow(max(dot(N,H),0.),260.)*1.6+pow(max(dot(N,H2),0.),420.)*.9)*(.45+.55*ao);
  float shut=vB.x<0.?max(uLid.x,uLid.y):uLid.x;   // the upper lid sliding down over the eye
  if(shut>.02){vec3 q=vB-vec3(sign(vB.x)*.0297,1.57395,.0378);float a=clamp(1.-q.x*q.x/.000289,0.,1.);
   float up=atan(.0048*a,.0145),edge=mix(up+.08,atan(-.0062*a,.0145),shut),phi=atan(q.y,q.z);
   float lid=smoothstep(edge-.015,edge+.015,phi);
   vec3 sk=lin(mix(vec3(.74,.50,.43),vec3(.80,.57,.48),smoothstep(edge,edge+.3,phi)));
   sk*=(amb*.55+vec3(1.,.93,.86)*d1*.95)*(.72+.28*smoothstep(edge,edge+.1,phi));
   col=mix(col,sk,lid);}
  float al=uSkin<.01?.92:uSkin;gl_FragColor=vec4(out8(col),al);return;}
 if(uOff>0.&&vE.y<0.)discard;
 float cloth=smoothstep(-.0011,.0011,vE.y);float bra=step(.5,vE.z);
 float near=1.-smoothstep(.8,2.2,dist);
 {vec3 dp1=dFdx(vW),dp2=dFdy(vW);vec2 du1=dFdx(vUV.xy),du2=dFdy(vUV.xy);
  vec3 p2=cross(dp2,N),p1=cross(N,dp1),T=p2*du1.x+p1*du2.x,Bt=p2*du1.y+p1*du2.y;
  float im=max(dot(T,T),dot(Bt,Bt));vec3 m=texture2D(uTexN,vUV.xy).xyz*2.-1.;m.xy*=.85*(1.-cloth);
  if(im>0.){float k=inversesqrt(im);N=normalize(T*k*m.x+Bt*k*m.y+N*max(m.z,.2));}}
 // muscle tone: per-pixel relief so the borders of tensed muscles catch the light
 {float bh=smoothstep(.08,.8,vTone)*.0028*(1.-.5*cloth);vec3 bx=dFdx(vW),by=dFdy(vW),b1=cross(by,N),b2=cross(N,bx);float det=dot(bx,b1);
  if(abs(det)>1e-12)N=normalize(abs(det)*N-sign(det)*(dFdx(bh)*b1+dFdy(bh)*b2));}
 // fine grain of skin or fabric
 vec3 g=vB*mix(760.,620.,cloth);
 vec3 jit=vec3(noise(g),noise(g+vec3(31.7,0,0)),noise(g+vec3(0,57.3,0)))-.5;
 N=normalize(N+jit*mix(.16,.22,cloth)*near);
 float open=1.-step(.01,uSkin);
 vec3 flesh=tx.rgb;flesh=mix(flesh,vec3(.74,.56,.52),open*uMusOn);flesh=mix(flesh,vC.rgb,vC.a*uMusOn);
 flesh=mix(flesh,vec3(.96,.94,.92),clamp(-vC.a,0.,1.));
 vec3 wear=vE.z>2.5?vec3(.86,.85,.83):vE.z>1.5?tx.rgb:vec3(.055,.052,.058);
 if(vE.z>.5&&vE.z<1.5){float f=abs(dot(N,normalize(uCam-vW))),h=fract(sin(dot(floor(vB*700.),vec3(12.9898,78.233,37.719)))*43758.5453);
  vec2 q=vec2(vB.x+vB.z*.7,vB.y)*2100.;float fade=1.-smoothstep(1.2,3.,max(fwidth(q.x),fwidth(q.y)));
  float thr=sin(q.x)*sin(q.y)>0.?abs(sin(q.x)):abs(sin(q.y));
  wear=vec3(.46,.49,.55)*(1.+(thr-.62)*.5*fade+(noise(vB*900.)-.5)*.14*fade);ao=mix(ao,1.,cloth);}
 float seam=(1.-smoothstep(.0004,.0016,abs(vE.w)))+(1.-smoothstep(.0006,.0030,vE.y));
 wear*=1.-(vE.z>.5&&vE.z<1.5?.07:.22)*clamp(seam,0.,1.);
 float stitch=(1.-smoothstep(.0003,.0008,abs(vE.y-.0042)))*step(.45,fract((vB.x+vB.y*.8+vB.z)*260.))*near;
 wear+=vec3(.11)*stitch;
 wear+=vec3(.035)*(1.-smoothstep(.0004,.0012,abs(vE.y-.0018)));
 wear*=1.+(noise(vB*410.)-.5)*.16*near+(noise(vB*55.)-.5)*.06;
 wear*=1.+.13*sin((vB.x+vB.z*.6)*2300.)*near;
 vec3 base=lin(mix(flesh,wear,cloth));
 float act=smoothstep(.1,.8,vK.y);
 float cov=uMusOn*smoothstep(.10,.72,vK.x);
 float fib=smoothstep(-.8,.95,sin(vE.x*760.));
 vec3 mc=lin(vM*mix(1.,.76+.30*fib,smoothstep(.45,.9,vK.z)));
 float k=cov*mix(mix(.12,.78,act),.96,open)*(1.-cloth*mix(.34,.45,open));
 if(vE.z>.5)k*=.2;
 base=mix(base,mc,k);
 float aSkin=mix(uSkin,min(1.,uSkin*1.3+.08),cloth);
 float alpha=max(aSkin,k*(.55+.45*act));
 if(open>.5)alpha=mix(mix(.93,1.,cov),.9,cloth);
 float skinF=1.-cloth;
 // diffuse: light bleeds further into skin in red than in green and blue
 float ndl=dot(N,L1);vec3 wr=mix(vec3(.25),vec3(.52,.28,.18),skinF);vec3 d=clamp((ndl+wr)/(1.+wr),0.,1.);d*=d*(1.-.35*skinF)+.35*skinF+.0;
 vec3 aoc=mix(vec3(ao),pow(vec3(ao),vec3(.62,.96,1.12)),skinF);
 vec3 col=base*(amb*aoc*.48+vec3(1.,.92,.84)*vec3(1.10,.97,.84)*d*1.62*(.62+.38*aoc)+vec3(.45,.55,.80)*clamp(dot(N,L2)*.6+.4,0.,1.)*.28*aoc);
 // highlights
 vec3 H=normalize(L1+V);float nh=max(dot(N,H),0.);float fres=.03+.97*pow(1.-max(dot(V,H),0.),5.);
 float sp=mix(pow(nh,13.)*.085+pow(nh,70.)*gloss*.55,pow(nh,18.)*.085,cloth)*clamp(ndl*3.,0.,1.);
 col+=vec3(1.,.95,.90)*sp*(.55+fres*3.)*(.4+.6*ao);
 vec3 H2=normalize(L2+V);col+=vec3(.55,.66,.9)*pow(max(dot(N,H2),0.),22.)*mix(.06+.10*gloss,.05,cloth)*ao;
 float wetS=skinF*(1.-open)*ao;
 col+=vec3(1.,.92,.78)*wetS*(pow(nh,30.)*.20+pow(max(dot(N,H2),0.),36.)*.07)*clamp(ndl*2.+.5,0.,1.);
 vec3 q=vB*135.,ci=floor(q),dl=q-ci-.3-.4*vec3(hash(ci),hash(ci+17.),hash(ci+43.));
 dl.y*=.7;float rr=.15+.2*hash(ci+7.),dd=length(dl)/rr;
 float dm=(1.-smoothstep(.7,1.,dd))*wetS*(1.-smoothstep(4.,7.,dist))*step(.68,hash(ci+91.));
 vec3 dn=normalize(N+dl/rr*1.1);
 col*=1.-.26*dm*smoothstep(.45,1.,dd);
 col+=vec3(1.,.96,.9)*dm*(pow(max(dot(dn,H),0.),40.)*.8+pow(1.-max(dot(dn,V),0.),3.)*.07);
 float nv=clamp(dot(N,V),0.,1.);
 col+=mix(vec3(.62,.42,.36),vec3(.20,.36,.55),cloth)*(pow(1.-nv,4.)*.20+pow(clamp(dot(N,L3),0.,1.),2.)*.16*(1.-nv))*ao;
 col+=mc*k*act*act*.20;
 // two studio rim lights that follow the camera: cool on the left edge, warm on the right
 vec3 sd=normalize(cross(V,vec3(0,1,0)));float rim=pow(1.-nv,2.6)*ao;
 col+=rim*(vec3(.30,.50,1.)*clamp(dot(N,sd)+.25,0.,1.)*.85+vec3(1.,.58,.30)*clamp(-dot(N,sd)+.25,0.,1.)*.70);
 col*=vD;
 if(alpha<.999)alpha*=mix(1.,.5+.5*pow(1.-nv,1.3),.45);
 if(uSkin>.97||open>.5)alpha=mix(alpha,1.,cloth);
 gl_FragColor=vec4(out8(col),alpha);}`;
const SKSH_VS = `attribute vec3 aPos;uniform mat4 uVP,uSh;
${SKIN_FN}
void main(){vec4 r,d;dqBlend(r,d);gl_Position=uVP*uSh*vec4(dqPoint(r,d,aPos),1.);}`;

// ---------------- hair, scalp and eyelashes ----------------
const HR_VS = `attribute vec3 aPos,aNor,aTan,aUV;uniform mat4 uVP,uModel;uniform mat3 uNM;varying vec3 vW,vN,vT,vUV;
uniform vec3 uSw,uHC;uniform float uRoot;
void main(){vec4 w=uModel*vec4(aPos,1.);float a=clamp((uRoot-aPos.y)/.17,0.,1.);
 if(a>0.){vec3 q=w.xyz+uSw*a*a-uHC;w.xyz=uHC+normalize(q)*max(length(q),length(w.xyz-uHC)*.95);}w.y=max(w.y,.0016);vW=w.xyz;vN=uNM*aNor;vT=uNM*aTan;vUV=aUV;gl_Position=uVP*w;}`;
const HR_FS = HIGHP + `varying vec3 vW,vN,vT,vUV;uniform vec3 uCam;uniform sampler2D uTex;uniform float uAlpha,uKind,uPass;
${LIGHTS}
void main(){
 vec4 tx=texture2D(uTex,vUV.xy);float cov;
 if(uKind<.5)cov=clamp(tx.a*1.25,0.,1.);
 else if(uKind<1.5)cov=smoothstep(-.0065,.0085,vUV.z+(tx.r-.66)*.030);
 else cov=clamp(tx.a*1.1,0.,1.);
 float cut=uKind<.5?.55:(uKind<1.5?.6:.62);
 if(uPass<.5){if(cov<cut)discard;}else{if(cov>=cut||cov<.025)discard;}
 float al=uPass<.5?uAlpha:cov*uAlpha;
 vec3 V=normalize(uCam-vW);vec3 N=normalize(vN);if(dot(N,V)<0.&&uKind<.5)N=-N;vec3 T=normalize(vT);
 vec3 alb=lin(tx.rgb);
 if(uKind>1.5){gl_FragColor=vec4(out8(alb*(.45+.5*clamp(dot(N,L1),0.,1.))),al);return;}
 float ndl=dot(N,L1);float diff=clamp((ndl+.6)/1.6,0.,1.);
 float tl=dot(T,L1);diff*=mix(1.,sqrt(max(0.,1.-tl*tl)),.45);
 float hemi=.5+.5*N.y;vec3 amb=mix(vec3(.36,.29,.24),vec3(.62,.66,.76),hemi);
 vec3 col=alb*(amb*.78+vec3(1.,.93,.82)*diff*1.02+vec3(.5,.6,.85)*clamp(dot(N,L2)*.5+.5,0.,1.)*.20);
 float shift=(tx.r-.7)*.9;
 vec3 H=normalize(L1+V);
 float h1=dot(normalize(T+N*(.10+shift*.35)),H),h2=dot(normalize(T+N*(-.14+shift*.3)),H);
 float s1=pow(max(0.,1.-h1*h1),48.),s2=pow(max(0.,1.-h2*h2),14.);
 col+=(vec3(1.,.93,.78)*s1*.20+alb*s2*.55)*clamp(ndl+.55,0.,1.);
 float nv=abs(dot(N,V));col+=alb*pow(1.-nv,3.)*.45*clamp(dot(N,L3)+.6,0.,1.);
 gl_FragColor=vec4(out8(col),al);}`;

const STUDIO_FS = HIGHP + `varying vec2 vP;uniform vec3 uEye,uF,uR,uU;uniform float uT,uAsp,uGray;
void main(){
 vec3 d=normalize(uF+uR*vP.x*uT*uAsp+uU*vP.y*uT);
 vec3 c=mix(vec3(.030,.033,.040),vec3(.010,.011,.015),smoothstep(-.05,.6,d.y));
 c+=vec3(.040,.046,.060)*exp(-dot(vP-vec2(0.,.12),vP-vec2(0.,.12))*2.2);   // soft halo behind the figure
 if(d.y<-.001&&uEye.y>0.){float t=-uEye.y/d.y;vec2 p=uEye.xz+d.xz*t;float r=length(p*vec2(1.15,.8));
  vec3 fl=vec3(.018,.019,.023)+vec3(.105,.098,.092)*exp(-r*r*.9);
  c=mix(c,fl,exp(-r*r*.07));}
 if(uGray>.5){vec3 g=mix(vec3(.36,.37,.39),vec3(.26,.27,.29),smoothstep(0.,.6,d.y));
  if(d.y<-.001&&uEye.y>0.){float t=-uEye.y/d.y;vec2 q=uEye.xz+d.xz*t;float rr=length(q);g=mix(g,vec3(.46,.46,.48)+.09*exp(-rr*rr*.6),exp(-rr*rr*.03));}
  c=g+.07*exp(-dot(vP,vP)*1.6);}
 c*=1.-.35*smoothstep(.55,1.5,length(vP*vec2(.8,.9)));
 c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.;
 gl_FragColor=vec4(c,1.);}`;
function prog(gl, vs, fs) {
  const mk = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
  const p = gl.createProgram(); gl.attachShader(p, mk(gl.VERTEX_SHADER, vs)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); }
  return { p, u };
}

export class Renderer {
  constructor(canvas) {
    const gl = this.gl = canvas.getContext('webgl', { antialias: true, alpha: false, stencil: true, powerPreference: 'high-performance', preserveDrawingBuffer: true });
    if (!gl) throw new Error('WebGL unavailable');
    this.canvas = canvas;
    gl.getExtension('OES_standard_derivatives'); this.fg = prog(gl, FG_VS, FG_FS); this.sksh = prog(gl, SKSH_VS, SH_FS); this.hr = prog(gl, HR_VS, HR_FS);
    const locs = (P, names) => names.map((n) => gl.getAttribLocation(P.p, n));
    this.fgAttr = locs(this.fg, ['aPos', 'aNor', 'aCol', 'aUV', 'aMus', 'aExt', 'aBi', 'aBw']);
    this.shAttr = locs(this.sksh, ['aPos', 'aBi', 'aBw']);
    this.hrAttr = locs(this.hr, ['aPos', 'aNor', 'aTan', 'aUV']);
    this.fgMus = gl.getUniformLocation(this.fg.p, 'uMus[0]');
    this.fgDQ = gl.getUniformLocation(this.fg.p, 'uDQ[0]'); this.shDQ = gl.getUniformLocation(this.sksh.p, 'uDQ[0]');
    this.aniso = gl.getExtension('EXT_texture_filter_anisotropic') || gl.getExtension('WEBKIT_EXT_texture_filter_anisotropic');
    this.lit = prog(gl, LIT_VS, LIT_FS); try { this.bg = prog(gl, BG_VS, STUDIO_FS); } catch (e) { console.warn(e); this.bg = prog(gl, BG_VS, BG_FS); } this.sh = prog(gl, SH_VS, SH_FS); this.sp = prog(gl, SP_VS, SP_FS);
    this.quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    this.spBuf = gl.createBuffer();
    this.theme = { top: [.10, .115, .15], bot: [.045, .05, .07], glow: [.16, .20, .26] };
    this.dpr = Math.min(window.devicePixelRatio || 1, 3);
  }
  mesh(g, dynamic) {
    const gl = this.gl, mk = (arr, type) => { const b = gl.createBuffer(); gl.bindBuffer(type, b); gl.bufferData(type, arr, dynamic && type === gl.ARRAY_BUFFER ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW); return b; };
    return { vp: mk(g.pos, gl.ARRAY_BUFFER), vn: mk(g.nor, gl.ARRAY_BUFFER), vc: mk(g.col, gl.ARRAY_BUFFER), ib: mk(g.idx, gl.ELEMENT_ARRAY_BUFFER), n: g.idx.length };
  }
  // buffers of a mesh given as named float arrays, plus 16-bit indices
  buffers(arrays, idx, dynamic = []) {
    const gl = this.gl, m = { b: {}, n: idx.length, ib: gl.createBuffer() };
    for (const k in arrays) { m.b[k] = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, m.b[k]); gl.bufferData(gl.ARRAY_BUFFER, arrays[k], dynamic.includes(k) ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW); }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
    return m;
  }
  refill(m, key, data) { const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, m.b[key]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data); }
  // power-of-two texture with mipmaps; v = 0 is the bottom of the picture
  texture(url, repeat) {
    return new Promise((done, fail) => {
      const img = new Image();
      img.onerror = () => fail(new Error('texture ' + url));
      img.onload = () => {
        const gl = this.gl, t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        const w = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, w);
        if (this.aniso) gl.texParameterf(gl.TEXTURE_2D, this.aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4);
        done(t);
      };
      img.src = url;
    });
  }
  _attribs(locs, list) {
    const gl = this.gl;
    locs.forEach((loc, i) => { if (loc < 0) return; const [buf, size] = list[i]; gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0); });
  }
  _noAttribs() { const gl = this.gl; for (let i = 0; i < 8; i++) gl.disableVertexAttribArray(i); }
  _drawFig(it, vp, cam) {
    const gl = this.gl, u = this.fg.u, b = it.mesh.b;
    this._attribs(this.fgAttr, [[b.pos, 3], [b.nor, 4], [b.col, 4], [b.uv, 4], [b.mus, 4], [b.ext, 4], [b.bi, 4], [b.bw, 4]]);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, it.mesh.ib);
    gl.uniformMatrix4fv(u.uVP, false, vp); gl.uniform3fv(u.uCam, cam); gl.uniform1f(u.uBreath, it.breath || 0);
    if (this.soft) { const loc = (n) => gl.getUniformLocation(this.fg.p, n); gl.uniform3fv(loc('uS[0]'), this.soft.s); if (this.soft.ab) gl.uniform4fv(loc('uAb'), this.soft.ab); for (const n of ['uKn', 'uKp', 'uKi']) gl.uniform3fv(loc(n + '[0]'), this.soft[n]); gl.uniform1f(loc('uKy'), this.soft.ky); gl.uniform3fv(loc('uTie[0]'), this.soft.tie); gl.uniform4fv(loc('uCap[0]'), this.soft.cap); gl.uniform3fv(loc('uFw'), this.soft.fw); gl.uniform2fv(loc('uAir'), this.soft.air); }
    gl.uniform1f(u.uSkin, it.skin); gl.uniform1f(u.uOff, it.off || 0); gl.uniform1f(u.uMusOn, it.musOn ? 1 : 0); gl.uniform1f(u.uMode, it.mode || 0); gl.uniform2f(gl.getUniformLocation(this.fg.p, 'uLid'), it.lid || 0, it.wink || 0);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, it.tex); gl.uniform1i(u.uTex, 0);
    if (it.texN) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, it.texN); gl.uniform1i(u.uTexN, 1); gl.activeTexture(gl.TEXTURE0); }
    gl.drawElements(gl.TRIANGLES, it.mesh.n, gl.UNSIGNED_SHORT, 0);
  }
  // hair: solid strands first (writing depth), then their soft edges blended on top
  _drawHair(list, vp, cam) {
    const gl = this.gl, P = this.hr, u = P.u;
    gl.useProgram(P.p); this._noAttribs(); gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
    gl.uniformMatrix4fv(u.uVP, false, vp); gl.uniform3fv(u.uCam, cam); gl.uniform1i(u.uTex, 0); gl.activeTexture(gl.TEXTURE0);
    for (let pass = 0; pass < 2; pass++) {
      gl.uniform1f(u.uPass, pass);
      for (const it of list) {
        const b = it.mesh.b;
        this._attribs(this.hrAttr, [[b.pos, 3], [b.nor, 3], [b.tan, 3], [b.uv, 3]]);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, it.mesh.ib);
        gl.depthMask(pass === 0 && it.alpha > .97);
        gl.uniformMatrix4fv(u.uModel, false, it.model); gl.uniformMatrix3fv(u.uNM, false, it.nm);
        gl.uniform1f(u.uAlpha, it.alpha); gl.uniform1f(u.uKind, it.kind); gl.uniform3fv(gl.getUniformLocation(P.p, 'uSw'), it.sway || [0, 0, 0]); gl.uniform3fv(gl.getUniformLocation(P.p, 'uHC'), it.center); gl.uniform1f(gl.getUniformLocation(P.p, 'uRoot'), it.root ?? -10); gl.bindTexture(gl.TEXTURE_2D, it.tex);
        gl.drawElements(gl.TRIANGLES, it.mesh.n, gl.UNSIGNED_SHORT, 0);
      }
    }
    gl.depthMask(true); gl.disable(gl.BLEND); gl.enable(gl.CULL_FACE); this._noAttribs();
  }
  update(m, pos, nor) {
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, m.vp); gl.bufferSubData(gl.ARRAY_BUFFER, 0, pos);
    gl.bindBuffer(gl.ARRAY_BUFFER, m.vn); gl.bufferSubData(gl.ARRAY_BUFFER, 0, nor);
  }
  resize() {
    const c = this.canvas, w = Math.round(c.clientWidth * this.dpr), h = Math.round(c.clientHeight * this.dpr);
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    this.gl.viewport(0, 0, c.width, c.height);
    return c.width / Math.max(1, c.height);
  }
  _bindMesh(P, m) {
    const gl = this.gl, a = (loc, buf, n) => { gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, n, gl.FLOAT, false, 0, 0); };
    a(gl.getAttribLocation(P.p, 'aPos'), m.vp, 3);
    const ln = gl.getAttribLocation(P.p, 'aNor'); if (ln >= 0) a(ln, m.vn, 3);
    const lc = gl.getAttribLocation(P.p, 'aCol'); if (lc >= 0) a(lc, m.vc, 3);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ib);
  }
  _drawItem(it, vp, cam, face) {
    const gl = this.gl, P = this.lit, u = P.u;
    this._bindMesh(P, it.mesh);
    gl.uniformMatrix4fv(u.uVP, false, vp); gl.uniformMatrix4fv(u.uModel, false, it.model); gl.uniformMatrix3fv(u.uNM, false, it.nm);
    gl.uniform3fv(u.uCam, cam); gl.uniform3fv(u.uColor, it.color || [1, 1, 1]); gl.uniform3fv(u.uEmis, it.emis || [0, 0, 0]);
    gl.uniform3fv(u.uRimCol, it.rimCol || [.7, .85, 1]);
    gl.uniform1f(u.uAlpha, it.alpha == null ? 1 : it.alpha); gl.uniform1f(u.uSpec, it.spec || 0); gl.uniform1f(u.uShin, it.shin || 24);
    gl.uniform1f(u.uRim, it.rim || 0); gl.uniform1f(u.uWrap, it.wrap == null ? .35 : it.wrap); gl.uniform1f(u.uFres, it.fres || 0);
    gl.uniform1f(u.uVcol, it.vcol ? 1 : 0); gl.uniform1f(u.uUnlit, it.unlit ? 1 : 0); gl.uniform1f(u.uSSS, it.sss || 0);
    gl.drawElements(gl.TRIANGLES, it.mesh.n, gl.UNSIGNED_SHORT, 0);
  }
  render(cam, items, sprites, opts) {
    const gl = this.gl, asp = this.resize();
    const proj = M.perspective(cam.fov, asp, .05, 30), view = M.lookAt(cam.eye, cam.target, [0, 1, 0]), vp = M.mul(proj, view);
    gl.clearColor(0, 0, 0, 1); gl.clearStencil(0); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.disable(gl.STENCIL_TEST);
    // background
    { const B = this.bg; gl.useProgram(B.p); gl.uniform1f(gl.getUniformLocation(B.p, 'uGray'), this.gray ? 1 : 0); const l = gl.getAttribLocation(B.p, 'aP'); gl.bindBuffer(gl.ARRAY_BUFFER, this.quad); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0);
      gl.uniform3fv(B.u.uTop, this.theme.top); gl.uniform3fv(B.u.uBot, this.theme.bot); gl.uniform3fv(B.u.uGlow, this.theme.glow); gl.uniform1f(B.u.uAsp, asp);
      const f = V.norm(V.sub(cam.target, cam.eye)), r = V.norm(V.cross(f, [0, 1, 0])), U = B.u;
      gl.uniform3fv(U.uEye, cam.eye); gl.uniform3fv(U.uF, f); gl.uniform3fv(U.uR, r); gl.uniform3fv(U.uU, V.cross(r, f));
      gl.uniform1f(U.uT, Math.tan(cam.fov / 2)); gl.uniform1f(U.uTime, (performance.now() / 1000) % 600); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
    gl.useProgram(this.lit.p);
    const eye = cam.eye;
    // ground (opaque + alpha blended floor)
    gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    for (const it of items) if (it.layer === 'ground') { gl.depthMask(it.zwrite !== false); this._drawItem(it, vp, eye); }
    // planar shadows with stencil (no double darkening)
    if (opts.shadows) {
      const L = V.norm(opts.lightDir), sh = new Float32Array(16);
      // project onto y=0.004 along light direction L (pointing from light to scene, L[1]<0): x' = x - y*Lx/Ly
      sh[0] = 1; sh[5] = 0; sh[10] = 1; sh[15] = 1; sh[4] = -L[0] / L[1]; sh[6] = -L[2] / L[1]; sh[13] = .0016;
      const S = this.sh; gl.useProgram(S.p); gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.EQUAL, 0, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR); gl.depthMask(false);
      gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-2, -2);
      gl.uniformMatrix4fv(S.u.uVP, false, vp); gl.uniformMatrix4fv(S.u.uSh, false, sh); gl.uniform1f(S.u.uA, opts.shadowAlpha || .3);
      for (const it of items) if (it.shadow && !it.skinned) {
        const l = gl.getAttribLocation(S.p, 'aPos'); gl.bindBuffer(gl.ARRAY_BUFFER, it.mesh.b ? it.mesh.b.pos : it.mesh.vp); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 3, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, it.mesh.ib); gl.uniformMatrix4fv(S.u.uModel, false, it.model); gl.drawElements(gl.TRIANGLES, it.mesh.n, gl.UNSIGNED_SHORT, 0);
      }
      for (const it of items) if (it.shadow && it.skinned) {
        const K = this.sksh; gl.useProgram(K.p); this._noAttribs();
        this._attribs(this.shAttr, [[it.mesh.b.pos, 3], [it.mesh.b.bi, 4], [it.mesh.b.bw, 4]]);
        gl.uniform4fv(this.shDQ, this.dq); gl.uniformMatrix4fv(K.u.uVP, false, vp); gl.uniformMatrix4fv(K.u.uSh, false, sh); gl.uniform1f(K.u.uA, opts.shadowAlpha || .3);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, it.mesh.ib); gl.drawElements(gl.TRIANGLES, it.mesh.n, gl.UNSIGNED_SHORT, 0);
        this._noAttribs(); gl.useProgram(S.p);
      }
      gl.disable(gl.STENCIL_TEST); gl.disable(gl.POLYGON_OFFSET_FILL); gl.useProgram(this.lit.p);
    }
    // opaque
    gl.depthMask(true); gl.disable(gl.BLEND); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK);
    for (const it of items) if (!it.fig && !it.hair && it.layer !== 'ground' && !it.additive && (it.alpha == null || it.alpha >= .999)) this._drawItem(it, vp, eye);
    // figure: depth first, then colour, so only the front-most surface is blended (no see-through overlaps)
    const figs = items.filter((it) => it.fig);
    if (figs.length) {
      gl.useProgram(this.fg.p); this._noAttribs();
      if (opts.mus) gl.uniform4fv(this.fgMus, opts.mus);
      gl.uniform4fv(this.fgDQ, this.dq);
      gl.disable(gl.CULL_FACE);
      gl.colorMask(false, false, false, false);
      for (const it of figs) this._drawFig(it, vp, eye);
      gl.colorMask(true, true, true, false);
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      for (const it of figs) this._drawFig(it, vp, eye);
      gl.colorMask(true, true, true, true); gl.depthMask(true); gl.disable(gl.BLEND); gl.enable(gl.CULL_FACE);
      this._noAttribs();
    }
    const hair = items.filter((it) => it.hair);
    if (hair.length) this._drawHair(hair, vp, eye);
    gl.useProgram(this.lit.p);
    // transparent, far to near, back faces then front faces
    const tr = items.filter(it => !it.fig && !it.hair && it.layer !== 'ground' && !it.additive && it.alpha != null && it.alpha < .999 && it.alpha > .002);
    tr.forEach(it => { const c = it.center || [it.model[12], it.model[13], it.model[14]]; it._d = V.len(V.sub(c, eye)); });
    tr.sort((a, b) => b._d - a._d);
    gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    for (const it of tr) { gl.cullFace(gl.FRONT); this._drawItem(it, vp, eye); gl.cullFace(gl.BACK); this._drawItem(it, vp, eye); }
    // additive meshes (bandha rings)
    gl.disable(gl.CULL_FACE); gl.disable(gl.DEPTH_TEST); gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    for (const it of items) if (it.additive) this._drawItem(it, vp, eye);
    // sprites
    if (sprites && sprites.n) {
      const S = this.sp; gl.useProgram(S.p); gl.blendFunc(gl.ONE, gl.ONE);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.spBuf); gl.bufferData(gl.ARRAY_BUFFER, sprites.data.subarray(0, sprites.n * 66), gl.DYNAMIC_DRAW);
      const st = 11 * 4, at = (n, sz, off) => { const l = gl.getAttribLocation(S.p, n); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, sz, gl.FLOAT, false, st, off * 4); };
      at('aC', 2, 0); at('aCen', 3, 2); at('aCol', 4, 5); at('aS', 2, 9);
      gl.uniformMatrix4fv(S.u.uVP, false, vp);
      const f = V.norm(V.sub(cam.target, eye)), r = V.norm(V.cross(f, [0, 1, 0])), up = V.cross(r, f);
      gl.uniform3fv(S.u.uR, r); gl.uniform3fv(S.u.uU, up);
      gl.drawArrays(gl.TRIANGLES, 0, sprites.n * 6);
    }
    gl.depthMask(true); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST);
    return { vp, asp };
  }
}
// sprite batch helper: Float32Array stride 11 (corner2, centre3, rgba4, size, type)
export class SpriteBatch {
  constructor(max = 256) { this.data = new Float32Array(max * 6 * 11); this.n = 0; this.max = max; }
  clear() { this.n = 0; }
  add(c, size, rgba, type = 0) {
    if (this.n >= this.max) return;
    const C = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]; let o = this.n * 66;
    for (const k of C) { this.data.set([k[0], k[1], c[0], c[1], c[2], rgba[0], rgba[1], rgba[2], rgba[3], size, type], o); o += 11; }
    this.n++;
  }
}
