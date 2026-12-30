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
/** 방마다 고를 수 있는 풍경. 여럿이면 판마다 다르다 */
const SCENES = [[], ["court"], ["rain", "bamboo"], ["bamboo", "rain"], ["pond"], ["hall"], ["snow", "rain", "bamboo"], ["snow", "pond"], ["hall", "pond", "court"], ["terrace"]];
export const themeOf = (depth, rnd, last) => { const l = SCENES[depth].filter((q) => q !== last); return l[Math.floor(rnd() * l.length)]; };

/** 처음 만나는 방에서는 그 적이 꼭 나온다 */
const DEBUT = { 1: "husk", 2: "snuffer", 3: "bearer", 4: "nailer", 5: "lurker", 6: "totem", 7: "mirror" };
const COST = { husk: 1, snuffer: 1.4, bearer: 2, nailer: 1.8, lurker: 1.6, totem: 3.2, mirror: 3 };
export const isElite = (depth) => depth === 4 || depth === 8;

/** 방의 성질. 다음 방으로 가는 문 두 개에 하나씩 걸린다. gift는 그 방을 비웠을 때 더 받는 것 */
export const TRAITS = {
  calm: { name: "고요한 방", what: "별다른 일이 없습니다", gift: null },
  sway: { name: "흔들리는 등", what: "등이 흔들려 그림자도 저절로 흔들립니다", gift: "four" },
  wind: { name: "바람 드는 방", what: "이따금 바람이 불 하나를 끕니다", gift: "sip" },
  crowd: { name: "북적이는 방", what: "적이 많은 대신 약합니다", gift: "four" },
  moth: { name: "나방 떼", what: "나방이 불에 모여 빛을 갉아먹습니다", gift: "sip" },
  dim: { name: "캄캄한 방", what: "불이 모두 꺼져 있습니다", gift: "pair" },
};
export const GIFT = { four: "손질 넷 중에서 고릅니다", sip: "체력을 하나 더 회복합니다", pair: "짝이 되는 손질이 잘 나옵니다" };
/** 문이 갈라지는 방: 셋째, 다섯째, 여섯째, 일곱째 앞 */
export const forks = (depth) => [3, 5, 6, 7].includes(depth);

/** 한 물결의 무게. 물결을 늘린 만큼 하나하나는 가볍다 */
const LOAD = .88;
export function plan(depth, level, rnd, trait = "calm") {
  if (depth >= ROOMS) return { ...THRONE, waves: [["boss"]] };
  // 앞의 네 방은 배우기 좋은 차례로, 뒤의 네 방은 섞어서 나온다
  const layout = LAYOUTS[depth <= 4 ? depth - 1 : 4 + Math.floor(rnd() * 4)], pool = Object.entries(DEBUT).filter(([d]) => d <= depth).map(([, t]) => t);
  const waves = [], n = depth === 1 ? 3 : depth <= 4 ? 4 : 5;
  for (let w = 0; w < n; w++) {
    if (depth === 4 && w === n - 1) { waves.push(["gloom"]); continue; }
    let left = LOAD * (.8 + depth * 1.24 + (level - 1) * .4 + w * .55 + (depth > 6 ? .7 : 0)) * (trait === "crowd" ? 1.4 : 1); const list = [];
    if (w === (depth === 1 ? 0 : 1) && DEBUT[depth]) { list.push(DEBUT[depth]); left -= COST[DEBUT[depth]]; }
    if (w === n - 1 && isElite(depth)) { list.push("BIGtotem"); left -= 3; }
    while (left > .6 && list.length < (trait === "crowd" ? 11 : 8)) {
      const can = pool.filter((t) => COST[t] <= left + .5 && !((t === "bearer" || t === "mirror") && list.includes(t)) && !(t === "totem" && list.filter((q) => q.endsWith("totem")).length > 0)); if (!can.length) break;
      const t = rnd() < .42 ? "husk" : can[Math.floor(rnd() * can.length)]; if (!can.includes(t)) break; list.push(t); left -= COST[t];
    }
    if (trait === "moth" || depth > 4 && rnd() < .12) for (let i = 0; i < (trait === "moth" ? 3 : 2); i++) list.push("moth"); waves.push(list);
  }
  return { lamps: layout.lamps.map(([type, x, y, lit]) => [trait === "sway" ? "pole" : type, x, y, trait === "dim" ? 0 : lit]), pillars: layout.pillars, waves };
}
