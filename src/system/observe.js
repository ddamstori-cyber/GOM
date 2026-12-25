// 관측값 계산. 화면에 나오는 숫자와 기록은 모두 여기서 나온다.
export const FALL = 0.018;   // 빛이 거리에 따라 줄어드는 정도. 화면의 빛 감쇠와 같은 값
const on = (o, turn) => { const a = o.a0 + turn * Math.PI * 2 * o.n; return [Math.cos(a) * o.R, -Math.sin(a) * o.R]; };
// 성계가 다른 성계 안에서 돌면 그 자리까지 더한다
export const sysAt = (s, turn) => { const p = on(s, turn); if (s.up) { const q = sysAt(s.up, turn); p[0] += q[0]; p[1] += q[1]; } return p; };
/* 별도 궤도: 혜성처럼 긴 타원. 성계 바깥 먼 곳을 중심으로 돌고, 가장 먼 끝(여기서는 우리 쪽 끝)에서 느려진다(케플러 법칙). [x, z, 높이] */
export function along(k, M) {
  let E = M; for (let j = 0; j < 12; j++) E -= (E - k.e * Math.sin(E) - M) / (1 - k.e * Math.cos(E));
  const s = k.a * (1 + Math.cos(E)), l = k.a * Math.sqrt(1 - k.e * k.e) * Math.sin(E), f = s * Math.cos(k.i), c = Math.cos(k.w), q = Math.sin(k.w);
  return [k.x + f * c - l * q, k.z + f * q + l * c, k.h + s * Math.sin(k.i)];
}
export const pathOf = d => { const r = Math.PI / 180; return { a: d.긴반지름, e: d.찌그러짐, i: d.기울기 * r, w: d.뻗는쪽 * r, x: d.끝점[0], z: d.끝점[1], h: d.높이, n: (d.방향 || 1) / d.주기, m: Math.PI - (d.방향 || 1) * d.도착 / d.주기 * Math.PI * 2 }; };
export const posAt = (b, turn) => { if (b.path) { const p = along(b.path, b.path.m + turn * Math.PI * 2 * b.path.n), q = sysAt(b.sys, turn); return [p[0] + q[0], p[1] + q[1], p[2]]; } const p = on(b, turn), k = b.lean; if (k) { const s = on(k.by, turn); p[0] -= s[0] / k.by.R * k.d; p[1] -= s[1] / k.by.R * k.d; }   /* 페이크 항성: 진짜 회전 중심이 옆 별 쪽에 있어서 자기는 반대쪽으로 밀려난다 */
  const q = sysAt(b.sys, turn); return [p[0] + q[0], p[1] + q[1], 0]; };
/* 등대: 한 바퀴마다 다음 천체로 옮겨 간다. 비추는 동안 따라가고, 방향을 바꾸는 동안은 꺼진다. a: 방향, on: 켜진 정도, to: 비추는 천체 */
const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
export const SPILL = 0.25, SHOT = 0.6;   // 등대의 몸에서 퍼지는 빛의 비율, 빛줄기에 닿은 천체가 더 받는 빛
export function aimAt(b, turn) {
  const i = Math.floor(turn), f = turn - i, n = b.beam.length, p = posAt(b, turn), A = q => { const w = posAt(q, turn); return Math.atan2(w[1] - p[1], w[0] - p[0]); };
  const from = A(b.beam[i % n]), d = A(b.beam[(i + 1) % n]) - from;
  return { a: from + Math.atan2(Math.sin(d), Math.cos(d)) * ss(0.72, 0.94, f), on: 1 - ss(0.66, 0.72, f) * (1 - ss(0.94, 1, f)), to: b.beam[(f > 0.83 ? i + 1 : i) % n] };
}
const hitBy = (aim, dx, dz) => { const c = Math.cos(aim.a), s = Math.sin(aim.a), side = Math.abs(dx * s - dz * c), w = 0.35 + 0.03 * Math.hypot(dx, dz); return aim.on * (1 - ss(w * 0.7, w * 1.5, side)); };
// 원 두 개가 겹치는 넓이의 비율 (작은 천체에서 본 항성이 얼마나 가려졌는가)
function cover(rs, ro, d) {
  if (d >= rs + ro) return 0; if (d <= Math.abs(ro - rs)) return ro >= rs ? 1 : (ro * ro) / (rs * rs);
  const a = rs * rs * Math.acos((d * d + rs * rs - ro * ro) / (2 * d * rs)), b = ro * ro * Math.acos((d * d + ro * ro - rs * rs) / (2 * d * ro));
  return (a + b - 0.5 * Math.sqrt((-d + rs + ro) * (d + rs - ro) * (d - rs + ro) * (d + rs + ro))) / (Math.PI * rs * rs);
}
/* 모든 항성의 빛을 더한다. main: 가장 밝게 비추는 항성, dist: 그 항성까지, cover: 받을 수 있던 빛 중 가려진 비율, by: 가린 천체, near: 밝은 순서의 항성들 */
export function read(bodies, turn) {
  const P = bodies.map(b => posAt(b, turn)), aims = bodies.map(b => b.beam ? aimAt(b, turn) : null);
  return bodies.map((b, i) => {
    if (b.star) return { dist: 0, light: 100, cover: 0, by: -1, main: -1, near: [], aim: aims[i], hit: 0 };
    let hit = 0, full = 0, lit = 0, by = -1, most = 0; const near = [];
    bodies.forEach((s, k) => {
      if (!s.star) return; const dx = P[k][0] - P[i][0], dz = P[k][1] - P[i][1], dy = P[k][2] - P[i][2], D = Math.hypot(dx, dz, dy), h = aims[k] ? hitBy(aims[k], dx, dz) : 0, e = s.pow * (aims[k] ? SPILL : 1) / (1 + D * D * FALL) + h * SHOT; let c = 0, w = -1;
      bodies.forEach((o, j) => { if (j === i || o.star) return; const ox = P[j][0] - P[i][0], oz = P[j][1] - P[i][1], oy = P[j][2] - P[i][2], t = (ox * dx + oz * dz + oy * dy) / D; if (t <= 0 || t >= D) return; const q = cover(s.size / D, o.size / Math.hypot(ox, oz, oy), Math.hypot(ox * dz - oz * dx, oy * dx - ox * dy, oz * dy - oy * dz) / D / t); if (q > c) { c = q; w = j; } });
      full += e; lit += e * (1 - c); hit = Math.max(hit, h * (1 - c)); if (e * c > most) { most = e * c; by = w; } near.push({ k, e, D, c });
    });
    near.sort((a, b) => b.e - a.e); const m = near[0];
    return { dist: m?.D ?? 0, light: Math.min(100, 100 * lit), cover: full ? 1 - lit / full : 0, by, main: m?.k ?? -1, shade: m?.c ?? 0, near, hit };
  });
}
// 0 ~ turns 바퀴 사이에 일어나는 일을 미리 찾는다
export function events(bodies, turns, josa) {
  const out = [], st = 0.004, hid = bodies.map(() => -1); if (!bodies.some(b => b.star)) return out;
  const home = bodies.map(b => b.star ? -1 : bodies.findIndex(s => s.star && s.sys === b.sys && s.R)), far = t => bodies.map((b, i) => { if (home[i] < 0) return 0; const p = posAt(b, t), q = posAt(bodies[home[i]], t); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); });
  /* 별도 궤도의 천체가 다른 성계 가까이 오는 순간 */
  bodies.forEach((b, i) => { const s = b.path?.to; if (!s) return; const D = t => { const p = posAt(b, t), q = sysAt(s, t); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2]); }; for (let t = 0.01; t < turns; t += 0.01) if (D(t) < s.r + 3 && D(t) <= D(t - 0.01) && D(t) < D(t + 0.01)) out.push({ t, i, type: '접근', text: `${b.d.이름}${josa(b.d.이름, '이', '가')} ${s.k} 성계에 다가옴` }); });
  bodies.forEach((b, i) => { if (b.beam) for (let k = 0; k < turns; k++) { const q = b.beam[k % b.beam.length], n = q.d.이름; out.push({ t: k ? k - 0.03 : 0, i: bodies.indexOf(q), type: '비춤', text: `${b.d.이름}${josa(b.d.이름, '이', '가')} ${n}${josa(n, '을', '를')} 비춤` }); } });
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
  return out.sort((a, b) => a.t - b.t);
}
