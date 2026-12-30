// 적. 모두 치기 전에 어디를 칠지 먼저 보여 준다. atk.t가 0이 되면 친다
import { shades, covers, glow, blocked } from "./shade.js";
import { HX, HY, wounded, slide, foe, dist } from "./rules.js";

/** light: 베였을 때 밀리는 정도 */
export const FOES = {
  husk: { name: "빈 탈", what: "다가와 앞으로 덮칩니다", hp: 46, r: .34, v: 2.15, light: 1, score: 10, body: [[0, .28], [.5, .33], [.86, .18], [.94, .36], [1.35, .33], [1.52, .12]] },
  snuffer: { name: "불끄개", what: "켜진 불을 찾아가 끕니다", hp: 40, r: .32, v: 2.5, light: 1.1, score: 15, body: [[0, .24], [.7, .2], [.78, .52], [1.2, .3], [1.5, .05]] },
  bearer: { name: "등꾼", what: "등불을 들고 다녀 그림자의 방향을 돌립니다", hp: 42, r: .32, v: 1.6, light: .9, score: 20, body: [[0, .32], [1.0, .2], [1.16, .12], [1.22, .26], [1.5, .22], [1.6, .06]] },
  nailer: { name: "못쟁이", what: "내 그림자에 못을 박아 묶습니다", hp: 44, r: .32, v: 1.9, light: 1, score: 20, body: [[0, .34], [.85, .3], [.95, .12], [1.05, .26], [1.3, .22], [1.75, .02]] },
  lurker: { name: "어둑이", what: "어둠 속에서는 보이지 않고 빠릅니다", hp: 46, r: .36, v: 3.3, light: 1.2, score: 20, body: [[0, .4], [.35, .44], [.62, .26], [.78, .06]] },
  totem: { name: "장승", what: "제 그림자로 내려칩니다", hp: 135, r: .48, v: 1.0, light: .15, score: 40, body: [[0, .4], [1.25, .4], [1.3, .52], [1.9, .48], [1.98, .6], [2.08, .34]] },
  mirror: { name: "거울잡이", what: "그림자 하나는 되비칩니다. 둘을 겹치거나, 세 번 쳐서 거울을 깨세요", hp: 48, r: .36, v: 1.4, light: .5, score: 30, body: [[0, .34], [.6, .28], [1.05, .24], [1.2, .12], [1.3, .24], [1.55, .2], [1.66, .05]] },
  moth: { name: "나방", what: "불에 모여 빛을 갉아먹습니다", hp: 9, r: .24, v: 2.5, light: 1.6, score: 4, body: [[0, .02], [.55, .1], [.7, .3], [.78, .3], [.95, .06]] },
  dummy: { name: "허수아비", what: "가만히 서 있습니다", hp: 60, r: .34, v: 0, light: 0, score: 0, body: [[0, .1], [.5, .3], [.95, .24], [1.05, .12], [1.12, .24], [1.42, .22], [1.6, .05]] },
  gloom: { name: "그슨대", what: "몸은 허깨비입니다. 바닥에서 눈을 뜬 그림자를 베세요", hp: 260, r: .5, v: 1.7, light: .25, score: 200, body: [[0, .46], [.9, .34], [1.5, .24], [1.62, .13], [1.72, .27], [2.05, .25], [2.25, .04]] },
  boss: { name: "밤지기", what: "머리가 불입니다. 제 불로는 저를 벨 수 없습니다", hp: 3800, r: .85, v: 1.35, light: .03, score: 500, body: [[0, .95], [1.1, .78], [1.9, .72], [2.1, .4], [2.5, .3]] },
};

/** 붙어서 치는 적은 한꺼번에 둘까지만 덤빈다(높은 단계에서는 셋) */
const turn = (s) => s.foes.filter((o) => o.atk && ["line", "circle", "shade"].includes(o.atk.kind)).length < (s.level > 3 ? 3 : 2);
/** 기다리는 적은 나를 둘러선다. 저마다 제 방향이 있다 */
const around = (s, f, r) => { const a = f.id * 2.4; return [s.p.x + Math.cos(a) * r, s.p.y + Math.sin(a) * r]; };
const wind = (s, f, atk) => { const k = 1 - (s.level - 1) * .04; atk.t *= k; f.atk = { ...atk, T: atk.t }; f.state = "wind"; };
const lunge = (s, f, len, w, t) => { const d = dist(s.p, f) || 1; wind(s, f, { kind: "line", x: f.x, y: f.y, dx: (s.p.x - f.x) / d, dy: (s.p.y - f.y) / d, len, w, t }); };
/** 갈 곳으로 움직인다. 기둥에 걸리면 옆으로 돌아간다 */
function walk(s, f, x, y, v, dt) {
  let dx = x - f.x, dy = y - f.y; const d = Math.hypot(dx, dy); if (d < .05) return; dx /= d; dy /= d;
  for (const o of [...s.pillars, ...s.lamps]) { const ox = o.x - f.x, oy = o.y - f.y, q = Math.hypot(ox, oy), m = o.r + f.r + .5; if (q < m && q > .01 && ox * dx + oy * dy > 0 && q < d) { const c = Math.sign(dx * oy - dy * ox) || 1; dx += oy / q * c * 1.3; dy += -ox / q * c * 1.3; const n = Math.hypot(dx, dy) || 1; dx /= n; dy /= n; } }
  /* 기둥과 등 사이에 끼면 잠시 옆으로 돌아 나간다 */
  const m = f.mark ??= { x: f.x, y: f.y, t: 0, side: 0, go: 0 }; m.t += dt; if (m.t >= 1) { if (d > .8 && Math.hypot(f.x - m.x, f.y - m.y) < v * .2) { m.side = m.side === 1 ? -1 : 1; m.go = 1.1; } m.x = f.x; m.y = f.y; m.t = 0; }
  if (m.go > 0) { m.go -= dt; [dx, dy] = [dx * .2 - dy * m.side, dy * .2 + dx * m.side]; }
  f.x += dx * v * dt; f.y += dy * v * dt; f.walk = v; f.face = Math.atan2(dy, dx);
}

export function think(s, f, dt, say, ls) {
  const p = s.p, D = FOES[f.type]; f.walk = 0;
  if (f.state === "born") { if ((f.t -= dt) <= 0) { f.state = "move"; if (f.type === "bearer") f.lamp = { id: "b" + f.id, type: "held", x: f.x, y: f.y, z: 2.15 * (f.big ? 1.3 : 1), R: 6.6, power: .8 }; if (f.type === "boss") f.lamp = { id: "b" + f.id, type: "head", x: f.x, y: f.y, z: 3.5, R: 12, power: .8 }; } return; }
  if (f.type === "dummy") return; if (f.type === "gloom") root(s, f, dt, say, ls);
  if (f.stun > 0) { f.stun -= dt; return; }
  const v = D.v * (1 + (s.level - 1) * .04) * (f.big ? .9 : 1), d = dist(f, p); f.wait -= dt;
  if (f.atk) {
    f.atk.t -= dt; if (f.atk.t > 0) { if (f.atk.kind === "line" || f.atk.kind === "arc") f.face = Math.atan2(f.atk.dy, f.atk.dx); return; }
    const a = f.atk; f.atk = null; f.state = "move"; f.wait = a.rest ?? .9; strike(s, { ...a, foe: f }, say, ls); return;
  }
  if (f.type === "gloom") return gloom(s, f, dt, say, v);
  if (f.type === "boss") return boss(s, f, dt, say, ls, v, d);
  if (f.type === "husk") { if (d < 1.9 && f.wait <= 0 && turn(s)) lunge(s, f, f.big ? 3.4 : 2.5, f.big ? .6 : .42, .68); else { const [x, y] = f.wait > .2 || !turn(s) ? around(s, f, 2.1) : [p.x, p.y]; walk(s, f, x, y, d < 1.2 ? v * .4 : v, dt); f.face = Math.atan2(p.y - f.y, p.x - f.x); } }
  if (f.type === "moth") { // 불 둘레를 돌다가, 불이 없으면 나에게 온다
    f.age = (f.age ?? 0) + dt; const l = f.age > 12 ? null : s.lamps.filter((q) => q.lit).sort((a, b) => dist(a, f) - dist(b, f))[0], o = l ?? p, a = Math.atan2(f.y - o.y, f.x - o.x) + .5 * f.spin, r = l ? 1.75 + (f.id % 3) * .3 : 1.2; // 등을 등지고 서면 벨 수 있을 만큼 떨어져 돈다. 오래 두면 나에게 덤빈다
    walk(s, f, o.x + Math.cos(a) * r, o.y + Math.sin(a) * r, v, dt);
    if (d < 1.8 && f.wait <= 0 && !l) { f.wait = 2.6; lunge(s, f, 1.8, .26, .66); } return;
  }
  if (f.type === "mirror") {
    if (f.broke) { if (d < 1.5 && f.wait <= 0 && turn(s)) lunge(s, f, 1.8, .3, .66); else walk(s, f, p.x, p.y, v, dt); f.face = Math.atan2(p.y - f.y, p.x - f.x); return; }
    if (!f.broke && f.wait <= 0 && d < 7 && turn(s)) { f.wait = 9; const n = dist(p, f) || 1; return wind(s, f, { kind: "line", beam: true, x: f.x, y: f.y, dx: (p.x - f.x) / n, dy: (p.y - f.y) / n, len: 8, w: .34, t: 1.2, rest: 4.4 }); }
    const a = Math.atan2(f.y - p.y, f.x - p.x) + f.spin * .35; walk(s, f, p.x + Math.cos(a) * 3.4, p.y + Math.sin(a) * 3.4, v, dt); f.face = Math.atan2(p.y - f.y, p.x - f.x); return;
  }
  if (f.type === "lurker") {
    const lit = ls.reduce((n, L) => n + (blocked(L, f.x, f.y, s.pillars) ? 0 : glow(L, f.x, f.y)), 0); f.lit = lit; f.seen += ((lit > .1 ? 1 : 0) - f.seen) * Math.min(1, dt * 5);
    if (d < 2.2 && f.wait <= 0 && turn(s)) lunge(s, f, 2.7, .42, .64); else walk(s, f, p.x + Math.cos(f.id) * (d > 3 ? 1.6 : 0), p.y + Math.sin(f.id) * (d > 3 ? 1.6 : 0), lit > .22 ? v * .45 : v, dt);
  }
  if (f.type === "snuffer") {
    const l = s.lamps.filter((q) => q.lit).sort((a, b) => dist(a, f) - dist(b, f))[0];
    if (l) { if (dist(l, f) < l.r + f.r + .45) { if (f.wait <= 0) wind(s, f, { kind: "snuff", lamp: l.id, x: l.x, y: l.y, t: 1.15, rest: 1.6 }); } else walk(s, f, l.x, l.y, v, dt); }
    else if (d < 1.4 && f.wait <= 0) wind(s, f, { kind: "circle", x: f.x, y: f.y, r: 1.35, t: .8 }); else walk(s, f, p.x, p.y, v * .8, dt);
  }
  if (f.type === "bearer" || f.type === "nailer") {
    const last = s.foes.every((o) => o.type === f.type), want = f.type === "bearer" ? 3.7 : last ? 2.8 : 5, /* 저만 남으면 달아나지 않는다 */ a = Math.atan2(f.y - p.y, f.x - p.x) + f.spin * .5; let x = p.x + Math.cos(a) * want, y = p.y + Math.sin(a) * want; if (Math.abs(x) > HX - .6 || Math.abs(y) > HY - .6) { f.turn = (f.turn ?? 0) - dt; if (f.turn < 0) { f.spin *= -1; f.turn = 1.4; } x = Math.max(-HX + .6, Math.min(HX - .6, x)); y = Math.max(-HY + .6, Math.min(HY - .6, y)); }
    walk(s, f, x, y, v, dt); f.face = Math.atan2(p.y - f.y, p.x - f.x); if (f.wait > 0) return;
    if (f.type === "bearer") { s.shots.push({ kind: "circle", what: "ember", x: p.x + p.vx * .35, y: p.y + p.vy * .35, r: .95, t: 1.3, T: 1.3, fx: f.x, fy: f.y, by: "bearer" }); f.wait = s.depth === 3 ? 5.4 : 3.8; f.cast = .4; say("throw", { x: f.x, y: f.y }); }
    else { const q = shades(s.body, p.x, p.y, ls, s.pillars).sort((a, b) => b.dense - a.dense)[0]; if (!q) { f.wait = .5; return; } const e = q.discs[Math.min(5, q.discs.length - 1)], m = .55; s.shots.push({ kind: "nail", x: p.x + (e[0] - p.x) * m, y: p.y + (e[1] - p.y) * m, r: .4, t: .85, T: .85, fx: f.x, fy: f.y, by: "nailer" }); f.wait = 3.3; f.cast = .4; say("throw", { x: f.x, y: f.y }); }
  }
  if (f.type === "totem") {
    if (f.wait <= 0 && d < 1.7 && turn(s)) return wind(s, f, { kind: "circle", x: f.x, y: f.y, r: 1.9 * (f.big ? 1.25 : 1), t: .95, rest: 1.5 });
    if (f.wait <= 0 && d < 7.5 && turn(s) && shades(f.body, f.x, f.y, ls, s.pillars).length) return wind(s, f, { kind: "shade", t: 1.15, rest: 1.9 });
    walk(s, f, p.x, p.y, v, dt); f.face = Math.atan2(p.y - f.y, p.x - f.x);
  }
}

/** 그슨대의 그림자에서 눈이 있는 자리. 가장 진한 그림자를 따라간다. 불이 없으면 숨는다 */
function root(s, f, dt, say, ls) {
  const q = shades(f.body, f.x, f.y, ls, s.pillars).sort((a, b) => b.dense - a.dense)[0];
  if (!q) { f.core = null; f.atk = null; f.state = "move"; f.dark = (f.dark ?? 0) + dt; if (f.dark > 1.8) { const l = s.lamps.filter((o) => !o.lit).sort((a, b) => dist(a, f) - dist(b, f))[0]; f.dark = 0; if (l) { l.lit = true; say("light", { x: l.x, y: l.y, id: l.id }); } } return; } // 그림자가 몸이라 불 없이는 저도 못 산다
  f.dark = 0; const e = q.discs[q.discs.length - 1], n = Math.hypot(e[0] - f.x, e[1] - f.y) || 1, ux = (e[0] - f.x) / n, uy = (e[1] - f.y) / n, far = Math.max(0, Math.min(2.6, n, ux > 0 ? (HX - .5 - f.x) / ux : ux < 0 ? (-HX + .5 - f.x) / ux : 99, uy > 0 ? (HY - .5 - f.y) / uy : uy < 0 ? (-HY + .5 - f.y) / uy : 99)), x = f.x + ux * far, y = f.y + uy * far, k = Math.min(1, dt * 9);
  if (f.core) { f.core.x += (x - f.core.x) * k; f.core.y += (y - f.core.y) * k; } else f.core = { x, y };
}
/** 몸은 지나갈 뿐이고, 때리는 것도 맞는 것도 바닥의 그림자다 */
function gloom(s, f, dt, say, v) {
  const p = s.p, c = f.core; if (!c) return walk(s, f, 0, 0, v * .5, dt); const d = dist(c, p);
  if (f.hp < f.max * .5 && !f.woke) { f.woke = true; f.wait = 1.3; f.douse = 3; say("howl", { x: c.x, y: c.y }); for (const e of [-1, 1]) { const o = foe(s, "husk", Math.max(-HX + 1, Math.min(HX - 1, f.x + e * 2.4)), f.y); slide(s, o, o.r); s.foes.push(o); } return; }
  if (f.woke && (f.douse -= dt) <= 0 && f.wait <= 0) { const lit = s.lamps.filter((l) => l.lit); f.douse = 9; if (lit.length > 1) { const l = lit[Math.floor(s.rnd() * lit.length)]; return wind(s, f, { kind: "snuff", lamp: l.id, x: l.x, y: l.y, t: 1.2, rest: .8 }); } }
  if (f.wait <= 0 && d < 1.7) return wind(s, f, { kind: "circle", x: c.x, y: c.y, r: 1.75, t: .85, rest: 1.2 });
  if (f.wait <= 0 && d < 4.6) return wind(s, f, { kind: "line", stay: true, x: c.x, y: c.y, dx: (p.x - c.x) / d, dy: (p.y - c.y) / d, len: 3.9, w: .42, t: .82, rest: 1.2 });
  const a = Math.atan2(c.y - p.y, c.x - p.x) + f.spin * .5, w = f.wait > 0 ? 2.4 : 1; walk(s, f, p.x + Math.cos(a) * w - (c.x - f.x), p.y + Math.sin(a) * w - (c.y - f.y), v, dt); f.face = Math.atan2(p.y - f.y, p.x - f.x);
}

/** 밤지기. 머리의 불이 늘 내 그림자를 반대로 밀어내므로, 다른 불로 베어야 한다 */
function boss(s, f, dt, say, ls, v, d) {
  const p = s.p, q = f.hp / f.max, stage = q > .62 ? 1 : q > .3 ? 2 : 3; if (stage !== f.stage) { f.stage = stage; f.n = 0; say("stage", { n: stage }); if (stage === 3) { f.lamp.power = 0; f.lamp.R = .01; for (const l of s.lamps) { l.R = Math.max(l.R, 12.5); if (!l.lit) { l.lit = true; say("light", { x: l.x, y: l.y, id: l.id }); } } } /* 남은 불이 거세져 서로의 그림자가 길어진다 */ f.wait = 1.4; }
  if (f.wait > 0) { if (d > 2) walk(s, f, p.x, p.y, v * (stage === 3 ? 1.25 : 1), dt); f.face = Math.atan2(p.y - f.y, p.x - f.x); return; }
  const list = { 1: ["swing", "glare", "swing", "breath"], 2: ["swing", "rain", "glare", "breath", "call", "swing"], 3: ["shade", "charge", "rain", "swing", "charge"] }[stage]; let a = list[f.n++ % list.length];
  if (a === "breath" && !s.lamps.some((l) => l.lit)) a = "swing"; if (a === "swing" && d > 4.4) a = stage === 3 ? "charge" : "rain"; if (a === "call" && s.foes.length > 2) a = "swing"; if (a === "shade" && !shades(f.body, f.x, f.y, ls, s.pillars).length) a = "charge";
  const dx = (p.x - f.x) / (d || 1), dy = (p.y - f.y) / (d || 1);
  if (a === "swing") wind(s, f, { kind: "arc", x: f.x, y: f.y, dx, dy, r: 3.7, half: 1.15, t: .95, rest: .9 });
  if (a === "glare") wind(s, f, { kind: "glare", t: 1.9, rest: 1.3 });
  if (a === "breath") wind(s, f, { kind: "breath", t: 1.1, rest: 1.2 });
  if (a === "charge") wind(s, f, { kind: "line", x: f.x, y: f.y, dx, dy, len: Math.min(8, d + 2), w: 1.05, t: 1.0, rest: .9 });
  if (a === "shade") wind(s, f, { kind: "shade", t: 1.2, rest: .9 });
  if (a === "rain") { for (let i = 0; i < 5; i++) { const g = i * 1.2566 + s.rnd(), r = i ? 1.9 : 0; s.shots.push({ kind: "circle", what: "ember", x: p.x + Math.cos(g) * r, y: p.y + Math.sin(g) * r, r: .95, t: 1.1 + i * .16, T: 1.1 + i * .16, fx: f.x, fy: f.y, by: "boss" }); } f.wait = 2; f.cast = .5; say("throw", { x: f.x, y: f.y }); }
  if (a === "call") { for (const e of [-1, 1]) { const o = foe(s, "husk", Math.max(-HX + 1, Math.min(HX - 1, f.x + e * 3)), Math.max(-HY + 1, Math.min(HY - 1, f.y + 1))); slide(s, o, o.r); s.foes.push(o); } f.wait = 1.6; say("call"); }
}

/** 그 공격이 이 자리를 치는가. 화면의 예고, 봇, 실제 판정이 모두 이 함수를 쓴다 */
export function hits(s, a, x, y, ls) {
  if (a.kind === "circle") return (x - a.x) ** 2 + (y - a.y) ** 2 < (a.r + .12) ** 2;
  if (a.kind === "line") { const u = (x - a.x) * a.dx + (y - a.y) * a.dy, v = Math.abs((x - a.x) * a.dy - (y - a.y) * a.dx); return u > -.2 && u < a.len + .2 && v < a.w + .12; }
  if (a.kind === "arc") { const u = x - a.x, v = y - a.y, d = Math.hypot(u, v); return d < a.r + .1 && (d < .9 || Math.acos(Math.max(-1, Math.min(1, (u * a.dx + v * a.dy) / d))) < a.half); }
  if (a.kind === "shade") return shades(a.foe.body, a.foe.x, a.foe.y, ls, s.pillars).some((q) => q.light !== a.foe.lamp && covers(q, x, y, .12, s.pillars));
  if (a.kind === "glare") return !blocked(a.foe.lamp, x, y, s.pillars);
  if (a.kind === "nail") return (x - a.x) ** 2 + (y - a.y) ** 2 < .45 ** 2;
  return false;
}
/** 다가오는 모든 공격 */
export const dangers = (s) => [...s.foes.filter((f) => f.atk).map((f) => ({ ...f.atk, foe: f })), ...s.shots];

export function strike(s, a, say, ls) {
  const f = a.foe, p = s.p; say("strike", { kind: a.kind, what: a.what, x: a.x ?? f?.x, y: a.y ?? f?.y, r: a.r, dx: a.dx, dy: a.dy, len: a.len, beam: a.beam, id: f?.id });
  if (a.kind === "snuff") { const l = s.lamps.find((q) => q.id === a.lamp); if (l?.lit) { l.lit = false; say("dark", { x: l.x, y: l.y, id: l.id, foe: true }); } return; }
  if (a.kind === "breath") { for (const l of s.lamps) if (l.lit) { l.lit = false; say("dark", { x: l.x, y: l.y, id: l.id, foe: true }); } return; }
  if (a.kind === "nail" && !hits(s, a, p.x, p.y, ls)) { if (shades(s.body, p.x, p.y, ls, s.pillars).some((q) => covers(q, a.x, a.y, .05, s.pillars)) && p.safe <= 0) { p.pin = 2.4; p.nail = { x: a.x, y: a.y }; say("pin", { x: a.x, y: a.y }); } return; }
  if (hits(s, a, p.x, p.y, ls)) wounded(s, f?.type ?? a.by, say);
  if (a.kind === "line" && f && !a.beam && !a.stay) { f.x += a.dx * a.len * .85; f.y += a.dy * a.len * .85; slide(s, f, f.r); f.leap = .2; }
}
