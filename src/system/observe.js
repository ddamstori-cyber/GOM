// 관측값 계산. 화면에 나오는 숫자와 기록은 모두 여기서 나온다.
export const posAt = (b, turn) => { const a = b.a0 + turn * Math.PI * 2 * b.n; return [Math.cos(a) * b.R, -Math.sin(a) * b.R]; };
// 원 두 개가 겹치는 넓이의 비율 (작은 천체에서 본 솔이 얼마나 가려졌는가)
function cover(rs, ro, d) {
  if (d >= rs + ro) return 0; if (d <= Math.abs(ro - rs)) return ro >= rs ? 1 : (ro * ro) / (rs * rs);
  const a = rs * rs * Math.acos((d * d + rs * rs - ro * ro) / (2 * d * rs)), b = ro * ro * Math.acos((d * d + ro * ro - rs * rs) / (2 * d * ro));
  return (a + b - 0.5 * Math.sqrt((-d + rs + ro) * (d + rs - ro) * (d - rs + ro) * (d + rs + ro))) / (Math.PI * rs * rs);
}
export function read(bodies, sun, turn) {
  const P = bodies.map(b => posAt(b, turn)), S = sun < 0 ? null : P[sun];
  return bodies.map((b, i) => {
    if (!S || i === sun) return { dist: 0, light: 100, cover: 0, by: -1 };
    const dx = S[0] - P[i][0], dz = S[1] - P[i][1], D = Math.hypot(dx, dz); let c = 0, by = -1;
    bodies.forEach((o, j) => { if (j === i || j === sun) return; const ox = P[j][0] - P[i][0], oz = P[j][1] - P[i][1], t = (ox * dx + oz * dz) / D; if (t <= 0 || t >= D) return; const k = cover(bodies[sun].size / D, o.size / Math.hypot(ox, oz), Math.abs(ox * dz - oz * dx) / D / t); if (k > c) { c = k; by = j; } });
    return { dist: D, light: 100 * (1 - c) / (1 + D * D * 0.004), cover: c, by };   // 0.004 는 화면의 빛 감쇠와 같은 값
  });
}
// 0 ~ turns 바퀴 사이에 일어나는 일을 미리 찾는다
export function events(bodies, sun, turns, josa) {
  const out = [], st = 0.004, hid = bodies.map(() => -1); if (sun < 0) return out; let a, b = read(bodies, sun, 0), c = read(bodies, sun, st);
  for (let t = st; t < turns; t += st) {
    a = b; b = c; c = read(bodies, sun, t + st);
    bodies.forEach((q, i) => {
      if (i === sun) return; const n = q.d.이름;
      if (hid[i] < 0 && b[i].cover > 0.5) { hid[i] = b[i].by; const o = bodies[hid[i]].d.이름; out.push({ t, i, type: '가려짐', text: `${o}${josa(o, '이', '가')} ${n}${josa(n, '을', '를')} 가림` }); }
      else if (hid[i] >= 0 && b[i].cover < 0.35) { out.push({ t, i, type: '회복', text: `${n}, 빛 회복` }); hid[i] = -1; }
      if (Math.abs(a[i].dist - b[i].dist) > 1e-7 && a[i].dist > b[i].dist && b[i].dist <= c[i].dist) out.push({ t, i, type: '최근접', text: `${n}, 솔에 최근접` });
    });
  }
  return out;
}
