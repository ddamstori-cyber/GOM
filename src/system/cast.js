// 캐릭터 모습: 등대(양쪽으로 뻗는 빛줄기)와 줄무늬(고른 가로 줄무늬 행성)
import * as THREE from 'three';
import { NOISE } from './shaders.js';

/* ---------- 등대 ---------- */
const BEAM_VERT = `varying vec3 vO,vN,vP;void main(){vO=position;vN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
const BEAM_FRAG = `varying vec3 vO,vN,vP;uniform float uT,uP,uCover;uniform vec3 uTint;${NOISE}
void main(){vec3 V=normalize(cameraPosition-vP);float x=abs(vO.x),f=abs(dot(normalize(vN),V)),n=fbm(vec3(x*.42-uT*.9,vO.yz*1.6));
 float k=pow(f,2.2)*(exp(-x*.16)*.55+.11)*smoothstep(${'LEN'},${'LEN'}*.72,x)*(.62+.7*n)*uP;gl_FragColor=vec4(mix(uTint,vec3(1.),.35*exp(-x*.25))*k,k*uCover);}`;
export function createBeam({ r, uT, len }) {
  const g = new THREE.Group(), u = { uT, uP: { value: 0 }, uCover: { value: 0 }, uTint: { value: new THREE.Color() } };
  /* 끝 너비는 observe.js 의 빛줄기 너비와 같다 */
  const geo = new THREE.CylinderGeometry(0.35 + 0.03 * len, r * 0.24, len, 48, 40, true).translate(0, len / 2 + r * 0.93, 0).rotateZ(-Math.PI / 2);
  const m = new THREE.ShaderMaterial({ vertexShader: BEAM_VERT, fragmentShader: BEAM_FRAG.replaceAll('LEN', (len + r).toFixed(1)), uniforms: u, side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  [0, Math.PI].forEach(a => { const q = new THREE.Mesh(geo, m); q.rotation.y = a; q.renderOrder = 2; g.add(q); });
  return { g, tick(aim, tint, light) { g.rotation.y = -aim.a; u.uP.value = aim.on; u.uTint.value.set(tint); u.uCover.value = light ? 0.9 : 0; } };
}

/* ---------- 줄무늬 ---------- */
/* uFlow: 줄무늬가 흐른 양. 비활성이 되면 색이 빠지고 줄무늬가 굳어 멈춘다 */
export const BANDS = `varying vec3 vO,vN,vP;uniform vec3 uLitC[3],uOn,uOff;uniform float uSunI,uA,uAct,uFall,uFlow;uniform int uMe;uniform vec4 uBody[NB],uLit[3];uniform float uIs[NB];${NOISE}
void main(){vec3 o=normalize(vO),N=normalize(vN),V=normalize(cameraPosition-vP);float c0=cos(uFlow),s0=sin(uFlow),nv=max(dot(N,V),0.),f1=1.-nv;vec3 q=vec3(o.x*c0-o.z*s0,o.y,o.x*s0+o.z*c0);
 float y=o.y+(fbm(q*vec3(2.2,5.,2.2))-.5)*.09,b=.5+.31*sin(y*17.)+.11*sin(y*41.+1.),fine=fbm(q*vec3(5.,38.,5.));b=mix(step(.5,b)*.5+.22,b,uAct);
 vec3 on=mix(uOn*1.02,mix(uOn,vec3(.62,.71,.82),.66),clamp(b,0.,1.)),off=mix(uOff*.62,uOff*1.25,clamp(b,0.,1.)),base=mix(off,on,uAct)*(.82+.36*fine);
 float cl=smoothstep(.56,.78,fbm(q*vec3(1.6,4.,1.6)+4.))*uAct;base=mix(base,vec3(.80,.86,.92),cl*.38);vec3 c=vec3(0.);
 for(int k=0;k<3;k++){float P=uLit[k].w;if(P<.004)continue;vec3 S=uLit[k].xyz-vP;float dl=length(S);vec3 L=S/dl;float sh=1.;
  for(int i=0;i<NB;i++){if(i==uMe||uIs[i]>.5)continue;vec3 w=uBody[i].xyz-vP;float t=dot(w,L);if(t>0.&&t<dl){float d=length(w-L*t),R=uBody[i].w,p=.10+min(t/dl*.75,t*.12);sh*=mix(1.,smoothstep(R-p*.6,R+p,d),.9);}}
  float I=uSunI*P*sh/(1.+dl*dl*uFall),d=dot(N,L);c+=base*uLitC[k]*I*1.25*max(d,0.)*smoothstep(-.02,.30,d)+I*vec3(.52,.68,.88)*pow(f1,3.4)*.5*smoothstep(-.25,.7,d)*uAct;}
 c+=base*(.055+.16*nv)+uOn*pow(f1,3.)*.20*uAct;gl_FragColor=vec4(c*uA,1.);}`;
export const BANDS_VERT = `varying vec3 vO,vN,vP;void main(){vO=normalize(position);vN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;

/* ---------- 원반 ---------- */
/* 개척형 빌더: 별 둘레의 납작한 원반. 안쪽이 빨리 돌고, 빈 고리에서 작은 천체가 자란다. 원반의 반지름은 별의 세 배 */
export const DISC = 3, DISC_TILT = 0.2;
const DISC_VERT = `varying vec2 vU;varying vec3 vP;void main(){vU=position.xz;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
const DISC_FRAG = `varying vec2 vU;varying vec3 vP;uniform float uT;uniform vec3 uTint;${NOISE}
float dust(float r,float a,float tt){float k=a-tt*2.1*pow(r,-1.5);vec2 d=vec2(cos(k),sin(k));return fbm(vec3(d*r*2.3,r*3.1))*.62+fbm(vec3(d*r*6.5,r*9.+3.))*.38;}
void main(){vec2 p=vU*4.7;float r=length(p),a=atan(p.y,p.x);if(r>4.7)discard;float T=16.,x=uT/T,f0=fract(x),f1=fract(x+.5);float n=mix(dust(r,a,(f0-.5)*T+3.),dust(r,a,(f1-.5)*T+9.),abs(f0*2.-1.));
 float g=1.-.93*exp(-pow((r-2.62)*5.6,2.))-.90*exp(-pow((r-3.55)*6.,2.)),e=smoothstep(1.62,1.95,r)*smoothstep(4.65,3.9,r),den=clamp(g,0.,1.)*e*(.30+1.15*smoothstep(.28,.72,n));
 vec3 c=mix(vec3(.30,.31,.35),uTint,.42)*(2.6/(.4+r*r*.36))*(.45+n*.9)+uTint*exp(-(r-1.6)*2.6)*.7;gl_FragColor=vec4(c,clamp(den,0.,1.)*.92);}`;
const SEED_FRAG = `varying vec3 vO,vN,vP;uniform vec3 uTint,uAt;void main(){float d=max(dot(normalize(vN),normalize(uAt-vP)),0.);gl_FragColor=vec4(vec3(.26,.28,.32)*(.16+1.5*d)*mix(vec3(1.),uTint,.5),1.);}`;
/* 빈 고리에서 천체가 자라는 모습. 다 자라면 사라지고 다시 시작한다 */
export function growSeeds(list, r, t) {
  list.forEach((m, j) => { const [R, a0, o] = [[2.62, 0.4, 0], [3.55, 2.6, 0.45], [2.62, 3.7, 0.7]][j], q = R / 4.7 * DISC * r, a = a0 + t * 0.735 * Math.pow(R, -1.5), g = (t / 26 + o) % 1, s = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); }, z = s(g / 0.7) * (1 - s((g - 0.94) / 0.06)); m.position.set(Math.cos(a) * q, 0, -Math.sin(a) * q); m.scale.setScalar(r * (0.015 + 0.125 * z)); m.visible = z > 0.02; });
}
export function createDisc({ r, uT, tint, at }) {
  const g = new THREE.Group(), u = { uT, uTint: { value: tint }, uAt: { value: at } }, sph = new THREE.SphereGeometry(1, 24, 16); g.rotation.set(DISC_TILT, 0, -DISC_TILT * 0.6);
  const d = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ vertexShader: DISC_VERT, fragmentShader: DISC_FRAG, uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide })); d.scale.setScalar(DISC * r); d.renderOrder = 1; g.add(d);
  const m = new THREE.ShaderMaterial({ vertexShader: BANDS_VERT, fragmentShader: SEED_FRAG, uniforms: u }), seeds = [0, 1, 2].map(() => { const q = new THREE.Mesh(sph, m); g.add(q); return q; });
  return { g, tick: t => growSeeds(seeds, r, t) };
}
