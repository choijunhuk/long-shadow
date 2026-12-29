// 긴 그림자: 규칙만 담은 파일. 화면도 소리도 모른다.
// 나는 직접 때리지 못한다. 불이 바닥에 드리운 내 그림자가 잠깐 진짜가 되어, 덮은 것을 모두 벤다.
import { shades, covers, glow, blocked, depthOf } from "./shade.js";
import { HATS, RELICS, bodyOf } from "./relics.js";
import { HX, HY, ROOMS, LEVELS, LAMPS, plan, isElite } from "./rooms.js";
import { FOES, think, strike } from "./foes.js";
export { HX, HY, ROOMS, LEVELS };

export function random(seed) { // 같은 씨앗이면 같은 판
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const POWER = 40, SPEED = 4.7, DASH = { t: .17, v: 15.5, safe: .27, wait: .85 }, CUT = { wind: .06, live: .15, wait: .46 }, PARRY = .36, LAMP_REACH = 1.45;
export const has = (s, r) => s.relics.includes(r);
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// ---------- 판과 방 ----------
export function create(seed, { level = 1, hat = "gat" } = {}) {
  const s = { rnd: random(seed), level, hat, depth: 0, relics: [], hp: HATS[hat].hp, max: HATS[hat].hp, score: 0, kills: 0, cuts: 0, parries: 0, best: 0, t: 0, id: 1, phase: "fight", over: false, won: false, hurtBy: "" };
  s.body = bodyOf(hat, s.relics); enter(s); return s;
}
function enter(s) {
  s.depth++; const p = plan(s.depth, s.level, s.rnd); s.waves = p.waves; s.wave = 0; s.phase = "fight"; s.offer = null; s.clock = 0; s.gap = .9; s.sip = false; s.charm = has(s, "charm"); s.hush = 0;
  s.pillars = p.pillars.map(([x, y, r]) => ({ x, y, r })); s.lamps = p.lamps.map(([type, x, y, lit]) => lamp(s, type, x, y, !!lit)); if (has(s, "kick") && s.lamps.length < 4) s.lamps.push(lamp(s, "low", -1.8, 3.4, false));
  s.foes = []; s.shots = []; s.ghosts = []; s.burst = [];
  s.p = { x: 0, y: s.depth >= ROOMS ? 4 : 3.2, r: .3, vx: 0, vy: 0, fx: 0, fy: -1, dash: 0, dx: 0, dy: 0, ready: has(s, "step") ? 2 : 1, wait: 0, safe: 1, cut: null, rest: 0, fresh: 0, pin: 0, back: 0, buf: {} };
}
const lamp = (s, type, x, y, lit) => ({ id: s.id++, type, x, y, lit, vx: 0, vy: 0, ...LAMPS[type], ...(has(s, "oil") ? { R: LAMPS[type].R * 1.22 } : {}) });
export function foe(s, type, x, y) {
  const big = type.startsWith("BIG"), t = big ? type.slice(3) : type, d = FOES[t], k = 1 + (s.level - 1) * .15 + (t === "boss" ? 0 : (s.depth - 1) * .3), size = big ? 1.4 : 1, hp = Math.round(d.hp * k * (big ? 2.6 : 1));
  return { id: s.id++, type: t, big, x, y, hp, max: hp, r: d.r * size, body: d.body.map(([z, r]) => [z * size, r * size]), state: "born", t: .9, atk: null, wait: .6 + s.rnd() * 1.4, ink: 0, stun: 0, vx: 0, vy: 0, face: 0, spin: s.rnd() < .5 ? 1 : -1, seen: 1 };
}

/** 지금 바닥을 비추는 모든 불. 많아야 여섯이다 */
export function lights(s) {
  const out = s.lamps.filter((l) => l.lit); for (const f of s.foes) if (f.lamp && f.state !== "born") out.push(f.lamp);
  if (has(s, "fly")) { const b = has(s, "orbit"), a = s.t * 1.5; out.push({ id: "fly", type: "fly", x: s.p.x + Math.cos(a) * 1.7, y: s.p.y + Math.sin(a) * 1.7, z: 2.3, R: b ? 6.5 : 5, power: b ? .75 : .5 }); }
  return out;
}
/** 내 그림자와 남은 그림자들. from은 누구의 것인지 */
export function mine(s, ls = lights(s)) {
  const out = shades(s.body, s.p.x, s.p.y, ls, s.pillars).map((q) => ({ ...q, from: 0 })); s.ghosts.forEach((g) => out.push(...shades(s.body, g.x, g.y, ls, s.pillars).map((q) => ({ ...q, from: g.id })))); return out;
}
/** 이 그림자들로 베면 그 적이 얼마나 다치는가. 화면의 예고와 봇도 이 값을 쓴다 */
export function wound(s, f, all, list = all) {
  const near = has(s, "close") && s.lamps.some((l) => l.lit && dist(l, s.p) < 2.3) ? 1.5 : 1, many = has(s, "many") ? 1 + .2 * Math.max(0, all.length - 1) : 1, head = HATS[s.hat].head; let sum = 0, tip = false;
  for (const q of list) { const end = has(s, "tip") && depthOf(q.discs, f.x, f.y, head + 1) <= f.r; tip ||= depthOf(q.discs, f.x, f.y, head + 1) <= f.r; sum += q.dense * (end ? 1.7 : 1); }
  let k = POWER * near * many; if (has(s, "dark")) k *= 1.25; if (list.length > 1 && has(s, "twice")) k *= 1.6; if (s.p.fresh > 0 && has(s, "slide")) k *= 1.6; if (s.p.back > 0) k *= 2; if (has(s, "soak")) k *= 1 + f.ink * .1;
  return { n: sum * k, tip };
}
export const touching = (s, f, all) => all.filter((q) => covers(q, f.x, f.y, f.r, s.pillars));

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
      if (has(s, "after")) { const two = has(s, "parade"); s.ghosts.push({ id: s.id++, x: p.x, y: p.y, t: two ? 4 : 1.6 }); if (s.ghosts.length > (two ? 2 : 1)) s.ghosts.shift(); }
    }
  }
  if (p.dash > 0) { p.dash -= dt; p.x += p.dx * DASH.v * dt; p.y += p.dy * DASH.v * dt; p.vx = p.dx * DASH.v; p.vy = p.dy * DASH.v; if (has(s, "trail")) for (const f of s.foes) if (dist(f, p) < f.r + .7 && !p.brushed.includes(f.id)) { p.brushed.push(f.id); blot(s, f, 2, say); } }
  else { const v = SPEED * (p.pin > 0 ? .4 : 1) * (p.cut ? .8 : 1), a = Math.min(1, dt * 16); p.vx += (mx * v - p.vx) * a; p.vy += (my * v - p.vy) * a; p.x += p.vx * dt; p.y += p.vy * dt; }
  slide(s, p, p.r); p.pin = Math.max(0, p.pin - dt); for (const g of s.ghosts) g.t -= dt; s.ghosts = s.ghosts.filter((g) => g.t > 0 || p.cut);

  // 2. 불
  if (p.buf.lamp > 0) { const l = nearLamp(s); if (l) { p.buf.lamp = 0; if (l.type === "low" && l.lit) push(s, l, say); else flip(s, l, say); } }
  for (const l of s.lamps) if (l.vx || l.vy) {
    l.x += l.vx * dt; l.y += l.vy * dt; const v = Math.hypot(l.vx, l.vy), k = Math.max(0, v - 9 * dt) / v; l.vx *= k; l.vy *= k; const bx = l.x, by = l.y; slide(s, l, l.r); if (Math.abs(bx - l.x) + Math.abs(by - l.y) > .001) { l.vx *= -.3; l.vy *= -.3; }
    if (has(s, "kick") && v > 2) for (const f of s.foes) if (f.state !== "born" && dist(f, l) < f.r + .45 && !l.hit.includes(f.id)) { l.hit.push(f.id); hurt(s, f, 34, say, { why: "kick" }); f.vx += l.vx * .8; f.vy += l.vy * .8; f.stun = Math.max(f.stun, .7); }
  }

  // 3. 베기
  const ls = lights(s);
  if (p.buf.cut > 0 && p.rest <= 0 && !p.cut) { p.buf.cut = 0; p.cut = { t: 0, hit: {}, got: new Set(), dead: 0, bonus: p.back > 0 }; p.rest = CUT.wait * (has(s, "brush") ? .7 : 1); s.cuts++; if (p.pin > 0) { p.pin = 0; say("free"); } say("cut", { n: mine(s, ls).length }); }
  if (p.cut) {
    const c = p.cut, live = CUT.live * (has(s, "long") ? 2 : 1); c.t += dt; c.on = c.t >= CUT.wind && c.t < CUT.wind + live;
    if (c.on) {
      const all = mine(s, ls);
      for (const f of [...s.foes]) {
        if (f.state === "born" || f.hp <= 0) continue; const on = touching(s, f, all), key = (q) => q.from + ":" + q.light.id, seen = c.hit[f.id] ??= new Set(), fresh = on.filter((q) => !seen.has(key(q))); if (!fresh.length) continue;
        const w = wound(s, f, all, on), part = fresh.reduce((a, q) => a + q.dense, 0) / on.reduce((a, q) => a + q.dense, 0); fresh.forEach((q) => seen.add(key(q)));
        const stop = f.atk && f.atk.t <= PARRY && f.atk.t > 0 && f.atk.kind !== "glare" && !c.got.has("p" + f.id); let n2 = w.n * part;
        if (stop) { c.got.add("p" + f.id); n2 *= 1.6; s.parries++; f.atk = null; f.state = "move"; f.wait = 1.2; if (f.type !== "boss") f.stun = 1.1; p.ready = full; p.back = has(s, "back") ? 1.6 : 0; if (has(s, "slow")) s.hush = 1.6; say("parry", { x: f.x, y: f.y, id: f.id }); }
        c.got.add(f.id); const far = fresh[0].light, d = dist(f, far) || 1; f.vx += (f.x - far.x) / d * 2.2 * FOES[f.type].light; f.vy += (f.y - far.y) / d * 2.2 * FOES[f.type].light;
        hurt(s, f, n2, say, { why: "cut", tip: w.tip, n: on.length }); if (f.hp > 0 && has(s, "ink")) blot(s, f, 1, say); if (w.tip && has(s, "needle")) c.again = true; if (f.hp <= 0) c.dead++;
      }
      if (c.dead >= 3 && has(s, "moon") && !s.sip && s.hp < s.max) { s.sip = true; s.hp++; say("heal"); }
    }
    if (c.t >= CUT.wind + live) { if (c.again) p.rest = Math.min(p.rest, .06); if (c.bonus) p.back = 0; s.best = Math.max(s.best, c.dead); p.cut = null; s.ghosts = s.ghosts.filter((g) => g.t > 1.7); }
  }
  if (has(s, "orbit") && (s.orbitT = (s.orbitT ?? 0) - dt) <= 0) { const fly = ls.find((l) => l.id === "fly"), f = s.foes.find((q) => q.state !== "born" && dist(q, fly) < q.r + .5); if (f) { s.orbitT = .6; blot(s, f, 1, say); } }

  // 4. 적
  const slow = s.hush > 0 ? .4 : 1;
  for (const f of [...s.foes]) if (f.hp > 0) think(s, f, dt * slow, say, ls);
  for (const f of s.foes) { f.x += f.vx * dt; f.y += f.vy * dt; const k = Math.exp(-dt * 7); f.vx *= k; f.vy *= k; for (const o of s.foes) if (o.id > f.id) { const d = dist(f, o), m = (f.r + o.r) * (f.type === "boss" || o.type === "boss" ? 1 : 1.45); if (d < m && d > .001) { const q = (m - d) / 2 / d; f.x += (f.x - o.x) * q; f.y += (f.y - o.y) * q; o.x -= (f.x - o.x) * q; o.y -= (f.y - o.y) * q; } } slide(s, f, f.r * .8); if (f.lamp) { f.lamp.x = f.x + (f.lamp.ox ?? 0); f.lamp.y = f.y; } }
  for (const a of [...s.shots]) if ((a.t -= dt * slow) <= 0) { s.shots.splice(s.shots.indexOf(a), 1); strike(s, a, say, ls); }
  s.foes = s.foes.filter((f) => f.hp > 0);

  // 5. 물결과 끝
  if (s.hp <= 0) { s.hp = 0; s.over = true; s.phase = "over"; say("over"); return log; }
  if (!s.foes.length && !s.lesson && (s.gap -= dt) <= 0) {
    if (s.wave < s.waves.length) { for (const t of s.waves[s.wave++]) { const [x, y] = place(s, t); s.foes.push(foe(s, t, x, y)); } s.gap = .7; say("wave", { n: s.wave }); }
    else clear(s, say);
  }
  return log;
}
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
  const rare = open.filter((r) => RELICS[r].rare); if (rare.length && (isElite(s.depth) || s.rnd() < .55)) take(rare);
  const tags = new Set(s.relics.map((r) => RELICS[r].tag)), kin = open.filter((r) => !RELICS[r].rare && tags.has(RELICS[r].tag)); if (kin.length && s.rnd() < .7) take(kin);
  while (out.length < 3 && out.length < open.length) take(open); if (s.hp <= s.max - 2 && !out.includes("life")) out[2] = "heal"; while (out.length < 3) out.push("heal"); return out;
}
/** 손질을 고르고 다음 방으로 간다 */
export function choose(s, i) {
  const r = s.offer[i]; if (r === "heal") s.hp = Math.min(s.max, s.hp + 2); else { s.relics = [...s.relics, r]; if (r === "life") { s.max++; s.hp = Math.min(s.max, s.hp + 1); } }
  s.hp = Math.min(s.max, s.hp + 1); // 방을 넘기면 숨을 돌린다
  s.body = bodyOf(s.hat, s.relics); enter(s);
}

// ---------- 불, 상처, 먹 ----------
export const nearLamp = (s) => { let best = null, d = LAMP_REACH; for (const l of s.lamps) { const q = dist(l, s.p) - l.r; if (q < d) { d = q; best = l; } } return best; };
export function flip(s, l, say) {
  l.lit = !l.lit; say(l.lit ? "light" : "dark", { x: l.x, y: l.y, id: l.id });
  const lit = s.foes.filter((f) => f.state !== "born" && glow(l, f.x, f.y) > .02 && !blocked(l, f.x, f.y, s.pillars));
  if (l.lit) { if (has(s, "blaze")) for (const f of lit) if (f.ink) burst(s, f, say); if (has(s, "spark")) for (const f of s.foes) if (f.state !== "born" && dist(f, l) < 2.8) { hurt(s, f, 24, say, { why: "spark" }); f.stun = Math.max(f.stun, .8); if (f.type !== "boss") f.atk = null; } }
  else if (has(s, "chill")) for (const f of lit) { f.stun = Math.max(f.stun, f.type === "boss" ? .5 : 1.5); if (f.type !== "boss") f.atk = null; say("chill", { id: f.id, x: f.x, y: f.y }); }
}
function push(s, l, say) { const d = dist(l, s.p) || 1; l.vx = (l.x - s.p.x) / d * 8; l.vy = (l.y - s.p.y) / d * 8; l.hit = []; say("kick", { x: l.x, y: l.y, id: l.id }); }
export function hurt(s, f, n, say, more = {}) {
  if (f.hp <= 0) return; n = Math.max(1, Math.round(n * (f.guard ?? 1))); f.hp -= n; f.flash = 1; say("hit", { id: f.id, x: f.x, y: f.y, amount: n, ...more }); if (f.hp > 0) return;
  s.kills++; s.score += FOES[f.type].score * (f.big ? 3 : 1); say("die", { id: f.id, x: f.x, y: f.y, type: f.type, big: f.big });
  if (f.lamp && f.type === "bearer" && s.lamps.length < 4) { const l = lamp(s, "low", f.x, f.y, true); slide(s, l, l.r); s.lamps.push(l); say("drop", { x: l.x, y: l.y }); } // 들고 있던 등이 바닥에 남는다
  if (f.type === "boss") for (const o of s.foes) if (o !== f && o.hp > 0) { o.hp = 0; say("die", { id: o.id, x: o.x, y: o.y, type: o.type }); }
}
export function blot(s, f, n, say) { if (f.hp <= 0) return; f.ink += n; say("blot", { id: f.id, x: f.x, y: f.y, n: f.ink }); if (f.ink >= 4) burst(s, f, say); }
/** 먹이 터진다. 옆으로 옮겨 묻어 줄줄이 터질 수 있다 */
export function burst(s, f, say) {
  const k = f.ink; if (!k) return; f.ink = 0; const wide = has(s, "spread"), R = wide ? 2.7 : 1.9; say("burst", { x: f.x, y: f.y, R }); const near = s.foes.filter((o) => o !== f && o.hp > 0 && o.state !== "born" && dist(o, f) < R + o.r);
  hurt(s, f, 12 + k * 8, say, { why: "ink" }); for (const o of near) { hurt(s, o, 8 + k * 5, say, { why: "ink" }); if (o.hp > 0) blot(s, o, wide ? 2 : 1, say); }
}
/** 내가 맞는다. 피하는 동안이면 스쳐 지나간다 */
export function wounded(s, by, say) {
  const p = s.p; if (p.safe > 0) { say("dodge"); return; } p.safe = 1.1; if (s.charm) { s.charm = false; say("charm"); return; }
  s.hp--; s.hurtBy = by; say("hurt", { x: p.x, y: p.y, by });
}
