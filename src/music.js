// 음악: 느린 오음계. 거문고 같은 낮은 줄과 북으로 시작해, 위험할수록 장단이 촘촘해진다
const hz = (n) => 440 * 2 ** ((n - 69) / 12), ROOT = [38, 38, 41, 36], UP = [[62, 65, 69, 72], [62, 67, 69, 74], [60, 65, 69, 72], [60, 64, 67, 72]];
const TUNE = [74, 0, 0, 72, 0, 0, 69, 0, 0, 0, 67, 0, 69, 0, 0, 0, 0, 0, 65, 0, 67, 0, 62, 0, 74, 0, 0, 77, 0, 0, 76, 0, 72, 0, 0, 0, 69, 0, 72, 0, 67, 0, 0, 0, 0, 0, 0, 0], DRUM = [3, 0, 0, 1, 0, 1, 2, 0, 0, 1, 1, 0]; // 열두 칸 장단
export const track = {
  length: (scene) => ({ title: .21, rest: .2, fight: .152, boss: .128, dawn: .23 }[scene] ?? .16),
  play(v, i, t, heat, scene) {
    const s = i % 12, bar = Math.floor(i / 12), q = (bar >> 1) % 4, root = ROOT[q], up = UP[q], tune = TUNE[i % 48], calm = scene === "title" || scene === "rest" || scene === "dawn";
    if (s === 0 && bar % 2 === 0) v.pad(up.slice(0, 3).map((n) => hz(n - (scene === "dawn" ? 0 : 12))), t, scene === "dawn" ? .034 : .026, calm ? 5 : 3.8, scene === "dawn" ? 1400 : 380 + heat * 800);
    if (tune && (calm ? bar % 8 < 6 : Math.floor(i / 48) % 3 === 1)) { v.pluck(hz(tune), t, calm ? .06 : .045, 1.3, calm ? 1500 : 2100); if (scene === "dawn") v.bell(hz(tune + 12), t, .025, 2); }
    if (s === 0 || s === 7) v.pluck(hz(root), t, calm ? .1 : .13, .9, 560); if (calm) { if (s === 0 && bar % 4 === 0) v.drum(40, t, .22, .9); return; }
    const d = DRUM[s]; if (d === 3) v.drum(44, t, .42, .5); if (d === 2) v.drum(58, t, .26, .3); if (d === 1 && heat > .15) { v.tick(t, .05 + heat * .06, 2600, .05); v.wood(760, t, .05 + heat * .04); }
    if (heat > .3 && s % 2 === 0) v.bass(hz(root + (s === 6 ? 7 : 0)), t, .05 + heat * .07, .14); if (heat > .5 && s % 3 === 1) v.pluck(hz(up[(s + bar) % 4] + 12), t, .03 + heat * .02, .2, 2400 + heat * 1500);
    if (scene === "boss") { if (s % 3 === 0) v.drum(s ? 62 : 36, t, .3, .3); if (s === 0) v.pluck(hz(root - 12), t, .2, 1.2, 420); if (bar % 4 === 3 && s > 7) v.drum(70 + s * 5, t, .22, .12); }
  },
};
