// 직접 그린 작은 그림들
const I = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">${d}</svg>`, F = 'fill="currentColor" stroke="none"';
export const SVG = {
  life: I(`<path d="M12 2.5c4.5 5 6.5 8 6.5 11.700a6.5 6.5 0 0 1-13 0c0-3.7 2-6.7 6.5-11.700z" ${F}/>`),
  cut: I(`<path d="M3 20C8 19 17 13 21 3c-1 9-7 16-18 17z" ${F}/><path d="M5 12c2.5-1 5-3 7-6"/>`),
  dash: I('<path d="M3 8h7M2 12h9M3 16h7M13 6l6 6-6 6"/>'),
  lamp: I('<path d="M8 8h8l1.5 9h-11zM9 8V6h6v2M12 6V3M9 20h6"/><path d="M12 11v3" stroke-width="2.6"/>'),
  charm: I('<path d="M7 3h10v18l-5-3-5 3z"/><path d="M10 8h4M12 6.500v6M10 12.500h4"/>'),
  skull: I(`<path d="M12 3a8 8 0 0 0-8 8c0 2.7 1.3 4.7 3 5.900V20h10v-3.100c1.7-1.2 3-3.2 3-5.900a8 8 0 0 0-8-8zM8.8 13.800a2 2 0 1 1 0-4 2 2 0 0 1 0 4zm6.4 0a2 2 0 1 1 0-4 2 2 0 0 1 0 4z" ${F} fill-rule="evenodd"/>`),
};
/** 손질마다 도장에 새길 한 글자 */
export const SEAL = { tall: "높", wide: "넓", tip: "날", oil: "기름", close: "밑", spark: "티", chill: "찬", kick: "굴", dark: "진", ink: "먹", spread: "번", soak: "스", twice: "겹", many: "갈래", fly: "반디", after: "남", slide: "밟", step: "신", trail: "젖", brush: "붓", long: "획", slow: "숨", back: "되", breath: "고름", pull: "끌", wick: "심", lune: "월", again: "재", rain: "먹비", night: "밤", cross: "어긋", swap: "갈아", tinder: "깃", life: "옷", charm: "부", moon: "달", blaze: "먹불", parade: "행렬", needle: "바늘", orbit: "떼", heal: "물" };
export const TINT = { 길이: "#7fb8ff", 불: "#ffb055", 먹: "#a8b4d8", 겹침: "#c79bff", 걸음: "#7fe0c0", 붓: "#e8dcc0", 끊기: "#ff8a70", 몸: "#ff9aa4", 짝: "#ffd76a" };
