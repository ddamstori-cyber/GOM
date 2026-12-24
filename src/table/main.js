import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
const $ = s => document.querySelector(s), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const SIZES = ['소', '중', '대', '특대'], DIA = [1, 1.5, 2.2, 3.2], STATE = { 활성: '미션을 받아 움직이는 중', 비활성: '아직 움직이지 않음' };
const data = [...window.항성표, ...window.행성표.map(p => ({ ...p, 행성: true, 이름: `${p.상태} 행성, ${p.크기}`, 모습: STATE[p.상태], 단계: Math.max(0, SIZES.indexOf(p.크기)) }))], calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- 표 ---------- */
const who = d => d.해당.length ? d.해당.join(', ') + (!d.행성 && d.크기 ? ` (${d.크기}${d.위성 ? `, 에이전트 ${d.위성}` : ''})` : d.위성 ? ` (에이전트 ${d.위성})` : '') : '없음';
const cells = data.map((d, i) => {
  const li = document.createElement('li'), none = d.해당.length ? '' : ' none';
  li.innerHTML = `<button class="stage" aria-label="${d.이름} 크게 보기"></button>` + (d.행성
    ? `<p class="who${none}"><b><span class="k">${d.상태}</span>${d.크기}</b>${who(d)}</p>`
    : `<h2>${d.이름}</h2><p class="num"><span class="k">밝기</span>${d.밝기}</p><p class="look">${d.모습}</p><p class="who${none}"><span class="k">지금 해당</span>${who(d)}</p>`);
  $(d.행성 ? '#pgrid' : '#grid').append(li); return { li, stage: li.querySelector('.stage') };
});
$('#wait').hidden = !window.배치전.length; $('#wait').textContent = window.배치전.length ? '아직 배치 전: ' + window.배치전.join(', ') : '';

/* ---------- 렌더러: 화면 픽셀을 그대로 좌표로 쓴다 ---------- */
let renderer;
try { renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' }); }
catch (e) { $('#err').style.display = 'grid'; throw e; }
document.body.prepend(renderer.domElement);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.1;
const scene = new THREE.Scene(); scene.background = new THREE.Color('#06070c');
const camera = new THREE.OrthographicCamera(0, 1, 1, 0, -3000, 3000);
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, samples: 4 }));
composer.addPass(new RenderPass(scene, camera));
composer.addPass(new UnrealBloomPass(new THREE.Vector2(2, 2), 0.26, 0.55, 0.92));
composer.addPass(new OutputPass());

const RAMP = [[0, '#4a1c22'], [0.2, '#8f2a22'], [0.4, '#e0532a'], [0.6, '#f79a3c'], [0.74, '#ffd05a'], [0.87, '#7fe0cc'], [1, '#4a90ff']].map(([k, c]) => [k, new THREE.Color(c)]);
const ramp = (e, o) => { for (let i = 1; i < RAMP.length; i++) if (e <= RAMP[i][0]) return o.lerpColors(RAMP[i - 1][1], RAMP[i][1], (e - RAMP[i - 1][0]) / (RAMP[i][0] - RAMP[i - 1][0])); return o.copy(RAMP.at(-1)[1]); };
const uT = { value: 0 }, uTint = { value: new THREE.Color('#ffd05a') }, uE = { value: 0.74 };
const NOISE = `
float h(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),
 mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n3(p);p=p*2.03+7.1;a*=.5;}return s;}`;
const VERT = `varying vec3 vO,vN;void main(){vO=normalize(position);vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.);}`;
const STAR = `varying vec3 vO,vN;uniform float uT,uE,uA,uHot,uSpot,uCrust,uSeed;uniform vec3 uTint;${NOISE}
void main(){
 vec3 o=vO+uSeed;float m=max(normalize(vN).z,0.),f=1.-m;
 vec3 w=vec3(fbm(o*2.2+uT*.03),fbm(o*2.2+5.2-uT*.025),fbm(o*2.2+9.1));
 float big=fbm(o*2.4+w*1.7+uT*.02),fine=fbm(o*9.+w*3.-uT*.07);
 float s=smoothstep(.28,.74,big)*.62+smoothstep(.3,.7,fine)*.38;
 vec3 deep=uTint*uTint*uTint*.34,lite=mix(uTint,vec3(1.),.03+.34*uHot*uHot*uHot);
 float con=mix(1.,.78,smoothstep(.6,1.,uHot));
 vec3 c=mix(deep,lite,mix(1.,s,con))*(.20+1.35*uHot*uHot)*(.38+.72*pow(m,.6));
 c+=uTint*pow(f,3.)*uHot*.75;
 float sp=smoothstep(.60,.70,fbm(o*2.9+31.))*uSpot,pen=smoothstep(.52,.66,fbm(o*2.9+31.))*uSpot;
 c*=1.-.55*pen;c=mix(c,uTint*uTint*.025,sp*.92);
 float rd=1.-abs(2.*fbm(o*2.3+w*1.1)-1.);
 float wide=mix(.90,.965,smoothstep(.78,1.,uCrust));
 float cr=smoothstep(wide,1.,rd)*smoothstep(.30,.62,fbm(o*1.5+17.)+mix(.28,-.02,smoothstep(.78,1.,uCrust)));
 float near=smoothstep(wide-.22,1.,rd);
 vec3 rock=vec3(.052,.050,.058)*(.35+1.3*fbm(o*7.))*(.3+.9*max(dot(normalize(vN),normalize(vec3(-.7,.45,.55))),0.));
 float pulse=.82+.18*sin(uT*1.1+big*9.);
 vec3 shell=rock+mix(uTint,vec3(1.),.12)*cr*mix(1.25,.95,smoothstep(.78,1.,uCrust))*pulse+uTint*uTint*near*near*.10*pulse;
 vec3 ed=normalize(vec3(.28,-.22,.93));float only=mix(1.,smoothstep(.62,.97,dot(normalize(vN),ed)),smoothstep(.78,1.,uCrust));
 shell=rock+(shell-rock)*only;
 c=mix(c,shell,step(.01,uCrust));
 gl_FragColor=vec4(c*uA,1.);}`;
const PLANET = `varying vec3 vO,vN;uniform float uT,uA,uSeed,uAct,uBump;uniform vec3 uOn,uOff;${NOISE}
vec3 h3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
float crater(vec3 p){vec3 i=floor(p),f=fract(p);float v=0.;for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){vec3 c=vec3(x,y,z),k=h3(i+c);if(k.z<.52)continue;float R=.12+.42*k.x*k.x,d=length(c+.15+.7*k-f)/R;v+=(smoothstep(1.25,1.,d)*smoothstep(.72,1.,d)*.5-smoothstep(.95,.35,d)*.8)*R;}return v;}
float land(vec3 o){vec3 w=vec3(fbm(o*1.8),fbm(o*1.8+4.),fbm(o*1.8+8.));return fbm(o*2.1+w*1.3);}
float rough(vec3 o){return crater(o*2.4)*.9+crater(o*5.2+3.)*.38+fbm(o*6.)*.10;}
void main(){vec3 o=vO+uSeed,G=normalize(vN),L=normalize(vec3(-.74,.46,.50));float f=1.-max(G.z,0.),gl=dot(G,L);
 float grow=clamp(uAct*1.5-.5*fbm(o*1.6+40.),0.,1.);grow=smoothstep(.0,.8,grow);
 float e=.02,R=rough(o);vec3 g=(vec3(rough(o+vec3(e,0,0)),rough(o+vec3(0,e,0)),rough(o+vec3(0,0,e)))-R)/e;
 vec3 Nr=normalize(G-(g-G*dot(g,G))*.40*(1.-grow));
 vec3 off=uOff*(.78+.5*fbm(o*2.2))*(1.+R*.9);
 float s=land(o);float lum=dot(uOn,vec3(.3,.5,.2));vec3 soft=mix(uOn,vec3(lum),.14);vec3 on=mix(soft*.55,mix(soft,vec3(.60,.69,.78),.12),smoothstep(.36,.66,s));
 vec3 base=mix(off,on,grow);
 float nd=smoothstep(-.05,1.,dot(Nr,L));vec3 c=base*nd*1.35;
 vec3 q=o*1.7+vec3(uT*.012,0.,uT*.008);vec3 w=vec3(fbm(q*1.6),fbm(q*1.6+3.),fbm(q*1.6+6.));
 float cl=smoothstep(.50,.72,fbm(q*vec3(1.4,2.4,1.4)+w*1.6))*grow;
 c=mix(c,vec3(.86,.91,.97)*smoothstep(-.08,.95,gl)*.98,cl*.88);
 float day=smoothstep(-.25,.7,gl);
 c+=vec3(.52,.68,.88)*(pow(f,3.4)*.62+pow(f,1.4)*.05)*day*grow;
 c+=vec3(.010,.012,.018)+vec3(.035,.042,.06)*pow(f,4.);
 gl_FragColor=vec4(c*uA,1.);}`;
/* 활성 행성의 얇은 대기 띠: 빛을 받은 쪽에만 */
const AIR = `varying vec2 vU;uniform float uA,uAct;void main(){vec2 p=vU*1.3;float r=length(p),d=max(r-1.,0.);float day=smoothstep(-.35,.8,dot(p/max(r,.001),normalize(vec2(-.74,.46))));
 float k=(exp(-d*42.)*.62+exp(-d*13.)*.13)*day*smoothstep(1.3,1.15,r);gl_FragColor=vec4(vec3(.48,.66,.90)*k*uAct*uA,1.);}`;
/* 빛무리와 불꽃: 항성 뒤의 평면 */
const HALO = `varying vec2 vU;uniform float uT,uA,uHot,uCor,uFl,uSeed;uniform vec3 uTint;${NOISE}
void main(){vec2 p=vU*4.6;float r=length(p),a=atan(p.y,p.x),d=max(r-1.,0.);
 vec3 dir=vec3(p/max(r,.001),uSeed);
 float st=fbm(vec3(dir.xy*3.2,uSeed+uT*.05+d*.25)),st2=fbm(vec3(dir.xy*9.,uSeed*2.-uT*.07+d*.4));
 float glow=(exp(-d*mix(7.,1.55,uCor))*.5+exp(-d*mix(16.,5.,uCor))*.6)*uCor;
 float rays=pow(smoothstep(.30,.78,st*.65+st2*.35),1.6)*exp(-d*mix(5.,1.25,uCor))*uCor*.95;
 float hgt=(.10+.62*pow(smoothstep(.42,.78,fbm(vec3(dir.xy*2.1,uSeed+uT*.035))),1.5))*uFl;
 vec3 q=vec3(dir.xy*(5.+d*2.),d*3.2-uT*.32+uSeed);float lick=fbm(q+fbm(q*1.7)*1.3);
 float fl=smoothstep(.36,.72,lick+.30*(1.-d/max(hgt,.001)))*smoothstep(hgt,hgt*.15,d)*step(.001,uFl);
 vec3 c=mix(uTint*uTint,uTint,.55)*glow+uTint*rays*.6+mix(uTint*uTint,mix(uTint,vec3(1.),.2),smoothstep(.55,.9,lick))*fl*1.15;
 c*=smoothstep(4.6,2.9,r);
 gl_FragColor=vec4(c*uA,1.);}`;
const sph = new THREE.SphereGeometry(1, 128, 96), quad = new THREE.PlaneGeometry(2, 2), satG = new THREE.SphereGeometry(1, 20, 16);
const satMat = () => new THREE.ShaderMaterial({ vertexShader: VERT, uniforms: { uA: { value: 1 } }, fragmentShader: `varying vec3 vO,vN;uniform float uA;void main(){vec3 G=normalize(vN);float d=max(dot(G,normalize(vec3(-.6,.45,.65))),0.);gl_FragColor=vec4((vec3(.10,.12,.17)+vec3(.80,.88,1.)*d*.9)*uA,1.);}` });
const MAXS = 5;
const bodies = data.map((d, i) => {
  const s = d.모양, act = d.상태 === '활성' ? 1 : 0, A = { value: 1 }, seed = { value: i === 5 ? 21.37 : d.행성 ? 3.1 + d.단계 * 4.3 : 1.7 + i * 2.3 }, g = new THREE.Group();
  const u = { uT, uE, uTint, uA: A, uSeed: seed, uHot: { value: s?.[0] ?? 0 }, uCor: { value: s?.[1] ?? 0 }, uFl: { value: s?.[2] ?? 0 }, uSpot: { value: s?.[3] ?? 0 }, uCrust: { value: s?.[4] ?? 0 },
    uAct: { value: act }, uOn: { value: new THREE.Color(window.행성색.활성) }, uOff: { value: new THREE.Color(window.행성색.비활성) } };
  const mesh = new THREE.Mesh(sph, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: s ? STAR : PLANET, uniforms: u })); mesh.rotation.set(0.15, i * 0.8, 0.12); g.add(mesh);
  let halo = null; const VU = `varying vec2 vU;void main(){vU=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
  if (!s) { halo = new THREE.Mesh(quad, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: u, vertexShader: VU, fragmentShader: AIR })); halo.scale.set(1.3, 1.3, 1); g.add(halo); }
  if (s) { halo = new THREE.Mesh(quad, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: u, vertexShader: `varying vec2 vU;void main(){vU=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, fragmentShader: HALO })); halo.scale.set(4.6, 4.6, 1); g.add(halo); }
  const mat = satMat(), sats = Array.from({ length: Math.min(MAXS, d.위성 || 0) }, () => { const m = new THREE.Mesh(satG, mat); g.add(m); return m; });
  scene.add(g); return { d, i, u, act, base: act, g, mesh, halo, sats, mat, A, x: 0, y: 0, r: 1, a: 0, vx: 0, vy: 0, ready: false };
});
{ /* 배경의 옅은 별 */
  let s = 5; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, p = [], c = [];
  for (let i = 0; i < 420; i++) { p.push(rnd(), rnd(), -2900); const l = 0.05 + Math.pow(rnd(), 5) * 0.35; c.push(l, l, l * 1.12); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  scene.stars = new THREE.Points(g, new THREE.PointsMaterial({ size: 1.4, sizeAttenuation: false, vertexColors: true, depthWrite: false })); scene.stars.frustumCulled = false; scene.add(scene.stars);
}

/* ---------- 상태 ---------- */
let W = 1, H = 1, wide = true, sel = -1, size = 2, energy = 0.74, showSize = 0.82;
const SC = [0.5, 0.66, 0.82, 1];
const names = e => e > 0.8 ? '활력' : e > 0.5 ? '보통' : '지침';
function open(i) {
  sel = (i + data.length) % data.length; const d = data[sel], p = $('#panel');
  p.querySelector('h1').textContent = d.이름; p.querySelector('.look').textContent = d.모습;
  p.querySelector('#pk').textContent = d.행성 ? '크기' : '밝기'; p.querySelector('#pb').textContent = d.행성 ? d.크기 : d.밝기; p.querySelector('#pw').textContent = who(d);
  bodies.forEach(b => { b.act = b.base; }); $('#wake').hidden = !d.행성; label();
  document.body.classList.add('detail'); p.inert = false; $('#wrap').inert = true;
}
function label() { const b = bodies[sel]; if (!b?.d.행성) return; $('#wake').textContent = b.act ? '비활성화해 보기' : '활성화해 보기'; const s = b.act ? '활성' : '비활성'; $('#panel h1').textContent = `${s} 행성`; $('#panel .look').textContent = STATE[s]; }
$('#wake').onclick = () => { bodies[sel].act = 1 - bodies[sel].act; label(); };
function close() { bodies.forEach(b => { b.act = b.base; }); const i = sel; sel = -1; document.body.classList.remove('detail'); $('#panel').inert = true; $('#wrap').inert = false; if (i >= 0) cells[i].stage.focus({ preventScroll: true }); }
$('#panel').inert = true;
$('#close').onclick = close; $('#prev').onclick = () => open(sel - 1); $('#next').onclick = () => open(sel + 1);
addEventListener('keydown', e => { if (sel < 0 || e.target.tagName === 'INPUT') return; if (e.key === 'Escape') close(); if (e.key === 'ArrowLeft') open(sel - 1); if (e.key === 'ArrowRight') open(sel + 1); });
$('#size').oninput = e => { size = +e.target.value; $('#sizev').textContent = SIZES[size]; };
$('#energy').oninput = e => { energy = +e.target.value; $('#energyv').textContent = names(energy); };

/* 끌면 돌아가고, 누르면 크게 */
let drag = null;
const grab = (el, get) => {
  el.addEventListener('pointerdown', e => { drag = { b: bodies[get()], x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: false, touch: e.pointerType === 'touch' }; });
};
cells.forEach((c, i) => { grab(c.stage, () => i); c.stage.onclick = e => { if (!c.moved) open(i); c.moved = false; }; });
grab($('#spin'), () => Math.max(0, sel));
addEventListener('pointermove', e => { if (!drag) return; if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 6) { drag.moved = true; if (sel < 0) cells[drag.b.i].moved = true; } const k = 1.1 / drag.b.r; drag.b.vy = (e.clientX - drag.x) * k; drag.b.vx = (e.clientY - drag.y) * k; turn(drag.b, drag.b.vx, drag.b.vy); drag.x = e.clientX; drag.y = e.clientY; });
const end = () => { if (drag && !drag.moved) { drag.b.vx = drag.b.vy = 0; } const c = drag && cells[drag.b.i]; drag = null; if (c) setTimeout(() => { c.moved = false; }, 0); };
addEventListener('pointerup', end); addEventListener('pointercancel', end);
const qx = new THREE.Quaternion(), X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0);
function turn(b, ax, ay) { b.mesh.quaternion.premultiply(qx.setFromAxisAngle(Y, ay)).premultiply(qx.setFromAxisAngle(X, ax)); }

function resize() {
  W = innerWidth || 1; H = innerHeight || 1; wide = W > 900; const pr = Math.min(devicePixelRatio, 2);
  renderer.setPixelRatio(pr); composer.setPixelRatio(pr); renderer.setSize(W, H); composer.setSize(W, H);
  camera.right = W; camera.top = H; camera.updateProjectionMatrix(); scene.stars.scale.set(W, H, 1); bodies.forEach(b => { b.ready = false; });
}
addEventListener('resize', resize);

function step(dt) {
  uT.value += calm ? dt * 0.15 : dt; const k = 1 - Math.exp(-dt * 6);
  uE.value += (energy - uE.value) * k; ramp(uE.value, uTint.value); showSize += (SC[size] - showSize) * k;
  const starsOn = sel >= 0 ? !data[sel].행성 : $('#planets').getBoundingClientRect().top > H * 0.55; $('#ctl').classList.toggle('away', !starsOn);
  const spin = sel >= 0 ? $('#spin').getBoundingClientRect() : null;
  bodies.forEach((b, i) => {
    const q = cells[i].stage.getBoundingClientRect(); let x = q.left + q.width / 2, y = q.top + q.height / 2, r = b.d.행성 ? Math.min(q.width * 0.4, q.height * 0.43) * DIA[b.d.단계] / 3.2 : Math.min(q.width * 0.37, q.height * 0.3) * showSize, a = 1;
    if (sel >= 0) { if (i === sel) { x = spin.left + spin.width / 2; y = spin.top + spin.height / 2; r = Math.min(spin.width * 0.3, spin.height * 0.31) * (b.d.행성 ? SC[b.d.단계] : showSize); } else a = 0; }
    b.u.uAct.value += (b.act - b.u.uAct.value) * (1 - Math.exp(-dt * 1.6));
    if (!b.ready) { b.x = x; b.y = y; b.r = r; b.ready = true; }
    const moving = sel >= 0 || Math.abs(b.r - r) > 1.5; const kk = moving ? k : 1;   /* 표에서는 스크롤을 바로 따라간다 */
    b.x += (x - b.x) * kk; b.y += (y - b.y) * kk; b.r += (r - b.r) * k; b.a += (a - b.a) * (1 - Math.exp(-dt * (a ? 4 : 9)));
    b.A.value = b.a; b.mat.uniforms.uA.value = b.a; b.g.visible = b.a > 0.01 && b.y > -b.r * 5 && b.y < H + b.r * 5;
    b.g.position.set(b.x, H - b.y, i === sel ? 1200 : 0); b.g.scale.setScalar(b.r); if (b.halo) b.halo.position.z = b.d.행성 ? -0.02 : -1.3;
    if (!(drag && drag.b === b)) { turn(b, b.vx, b.vy + (calm ? 0 : dt * (b.d.행성 ? 0.012 + 0.15 * b.u.uAct.value : 0.13))); const f = Math.exp(-dt * 3); b.vx *= f; b.vy *= f; }
    b.sats.forEach((m, j) => { const t = uT.value * (0.55 - j * 0.05) + j * 2.4 + i * 0.6, o = 1.32 + j * 0.13, tl = 0.34 + (j % 3) * 0.16 - 0.16; m.position.set(Math.cos(t) * o, Math.sin(t) * o * Math.sin(tl), Math.sin(t) * o * Math.cos(tl)); m.scale.setScalar(0.052); });
  });
}
resize();
let last = performance.now();
renderer.setAnimationLoop(t => { const dt = Math.min((t - last) / 1000, 0.05); last = t; step(dt); composer.render(); });
