import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { STAR, HALO, AIR } from './shaders.js';
import { SURFACE, SURFACE_VERT, createMaps } from './surface.js';
import { createStyle } from './styles.js';
import { LOD, step01, density, createGrid, showLabels } from './hud.js';
import { createFake } from './fake.js';
import { createBeam, createDisc, BANDS, BANDS_VERT } from './cast.js';
import { read, events, sysAt, posAt, along as pathAt, pathOf, FALL, SPILL } from './observe.js';
const $ = s => document.querySelector(s), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = x => { x = clamp(x); return x * x * x * (x * (x * 6 - 15) + 10); };
const list = window.성계, S = window.설정, NB = list.length, TURNS = S.공전수;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = Math.min(innerWidth, innerHeight) < 600;   // 폰
const DIA = { 소: 1, 중: 1.5, 대: 2.2, 특대: 3.2 };
const POW = { '1등성': 2.5, '2등성': 1.58, '3등성': 1, '4등성': 0.63, '5등성': 0.4, '6등성': 0.25, '7등성': 0.16 };   // 3등성을 1로 둔 빛의 세기
const LUM = { '1등성': 100, '2등성': 40, '3등성': 16, '4등성': 6.3, '5등성': 2.5, '6등성': 1, '7등성': 0.4 };   // 1등성을 100으로 둔 밝기 (등급표와 같은 값)
const SHAPE = { '1등성': [1, 1, 1, 0, 0], '2등성': [.84, .72, .55, 0, 0], '3등성': [.66, .48, .12, 0, 0], '4등성': [.5, .28, 0, .25, 0], '5등성': [.36, .15, 0, 1, 0], '6등성': [.3, .06, 0, 0, .78], '7등성': [.22, .025, 0, 0, 1] };

let renderer;
try { renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' }); } catch (e) { $('#err').style.display = 'grid'; throw e; }
document.body.prepend(renderer.domElement);
const canvas = renderer.domElement;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.1;
const scene = new THREE.Scene(); scene.background = new THREE.Color('#06070c');
const camera = new THREE.PerspectiveCamera(36, 1, 0.2, 1500), controls = new OrbitControls(camera, canvas);
Object.assign(controls, { enableDamping: true, enablePan: false, minDistance: 2, maxDistance: 420 });
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, samples: 4 }));
composer.addPass(new RenderPass(scene, camera)); const bloom = new UnrealBloomPass(new THREE.Vector2(2, 2), 0.28, 0.55, 0.92); composer.addPass(bloom); composer.addPass(new OutputPass());

const tmp = V(), UP = V(0, 1, 0);
const uT = { value: 0 }, uTints = Object.fromEntries(Object.entries(window.항성색).map(([k, v]) => [k, new THREE.Color(v)])), hue = d => window.항성색[d.색] ? d.색 : '금색', uE = { value: 0.74 }, uBody = { value: list.map(() => new THREE.Vector4()) };
const NS = Math.max(1, list.filter(d => SHAPE[d.종류]).length), uStars = { value: Array.from({ length: NS }, () => new THREE.Vector4(-20, 12, 20, 0.3)) }, uStarT = { value: list.filter(d => SHAPE[d.종류]).map(d => uTints[hue(d)]) }, BEAM = { 금색: new THREE.Color(1, 0.93, 0.82), 은색: new THREE.Color(0.84, 0.91, 1.06) }, uIs = { value: list.map(d => SHAPE[d.종류] ? 1 : 0) }, uFall = { value: FALL };
/* 성계: 천체 묶음. 다른 성계 안에서 통째로 돌 수 있다 */
const REF = 7, spin = R => R ? Math.pow(REF / R, 1.5) : 0, sys = {}; for (const [k, v] of Object.entries(window.성계들)) sys[k] = { k, v, at: new THREE.Vector2(), g: new THREE.Group() };
Object.values(sys).forEach(s => { const u = sys[s.v.소속]; s.up = u; s.R = u ? u.v.간격[s.v.궤도] : 0; s.n = spin(s.R); s.a0 = (s.v.각도 || 0) * Math.PI / 180; });
const VERT = `varying vec3 vO,vN,vP;void main(){vO=normalize(position);vN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
const FLAT = `varying vec2 vU;void main(){vU=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const SAT = `varying vec3 vO,vN,vP;uniform vec3 uTint;void main(){vec3 G=normalize(vN);float k=max(dot(G,normalize(cameraPosition-vP)),0.);gl_FragColor=vec4(vec3(.62,.72,.9)*(.25+.65*k)+uTint*.12,1.);}`;
const sph = new THREE.SphereGeometry(1, 220, 150), sphS = new THREE.SphereGeometry(1, 72, 48), quad = new THREE.PlaneGeometry(2, 2), satG = new THREE.SphereGeometry(1, 20, 16), hitG = new THREE.SphereGeometry(1, 12, 8);
const space = new THREE.Group(); scene.add(space);
const uBodyC = { value: list.map(d => uTints[hue(d)]) }, uActs = { value: list.map(() => 0) }, uDpr = { value: 1 };
const per = {}; list.filter(d => !d.별도궤도).forEach(d => (per[d.성계 + d.궤도] ??= []).push(d));
const seedOf = d => 3.1 + Math.max(0, Object.keys(DIA).indexOf(d.크기)) * 4.3;
const maps = createMaps(renderer, [...new Set(list.filter(d => !SHAPE[d.종류] && !d.빛빌림 && d.모습 !== '줄무늬').map(seedOf))], window.지도크기 ?? (small ? 1536 : 2048));
const bodies = list.map((d, i) => {
  const sk = new THREE.Group(), tower = d.모습 === '등대', band = d.모습 === '줄무늬', s = tower ? [0.42, 0.13, 0, 0, 0] : d.모습 === '원반' ? [0.56, 0.42, 0.6, 0, 0] : SHAPE[d.종류], r = 0.44 * (small ? 1.35 : 1) * (DIA[d.크기] ?? 1.5), act = d.상태 === '활성' ? 1 : 0, g = new THREE.Group();
  const u = { uT, uE, uTint: { value: uTints[hue(d)] }, uSil: { value: hue(d) === '은색' ? 1 : 0 }, uBody, uLitC: { value: Array.from({ length: 3 }, () => BEAM.금색) }, uIs, uFall, uLit: { value: Array.from({ length: 3 }, () => new THREE.Vector4()) }, uMain: { value: V(-20, 12, 20) }, uSunI: { value: 1.9 }, uMe: { value: i }, uLv: { value: V() }, uSh: { value: 1 }, uA: { value: tower ? 0.72 : d.모습 === '원반' ? 0.84 : 1 }, uFlow: { value: 0 }, uSeed: { value: s ? 6.3 : seedOf(d) }, ...(s || d.빛빌림 || band ? {} : maps.maps[seedOf(d)]),
    uHot: { value: s?.[0] ?? 0 }, uCor: { value: (s?.[1] ?? 0) * 0.5 }, uFl: { value: s?.[2] ?? 0 }, uSpot: { value: s?.[3] ?? 0 }, uCrust: { value: s?.[4] ?? 0 },
    uAct: { value: act }, uOn: { value: new THREE.Color(S.활성색) }, uOff: { value: new THREE.Color(S.비활성색) } };
  const from = d.빛빌림 && list.findIndex(q => q.이름 === d.빛빌림), fake = d.빛빌림 ? createFake({ NB, r, srcR: 0.44 * (small ? 1.35 : 1) * DIA[list[from].크기], shared: { uT, uBody, uIs, uActs, uBodyC, uMe: u.uMe, uOn: u.uOn, uOff: u.uOff, uTint: { value: uTints[hue(list[from])] } } }) : null;
  const mesh = new THREE.Mesh(sph, fake ? fake.skin : new THREE.ShaderMaterial({ defines: { NB }, vertexShader: s ? VERT : band ? BANDS_VERT : SURFACE_VERT, fragmentShader: s ? STAR : band ? BANDS : SURFACE, uniforms: u })); mesh.scale.setScalar(r); mesh.rotation.set(0.12, i, 0.16); sk.add(mesh); g.add(sk);
  const halo = new THREE.Mesh(quad, fake ? fake.shine : new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: u, vertexShader: FLAT, fragmentShader: s ? HALO : AIR })); if (fake) scene.add(fake.band); halo.scale.setScalar(r * (s ? 4.6 : fake ? 2.2 : 1.3)); sk.add(halo);
  const hit = new THREE.Mesh(hitG, new THREE.MeshBasicMaterial({ visible: false })); hit.scale.setScalar(Math.max(r * 1.2, 0.8)); g.add(hit);
  const sm = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: SAT, uniforms: u }), sats = Array.from({ length: Math.min(5, d.에이전트 || 0) }, () => { const m = new THREE.Mesh(satG, sm); m.scale.setScalar(0.055); sk.add(m); return m; });
  scene.add(g);
  const el = document.createElement('button'); el.className = 'label'; el.append(document.createElement('b'), document.createElement('i')); el.firstChild.textContent = d.이름; $('#labels').append(el);
  const own = sys[d.성계] ?? Object.values(sys).find(q => !q.up), path = d.별도궤도 ? pathOf(d.별도궤도) : null, R = path ? path.a : own.v.간격[d.궤도], mates = per[d.성계 + d.궤도] ?? [d], b = { path, disc: d.모습 === '원반', st: {}, shot: { value: 0 }, band, beam: tower ? d.비춤 : null, fake, from, hue: hue(d), sys: own, pow: POW[d.종류] ?? 0, d, i, u, g, sk, mesh, halo, hit, sats, el, r, size: 0.44 * (DIA[d.크기] ?? 1.5), R, star: !!s, act, base: act, a0: d.각도 != null ? d.각도 * Math.PI / 180 : mates.indexOf(d) / mates.length * Math.PI * 2 + [0, 2.2, -0.95, 0.75][d.궤도 % 4], n: path ? 0 : spin(R) };
  if (path) { path.to = sys[d.별도궤도.다가감]; b.a0 = 0; } if (b.disc) { b.ringed = createDisc({ r, uT, tint: u.uTint.value, at: g.position }); sk.add(b.ringed.g); }
  hit.userData.b = b; el.onclick = () => toggle(b); return b;
});
bodies.forEach(b => { if (b.fake) { b.from = bodies[b.from]; b.lean = { by: b.from, d: 0.8 }; } });
bodies.forEach(b => { if (b.beam) b.beam = b.beam.map(n => bodies.find(q => q.d.이름 === n)); });
/* 궤도선. 줄무늬 행성의 궤도는 더 또렷하고 눈금이 있다 */
const orbits = []; Object.values(sys).forEach(s => { [...new Set([...bodies.filter(b => b.sys === s && !b.path).map(b => b.R), ...Object.values(sys).filter(c => c.up === s).map(c => c.R)])].filter(Boolean).forEach(R => orbits.push({ R, sys: s })); space.add(s.g); });
orbits.forEach(o => { const { R, sys: s } = o;
  o.tk = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(Array.from({ length: 144 }, (_, i) => { const a = (i >> 1) / 36 * Math.PI, q = R + (i % 2 ? (i >> 1) % 6 ? 0.10 : 0.22 : 0); return V(Math.cos(a) * q, 0, Math.sin(a) * q); })), new THREE.LineBasicMaterial({ color: '#8f97b0', transparent: true, opacity: 0, depthWrite: false })); s.g.add(o.tk);
  s.g.add(o.ln = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(Array.from({ length: 360 }, (_, i) => V(Math.cos(i / 180 * Math.PI) * R, 0, Math.sin(i / 180 * Math.PI) * R))), new THREE.LineBasicMaterial({ color: '#8f97b0', transparent: true, opacity: bodies.some(b => b.band && b.sys === s && b.R === R) ? 0.72 : 0.26, depthWrite: false })));
  if (bodies.some(b => b.band && b.sys === s && b.R === R)) s.g.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(Array.from({ length: 144 }, (_, i) => { const a = (i >> 1) / 36 * Math.PI, q = R + (i % 2 ? 0.28 : -0.28); return V(Math.cos(a) * q, 0, Math.sin(a) * q); })), new THREE.LineBasicMaterial({ color: '#8f97b0', transparent: true, opacity: 0.6, depthWrite: false })));
});
/* 별도 궤도: 기울어진 타원 하나와, 바닥까지의 높이를 보여주는 선 */
const paths = bodies.filter(b => b.path).map(b => { const pts = Array.from({ length: 721 }, (_, i) => { const p = pathAt(b.path, i / 360 * Math.PI); return V(p[0], p[2], p[1]); }), line = (P, o) => new THREE.Line(new THREE.BufferGeometry().setFromPoints(P), new THREE.LineBasicMaterial({ color: '#8f97b0', transparent: true, opacity: o, depthWrite: false })), drop = line([V(), V(0, 1, 0)], 0.3); space.add(line(pts, 0.42), drop); return { b, pts, drop }; });
/* 성계의 반지름: 속한 천체와 작은 성계까지 모두 들어가는 크기 */
const reach = s => Math.max(...bodies.filter(b => b.sys === s && !b.path).map(b => b.R + 1.3), ...Object.values(sys).filter(c => c.up === s).map(c => c.R + reach(c)));
const top = Object.values(sys).find(s => !s.up), OUT = reach(top); Object.values(sys).forEach(s => { s.r = reach(s); });
/* 등대의 빛줄기 */
bodies.forEach(b => { if (b.beam) { b.ray = createBeam({ r: b.r, uT, len: Math.max(...b.beam.map(q => q.R)) + b.R + 3 }); b.g.add(b.ray.g); } });
/* 좌표 격자 */
{
  scene.gridLines = createGrid(Math.ceil((OUT + 12) / 3) * 3); space.add(scene.gridLines.mesh);
}
/* 항성의 빛을 받아야 보이는 옅은 먼지. 성계마다 따로 돈다 */
const uPx = { value: 1 };
{
  let s = 9; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, inner = Object.values(sys).filter(q => q.up);
  Object.values(sys).forEach(own => {
    const Rm = own.r + 1.1, n = Math.round((own.up ? 1 : 1.7) * (small ? 16000 : 34000)), a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) a.set([Math.sqrt(rnd()) * Rm, rnd() * 6.2832, rnd() + rnd() - 1], i * 3);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3));
    const hole = own.up ? [] : inner;   /* 바깥 성계의 먼지는 안쪽 성계 자리를 비운다 */
    const p = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, defines: { NS }, uniforms: { uT, uStars, uStarT, uPx, uDen: own.den = { value: 1 }, uAt: { value: own.at }, uHole: { value: hole.map(q => q.at) } },
      vertexShader: `uniform float uT,uPx,uDen;uniform vec4 uStars[NS];uniform vec3 uStarT[NS];uniform vec2 uAt;${hole.length ? `uniform vec2 uHole[${hole.length}];` : ''}varying vec3 vC;void main(){float r=position.x,t=position.y+uT*.35*pow(max(r,1.),-1.5);vec3 p=vec3(uAt.x+cos(t)*r,position.z*(.03+.012*min(r,14.)),uAt.y+sin(t)*r);
       float band=.3+.7*smoothstep(.2,.9,.5+.5*sin(r*4.3+sin(r*1.7)*2.));vec4 mv=viewMatrix*vec4(p,1.);vec3 lit=vec3(0.);for(int i=0;i<NS;i++){vec3 d=uStars[i].xyz-p;lit+=uStarT[i]*uStars[i].w/(1.+dot(d,d)*.30);}
       vC=(min(lit,vec3(1.2))*.62+vec3(.030,.034,.048))*band*smoothstep(1.6,2.6,r)*smoothstep(${Rm.toFixed(1)},${(Rm - 3).toFixed(1)},r)*smoothstep(1.5,7.,-mv.z);
       ${hole.map((q, i) => `vC*=smoothstep(${(q.r - 1).toFixed(1)},${(q.r + 1.5).toFixed(1)},distance(p.xz,uHole[${i}]));`).join('')}
       float id=float(gl_VertexID)/${n}.;vC*=(1.-smoothstep(uDen*.82,uDen,id*.999-step(.999,uDen)))*mix(1.45,1.,uDen);gl_PointSize=clamp(uPx*9.5/-mv.z,1.,uPx*.5);gl_Position=projectionMatrix*mv;}`,
      fragmentShader: `varying vec3 vC;void main(){gl_FragColor=vec4(vC*smoothstep(1.,.1,length(gl_PointCoord-.5)*2.)*.7,1.);}` }));
    p.frustumCulled = false; own.dust = p; own.dustN = n; space.add(p);
  });
  const q = [], c = []; for (let i = 0; i < 1100; i++) { const u = rnd() * 2 - 1, t = rnd() * 6.283, k = Math.sqrt(1 - u * u), l = 0.06 + Math.pow(rnd(), 6) * 0.55; q.push(k * Math.cos(t) * 900, u * 900, k * Math.sin(t) * 900); c.push(l, l, l * 1.14); }
  const h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.Float32BufferAttribute(q, 3)); h.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  scene.sky = new THREE.Points(h, new THREE.PointsMaterial({ size: 1.5, sizeAttenuation: false, vertexColors: true, depthWrite: false })); scene.sky.frustumCulled = false; space.add(scene.sky);
}

/* ---------- 카메라 ---------- */
let W = 1, H = 1, wide = true, land = false, tween = null, lift = 0, sheetH = 0; const SHEET = 156;   // 폰 아래 창의 기준 높이
const half = () => Math.tan(camera.fov * Math.PI / 360);
let bare = false, bareK = 0, folded = false, foldK = 0;
const free = () => { const k = 1 - bareK; return wide ? { l: (240 - 186 * foldK) * k, r: 68 * k, t: 0, b: 118 * k } : land ? { l: 286 * k, r: 0, t: 0, b: 0 } : { l: 0, r: 0, t: 60 * k, b: SHEET * k }; };
const fit = (o = OUT) => fit0(o) * H / (H - free().t - free().b), fit0 = o => Math.max(o * 2.45, o / (half() * (W - free().l - free().r) / (H - free().t - free().b)) * (camera.aspect < 0.8 ? 1.16 : 1.25)), along = (az, el, d) => V(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)).multiplyScalar(d);
const VIEW = {
  /* 성계 하나: 그 성계를 따라가며 본다 */
  sys: s => () => { const c = V(s.at.x, 0, s.at.y); return { p: along(0.2, camera.aspect < 0.8 ? 0.92 : 0.5, fit(s.r)).add(c), t: c }; },
  all: () => ({ p: along(0.2, camera.aspect < 0.8 ? 0.92 : 0.5, fit()), t: V() }), top: () => ({ p: along(0, 1.55, Math.max(OUT / half() * 1.3, fit())), t: V() }),
  body: b => {
    const up = V(0, 1, 0), dist = b.r * (b.disc ? 1.35 : 1) * (wide ? 9 : land ? 7.8 : 10.5), c = b.g.position, toSun = b.u.uMain.value.clone().sub(c).setY(0).normalize(), rel = c.clone().sub(V(b.sys.at.x, 0, b.sys.at.y)).setY(0), out = b.R ? rel.normalize() : toSun.lengthSq() > 0.1 && !b.star ? toSun.clone() : V(0.2, 0, 1).normalize(), side = V().crossVectors(up, out);
    let best = null, score = -1e9;
    for (const x of [0.75, -0.75, 1.3, -1.3, 0.2]) for (const y of [0.34, 0.8]) {
      const o = out.clone().multiplyScalar(0.8).addScaledVector(side, x).addScaledVector(up, y).normalize(); let v = (b.star ? 0 : o.dot(toSun) * 0.8) - y * 0.5;
      bodies.forEach(q => { if (q === b) return; const w = q.g.position.clone().sub(c), t = clamp(w.dot(o), 0, dist), gap = w.addScaledVector(o, -t).length() - q.r; if (t > 0 && gap < 0.5) v -= 5 - gap; });
      if (v > score) { score = v; best = o; }
    }
    const a0 = turn * b.n;
    return () => ({ p: best.clone().applyAxisAngle(up, (turn * b.n - a0) * Math.PI * 2).multiplyScalar(dist).add(b.g.position), t: b.g.position.clone() });
  }
};
const go = (view, dur = 1.7) => { tween = { p: camera.position.clone(), t: controls.target.clone(), view, k: 0, dur }; controls.enabled = false; };

/* ---------- 스타일 ---------- */
const STYLES = ['우주', '유리', '모형', '도면'], made = {};
let style = '우주';
function wear(name) {
  style = name; const isSpace = name === '우주';
  if (!isSpace) made[name] ??= createStyle(name, { scene, bodies, NB, NS, orbits, paths, far: (12.1 / OUT) ** 2, shared: { uT, uSun: { value: V() }, uBody, uStars, uIs, uActs, uDpr } });
  space.visible = isSpace; bodies.forEach(b => { b.sk.visible = isSpace; }); Object.entries(made).forEach(([k, v]) => v.show(k === name));
  scene.background.set(isSpace ? '#06070c' : window.스타일색[name].배경);
  renderer.toneMapping = isSpace || name === '유리' ? THREE.ACESFilmicToneMapping : THREE.NoToneMapping;
  bloom.enabled = isSpace || name === '유리'; bloom.strength = isSpace ? 0.12 : 0.22;
  controls.maxPolarAngle = name === '유리' || name === '모형' ? 1.45 : Math.PI;
  document.body.dataset.style = name; document.querySelectorAll('#styles button').forEach(b => b.setAttribute('aria-pressed', b.textContent === name)); resize();
}
let wearing = 0;
function change(name) {
  if (name === style && !wearing) return; const v = $('#veil'); v.style.background = name === '우주' ? '#06070c' : window.스타일색[name].배경; v.classList.add('on'); clearTimeout(wearing);
  wearing = setTimeout(() => { wear(name); requestAnimationFrame(() => requestAnimationFrame(() => { v.classList.remove('on'); wearing = 0; })); }, 260);
}
STYLES.forEach(n => { const b = document.createElement('button'); b.textContent = n; b.onclick = () => change(n); b.title = '키 ' + (STYLES.indexOf(n) + 1); $('#styles').append(b); });

/* ---------- 상태와 화면 ---------- */
const josa = (w, a, b) => ((w.charCodeAt(w.length - 1) - 0xAC00) % 28 ? a : b);
let seen = 0, turn = 0, playing = false, speed = 1, scrub = false, rate = 0, names = true, cur = null, tgt = null, zone = null, obs = [], tick = 9; const near = () => !!cur?.d;   // near: 천체 하나를 가까이 보는 중. zone: 성계 하나만 보는 중
const ev = events(bodies, TURNS, josa), mine = [], time = $('#time'); time.max = TURNS;
const mood = b => b.hue === '은색' ? '활성' : '톤다운', BORROW = '빛을 빌리는 중', kind = b => b.star ? b.d.종류 : b.fake ? BORROW : b.act ? '활성' : '비활성', make = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
/* 관측 대상 목록: 성계별로 묶고, 항성 먼저, 그다음 가운데부터 */
const rank = Object.values(sys), order = [...bodies].sort((a, b) => !!a.path - !!b.path || rank.indexOf(a.sys) - rank.indexOf(b.sys) || b.star - a.star || a.R - b.R); let head = null;
order.forEach(b => {
  if (b.path) { if (head !== b.path) { const h = make('button', 'sys'), out = bodies.filter(q => q.path); h.append(make('b', '', '별도 궤도'), make('span', '', out.length)); h.onclick = () => overview(); $('#list').append(h); } head = b.path; }
  else if (b.sys !== head) { head = b.sys; const s = head, h = make('button', 'sys'); s.el = h; h.append(make('b', '', `${s.k} 성계`), make('span', '', bodies.filter(q => q.sys === s && !q.path).length)); h.onclick = () => enter(s.up ? s : null); $('#list').append(h); }
  const row = make('button', 'row'); b.row = { el: row, name: make('b', '', b.d.이름), sub: make('span', 'sub'), bar: make('i'), num: make('span', 'num') };
  const bar = make('span', 'bar'); bar.append(b.row.bar); row.append(b.row.name, b.row.sub, bar, b.row.num); row.onclick = () => toggle(b); $('#list').append(row);
});
$('#count').textContent = bodies.length;
/* 시간줄: 가려지는 순간을 표시 */
$('#ticks').innerHTML = Array.from({ length: TURNS + 1 }, (_, i) => `<span>${i}</span>`).join('');
const marks = ev.filter(e => e.type === '가려짐').map(e => { const i = make('i'); i.style.left = e.t / TURNS * 100 + '%'; $('#marks').append(i); return { e, i }; });
const note = text => { mine.push({ t: turn, type: '조작', text }); if (mine.length > 40) mine.shift(); tick = 9; };
function ui() {
  const pl = playing ? '정지' : turn >= TURNS ? '다시 재생' : '재생'; $('#play').title = pl; $('#play').setAttribute('aria-label', pl); document.body.classList.toggle('playing', playing); document.body.classList.toggle('tracking', !!tgt); tick = 9;
  $('#near').textContent = near() ? '멀리' : '가까이'; $('#vAll').setAttribute('aria-pressed', !zone); $('#vIn').setAttribute('aria-pressed', !!zone); Object.values(sys).forEach(s => s.el.setAttribute('aria-pressed', s === (zone ?? top))); $('#wake').hidden = !tgt || tgt.star || !!tgt.fake; if (tgt) $('#wake').textContent = tgt.act ? '비활성화' : '활성화';
  marks.forEach(({ e, i }) => { i.className = tgt && e.i === tgt.i ? 'on' : ''; }); bodies.forEach(b => b.row.el.setAttribute('aria-pressed', b === tgt));
}
function track(b) { if (tgt !== b) { tgt = b; if (b) note(`${b.d.이름} 추적 시작`); lock = 0; } ui(); }
function focus(b) { if (intro) endIntro(); track(b); cur = b; spread(false); go(VIEW.body(b)); ui(); }
function overview(v) { cur = zone; go(v ?? (zone ? VIEW.sys(zone) : VIEW.all)); ui(); }
function enter(s) { if (intro) endIntro(); zone = s; spread(false); overview(); }
function drop() { if (!tgt) return; note(`${tgt.d.이름} 추적 해제`); tgt = null; if (near()) overview(); ui(); }
const toggle = b => b === tgt ? drop() : focus(b);   // 고른 천체를 다시 누르면 해제
$('#near').onclick = () => near() ? overview() : focus(tgt);
$('#wake').onclick = () => { tgt.act = 1 - tgt.act; note(`${tgt.d.이름} ${tgt.act ? '활성화' : '비활성화'}`); ui(); };
$('#drop').onclick = drop;
$('#vAll').onclick = () => { pop(); enter(null); }; $('#vIn').onclick = () => { pop(); enter(Object.values(sys).find(s => s.up)); }; $('#vTop').onclick = () => { pop(); zone = null; overview(VIEW.top); };
/* 폰: 아래 창 펼치기(누르거나 밀기), 위쪽 작은 창 */
function spread(o) { $('#sheet').classList.toggle('open', o); $('#up').setAttribute('aria-expanded', o); $('#sum').setAttribute('aria-expanded', o); if (o) pop(); }
function pop(n) { const r = $('#right'); if (n && r.dataset.pop !== n) r.dataset.pop = n; else delete r.dataset.pop; $('#bStyle').setAttribute('aria-expanded', r.dataset.pop === 'styles'); $('#bView').setAttribute('aria-expanded', r.dataset.pop === 'tools'); }
$('#up').onclick = $('#sum').onclick = () => spread(!$('#sheet').classList.contains('open')); $('#bStyle').onclick = () => pop('styles'); $('#bView').onclick = () => pop('tools');
{
  const sh = $('#sheet'); let y0 = null, swiped = false;
  sh.addEventListener('pointerdown', e => { swiped = false; y0 = e.target.closest('#time,#deep') ? null : e.clientY; });
  sh.addEventListener('pointerup', e => { if (y0 !== null && Math.abs(e.clientY - y0) > 22) { swiped = true; spread(e.clientY < y0); } y0 = null; }); sh.addEventListener('pointercancel', () => { y0 = null; });
  sh.addEventListener('click', e => { if (swiped) { swiped = false; e.stopPropagation(); e.preventDefault(); } }, true);
}
$('#play').onclick = () => { if (turn >= TURNS) { turn = 0; mine.length = 0; playing = true; } else playing = !playing; ui(); };
const SPEEDS = [0.5, 1, 2], pace = d => { const i = clamp(SPEEDS.indexOf(speed) + d, 0, SPEEDS.length - 1); speed = SPEEDS[i]; $('#speed').textContent = speed; $('#slow').setAttribute('aria-disabled', i === 0); $('#fast').setAttribute('aria-disabled', i === SPEEDS.length - 1); };
$('#slow').onclick = () => pace(-1); $('#fast').onclick = () => pace(1); pace(0);
$('#names').onclick = e => { names = !names; e.currentTarget.setAttribute('aria-pressed', names); };
$('#again').onclick = () => { turn = 0; mine.length = 0; playing = true; bodies.forEach(b => { b.act = b.base; }); tgt = null; overview(); };
time.oninput = () => { scrub = true; turn = +time.value; }; time.onchange = () => { scrub = false; ui(); };
addEventListener('keydown', e => {
  if (intro) { if (/^(Escape|Enter| )$/.test(e.key)) { e.preventDefault(); endIntro(); } return; }
  if (/^h$/i.test(e.key)) hide(!bare); if (/^r$/i.test(e.key) && !e.metaKey && !e.ctrlKey) return startIntro(false); if (/^f$/i.test(e.key)) { if (isFull()) full(false); else { hide(true); full(true); } }
  if (e.key === 'Escape') { if (near()) overview(); else if (bare) hide(false); else if (tgt) $('#drop').click(); else if (zone) enter(null); } if (STYLES[+e.key - 1]) change(STYLES[+e.key - 1]);
  if (e.key === ' ' && !/BUTTON|INPUT/.test(document.activeElement.tagName)) { e.preventDefault(); $('#play').click(); }
});

/* 관측 대상 창: 제목을 누르면 왼쪽으로 빠지고, 남은 화살표를 누르면 돌아온다 */
const fold = v => { folded = v; document.body.classList.toggle('fold', v); setTimeout(() => $(v ? '#unfold button' : '#fold').focus({ preventScroll: true }), 300); };
$('#fold').onclick = () => fold(true); $('#unfold button').onclick = () => fold(false);

/* 카메라 다이얼: 끌면 돌아간다 */
$('#dticks').innerHTML = Array.from({ length: 72 }, (_, i) => `<path class="${i % 9 ? 't' : ''}" d="M66 ${i % 9 ? 8 : 6}V12" transform="rotate(${i * 5} 66 66)"/>`).join('');
{
  const d = $('#dial'); let a = null; const at = e => { const r = d.getBoundingClientRect(); return Math.atan2(e.clientX - r.left - r.width / 2, r.top + r.height / 2 - e.clientY); };
  d.onpointerdown = e => { if (tween) return; a = at(e); d.setPointerCapture(e.pointerId); d.classList.add('grab'); };
  d.onpointermove = e => { if (a === null || tween) return; const n = at(e); camera.position.sub(controls.target).applyAxisAngle(UP, Math.atan2(Math.sin(n - a), Math.cos(n - a))).add(controls.target); a = n; tick = 9; };
  d.onmousedown = e => e.preventDefault();   // 끄는 동안 글자가 선택되지 않게
  d.onpointerup = d.onpointercancel = d.onlostpointercapture = () => { a = null; d.classList.remove('grab'); };
}
/* 넓은 화면은 창을 나눠 두고, 폰은 같은 부품을 아래 창 하나에 모은다 */
let laid = null;
function place() {
  document.body.classList.toggle('phone', !wide); document.body.classList.toggle('land', land); if (laid === wide) return; laid = wide; const g = q => $(q);
  if (wide) { g('#right').after(g('#info')); g('#info').classList.add('box'); g('#info').append(g('#facts')); g('#menu').append(g('#acts')); g('#left').append(g('#list')); g('#rec').append(g('#log')); g('#ctl').append(g('#play'), g('#rate'), g('#again')); g('#clock').append(g('#track')); }
  else { g('#sum').after(g('#acts')); g('#deep').prepend(g('#facts'), g('#list')); g('#tail').append(g('#log'), g('#rate'), g('#again')); g('#slim').prepend(g('#play'), g('#track')); }
  spread(false); pop();
}

/* UI 숨기기와 풀스크린 감상 */
let idle = 0, waking = 0; const root = document.documentElement, isFull = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
function hide(v) { bare = v; idle = 0; document.body.classList.toggle('bare', v); spread(false); pop(); if (!near()) go(zone ? VIEW.sys(zone) : VIEW.all, 1.4); if (v) stir(); }
const full = async on => { try { if (on) await (root.requestFullscreen?.() ?? root.webkitRequestFullscreen?.()); else if (isFull()) await (document.exitFullscreen?.() ?? document.webkitExitFullscreen?.()); } catch (e) { /* 풀스크린을 막는 곳에서는 UI만 숨긴다 */ } };
const stir = () => { idle = 0; if (!bare) return; document.body.classList.add('stir'); clearTimeout(waking); waking = setTimeout(() => document.body.classList.remove('stir'), 2200); };
$('#bBare').onclick = () => { hide(true); $('#show').focus({ preventScroll: true }); };
$('#show').onclick = () => { hide(false); full(false); $('#bBare').focus({ preventScroll: true }); }; $('#more').onclick = () => full(!isFull());
const fullChange = () => { const l = isFull() ? '풀스크린 끝내기' : '풀스크린'; $('#more').title = l; $('#more').setAttribute('aria-label', l); if (!isFull() && bare) hide(false); };
['fullscreenchange', 'webkitfullscreenchange'].forEach(n => document.addEventListener(n, fullChange)); if (!root.requestFullscreen && !root.webkitRequestFullscreen) $('#more').hidden = true;
['pointermove', 'pointerdown', 'wheel'].forEach(n => addEventListener(n, stir, { passive: true }));

/* 0.1초마다 글자를 갱신 */
const COVERED = '<svg width="20" height="20" viewBox="0 0 24 24" role="img" aria-label="가려짐"><title>가려짐</title><path d="M6.22 15.11A6.5 6.5 0 1 1 15.11 6.22" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><circle cx="14.5" cy="14.5" r="6.5" fill="currentColor"/></svg>';
function write() {
  if (!wide) sheetH = $('#sheet').offsetHeight + 18;
  bodies.forEach((b, i) => {
    const o = obs[i], R = b.row, hid = o.cover > 0.5; R.el.classList.toggle('hid', hid); R.el.classList.toggle('sun', b.star); R.el.classList.toggle('sil', b.hue === '은색');
    R.sub.textContent = `${b.fake ? '빛 빌림' : kind(b)}, ${b.d.크기}`; R.num.textContent = b.star ? '발광' : hid ? '가려짐' : Math.round(o.light); R.bar.style.width = (b.star ? 100 : o.light) + '%';
  });
  if (tgt) {
    const o = obs[tgt.i], n = tgt.d.에이전트; $('#who b').textContent = tgt.d.이름; $('#who span').textContent = `${tgt.star ? mood(tgt) + ', ' : ''}${kind(tgt)}, ${tgt.d.크기}${n ? `, 에이전트 ${n}` : ''}`;
    const v = [['대상', tgt.d.이름], ['상태', kind(tgt)], ['크기', tgt.d.크기], ['궤도', tgt.path ? '별도' : tgt.R ? tgt.d.궤도 : '가운데'], tgt.star ? ['밝기', LUM[tgt.d.종류]] : [bodies[o.main].d.이름 + '까지', o.dist.toFixed(1)], tgt.star ? ['상태', mood(tgt)] : ['받는 빛', Math.round(o.light) + '%'], ['가려짐', tgt.star ? '-' : Math.round(o.cover * 100) + '%'], ['에이전트', tgt.d.에이전트 || '-']];
    v.forEach(([k, x], i) => { const e = $('#facts').children[i] ?? $('#facts').appendChild(make('div')); if (!e.firstChild) e.append(make('dt'), make('dd')); e.children[0].textContent = k; e.children[1].textContent = x; e.className = x === '-' ? 'no' : ''; });
    const hid = o.cover > 0.5, em = $('#sum em'); $('#sum b').textContent = tgt.d.이름; $('#sum span').textContent = $('#who span').textContent; const say = tgt.star ? '발광' : hid ? '가려짐' : '빛 ' + Math.round(o.light);
    if (em.dataset.v !== say) { em.dataset.v = say; if (hid && !tgt.star) em.innerHTML = COVERED; else em.textContent = say; }   // 가려짐은 천체가 겹친 아이콘으로
    em.className = tgt.star ? tgt.hue === '은색' ? 'sun sil' : 'sun' : hid ? 'hid' : '';
  }
  const L = [...ev.filter(e => e.t <= turn), ...mine.filter(e => e.t <= turn + 1e-6)].sort((a, b) => a.t - b.t).slice(-(wide ? 4 : 2)), log = $('#log');
  while (log.children.length < L.length) { const li = make('li'); li.append(make('span'), make('em')); log.append(li); } while (log.children.length > L.length) log.lastChild.remove();
  L.forEach((e, i) => { const li = log.children[i]; li.className = e.type === '가려짐' ? 'r' : e.type === '조작' ? 'y' : ''; li.children[0].textContent = e.t.toFixed(2); li.children[1].textContent = e.text; });
  $('#turn').textContent = turn.toFixed(2); time.setAttribute('aria-valuetext', turn.toFixed(1) + '바퀴');
  const d = camera.position.clone().sub(controls.target), az = (THREE.MathUtils.radToDeg(Math.atan2(d.x, d.z)) + 360) % 360, el = THREE.MathUtils.radToDeg(Math.asin(clamp(d.y / d.length(), -1, 1)));
  $('#needle').setAttribute('transform', `rotate(${az.toFixed(1)} 66 66)`); $('#az').textContent = Math.round(az) % 360 + '°'; $('#el').textContent = Math.round(el) + '°';
}

/* 추적 표시: 활성은 네모 모서리, 비활성은 마름모 모서리, 항성은 원 */
const XML = 'http://www.w3.org/2000/svg', svg = $('#marksvg'), el = (n, c) => { const e = document.createElementNS(XML, n); if (c) e.setAttribute('class', c); svg.append(e); return e; };
const sight = el('path', 'sight'), lockEl = el('path', 'lock'), lead = el('path', 'lead'); bodies.forEach(b => { b.mk = el('path', 'mk'); });
/* 작게 보이는 안쪽 성계를 대신하는 이름표 */
const packs = Object.values(sys).filter(s => s.up).map(s => { const e = make('button', 'label pack'); e.append(make('b', '', `${s.k} 성계`), make('i', '', bodies.filter(b => b.sys === s).length)); e.onclick = () => enter(s); $('#labels').append(e); return { s, el: e, st: {}, on: false }; });
let spots = [], lock = 1, menu = null, held = false; const MW = 132, menuEl = $('#menu');
const corners = (P, k) => P.map(([x, y], i) => { const a = P[(i + 3) % 4], b = P[(i + 1) % 4], n = q => q.toFixed(1); return `M${n(x + (a[0] - x) * k)} ${n(y + (a[1] - y) * k)}L${n(x)} ${n(y)}L${n(x + (b[0] - x) * k)} ${n(y + (b[1] - y) * k)}`; }).join('');
menuEl.onpointerenter = e => { held = e.pointerType === 'mouse'; }; menuEl.onpointerleave = () => { held = false; };
/* 고른 천체 옆에 메뉴를 붙인다. 다른 천체를 덜 가리는 쪽을 고르고, 마우스가 올라가 있으면 멈춘다 */
function hang(s, q, w) {
  const F = free(), mh = menuEl.offsetHeight, Y = d => clamp(q.y - mh / 2 + d * mh * 0.62, 12, H - F.b - mh - 8), X = { [-1]: q.x - w - 30 - MW, 1: q.x + w + 30 }, ok = v => X[v] >= F.l && X[v] + MW <= W - F.r;
  if (menu?.b !== tgt || !ok(menu.v)) { const c = (v, d) => (ok(v) ? 0 : 100) + Math.abs(d) * 0.4 + s.filter(o => o !== q && o.z > 0 && o.x + o.r + 6 > X[v] && o.x - o.r - 6 < X[v] + MW && o.y + o.r + 6 > Y(d) && o.y - o.r - 6 < Y(d) + mh).length; let m = 1e9; [-1, 1].forEach(v => [0].forEach(d => { const k = c(v, d); if (k < m) { m = k; menu = { b: tgt, v, d }; } })); held = false; }
  const y = Y(menu.d);
  if (!held) { menu.x = clamp(X[menu.v], F.l, W - F.r - MW); menu.y = y; menuEl.style.transform = `translate(${menu.x.toFixed(1)}px,${menu.y.toFixed(1)}px)`; }
  const v = menu.v, e = menu.x + (v < 0 ? MW : 0), x0 = q.x + v * w, y0 = clamp(q.y, menu.y + 8, menu.y + mh - 8); return (e - x0) * v > 0 ? `M${x0.toFixed(1)} ${q.y.toFixed(1)}L${e.toFixed(1)} ${y0.toFixed(1)}` : '';
}
const side = (x, w) => x + w + 100 <= W - free().r ? 1 : x - w - 100 >= free().l ? -1 : 0;   // 이름표를 둘 쪽. 자리가 없으면 0
/* 확대 정도에 따라 격자, 궤도, 입자의 양을 바꾼다 */
function detail(dt) {
  const f = H / 2 / half(), at = s => Math.max(1, Math.hypot(camera.position.x - s.at.x, camera.position.y, camera.position.z - s.at.y));
  Object.values(sys).forEach(s => { s.px = s.r * f / at(s); const d = density(s.px); s.den.value += (d - s.den.value) * (1 - Math.exp(-dt * 5)); s.dust.geometry.setDrawRange(0, Math.ceil(s.dustN * Math.min(1, s.den.value))); });
  orbits.forEach(o => { const px = o.R * f / at(o.sys); o.k = step01(px, LOD.궤도); const near = step01(px, [900, 3200]); o.ln.material.opacity = (o.base ??= o.ln.material.opacity) * o.k * (1 - 0.35 * near); o.tk.material.opacity = 0.34 * step01(px, LOD.눈금) * (1 - 0.3 * near); o.tk.visible = o.tk.material.opacity > 0.01; });
  scene.gridLines.set(camera.position.distanceTo(controls.target), 0.24 * (1 - bareK));
}
function labels(dt) {
  const f = H / 2 / half(), s = bodies.map(b => { tmp.copy(b.g.position).applyMatrix4(camera.matrixWorldInverse); const z = -tmp.z; tmp.copy(b.g.position).project(camera); return { x: (tmp.x + 1) / 2 * W, y: (1 - tmp.y) / 2 * H, z, r: b.r * f / z }; });
  bodies.forEach((b, i) => { b.mesh.geometry = s[i].z > 0 && s[i].r < 60 ? sphS : sph; });   // 작게 보일 때는 가벼운 모델
  lock = Math.min(1, lock + dt * 2.6);
  const n = x => x.toFixed(1), rankOf = b => b === tgt ? 1e4 : (b.star ? 1e3 : 0) + b.r, by = bodies.map((_, i) => i).sort((a, b) => rankOf(bodies[b]) - rankOf(bodies[a]));
  /* 안쪽 성계가 작게 보이면 접는다. 경계에서 깜빡이지 않게 펴지는 값을 조금 크게 둔다 */
  packs.forEach(p => { p.px = p.s.px ?? 1e4; p.few = !intro && zone !== p.s && p.px < LOD.줄이기 * (p.few ? 1.1 : 1); p.on = !intro && zone !== p.s && p.px < LOD.접기 * (p.on ? 1.12 : 1); });
  const quiet = b => b !== tgt && !b.star && b.R && DIA[b.d.크기] < 2 && packs.some(p => p.few && p.s === b.sys);
  const packed = b => b !== tgt && packs.some(p => p.on && p.s === b.sys);
  bodies.forEach((b, i) => { const q = s[i]; q.a = intro ? ease((introT - b.lockAt) / 0.32) : 1; q.hid = s.some((o, j) => j !== i && o.z > 0 && o.z < q.z && Math.hypot(o.x - q.x, o.y - q.y) < o.r); q.on = q.z > 0 && q.a > 0; });
  bodies.forEach((b, i) => {
    const q = s[i], t = b === tgt, a = q.a, st = b.st, w = q.w = (q.r + 6) * (1 + (1 - a) * 3.2), cov = obs[i].cover > 0.5; st.ma = (st.ma ?? 1) + ((b.star || (!packed(b) && q.r >= LOD.마커) ? 1 : 0) - (st.ma ?? 1)) * (1 - Math.exp(-dt * 8)); const ma = t ? 0 : a * st.ma * (q.hid ? 0.35 : 1);
    b.mk.style.display = q.on && ma > 0.02 ? '' : 'none'; b.mk.style.opacity = ma; b.mk.setAttribute('class', 'mk' + (b.star ? b.hue === '은색' ? ' sun sil' : ' sun' : cov ? ' hid' : ''));
    if (q.on && ma > 0.02) { const k = 5; b.mk.setAttribute('d', b.star ? `M${n(q.x - w)} ${n(q.y)}a${n(w)} ${n(w)} 0 1 0 ${n(2 * w)} 0a${n(w)} ${n(w)} 0 1 0 ${n(-2 * w)} 0` + (k ? `M${n(q.x)} ${n(q.y - w - k)}v${n(k)}M${n(q.x)} ${n(q.y + w)}v${n(k)}M${n(q.x - w - k)} ${n(q.y)}h${n(k)}M${n(q.x + w)} ${n(q.y)}h${n(k)}` : '')
      : b.act ? corners([[q.x - w, q.y - w], [q.x + w, q.y - w], [q.x + w, q.y + w], [q.x - w, q.y + w]], 0.11) : corners([[q.x, q.y - w * 1.36], [q.x + w * 1.36, q.y], [q.x, q.y + w * 1.36], [q.x - w * 1.36, q.y]], 0.15)); }
    /* 가까이 있어 크게 보이는 천체는 이름 아래에 상태와 받는 빛까지 적는다 */
    st.full = !t && q.r > LOD.자세히 * (st.full ? 0.86 : 1); const sub = st.full ? `${b.fake ? '빛 빌림' : kind(b)}, ${b.d.크기}` : '';
    if (st.sub !== sub) { st.sub = sub; b.el.lastChild.textContent = sub; st.lw = b.el.offsetWidth; st.lh = b.el.offsetHeight; } b.el.classList.toggle('hid', cov); b.el.classList.toggle('t', t);
  });
  const items = by.map(i => {
    const b = bodies[i], q = s[i], st = b.st, w = q.w, lw = st.lw, lh = st.lh;
    if (b !== tgt) { const k = b.star || b.act ? w : w * 0.9, x = q.x + k + 3, y = q.y - k - 5; return { b, st, box: [x, y, x + lw, y + lh], show: names && q.on && q.a > 0.9 && !q.hid && !packed(b) && !quiet(b) }; }
    const dir = side(q.x, w), x = dir === 0 ? q.x - w - 3 : q.x + dir * (w + 24) - (dir < 0 ? lw : 0), y = q.y - w - (dir === 0 ? 20 : 23), vis = names && q.on && !wide; b.el.style.opacity = vis ? 1 : 0; b.el.style.visibility = vis ? 'visible' : 'hidden'; b.el.style.transform = `translate(${n(x)}px,${n(y)}px)`; st.la = 0; st.ok = false;
    return { b, st, box: [x, y, x + lw, y + lh], show: vis, fixed: true };
  });
  packs.forEach(p => { tmp.set(p.s.at.x, 0, p.s.at.y).project(camera); p.st.lw ??= p.el.offsetWidth; p.st.lh ??= p.el.offsetHeight; const x = (tmp.x + 1) / 2 * W - p.st.lw / 2, y = (1 - tmp.y) / 2 * H + p.px * 0.72; items.splice(items.filter(q => q.b.star || q.b === tgt).length, 0, { b: p, st: p.st, box: [x, y, x + p.st.lw, y + p.st.lh], show: names && p.on && tmp.z < 1 }); });
  showLabels(items, dt);
  items.forEach(({ b, st, box, fixed }) => { if (fixed) return; const o = st.la, v = o > 0.03; b.el.style.opacity = o; b.el.style.visibility = v ? 'visible' : 'hidden'; if (v) b.el.style.transform = `translate(${n(box[0])}px,${n(box[1])}px)`; });
  spots = s; const show = !!tgt && s[tgt.i].z > 0; [sight, lockEl, lead].forEach(e => { e.style.display = show ? '' : 'none'; });
  if (show) {
    const q = s[tgt.i], e = ease(lock), w = q.r + 6, p = (x, y) => `${(q.x + x * w).toFixed(1)} ${(q.y + y * w).toFixed(1)}`;
    /* 네 조각으로 끊긴 고리와 십자 눈금 */
    const R = q.r + 11 + (1 - e) * 60, g0 = 0.2; lockEl.setAttribute('d', [0, 1, 2, 3].map(i => { const A = i * Math.PI / 2, P = (r, a) => `${(q.x + Math.cos(a) * r).toFixed(1)} ${(q.y + Math.sin(a) * r).toFixed(1)}`; return `M${P(R, A + g0)}A${R.toFixed(1)} ${R.toFixed(1)} 0 0 1 ${P(R, A + Math.PI / 2 - g0)}M${P(R - 4, A)}L${P(R + 5, A)}`; }).join(''));
    const l = wide ? hang(s, q, q.r + 16) : '', v = side(q.x, q.r + 6), g = clamp((lock - 0.45) / 0.4); lead.setAttribute('d', wide ? (lock > 0.6 && !tween ? l : '') : !v ? '' : `M${p(v, -1)}l${(12 * g * v).toFixed(1)} ${(-12 * g).toFixed(1)}h${(10 * g * v).toFixed(1)}`);
    const sun = obs[tgt.i].main, o = sun >= 0 && s[sun].z > 0 ? s[sun] : null; sight.style.display = o ? '' : 'none'; sight.setAttribute('class', 'sight' + (obs[tgt.i].cover > 0.5 ? ' hid' : '')); if (o) sight.setAttribute('d', `M${o.x.toFixed(1)} ${o.y.toFixed(1)}L${q.x.toFixed(1)} ${q.y.toFixed(1)}`);
  }
  menuEl.classList.toggle('on', show && wide && lock > 0.6 && !tween);
  return s;
}

/* ---------- 접속 오프닝 ---------- */
let intro = false, introT = 0; const LOG = 1.5, HEAD = 2.1, ACQ = 2.35, END = 7.2;
const pad = n => String(n).padStart(2, '0'), HEADLINE = 'Simulate before you restructure.', KICK = '↳ GALACTIC, Concept v0.1';
const boot = () => { const d = new Date(), c = f => bodies.filter(f).length; return `GALAXY ORGANIZATION MODELING (${d.toLocaleString('en-US', { month: 'short' }).toUpperCase()} ${pad(d.getDate())} ${d.getFullYear()}. ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())})
ORGANIZATIONAL DYNAMICS SIMULATOR. CONCEPT V0.1

NOT A GAME ABOUT RUNNING AN ORGANIZATION.
A LABORATORY FOR OBSERVING HOW ONE ACTUALLY WORKS.
↳ STARS AND PLANETS ARE NOT PERFORMANCE GRADES. THEY ARE STATES,
OBSERVED IN A GIVEN PLACE, AT A GIVEN TIME.

----------

BEGIN OBSERVATION...
↳ ${TURNS} ORBITS, ${rank.length} SYSTEMS, ${bodies.length} BODIES
STARS, ACTIVE: ${c(b => b.star && b.hue === '은색')}
STARS, TONED DOWN: ${c(b => b.star && b.hue !== '은색')}
PLANETS, ACTIVE: ${c(b => !b.star && b.act)}
PLANETS, INACTIVE: ${c(b => !b.star && !b.act && !b.fake)}
BORROWING LIGHT: ${c(b => b.fake)}
AGENTS: ${list.reduce((a, q) => a + (q.에이전트 || 0), 0)}
OCCLUSIONS FORECAST: ${ev.filter(e => e.type === '가려짐').length}

READY IN ${(performance.now() / 1000).toFixed(1)}S`; };
let text = '', from = null;
const hero = bodies.find(b => b.sys === top && !b.R) ?? bodies[0], GAP = Math.min(0.22, 1.7 / bodies.length), picks = [...bodies].sort((a, b) => (b === hero) - (a === hero) || b.star - a.star || a.R - b.R);   // 가운데 항성부터
function startIntro(short) { intro = true; introT = short ? HEAD : 0; from = null; text = boot(); playing = false; turn = 0; tgt = cur = zone = null; tween = null; if (bare) hide(false); picks.forEach((b, k) => { b.lockAt = ACQ + 1.0 + k * GAP; }); document.body.classList.add('intro'); document.body.classList.remove('up'); $('#boot').textContent = ''; const v = VIEW.all(); tween = null; camera.position.copy(v.p); controls.target.copy(v.t); camera.lookAt(v.t); $('#veil').style.background = 'var(--bg)'; ui(); }
function endIntro() { intro = false; document.body.classList.remove('intro'); document.body.classList.add('up'); $('#veil').style.cssText = ''; $('#head').style.opacity = 0; controls.enabled = true; playing = !calm; if (!tgt) track(hero); try { sessionStorage.setItem('gom', '1'); } catch (e) {} ui(); }
function introStep(s) {
  const t = introT, bt = $('#boot'), ring = $('#ring'), S = s[hero.i];
  if (t < LOG + 0.6) {   // 글자가 먼저 쏟아지고 커서가 조금 늦게 따라간다
    const n = Math.min(text.length, Math.floor(t * 780)), k = Math.min(n, Math.floor(Math.max(0, t - 0.04) * 740)); let c = k < text.length ? k : -1; if (c >= 0 && text[c] === '\n') c--;
    bt.replaceChildren(document.createTextNode(c < 0 ? text.slice(0, n) : text.slice(0, c))); if (c >= 0) bt.append(make('i', '', text[c] ?? ' '), document.createTextNode(text.slice(c + 1, n))); else if (t < 1.1) bt.append(make('i', '', ' '));
  }
  bt.style.opacity = 1 - ease((t - LOG) / 0.45);
  /* 흐린 고리가 돌다가 그 자리에서 솔이 떠오른다 */
  const q = clamp((t - 0.75) / 0.9) * (1 - ease((t - ACQ - 1.5) / 1.4)); ring.style.opacity = q * 0.8; ring.style.transform = `translate(${S.x}px,${S.y}px) translate(-50%,-50%) rotate(${t * 300}deg) scale(${Math.max(0.8, (S.r * 2 + 16) / 64)})`;
  /* 선이 먼저 뻗고, 그 위아래로 글자가 타이핑된다 */
  const h = t - HEAD; $('#head').style.opacity = h < 0 ? 0 : 1 - ease((t - END + 0.9) / 0.8); $('#rule').style.transform = `scaleX(${1 - Math.pow(1 - clamp(h / 1.1), 3)})`; $('#say').textContent = HEADLINE.slice(0, Math.floor(clamp(h / 1.05) * HEADLINE.length)); $('#kick').textContent = KICK.slice(0, Math.floor(clamp((h - 0.35) / 0.6) * KICK.length));
  if (t > ACQ) document.body.classList.add('up');
  $('#veil').style.transition = 'none'; $('#veil').style.opacity = 1 - Math.pow(clamp((t - ACQ - 1.1) / 3.4), 1.7);   // 3D 만 느긋하게
  if (t > ACQ + 1.0 + bodies.length * GAP + 0.5 && !tgt) track(hero);
  if (t > END) endIntro();
}
$('#skip').onclick = () => endIntro(); $('#replay').onclick = () => startIntro(false);

const ray = new THREE.Raycaster(), mouse = new THREE.Vector2(); let down = null;
const pick = e => { mouse.set(e.clientX / W * 2 - 1, 1 - e.clientY / H * 2); ray.setFromCamera(mouse, camera); const b = ray.intersectObjects(bodies.map(b => b.hit))[0]?.object.userData.b; if (b || wide) return b;
  let near = 26, n; spots.forEach((q, i) => { const d = Math.hypot(q.x - e.clientX, q.y - e.clientY) - q.r; if (q.z > 0 && d < near) { near = d; n = bodies[i]; } }); return n; };   // 폰에서는 천체 근처만 눌러도 고른다
canvas.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; pop(); });
canvas.addEventListener('pointerup', e => { if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return; const b = pick(e); if (intro) return endIntro(); if (b) toggle(b); else if (near()) overview(); });
canvas.addEventListener('pointermove', e => { if (!e.buttons) canvas.classList.toggle('over', !!pick(e)); });
let was0 = 0;
function resize() { W = innerWidth || 1; H = innerHeight || 1; wide = W > 900 && H > 500; land = !wide && H <= 500 && W > H * 1.2; place(); const pr = Math.min(devicePixelRatio, wide ? (style === '유리' ? 1.5 : 2) : style === '유리' ? 1.25 : 2); uDpr.value = pr; renderer.setPixelRatio(pr); composer.setPixelRatio(pr); renderer.setSize(W, H); composer.setSize(W, H); uPx.value = H * pr / 100; camera.aspect = W / H; camera.updateProjectionMatrix(); if (!tween && Math.abs(camera.aspect / was0 - 1) > (wide ? 0 : 0.2)) { const v = near() ? VIEW.body(cur)() : zone ? VIEW.sys(zone)() : VIEW.all(); if (!near() || !wide) { camera.position.copy(v.p); controls.target.copy(v.t); } } was0 = camera.aspect; }   // 주소창이 접히는 정도로는 시점을 바꾸지 않는다
addEventListener('resize', resize);
const qv = new THREE.Quaternion();
function step(dt) {
  maps.step(); if (intro) introT += dt; obs = read(bodies, turn);
  uT.value += dt; rate += ((playing && !scrub ? speed : 0) - rate) * (1 - Math.exp(-dt * 6)); if (scrub) rate = 0;
  turn += dt * Math.max(0, rate) / S.한바퀴초; if (turn >= TURNS) { turn = TURNS; if (playing) { playing = false; ui(); } }
  const was = cur?.g.position.clone(), wasTurn = seen; seen = turn;
  Object.values(sys).forEach(s => { const p = sysAt(s, turn); s.at.set(p[0], p[1]); s.g.position.set(p[0], 0, p[1]); }); let si = 0;
  bodies.forEach((b, i) => { const p = posAt(b, turn); b.g.position.set(p[0], p[2], p[1]); uBody.value[i].set(p[0], p[2], p[1], b.r); if (b.star) uStars.value[si++].set(p[0], p[2], p[1], b.pow * (b.beam ? SPILL : 1)); });
  bodies.forEach((b, i) => {   // 가장 밝은 셋의 빛을 받는다. 네 번째 밝기만큼 빼서 순서가 바뀔 때 튀지 않게 한다
    const L = obs[i].near, cut = L[3]?.e ?? 0; for (let k = 0; k < 3; k++) { const q = L[k], l = b.u.uLit.value[k]; if (q) { const p = bodies[q.k].g.position; l.set(p.x, p.y, p.z, (q.e - cut) * (1 + q.D * q.D * FALL)); b.u.uLitC.value[k] = BEAM[bodies[q.k].hue]; } else l.w = 0; }
    if (b.star) return; if (b.sun !== L[0]?.k) { b.was = b.sun ?? L[0]?.k; b.sun = L[0]?.k; b.blend = b.was === b.sun ? 1 : 0; } b.blend = Math.min(1, b.blend + dt * 1.5); if (b.sun != null) b.u.uMain.value.lerpVectors(bodies[b.was].g.position, bodies[b.sun].g.position, ease(b.blend));
  });
  if (tween) { tween.k += dt / tween.dur; const k = ease(tween.k), v = tween.view(); camera.position.lerpVectors(tween.p, v.p, k); controls.target.lerpVectors(tween.t, v.t, k); camera.lookAt(controls.target); if (tween.k >= 1) { tween = null; menu = null; controls.enabled = true; } }
  else { if (cur) { camera.position.sub(was).applyAxisAngle(UP, (turn - wasTurn) * (near() ? cur.n : 0) * Math.PI * 2).add(cur.g.position); controls.target.copy(cur.g.position); } controls.update(); }
  foldK += ((folded ? 1 : 0) - foldK) * (1 - Math.exp(-dt * 6)); bareK += ((bare ? 1 : 0) - bareK) * (1 - Math.exp(-dt * 4)); scene.sky.position.copy(camera.position); detail(dt); if (bare && !calm && !tween && (idle += dt) > 3) { camera.position.sub(controls.target).applyAxisAngle(UP, dt * 0.035 * Math.min(1, idle - 3)).add(controls.target); }
  const F = free(); lift += ((wide || land || bare || !sheetH ? 0 : sheetH - SHEET) - lift) * (1 - Math.exp(-dt * 5)); camera.setViewOffset(W, H, (F.r - F.l) / 2, (F.b + lift - F.t) / 2, W, H); camera.updateMatrixWorld(); qv.copy(camera.quaternion);
  bodies.forEach((b, i) => {
    b.u.uAct.value += (b.act - b.u.uAct.value) * (1 - Math.exp(-dt * 1.6)); uActs.value[i] = b.u.uAct.value; b.u.uSh.value = b.star ? 1 : 1 - obs[i].shade; b.halo.quaternion.copy(qv); b.mesh.rotation.y += dt * (b.star ? 0.1 : 0.012 + 0.16 * b.u.uAct.value);
    b.u.uLv.value.copy(b.u.uMain.value).sub(b.g.position).normalize().transformDirection(camera.matrixWorldInverse);
    b.sats.forEach((m, j) => { const t = uT.value * (0.8 - j * 0.08) + j * 1.9, o = b.r * (1.4 + j * 0.16), k = 0.25 + (j % 3) * 0.2 - 0.2; m.position.set(Math.cos(t) * o, Math.sin(t) * o * Math.sin(k), Math.sin(t) * o * Math.cos(k)); });
  });
  bodies.forEach((b, i) => { b.shot.value = obs[i].hit; if (b.band) b.u.uFlow.value += dt * 0.10 * b.u.uAct.value; if (b.ray) b.ray.tick(obs[i].aim, style === '우주' ? window.항성색[b.hue] : window.스타일색[style][b.hue === '은색' ? '은색' : '솔'], style === '모형' || style === '도면'); });
  bodies.forEach((b, i) => { if (!b.fake) return; const q = obs[i].near.find(n => bodies[n.k] === b.from); b.lit = 1 - (q?.c ?? 1); b.fake.tick(dt, b.g.position, b.from.g.position, b.lit, camera); b.fake.band.visible = style === '우주' || style === '유리'; });
  paths.forEach(({ b, drop }) => { drop.position.set(b.g.position.x, 0, b.g.position.z); drop.scale.y = b.g.position.y || 1e-3; drop.material.opacity = 0.3 * (1 - step01(Math.hypot(b.g.position.x, b.g.position.z), [OUT, OUT + 14])); b.ringed?.tick(uT.value); });
  made[style]?.tick(dt, uT.value, camera);
  const s = labels(dt); if (intro) introStep(s); if (!scrub) time.value = turn; if (++tick > 5) { tick = 0; write(); }
}
wear('우주'); ui(); step(0);
{ let again = false; try { again = !!sessionStorage.getItem('gom'); } catch (e) {} if (calm) endIntro(); else startIntro(again); }
let last = performance.now();
renderer.setAnimationLoop(t => { const dt = Math.min((t - last) / 1000, 0.05); last = t; step(dt); composer.render(); });
