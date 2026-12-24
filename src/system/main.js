import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { STAR, HALO, AIR } from './shaders.js';
import { SURFACE, SURFACE_VERT, createMaps } from './surface.js';
import { createStyle } from './styles.js';
import { read, events } from './observe.js';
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
composer.addPass(new RenderPass(scene, camera)); const bloom = new UnrealBloomPass(new THREE.Vector2(2, 2), 0.28, 0.55, 0.92); composer.addPass(bloom); composer.addPass(new OutputPass());

const tmp = V(), UP = V(0, 1, 0);
const uT = { value: 0 }, uTint = { value: new THREE.Color('#ffd05a') }, uE = { value: 0.74 }, uSun = { value: V() }, uBody = { value: list.map(() => new THREE.Vector4()) };
const starI = list.findIndex(d => d.종류 !== '행성'), hasSun = starI >= 0;
const VERT = `varying vec3 vO,vN,vP;void main(){vO=normalize(position);vN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
const FLAT = `varying vec2 vU;void main(){vU=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const SAT = `varying vec3 vO,vN,vP;uniform vec3 uTint;void main(){vec3 G=normalize(vN);float k=max(dot(G,normalize(cameraPosition-vP)),0.);gl_FragColor=vec4(vec3(.62,.72,.9)*(.25+.65*k)+uTint*.12,1.);}`;
const sph = new THREE.SphereGeometry(1, 220, 150), quad = new THREE.PlaneGeometry(2, 2), satG = new THREE.SphereGeometry(1, 20, 16), hitG = new THREE.SphereGeometry(1, 12, 8);
const space = new THREE.Group(); scene.add(space);
const uActs = { value: list.map(() => 0) }, uDpr = { value: 1 };
const per = {}; list.forEach(d => (per[d.궤도] ??= []).push(d));
const refR = ORBIT(hasSun ? list[starI].궤도 || 2 : 2);
const seedOf = d => 3.1 + Math.max(0, Object.keys(DIA).indexOf(d.크기)) * 4.3;
const maps = createMaps(renderer, [...new Set(list.filter(d => !SHAPE[d.종류]).map(seedOf))], window.지도크기 ?? (innerWidth < 760 ? 1536 : 2048));
const bodies = list.map((d, i) => {
  const sk = new THREE.Group(), s = SHAPE[d.종류], r = 0.44 * (innerWidth < 760 ? 1.35 : 1) * (DIA[d.크기] ?? 1.5), act = d.상태 === '활성' ? 1 : 0, g = new THREE.Group();
  const u = { uT, uE, uTint, uSun, uBody, uSunCol: { value: new THREE.Color(1, 0.93, 0.82) }, uSunI: { value: hasSun ? 1.45 : 0.4 }, uMe: { value: i }, uStar: { value: starI }, uLv: { value: V() }, uSh: { value: 1 }, uA: { value: 1 }, uSeed: { value: s ? 6.3 : seedOf(d) }, ...(s ? {} : maps.maps[seedOf(d)]),
    uHot: { value: s?.[0] ?? 0 }, uCor: { value: (s?.[1] ?? 0) * 0.5 }, uFl: { value: s?.[2] ?? 0 }, uSpot: { value: s?.[3] ?? 0 }, uCrust: { value: s?.[4] ?? 0 },
    uAct: { value: act }, uOn: { value: new THREE.Color(S.활성색) }, uOff: { value: new THREE.Color(S.비활성색) } };
  const mesh = new THREE.Mesh(sph, new THREE.ShaderMaterial({ defines: { NB }, vertexShader: s ? VERT : SURFACE_VERT, fragmentShader: s ? STAR : SURFACE, uniforms: u })); mesh.scale.setScalar(r); mesh.rotation.set(0.12, i, 0.16); sk.add(mesh); g.add(sk);
  const halo = new THREE.Mesh(quad, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: u, vertexShader: FLAT, fragmentShader: s ? HALO : AIR })); halo.scale.setScalar(r * (s ? 4.6 : 1.3)); sk.add(halo);
  const hit = new THREE.Mesh(hitG, new THREE.MeshBasicMaterial({ visible: false })); hit.scale.setScalar(Math.max(r * 1.2, 0.8)); g.add(hit);
  const sm = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: SAT, uniforms: u }), sats = Array.from({ length: Math.min(5, d.에이전트 || 0) }, () => { const m = new THREE.Mesh(satG, sm); m.scale.setScalar(0.055); sk.add(m); return m; });
  scene.add(g);
  const el = document.createElement('button'); el.className = 'label'; el.textContent = d.이름; $('#labels').append(el);
  const R = ORBIT(d.궤도), mates = per[d.궤도], b = { d, i, u, g, sk, mesh, halo, hit, sats, el, r, size: 0.44 * (DIA[d.크기] ?? 1.5), R, star: !!s, act, base: act, a0: mates.indexOf(d) / mates.length * Math.PI * 2 + [0, 2.2, -0.95, 0.75][d.궤도 % 4], n: R ? Math.pow(refR / R, 1.5) : 0 };
  hit.userData.b = b; el.onclick = () => toggle(b); return b;
});
/* 궤도선 */
[...new Set(list.map(d => d.궤도).filter(Boolean))].forEach(n => {
  const l = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(Array.from({ length: 256 }, (_, i) => V(Math.cos(i / 128 * Math.PI) * ORBIT(n), 0, Math.sin(i / 128 * Math.PI) * ORBIT(n)))), new THREE.LineBasicMaterial({ color: '#8f97b0', transparent: true, opacity: 0.26, depthWrite: false })); space.add(l);
});
/* 좌표 격자 */
{
  const p = [], G = 27; for (let i = -G; i <= G; i += 3) p.push(-G, 0, i, G, 0, i, i, 0, -G, i, 0, G);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); scene.gridLines = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#4a5570', transparent: true, opacity: 0.2, depthWrite: false })); space.add(scene.gridLines);
}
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
     vC=(uTint*.62/(1.+dot(d,d)*.30)+vec3(.030,.034,.048))*band*smoothstep(1.6,2.6,r)*smoothstep(${Rm.toFixed(1)},${(Rm - 3).toFixed(1)},r)*smoothstep(1.5,7.,-mv.z);
     gl_PointSize=clamp(uPx*9.5/-mv.z,1.,uPx*.5);gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `varying vec3 vC;void main(){gl_FragColor=vec4(vC*smoothstep(1.,.1,length(gl_PointCoord-.5)*2.)*.7,1.);}` }));
  p.frustumCulled = false; space.add(p);
  const q = [], c = []; for (let i = 0; i < 1100; i++) { const u = rnd() * 2 - 1, t = rnd() * 6.283, k = Math.sqrt(1 - u * u), l = 0.06 + Math.pow(rnd(), 6) * 0.55; q.push(k * Math.cos(t) * 250, u * 250, k * Math.sin(t) * 250); c.push(l, l, l * 1.14); }
  const h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.Float32BufferAttribute(q, 3)); h.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  space.add(new THREE.Points(h, new THREE.PointsMaterial({ size: 1.5, sizeAttenuation: false, vertexColors: true, depthWrite: false })));
}

/* ---------- 카메라 ---------- */
let W = 1, H = 1, wide = true, tween = null;
const OUT = Math.max(...bodies.map(b => b.R)) + 1.3, half = () => Math.tan(camera.fov * Math.PI / 360);
let bare = false, bareK = 0;
const free = () => { const k = 1 - bareK; return wide ? { l: 240 * k, r: 68 * k, t: 0, b: 118 * k } : { l: 0, r: 0, t: 52 * k, b: 190 * k }; };
const fit = () => fit0() * H / (H - free().t - free().b), fit0 = () => Math.max(OUT * 2.45, OUT / (half() * (W - free().l - free().r) / (H - free().t - free().b)) * (camera.aspect < 0.8 ? 1.16 : 1.25)), along = (az, el, d) => V(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)).multiplyScalar(d);
const VIEW = {
  all: () => ({ p: along(0.2, camera.aspect < 0.8 ? 0.92 : 0.5, fit()), t: V() }), top: () => ({ p: along(0, 1.55, Math.max(OUT / half() * 1.3, fit())), t: V() }),
  body: b => {
    const up = V(0, 1, 0), dist = b.r * (wide ? 9 : 10.5), c = b.g.position, toSun = uSun.value.clone().sub(c).setY(0).normalize(), out = b.R ? c.clone().normalize() : toSun.clone(), side = V().crossVectors(up, out);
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
  if (!isSpace) made[name] ??= createStyle(name, { scene, bodies, NB, orbits: [...new Set(bodies.map(b => b.R).filter(Boolean))], shared: { uT, uSun, uBody, uActs, uDpr, uStar: { value: starI } } });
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
let seen = 0, turn = 0, playing = false, speed = 1, scrub = false, rate = 0, names = true, cur = null, tgt = null, obs = [], tick = 9;
const ev = events(bodies, starI, TURNS, josa), mine = [], time = $('#time'); time.max = TURNS;
const kind = b => b.star ? b.d.종류 : b.act ? '활성' : '비활성', make = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
/* 관측 대상 목록: 솔 먼저, 그다음 가운데부터 */
const order = [...bodies].sort((a, b) => b.star - a.star || a.R - b.R);
order.forEach(b => {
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
  $('#near').textContent = cur ? '멀리' : '가까이'; $('#wake').hidden = !tgt || tgt.star; if (tgt) $('#wake').textContent = tgt.act ? '비활성화' : '활성화';
  marks.forEach(({ e, i }) => { i.className = tgt && e.i === tgt.i ? 'on' : ''; }); bodies.forEach(b => b.row.el.setAttribute('aria-pressed', b === tgt));
}
function track(b) { if (tgt !== b) { tgt = b; if (b) note(`${b.d.이름} 추적 시작`); lock = 0; } ui(); }
function focus(b) { if (intro) endIntro(); track(b); cur = b; $('#left').classList.remove('open'); go(VIEW.body(b)); ui(); }
function overview(v = VIEW.all) { cur = null; go(v); ui(); }
function drop() { if (!tgt) return; note(`${tgt.d.이름} 추적 해제`); tgt = null; if (cur) overview(); ui(); }
const toggle = b => b === tgt ? drop() : focus(b);   // 고른 천체를 다시 누르면 해제
$('#near').onclick = () => cur ? overview() : focus(tgt);
$('#wake').onclick = () => { tgt.act = 1 - tgt.act; note(`${tgt.d.이름} ${tgt.act ? '활성화' : '비활성화'}`); ui(); };
$('#drop').onclick = drop;
$('#vAll').onclick = () => overview(); $('#vTop').onclick = () => overview(VIEW.top);
$('#fold').onclick = () => { const o = $('#left').classList.toggle('open'); $('#fold').setAttribute('aria-expanded', o); };
$('#play').onclick = () => { if (turn >= TURNS) { turn = 0; mine.length = 0; playing = true; } else playing = !playing; ui(); };
const SPEEDS = [0.5, 1, 2], pace = d => { const i = clamp(SPEEDS.indexOf(speed) + d, 0, SPEEDS.length - 1); speed = SPEEDS[i]; $('#speed').textContent = speed; $('#slow').setAttribute('aria-disabled', i === 0); $('#fast').setAttribute('aria-disabled', i === SPEEDS.length - 1); };
$('#slow').onclick = () => pace(-1); $('#fast').onclick = () => pace(1); pace(0);
$('#names').onclick = e => { names = !names; e.currentTarget.setAttribute('aria-pressed', names); };
$('#again').onclick = () => { turn = 0; mine.length = 0; playing = true; bodies.forEach(b => { b.act = b.base; }); tgt = null; overview(); };
time.oninput = () => { scrub = true; turn = +time.value; }; time.onchange = () => { scrub = false; ui(); };
addEventListener('keydown', e => {
  if (intro) { if (/^(Escape|Enter| )$/.test(e.key)) { e.preventDefault(); endIntro(); } return; }
  if (/^h$/i.test(e.key)) hide(!bare); if (/^r$/i.test(e.key) && !e.metaKey && !e.ctrlKey) return startIntro(false); if (/^f$/i.test(e.key)) { if (isFull()) full(false); else { hide(true); full(true); } }
  if (e.key === 'Escape') { if (cur) overview(); else if (bare) hide(false); else if (tgt) $('#drop').click(); } if (STYLES[+e.key - 1]) change(STYLES[+e.key - 1]);
  if (e.key === ' ' && !/BUTTON|INPUT/.test(document.activeElement.tagName)) { e.preventDefault(); $('#play').click(); }
});

/* 카메라 다이얼: 끌면 돌아간다 */
$('#dticks').innerHTML = Array.from({ length: 72 }, (_, i) => `<path class="${i % 9 ? 't' : ''}" d="M66 ${i % 9 ? 8 : 6}V12" transform="rotate(${i * 5} 66 66)"/>`).join('');
{
  const d = $('#dial'); let a = null; const at = e => { const r = d.getBoundingClientRect(); return Math.atan2(e.clientX - r.left - r.width / 2, r.top + r.height / 2 - e.clientY); };
  d.onpointerdown = e => { if (tween) return; a = at(e); d.setPointerCapture(e.pointerId); d.classList.add('grab'); };
  d.onpointermove = e => { if (a === null || tween) return; const n = at(e); camera.position.sub(controls.target).applyAxisAngle(UP, Math.atan2(Math.sin(n - a), Math.cos(n - a))).add(controls.target); a = n; tick = 9; };
  d.onpointerup = d.onpointercancel = () => { a = null; d.classList.remove('grab'); };
}
/* 넓은 화면은 메뉴가 천체 옆에, 폰은 아래 패널 안에 */
function place() { const i = $('#info'), a = $('#acts'); if (i.classList.contains('box') === wide) return; i.classList.toggle('box', wide); if (wide) { $('#menu').append(a); $('#right').after(i); } else { i.append(a); $('#left').append(i); } }

/* UI 숨기기와 풀스크린 감상 */
let idle = 0, waking = 0; const root = document.documentElement, isFull = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
function hide(v) { bare = v; idle = 0; document.body.classList.toggle('bare', v); $('#left').classList.remove('open'); if (!cur) go(VIEW.all, 1.4); if (v) stir(); }
const full = async on => { try { if (on) await (root.requestFullscreen?.() ?? root.webkitRequestFullscreen?.()); else if (isFull()) await (document.exitFullscreen?.() ?? document.webkitExitFullscreen?.()); } catch (e) { /* 풀스크린을 막는 곳에서는 UI만 숨긴다 */ } };
const stir = () => { idle = 0; if (!bare) return; document.body.classList.add('stir'); clearTimeout(waking); waking = setTimeout(() => document.body.classList.remove('stir'), 2200); };
$('#bBare').onclick = () => { hide(true); $('#show').focus({ preventScroll: true }); };
$('#show').onclick = () => { hide(false); full(false); $('#bBare').focus({ preventScroll: true }); }; $('#more').onclick = () => full(!isFull());
const fullChange = () => { const l = isFull() ? '풀스크린 끝내기' : '풀스크린'; $('#more').title = l; $('#more').setAttribute('aria-label', l); if (!isFull() && bare) hide(false); };
['fullscreenchange', 'webkitfullscreenchange'].forEach(n => document.addEventListener(n, fullChange)); if (!root.requestFullscreen && !root.webkitRequestFullscreen) $('#more').hidden = true;
['pointermove', 'pointerdown', 'wheel'].forEach(n => addEventListener(n, stir, { passive: true }));

/* 0.1초마다 글자를 갱신 */
function write() {
  bodies.forEach((b, i) => {
    const o = obs[i], R = b.row, hid = o.cover > 0.5; R.el.classList.toggle('hid', hid); R.el.classList.toggle('sun', b.star);
    R.sub.textContent = `${kind(b)}, ${b.d.크기}`; R.num.textContent = b.star ? '발광' : hid ? '가려짐' : Math.round(o.light); R.bar.style.width = (b.star ? 100 : o.light) + '%';
  });
  if (tgt) {
    const o = obs[tgt.i], n = tgt.d.에이전트; $('#who b').textContent = tgt.d.이름; $('#who span').textContent = `${kind(tgt)}, ${tgt.d.크기}${n ? `, 에이전트 ${n}` : ''}`;
    const v = [['대상', tgt.d.이름], ['상태', kind(tgt)], ['크기', tgt.d.크기], ['궤도', tgt.R ? tgt.d.궤도 : '가운데'], ['솔까지', tgt.star ? '-' : o.dist.toFixed(1)], ['받는 빛', tgt.star ? '-' : Math.round(o.light) + '%'], ['가려짐', tgt.star ? '-' : Math.round(o.cover * 100) + '%'], ['에이전트', tgt.d.에이전트 || '-']];
    v.forEach(([k, x], i) => { const e = $('#facts').children[i] ?? $('#facts').appendChild(make('div')); if (!e.firstChild) e.append(make('dt'), make('dd')); e.children[0].textContent = k; e.children[1].textContent = x; });
  }
  const L = [...ev.filter(e => e.t <= turn), ...mine.filter(e => e.t <= turn + 1e-6)].sort((a, b) => a.t - b.t).slice(-(wide ? 4 : 2)), log = $('#log');
  while (log.children.length < L.length) { const li = make('li'); li.append(make('span'), make('em')); log.append(li); } while (log.children.length > L.length) log.lastChild.remove();
  L.forEach((e, i) => { const li = log.children[i]; li.className = e.type === '가려짐' ? 'r' : e.type === '조작' ? 'y' : ''; li.children[0].textContent = e.t.toFixed(2); li.children[1].textContent = e.text; });
  $('#turn').textContent = turn.toFixed(2); time.setAttribute('aria-valuetext', turn.toFixed(1) + '바퀴');
  const d = camera.position.clone().sub(controls.target), az = (THREE.MathUtils.radToDeg(Math.atan2(d.x, d.z)) + 360) % 360, el = THREE.MathUtils.radToDeg(Math.asin(clamp(d.y / d.length(), -1, 1)));
  $('#needle').setAttribute('transform', `rotate(${az.toFixed(1)} 66 66)`); $('#az').textContent = Math.round(az) % 360 + '°'; $('#el').textContent = Math.round(el) + '°';
}

/* 추적 표시: 활성은 네모 모서리, 비활성은 마름모 모서리, 항성은 원 */
const NS = 'http://www.w3.org/2000/svg', svg = $('#marksvg'), el = (n, c) => { const e = document.createElementNS(NS, n); if (c) e.setAttribute('class', c); svg.append(e); return e; };
const sight = el('path', 'sight'), lockEl = el('path', 'lock'), lead = el('path', 'lead'); bodies.forEach(b => { b.mk = el('path', 'mk'); });
let lock = 1, menu = null, held = false; const MW = 132, menuEl = $('#menu');
const corners = (P, k) => P.map(([x, y], i) => { const a = P[(i + 3) % 4], b = P[(i + 1) % 4], n = q => q.toFixed(1); return `M${n(x + (a[0] - x) * k)} ${n(y + (a[1] - y) * k)}L${n(x)} ${n(y)}L${n(x + (b[0] - x) * k)} ${n(y + (b[1] - y) * k)}`; }).join('');
menuEl.onpointerenter = e => { held = e.pointerType === 'mouse'; }; menuEl.onpointerleave = () => { held = false; };
/* 고른 천체 옆에 메뉴를 붙인다. 다른 천체를 덜 가리는 쪽을 고르고, 마우스가 올라가 있으면 멈춘다 */
function hang(s, q, w) {
  const F = free(), mh = menuEl.offsetHeight, y = clamp(q.y - mh / 2, 12, H - F.b - mh - 8), X = { [-1]: q.x - w - 30 - MW, 1: q.x + w + 30 }, ok = v => X[v] >= F.l && X[v] + MW <= W - F.r;
  if (menu?.b !== tgt || !ok(menu.v)) { const c = v => (ok(v) ? 0 : 100) + s.filter(o => o !== q && o.x + o.r > X[v] && o.x - o.r < X[v] + MW && o.y + o.r > y && o.y - o.r < y + mh).length; menu = { b: tgt, v: c(-1) <= c(1) ? -1 : 1 }; held = false; }
  if (!held) { menu.x = clamp(X[menu.v], F.l, W - F.r - MW); menu.y = y; menuEl.style.transform = `translate(${menu.x.toFixed(1)}px,${menu.y.toFixed(1)}px)`; }
  const v = menu.v, e = menu.x + (v < 0 ? MW : 0), x0 = q.x + v * w, y0 = clamp(q.y, menu.y + 8, menu.y + mh - 8); return (e - x0) * v > 0 ? `M${x0.toFixed(1)} ${q.y.toFixed(1)}L${e.toFixed(1)} ${y0.toFixed(1)}` : '';
}
const side = (x, w) => x + w + 100 <= W - free().r ? 1 : x - w - 100 >= free().l ? -1 : 0;   // 이름표를 둘 쪽. 자리가 없으면 0
function labels(dt) {
  const f = H / 2 / half(), s = bodies.map(b => { tmp.copy(b.g.position).applyMatrix4(camera.matrixWorldInverse); const z = -tmp.z; tmp.copy(b.g.position).project(camera); return { x: (tmp.x + 1) / 2 * W, y: (1 - tmp.y) / 2 * H, z, r: b.r * f / z }; });
  lock = Math.min(1, lock + dt * 2.6);
  bodies.forEach((b, i) => {
    const q = s[i], t = b === tgt, hid = s.some((o, j) => j !== i && o.z < q.z && Math.hypot(o.x - q.x, o.y - q.y) < o.r), a = intro ? ease((introT - b.lockAt) / 0.32) : 1, on = q.z > 0 && a > 0, w = (q.r + 6) * (1 + (1 - a) * 3.2), n = q => q.toFixed(1);
    b.mk.style.display = on && !t ? '' : 'none'; b.mk.style.opacity = a * (hid ? 0.35 : 1); b.mk.setAttribute('class', 'mk' + (b.star ? ' sun' : obs[i].cover > 0.5 ? ' hid' : ''));
    if (on) b.mk.setAttribute('d', b.star ? `M${n(q.x - w)} ${n(q.y)}a${n(w)} ${n(w)} 0 1 0 ${n(2 * w)} 0a${n(w)} ${n(w)} 0 1 0 ${n(-2 * w)} 0M${n(q.x)} ${n(q.y - w - 5)}v5M${n(q.x)} ${n(q.y + w)}v5M${n(q.x - w - 5)} ${n(q.y)}h5M${n(q.x + w)} ${n(q.y)}h5`
      : b.act ? corners([[q.x - w, q.y - w], [q.x + w, q.y - w], [q.x + w, q.y + w], [q.x - w, q.y + w]], 0.11) : corners([[q.x, q.y - w * 1.36], [q.x + w * 1.36, q.y], [q.x, q.y + w * 1.36], [q.x - w * 1.36, q.y]], 0.15));
    const show = names && on && a > 0.9 && (t ? !wide : !hid); b.el.classList.toggle('hid', obs[i].cover > 0.5); b.el.style.opacity = show ? 1 : 0; b.el.style.visibility = show ? 'visible' : 'hidden'; b.el.classList.toggle('t', t); b.el.textContent = t && lock > 0.7 ? `${b.d.이름}, ${b.star ? '발광' : obs[i].cover > 0.5 ? '가려짐' : '빛 ' + Math.round(obs[i].light)}` : b.d.이름;
    const k = b.star || b.act ? w : w * 0.9; const dir = side(q.x, w); b.el.style.transform = t ? dir === 0 ? `translate(${n(q.x - w - 3)}px,${n(q.y - w - 20)}px)` : `translate(${n(q.x + dir * (w + 24))}px,${n(q.y - w - 23)}px)${dir < 0 ? ' translateX(-100%)' : ''}` : `translate(${n(q.x + k + 3)}px,${n(q.y - k - 5)}px)`;
  });
  const show = !!tgt && s[tgt.i].z > 0; [sight, lockEl, lead].forEach(e => { e.style.display = show ? '' : 'none'; });
  if (show) {
    const q = s[tgt.i], e = ease(lock), w = q.r + 6, p = (x, y) => `${(q.x + x * w).toFixed(1)} ${(q.y + y * w).toFixed(1)}`;
    /* 네 조각으로 끊긴 고리와 십자 눈금 */
    const R = q.r + 11 + (1 - e) * 60, g0 = 0.2; lockEl.setAttribute('d', [0, 1, 2, 3].map(i => { const A = i * Math.PI / 2, P = (r, a) => `${(q.x + Math.cos(a) * r).toFixed(1)} ${(q.y + Math.sin(a) * r).toFixed(1)}`; return `M${P(R, A + g0)}A${R.toFixed(1)} ${R.toFixed(1)} 0 0 1 ${P(R, A + Math.PI / 2 - g0)}M${P(R - 4, A)}L${P(R + 5, A)}`; }).join(''));
    const l = wide ? hang(s, q, q.r + 16) : '', v = side(q.x, q.r + 6), g = clamp((lock - 0.45) / 0.4); lead.setAttribute('d', wide ? (lock > 0.6 && !tween ? l : '') : !v ? '' : `M${p(v, -1)}l${(12 * g * v).toFixed(1)} ${(-12 * g).toFixed(1)}h${(10 * g * v).toFixed(1)}`);
    const o = hasSun && !tgt.star && s[starI].z > 0 ? s[starI] : null; sight.style.display = o ? '' : 'none'; sight.setAttribute('class', 'sight' + (obs[tgt.i].cover > 0.5 ? ' hid' : '')); if (o) sight.setAttribute('d', `M${o.x.toFixed(1)} ${o.y.toFixed(1)}L${q.x.toFixed(1)} ${q.y.toFixed(1)}`);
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
↳ ${TURNS} ORBITS, ${bodies.length} BODIES
STARS: ${c(b => b.star)}
PLANETS, ACTIVE: ${c(b => !b.star && b.act)}
PLANETS, INACTIVE: ${c(b => !b.star && !b.act)}
AGENTS: ${list.reduce((a, q) => a + (q.에이전트 || 0), 0)}
OCCLUSIONS FORECAST: ${ev.filter(e => e.type === '가려짐').length}

READY IN ${(performance.now() / 1000).toFixed(1)}S`; };
let text = '', from = null;
const picks = [...bodies].sort((a, b) => b.star - a.star || (a.R === 0) - (b.R === 0) || a.R - b.R);   // 솔부터, 모아는 마지막
function startIntro(short) { intro = true; introT = short ? HEAD : 0; from = null; text = boot(); playing = false; turn = 0; tgt = cur = null; tween = null; if (bare) hide(false); picks.forEach((b, k) => { b.lockAt = ACQ + 1.0 + k * 0.22; }); document.body.classList.add('intro'); document.body.classList.remove('up'); $('#boot').textContent = ''; const v = VIEW.all(); tween = null; camera.position.copy(v.p); controls.target.copy(v.t); camera.lookAt(v.t); $('#veil').style.background = 'var(--bg)'; ui(); }
function endIntro() { intro = false; document.body.classList.remove('intro'); document.body.classList.add('up'); $('#veil').style.cssText = ''; $('#head').style.opacity = 0; controls.enabled = true; playing = !calm; if (!tgt) track(bodies.find(b => !b.R) ?? bodies[0]); try { sessionStorage.setItem('gom', '1'); } catch (e) {} ui(); }
function introStep(s) {
  const t = introT, bt = $('#boot'), ring = $('#ring'), S = s[Math.max(0, starI)];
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
  if (t > ACQ + 1.0 + bodies.length * 0.22 + 0.5 && !tgt) track(bodies.find(b => !b.R) ?? bodies[0]);
  if (t > END) endIntro();
}
$('#skip').onclick = () => endIntro(); $('#replay').onclick = () => startIntro(false);

const ray = new THREE.Raycaster(), mouse = new THREE.Vector2(); let down = null;
const pick = e => { mouse.set(e.clientX / W * 2 - 1, 1 - e.clientY / H * 2); ray.setFromCamera(mouse, camera); return ray.intersectObjects(bodies.map(b => b.hit))[0]?.object.userData.b; };
canvas.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
canvas.addEventListener('pointerup', e => { if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return; const b = pick(e); if (intro) return endIntro(); if (b) toggle(b); else if (cur) overview(); });
canvas.addEventListener('pointermove', e => { if (!e.buttons) canvas.classList.toggle('over', !!pick(e)); });
function resize() { W = innerWidth || 1; H = innerHeight || 1; wide = W > 900; place(); const pr = Math.min(devicePixelRatio, wide ? (style === '유리' ? 1.5 : 2) : style === '유리' ? 1.25 : 2); uDpr.value = pr; renderer.setPixelRatio(pr); composer.setPixelRatio(pr); renderer.setSize(W, H); composer.setSize(W, H); uPx.value = H * pr / 100; camera.aspect = W / H; camera.updateProjectionMatrix(); if (!cur && !tween) { const v = VIEW.all(); camera.position.copy(v.p); controls.target.copy(v.t); } }
addEventListener('resize', resize);
const qv = new THREE.Quaternion();
function step(dt) {
  maps.step(); if (intro) introT += dt; obs = read(bodies, starI, turn);
  uT.value += dt; rate += ((playing && !scrub ? speed : 0) - rate) * (1 - Math.exp(-dt * 6)); if (scrub) rate = 0;
  turn += dt * Math.max(0, rate) / S.한바퀴초; if (turn >= TURNS) { turn = TURNS; if (playing) { playing = false; ui(); } }
  const was = cur?.g.position.clone(), wasTurn = seen; seen = turn;
  bodies.forEach((b, i) => { const a = b.a0 + turn * Math.PI * 2 * b.n; b.g.position.set(Math.cos(a) * b.R, 0, -Math.sin(a) * b.R); uBody.value[i].set(b.g.position.x, 0, b.g.position.z, b.r); });
  if (hasSun) uSun.value.copy(bodies[starI].g.position); else uSun.value.set(-20, 12, 20);
  if (tween) { tween.k += dt / tween.dur; const k = ease(tween.k), v = tween.view(); camera.position.lerpVectors(tween.p, v.p, k); controls.target.lerpVectors(tween.t, v.t, k); camera.lookAt(controls.target); if (tween.k >= 1) { tween = null; menu = null; controls.enabled = true; } }
  else { if (cur) { camera.position.sub(was).applyAxisAngle(UP, (turn - wasTurn) * cur.n * Math.PI * 2).add(cur.g.position); controls.target.copy(cur.g.position); } controls.update(); }
  bareK += ((bare ? 1 : 0) - bareK) * (1 - Math.exp(-dt * 4)); scene.gridLines.material.opacity = 0.2 * (1 - bareK); if (bare && !calm && !tween && (idle += dt) > 3) { camera.position.sub(controls.target).applyAxisAngle(UP, dt * 0.035 * Math.min(1, idle - 3)).add(controls.target); }
  const F = free(); camera.setViewOffset(W, H, (F.r - F.l) / 2, (F.b - F.t) / 2, W, H); camera.updateMatrixWorld(); qv.copy(camera.quaternion);
  bodies.forEach((b, i) => {
    b.u.uAct.value += (b.act - b.u.uAct.value) * (1 - Math.exp(-dt * 1.6)); uActs.value[i] = b.u.uAct.value; b.u.uSh.value = 1 - obs[i].cover; b.halo.quaternion.copy(qv); b.mesh.rotation.y += dt * (b.star ? 0.1 : 0.012 + 0.16 * b.u.uAct.value);
    b.u.uLv.value.copy(uSun.value).sub(b.g.position).normalize().transformDirection(camera.matrixWorldInverse);
    b.sats.forEach((m, j) => { const t = uT.value * (0.8 - j * 0.08) + j * 1.9, o = b.r * (1.4 + j * 0.16), k = 0.25 + (j % 3) * 0.2 - 0.2; m.position.set(Math.cos(t) * o, Math.sin(t) * o * Math.sin(k), Math.sin(t) * o * Math.cos(k)); });
  });
  made[style]?.tick(dt, uT.value, camera);
  const s = labels(dt); if (intro) introStep(s); if (!scrub) time.value = turn; if (++tick > 5) { tick = 0; write(); }
}
wear('우주'); ui(); step(0);
{ let again = false; try { again = !!sessionStorage.getItem('gom'); } catch (e) {} if (calm) endIntro(); else startIntro(again); }
let last = performance.now();
renderer.setAnimationLoop(t => { const dt = Math.min((t - last) / 1000, 0.05); last = t; step(dt); composer.render(); });
