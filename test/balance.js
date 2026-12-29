// npm run balance: 실력과 단계별로 어디까지 가는지 표로 보여 준다. node test/balance.js 판수 단계 갓
import { play, median, SKILL } from "./bots.js";
const n = +process.argv[2] || 100, level = +process.argv[3] || 1, hat = process.argv[4] || "gat", rows = {};
for (const [name, skill] of [["가만히", null], ...Object.entries(SKILL)]) {
  const r = Array.from({ length: skill ? n : 20 }, (_, i) => play(i * 77 + 3, skill, { level, hat }, skill ? 1500 : 200)), at = {}; r.forEach((s) => { if (!s.won) at[s.depth] = (at[s.depth] ?? 0) + 1; });
  rows[name] = { "닿은 방": median(r.map((s) => s.depth)), "걸린 시간(분)": (median(r.map((s) => s.t)) / 60).toFixed(1), "벤 적": median(r.map((s) => s.kills)), 끊기: median(r.map((s) => s.parries)), 이긴판: Math.round(r.filter((s) => s.won).length / r.length * 100) + "%", "쓰러진 방": Object.entries(at).map(([d, c]) => `${d}:${c}`).join(" ") };
}
console.table(rows);
