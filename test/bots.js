// 난이도를 재는 봇. 어디 서면 그림자가 적을 많이 덮는지 찾아가고, 다가오는 공격은 피한다
import * as R from "../src/rules.js";
import { covers, shades, glow } from "../src/shade.js";
import { hits, dangers } from "../src/foes.js";
import { RELICS } from "../src/relics.js";
/** react: 다시 생각하는 간격(초), look: 살펴보는 자리 수, miss: 위험을 놓칠 확률, parry: 끊기를 노리는가, pick: 손질을 짝지어 고르는가 */
export const SKILL = { "서툰 손": { react: .38, look: 7, miss: .34, parry: 0, pick: 0 }, "보통": { react: .28, look: 11, miss: .22, parry: .25, pick: .5 }, "능숙": { react: .23, look: 15, miss: .2, parry: .6, pick: 1 } };
const DT = 1 / 30;

function gain(s, x, y, ls) { // 그 자리에서 베면 얻는 것
  let n = 0; const all = shades(s.body, x, y, ls, s.pillars); for (const f of s.foes) { if (f.state === "born" || f.type === "gloom" && !f.core) continue; const o = R.mark(f), on = all.filter((q) => covers(q, o.x, o.y, f.r * .8, s.pillars)); const one = f.type === "mirror" && !f.broke && on.length < 2 ? .6 : 1; const x2 = on.length > 1 && R.has(s, "cross") ? 1.5 : 1; for (const q of on) n += q.dense * one * x2 * (f.type === "boss" ? 1.2 : f.type === "moth" && s.foes.length > 4 ? .5 : 1); } return n;
}
export const pickRelic = (s, k, rnd) => { if (rnd() > k) return Math.floor(rnd() * s.offer.length); const tags = s.relics.map((r) => RELICS[r].tag), v = (r) => r === "heal" ? (s.hp <= 2 ? 9 : 1) : (RELICS[r].rare ? 6 : 0) + tags.filter((t) => t === RELICS[r].tag).length * .8 + ({ dark: 3, brush: 3, ink: 3, twice: 1.5, fly: 2.5, after: 2.5, life: 2.4, charm: 3, long: 1.8 }[r] ?? 1) + rnd() * .5; return s.offer.map((r, i) => [v(r), i]).sort((a, b) => b[0] - a[0])[0][1]; };

export function pilot(skill, rnd) {
  let wait = 0, inp = { x: 0, y: 0 }, goal = null, blind = false, lampGo = null;
  return (s, dt) => {
    const p = s.p, out = { ...inp }; out.cut = out.dash = out.lamp = false; const ls = R.lights(s), D = dangers(s);
    if (p.rest <= 0 && !p.cut) { // 벨까
      const all = R.mine(s, ls), on = s.foes.filter((f) => f.state !== "born" && R.touching(s, f, all).length); if (on.length || p.pin > 0) { const hold = skill.parry && on.some((f) => f.atk && f.atk.t > R.PARRY && f.atk.t < .75 && ["line", "circle", "arc", "shade"].includes(f.atk.kind)) && rnd() < skill.parry; if (!hold) out.cut = rnd() < (skill.react < .2 ? .9 : .45); }
    }
    if ((wait -= dt) > 0) return out; wait = skill.react * (.8 + rnd() * .4); if (rnd() < .35) blind = rnd() < skill.miss;
    const risk = (x, y, at) => { let n = 0; if (!blind) for (const a of D) if (a.t < 1.3 && a.kind !== "snuff" && a.kind !== "breath" && hits(s, a, x, y, ls)) n += a.kind === "nail" ? .4 : 3.5 / (.3 + a.t); for (const f of s.foes) { const o = R.mark(f), d = Math.hypot(o.x - x, o.y - y); if (f.type !== "boss" && d < 1.5) n += (1.5 - d) * .8; if (f.type === "boss" && d < 2.4) n += (2.4 - d) * .8; } return n; };
    // 불이 모자라면 켜러 간다
    const lit = ls.filter((l) => l.type !== "head" && l.id !== "fly" && l.id !== "flint").length, off = s.lamps.filter((l) => !l.lit).sort((a, b) => R.dist(a, p) - R.dist(b, p))[0];
    lampGo = off && (lit === 0 || lit === 1 && R.dist(off, p) < 3 && skill.pick && rnd() < .3 || s.foes.some((f) => f.type === "boss") && lit < 2) ? off : null;
    if (R.has(s, "night")) lampGo = s.lamps.filter((l) => l.lit).sort((a, b) => R.dist(a, p) - R.dist(b, p))[0] ?? null; // 밤그림자를 가졌으면 등을 찾아다니며 끈다.
    if (lampGo && R.dist(lampGo, p) < lampGo.r + 1.2) { out.lamp = true; lampGo = null; }
    if (skill.react < .5 && s.flintWait <= 0 && !R.nearLamp(s) && p.rest < .15) { const hot = R.has(s, "tinder"), f = s.foes.filter((q) => q.state !== "born" && R.dist(q, p) < 2.3); if (f.length && (hot && (f.length > 1 || f[0].atk) || gain(s, p.x, p.y, ls) < .25) && rnd() < (skill.pick ? .5 + skill.pick * .3 : .2)) out.lamp = true; }
    { const l = R.nearLamp(s); if (l && l.type === "low" && l.lit && !p.sweep && R.touch(s, l) === "차기" && rnd() < .15 + skill.pick * .5 && R.aim(s, l).n >= (s.foes.length > 2 ? 1.8 : .8)) { out.lamp = true; lampGo = null; } }
    let best = -1e9, to = p; const cand = [[p.x, p.y]]; for (let i = 0; i < skill.look; i++) { const a = rnd() * 6.283, r = i % 3 ? .5 + rnd() * 1.8 : 2 + rnd() * 3.5; cand.push([p.x + Math.cos(a) * r, p.y + Math.sin(a) * r]); }
    if (goal) cand.push(goal); if (lampGo) { const d = R.dist(lampGo, p) || 1, k = (lampGo.r + .8) / d; cand.push([lampGo.x + (p.x - lampGo.x) * k, lampGo.y + (p.y - lampGo.y) * k]); };
    for (const [x, y] of cand) { if (Math.abs(x) > R.HX - .3 || Math.abs(y) > R.HY - .3) continue; const d = Math.hypot(x - p.x, y - p.y), m = Math.min(1, 1.2 / (d || 1)), v = gain(s, x, y, ls) * 2.2 - d * .28 - risk(x, y) - risk(p.x + (x - p.x) * m, p.y + (y - p.y) * m) * .5 + (lampGo && Math.hypot(x - lampGo.x, y - lampGo.y) < lampGo.r + 1.1 ? (lit ? 3 : 6) : 0) + Math.min(.4, ls.reduce((n, l) => n + glow(l, x, y), 0)); if (v > best) { best = v; to = { x, y }; } }
    goal = [to.x, to.y]; const d = Math.hypot(to.x - p.x, to.y - p.y); inp = d < .12 ? { x: 0, y: 0 } : { x: (to.x - p.x) / d, y: (to.y - p.y) / d }; out.x = inp.x; out.y = inp.y;
    const tip = R.has(s, "swap") && R.mine(s, ls).filter((q) => !q.from).sort((a, b) => b.dense - a.dense)[0]?.discs.at(-1), jump = tip && [Math.max(-R.HX + .3, Math.min(R.HX - .3, tip[0])), Math.max(-R.HY + .3, Math.min(R.HY - .3, tip[1]))]; // 타고 갈 자리가 여기보다 위험하면 피하지 않고 걷는다. 적이 모인 곳이면 일부러 뛰어든다
    if (jump && p.ready > 0 && !blind) { const n = s.foes.filter((f) => f.state !== "born" && R.ridden(R.mark(f), p.x, p.y, jump[0], jump[1]) < f.r + .5).length; if (n && D.every((a) => a.t > .5 || !hits(s, a, jump[0], jump[1], ls)) && rnd() < .3 + skill.pick * .5) { out.dash = true; return out; } }
    if (!blind && p.ready > 0 && !(jump && risk(jump[0], jump[1]) > risk(p.x, p.y))) for (const a of D) if (a.kind !== "nail" && a.t < .2 + skill.react * .5 && hits(s, a, p.x, p.y, ls)) { let g = null; for (let i = 0; i < 12; i++) { const q = i / 12 * 6.283, x = p.x + Math.cos(q) * 2.6, y = p.y + Math.sin(q) * 2.6; if (Math.abs(x) > R.HX || Math.abs(y) > R.HY) continue; const n = risk(x, y); if (!g || n < g[0]) g = [n, q]; } if (g) { out.x = Math.cos(g[1]); out.y = Math.sin(g[1]); inp = { x: out.x, y: out.y }; } out.dash = true; break; }
    return out;
  };
}
export function play(seed, skill, opt, limit = 1500) {
  const s = R.create(seed, opt), rnd = R.random(seed ^ 0x5bd1e995), go = skill ? pilot(skill, rnd) : () => ({ x: 0, y: 0 }); s.path = [];
  while (!s.over && s.t < limit) { if (s.phase === "pick") { s.path.push(s.hp); R.choose(s, pickRelic(s, skill?.pick ?? 0, rnd)); continue; } if (s.phase === "door") { R.pass(s, Math.floor(rnd() * 2)); continue; } R.tick(s, go(s, DT), DT); }
  return s;
}
export const median = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];
