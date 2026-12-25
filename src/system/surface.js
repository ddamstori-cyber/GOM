// 행성 표면. 높이, 색, 구름을 고해상도 지도로 한 번만 구워두고 매 프레임에는 지도를 읽기만 한다.
import * as THREE from 'three';
import { NOISE } from './shaders.js';

const COMMON = `${NOISE}
const float PI=3.14159265;
float fbmN(vec3 p,int n){float a=.5,s=0.;for(int i=0;i<10;i++){if(i>=n)break;s+=a*n3(p);p=p*2.03+7.1;a*=.5;}return s;}
float ridge(vec3 p){float a=.5,s=0.;for(int i=0;i<7;i++){float n=1.-abs(2.*n3(p)-1.);s+=a*n*n;p=p*2.07+3.3;a*=.5;}return s;}
vec3 h3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
vec3 dirOf(vec2 u){float a=(u.x-.5)*2.*PI,b=(u.y-.5)*PI;return vec3(cos(b)*cos(a),sin(b),cos(b)*sin(a));}`;
const QUAD = `varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.,1.);}`;
/* r: 비활성 높이, g: 비활성 밝기, b: 활성 높이, a: 육지 */
const BAKE_HEIGHT = `varying vec2 vU;uniform float uSeed;${COMMON}
vec2 craters(vec3 o,float sc,float den){vec3 P=o*sc,I=floor(P);vec2 r=vec2(0.);
 for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){vec3 id=I+vec3(x,y,z),k=h3(id+uSeed*17.3+sc);if(k.x>den)continue;
  vec3 c=(id+.5+.7*(h3(id*1.7+9.1+uSeed)-.5))/sc;float l=length(c);if(abs(l-1.)>.5/sc)continue;c/=l;
  float R=mix(.13,.46,k.y*k.y*k.y),d=length(o-c)*sc/R;if(d>3.4)continue;d*=1.+.22*(n3(o*sc*3.+k*9.)-.5);
  float age=k.z,bowl=d<1.?max((d*d-1.)*1.05,-.72+.10*d):0.,rim=.34*exp(-pow((d-1.)*4.6,2.))+(d>1.?.16*exp(-(d-1.)*2.6):.0),pk=R>.33?.34*exp(-d*d*34.):0.;
  float A=R/sc*.30*mix(.35,1.,age);r.x+=(bowl+rim+pk)*A;
  r.y+=age>.90?exp(-max(d-.6,0.)*1.05)*(.35+.65*smoothstep(.45,.75,n3(normalize(o-c+1e-4)*7.+k*20.)))*.42:(d<1.?-.045:0.);}return r;}
void main(){vec3 o=dirOf(vU),p=o+uSeed;vec2 c=craters(o,2.1,.62);c+=craters(o,4.3,.60);c+=craters(o,8.9,.58)*vec2(1.,.7);c+=craters(o,18.,.55)*vec2(1.,.45);c+=craters(o,37.,.5)*vec2(1.,.25);c+=craters(o,76.,.45)*vec2(1.,.1);
 float mare=smoothstep(.44,.60,fbmN(p*1.25+1.3*fbmN(p*2.1,4),6));
 float hd=c.x*(1.-.35*mare)+(fbmN(p*2.6,8)-.5)*.050*(1.-.6*mare)+(fbmN(p*24.,6)-.5)*.0052;
 float ad=1.-.30*mare+c.y+(fbmN(p*9.,7)-.5)*.34;
 vec3 w=vec3(fbmN(p*1.8,6),fbmN(p*1.8+4.,6),fbmN(p*1.8+8.,6));float ld=fbmN(p*2.1+w*1.3,9);
 float land=smoothstep(.492,.512,ld),up=smoothstep(.49,.66,ld);float ha=land*(.0012+up*(.002+.0135*ridge(p*5.4+w*2.)*up)+(fbmN(p*34.,5)-.5)*.0016);
 gl_FragColor=vec4(hd,ad,ha,mix(ld,1.,0.));}`;
const BAKE_NORMAL = `varying vec2 vU;uniform sampler2D tH;uniform vec2 uPx;uniform float uAct;${COMMON}
float H(vec2 u){vec4 t=texture2D(tH,vec2(fract(u.x),clamp(u.y,uPx.y,1.-uPx.y)));return uAct>.5?t.b:t.r;}
void main(){vec3 o=dirOf(vU);float cl=max(cos((vU.y-.5)*PI),.02);vec3 e=normalize(vec3(-o.z,0.,o.x)+1e-6),n=cross(e,o);n*=sign(n.y+1e-6);
 float dx=(H(vU+vec2(uPx.x,0.))-H(vU-vec2(uPx.x,0.)))/(uPx.x*4.*PI*cl),dy=(H(vU+vec2(0.,uPx.y))-H(vU-vec2(0.,uPx.y)))/(uPx.y*2.*PI);
 vec4 t=texture2D(tH,vU);vec3 N=normalize(o-(e*dx+n*dy)*(uAct>.5?2.6:1.35));gl_FragColor=vec4(N*.5+.5,uAct>.5?t.a:clamp(t.g*.5,0.,1.));}`;
const BAKE_CLOUD = `varying vec2 vU;uniform float uSeed;${COMMON}
void main(){vec3 o=dirOf(vU),q=o*1.6+uSeed*1.3;vec3 w=vec3(fbmN(q*1.5,6),fbmN(q*1.5+3.,6),fbmN(q*1.5+6.,6));vec3 w2=vec3(fbmN(q*3.1+w*2.,6),fbmN(q*3.1+w*2.+5.,6),fbmN(q*3.1+w*2.+9.,6));
 float d=fbmN(q*vec3(1.3,2.3,1.3)+w*1.5+w2*.55,9),thin=fbmN(q*vec3(3.,7.,3.)+w2*2.2,8);
 float a=smoothstep(.50,.70,d)*(.62+.6*thin)+smoothstep(.52,.80,thin)*.22*smoothstep(.40,.55,d);gl_FragColor=vec4(clamp(a,0.,1.),0.,0.,1.);}`;

export const SURFACE_VERT = `varying vec3 vO,vN,vP;uniform sampler2D tH;uniform float uAct;
void main(){vec3 o=normalize(position);vec2 u=vec2(atan(o.z,o.x)/6.2831853+.5,asin(clamp(o.y,-1.,1.))/3.14159265+.5);vec4 t=textureLod(tH,u,2.5);
 vO=o;vN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(o*(1.+mix(t.r,t.b,uAct)*.9),1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
export const SURFACE = `varying vec3 vO,vN,vP;uniform mat4 modelMatrix;uniform sampler2D tH,tD,tA,tC;
uniform vec3 uLitC[3],uOn,uOff;uniform float uSunI,uT,uA,uSeed,uAct,uFall;uniform int uMe;uniform vec4 uBody[NB],uLit[3];uniform float uIs[NB];${NOISE}
vec2 uvOf(vec3 o){return vec2(atan(o.z,o.x)/6.2831853+.5,asin(clamp(o.y,-1.,1.))/3.14159265+.5);}
void main(){vec3 o=normalize(vO);vec2 u=uvOf(o),gx=dFdx(u),gy=dFdy(u);vec2 f=vec2(fract(u.x+.5),u.y),fx=dFdx(f),fy=dFdy(f);if(abs(fx.x)+abs(fy.x)<abs(gx.x)+abs(gy.x)){gx=fx;gy=fy;}
 mat3 M=mat3(modelMatrix);M=mat3(normalize(M[0]),normalize(M[1]),normalize(M[2]));
 vec3 G=normalize(vN),Vw=normalize(cameraPosition-vP);float f1=1.-max(dot(G,Vw),0.);
 float grow=clamp(uAct*1.5-.5*fbm(o*1.6+uSeed+40.),0.,1.);grow=smoothstep(0.,.8,grow);
 vec4 D=textureGrad(tD,u,gx,gy),A=textureGrad(tA,u,gx,gy);vec3 nD=D.xyz*2.-1.,nA=A.xyz*2.-1.;
 /* 가까이 볼 때만 보이는 잔결 */
 float px=length(fwidth(o)),fine=smoothstep(.010,.0022,px);if(fine>0.){vec3 q=o*95.;float e=.35,n0=n3(q)+.5*n3(q*2.7);vec3 g=vec3(n3(q+vec3(e,0,0))+.5*n3((q+vec3(e,0,0))*2.7),n3(q+vec3(0,e,0))+.5*n3((q+vec3(0,e,0))*2.7),n3(q+vec3(0,0,e))+.5*n3((q+vec3(0,0,e))*2.7))-n0;nD-=g*.20*fine;nA-=g*.10*fine;D.a+=(n0-.75)*.05*fine;}
 vec3 No=normalize(mix(nD,nA,grow)),N=normalize(M*No);
 vec4 h0=textureGrad(tH,u,gx,gy);float hh=mix(h0.r,h0.b,grow),nv=max(dot(N,Vw),0.);
 vec3 off=uOff*(D.a*2.)*1.02;
 float ld=A.a,land=smoothstep(.492,.512,ld),lum=dot(uOn,vec3(.3,.5,.2));vec3 soft=mix(uOn,vec3(lum),.14);
 vec3 sea=mix(soft*.46,soft*.80,smoothstep(.36,.495,ld)),soil=mix(soft*.96,mix(soft,vec3(.58,.66,.74),.42),smoothstep(.51,.64,ld))*(.84+.34*clamp(h0.b*60.,0.,1.));
 float slow=uT*.0016;vec2 cu=u-vec2(slow,0.);float cl=textureGrad(tC,cu,gx,gy).r;vec3 c=vec3(0.);
 for(int k=0;k<3;k++){float P=uLit[k].w;if(P<.004)continue;vec3 S=uLit[k].xyz-vP;float dl=length(S);vec3 L=S/dl;float gl=dot(G,L);
  float sh=1.;for(int i=0;i<NB;i++){if(i==uMe||uIs[i]>.5)continue;vec3 b=uBody[i].xyz-vP;float t=dot(b,L);if(t>0.&&t<dl){float q=length(b-L*t),R=uBody[i].w,p=.10+min(t/dl*.75,t*.12);sh*=mix(1.,smoothstep(R-p*.6,R+p,q),.9);}}
  float I=uSunI*P*sh/(1.+dl*dl*uFall);
  /* 낮은 해가 만드는 분화구와 산의 그림자 */
  vec3 Lo=L*M;float self=1.;
  if(gl>-.1&&gl<.75&&I>.05)for(int k2=1;k2<=9;k2++){float t=.0035*float(k2*k2)*.55+.003;vec3 p=o*(1.+hh+.0006)+Lo*t;float l=length(p);vec4 s=textureLod(tH,uvOf(p/l),0.);self=min(self,smoothstep(-.0032,-.0002,l-1.-mix(s.r,s.b,grow)));}
  self=mix(1.,self,smoothstep(-.06,.05,gl)*smoothstep(.72,.42,gl));
  float nd=max(dot(N,L),0.)*smoothstep(-.10,.10,gl);
  /* 비활성: 먼지 덮인 돌. 빛을 고르게 흩뿌린다 */
  float dust=nd*mix(1.,2./(1.+nv/max(nd,.05)),.35);vec3 cD=off*dust*1.42;
  /* 활성: 바다, 땅, 구름 */
  vec3 lt=normalize(Lo-o*dot(Lo,o)+1e-5);vec2 du=uvOf(normalize(o+lt*.022))-u;du.x-=floor(du.x+.5);
  float cs=textureGrad(tC,cu+du,gx,gy).r,cb=textureGrad(tC,cu+du*.35,gx,gy).r;
  vec3 on=mix(sea,soil,land)*nd*1.38*(1.-.55*cs);vec3 Hv=normalize(L+Vw);vec3 Ns=normalize(mix(G,N,.25));float sp=pow(max(dot(Ns,Hv),0.),130.)*1.3+pow(max(dot(Ns,Hv),0.),18.)*.16;on+=vec3(.92,.96,1.)*sp*(1.-land)*(1.-cl)*step(0.,gl);
  float cg=smoothstep(-.10,.95,gl);vec3 cc=vec3(.88,.92,.97)*cg*(1.02+(cl-cb)*1.1);on=mix(on,cc,clamp(cl*1.05,0.,.96));
  float day=smoothstep(-.25,.7,gl);c+=mix(cD,on,grow)*mix(self,1.,grow*cl)*uLitC[k]*I+I*vec3(.52,.68,.88)*(pow(f1,3.4)*.62+pow(f1,1.4)*.06)*day*grow;}
 /* 어두운 쪽 보조광 */
 vec3 base=mix(off,mix(mix(sea,soil,land),vec3(.80,.86,.93),cl*.8),grow);c+=base*(.055+.16*nv);c+=uOn*pow(f1,3.)*.20*grow+vec3(.035,.042,.06)*pow(f1,4.);
 float gy2=dot(c,vec3(.3,.55,.15));c=mix(vec3(gy2),c,.66)*.94;gl_FragColor=vec4(c*uA,1.);}`;

/* 지도 굽기. 한 번에 하면 화면이 멈추니 한 프레임에 한 장씩 */
export function createMaps(renderer, seeds, size) {
  const cam = new THREE.Camera(), scene = new THREE.Scene(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; scene.add(quad);
  const rt = (type, w = size) => new THREE.WebGLRenderTarget(w, w / 2, { type, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.ClampToEdgeWrapping, anisotropy: Math.min(8, renderer.capabilities.getMaxAnisotropy()) });
  const draw = (target, fragmentShader, uniforms) => { const m = new THREE.ShaderMaterial({ vertexShader: QUAD, fragmentShader, uniforms, depthTest: false, depthWrite: false }), old = renderer.getRenderTarget(); quad.material = m; renderer.setRenderTarget(target); renderer.render(scene, cam); renderer.setRenderTarget(old); m.dispose(); };
  const maps = {}, queue = [];
  seeds.forEach(seed => {
    const H = rt(THREE.HalfFloatType), D = rt(THREE.UnsignedByteType), A = rt(THREE.UnsignedByteType), C = rt(THREE.UnsignedByteType), px = { value: new THREE.Vector2(1 / size, 2 / size) };
    maps[seed] = { tH: { value: H.texture }, tD: { value: D.texture }, tA: { value: A.texture }, tC: { value: C.texture } };
    queue.push(() => draw(H, BAKE_HEIGHT, { uSeed: { value: seed } }), () => { draw(D, BAKE_NORMAL, { tH: { value: H.texture }, uPx: px, uAct: { value: 0 } }); draw(A, BAKE_NORMAL, { tH: { value: H.texture }, uPx: px, uAct: { value: 1 } }); }, () => draw(C, BAKE_CLOUD, { uSeed: { value: seed } }));
  });
  return { maps, step() { queue.shift()?.(); return queue.length; }, all() { while (queue.length) queue.shift()(); } };
}
