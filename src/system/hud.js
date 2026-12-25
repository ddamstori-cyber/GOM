// 겹치는 이름표를 고르고, 확대 정도에 따라 보여줄 양(LOD)을 정한다.
import * as THREE from 'three';
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mixTo = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-dt * k));

/* ---------- LOD: 화면에서 몇 픽셀로 보이는지로 정한다 ---------- */
export const LOD = {
  접기: 74,         // 안쪽 성계의 반지름이 이보다 작으면 이름표를 "모아 성계 7" 하나로 접는다
  줄이기: 210,      // 안쪽 성계의 반지름이 이보다 작으면 소, 중 크기 행성의 이름은 쉰다
  자세히: 30,       // 천체 반지름이 이보다 크면 이름 아래에 상태와 크기를 적는다
  마커: 3.5,        // 천체 반지름이 이보다 작으면 행성 마커를 뺀다
  궤도: [16, 44],   // 궤도 반지름이 이 사이에서 서서히 나타난다
  눈금: [420, 900], // 궤도 눈금이 나타나는 크기
  입자: 420,        // 성계 반지름이 이만큼이면 입자를 모두 그린다
  격자칸: 40        // 카메라 거리 안에 들어오는 격자 칸 수
};
export const step01 = (x, [a, b]) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export const density = px => clamp(0.08 + 0.92 * Math.pow(px / LOD.입자, 1.25), 0.08, 1);

/* 격자: 가까이 가면 칸이 촘촘해지고 멀어지면 성글어진다. 3배씩 바뀌며 서로 겹쳐 넘어간다 */
export function createGrid(extent) {
  const u = { uS: { value: 3 }, uF: { value: 1 }, uK: { value: 0.2 }, uG: { value: extent }, uC: { value: new THREE.Color('#4a5570') } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(extent * 2, extent * 2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: u,
    vertexShader: `varying vec2 vQ;void main(){vQ=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 vQ;uniform float uS,uF,uK,uG;uniform vec3 uC;
     float ln(float s){vec2 q=vQ/s,f=max(fwidth(q),1e-6),d=abs(fract(q-.5)-.5)/f,l=(1.-min(d,1.))*smoothstep(vec2(5.),vec2(16.),1./f);return max(l.x,l.y);}
     void main(){float a=max(ln(uS)*uF,max(ln(uS*3.),ln(uS*9.)*1.35));gl_FragColor=vec4(uC,a*uK*(1.-smoothstep(uG*.72,uG,length(vQ))));}` }));
  m.renderOrder = -3;
  return { mesh: m, set(dist, k) { const l = Math.max(-1, Math.log(dist / LOD.격자칸 / 3) / Math.log(3)), n = Math.ceil(l - 0.5), f = clamp(n + 0.5 - l); u.uS.value = 3 * Math.pow(3, n); u.uF.value = f; u.uK.value = k; } };
}

/* ---------- 이름표: 자리는 늘 천체의 오른쪽 위. 이름끼리 겹치면 덜 중요한 쪽만 숨긴다 ---------- */
const hits = (a, b, p) => a[0] < b[2] + p && a[2] > b[0] - p && a[1] < b[3] + p && a[3] > b[1] - p;
export function showLabels(items, dt) {   // items: 중요한 순서. {box, show, fixed, st}
  const used = [];
  items.forEach(({ box, show, fixed, st }) => {
    if (fixed) { if (show) used.push(box); return; }
    st.ok = show && !used.some(o => hits(box, o, st.ok ? 0 : 5));   // 경계에서 깜빡이지 않게, 다시 나올 때는 조금 더 떨어져야 한다
    if (st.ok) used.push(box); st.la = mixTo(st.la ?? 0, st.ok ? 1 : 0, 10, dt);
  });
}
