// 긴 그림자: 규칙만 담은 파일. 화면도 소리도 모른다.
// 나는 직접 때리지 못한다. 불이 바닥에 드리운 내 그림자가 잠깐 진짜가 되어, 덮은 것을 모두 벤다.
import { shades, covers, glow, blocked, depthOf, cast, REACH } from "./shade.js";
import { HATS, RELICS, bodyOf } from "./relics.js";
import { HX, HY, ROOMS, LEVELS, LAMPS, TRAITS, plan, isElite, forks, themeOf } from "./rooms.js";
import { FOES, think, strike } from "./foes.js";
export { HX, HY, ROOMS, LEVELS };

export function random(seed) { // 같은 씨앗이면 같은 판
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const POWER = 40, SPEED = 4.7, DASH = { t: .17, v: 15.5, safe: .27, wait: .85 }, CUT = { wind: .06, live: .15, wait: .46 }, PARRY = .36, LAMP_REACH = 1.45, ROLL = { v: 9, drag: 8, curl: 2.1, live: 1.05, power: .7, help: 12 * Math.PI / 180 }, FLINT = { z: 2.9, R: 5, power: .8, far: 1.25, live: 3, wait: 9 };
export const has = (s, r) => s.relics.includes(r);
/** 베어야 할 자리. 그슨대는 몸이 아니라 바닥의 그림자다 */
export const mark = (f) => f.core ?? f;
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// ---------- 판과 방 ----------
export function create(seed, { level = 1, hat = "gat" } = {}) {
  const s = { rnd: random(seed), level, hat, depth: 0, relics: [], hp: HATS[hat].hp, max: HATS[hat].hp, score: 0, kills: 0, cuts: 0, parries: 0, best: 0, t: 0, id: 1, phase: "fight", over: false, won: false, hurtBy: "" };
  s.trait = "calm"; s.spent = false; s.body = bodyOf(hat, s.relics); enter(s); return s;
}
function enter(s) {
  s.depth++; const p = plan(s.depth, s.level, s.rnd, s.trait); s.theme = themeOf(s.depth, s.rnd, s.theme); s.gust = 7; s.waves = p.waves; s.wave = 0; s.phase = "fight"; s.offer = null; s.clock = 0; s.gap = .9; s.sip = false; s.charm = has(s, "charm"); s.hush = 0;
  s.pillars = p.pillars.map(([x, y, r]) => ({ x, y, r })); s.lamps = p.lamps.map(([type, x, y, lit]) => lamp(s, type, x, y, !!lit)); if (has(s, "kick") && s.lamps.length < 4) s.lamps.push(lamp(s, "low", -1.8, 3.4, false));
  s.flint = null; s.flintWait = 0; s.foes = []; s.shots = []; s.ghosts = []; s.burst = [];
  s.p = { x: 0, y: s.depth >= ROOMS ? 4 : 3.2, r: .3, vx: 0, vy: 0, fx: 0, fy: -1, dash: 0, dx: 0, dy: 0, ready: has(s, "step") ? 2 : 1, wait: 0, safe: 1, cut: null, rest: 0, fresh: 0, pin: 0, back: 0, still: 0, buf: {} };
}
const lamp = (s, type, x, y, lit) => ({ id: s.id++, type, x, y, lit, vx: 0, vy: 0, ...LAMPS[type], ...(has(s, "oil") ? { R: LAMPS[type].R * 1.22 } : {}) });
export function foe(s, type, x, y) {
  const big = type.startsWith("BIG"), t = big ? type.slice(3) : type, d = FOES[t], k = (1 + (s.level - 1) * .1 + (t === "boss" ? 0 : (s.depth - 1) * .3)) * (s.trait === "crowd" ? .68 : 1) * (t === "moth" ? .6 : 1), size = big ? 1.4 : 1, hp = Math.round(d.hp * k * (big ? 2.6 : 1));
  return { id: s.id++, type: t, big, x, y, hp, max: hp, r: d.r * size, body: d.body.map(([z, r]) => [z * size, r * size]), state: "born", t: .9, atk: null, wait: .6 + s.rnd() * 1.4, ink: 0, stun: 0, vx: 0, vy: 0, face: 0, spin: s.rnd() < .5 ? 1 : -1, seen: 1 };
}

/** 지금 바닥을 비추는 모든 불. 많아야 여섯이다 */
export function lights(s) {
  const out = s.lamps.filter((l) => l.lit).map((l) => { const n = s.foes.filter((f) => f.type === "moth" && f.state !== "born" && dist(f, l) < 2.8).length, power = l.power * Math.max(.5, 1 - n * .08) * (l.fresh > 0 ? 1.7 : 1), sway = s.trait === "sway"; return n || l.fresh > 0 || sway ? { ...l, power, ...(sway ? { x: l.x + Math.sin(s.t * 1.7 + l.id) * .95, y: l.y + Math.cos(s.t * 1.1 + l.id * 2) * .4 } : {}) } : l; }); for (const f of s.foes) if (f.lamp && f.state !== "born") out.push(f.lamp);
  if (has(s, "fly")) { const b = has(s, "orbit"), a = s.t * 1.5; out.push({ id: "fly", type: "fly", x: s.p.x + Math.cos(a) * 1.7, y: s.p.y + Math.sin(a) * 1.7, z: 2.3, R: b ? 6.5 : 5, power: b ? .75 : .5 }); }
  if (s.flint && out.length < 6) out.push({ id: "flint", type: "flint", x: s.flint.x, y: s.flint.y, z: FLINT.z, R: FLINT.R, power: FLINT.power * Math.min(1, s.flint.t * 3) });
  if (has(s, "night") && !s.lamps.some((l) => l.lit)) { if (out.length < 6) out.push({ id: "moon", type: "moon", x: -34, y: -24, z: 20, R: 400, power: 190 }); }
  else if (has(s, "lune") && out.filter((l) => l.id !== "fly").length < 2) out.push({ id: "moon", type: "moon", x: -17, y: -30, z: 34, R: 400, power: 80 }); // 아주 멀고 높은 불 하나로 달을 셈한다
  return out;
}
/** 내 그림자와 남은 그림자들. from은 누구의 것인지 */
export function mine(s, ls = lights(s)) {
  const out = shades(s.body, s.p.x, s.p.y, ls, s.pillars).map((q) => ({ ...q, from: 0 })); s.ghosts.forEach((g) => out.push(...shades(s.body, g.x, g.y, ls, s.pillars).map((q) => ({ ...q, from: g.id })))); return out;
}
/** 이 그림자들로 베면 그 적이 얼마나 다치는가. 화면의 예고와 봇도 이 값을 쓴다 */
export function wound(s, f, all, list = all) {
  const near = has(s, "close") && s.lamps.some((l) => l.lit && dist(l, s.p) < 2.3) ? 1.5 : 1, many = has(s, "many") ? 1 + .2 * Math.max(0, all.length - 1) : 1, head = HATS[s.hat].head; let sum = 0, tip = false;
  const o = mark(f); for (const q of list) { const end = has(s, "tip") && depthOf(q.discs, o.x, o.y, head + 1) <= f.r; tip ||= depthOf(q.discs, o.x, o.y, head + 1) <= f.r; sum += q.dense * (end ? 1.7 : 1); }
  let k = POWER * near * many; if (has(s, "dark")) k *= 1.25; if (list.length > 1 && has(s, "twice")) k *= 1.6; if (s.p.fresh > 0 && has(s, "slide")) k *= 1.9; if (s.p.back > 0) k *= 2; if (has(s, "breath") && s.p.calm) k *= 1.8; if (has(s, "soak")) k *= 1 + f.ink * .1;
  return { n: sum * k, tip };
}
/** 왜 안 베였는가. body 몸만 덮음, wall 기둥에 막힘, dim 빛이 닿지 않음, near 조금 모자람 */
export function why(s, f, ls = lights(s)) {
  const p = s.p, o = mark(f); let near = null; if (f.state === "born") return null;
  if (f.type === "gloom") return f.core && mine(s, ls).some((q) => covers(q, f.x, f.y, .5, s.pillars)) ? { k: "body", x: o.x, y: o.y, fx: f.x, fy: f.y } : null;
  for (const l of ls) {
    const d = depthOf(cast(s.body, p.x, p.y, l), o.x, o.y) - f.r; if (d > .55) continue; const bar = s.pillars.find((q) => blocked(l, o.x, o.y, [q]) || blocked(l, p.x, p.y, [q]));
    if (d <= 0 && bar) return { k: "wall", x: o.x, y: o.y, fx: bar.x, fy: bar.y, r: bar.r, lx: l.x, ly: l.y }; if (d <= 0 && (dist(l, o) > l.R * REACH || glow(l, p.x, p.y) < .015)) near ??= { k: "dim", x: o.x, y: o.y, fx: l.x, fy: l.y }; else if (d > 0 && !bar) near ??= { k: "near", x: o.x, y: o.y, gap: d };
  }
  return near;
}
/** 벤 뒤에 설명할 것. 많아야 둘이고, 벤 것이 있으면 막힌 까닭만 말한다 */
const missed = (s, got, ls) => s.foes.filter((f) => f.hp > 0 && !got.has(f.id)).map((f) => ({ id: f.id, ...why(s, f, ls) })).filter((m) => m.k && (!got.size || m.k === "wall" || m.k === "body")).sort((a, b) => dist(a, s.p) - dist(b, s.p)).slice(0, 2);
export const touching = (s, f, all) => f.type === "gloom" && !f.core ? [] : all.filter((q) => covers(q, mark(f).x, mark(f).y, f.r, s.pillars));

// ---------- 한 순간 ----------
const slide = (s, o, r, lampsToo = true) => { // 벽과 기둥과 불에 막힌다
  o.x = Math.max(-HX + r, Math.min(HX - r, o.x)); o.y = Math.max(-HY + r, Math.min(HY - r, o.y));
  for (const q of lampsToo ? [...s.pillars, ...s.lamps] : s.pillars) { if (q === o) continue; const d = dist(o, q), m = q.r + r; if (d < m) { const a = d > .001 ? [(o.x - q.x) / d, (o.y - q.y) / d] : [1, 0]; o.x = q.x + a[0] * m; o.y = q.y + a[1] * m; } }
};
export { slide };

/** inp: { x, y } 걷는 방향, cut dash lamp는 누른 순간에만 참 */
export function tick(s, inp, dt) {
  const log = []; if (s.over || s.phase !== "fight" || dt <= 0) return log; const p = s.p, say = (t, m = {}) => log.push({ t, ...m });
  s.t += dt; s.clock += dt; for (const k of ["safe", "rest", "fresh", "back"]) p[k] = Math.max(0, p[k] - dt); s.hush = Math.max(0, s.hush - dt);
  for (const k of ["cut", "dash", "lamp"]) { if (inp[k]) p.buf[k] = .16; else p.buf[k] = Math.max(0, (p.buf[k] ?? 0) - dt); } // 조금 일찍 눌러도 받아 준다
  const full = has(s, "step") ? 2 : 1; if (p.ready < full && (p.wait -= dt) <= 0) { p.ready++; p.wait = DASH.wait; }

  // 1. 걷기와 피하기
  const n = Math.hypot(inp.x, inp.y), mx = n > 1 ? inp.x / n : inp.x, my = n > 1 ? inp.y / n : inp.y; if (n > .1) { p.fx = mx / Math.min(1, n); p.fy = my / Math.min(1, n); }
  if (p.buf.dash > 0 && p.ready > 0 && p.dash <= 0) {
    p.buf.dash = 0; if (p.pin > 0) say("stuck"); else {
      if (p.ready === full) p.wait = DASH.wait; p.ready--; p.dash = DASH.t; p.dx = p.fx; p.dy = p.fy; p.safe = Math.max(p.safe, DASH.safe); p.fresh = .7; p.brushed = []; say("dash", { x: p.x, y: p.y });
      if (has(s, "after")) { const two = has(s, "parade"); s.ghosts.push({ id: s.id++, x: p.x, y: p.y, t: two ? 4.5 : 2.6 }); if (s.ghosts.length > (two ? 2 : 1)) s.ghosts.shift(); }
      if (has(s, "swap")) { const q = mine(s).filter((q) => !q.from).sort((a, b) => b.dense - a.dense)[0]; if (q) { const [ex, ey] = q.discs[q.discs.length - 1], d = Math.hypot(ex - p.x, ey - p.y) || 1, m = Math.min(1, 5 / d), x0 = p.x, y0 = p.y; p.x += (ex - p.x) * m; p.y += (ey - p.y) * m; slide(s, p, p.r); p.dash = .05; p.dx = p.dy = 0; p.safe = Math.max(p.safe, .5); for (const f of [...s.foes]) if (f.state !== "born" && f.hp > 0 && ridden(mark(f), x0, y0, p.x, p.y) < f.r + .55) { if (f.type !== "boss" && f.type !== "gloom") { f.stun = Math.max(f.stun, .9); f.atk = null; f.state = "move"; } hurt(s, f, 34, say, { why: "cut" }); } say("swap", { x: x0, y: y0, x2: p.x, y2: p.y }); } }
    }
  }
  if (p.dash > 0) { p.dash -= dt; p.x += p.dx * DASH.v * dt; p.y += p.dy * DASH.v * dt; p.vx = p.dx * DASH.v; p.vy = p.dy * DASH.v; if (has(s, "trail")) for (const f of s.foes) if (dist(f, p) < f.r + .7 && !p.brushed.includes(f.id)) { p.brushed.push(f.id); blot(s, f, 2, say); } }
  else { const v = SPEED * (p.pin > 0 ? .4 : 1) * (p.cut ? .8 : 1), a = Math.min(1, dt * 16); p.vx += (mx * v - p.vx) * a; p.vy += (my * v - p.vy) * a; p.x += p.vx * dt; p.y += p.vy * dt; }
  p.still = n > .1 || p.dash > 0 ? 0 : p.still + dt; if (!p.cut) p.calm = p.still > .45; slide(s, p, p.r); p.pin = Math.max(0, p.pin - dt); for (const g of s.ghosts) g.t -= dt; for (const g of [...s.ghosts]) if (g.t <= 0 && !p.cut) gone(s, g, say);

  // 2. 불
  s.flintWait = Math.max(0, s.flintWait - dt * (has(s, "tinder") ? 2.25 : 1)); if (s.flint && (s.flint.t -= dt) <= 0) s.flint = null;
  if (p.buf.lamp > 0) { const l = nearLamp(s); if (!l && s.flintWait <= 0 && !s.lamps.some((q) => dist(q, p) - q.r < LAMP_REACH + .8)) strikeFlint(s, say); if (l) { p.buf.lamp = 0; if (touch(s, l) !== "차기") flip(s, l, say); else if (!p.sweep) push(s, l, say); /* 구르는 동안에는 다시 차지 못한다 */ } }
  if (s.bump && n > .1) { const l = s.lamps.find((q) => q.type === "low" && q.lit && dist(q, p) < p.r + q.r + .16); if (l) { s.bump = false; push(s, l, say, 1.4); } } // 첫 등은 몸이 닿기만 해도 구른다
  for (const l of s.lamps) if (l.fresh > 0) l.fresh -= dt;
  if (s.trait === "wind" && s.foes.length && (s.gust -= dt) <= 0) { const lit = s.lamps.filter((l) => l.lit); s.gust = 8.5; if (lit.length) { const l = lit[Math.floor(s.rnd() * lit.length)]; l.lit = false; say("gust"); say("dark", { x: l.x, y: l.y, id: l.id, foe: true }); } }
  for (const l of s.lamps) if (l.vx || l.vy) {
    l.x += l.vx * dt; l.y += l.vy * dt; const v = Math.hypot(l.vx, l.vy), k = Math.max(0, v - ROLL.drag * dt) / v, w = (l.curl ?? 0) * dt, c = Math.cos(w), z = Math.sin(w); [l.vx, l.vy] = [(l.vx * c - l.vy * z) * k, (l.vx * z + l.vy * c) * k]; const bx = l.x, by = l.y; slide(s, l, l.r); if (Math.abs(bx - l.x) + Math.abs(by - l.y) > .001) { l.vx *= -.3; l.vy *= -.3; }
    if (has(s, "kick") && v > 2) for (const f of s.foes) if (f.state !== "born" && dist(f, l) < f.r + .45 && !l.hit.includes(f.id)) { l.hit.push(f.id); hurt(s, f, 52, say, { why: "kick" }); f.vx += l.vx * .8; f.vy += l.vy * .8; f.stun = Math.max(f.stun, .7); }
  }

  // 3. 베기
  const ls = lights(s);
  if (p.sweep) { // 등이 구르는 동안에는 그 불이 만든 내 그림자가 진짜가 되어, 돌면서 스친 것을 한 번씩 벤다
    const w = p.sweep, all = mine(s, ls).filter((q) => q.light.id === w.id); w.t -= dt; for (const f of [...s.foes]) { if (f.state === "born" || f.hp <= 0 || w.got.has(f.id) || !touching(s, f, all).length) continue; w.got.add(f.id); const x = wound(s, f, all), m = f.type === "mirror" && !f.broke ? .3 : 1; if (f.atk && f.type !== "boss" && f.type !== "gloom") { f.atk = null; f.state = "move"; } if (f.type !== "boss") f.stun = Math.max(f.stun, .5); hurt(s, f, x.n * ROLL.power * m, say, { why: "cut", sweep: true, tip: x.tip, n: 1 }); if (f.hp > 0 && has(s, "ink")) blot(s, f, 1, say); if (w.got.size === 3) say("sweep", { x: p.x, y: p.y }); }
    if (w.t <= 0) p.sweep = null;
  }
  if (p.buf.cut > 0 && p.rest <= 0 && !p.cut) { p.buf.cut = 0; p.cut = { t: 0, hit: {}, got: new Set(), dead: 0, bonus: p.back > 0 }; p.rest = CUT.wait * (has(s, "brush") ? .7 : 1); s.cuts++; if (p.pin > 0) { p.pin = 0; say("free"); } say("cut", { n: mine(s, ls).length }); }
  if (p.cut) {
    const c = p.cut, live = CUT.live * (has(s, "long") ? 2 : 1); c.t += dt; c.on = c.t >= CUT.wind && c.t < CUT.wind + live;
    if (c.on) {
      const all = mine(s, ls);
      for (const f of [...s.foes]) {
        if (f.state === "born" || f.hp <= 0) continue; const on = touching(s, f, all), key = (q) => q.from + ":" + q.light.id, seen = c.hit[f.id] ??= new Set(), fresh = on.filter((q) => !seen.has(key(q))); if (!fresh.length) continue;
        const w = wound(s, f, all, on), part = fresh.reduce((a, q) => a + q.dense, 0) / on.reduce((a, q) => a + q.dense, 0); fresh.forEach((q) => seen.add(key(q))); const guard = f.type === "mirror" && !f.broke && on.length < 2;
        const stop = f.atk && f.atk.t <= PARRY && f.atk.t > 0 && f.atk.kind !== "glare" && !c.got.has("p" + f.id); let n2 = w.n * part;
        if (stop) { c.got.add("p" + f.id); n2 *= 1.6; s.parries++; f.atk = null; f.state = "move"; f.wait = 1.2; if (f.type !== "boss") f.stun = 1.1; p.ready = full; p.back = has(s, "back") ? 1.6 : 0; if (has(s, "slow")) s.hush = 1.6; say("parry", { x: mark(f).x, y: mark(f).y, id: f.id }); }
        if (guard && !stop) { n2 *= .3; if (!c.got.has(f.id)) { f.crack = (f.crack ?? 0) + 1; if (f.crack < 3) say("glint", { x: f.x, y: f.y, id: f.id, n: f.crack }); else { f.broke = true; f.atk = null; f.state = "move"; f.stun = 1.4; f.wait = 3; say("crack", { x: f.x, y: f.y, id: f.id }); } } } c.got.add(f.id); const far = fresh[0].light, d = dist(f, far) || 1; const w2 = (has(s, "pull") ? -3.4 : 2.2) * FOES[f.type].light, o = has(s, "pull") ? p : far, e = has(s, "pull") ? dist(f, p) || 1 : d; if (!has(s, "pull") || e > 1.6) { f.vx += (f.x - o.x) / e * w2; f.vy += (f.y - o.y) / e * w2; }
        hurt(s, f, n2, say, { why: "cut", tip: w.tip, n: on.length }); if (has(s, "cross") && on.length > 1 && !c.got.has("x" + f.id)) { c.got.add("x" + f.id); say("cross", { x: f.x, y: f.y, R: 1.9 }); for (const o of [...s.foes]) if (o !== f && o.hp > 0 && o.state !== "born" && dist(o, f) < 1.9 + o.r) hurt(s, o, 16, say, { why: "ink" }); } if (f.hp > 0 && has(s, "ink")) blot(s, f, 1, say); if (w.tip && has(s, "needle")) c.again = true; if (f.hp <= 0) c.dead++;
      }
      if (c.dead >= 3 && has(s, "moon") && !s.sip && s.hp < s.max) { s.sip = true; s.hp++; say("heal"); }
    }
    if (c.t >= CUT.wind + live) { if (c.again) p.rest = Math.min(p.rest, .06); if (c.bonus) p.back = 0; s.best = Math.max(s.best, c.dead); for (const m of missed(s, c.got, ls)) say("miss", m); p.cut = null; for (const g of [...s.ghosts]) if (g.t <= 2.7) gone(s, g, say); }
  }
  if (has(s, "orbit") && (s.orbitT = (s.orbitT ?? 0) - dt) <= 0) { const fly = ls.find((l) => l.id === "fly"), f = s.foes.find((q) => q.state !== "born" && dist(q, fly) < q.r + .5); if (f) { s.orbitT = .6; blot(s, f, 1, say); } }

  // 4. 적
  const slow = s.hush > 0 ? .4 : 1;
  for (const f of [...s.foes]) if (f.hp > 0) think(s, f, dt * slow, say, ls);
  for (const f of s.foes) { f.x += f.vx * dt; f.y += f.vy * dt; const k = Math.exp(-dt * 7); f.vx *= k; f.vy *= k; for (const o of s.foes) if (o.id > f.id) { const d = dist(f, o), m = (f.r + o.r) * (f.type === "boss" || o.type === "boss" ? 1 : 1.45); if (d < m && d > .001) { const q = (m - d) / 2 / d; f.x += (f.x - o.x) * q; f.y += (f.y - o.y) * q; o.x -= (f.x - o.x) * q; o.y -= (f.y - o.y) * q; } } slide(s, f, f.r * .8); if (f.lamp) { f.lamp.x = f.x + (f.lamp.ox ?? 0); f.lamp.y = f.y; } }
  for (const a of [...s.shots]) if ((a.t -= dt * slow) <= 0) { s.shots.splice(s.shots.indexOf(a), 1); strike(s, a, say, ls); }
  s.foes = s.foes.filter((f) => f.hp > 0);

  // 5. 물결과 끝
  if (s.hp <= 0 && has(s, "again") && !s.spent) { s.spent = true; s.hp = 2; p.safe = 2.2; for (const f of s.foes) if (f.type !== "boss") { f.stun = Math.max(f.stun, 1.4); f.atk = null; } s.shots = []; say("again"); }
  if (s.hp <= 0) { s.hp = 0; s.over = true; s.phase = "over"; say("over"); return log; }
  if (!s.foes.length && !s.lesson && (s.gap -= dt) <= 0) {
    if (s.wave < s.waves.length) { for (const t of s.waves[s.wave++]) { const [x, y] = place(s, t); s.foes.push(foe(s, t, x, y)); } s.gap = .7; say("wave", { n: s.wave }); }
    else clear(s, say);
  }
  return log;
}
/** 남은 그림자가 사라진다 */
function gone(s, g, say) { s.ghosts.splice(s.ghosts.indexOf(g), 1); if (!has(s, "rain")) return; say("burst", { x: g.x, y: g.y, R: 2.1 }); for (const f of [...s.foes]) if (f.state !== "born" && f.hp > 0 && dist(f, g) < 2.1 + f.r) { hurt(s, f, 18, say, { why: "ink" }); blot(s, f, 1, say); } }
function place(s, t) { // 나에게서 떨어진 빈자리
  if (t === "boss") return [0, -2.4]; let best = null, far = -1;
  for (let i = 0; i < 12; i++) { const x = (s.rnd() * 2 - 1) * (HX - 1), y = (s.rnd() * 2 - 1) * (HY - 1), d = Math.min(dist({ x, y }, s.p) - 3.4, ...s.foes.map((f) => dist(f, { x, y }) - 1.2), ...[...s.pillars, ...s.lamps].map((o) => dist(o, { x, y }) - o.r - .8)); if (d > 0) return [x, y]; if (d > far || !best) { far = d; best = [x, y]; } }
  return best;
}
function clear(s, say) {
  s.score += 100 * s.depth + s.hp * 20; s.shots = [];
  if (s.depth >= ROOMS) { s.over = s.won = true; s.phase = "won"; s.score += 1000 * s.level; say("won"); return; }
  s.phase = "pick"; s.offer = deal(s); say("clear");
}
/** 셋 중 하나. 가진 것과 짝이 되는 손질이 먼저 나온다 */
export function deal(s) {
  const open = Object.keys(RELICS).filter((r) => !has(s, r) && !RELICS[r].filler && (RELICS[r].need ?? []).every((n) => has(s, n))), out = [], take = (list) => { const l = list.filter((r) => !out.includes(r)); if (l.length) out.push(l[Math.floor(s.rnd() * l.length)]); };
  const rare = open.filter((r) => RELICS[r].rare); if (rare.length && (isElite(s.depth) || TRAITS[s.trait].gift === "pair" || s.rnd() < .55)) take(rare);
  const tags = new Set(s.relics.map((r) => RELICS[r].tag)), kin = open.filter((r) => !RELICS[r].rare && tags.has(RELICS[r].tag)); if (kin.length && s.rnd() < .7) take(kin);
  const n = TRAITS[s.trait].gift === "four" ? 4 : 3; while (out.length < n && out.length < open.length) take(open); if (s.hp <= s.max - 2 && !out.includes("life")) out[n - 1] = "heal"; while (out.length < n) out.push("heal"); return out;
}
/** 손질을 고르고 다음 방으로 간다 */
export function choose(s, i) {
  const r = s.offer[i]; if (r === "heal") s.hp = Math.min(s.max, s.hp + 2); else { s.relics = [...s.relics, r]; if (r === "life") { s.max++; s.hp = Math.min(s.max, s.hp + 1); } }
  s.hp = Math.min(s.max, s.hp + 1); // 방을 넘기면 숨을 돌린다
  if (TRAITS[s.trait].gift === "sip") s.hp = Math.min(s.max, s.hp + 1);
  s.body = bodyOf(s.hat, s.relics); s.trait = "calm"; if (!forks(s.depth + 1)) return enter(s);
  const list = Object.keys(TRAITS), a = list.splice(Math.floor(s.rnd() * list.length), 1)[0], b = list[Math.floor(s.rnd() * list.length)]; s.doors = [a, b]; s.phase = "door";
}
/** 문 하나로 들어간다 */
export function pass(s, i) { s.trait = s.doors[i]; s.doors = null; enter(s); }

// ---------- 불, 상처, 먹 ----------
export const nearLamp = (s) => { let best = null, d = LAMP_REACH; for (const l of s.lamps) { const q = dist(l, s.p) - l.r; if (q < d) { d = q; best = l; } } return best; };
/** 부싯돌. 가까운 적의 반대쪽 머리 위에 불씨를 띄워, 그 적 쪽으로 짧은 그림자를 만든다 */
export function flintSpot(s) {
  const p = s.p, f = s.foes.filter((q) => q.state !== "born" && dist(q, p) < 5).sort((a, b) => dist(a, p) - dist(b, p))[0], a = f ? Math.atan2(p.y - f.y, p.x - f.x) : Math.atan2(-p.fy, -p.fx); let spot = null;
  for (const e of [0, .5, -.5, 1, -1, 1.6, -1.6]) { const x = p.x + Math.cos(a + e) * FLINT.far, y = p.y + Math.sin(a + e) * FLINT.far; spot ??= { x, y }; if (!blocked({ x, y }, p.x, p.y, s.pillars)) return { x, y }; } return spot;
}
function strikeFlint(s, say) { s.p.buf.lamp = 0; const q = flintSpot(s); s.flint = { ...q, t: FLINT.live }; s.flintWait = FLINT.wait; say("flint", q); if (has(s, "tinder")) jostle(s, 2.6, 1.2, 20, say); }
/** 두 점을 잇는 길에서 얼마나 떨어졌는가 */
export const ridden = (o, x0, y0, x1, y1) => { const dx = x1 - x0, dy = y1 - y0, k = Math.max(0, Math.min(1, ((o.x - x0) * dx + (o.y - y0) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(x0 + dx * k - o.x, y0 + dy * k - o.y); };
/** 내 둘레의 적을 밀치고 멈칫하게 한다 */
function jostle(s, r, stun, n, say) { const p = s.p; for (const f of [...s.foes]) { const d = dist(mark(f), p); if (f.state === "born" || f.hp <= 0 || d > r + f.r) continue; const heavy = f.type === "boss" || f.type === "gloom"; if (!heavy) { f.stun = Math.max(f.stun, stun); f.atk = null; f.state = "move"; } const e = dist(f, p) || 1, k = 6 * FOES[f.type].light; f.vx += (f.x - p.x) / e * k; f.vy += (f.y - p.y) / e * k; hurt(s, f, n, say, { why: "spark" }); } }
/** 그 불에 손을 대면 일어날 일 */
export const touch = (s, l) => !l.lit ? "켜기" : l.type === "low" && (!has(s, "night") || has(s, "kick")) ? "차기" : "끄기";
export function flip(s, l, say) {
  l.lit = !l.lit; if (l.lit && has(s, "wick")) l.fresh = 5; say(l.lit ? "light" : "dark", { x: l.x, y: l.y, id: l.id });
  const lit = s.foes.filter((f) => f.state !== "born" && glow(l, f.x, f.y) > .02 && !blocked(l, f.x, f.y, s.pillars));
  if (l.lit) { if (has(s, "blaze")) for (const f of lit) if (f.ink) burst(s, f, say); if (has(s, "spark")) for (const f of s.foes) if (f.state !== "born" && dist(f, l) < 2.8) { hurt(s, f, 24, say, { why: "spark" }); f.stun = Math.max(f.stun, .8); if (f.type !== "boss") f.atk = null; } }
  else if (has(s, "chill")) for (const f of lit) { f.stun = Math.max(f.stun, f.type === "boss" ? .5 : 1.5); if (f.type !== "boss") f.atk = null; say("chill", { id: f.id, x: f.x, y: f.y }); }
}
/** 이 방향으로 차면 도는 그림자와 구르는 등이 몇을 스치는가 */
export function rolled(s, l, a, curl) {
  const o = { ...l, vx: Math.cos(a) * ROLL.v, vy: Math.sin(a) * ROLL.v }, got = new Set(), dt = .05, foes = s.foes.filter((f) => f.state !== "born"); let v = ROLL.v, t = 0;
  while (v > .2 && t < ROLL.live) { a += curl * dt; v -= ROLL.drag * dt; t += dt; o.x += Math.cos(a) * v * dt; o.y += Math.sin(a) * v * dt; slide(s, o, l.r); if (blocked(o, s.p.x, s.p.y, s.pillars)) continue; const q = { light: o, discs: cast(s.body, s.p.x, s.p.y, o) }; for (const f of foes) if (!got.has(f) && covers(q, mark(f).x, mark(f).y, f.r, s.pillars)) got.add(f); } return got.size;
}
/** 찰 방향. 서서 차면 곧장, 걷다 차면 걷던 쪽으로 구르되 옆으로 80도까지만 틀고, 적을 더 많이 스치는 쪽으로 12도까지 거든다 */
export function aim(s, l, help = ROLL.help) {
  const p = s.p, wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x)), out = Math.atan2(l.y - p.y, l.x - p.x), side = Math.hypot(p.vx, p.vy) < 1 ? 0 : Math.max(-1.4, Math.min(1.4, wrap(Math.atan2(p.fy, p.fx) - out))), base = out + side; let best = null; const steps = help > .5 ? 12 : 2, list = [0]; for (let i = 1; i <= steps; i++) list.push(i / steps, -i / steps);
  for (const k of list) for (const c of [side < 0 ? -1 : 1, side < 0 ? 1 : -1]) { const a = base + k * help, n = rolled(s, l, a, c * ROLL.curl) - Math.abs(k) * .05; if (!best || n > best.n + .001) best = { a, curl: c * ROLL.curl, n }; } return best;
}
export function push(s, l, say, help) { const q = aim(s, l, help); l.vx = Math.cos(q.a) * ROLL.v; l.vy = Math.sin(q.a) * ROLL.v; l.curl = q.curl; l.hit = []; s.p.sweep = { id: l.id, t: ROLL.live, got: new Set() }; say("kick", { n: Math.ceil(q.n),  x: l.x, y: l.y, id: l.id }); }
export function hurt(s, f, n, say, more = {}) {
  if (f.hp <= 0 || f.type === "gloom" && (more.why === "kick" || more.why === "spark")) return; const at = mark(f); n = Math.max(1, Math.round(n * (f.guard ?? 1))); f.hp -= n; f.flash = 1; say("hit", { id: f.id, x: at.x, y: at.y, amount: n, ...more }); if (f.hp > 0) return;
  s.kills++; s.score += FOES[f.type].score * (f.big ? 3 : 1); say("die", { id: f.id, x: at.x, y: at.y, type: f.type, big: f.big });
  if (f.lamp && f.type === "bearer" && s.lamps.length < 4) { const l = lamp(s, "low", f.x, f.y, true); slide(s, l, l.r); s.lamps.push(l); say("drop", { x: l.x, y: l.y }); } // 들고 있던 등이 바닥에 남는다
  if (f.type === "boss") for (const o of s.foes) if (o !== f && o.hp > 0) { o.hp = 0; say("die", { id: o.id, x: o.x, y: o.y, type: o.type }); }
}
export function blot(s, f, n, say) { if (f.hp <= 0) return; f.ink += n; say("blot", { id: f.id, x: mark(f).x, y: mark(f).y, n: f.ink }); if (f.ink >= 4) burst(s, f, say); }
/** 먹이 터진다. 옆으로 옮겨 묻어 줄줄이 터지지만, 한 번 이어지는 동안 같은 적은 한 번만 터진다 */
export function burst(s, f, say) {
  const wide = has(s, "spread"), R = wide ? 2.7 : 1.9, done = new Set(), line = [f];
  while (line.length) {
    const q = line.shift(), k = q.ink, o1 = mark(q); if (!k || q.hp <= 0 || done.has(q)) continue; done.add(q); q.ink = 0; say("burst", { x: o1.x, y: o1.y, R }); const near = s.foes.filter((o) => o !== q && o.hp > 0 && o.state !== "born" && dist(mark(o), o1) < R + o.r);
    hurt(s, q, 12 + k * 8, say, { why: "ink" });
    for (const o of near) { hurt(s, o, 8 + k * 5, say, { why: "ink" }); if (o.hp <= 0 || done.has(o)) continue; o.ink += wide ? 2 : 1; say("blot", { id: o.id, x: mark(o).x, y: mark(o).y, n: o.ink }); if (o.ink >= 4) line.push(o); }
  }
}
/** 내가 맞는다. 피하는 동안이면 스쳐 지나간다 */
export function wounded(s, by, say) {
  const p = s.p; if (p.safe > 0) { say("dodge"); return; } p.safe = 1.1; if (s.charm) { s.charm = false; say("charm"); return; }
  s.hp--; s.hurtBy = by; say("hurt", { x: p.x, y: p.y, by });
}
