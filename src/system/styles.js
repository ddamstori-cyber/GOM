// 유리, 모형, 도면 스타일. 우주 스타일은 main.js 와 shaders.js 에 있다.
import * as THREE from 'three';
import { NOISE } from './shaders.js';

const VERT = `varying vec3 vO,vN,vP;void main(){vO=position;vN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
const FLAT = `varying vec2 vU;void main(){vU=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
import { createDisc, growSeeds, DISC, DISC_TILT } from './cast.js';
export const FLOOR = -2.7;
const HEAD = `varying vec3 vO,vN,vP;uniform float uT,uAct;uniform vec3 uSun,cBg,cSol,cOn,cOff,cLine;uniform vec4 uBody[NB],uStars[NS];uniform vec3 uStarC[NS],uBodyC[NB];float sil(vec3 c){return step(c.r,c.b);}
uniform float uActs[NB],uIs[NB],uPow;uniform int uMe;
vec3 nearStar(vec3 p,float k){vec3 s=vec3(0.);for(int i=0;i<NS;i++){vec3 d=uStars[i].xyz-p;s+=uStarC[i]*uStars[i].w/(1.+dot(d,d)*k);}return s;}`;

/* ================= 유리 ================= */
const GLASS_WORLD = `${HEAD}
float panel(vec3 d,vec3 c,vec3 u,vec3 v,float w,float h){float k=dot(d,c);if(k<=0.)return 0.;vec2 p=vec2(dot(d,u),dot(d,v))/k;return smoothstep(w,w*.82,abs(p.x))*smoothstep(h,h*.82,abs(p.y));}
vec3 studio(vec3 d){vec3 c=mix(cBg*.8,cBg*2.6+vec3(.004,.006,.010),smoothstep(-.3,.9,d.y));
 vec3 a=normalize(vec3(-.55,.70,.46)),u=normalize(cross(vec3(0.,1.,0.),a)),v=cross(a,u);c+=vec3(.78,.88,1.)*1.25*panel(d,a,u,v,.42,.26);
 a=normalize(vec3(.85,.36,-.40));u=normalize(cross(vec3(0.,1.,0.),a));v=cross(a,u);c+=vec3(.62,.74,1.)*.55*panel(d,a,u,v,.10,.70);return c;}
vec3 tintOf(int i){return mix(cOff,cOn,uActs[i]);}
vec3 floorCol(vec3 p){vec3 c=cBg*1.15;
 for(int s=0;s<NS;s++){vec3 D=uStars[s].xyz-p;float dl=length(D);vec3 L=D/dl;float at=uStars[s].w*max(0.,1./(1.+dl*dl*.075)-.03);if(at<=0.)continue;
 vec3 T=vec3(1.),ca=vec3(0.);
 for(int i=0;i<NB;i++){if(uIs[i]>.5)continue;vec3 b=uBody[i].xyz-p;float t=dot(b,L);if(t<0.||t>dl)continue;float q=length(b-L*t)/uBody[i].w;if(q>1.)continue;
  float in_=smoothstep(1.,.72,q),k=uActs[i];vec3 c=tintOf(i);T*=mix(vec3(1.),c*mix(.45,.40,k),in_);
  ca+=mix(c,c*c*1.9,k)*in_*(pow(1.-q,2.2)*mix(.7,5.5,k)+exp(-pow((q-.84)*13.,2.))*mix(.35,1.3,k)+mix(.12,.42,k));}
 c+=uStarC[s]*at*(T*.34)+(ca*mix(vec3(1.,.94,.86),vec3(.88,.94,1.),sil(uStarC[s])))*at*2.1;}
 const vec3 S=vec3(-.196,.950,.243);vec3 T2=vec3(1.),c2=vec3(0.);   /* 전시장 천장 조명: 구슬 아래로 색이 비친다 */
 for(int i=0;i<NB;i++){if(uIs[i]>.5)continue;vec3 b=uBody[i].xyz-p;float q=length(b-S*dot(b,S))/uBody[i].w;if(q>1.25)continue;float k=uActs[i],e=smoothstep(1.25,.80,q);
  T2*=1.-e*mix(.85,.70,k);c2+=tintOf(i)*e*(mix(.05,.16,k)+pow(max(0.,1.-q),1.8)*mix(.25,1.15,k)+exp(-pow((q-.80)*9.,2.))*mix(.10,.30,k));}
 c+=vec3(.020,.023,.032)*T2+c2*.62;
 return mix(cBg,c,exp(-dot(p.xz,p.xz)*.0042*FAR));}
vec3 trace(vec3 ro,vec3 rd,int me){float best=1e5;int id=-1;
 for(int i=0;i<NB;i++){if(i==me)continue;vec3 o=ro-uBody[i].xyz;float b=dot(o,rd),h=b*b-dot(o,o)+uBody[i].w*uBody[i].w;if(h>0.){float t=-b-sqrt(h);if(t>.01&&t<best){best=t;id=i;}}}
 if(id>=0){vec3 C=uBody[id].xyz,tn=tintOf(id);
  vec3 p=ro+rd*best,n=normalize(p-C);if(uIs[id]>.5){float m=max(dot(n,-rd),0.);return mix(uBodyC[id]*1.1,mix(vec3(1.,.93,.78),vec3(.86,.93,1.),sil(uBodyC[id]))*2.6,m*m);}
  float f=pow(1.-max(dot(n,-rd),0.),3.);return tn*tn*(.30+.75*max(dot(n,normalize(uSun-p)),0.))+studio(reflect(rd,n))*(.10+.6*f);}
 if(rd.y<-.002){float t=(${FLOOR.toFixed(2)}-ro.y)/rd.y;if(t>0.)return mix(studio(rd),floorCol(ro+rd*t),smoothstep(60./sqrt(FAR),18./sqrt(FAR),t));}
 return studio(rd);}`;
const N3 = NOISE.replace('i<5', 'i<3');
const GLASS_BODY = `${GLASS_WORLD}${N3}uniform float uSeed;uniform mat3 uRot;
void main(){vec3 C=vec3(0.);float R=1.;for(int i=0;i<NB;i++)if(i==uMe){C=uBody[i].xyz;R=uBody[i].w;}
 vec3 N=normalize(vN),V=normalize(cameraPosition-vP),L=normalize(uSun-C);float cs=max(dot(N,V),0.),fr=.04+.96*pow(1.-cs,5.);
 vec3 refl=trace(vP+N*.01,reflect(-V,N),uMe);
 vec3 r1=refract(-V,N,1./1.46);float len=max(0.,-2.*dot(vP-C,r1));vec3 P2=vP+r1*len,N2=-(P2-C)/R,r2=refract(r1,N2,1.46);if(dot(r2,r2)<.1)r2=reflect(r1,N2);
 vec3 back=trace(P2,r2,uMe);float l=len/R;
 vec3 acc=vec3(0.);float tr=1.;float thru=pow(max(dot(r2,L),0.),5.);
 for(int i=0;i<13;i++){vec3 p=(vP-C)/R+r1*l*(float(i)+.5)/13.;float rr=length(p);vec3 q=uRot*p;
  float a=1.5*(1.-rr)+uT*.10,c0=cos(a),s0=sin(a);q.xz=mat2(c0,-s0,s0,c0)*q.xz;
  vec3 w=vec3(n3(q*2.1+uSeed),n3(q*2.1+uSeed+7.),n3(q*2.1+uSeed+13.));float n=fbm(q*vec3(1.7,3.1,1.7)+w*1.7+uSeed);
  float th=smoothstep(.034,.0,abs(n-.44))+.6*smoothstep(.022,.0,abs(n-.34)),body=smoothstep(.40,.62,n)*.16;float ed=smoothstep(1.,.78,rr);
  float lit=.35+.85*max(dot(normalize(p+L*.6),L),0.);
  float dA=(th*1.5+body)*ed*l*.13;acc+=tr*mix(cOn*1.25,vec3(.72,.92,1.),th*.55)*lit*dA*.40;tr*=exp(-dA*1.4);}
 vec3 tA=exp(-(vec3(1.02)-cOn*1.55)*l*.85);vec3 act=back*tA*tr+acc+cOn*thru*.8;
 for(int j=0;j<2;j++){float sc=j==0?5.:9.;vec3 q=uRot*((vP-C)/R+r1*l*(j==0?.32:.6))*sc+uSeed,id=floor(q);vec3 k=vec3(h(id),h(id+7.),h(id+13.));float bd=length(fract(q)-.5-.25*(k-.5))/(.05+.10*k.x);if(k.y>.62)acc+=vec3(.8,.95,1.)*(smoothstep(1.,.86,bd)*smoothstep(.55,.95,bd)*.55+smoothstep(.35,.0,length(fract(q)-.5-.25*(k-.5)-vec3(-.02,.03,.02))/(.05+.10*k.x))*.8);}
 float cloud=fbm(uRot*N*1.6+uSeed);float wrap=.5+.5*dot(N,L);
 vec3 milk=cOff*(.17+.58*wrap*wrap+.14*cloud)+cSol*pow(max(dot(-V,L),0.),3.)*.35*(1.-cs*.3);
 vec3 ina=mix(back,milk,.80+.10*cloud);
 vec3 c=mix(ina,act,uAct);
 vec3 ref=mix(refl*.55+studio(reflect(-V,normalize(N+(cloud-.5)*.12)))*.2,refl,uAct);
 c=mix(c,ref,fr*mix(.75,1.,uAct))+ref*.05;
 float sp=pow(max(dot(reflect(-V,N),normalize(uSun-vP)),0.),mix(40.,420.,uAct));c+=cSol*sp*mix(.35,5.,uAct);
 c+=mix(vec3(.05),cOn*.55+vec3(.10,.02,.12)*(sin(cs*22.)*.5+.5),uAct)*pow(1.-cs,2.6);
 gl_FragColor=vec4(c,1.);}`;
const GLASS_SOL = `${GLASS_WORLD}${N3}
void main(){vec3 C=uSun,N=normalize(vN),V=normalize(cameraPosition-vP);float cs=max(dot(N,V),0.),f=pow(1.-cs,4.);
 float core=pow(cs,2.6),n=fbm(vO*2.4+vec3(0.,uT*.12,0.));
 vec3 c=cSol*(.22+.72*cs)+mix(vec3(1.,.80,.50),vec3(.70,.83,1.),sil(cSol))*core*(.62+.7*n)+mix(vec3(1.,.97,.9),vec3(1.),sil(cSol))*pow(cs,16.)*1.3;
 c+=studio(reflect(-V,N))*(.10+f*.8)+cSol*f*.6;gl_FragColor=vec4(c*mix(.42,1.,uPow),1.);}`;
const GLASS_FLOOR = `${GLASS_WORLD}void main(){vec3 V=normalize(cameraPosition-vP);float f=pow(1.-max(V.y,0.),4.);vec3 c=floorCol(vP);
 vec3 r=trace(vP+vec3(0.,.01,0.),reflect(-V,vec3(0.,1.,0.)),-1);r=min(r,vec3(.36));float far=exp(-dot(vP.xz,vP.xz)*.0030*FAR);c+=(r-studio(reflect(-V,vec3(0.,1.,0.)))*.9)*(.07+.38*f)*far;gl_FragColor=vec4(max(c,0.),1.);}`;
const GLASS_BEAD = `${HEAD}void main(){vec3 N=normalize(vN),V=normalize(cameraPosition-vP);float c=max(dot(N,V),0.);vec3 k=mix(vec3(.9,.95,1.),cSol,.35)*(.18+.9*pow(1.-c,1.6))+vec3(1.)*pow(max(dot(reflect(-V,N),normalize(vec3(-.55,.7,.46))),0.),40.)*2.5+cSol*pow(c,6.)*.5;gl_FragColor=vec4(k,1.);}`;
const GLOW = `varying vec2 vU;uniform vec3 cSol;uniform float uPow;void main(){float r=length(vU);float k=uPow*(exp(-r*5.6)*.50+exp(-r*2.4)*.11)*smoothstep(1.,.55,r);gl_FragColor=vec4(cSol*k,1.);}`;

/* ================= 건축 모형 ================= */
const MODEL_WORLD = `${HEAD}const vec3 K=vec3(-.462,.800,.384);
float soft(vec3 ro,vec3 rd,vec4 s,float k,float mx){vec3 oc=s.xyz-ro;float t=dot(oc,rd);if(t<0.||t>mx)return 1.;float q=length(oc-rd*t),p=.10+t*k;return smoothstep(s.w-p*.75,s.w+p,q);}
float keySh(vec3 p,int me){float s=1.;for(int i=0;i<NB;i++){if(i==me)continue;s*=mix(1.,soft(p,K,uBody[i],.20,1e4),.92);}return s;}
float solSh(vec3 p,int me,vec3 sun){vec3 D=sun-p;float l=length(D);float s=1.;for(int i=0;i<NB;i++){if(i==me||uIs[i]>.5)continue;s*=mix(1.,soft(p,D/l,uBody[i],.16,l),.85);}return s;}
float ao(vec3 p,vec3 n,int me){float o=0.;for(int i=0;i<NB;i++){if(i==me)continue;vec3 d=uBody[i].xyz-p;float l=length(d);o+=max(dot(n,d/l),0.)*uBody[i].w*uBody[i].w/(l*l);}return clamp(1.-o*.95,0.,1.);}
vec3 lightOn(vec3 base,vec3 p,vec3 n,int me){float sh=keySh(p,me),a=ao(p,n,me);
 float key=max(dot(n,K),0.)*sh;vec3 amb=mix(vec3(.40,.375,.36),vec3(.50,.52,.56),n.y*.5+.5)*a;
 vec3 sol=vec3(0.);for(int s=0;s<NS;s++){vec3 D=uStars[s].xyz-p;float d2=dot(D,D),at=max(0.,1./(1.+d2*.16)-.02);if(at>0.)sol+=uStarC[s]*uStars[s].w*max(dot(n,D/sqrt(d2)),0.)*solSh(p,me,uStars[s].xyz)*2.*at;}return base*(amb+vec3(.66,.645,.61)*key+sol);}`;
const MODEL_FLOOR = `${MODEL_WORLD}${N3}void main(){float sh=keySh(vP,-1),a=ao(vP,vec3(0.,1.,0.),-1);float pf=length(fwidth(vP.xz)),pg=(n3(vP*34.)*.5+n3(vec3(vP.x*90.,1.,vP.z*22.))*.5-.5)*smoothstep(.05,.008,pf);float near=exp(-dot(vP.xz,vP.xz)*.0022*FAR);
 vec3 sc=mix(vec3(.50,.485,.50),vec3(1.),sh)*mix(vec3(.55,.53,.52),vec3(1.),a);sc=mix(vec3(1.),sc,near);
 sc*=1.+pg*.055;vec3 gl=vec3(0.);for(int s=0;s<NS;s++){vec3 D=uStars[s].xyz-vP;float at=max(0.,1./(1.+dot(D,D)*.17)-.02);if(at>0.)gl+=uStarC[s]*uStars[s].w*at*solSh(vP,-1,uStars[s].xyz);}
 vec3 c=cBg*sc+cBg*gl*.95*mix(.35,1.,1.-sh*.4);gl_FragColor=vec4(c,1.);}`;
const MODEL_BODY = `${MODEL_WORLD}${N3}uniform float uSeed,uLay;
void main(){vec3 n=normalize(vN);vec3 o=normalize(vO);bool tread=abs(n.y)>.5;vec3 G=tread?vec3(0.,sign(n.y),0.):normalize(vec3(vP.x-uC.x,0.,vP.z-uC.z));
 float y=(vO.y*.5+.5)*uLay,L0=floor(y-(tread?sign(n.y)*.02:0.)),fy=fract(y);
 float on=smoothstep(0.,.06,uAct*1.08-(L0+.5+.35*sin(atan(vO.z,vO.x)*2.+L0))/uLay);
 vec3 d=normalize(vec3(vO.x,0.,vO.z)+1e-4);float ln=fbm(vec3(d.x*1.25,L0*.17,d.z*1.25)+uSeed);
 vec3 paint=mix(cOn,mix(cOn,vec3(1.),.52),smoothstep(.455,.462,ln));vec3 base=mix(cOff,paint,on);
 vec3 gp=vec3(vO.x,vO.y*3.2,vO.z);float gr=n3(gp*70.)*.5+n3(gp*160.)*.5,fib=n3(vec3(atan(vO.z,vO.x)*38.,vO.y*220.,uSeed));base*=.955+.05*h(vec3(L0,uSeed,1.))+(gr-.5)*.075+(tread?0.:(fib-.5)*.07);vec3 c=lightOn(base,vP+G*.01,G,uMe);
 if(!tread)c*=mix(.70,1.,smoothstep(0.,.16,fy))*mix(.90,1.,smoothstep(1.,.90,fy));gl_FragColor=vec4(c,1.);}`.replace('uniform float uSeed,uLay;', 'uniform float uSeed,uLay;uniform vec3 uC;');
const BRASS = `${MODEL_WORLD}${N3}void main(){vec3 n=normalize(vN);float br=n3(vec3(length(vP.xz)*150.,vP.y*150.,atan(vP.z,vP.x)*8.));n=normalize(n+(br-.5)*.16);vec3 V=normalize(cameraPosition-vP);float sh=keySh(vP,-1);vec3 r=reflect(-V,n);
 float s=pow(max(dot(r,K),0.),26.)*sh,b=smoothstep(-.4,.9,r.y);vec3 c=cLine*(.34+.72*b*mix(.65,1.,sh))+vec3(1.,.88,.62)*s*.75+cLine*1.1*nearStar(vP,.25);gl_FragColor=vec4(c,1.);}`;
const MODEL_SOL = `${MODEL_WORLD}void main(){vec3 n=normalize(vN),V=normalize(cameraPosition-vP);float c=max(dot(n,V),0.);gl_FragColor=vec4(mix(cSol*mix(vec3(1.,.90,.80),vec3(1.),sil(cSol)),mix(vec3(1.,.93,.74),vec3(.95,.98,1.),sil(cSol)),smoothstep(.25,1.,c))*mix(.72,1.02,uPow),1.);}`;
const MODEL_HALO = `varying vec2 vU;uniform vec3 cSol;uniform float uPow;void main(){float r=length(vU);float a=uPow*exp(-r*4.2)*.85*smoothstep(1.,.5,r);gl_FragColor=vec4(mix(cSol,mix(vec3(1.,.95,.82),vec3(.93,.97,1.),step(cSol.r,cSol.b)),exp(-r*7.)),a);}`;

/* ================= 청사진 ================= */
const LINE = `float ln(float x,float w){float f=fwidth(x);return 1.-smoothstep(w,w+1.,abs(x)/max(f,1e-5));}
float rep(float x,float w,float f){return 1.-smoothstep(w,w+1.,abs(fract(x-.5)-.5)/max(f,1e-5));}`;
const PRINT_PLANE = (orbits) => `${HEAD}${LINE}uniform vec2 uAt[${orbits.length}];
float hs(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){vec2 p=vP.xz;float r=length(p),a=atan(p.y,p.x);vec2 f=fwidth(p);float fade=smoothstep(30./sqrt(FAR),12./sqrt(FAR),r);
 float g1=max(rep(p.x,.0,f.x),rep(p.y,.0,f.y)),g5=max(rep(p.x/5.,.2,f.x/5.),rep(p.y/5.,.2,f.y/5.));
 float k=g1*.10*smoothstep(.35,.05,max(f.x,f.y))+g5*.22;
 k=max(k,max(ln(p.x,.2),ln(p.y,.2))*.55*step(r,14./sqrt(FAR)));
 ${orbits.map(({ R }, i) => `{vec2 p=vP.xz-uAt[${i}];float r=length(p),a=atan(p.y,p.x);float d=r-${R.toFixed(2)};float dash=smoothstep(.0,.06,abs(fract(a*${(R * 9).toFixed(0)}./6.28318)-.5)-.16);k=max(k,ln(d,.6)*dash*1.6);
  float deg=a*57.29578,fa=57.29578/r*max(f.x,f.y);float t5=rep(deg/10.,.35,fa/10.)*step(0.,d)*step(d,.22),t30=rep(deg/30.,.6,fa/30.)*step(0.,d)*step(d,.42);k=max(k,max(t5*1.1,t30*1.6));}`).join('\n')}
 gl_FragColor=vec4(mix(cBg,cLine*1.0+cLine*max(k-1.,0.)*.9,clamp(k,0.,1.)*fade)*(1.+(hs(floor(gl_FragCoord.xy*.7))-.5)*.05),1.);}`;
const PRINT_BODY = `${HEAD}${LINE}uniform float uDen;
void main(){vec3 o=normalize(vO),N=normalize(vN);float lat=asin(clamp(o.y,-1.,1.))/3.14159,lo=atan(o.z,o.x)/6.28318;float fl=min(fwidth(lo),fwidth(fract(lo+.5)));
 float cl=sqrt(max(0.,1.-o.y*o.y));float a=rep(lat*uDen,.35,fwidth(lat)*uDen);
 float m1=rep(lo*uDen,.35,fl*uDen)*step(.50,cl),m2=rep(lo*uDen*.5,.35,fl*uDen*.5)*step(.20,cl);
 float g=max(a,max(m1,m2));vec3 L=normalize(uSun-vP);float dk=smoothstep(.02,-.02,dot(N,L));
 vec2 s=gl_FragCoord.xy/uPx;float ht=(1.-smoothstep(.5,1.4,abs(mod(s.x+s.y,7.)-3.5)))*dk;
 float sweep=smoothstep(-.02,.02,uAct*1.1-(o.y*.5+.5));
 vec3 c=mix(cBg,cOn,max(g*.80,ht*.42)*sweep);gl_FragColor=vec4(c,1.);}`.replace('uniform float uDen;', 'uniform float uDen,uPx;');
const PRINT_RING = `varying vec2 vU;uniform vec3 cOn,cOff,cSol;uniform float uAct,uT,uSol,uPow;void main(){vec2 p=vU*2.;float r=length(p),f=fwidth(r);
 if(uSol>.5){float a=atan(p.y,p.x)/6.28318+uT*.006,x=a*24.;float id=mod(floor(x+.5),2.);float w=abs(fract(x-.5)-.5)/24.*6.28318*r;float ray=(1.-smoothstep(f*.8,f*1.8,w))*step(1.16,r)*step(r,mix(1.+.72*sqrt(uPow),1.+.40*sqrt(uPow),id));
  float c=1.-smoothstep(f*.8,f*1.8,abs(r-1.06));gl_FragColor=vec4(cSol,max(ray,c));return;}
 gl_FragColor=vec4(mix(cOff,cOn,uAct),1.-smoothstep(f*mix(1.0,1.3,uAct),f*mix(2.0,2.3,uAct),abs(r-1.)));}`;
const PLAIN = `${HEAD}void main(){gl_FragColor=vec4(cSol,1.);}`;

/* 층층이 쌓은 모형 구 */
function layered(n) {
  const pts = [], y = i => -1 + 2 * i / n, rad = i => Math.sqrt(Math.max(0, 1 - ((i + 0.5) / n * 2 - 1) ** 2));
  pts.push(new THREE.Vector2(0, -1)); for (let i = 0; i < n; i++) { pts.push(new THREE.Vector2(rad(i), y(i)), new THREE.Vector2(rad(i), y(i + 1))); } pts.push(new THREE.Vector2(0, 1));
  const g = new THREE.LatheGeometry(pts, 96).toNonIndexed(); g.computeVertexNormals(); return g;
}
function numberSprite(n, color) {
  const c = document.createElement('canvas'); c.width = c.height = 96; const x = c.getContext('2d'); x.fillStyle = x.strokeStyle = color; x.beginPath(); x.arc(30, 66, 11, 0, 7); x.fill();
  x.font = '600 42px sans-serif'; x.fillText(n, 48, 46); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false }));
}

/* 페이크 항성: 스타일마다 다른 거울. 스스로 빛나지 않는다 */
const GLASS_FAKE = `${GLASS_WORLD}uniform float uLent;uniform vec3 cLent;void main(){vec3 N=normalize(vN),V=normalize(cameraPosition-vP),L=normalize(uSun-vP);float f=pow(1.-max(dot(N,V),0.),4.),k=smoothstep(-.2,.95,dot(N,L));vec3 c=trace(vP+N*.01,reflect(-V,N),uMe)*mix(vec3(.80,.84,.90),vec3(1.),f)+cLent*uLent*k*k*(.26+f*.5)+vec3(.02,.024,.03);gl_FragColor=vec4(c,1.);}`;
const MODEL_FAKE = `${MODEL_WORLD}uniform float uLent;uniform vec3 cLent;void main(){vec3 n=normalize(vN),V=normalize(cameraPosition-vP),r=reflect(-V,n);vec3 c=mix(cBg*.42,vec3(.97,.965,.95),smoothstep(-.10,.75,r.y));if(r.y<0.)c=mix(cBg*.42,cBg*.80,smoothstep(0.,-.6,r.y));
 float best=1e5;for(int i=0;i<NB;i++){if(i==uMe)continue;vec3 o=uBody[i].xyz-vP;float t=dot(o,r);if(t<0.||t>best)continue;float q=length(o-r*t)/uBody[i].w,a=smoothstep(1.05,.93,q);if(a>0.){c=mix(c,uIs[i]>.5?mix(uBodyC[i],vec3(1.),.35):mix(cOff*.8,cOn,uActs[i]),a);best=t;}}
 float k=max(dot(n,normalize(uSun-vP)),0.);c=mix(c,cLent,k*k*uLent*.45)+vec3(1.)*pow(max(dot(r,K),0.),90.)*.8;c*=mix(.72,1.,ao(vP,n,uMe));gl_FragColor=vec4(c,1.);}`;
const PRINT_FAKE = `${HEAD}uniform float uPx,uLent;uniform vec3 cLent;void main(){vec3 N=normalize(vN),L=normalize(uSun-vP);vec2 s=gl_FragCoord.xy/uPx;float d=dot(N,L),ht=1.-smoothstep(.5,1.4,abs(mod(s.x+s.y,7.)-3.5));gl_FragColor=vec4(mix(mix(cBg,cOff,ht*.42*smoothstep(.02,-.02,d)),cLent,smoothstep(.55,.57,d)*uLent*.8),1.);}`;
const PRINT_FAKE_RING = `varying vec2 vU;uniform vec3 cOn;void main(){vec2 p=vU*2.;float r=length(p),f=fwidth(r),x=atan(p.y,p.x)/6.28318*36.;float a=1.-smoothstep(f*1.1,f*2.1,abs(r-1.)),b=(1.-smoothstep(f*.8,f*1.8,abs(r-1.10)))*smoothstep(.0,.08,abs(fract(x)-.5)-.2);gl_FragColor=vec4(cOn,max(a,b));}`;

/* 등대의 빛줄기에 닿으면 밝아진다 */
const HIT = f => f.replace('void main()', 'uniform float uHit;void main()').replace(/gl_FragColor=vec4\(c,1\.\);\}$/, 'gl_FragColor=vec4(c*(1.+uHit*.6)+cSol*uHit*.05,1.);}');
/* 줄무늬 행성: 재질마다 가로 줄만 남긴다 */
const swap = (f, a, b) => { if (!f.includes(a)) throw new Error('줄무늬 자리를 못 찾음: ' + a); return f.replace(a, b); };
const BODY = { 유리: HIT(GLASS_BODY), 모형: HIT(MODEL_BODY), 도면: HIT(PRINT_BODY) };
const BAND = { 유리: swap(BODY.유리, 'float n=fbm(q*vec3(1.7,3.1,1.7)+w*1.7+uSeed);', 'float n=.44+.20*sin(q.y*12.+w.x*1.1);'), 모형: swap(BODY.모형, 'smoothstep(.455,.462,ln)', 'mod(L0,2.)'), 도면: swap(BODY.도면, 'float g=max(a,max(m1,m2));', 'float g=a;') };

export function createStyle(name, { scene, bodies, orbits, paths = [], shared, NB, NS, far }) {
  const defines = { NB, NS, FAR: far.toFixed(5) };   // FAR: 성계가 넓어진 만큼 바닥이 멀리까지 보이게
  const pal = window.스타일색[name], col = h => ({ value: new THREE.Color(h) });
  const base = { ...shared, cBg: col(pal.배경), cSol: col(pal.솔), cOn: col(pal.활성), cOff: col(pal.비활성), cLine: col(pal.궤도) };
  const tone = { 금색: new THREE.Color(pal.솔), 은색: new THREE.Color(pal.은색) }, own = b => ({ cSol: { value: tone[b.hue] } });
  base.uStarC = { value: bodies.filter(b => b.star).map(b => tone[b.hue]) }; base.uBodyC = { value: bodies.map(b => tone[b.hue]) }; if (!base.uStarC.value.length) base.uStarC.value.push(tone.금색);
  const mat = (frag, extra = {}, opt = {}) => new THREE.ShaderMaterial({ defines, vertexShader: VERT, fragmentShader: frag, uniforms: { uMe: { value: -1 }, uAct: { value: 0 }, uPow: { value: 1 }, ...base, ...extra }, ...opt });
  const flat = (frag, extra = {}, opt = {}) => new THREE.ShaderMaterial({ vertexShader: FLAT, fragmentShader: frag, uniforms: { uPow: { value: 1 }, ...base, ...extra }, transparent: true, depthWrite: false, ...opt });
  const env = new THREE.Group(), skins = [], sph = new THREE.SphereGeometry(1, 96, 64), quad = new THREE.PlaneGeometry(2, 2), plane = new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2);
  scene.add(env); const rings = []; const ring = (o, m) => { m.userData.R = o.R; env.add(m); rings.push([o.sys, m]); };   // 궤도는 자기 성계를 따라 움직인다
  const lent = b => ({ uLent: b.fake.u.uP, cLent: { value: tone[b.from.hue] }, uSun: { value: b.from.g.position } });
  const satPos = (b, j, t, m) => { const a = t * (0.8 - j * 0.08) + j * 1.9, o = b.r * (1.4 + j * 0.16), k = 0.25 + (j % 3) * 0.2 - 0.2; m.position.set(Math.cos(a) * o, Math.sin(a) * o * Math.sin(k), Math.sin(a) * o * Math.cos(k)); };
  const add = (b, group, tick) => { b.g.add(group); skins.push({ b, group, tick }); };

  /* 별도 궤도. 모형은 휘어진 황동 줄, 나머지는 선 */
  paths.forEach(({ pts }) => { if (name === '모형') { env.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.slice(0, 720).filter((_, i) => i % 5 === 0), true), 700, 0.035, 8, true), mat(BRASS))); return; }
    const P = name === '도면' ? pts.slice(0, 720).flatMap((p, i) => i % 3 === 2 ? [] : [p, pts[i + 1]]) : pts, m = new THREE.LineBasicMaterial({ color: name === '도면' ? pal.활성 : pal.궤도, transparent: true, opacity: name === '도면' ? 0.55 : 1, depthWrite: false }); env.add(new (name === '도면' ? THREE.LineSegments : THREE.Line)(new THREE.BufferGeometry().setFromPoints(P), m)); });
  /* 원반: 유리는 빛나는 먼지, 모형은 종이 고리와 황동 테, 도면은 동심원 */
  const annul = (r, a, b) => new THREE.RingGeometry(a / 4.7 * DISC * r, b / 4.7 * DISC * r, 128, 1).rotateX(-Math.PI / 2), discOf = b => {
    if (!b.disc) return null; if (name === '유리') return createDisc({ r: b.r, uT: shared.uT, tint: tone[b.hue], at: b.g.position });
    const g = new THREE.Group(), seedM = name === '모형' ? mat(BRASS) : new THREE.MeshBasicMaterial({ color: pal.활성 }); g.rotation.set(DISC_TILT, 0, -DISC_TILT * 0.6);
    [[1.8, 2.42], [2.82, 3.35], [3.75, 4.6]].forEach(([p, q], j) => {
      if (name === '모형') { const c = tone[b.hue].clone().lerp(new THREE.Color('#ffffff'), 0.35 + j * 0.22); g.add(new THREE.Mesh(annul(b.r, p, q), new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide }))); [p, q].forEach(k => g.add(new THREE.Mesh(new THREE.TorusGeometry(k / 4.7 * DISC * b.r, 0.014, 8, 128).rotateX(Math.PI / 2), seedM))); }
      else for (let k = p; k <= q + 0.01; k += (q - p) / (j + 1.999)) { const R = k / 4.7 * DISC * b.r; g.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(Array.from({ length: 128 }, (_, i) => new THREE.Vector3(Math.cos(i / 64 * Math.PI) * R, 0, Math.sin(i / 64 * Math.PI) * R))), new THREE.LineBasicMaterial({ color: tone[b.hue], transparent: true, opacity: 0.8 }))); }
    });
    const seeds = [0, 1, 2].map(() => { const q = new THREE.Mesh(sph, seedM); g.add(q); return q; }); return { g, tick: t => growSeeds(seeds, b.r, t) };
  };
  bodies.forEach(b => { const d = discOf(b); if (d) add(b, d.g, (dt, t) => d.tick(t)); });

  if (name === '유리') {
    const f = new THREE.Mesh(plane, mat(GLASS_FLOOR)); f.position.y = FLOOR; env.add(f);
    orbits.forEach(({ R, sys }) => ring({ sys, R }, new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(Array.from({ length: 256 }, (_, i) => new THREE.Vector3(Math.cos(i / 128 * Math.PI) * R, 0, Math.sin(i / 128 * Math.PI) * R))), new THREE.LineBasicMaterial({ color: pal.궤도, transparent: true, opacity: 0.9, depthWrite: false }))));
    bodies.forEach(b => {
      const g = new THREE.Group(), rot = { value: new THREE.Matrix3() }, m = new THREE.Mesh(sph, b.fake ? mat(GLASS_FAKE, { uMe: { value: b.i }, ...lent(b) }) : mat(b.star ? GLASS_SOL : (b.band ? BAND : BODY).유리, { uHit: b.shot, uMe: { value: b.i }, ...own(b), uSun: b.u.uMain, uPow: { value: b.pow }, uAct: b.u.uAct, uSeed: { value: 2 + b.i * 3.3 }, uRot: rot })); m.scale.setScalar(b.r); g.add(m);
      let halo; if (b.star) { halo = new THREE.Mesh(quad, flat(GLOW, { ...own(b), uPow: { value: b.pow } }, { blending: THREE.AdditiveBlending, depthTest: false })); halo.scale.setScalar(b.r * 5); g.add(halo); }
      const beads = b.sats.map(() => { const s = new THREE.Mesh(sph, mat(GLASS_BEAD)); s.scale.setScalar(0.085); g.add(s); return s; }), m4 = new THREE.Matrix4(); let a = b.i;
      add(b, g, (dt, t, cam) => { a += dt * (0.02 + 0.14 * b.u.uAct.value); rot.value.setFromMatrix4(m4.makeRotationY(a)); if (halo) halo.quaternion.copy(cam.quaternion); beads.forEach((s, j) => satPos(b, j, t, s)); });
    });
  }
  if (name === '모형') {
    const f = new THREE.Mesh(plane, mat(MODEL_FLOOR)); f.position.y = FLOOR; env.add(f);
    const brass = mat(BRASS);
    orbits.forEach(({ R, sys }) => { const t = new THREE.Mesh(new THREE.TorusGeometry(R, 0.042, 10, 260).rotateX(Math.PI / 2), brass); t.position.y = FLOOR + 0.03; ring({ sys, R }, t); });
    const rod = new THREE.CylinderGeometry(1, 1, 1, 16), lay = {};
    bodies.forEach(b => {
      const g = new THREE.Group(), n = Math.round(9 + b.r * 6.5), geo = b.star || b.fake ? sph : (lay[n] ??= layered(n));
      const m = new THREE.Mesh(geo, b.fake ? mat(MODEL_FAKE, { uMe: { value: b.i }, ...lent(b) }) : mat(b.star ? MODEL_SOL : (b.band ? BAND : BODY).모형, { uHit: b.shot, uMe: { value: b.i }, ...own(b), uPow: { value: b.pow }, uAct: b.u.uAct, uSeed: { value: 4 + b.i * 2.7 }, uLay: { value: n }, uC: { value: b.g.position } })); m.scale.setScalar(b.r); g.add(m);
      const h = -FLOOR - b.r * 0.97, r = new THREE.Mesh(rod, brass); r.scale.set(0.035, h, 0.035); r.position.y = -b.r * 0.97 - h / 2; g.add(r);
      const s = new THREE.Mesh(rod, brass); s.scale.set(0.17, 0.09, 0.17); s.position.y = FLOOR + 0.045; g.add(s);
      let halo; if (b.star) { halo = new THREE.Mesh(quad, flat(MODEL_HALO, { ...own(b), uPow: { value: b.pow } })); halo.scale.setScalar(b.r * 3.6); g.add(halo); }
      const beads = b.sats.map(() => { const q = new THREE.Mesh(sph, brass); q.scale.setScalar(0.09); g.add(q); return q; });
      add(b, g, (dt, t, cam) => { if (!b.star) m.rotation.y += dt * (0.01 + 0.12 * b.u.uAct.value); if (halo) halo.quaternion.copy(cam.quaternion); beads.forEach((q, j) => satPos(b, j, t, q)); if (b.path) { const y = b.g.position.y, H = h + y; r.scale.y = H; r.position.y = -b.r * 0.97 - H / 2; s.position.y = FLOOR + 0.045 - y; } });
    });
  }
  if (name === '도면') {
    const p = new THREE.Mesh(plane, mat(PRINT_PLANE(orbits), { uAt: { value: orbits.map(o => o.sys.at) } }, { depthWrite: false })); p.renderOrder = -5; env.add(p);
    bodies.forEach(b => {
      const g = new THREE.Group(), m = new THREE.Mesh(sph, b.fake ? mat(PRINT_FAKE, { ...lent(b), uPx: shared.uDpr }) : mat(b.star ? PLAIN : (b.band ? BAND : BODY).도면, { uHit: b.shot, ...own(b), uAct: b.u.uAct, uSun: b.u.uMain, uDen: { value: innerWidth < 760 ? 8 : b.r > 1.2 ? 16 : 12 }, uPx: shared.uDpr })); m.scale.setScalar(b.r); m.rotation.z = 0.32; g.add(m);
      const ring = new THREE.Mesh(quad, flat(b.fake ? PRINT_FAKE_RING : PRINT_RING, { ...own(b), uAct: b.u.uAct, uSol: { value: b.star ? 1 : 0 }, uPow: { value: b.pow } })); g.add(ring);
      const nums = b.sats.map((_, j) => { const s = numberSprite(j + 1, pal.활성); s.scale.setScalar(0.85); s.center.set(30 / 96, 1 - 66 / 96); g.add(s); return s; });
      add(b, g, (dt, t, cam) => { m.rotation.y += dt * (0.01 + 0.12 * b.u.uAct.value); const D = cam.position.distanceTo(b.g.position); ring.scale.setScalar(b.r * 2 / Math.sqrt(Math.max(0.1, 1 - (b.r / D) ** 2))); ring.quaternion.copy(cam.quaternion); nums.forEach((s, j) => { s.scale.setScalar(Math.min(0.85, D * 0.034)); satPos(b, j, t, s); }); });
    });
  }
  return { env, skins, show(v) { env.visible = v; skins.forEach(s => { s.group.visible = v; }); }, tick(dt, t, cam) { rings.forEach(([s, m]) => { m.position.x = s.at.x; m.position.z = s.at.y; const k = orbits.find(o => o.sys === s && o.R === m.userData.R)?.k ?? 1; if (m.isLine) m.material.opacity = 0.9 * k; }); skins.forEach(s => s.tick(dt, t, cam)); } };
}
