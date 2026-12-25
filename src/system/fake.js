// 페이크 항성: 스스로 빛나지 않고 옆 별(빛빌림)의 빛을 비추는 거울 공. 거울에는 실제 자리에 있는 천체가 비친다.
import * as THREE from 'three';
import { NOISE } from './shaders.js';

const MIRROR = `varying vec3 vO,vN,vP;uniform vec4 uBody[NB];uniform float uIs[NB],uActs[NB],uP;uniform vec3 uBodyC[NB],uSrc,uTint,uOn,uOff;uniform int uMe;${NOISE}
void main(){vec3 N=normalize(vN),V=normalize(cameraPosition-vP),R=reflect(-V,N),L=normalize(uSrc-vP);float f=pow(1.-max(dot(N,V),0.),3.);
 vec3 c=mix(vec3(.010,.012,.018),vec3(.050,.058,.075),smoothstep(-.35,.5,R.y))+vec3(.16)*step(.9975,h(floor(R*70.)));float best=1e5;vec3 glow=vec3(0.);
 for(int i=0;i<NB;i++){if(i==uMe)continue;vec3 o=uBody[i].xyz-vP;float t=dot(o,R);if(t<0.)continue;vec3 p=R*t-o;float q=length(p)/uBody[i].w,a=smoothstep(1.05,.93,q);
  if(uIs[i]>.5)glow+=uBodyC[i]*exp(-max(q-1.,0.)*1.1)*.40*(1.-a);
  if(a>0.&&t<best){vec3 n=normalize(p-R*sqrt(max(0.,1.-q*q))*uBody[i].w);vec3 k=uIs[i]>.5?uBodyC[i]*2.1:mix(uOff,uOn,uActs[i])*(.10+1.3*max(dot(n,normalize(uSrc-uBody[i].xyz)),0.));c=mix(c,k,a);best=t;}}
 float face=smoothstep(-.35,.95,dot(N,L));c+=glow+uTint*uP*(face*face*.50+face*face*f*.75)+vec3(.20,.23,.29)*f*(.30+.5*face*uP);gl_FragColor=vec4(c,1.);}`;
const SHINE = `varying vec2 vU;uniform vec3 uTint;uniform vec2 uD;uniform float uP;void main(){vec2 p=vU*2.2;float r=length(p),d=max(r-1.,0.),day=smoothstep(-.4,.9,dot(p/max(r,.001),uD));gl_FragColor=vec4(uTint*(exp(-d*7.)*.30+exp(-d*2.4)*.10)*day*uP*smoothstep(2.2,1.6,r),1.);}`;
const BAND_VERT = `varying vec2 vQ;uniform vec3 uSrc,uTo;uniform vec2 uW;void main(){vQ=vec2(position.x+.5,position.y*2.);vec3 d=uTo-uSrc,p=mix(uSrc,uTo,vQ.x),s=normalize(cross(d,cameraPosition-p)+vec3(1e-5));p.y+=sin(vQ.x*3.1416)*.45;p+=s*position.y*2.*mix(uW.x,uW.y,vQ.x);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`;
const BAND = `varying vec2 vQ;uniform float uT,uP;uniform vec3 uTint;${NOISE}void main(){float n=fbm(vec3(vQ.x*7.-uT*.9,vQ.y*2.,1.)),l=pow(1.-abs(2.*fbm(vec3(vQ.x*3.6-uT*.5,vQ.y*3.6,5.))-1.),5.);float k=exp(-vQ.y*vQ.y*3.2)*mix(.62,.34,vQ.x)*smoothstep(1.,.80,vQ.x)*smoothstep(0.,.12,vQ.x);gl_FragColor=vec4(uTint*k*(n*.40+l*.62)*uP,1.);}`;
const VERT = `varying vec3 vO,vN,vP;void main(){vO=normalize(position);vN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
const FLAT = `varying vec2 vU;void main(){vU=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const GLOW = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };

/* uP: 옆 별의 빛이 얼마나 닿는가 (0 가려짐 ~ 1). observe.js 의 값이 그대로 들어온다 */
export function createFake({ NB, shared, r, srcR }) {
  const u = { ...shared, uP: { value: 1 }, uSrc: { value: new THREE.Vector3() }, uTo: { value: new THREE.Vector3() }, uD: { value: new THREE.Vector2(1, 0) }, uW: { value: new THREE.Vector2(srcR * 0.75, r * 0.95) } };
  const band = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 90, 1), new THREE.ShaderMaterial({ vertexShader: BAND_VERT, fragmentShader: BAND, uniforms: u, side: THREE.DoubleSide, ...GLOW })); band.frustumCulled = false;
  return {
    band, u, skin: new THREE.ShaderMaterial({ defines: { NB }, vertexShader: VERT, fragmentShader: MIRROR, uniforms: u }), shine: new THREE.ShaderMaterial({ vertexShader: FLAT, fragmentShader: SHINE, uniforms: u, ...GLOW }),
    tick(dt, at, src, lit, camera) { u.uSrc.value.copy(src); u.uTo.value.copy(at); u.uP.value += (lit - u.uP.value) * (1 - Math.exp(-dt * 5)); const q = src.clone().sub(at).transformDirection(camera.matrixWorldInverse); u.uD.value.set(q.x, q.y).normalize(); }
  };
}
