// 직접 그린 작은 그림들
const I = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">${d}</svg>`, F = 'fill="currentColor" stroke="none"';
export const SVG = {
  life: `<svg viewBox="0 0 24 37" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M12 0v5" stroke-width="1.6"/><path d="M7.500 7.200c2.800-1.700 6.300-1.700 9 0" stroke-width="2.4"/><path d="M6.500 8.500C3 13 3.200 20.500 6.800 25.500c3.200 1.100 7.300 1.100 10.400 0C20.800 20.500 21 13 17.500 8.500c-3.400-1.200-7.600-1.200-11 0z" fill="currentColor" fill-opacity=".34" stroke-width="1.7"/><path class="wick" d="M12 12c2.500 3 3.400 4.700 3.400 6.700a3.400 3.400 0 0 1-6.800 0c0-2 .9-3.700 3.400-6.700z" fill="currentColor" stroke="none"/><path d="M8.200 27.500c2.400.7 5.200.7 7.600 0M12 28v7" stroke-width="1.7"/></svg>`,
  cut: I(`<path d="M3 20C8 19 17 13 21 3c-1 9-7 16-18 17z" ${F}/><path d="M5 12c2.5-1 5-3 7-6"/>`),
  dash: I('<path d="M3 8h7M2 12h9M3 16h7M13 6l6 6-6 6"/>'),
  lamp: I('<path d="M8 8h8l1.5 9h-11zM9 8V6h6v2M12 6V3M9 20h6"/><path d="M12 11v3" stroke-width="2.6"/>'),
  charm: I('<path d="M7 3h10v18l-5-3-5 3z"/><path d="M10 8h4M12 6.500v6M10 12.500h4"/>'),
  wall: I('<path d="M8 21V6l4-3 4 3v15M6 21h12"/><path d="M2 11h5M17 11h5" stroke-dasharray="2 2.500"/>'),
  dim: I('<path d="M9 9h6l1 8H8zM12 9V5M4 4l16 16"/>'),
  near: I('<path d="M3 19c5 0 8-3 9-7M21 5v14M15 12h3"/><path d="M13 12h.1" stroke-width="3"/>'),
  body: I('<path d="M2.500 12C6 6.500 18 6.500 21.500 12 18 17.500 6 17.500 2.500 12z"/><path d="M12 12h.1" stroke-width="5"/>'),
  skull: I(`<path d="M12 3a8 8 0 0 0-8 8c0 2.7 1.3 4.7 3 5.900V20h10v-3.100c1.7-1.2 3-3.2 3-5.900a8 8 0 0 0-8-8zM8.8 13.800a2 2 0 1 1 0-4 2 2 0 0 1 0 4zm6.4 0a2 2 0 1 1 0-4 2 2 0 0 1 0 4z" ${F} fill-rule="evenodd"/>`),
};
/** 손질마다 도장에 새길 한 글자 */
export const SEAL = { tall: "높", wide: "넓", tip: "날", oil: "기름", close: "밑", spark: "티", chill: "찬", kick: "굴", dark: "진", ink: "먹", spread: "번", soak: "스", twice: "겹", many: "갈래", fly: "반디", after: "남", slide: "밟", step: "신", trail: "젖", brush: "붓", long: "획", slow: "숨", back: "되", breath: "고름", pull: "끌", wick: "심", lune: "월", again: "재", rain: "먹비", night: "밤", cross: "어긋", swap: "탐", tinder: "깃", life: "옷", charm: "부", moon: "달", blaze: "먹불", parade: "행렬", needle: "바늘", orbit: "떼", heal: "물" };
export const TINT = { 길이: "#7fb8ff", 불: "#ffb055", 먹: "#a8b4d8", 겹침: "#c79bff", 걸음: "#7fe0c0", 붓: "#e8dcc0", 끊기: "#ff8a70", 몸: "#ff9aa4", 짝: "#ffd76a" };
