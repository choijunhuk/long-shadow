// 조작: 자판과 마우스, 그리고 폰의 왼손 막대와 오른손 단추
import { el } from "./kit.js";
import { SVG } from "./icons.js";
const MOVE = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] }; // 한글 입력 상태에서도 되게 자판 위치로 본다
const DO = { KeyJ: "cut", KeyX: "cut", Space: "dash", KeyK: "dash", ShiftLeft: "dash", ShiftRight: "dash", KeyE: "lamp", KeyL: "lamp", KeyF: "lamp" };

export function makeInput(k, active, aim) {
  const held = new Set(), want = { cut: false, dash: false, lamp: false }, stick = { id: null, x: 0, y: 0, ox: 0, oy: 0 }, dom = k.board.querySelector("canvas"), pad = el("div", "pad", k.root, `<i class="base"><i class="knob"></i></i>`), base = pad.firstChild, knob = base.firstChild, keys = {}; let last = "key", mouse = null;
  const box = el("div", "touch", k.foot); for (const [n, label] of [["lamp", "불"], ["dash", "피하기"], ["cut", "베기"]]) { const b = keys[n] = el("button", "tb " + n, box, `${SVG[n]}<span>${label}</span>`); b.type = "button"; b.addEventListener("pointerdown", (e) => { e.preventDefault(); if (active()) want[n] = true; }); b.addEventListener("click", (e) => { if (!e.detail && active()) want[n] = true; }); b.addEventListener("contextmenu", (e) => e.preventDefault()); }
  const drop = () => { stick.id = null; stick.x = stick.y = 0; pad.classList.remove("on"); }, clear = () => { held.clear(); want.cut = want.dash = want.lamp = false; drop(); };
  k.listen(window, "keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || !active()) return; const on = e.target.tagName; if (MOVE[e.code]) { e.preventDefault(); held.add(e.code); last = "key"; if (document.activeElement !== dom) k.focus(); }
    else if (DO[e.code] && !(e.code === "Space" && /^(BUTTON|A|INPUT)$/.test(on))) { e.preventDefault(); if (!e.repeat) want[DO[e.code]] = true; last = "key"; }
  }, { capture: true });
  k.listen(window, "keyup", (e) => held.delete(e.code)); k.listen(window, "blur", clear);
  k.listen(dom, "pointerdown", (e) => {
    if (!active()) return; if (e.pointerType !== "touch") { mouse = e; last = "mouse"; if (e.button === 0) want.cut = true; if (e.button === 2) want.dash = true; return; }
    last = "touch"; const b = dom.getBoundingClientRect(); if (stick.id !== null) return; if (e.clientX - b.left > b.width * .62) return; stick.id = e.pointerId; try { dom.setPointerCapture(e.pointerId); } catch {} stick.ox = e.clientX - b.left; stick.oy = e.clientY - b.top; base.style.transform = `translate(${stick.ox}px, ${stick.oy}px)`; knob.style.transform = ""; pad.classList.add("on");
  });
  k.listen(dom, "pointermove", (e) => { if (e.pointerType !== "touch") { mouse = e; return; } if (e.pointerId !== stick.id) return; const b = dom.getBoundingClientRect(); let x = e.clientX - b.left - stick.ox, y = e.clientY - b.top - stick.oy; const d = Math.hypot(x, y), R = 52; if (d > R) { x *= R / d; y *= R / d; } knob.style.transform = `translate(${x}px, ${y}px)`; const m = Math.min(1, d / R); stick.x = m < .18 ? 0 : x / R; stick.y = m < .18 ? 0 : y / R; });
  for (const t of ["pointerup", "pointercancel", "lostpointercapture"]) k.listen(dom, t, (e) => { if (e.pointerId === stick.id) drop(); }); k.listen(dom, "contextmenu", (e) => e.preventDefault());
  return {
    keys, clear, get touch() { return last === "touch"; },
    /** 이번 순간의 조작. 누른 것은 한 번만 돌려준다 */
    read() {
      let x = stick.x, y = stick.y; for (const c of held) { x += MOVE[c][0]; y += MOVE[c][1]; } const n = Math.hypot(x, y); if (n > 1) { x /= n; y /= n; }
      if (want.dash && !n && last === "mouse" && mouse) { const d = aim(mouse); if (d) { x = d[0]; y = d[1]; } } // 서 있을 때 오른쪽 단추로 피하면 마우스 쪽으로 간다
      const out = { x, y, ...want }; want.cut = want.dash = want.lamp = false; return out;
    },
  };
}
