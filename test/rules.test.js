import test from "node:test";
import assert from "node:assert/strict";
import * as R from "../src/rules.js";
import { cast, hull, depthOf, shades, covers, glow, blocked, CUT, REACH } from "../src/shade.js";
import { HATS, RELICS, bodyOf } from "../src/relics.js";
import { FOES, hits, dangers, strike } from "../src/foes.js";
import { LAMPS, plan } from "../src/rooms.js";
import { play, pilot, median, SKILL } from "./bots.js";

const still = { x: 0, y: 0 }, DT = 1 / 60;
/** 손으로 짠 장면. 새 적이 오지 않는다 */
function scene({ me = [0, 0], lamps = [["stone", 0, -2, 1]], pillars = [], foes = [], relics = [], hat = "gat", ...more } = {}) {
  const s = R.create(5, { hat }); Object.assign(s, { lesson: true, relics, body: bodyOf(hat, relics), pillars, ...more }); s.lamps = lamps.map(([type, x, y, lit], i) => ({ id: 900 + i, type, x, y, lit: !!lit, vx: 0, vy: 0, ...LAMPS[type] })); Object.assign(s.p, { x: me[0], y: me[1], safe: 0 });
  s.foes = foes.map(([type, x, y, o]) => Object.assign(R.foe(s, type, x, y), { state: "move", wait: 99, stun: 99 }, o)); return s;
}
/** 고르기와 문을 지나 다음 방으로 */
const onward = (s, i) => { if (s.phase === "pick") R.choose(s, i); if (s.phase === "door") R.pass(s, i % 2); };
const run = (s, sec, inp = still) => { const log = []; for (let t = 0; t < sec - 1e-9; t += DT) log.push(...R.tick(s, t === 0 ? inp : { ...still, x: inp.x, y: inp.y }, DT)); return log; };
const cut = { x: 0, y: 0, cut: true }, damage = (log) => log.filter((l) => l.t === "hit").reduce((n, l) => n + l.amount, 0);

// ---------- 그림자의 기하 ----------
/** 바닥의 한 점에서 불까지 이은 선이 회전체에 걸리는지 잘게 나누어 직접 본다. 불보다 높은 곳은 셈에 넣지 않는다 */
function shadowed(body, x, y, L, px, py) {
  const top = Math.min(L.z - CUT, body[body.length - 1][0]);
  for (let i = 0; i <= 1600; i++) { const z = top * i / 1600, k = z / L.z, qx = px + (L.x - px) * k, qy = py + (L.y - py) * k; let r = 0; for (let j = 1; j < body.length; j++) { const [z0, r0] = body[j - 1], [z1, r1] = body[j]; if (z >= z0 && z <= z1) r = Math.max(r, z1 > z0 ? r0 + (r1 - r0) * (z - z0) / (z1 - z0) : Math.max(r0, r1)); } if ((qx - x) ** 2 + (qy - y) ** 2 < r * r) return true; }
  return false;
}
test("셈으로 구한 그림자는 빛을 하나하나 쏘아 본 진짜 그림자와 같다", () => {
  const rnd = R.random(3); let n = 0, inside = 0;
  for (const body of [HATS.gat.body, HATS.sat.body, HATS.cone.body, bodyOf("gat", ["tall", "wide"]), ...Object.values(FOES).map((f) => f.body)]) for (const type of Object.keys(LAMPS)) for (let i = 0; i < 60; i++) {
    const L = { x: 0, y: 0, ...LAMPS[type] }, a = rnd() * 6.283, d = .5 + rnd() * 4, x = Math.cos(a) * d, y = Math.sin(a) * d, discs = cast(body, x, y, L), end = discs[rnd() < .5 ? discs.length - 1 : Math.floor(rnd() * discs.length)], px = x + (end[0] - x) * rnd() * 1.1 + (rnd() - .5) * end[2] * 2.6, py = y + (end[1] - y) * rnd() * 1.1 + (rnd() - .5) * end[2] * 2.6, q = depthOf(discs, px, py);
    if (Math.abs(q) < .02) continue; n++; const real = shadowed(body, x, y, L, px, py); if (real) inside++; assert.equal(q < 0, real, `${type} ${q}`);
  }
  assert.ok(n > 1500 && inside > 400 && inside < n - 400, `${n} ${inside}`);
});
test("두 원의 껍질까지의 거리는 촘촘히 찍은 원들까지의 거리와 같다", () => {
  const rnd = R.random(9); for (let i = 0; i < 400; i++) { const a = [rnd() * 4, rnd() * 4, .1 + rnd()], b = [rnd() * 4, rnd() * 4, .1 + rnd() * 2], p = [rnd() * 8 - 2, rnd() * 8 - 2]; let m = Infinity; for (let k = 0; k <= 4000; k++) { const q = k / 4000; m = Math.min(m, Math.hypot(p[0] - a[0] - (b[0] - a[0]) * q, p[1] - a[1] - (b[1] - a[1]) * q) - a[2] - (b[2] - a[2]) * q); } assert.ok(Math.abs(m - hull(...p, a, b)) < .01, `${m} ${hull(...p, a, b)}`); }
});
test("불에 가까우면 짧고 진하고, 멀면 길고 옅다. 불이 둘이면 그림자도 둘이고 서로 옅어진다", () => {
  const L = { id: 1, x: 0, y: 0, ...LAMPS.stone }, at = (d, ls = [L]) => shades(HATS.gat.body, d, 0, ls, []), len = (q) => Math.max(...q.discs.map(([x, , r]) => x + r)); const near = at(1)[0], far = at(4)[0];
  assert.ok(len(near) - 1 < len(far) - 4 && near.dense > far.dense * 1.6); const two = at(1, [L, { ...L, id: 2, x: 3 }]); assert.equal(two.length, 2); assert.ok(two[0].dense < near.dense);
  assert.ok(at(1.5, [{ ...L, ...LAMPS.low }])[0].discs.at(-1)[0] > at(1.5)[0].discs.at(-1)[0], "낮은 불이 더 길다"); assert.equal(at(LAMPS.stone.R + 1).length, 0);
});
test("기둥 뒤에 서면 그림자가 없고, 기둥 그림자에 든 적은 베이지 않는다", () => {
  const P = [{ x: 0, y: 0, r: .5 }]; assert.equal(shades(HATS.gat.body, 0, 2, [{ x: 0, y: -2, ...LAMPS.stone }], P).length, 0);
  const s = scene({ me: [0, 0], lamps: [["low", 0, -2, 1]], foes: [["husk", 0, 3]] }), all = R.mine(s); assert.equal(R.touching(s, s.foes[0], all).length, 1); s.pillars = [{ x: 0, y: 2, r: .4 }]; assert.equal(R.touching(s, s.foes[0], all).length, 0);
});

// ---------- 베기 ----------
test("그림자가 덮은 적만, 베는 동안에만 다친다", () => {
  const s = scene({ foes: [["husk", 0, 1.6], ["husk", 0, -4], ["husk", 3, 0]] }); assert.equal(damage(run(s, .5)), 0); const log = run(s, .4, cut); assert.deepEqual([...new Set(log.filter((l) => l.t === "hit").map((l) => l.id))], [s.foes[0].id]);
  assert.equal(log.filter((l) => l.t === "hit").length, 1, "한 번 휘둘러 한 번만"); const w = R.wound(s, s.foes[0], R.mine(s)); assert.ok(w.n > 0);
});
test("베는 동안 움직이면 그림자가 훑고 지나간 것도 베인다", () => { const mk = () => scene({ me: [1.2, 0], foes: [["husk", -1.6, 3.2]], relics: ["long"] }); assert.equal(damage(run(mk(), .4, cut)), 0); assert.ok(damage(run(mk(), .4, { x: -1, y: 0, cut: true, dash: true })) > 0); });
test("진한 그림자일수록 깊이 베고, 두 그림자에 덮이면 두 번 베인다", () => {
  const near = damage(run(scene({ me: [0, -1], foes: [["husk", 0, .2]] }), .4, cut)), far = damage(run(scene({ me: [0, 2.6], foes: [["husk", 0, 3.8]] }), .4, cut)); assert.ok(near > far && far > 0, `${near} ${far}`);
  const two = [["stone", -1.6, -2, 1], ["stone", 1.6, -2, 1]], a = run(scene({ lamps: two, foes: [["husk", 0, .5]] }), .4, cut), b = run(scene({ lamps: two, foes: [["husk", 0, .5]], relics: ["twice"] }), .4, cut); assert.equal(a.find((l) => l.t === "hit").n, 2); assert.ok(damage(b) > damage(a) * 1.5);
});
test("치기 직전의 적을 베면 끊긴다. 너무 이르면 다치기만 한다", () => {
  const go = (t) => { const s = scene({ foes: [["husk", 0, 1.4, { stun: 0 }]] }); s.foes[0].state = "wind"; s.foes[0].atk = { kind: "line", x: 0, y: 1.4, dx: 0, dy: -1, len: 2.5, w: .4, t, T: .7 }; return [run(s, .2, cut), s]; };
  const [a, s] = go(.3); assert.ok(a.some((l) => l.t === "parry")); assert.equal(s.foes[0].atk, null); assert.equal(s.hp, 5); const [b, q] = go(.68); assert.ok(!b.some((l) => l.t === "parry") && q.foes[0].atk && damage(b) > 0);
});

// ---------- 나 ----------
test("피하는 동안은 맞지 않고, 맞으면 잠깐 무적이다", () => { const s = scene(), hit = (x) => { const log = []; strike(x, { kind: "circle", x: x.p.x, y: x.p.y, r: 1, by: "bearer" }, (t) => log.push(t), []); return log; }; run(s, .05, { x: 1, y: 0, dash: true }); assert.ok(hit(s).includes("dodge")); assert.equal(s.hp, 5); run(s, .4); hit(s); hit(s); assert.equal(s.hp, 4); assert.equal(s.hurtBy, "bearer"); });
test("벽과 기둥과 불을 지나갈 수 없다", () => { const s = scene({ me: [-3, 0], lamps: [["stone", 3, 0, 1]], pillars: [{ x: 0, y: 0, r: .5 }] }); run(s, 1, { x: 1, y: 0 }); assert.ok(R.dist(s.p, s.pillars[0]) >= .8 - 1e-6); s.p.x = 8; s.p.y = 5; run(s, 1, { x: 1, y: 1 }); assert.ok(s.p.x <= R.HX && s.p.y <= R.HY); });
test("불은 켜고 끌 수 있고, 켜진 낮은 등은 차서 굴린다", () => { const s = scene({ me: [0, -1] }); run(s, .1, { ...still, lamp: true }); assert.equal(s.lamps[0].lit, false); assert.equal(R.mine(s).length, 0); run(s, .3); run(s, .1, { ...still, lamp: true }); assert.ok(s.lamps[0].lit); const q = scene({ me: [0, 0], lamps: [["low", 1, 0, 1]] }); run(q, 1, { ...still, lamp: true }); assert.ok(q.lamps[0].lit && Math.hypot(q.lamps[0].x - 1, q.lamps[0].y) > 2.2); });

// ---------- 적 ----------
test("모든 공격은 넉넉히 먼저 알리고, 알릴 때 달아날 자리가 있다", () => {
  let n = 0, tight = 0; for (let seed = 1; seed <= 14; seed++) {
    const s = R.create(seed), rnd = R.random(seed), go = pilot(SKILL["능숙"], rnd), known = new Set();
    while (!s.over && s.t < 700) { if (s.phase !== "fight") { onward(s, 0); continue; } s.hp = s.max; R.tick(s, go(s, 1 / 30), 1 / 30); const ls = R.lights(s), D = dangers(s).filter((a) => !["snuff", "breath", "nail"].includes(a.kind)); assert.ok(ls.length <= 6);
      for (const a of D) { const key = a.foe ? a.foe.atk : a; if (known.has(key)) continue; known.add(key); assert.ok(a.t > .5, a.kind); if (!hits(s, a, s.p.x, s.p.y, ls)) continue; n++; const reach = R.SPEED * (a.t - .25) + (s.p.ready ? 1.6 : 0); let ok = false;
        for (let i = 0; i < 240 && !ok; i++) { const q = i * 2.399, r = reach * Math.sqrt(i / 240), x = s.p.x + Math.cos(q) * r, y = s.p.y + Math.sin(q) * r; if (Math.abs(x) > R.HX - .3 || Math.abs(y) > R.HY - .3 || s.pillars.some((o) => R.dist(o, { x, y }) < o.r + .3)) continue; ok = !D.some((b) => Math.abs(b.t - a.t) < .5 && hits(s, b, x, y, ls)); } if (!ok) tight++; } } }
  assert.ok(n > 400 && tight / n < .02, `${tight} / ${n}`); // 남은 드문 경우도 피하기의 무적으로 넘길 수 있다
});
test("불끄개는 불을 끄고, 등꾼을 베면 등이 바닥에 남는다", () => { const s = scene({ me: [8, 5], foes: [["snuffer", 2, -2, { stun: 0, wait: 0 }]] }); run(s, 3); assert.equal(s.lamps[0].lit, false); const q = scene({ foes: [["bearer", 0, 1.3, { hp: 1, lamp: { x: 0, y: 1.3, z: 2.15, R: 6, power: .8, id: "b" } }]] }); assert.ok(run(q, .3, cut).some((l) => l.t === "drop")); assert.equal(q.lamps.length, 2); });
test("못은 내 그림자에 박힐 때만 묶고, 베면 풀린다", () => { const mk = (x, y) => { const s = scene(); s.shots = [{ kind: "nail", x, y, t: .05, T: 1, by: "nailer" }]; return s; }; const a = mk(0, 1.2), b = mk(3, 0); run(a, .1); run(b, .1); assert.ok(a.p.pin > 0); assert.equal(b.p.pin, 0); run(a, .2, { x: 1, y: 0, dash: true }); assert.ok(Math.abs(a.p.x) < .7, "묶이면 피할 수 없다"); run(a, .05, cut); assert.equal(a.p.pin, 0); });
test("장승은 제 그림자로만 내려치고, 불을 끄면 헛친다", () => { const mk = () => { const s = scene({ me: [0, 2.4], foes: [["totem", 0, 0, { stun: 0 }]] }); s.foes[0].atk = { kind: "shade", t: .3, T: 1 }; return s; }; const a = mk(); run(a, .4); assert.equal(a.hp, 4); const b = mk(); b.p.x = 4; run(b, .4); assert.equal(b.hp, 5); const c = mk(); c.lamps[0].lit = false; run(c, .4); assert.equal(c.hp, 5); });
test("밤지기의 눈부심은 기둥 뒤에서 피하고, 제 머리의 불로 진 그림자는 저를 덮지 못한다", () => {
  const s = scene({ me: [0, 3], lamps: [], pillars: [{ x: 0, y: 1, r: .5 }], foes: [["boss", 0, -2]] }), b = s.foes[0]; b.lamp = { id: "h", type: "head", x: 0, y: -2, z: 3.5, R: 12, power: .8 }; const a = { kind: "glare", foe: b }; assert.equal(hits(s, a, 0, 3, []), false); assert.equal(hits(s, a, 3, 3, []), true);
  s.pillars = []; for (let i = 0; i < 24; i++) { s.p.x = Math.cos(i) * 2; s.p.y = -2 + Math.sin(i) * 2; assert.equal(R.touching(s, b, R.mine(s)).length, 0); }
});

// ---------- 손질 ----------
test("높은 갓은 그림자를 정말 길게, 넓은 갓은 정말 넓게 만든다", () => { const L = { x: 0, y: 0, ...LAMPS.stone }, end = (r) => cast(bodyOf("gat", r), 2, 0, L); assert.ok(end(["tall"]).at(-1)[0] > end([]).at(-1)[0] + .4); assert.ok(end(["wide"])[5][2] > end([])[5][2] * 1.3); for (const h of Object.values(HATS)) assert.ok(h.body.every(([z], i) => !i || z >= h.body[i - 1][0])); });
test("먹은 네 번 묻으면 터지고, 옆으로 옮겨 줄줄이 터진다", () => { const s = scene({ relics: ["ink", "spread"], foes: [["totem", 0, 1.4, { ink: 3 }], ["totem", 1.6, 1.9, { ink: 2 }], ["totem", 3.3, 2.3, { ink: 2 }]] }), log = run(s, .4, cut); assert.equal(log.filter((l) => l.t === "burst").length, 3); });
test("남은 그림자는 다음 베기를 함께 벤다", () => { const s = scene({ me: [0, 0], relics: ["after"], foes: [["husk", 0, 1.5]] }); run(s, .3, { x: 1, y: 0, dash: true }); assert.equal(s.ghosts.length, 1); assert.ok(run(s, .4, cut).some((l) => l.t === "hit")); assert.equal(s.ghosts.length, 0); });
test("불똥, 찬 바람, 구르는 등, 먹불", () => {
  const go = (relics, lit, foe = {}) => { const s = scene({ me: [0, -1], relics, lamps: [["stone", 0, -2.2, lit]], foes: [["husk", 1.6, -2.2, foe]] }); return [run(s, .1, { ...still, lamp: true }), s]; }; assert.ok(damage(go(["spark"], 0)[0]) > 0); const [, c] = go(["chill"], 1, { stun: 0 }); assert.ok(c.foes[0].stun > 1); assert.ok(go(["ink", "spark", "blaze"], 0, { ink: 2 })[0].some((l) => l.t === "burst"));
  const s = scene({ me: [0, 0], relics: ["kick"], lamps: [["low", 1, 0, 1]], foes: [["husk", 2.4, 0]] }); assert.ok(run(s, .6, { ...still, lamp: true }).some((l) => l.why === "kick"));
});
test("되갚기, 부적, 달빛, 바늘 끝, 가벼운 신, 여러 갈래", () => {
  const s = scene({ foes: [["totem", 0, 1.4]] }), n = R.wound(s, s.foes[0], R.mine(s)).n; s.p.back = 1; assert.equal(R.wound(s, s.foes[0], R.mine(s)).n, n * 2); const c = scene({ charm: true }); strike(c, { kind: "circle", x: 0, y: 0, r: 1 }, () => {}, []); assert.equal(c.hp, 5);
  const m = scene({ hp: 3, relics: ["moon"], foes: [["husk", 0, 1.2, { hp: 1 }], ["husk", .3, 1.8, { hp: 1 }], ["husk", -.3, 1.9, { hp: 1 }]] }); run(m, .4, cut); assert.equal(m.hp, 4);
  const t = scene({ relics: ["tip", "tall", "needle"], foes: [["totem", 0, 3.6]] }); run(t, .25, cut); assert.ok(t.p.rest < .1); const d = scene({ relics: ["step"] }); d.p.ready = 2; run(d, .2, { x: 1, y: 0, dash: true }); run(d, .2, { x: 1, y: 0, dash: true }); assert.ok(d.p.x > 4.5);
  const f = scene({ relics: ["fly", "many"] }); assert.equal(R.mine(f).length, 2);
});
test("손질은 겹치지 않고 셋이 서로 다르며, 짝은 재료가 있을 때만 나온다", () => { for (let seed = 1; seed < 60; seed++) { const s = R.create(seed), rnd = R.random(seed); for (let i = 0; i < 8; i++) { s.phase = "pick"; s.offer = R.deal(s); const real = s.offer.filter((r) => r !== "heal"); assert.equal(s.offer.length, s.trait === "sway" || s.trait === "crowd" ? 4 : 3); assert.equal(new Set(real).size, real.length); for (const r of real) { assert.ok(!s.relics.includes(r)); for (const n of RELICS[r].need ?? []) assert.ok(s.relics.includes(n)); } onward(s, Math.floor(rnd() * 3)); } assert.equal(s.depth, 9); assert.equal(s.theme, "terrace"); } });

// ---------- 문과 새 적 ----------
test("문 두 개는 성질이 다르고, 고른 성질이 그 방에만 걸린다", () => {
  for (let seed = 1; seed < 40; seed++) { const s = R.create(seed); let seen = 0; for (let i = 0; i < 8; i++) { s.phase = "pick"; s.offer = R.deal(s); R.choose(s, 0); if (s.phase === "door") { seen++; assert.notEqual(s.doors[0], s.doors[1]); const t = s.doors[1]; R.pass(s, 1); assert.equal(s.trait, t); if (t === "dim") assert.ok(s.lamps.every((l) => !l.lit)); if (t === "sway") assert.ok(s.lamps.filter((l) => l.lit).every((l) => l.type === "pole" || l.type === "low")); } else assert.equal(s.trait, "calm"); } assert.equal(seen, 4); assert.equal(s.depth, 9); }
});
test("흔들리는 등은 그림자를 흔들고, 바람은 불을 끈다", () => { const s = scene({ trait: "sway", lamps: [["pole", 0, -2, 1]] }), a = R.mine(s)[0].discs.at(-1)[0]; run(s, .9); assert.ok(Math.abs(R.mine(s)[0].discs.at(-1)[0] - a) > .3); const w = scene({ trait: "wind", gust: .1, foes: [["husk", 5, 3]] }); assert.ok(run(w, .3).some((l) => l.t === "gust")); assert.equal(w.lamps[0].lit, false); });
test("거울잡이는 그림자 하나는 되비치지만, 겹친 그림자와 끊기에는 다친다", () => {
  const one = scene({ foes: [["mirror", 0, 1.2]] }), two = scene({ lamps: [["stone", -1.2, -2, 1], ["stone", 1.2, -2, 1]], foes: [["mirror", 0, .9]] }), a = run(one, .4, cut), b = run(two, .4, cut); assert.ok(a.some((l) => l.t === "glint")); assert.equal(R.touching(two, two.foes[0], R.mine(two)).length, 2); assert.ok(damage(b) > damage(a) * 2.4);
  const c = scene({ foes: [["mirror", 0, 1.2]] }); c.foes[0].hp = c.foes[0].max = 500; const L = []; for (let i = 0; i < 4; i++) { c.p.rest = 0; c.foes[0].x = 0; c.foes[0].y = 1.2; c.foes[0].stun = 9; L.push(run(c, .4, cut)); } assert.equal(L.flat().filter((q) => q.t === "crack").length, 1); assert.ok(damage(L[3]) > damage(L[0]) * 2);
  const p = scene({ foes: [["mirror", 0, 1.2, { stun: 0 }]] }); p.foes[0].state = "wind"; p.foes[0].atk = { kind: "line", beam: true, x: 0, y: 1.2, dx: 0, dy: -1, len: 8, w: .3, t: .3, T: 1 }; assert.ok(damage(run(p, .2, cut)) > damage(a) * 2.4);
});
test("나방은 불을 어둡게 한다", () => { const s = scene({ foes: [["moth", .8, -2], ["moth", -.8, -2], ["moth", 0, -1.2]] }); assert.ok(R.lights(s)[0].power < LAMPS.stone.power * .8); });
test("숨 고르기, 끌어당김, 새 심지, 달그림자, 꺼지지 않는 심지, 먹비", () => {
  const b = scene({ relics: ["breath"], foes: [["totem", 0, 1.4]] }), c = scene({ foes: [["totem", 0, 1.4]] }); run(b, .6); run(c, .6); assert.ok(damage(run(b, .4, cut)) > damage(run(c, .4, cut)) * 1.7);
  const u = scene({ relics: ["pull"], foes: [["husk", 0, 3.2]] }); run(u, .8, cut); assert.ok(u.foes[0].y < 3.1); const w = scene({ me: [0, -1], relics: ["wick"], lamps: [["stone", 0, -2.2, 0]] }); run(w, .1, { ...still, lamp: true }); assert.ok(R.lights(w)[0].power > LAMPS.stone.power * 1.5);
  const m = scene({ relics: ["lune"], lamps: [["stone", 0, -2, 0]] }), q = R.mine(m); assert.equal(q.length, 1); assert.ok(q[0].dense > .3 && q[0].dense < .8, String(q[0].dense)); const e = q[0].discs.at(-1); assert.ok(Math.hypot(e[0], e[1]) > 1 && Math.hypot(e[0], e[1]) < 3);
  const g = scene({ relics: ["again"], hp: 1 }); strike(g, { kind: "circle", x: 0, y: 0, r: 1 }, () => {}, []); assert.ok(run(g, .05).some((l) => l.t === "again")); assert.equal(g.hp, 2); g.p.safe = 0; g.hp = 1; strike(g, { kind: "circle", x: 0, y: 0, r: 1 }, () => {}, []); run(g, .05); assert.ok(g.over);
  const r = scene({ relics: ["after", "ink", "rain"], foes: [["totem", -.6, .8]] }); run(r, .3, { x: 1, y: 0, dash: true }); r.ghosts[0].t = .01; assert.ok(run(r, .1).some((l) => l.t === "burst"));
});

test("부싯돌은 불이 없어도 코앞의 적 쪽으로 짧은 그림자를 만들고, 다시 치려면 기다려야 한다", () => {
  const s = scene({ lamps: [], foes: [["husk", 1.3, 0]] }), fire = { x: 0, y: 0, lamp: true }; assert.equal(R.mine(s).length, 0); assert.ok(run(s, .1, fire).some((l) => l.t === "flint")); const q = R.mine(s); assert.equal(q.length, 1); assert.equal(R.touching(s, s.foes[0], q).length, 1); assert.ok(Math.hypot(...q[0].discs.at(-1)) < 3);
  assert.ok(damage(run(s, .4, cut)) > 10); run(s, 3); assert.equal(R.mine(s).length, 0); assert.ok(!run(s, .1, fire).some((l) => l.t === "flint")); run(s, 6.5); assert.ok(run(s, .1, fire).some((l) => l.t === "flint"));
  const n = scene({ me: [0, -.6] }); assert.ok(!run(n, .3, fire).some((l) => l.t === "flint")); assert.equal(n.lamps[0].lit, false); for (const r of [["kick", "fly", "lune", "night"]]) { const m = scene({ relics: r, lamps: [["stone", 0, -2, 1], ["low", 3, 0, 1], ["low", -3, 0, 1], ["low", 0, 3, 1]] }); m.flint = { x: 1, y: 1, t: 2 }; m.foes = []; assert.ok(R.lights(m).length <= 6); }
});
test("규칙을 비트는 손질: 밤그림자, 어긋 베기, 그림자 타기, 부싯깃", () => {
  const n = scene({ relics: ["night"], lamps: [["stone", 0, -2, 0]] }), [q] = R.mine(n); assert.ok(q.dense > .7 && Math.hypot(...q.discs.at(-1)) > 3); n.lamps[0].lit = true; assert.equal(R.mine(n)[0].light.type, "stone");
  const two = [["stone", -1.2, -2, 1], ["stone", 1.2, -2, 1]], x = scene({ relics: ["cross"], lamps: two, foes: [["totem", 0, .9], ["totem", 1.9, 2.2]] }); const log = run(x, .4, cut); assert.equal(log.filter((l) => l.t === "cross").length, 1); assert.ok(x.foes[1].hp < x.foes[1].max);
  const w = scene({ relics: ["swap"] }), end = R.mine(w)[0].discs.at(-1); run(w, .05, { x: 1, y: 0, dash: true }); assert.ok(Math.hypot(w.p.x - end[0], w.p.y - end[1]) < 1.2); for (let i = 0; i < 40; i++) { const v = scene({ relics: ["swap"], me: [Math.cos(i) * 8, Math.sin(i * 2) * 5], pillars: [{ x: 2, y: 2, r: .45 }] }); run(v, .3, { x: 0, y: 1, dash: true }); assert.ok(Math.abs(v.p.x) <= R.HX && Math.abs(v.p.y) <= R.HY); }
  const d = scene({ relics: ["tinder"], lamps: [] }); run(d, .05, { x: 0, y: 0, lamp: true }); run(d, 4.6); assert.equal(d.flintWait, 0);
});

test("먹이 줄줄이 터져도 한 번 이어지는 동안 같은 적은 한 번만 터진다", () => {
  for (const relics of [["ink"], ["ink", "spread"]]) { const s = scene({ relics, foes: Array.from({ length: 8 }, (_, i) => ["totem", (i % 4) * .9 - 1.4, i < 4 ? 1 : 2, { ink: 3 }]) }), log = []; for (const f of s.foes) f.hp = f.max = 1e9; R.blot(s, s.foes[0], 1, (k, m) => log.push({ t: k, ...m })); const n = log.filter((l) => l.t === "burst").length; assert.ok(n > 1 && n <= 8, String(n)); }
  const s = scene({ relics: ["ink", "spread"], foes: [["husk", 0, 1, { ink: 3 }], ["husk", .8, 1, { ink: 3 }]] }), log = []; for (const f of s.foes) f.hp = f.max = 400; R.blot(s, s.foes[0], 1, (k, m) => log.push({ t: k, ...m })); assert.equal(log.filter((l) => l.t === "burst").length, 2); assert.ok(s.foes.every((f) => f.hp > 250));
});
test("그슨대는 몸이 아니라 눈을 뜬 그림자를 베어야 다친다. 불이 없으면 숨었다가 스스로 등을 켠다", () => {
  const make = (x, y, more = {}) => { const s = scene({ me: [x, y], foes: [["gloom", 0, 1, { stun: 99 }]], ...more }); run(s, 1); return s; }, s = make(-4, 4), c = s.foes[0].core; assert.ok(c && Math.abs(c.x) < .05 && c.y > 2.5);
  const over = R.mine(Object.assign(make(0, 0), {})), d = make(0, 0); assert.equal(R.touching(d, d.foes[0], over).length, 1); assert.ok(damage(run(d, .4, cut)) > 0);
  const side = make(-4, 4, { lamps: [["stone", 0, -2, 1], ["stone", -6, 5.3, 1]] }); side.foes[0].x = -2.6; side.foes[0].y = 2.9; run(side, 1); const e = side.foes[0]; assert.ok(Math.hypot(e.core.x - e.x, e.core.y - e.y) > 1.5); // 몸과 눈은 떨어져 있다
  const n = scene({ lamps: [["stone", 0, -2, 0]], foes: [["gloom", 0, 1, { stun: 0 }]] }); run(n, .5); assert.equal(n.foes[0].core, null); assert.equal(R.touching(n, n.foes[0], R.mine(n)).length, 0); assert.ok(run(n, 2).some((l) => l.t === "light")); assert.ok(n.foes[0].core);
  for (let i = 0; i < 60; i++) { const q = make(0, 0); q.foes[0].x = Math.cos(i) * 8.4; q.foes[0].y = Math.sin(i * 3) * 5; run(q, .6); const m = R.mark(q.foes[0]); assert.ok(Math.abs(m.x) <= R.HX && Math.abs(m.y) <= R.HY); }
});
test("구르는 등: 그림자가 돌며 셋을 한 번씩 베고, 방향 도움은 12도를 넘지 않는다", () => {
  const near = [["husk", -1.9, .9], ["husk", -2.2, 0], ["husk", -1.9, -.9]], s = scene({ me: [0, 0], lamps: [["low", 1, 0, 1]], foes: near }); for (const f of s.foes) f.hp = f.max = 500; const log = run(s, 1.2, { ...still, lamp: true }), hit = log.filter((l) => l.t === "hit"); assert.equal(hit.length, new Set(hit.map((l) => l.id)).size); assert.ok(hit.length >= 2, String(hit.length)); assert.equal(s.p.sweep, null);
  const twice = scene({ me: [0, 0], lamps: [["low", 1, 0, 1]] }); run(twice, .1, { ...still, lamp: true }); const w = twice.p.sweep; twice.p.x = twice.lamps[0].x - .8; assert.ok(!run(twice, .2, { ...still, lamp: true }).some((l) => l.t === "kick")); assert.equal(twice.p.sweep, w);
  for (let i = 0; i < 40; i++) { const q = scene({ me: [0, 0], lamps: [["low", Math.cos(i), Math.sin(i), 1]], foes: Array.from({ length: 4 }, (_, k) => ["husk", Math.cos(i * 3 + k * 2) * 3, Math.sin(i * 5 + k * 2) * 3]) }), a = R.aim(q, q.lamps[0]).a; assert.ok(Math.abs(Math.atan2(Math.sin(a - i), Math.cos(a - i))) <= 12.01 * Math.PI / 180); }
});
test("안 베인 까닭: 기둥에 막힘, 빛이 닿지 않음, 조금 모자람, 그슨대의 몸", () => {
  const wall = scene({ pillars: [{ x: 0, y: 1.2, r: .4 }], foes: [["husk", 0, 2.4]] }), l = run(wall, .4, cut).filter((e) => e.t === "miss"); assert.equal(l.length, 1); assert.equal(l[0].k, "wall"); assert.equal(l[0].fy, 1.2);
  const near = scene({ foes: [["husk", 1.1, 1.5]] }); assert.equal(R.why(near, near.foes[0]).k, "near"); const hit = scene({ foes: [["husk", 0, 1.4]] }); assert.equal(run(hit, .4, cut).filter((e) => e.t === "miss").length, 0);
  const dim = scene({ lamps: [["low", 0, -2, 1]], foes: [["husk", 0, 4.4]] }); assert.equal(R.why(dim, dim.foes[0]).k, "dim"); const far = scene({ foes: [["husk", 5, -3]] }); assert.equal(R.why(far, far.foes[0]), null);
  const g = scene({ me: [0, -.6], foes: [["gloom", 0, .4, { stun: 99 }]] }); run(g, 1); g.foes[0].core = { x: 4, y: 4 }; g.foes[0].stun = 99; assert.equal(R.why(g, g.foes[0]).k, "body");
});

test("첫 방: 등에 몸이 닿으면 굴러가고, 어떻게 다가가도 허수아비 셋이 한 번에 베인다", () => {
  for (const from of [[1.6, -.35], [1.7, .4], [2.2, -.7], [2, 1.4]]) for (const dt of [1 / 60, 1 / 30]) { const s = scene({ me: from, lamps: [["low", 3.7, .95, 1]], foes: [["dummy", 1.16, 1.04], ["dummy", 1.38, 1.69], ["dummy", 1.82, 2.23]] }); s.bump = true; for (const f of s.foes) f.hp = f.max = 8; let n = 0; for (let t = 0; t < 4; t += dt) { const x = 3.7 - s.p.x, y = .95 - s.p.y, d = Math.hypot(x, y) || 1; n += R.tick(s, s.bump ? { x: x / d, y: y / d } : still, dt).filter((l) => l.t === "die").length; } assert.equal(s.bump, false); assert.equal(n, 3); }
});

// ---------- 한 판 ----------
test("같은 씨앗은 같은 판이다", () => { const a = play(42, SKILL["보통"]), b = play(42, SKILL["보통"]); assert.deepEqual([a.t, a.hp, a.kills, a.relics], [b.t, b.hp, b.kills, b.relics]); });
test("언제나 자리가 숫자이고 판 안이다. 방의 불은 많아야 셋이다", () => { for (let seed = 1; seed < 80; seed++) { const rnd = R.random(seed); for (let d = 1; d <= 9; d++) for (const l of [1, 5]) assert.ok(plan(d, l, rnd).lamps.length <= 3 && plan(d, l, rnd).waves.every((w) => w.length)); } for (let seed = 1; seed < 6; seed++) { const s = R.create(seed), go = pilot(SKILL["보통"], R.random(seed)); while (!s.over && s.t < 400) { if (s.phase !== "fight") { onward(s, seed % 2); continue; } R.tick(s, go(s, 1 / 30), 1 / 30); for (const o of [s.p, ...s.foes, ...s.lamps]) assert.ok(Math.abs(o.x) <= R.HX + .01 && Math.abs(o.y) <= R.HY + .01); } } });
test("잘할수록 이긴다: 능숙은 대체로, 보통은 가끔, 서툰 손도 셋째 방까지는 간다", () => { const go = (k, n) => Array.from({ length: n }, (_, i) => play(i * 77 + 3, SKILL[k])), won = (r) => r.filter((s) => s.won).length / r.length, [a, b, c] = [go("서툰 손", 24), go("보통", 40), go("능숙", 40)]; assert.ok(median(a.map((s) => s.depth)) >= 3); assert.ok(won(b) > .15 && won(b) < .6, String(won(b))); assert.ok(won(c) > .55 && won(c) > won(b) + .15, String(won(c))); });
