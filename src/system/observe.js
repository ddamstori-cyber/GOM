// 관측값 계산. 화면에 나오는 숫자와 기록은 모두 여기서 나온다.
export const FALL = 0.018;   // 빛이 거리에 따라 줄어드는 정도. 화면의 빛 감쇠와 같은 값
const on = (o, turn) => { const a = o.a0 + turn * Math.PI * 2 * o.n; return [Math.cos(a) * o.R, -Math.sin(a) * o.R]; };
// 성계가 다른 성계 안에서 돌면 그 자리까지 더한다
export const sysAt = (s, turn) => { const p = on(s, turn); if (s.up) { const q = sysAt(s.up, turn); p[0] += q[0]; p[1] += q[1]; } return p; };
export const posAt = (b, turn) => { const p = on(b, turn), q = sysAt(b.sys, turn); return [p[0] + q[0], p[1] + q[1]]; };
// 원 두 개가 겹치는 넓이의 비율 (작은 천체에서 본 항성이 얼마나 가려졌는가)
function cover(rs, ro, d) {
  if (d >= rs + ro) return 0; if (d <= Math.abs(ro - rs)) return ro >= rs ? 1 : (ro * ro) / (rs * rs);
  const a = rs * rs * Math.acos((d * d + rs * rs - ro * ro) / (2 * d * rs)), b = ro * ro * Math.acos((d * d + ro * ro - rs * rs) / (2 * d * ro));
  return (a + b - 0.5 * Math.sqrt((-d + rs + ro) * (d + rs - ro) * (d - rs + ro) * (d + rs + ro))) / (Math.PI * rs * rs);
}
/* 모든 항성의 빛을 더한다. main: 가장 밝게 비추는 항성, dist: 그 항성까지, cover: 받을 수 있던 빛 중 가려진 비율, by: 가린 천체, near: 밝은 순서의 항성들 */
export function read(bodies, turn) {
  const P = bodies.map(b => posAt(b, turn));
  return bodies.map((b, i) => {
    if (b.star) return { dist: 0, light: 100, cover: 0, by: -1, main: -1, near: [] };
    let full = 0, lit = 0, by = -1, most = 0; const near = [];
    bodies.forEach((s, k) => {
      if (!s.star) return; const dx = P[k][0] - P[i][0], dz = P[k][1] - P[i][1], D = Math.hypot(dx, dz), e = s.pow / (1 + D * D * FALL); let c = 0, w = -1;
      bodies.forEach((o, j) => { if (j === i || o.star) return; const ox = P[j][0] - P[i][0], oz = P[j][1] - P[i][1], t = (ox * dx + oz * dz) / D; if (t <= 0 || t >= D) return; const q = cover(s.size / D, o.size / Math.hypot(ox, oz), Math.abs(ox * dz - oz * dx) / D / t); if (q > c) { c = q; w = j; } });
      full += e; lit += e * (1 - c); if (e * c > most) { most = e * c; by = w; } near.push({ k, e, D, c });
    });
    near.sort((a, b) => b.e - a.e); const m = near[0];
    return { dist: m?.D ?? 0, light: Math.min(100, 100 * lit), cover: full ? 1 - lit / full : 0, by, main: m?.k ?? -1, shade: m?.c ?? 0, near };
  });
}
// 0 ~ turns 바퀴 사이에 일어나는 일을 미리 찾는다
export function events(bodies, turns, josa) {
  const out = [], st = 0.004, hid = bodies.map(() => -1); if (!bodies.some(b => b.star)) return out;
  const home = bodies.map(b => b.star ? -1 : bodies.findIndex(s => s.star && s.sys === b.sys && s.R)), far = t => bodies.map((b, i) => { if (home[i] < 0) return 0; const p = posAt(b, t), q = posAt(bodies[home[i]], t); return Math.hypot(p[0] - q[0], p[1] - q[1]); });
  let a, b = far(0), c = far(st);
  for (let t = st; t < turns; t += st) {
    a = b; b = c; c = far(t + st); const now = read(bodies, t);
    bodies.forEach((q, i) => {
      if (q.star) return; const n = q.d.이름, o = now[i];
      if (hid[i] < 0 && o.cover > 0.5) { hid[i] = o.by; const w = bodies[o.by].d.이름; out.push({ t, i, type: '가려짐', text: `${w}${josa(w, '이', '가')} ${n}${josa(n, '을', '를')} 가림` }); }
      else if (hid[i] >= 0 && o.cover < 0.35) { out.push({ t, i, type: '회복', text: `${n}, 빛 회복` }); hid[i] = -1; }
      if (home[i] >= 0 && Math.abs(a[i] - b[i]) > 1e-7 && a[i] > b[i] && b[i] <= c[i]) out.push({ t, i, type: '최근접', text: `${n}, ${bodies[home[i]].d.이름}에 최근접` });
    });
  }
  return out;
}
