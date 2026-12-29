// 그림자의 기하. 화면도 규칙도 이 파일 하나로 그림자를 구한다.
// 몸은 [높이, 반지름] 원판을 쌓은 회전체다. 한 점의 불이 원판을 비추면 바닥에는 정확히 원이 생기고,
// 이웃한 두 원의 볼록 껍질을 모두 더하면 그 몸의 진짜 그림자가 된다.

export const CUT = .12;     // 불보다 높은 부분은 바닥에 그림자를 드리우지 않는다. 불 바로 아래 이만큼은 끊는다
export const REACH = .9;    // 불빛이 닿는 거리 가운데 그림자가 또렷한 만큼. 여기까지만 벤다
export const AMBIENT = .3;  // 달빛. 불이 약할수록 그림자가 이 빛에 묻힌다

/** 바닥에 생긴 원들. [x, y, r]을 발에서 머리 순서로 돌려준다 */
export function cast(body, x, y, L) {
  const top = L.z - CUT, dx = x - L.x, dy = y - L.y, out = [];
  for (let i = 0; i < body.length; i++) {
    let [z, r] = body[i], last = false;
    if (z > top) { // 불 높이에서 몸을 자른다
      if (!i) break;
      const [z0, r0] = body[i - 1], q = (top - z0) / (z - z0); z = top; r = r0 + (r - r0) * q; last = true;
    }
    const k = L.z / (L.z - z); out.push([L.x + dx * k, L.y + dy * k, r * k]);
    if (last) break;
  }
  return out;
}

/** 두 원의 볼록 껍질까지의 거리. 안쪽이면 음수 */
export function hull(px, py, a, b) {
  let [ax, ay, ar] = a, [bx, by, br] = b; if (br > ar) [ax, ay, ar, bx, by, br] = [bx, by, br, ax, ay, ar];
  const dx = bx - ax, dy = by - ay, h = Math.hypot(dx, dy), qx = px - ax, qy = py - ay;
  if (h <= ar - br + 1e-9) return Math.hypot(qx, qy) - ar; // 작은 원이 큰 원 안에 있다
  const s = (ar - br) / h, c = Math.sqrt(1 - s * s), u = (qx * dx + qy * dy) / h, v = Math.abs(qx * dy - qy * dx) / h;
  const k = u * c - v * s; // 접선 방향의 자리
  if (k < 0) return Math.hypot(u, v) - ar;
  if (k > h * c) return Math.hypot(u - h, v) - br;
  return u * s + v * c - ar;
}
/** 그림자 전체까지의 거리. from부터의 원만 볼 수도 있다(갓 부분만 볼 때) */
export function depthOf(discs, x, y, from = 0) {
  let d = Infinity; for (let i = Math.max(1, from); i < discs.length; i++) d = Math.min(d, hull(x, y, discs[i - 1], discs[i])); return d;
}

/** 그 자리에서 느끼는 불의 세기 */
export function glow(L, x, y) {
  const d2 = (x - L.x) ** 2 + (y - L.y) ** 2, w = 1 - d2 / (L.R * L.R); return w <= 0 ? 0 : L.power * w * w / (1 + d2 / 7);
}
/** 불과 그 자리 사이를 기둥이 막는가 */
export function blocked(L, x, y, pillars) {
  const dx = x - L.x, dy = y - L.y, n = dx * dx + dy * dy || 1e-9;
  for (const p of pillars) { const q = Math.max(0, Math.min(1, ((p.x - L.x) * dx + (p.y - L.y) * dy) / n)), a = L.x + dx * q - p.x, b = L.y + dy * q - p.y; if (a * a + b * b < p.r * p.r) return true; }
  return false;
}
/** 한 몸이 드리운 그림자들. dense는 그 그림자가 얼마나 진한가(0에서 1). 불이 여럿이면 서로의 그림자를 옅게 만든다 */
export function shades(body, x, y, lights, pillars) {
  const seen = []; let sum = AMBIENT;
  for (const L of lights) { const g = glow(L, x, y); if (g < .015 || blocked(L, x, y, pillars)) continue; sum += g; seen.push([L, g]); }
  return seen.map(([L, g]) => ({ light: L, dense: g / sum, discs: cast(body, x, y, L) }));
}
/** 반지름 r인 발이 그 그림자에 닿았는가. 기둥 그림자에 든 곳과 불빛이 닿지 않는 곳은 뺀다 */
export function covers(sh, x, y, r, pillars, from = 0) {
  const L = sh.light; if ((x - L.x) ** 2 + (y - L.y) ** 2 > (L.R * REACH) ** 2) return false;
  return depthOf(sh.discs, x, y, from) <= r && !blocked(L, x, y, pillars);
}
