// 방의 생김새와 물결. 한 칸 1은 사람 어깨 너비 두 개쯤이다
export const HX = 9, HY = 5.6, ROOMS = 9, LEVELS = 5;
/** 불의 종류. z 높이가 낮을수록 그림자가 길고, power가 셀수록 진하다 */
export const LAMPS = { pole: { z: 3.2, R: 9.5, power: 1.05, r: .16 }, stone: { z: 2.6, R: 8.5, power: 1, r: .34 }, low: { z: 1.0, R: 6.2, power: .85, r: .26 } };
// [종류, x, y, 켜짐]
const LAYOUTS = [
  { lamps: [["stone", 0, -1.6, 1]], pillars: [] },
  { lamps: [["stone", -4.4, 0, 1], ["stone", 4.4, 0, 0]], pillars: [[0, -2.8, .45], [0, 2.8, .45]] },
  { lamps: [["pole", -5.6, -2.6, 1], ["low", 1.2, .8, 1]], pillars: [[-1.6, -.8, .45], [4.6, -2.2, .45]] },
  { lamps: [["stone", 0, 0, 1], ["low", -5.6, 2.6, 0], ["low", 5.6, -2.6, 0]], pillars: [[-3.6, -1.9, .45], [3.6, 1.9, .45]] },
  { lamps: [["pole", 5.8, 2.6, 1], ["pole", -5.8, -2.6, 1]], pillars: [[-2.4, 1.7, .45], [2.4, -1.7, .45], [0, 0, .55]] },
  { lamps: [["low", -3, 0, 1], ["low", 3, 0, 1], ["stone", 0, -3.4, 0]], pillars: [[-6, -2.2, .45], [6, 2.2, .45]] },
  { lamps: [["stone", -3.4, -2, 1], ["stone", 3.4, 2, 0], ["low", 0, 0, 0]], pillars: [[3.4, -2.4, .45], [-3.4, 2.4, .45]] },
  { lamps: [["pole", 0, -3, 1], ["stone", -5.4, 2, 0], ["stone", 5.4, 2, 0]], pillars: [[-2.6, 0, .5], [2.6, 0, .5]] },
];
const THRONE = { lamps: [["stone", -5.8, 0, 1], ["stone", 5.8, 0, 1]], pillars: [[-3, -2.4, .55], [3, -2.4, .55], [-3, 2.4, .55], [3, 2.4, .55]] };
export const themeOf = (depth) => depth >= ROOMS ? "terrace" : depth >= 7 ? "snow" : depth >= 5 ? "hall" : depth >= 3 ? "bamboo" : "court";

/** 처음 만나는 방에서는 그 적이 꼭 나온다 */
const DEBUT = { 1: "husk", 2: "snuffer", 3: "bearer", 4: "nailer", 5: "lurker", 6: "totem" };
const COST = { husk: 1, snuffer: 1.4, bearer: 2, nailer: 1.8, lurker: 1.6, totem: 3.2 };
export const isElite = (depth) => depth === 4 || depth === 8;

export function plan(depth, level, rnd) {
  if (depth >= ROOMS) return { ...THRONE, waves: [["boss"]] };
  // 앞의 네 방은 배우기 좋은 차례로, 뒤의 네 방은 섞어서 나온다
  const layout = LAYOUTS[depth <= 4 ? depth - 1 : 4 + Math.floor(rnd() * 4)], pool = Object.entries(DEBUT).filter(([d]) => d <= depth).map(([, t]) => t);
  const waves = [], n = depth === 1 ? 2 : depth <= 4 ? 3 : 4; let bearers = 0;
  for (let w = 0; w < n; w++) {
    let left = .8 + depth * 1.5 + (level - 1) * .5 + w * .55; const list = [];
    if (w === (depth === 1 ? 0 : 1) && DEBUT[depth]) { list.push(DEBUT[depth]); left -= COST[DEBUT[depth]]; }
    if (w === n - 1 && isElite(depth)) { list.push(depth === 4 ? "BIGhusk" : "BIGtotem"); left -= 3; }
    while (left > .6 && list.length < 8) {
      const can = pool.filter((t) => COST[t] <= left + .5 && !(t === "bearer" && list.includes("bearer")) && !(t === "totem" && list.filter((q) => q.endsWith("totem")).length > 0)); if (!can.length) break;
      const t = rnd() < .42 ? "husk" : can[Math.floor(rnd() * can.length)]; if (!can.includes(t)) break; list.push(t); left -= COST[t]; if (t === "bearer") bearers++;
    }
    waves.push(list);
  }
  return { lamps: layout.lamps.map((l) => [...l]), pillars: layout.pillars, waves };
}
