import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { STAR, PLANET, HALO, AIR } from './shaders.js';
const $ = s => document.querySelector(s), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = x => { x = clamp(x); return x * x * x * (x * (x * 6 - 15) + 10); };
const list = window.성계, S = window.설정, NB = list.length, TURNS = S.공전수;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const DIA = { 소: 1, 중: 1.5, 대: 2.2, 특대: 3.2 }, ORBIT = n => [0, 3.9, 7, 10.8][n] ?? 10.8 + (n - 3) * 3.8;
const SHAPE = { '1등성': [1, 1, 1, 0, 0], '2등성': [.84, .72, .55, 0, 0], '3등성': [.66, .48, .12, 0, 0], '4등성': [.5, .28, 0, .25, 0], '5등성': [.36, .15, 0, 1, 0], '6등성': [.3, .06, 0, 0, .78], '7등성': [.22, .025, 0, 0, 1] };

let renderer;
try { renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' }); } catch (e) { $('#err').style.display = 'grid'; throw e; }
document.body.prepend(renderer.domElement);
const canvas = renderer.domElement;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.1;
const scene = new THREE.Scene(); scene.background = new THREE.Color('#06070c');
const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 600), controls = new OrbitControls(camera, canvas);
Object.assign(controls, { enableDamping: true, enablePan: false, minDistance: 2, maxDistance: 90 });
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, samples: 4 }));
composer.addPass(new RenderPass(scene, camera)); composer.addPass(new UnrealBloomPass(new THREE.Vector2(2, 2), 0.28, 0.55, 0.92)); composer.addPass(new OutputPass());

const uT = { value: 0 }, uTint = { value: new THREE.Color('#ffd05a') }, uE = { value: 0.74 }, uSun = { value: V() }, uBody = { value: list.map(() => new THREE.Vector4()) };
const starI = list.findIndex(d => d.종류 !== '행성'), hasSun = starI >= 0;
const VERT = `varying vec3 vO,vN,vP;void main(){vO=normalize(position);vN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
const FLAT = `varying vec2 vU;void main(){vU=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const SAT = `varying vec3 vO,vN,vP;uniform vec3 uTint;void main(){vec3 G=normalize(vN);float k=max(dot(G,normalize(cameraPosition-vP)),0.);gl_FragColor=vec4(vec3(.62,.72,.9)*(.25+.65*k)+uTint*.12,1.);}`;
const sph = new THREE.SphereGeometry(1, 128, 96), quad = new THREE.PlaneGeometry(2, 2), satG = new THREE.SphereGeometry(1, 20, 16), hitG = new THREE.SphereGeometry(1, 12, 8);
const per = {}; list.forEach(d => (per[d.궤도] ??= []).push(d));
const refR = ORBIT(hasSun ? list[starI].궤도 || 2 : 2);
const bodies = list.map((d, i) => {
  const s = SHAPE[d.종류], r = 0.44 * (DIA[d.크기] ?? 1.5), act = d.상태 === '활성' ? 1 : 0, g = new THREE.Group();
  const u = { uT, uE, uTint, uSun, uBody, uSunCol: { value: new THREE.Color(1, 0.93, 0.82) }, uSunI: { value: hasSun ? 1.45 : 0.4 }, uMe: { value: i }, uStar: { value: starI }, uLv: { value: V() }, uA: { value: 1 }, uSeed: { value: 3.1 + i * 4.3 },
    uHot: { value: s?.[0] ?? 0 }, uCor: { value: s?.[1] ?? 0 }, uFl: { value: s?.[2] ?? 0 }, uSpot: { value: s?.[3] ?? 0 }, uCrust: { value: s?.[4] ?? 0 },
    uAct: { value: act }, uOn: { value: new THREE.Color(S.활성색) }, uOff: { value: new THREE.Color(S.비활성색) } };
  const mesh = new THREE.Mesh(sph, new THREE.ShaderMaterial({ defines: { NB }, vertexShader: VERT, fragmentShader: s ? STAR : PLANET, uniforms: u })); mesh.scale.setScalar(r); mesh.rotation.set(0.12, i, 0.16); g.add(mesh);
  const halo = new THREE.Mesh(quad, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: u, vertexShader: FLAT, fragmentShader: s ? HALO : AIR })); halo.scale.setScalar(r * (s ? 4.6 : 1.3)); g.add(halo);
  const hit = new THREE.Mesh(hitG, new THREE.MeshBasicMaterial({ visible: false })); hit.scale.setScalar(Math.max(r * 1.2, 0.8)); g.add(hit);
  const sm = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: SAT, uniforms: u }), sats = Array.from({ length: Math.min(5, d.에이전트 || 0) }, () => { const m = new THREE.Mesh(satG, sm); m.scale.setScalar(0.055); g.add(m); return m; });
  scene.add(g);
  const el = document.createElement('button'); el.className = 'label'; el.textContent = d.이름; $('#labels').append(el);
  const R = ORBIT(d.궤도), mates = per[d.궤도], b = { d, i, u, g, mesh, halo, hit, sats, el, r, R, star: !!s, act, base: act, a0: mates.indexOf(d) / mates.length * Math.PI * 2 + [0, 2.2, -0.95, 0.75][d.궤도 % 4], n: R ? Math.pow(refR / R, 1.5) : 0 };
  hit.userData.b = b; el.onclick = () => focus(b); return b;
});
/* 궤도선 */
[...new Set(list.map(d => d.궤도).filter(Boolean))].forEach(n => {
  const l = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(Array.from({ length: 256 }, (_, i) => V(Math.cos(i / 128 * Math.PI) * ORBIT(n), 0, Math.sin(i / 128 * Math.PI) * ORBIT(n)))), new THREE.LineBasicMaterial({ color: '#8f97b0', transparent: true, opacity: 0.26, depthWrite: false })); scene.add(l);
});
/* 솔의 빛을 받아야 보이는 옅은 먼지 */
const uPx = { value: 1 };
{
  let s = 9; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, n = innerWidth < 760 ? 16000 : 34000, a = new Float32Array(n * 3);
  const Rm = Math.max(...bodies.map(b => b.R)) + 2.4;
  for (let i = 0; i < n; i++) a.set([Math.sqrt(rnd()) * Rm, rnd() * 6.2832, rnd() + rnd() - 1], i * 3);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3));
  const p = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT, uSun, uTint, uPx },
    vertexShader: `uniform float uT,uPx;uniform vec3 uSun,uTint;varying vec3 vC;void main(){float r=position.x,t=position.y+uT*.35*pow(max(r,1.),-1.5);vec3 p=vec3(cos(t)*r,position.z*(.03+.012*r),sin(t)*r);
     float band=.3+.7*smoothstep(.2,.9,.5+.5*sin(r*4.3+sin(r*1.7)*2.));vec3 d=uSun-p;vec4 mv=viewMatrix*vec4(p,1.);
     vC=(uTint*1.7/(1.+dot(d,d)*.30)+vec3(.045,.05,.075))*band*smoothstep(1.6,2.6,r)*smoothstep(${Rm.toFixed(1)},${(Rm - 3).toFixed(1)},r)*smoothstep(1.5,7.,-mv.z);
     gl_PointSize=clamp(uPx*9.5/-mv.z,1.,uPx*.5);gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `varying vec3 vC;void main(){gl_FragColor=vec4(vC*smoothstep(1.,.1,length(gl_PointCoord-.5)*2.)*.7,1.);}` }));
  p.frustumCulled = false; scene.add(p);
  const q = [], c = []; for (let i = 0; i < 1100; i++) { const u = rnd() * 2 - 1, t = rnd() * 6.283, k = Math.sqrt(1 - u * u), l = 0.06 + Math.pow(rnd(), 6) * 0.55; q.push(k * Math.cos(t) * 250, u * 250, k * Math.sin(t) * 250); c.push(l, l, l * 1.14); }
  const h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.Float32BufferAttribute(q, 3)); h.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  scene.add(new THREE.Points(h, new THREE.PointsMaterial({ size: 1.5, sizeAttenuation: false, vertexColors: true, depthWrite: false })));
}

/* ---------- 카메라 ---------- */
let W = 1, H = 1, wide = true, tween = null, shift = 0, lift = 1;
const OUT = Math.max(...bodies.map(b => b.R)) + 1.3, half = () => Math.tan(camera.fov * Math.PI / 360);
const fit = () => Math.max(OUT * 2.8, OUT / (half() * camera.aspect) * 1.3), along = (az, el, d) => V(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)).multiplyScalar(d);
const VIEW = {
  all: () => ({ p: along(0.2, 0.5, fit()), t: V() }), top: () => ({ p: along(0, 1.55, Math.max(OUT / half() * 1.3, fit())), t: V() }),
  body: b => () => { const c = b.g.position, up = V(0, 1, 0), s = b.star ? c.clone().normalize() : uSun.value.clone().sub(c).setY(0).normalize(); return { p: s.clone().multiplyScalar(b.star ? 0.9 : 0.62).add(V().crossVectors(up, s).multiplyScalar(b.star ? 0.4 : 0.8)).add(V(0, 0.32, 0)).normalize().multiplyScalar(b.r * (wide ? 6.6 : 9)).add(c), t: c.clone() }; }
};
const go = (view, dur = 1.7) => { tween = { p: camera.position.clone(), t: controls.target.clone(), view, k: 0, dur }; controls.enabled = false; };

/* ---------- 상태와 화면 ---------- */
let turn = 0, playing = !calm, speed = 1, scrub = false, rate = 0, names = true, cur = null, shown = '';
const time = $('#time'); time.max = TURNS;
$('#ticks').innerHTML = Array.from({ length: TURNS + 1 }, (_, i) => `<span>${i}</span>`).join('');
const STATE = { 1: '미션을 받아 움직이는 중', 0: '아직 움직이지 않음' };
function ui() { $('#play').textContent = playing ? '일시정지' : turn >= TURNS ? '다시 재생' : '재생'; document.body.classList.toggle('focus', !!cur); $('#panel').inert = !cur; }
function panel() {
  const b = cur, d = b.d; $('#panel h1').textContent = d.이름; $('#kind').textContent = b.star ? d.종류 : (b.act ? '활성 행성' : '비활성 행성'); $('#desc').textContent = b.star ? '스스로 빛나는 유일한 별' : STATE[b.act];
  $('#fsize').textContent = d.크기; $('#forb').textContent = b.R ? `${d.궤도}번째 궤도` : '가운데'; $('#fag').textContent = d.에이전트 ? d.에이전트 + '개' : '없음'; $('#wake').hidden = b.star; $('#wake').textContent = b.act ? '비활성화하기' : '활성화하기';
}
function focus(b) { cur = b; panel(); go(VIEW.body(b)); ui(); }
function overview(v = VIEW.all) { cur = null; go(v); ui(); }
$('#wake').onclick = () => { cur.act = 1 - cur.act; panel(); };
$('#back').onclick = () => overview(); $('#vAll').onclick = () => overview(); $('#vTop').onclick = () => overview(VIEW.top);
$('#play').onclick = () => { if (turn >= TURNS) { turn = 0; playing = true; } else playing = !playing; ui(); };
$('#speed').onclick = () => { speed = { 1: 2, 2: 0.5, 0.5: 1 }[speed]; $('#speed').textContent = speed + '배속'; };
$('#names').onclick = e => { names = !names; e.currentTarget.setAttribute('aria-pressed', names); };
$('#again').onclick = () => { turn = 0; playing = true; bodies.forEach(b => { b.act = b.base; }); overview(); };
time.oninput = () => { scrub = true; turn = +time.value; }; time.onchange = () => { scrub = false; ui(); };
addEventListener('keydown', e => { if (e.key === 'Escape' && cur) overview(); if (e.key === ' ' && !/BUTTON|INPUT/.test(document.activeElement.tagName)) { e.preventDefault(); $('#play').click(); } });
const ray = new THREE.Raycaster(), mouse = new THREE.Vector2(); let down = null;
const pick = e => { mouse.set(e.clientX / W * 2 - 1, 1 - e.clientY / H * 2); ray.setFromCamera(mouse, camera); return ray.intersectObjects(bodies.map(b => b.hit))[0]?.object.userData.b; };
canvas.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
canvas.addEventListener('pointerup', e => { if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return; const b = pick(e); if (b) { if (b !== cur) focus(b); } else if (cur) overview(); });
canvas.addEventListener('pointermove', e => { if (!e.buttons) canvas.classList.toggle('over', !!pick(e)); });
function resize() { W = innerWidth || 1; H = innerHeight || 1; wide = W > 760; const pr = Math.min(devicePixelRatio, 2); renderer.setPixelRatio(pr); composer.setPixelRatio(pr); renderer.setSize(W, H); composer.setSize(W, H); uPx.value = H * pr / 100; camera.aspect = W / H; camera.updateProjectionMatrix(); if (!cur && !tween) { const v = VIEW.all(); camera.position.copy(v.p); controls.target.copy(v.t); } }
addEventListener('resize', resize);
const tmp = V();
function labels() {
  const f = H / 2 / half(), s = bodies.map(b => { tmp.copy(b.g.position).applyMatrix4(camera.matrixWorldInverse); const z = -tmp.z; tmp.copy(b.g.position).project(camera); return { x: (tmp.x + 1) / 2 * W, y: (1 - tmp.y) / 2 * H, z, r: b.r * f / z }; });
  bodies.forEach((b, i) => { const q = s[i], hid = s.some((o, j) => j !== i && o.z < q.z && Math.hypot(o.x - q.x, o.y - q.y) < o.r), on = names && !cur && q.z > 0 && !hid; b.el.style.opacity = on ? 1 : 0; b.el.style.visibility = on ? 'visible' : 'hidden'; b.el.style.transform = `translate(${q.x.toFixed(1)}px,${(q.y + q.r + 4).toFixed(1)}px) translateX(-50%)`; });
}
const qv = new THREE.Quaternion();
function step(dt) {
  uT.value += dt; rate += ((playing && !scrub ? speed : 0) - rate) * (1 - Math.exp(-dt * 6)); if (scrub) rate = 0;
  turn += dt * Math.max(0, rate) / S.한바퀴초; if (turn >= TURNS) { turn = TURNS; if (playing) { playing = false; ui(); } }
  const was = cur?.g.position.clone();
  bodies.forEach((b, i) => { const a = b.a0 + turn * Math.PI * 2 * b.n; b.g.position.set(Math.cos(a) * b.R, 0, -Math.sin(a) * b.R); uBody.value[i].set(b.g.position.x, 0, b.g.position.z, b.r); });
  if (hasSun) uSun.value.copy(bodies[starI].g.position); else uSun.value.set(-20, 12, 20);
  if (tween) { tween.k += dt / tween.dur; const k = ease(tween.k), v = tween.view(); camera.position.lerpVectors(tween.p, v.p, k); controls.target.lerpVectors(tween.t, v.t, k); camera.lookAt(controls.target); if (tween.k >= 1) { tween = null; controls.enabled = true; } }
  else { if (cur) { const d = cur.g.position.clone().sub(was); camera.position.add(d); controls.target.add(d); } controls.update(); }
  shift += ((cur ? 1 : 0) - shift) * (1 - Math.exp(-dt * 4));
  camera.setViewOffset(W, H, wide ? W * 0.16 * shift : 0, H * (wide ? 0.1 : 0.05 + 0.18 * shift), W, H); camera.updateMatrixWorld(); qv.copy(camera.quaternion);
  bodies.forEach((b, i) => {
    b.u.uAct.value += (b.act - b.u.uAct.value) * (1 - Math.exp(-dt * 1.6)); b.halo.quaternion.copy(qv); b.mesh.rotation.y += dt * (b.star ? 0.1 : 0.012 + 0.16 * b.u.uAct.value);
    b.u.uLv.value.copy(uSun.value).sub(b.g.position).normalize().transformDirection(camera.matrixWorldInverse);
    b.sats.forEach((m, j) => { const t = uT.value * (0.8 - j * 0.08) + j * 1.9, o = b.r * (1.4 + j * 0.16), k = 0.25 + (j % 3) * 0.2 - 0.2; m.position.set(Math.cos(t) * o, Math.sin(t) * o * Math.sin(k), Math.sin(t) * o * Math.cos(k)); });
  });
  labels(); if (!scrub) time.value = turn; const s = Math.max(0, turn).toFixed(1); if (s !== shown) { shown = s; $('#turn').textContent = s; time.setAttribute('aria-valuetext', s + '바퀴'); }
}
resize(); ui(); step(0);
let last = performance.now();
renderer.setAnimationLoop(t => { const dt = Math.min((t - last) / 1000, 0.05); last = t; step(dt); composer.render(); });
