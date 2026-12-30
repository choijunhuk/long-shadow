// 무대의 뼈대: 그림자 도장, 안개, 후처리. 게임 규칙은 모른다
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { Pass, FullScreenQuad } from "three/addons/postprocessing/Pass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { LIGHTS, NOISE, MAXL, WX, WY } from "./glsl.js";
export { THREE };

/** 이어 붙여도 티가 안 나는 잡음 그림. R은 구름, G는 잔 구름, B는 흰 잡음, A는 금 */
function noiseMap(n = 256) {
  const data = new Uint8Array(n * n * 4), hash = (x, y, k) => { const v = Math.sin(x * 127.1 + y * 311.7 + k * 74.7) * 43758.5453; return v - Math.floor(v); }, sm = (t) => t * t * (3 - 2 * t);
  const oct = (u, v, f, k) => { const x = u * f, y = v * f, i = Math.floor(x), j = Math.floor(y), a = sm(x - i), b = sm(y - j), h = (p, q) => hash((i + p) % f, (j + q) % f, k); return (h(0, 0) * (1 - a) + h(1, 0) * a) * (1 - b) + (h(0, 1) * (1 - a) + h(1, 1) * a) * b; };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x / n, v = y / n, a = oct(u, v, 4, 1) * .5 + oct(u, v, 8, 2) * .26 + oct(u, v, 16, 3) * .14 + oct(u, v, 32, 4) * .1, b = oct(u, v, 16, 5) * .45 + oct(u, v, 32, 6) * .3 + oct(u, v, 64, 7) * .25, c = Math.abs(oct(u, v, 6, 8) * .6 + oct(u, v, 13, 9) * .4 - .5) * 2; data.set([a * 255, b * 255, hash(x, y, 11) * 255, Math.min(1, c * 4) * 255], (y * n + x) * 4); }
  const t = new THREE.DataTexture(data, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

/** 그림자 도장: 불 하나가 색 하나를 맡고, 규칙이 구한 원들의 껍질을 그대로 칠한다 */
function makeSheets(r, size) {
  const cam = new THREE.OrthographicCamera(-WX, WX, WY, -WY, -1, 1), scene = new THREE.Scene(), CAP = 12000, SEG = 14, sets = {};
  const V = "attribute vec4 ch; varying vec4 k; void main(){ k = ch; gl_Position = projectionMatrix * vec4(position.xy, 0., 1.); }", F = "varying vec4 k; void main(){ gl_FragColor = k; }";
  const paint = new THREE.ShaderMaterial({ vertexShader: V, fragmentShader: F, depthTest: false, depthWrite: false, transparent: true, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor, blendEquationAlpha: THREE.MaxEquation });
  const erase = new THREE.ShaderMaterial({ vertexShader: V, fragmentShader: F, depthTest: false, depthWrite: false, transparent: true, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.ZeroFactor, blendDst: THREE.OneMinusSrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor });
  const layer = (order, mat) => { const g = new THREE.BufferGeometry(), pos = new THREE.BufferAttribute(new Float32Array(CAP * 3), 3), ch = new THREE.BufferAttribute(new Float32Array(CAP * 4), 4); pos.usage = ch.usage = THREE.DynamicDrawUsage; g.setAttribute("position", pos); g.setAttribute("ch", ch); const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = order; return { m, pos, ch, n: 0 }; };
  const A = layer(0, paint), B = layer(1, erase); scene.add(A.m, B.m);
  const target = () => { const t = new THREE.WebGLRenderTarget(size, Math.round(size * WY / WX), { depthBuffer: false, samples: 4, generateMipmaps: false }); t.texture.colorSpace = THREE.NoColorSpace; return t; };
  for (const k of ["all", "mine", "foe"]) sets[k] = [target(), target()];
  const CS = Array.from({ length: SEG * 2 + 1 }, (_, i) => [Math.cos(i * Math.PI / SEG), Math.sin(i * Math.PI / SEG)]);
  function put(L, slot, page, discs, v = 1) { // 이웃한 두 원의 껍질: 원 둘과 접선 사이의 네모
    if ((slot >> 2) !== page) return; const c = slot & 3, vert = (x, y) => { if (L.n >= CAP) return; L.pos.setXYZ(L.n, x, y, 0); L.ch.setXYZW(L.n++, c === 0 ? v : 0, c === 1 ? v : 0, c === 2 ? v : 0, c === 3 ? v : 0); };
    const disc = ([x, y, r]) => { for (let i = 0; i < SEG * 2; i++) { vert(x, y); vert(x + CS[i][0] * r, y + CS[i][1] * r); vert(x + CS[i + 1][0] * r, y + CS[i + 1][1] * r); } };
    for (let i = 0; i < discs.length; i++) { const b = discs[i]; disc(b); if (!i) continue; const a = discs[i - 1], dx = b[0] - a[0], dy = b[1] - a[1], h = Math.hypot(dx, dy), s = (a[2] - b[2]) / (h || 1); if (h < 1e-4 || Math.abs(s) >= 1) continue;
      const q = Math.sqrt(1 - s * s), ux = dx / h, uy = dy / h, e = [1, -1].map((g) => [ux * s - uy * q * g, uy * s + ux * q * g]), P = [[a, e[0]], [b, e[0]], [b, e[1]], [a, e[1]]].map(([o, n]) => [o[0] + n[0] * o[2], o[1] + n[1] * o[2]]); for (const j of [0, 1, 2, 0, 2, 3]) vert(...P[j]); }
  }
  return {
    sets, size,
    /** jobs: { all: [[slot, discs, 값]], mine: [...], foe: [...] }, wall: 기둥 그림자. mine과 foe에서는 기둥 그림자를 파낸다 */
    draw(jobs, wall, pages) {
      const old = r.getRenderTarget(), auto = r.autoClear, col = r.getClearColor(new THREE.Color()), al = r.getClearAlpha(); r.setClearColor(0, 0); r.autoClear = true;
      for (const k in sets) for (let page = 0; page < 2; page++) {
        const t = sets[k][page]; if (page >= pages && t.clean) continue; A.n = B.n = 0; if (page < pages) { for (const [slot, discs, v] of jobs[k]) put(A, slot, page, discs, v); for (const [slot, discs] of wall) if (k !== "foe" || !jobs.safe) put(k === "all" ? A : B, slot, page, discs); if (k === "foe" && jobs.safe) for (const [slot, discs] of wall) if (slot === jobs.safe.slot) put(A, slot, page, discs); } t.clean = page >= pages;
        for (const L of [A, B]) { L.m.geometry.setDrawRange(0, L.n); L.pos.needsUpdate = L.ch.needsUpdate = true; L.pos.clearUpdateRanges(); L.pos.addUpdateRange(0, L.n * 3); L.ch.clearUpdateRanges(); L.ch.addUpdateRange(0, L.n * 4); L.m.visible = L.n > 0; }
        r.setRenderTarget(t); r.render(scene, cam);
      }
      r.setRenderTarget(old); r.autoClear = auto; r.setClearColor(col, al);
    },
    dispose() { for (const k in sets) sets[k].forEach((t) => t.dispose()); A.m.geometry.dispose(); B.m.geometry.dispose(); paint.dispose(); erase.dispose(); },
  };
}

const QUAD = "varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }";
/** 장면을 그리고, 바닥에 깔린 안개를 시선을 따라 걸으며 더한다. 그림자 도장을 읽으므로 빛줄기와 그늘이 저절로 생긴다 */
class ScenePass extends Pass {
  constructor(scene, camera, uni, steps) {
    super(); this.scene = scene; this.camera = camera; this.needsSwap = true; this.steps = steps;
    this.main = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(4, 4) }); this.mist = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false });
    this.u = { ...uni, tD: { value: this.main.depthTexture }, inv: { value: new THREE.Matrix4() }, eye: { value: new THREE.Vector3() }, fogC: { value: new THREE.Color(.05, .08, .15) }, fogK: { value: 1 }, top: { value: 2.6 } };
    this.fog = new FullScreenQuad(new THREE.ShaderMaterial({ defines: { STEPS: steps }, uniforms: this.u, depthTest: false, depthWrite: false, vertexShader: QUAD, fragmentShader: `varying vec2 v; uniform sampler2D tD; uniform mat4 inv; uniform vec3 eye, fogC; uniform float t, fogK, top; uniform sampler2D mA, mB; ${LIGHTS}${NOISE}
      void main(){ float z = texture2D(tD, v).r; vec4 w = inv * vec4(v * 2. - 1., z * 2. - 1., 1.); vec3 end = w.xyz / w.w, d = end - eye; float len = length(d); d /= len;
        float a = d.y < -.001 ? (top - eye.y) / d.y : 0., b = min(len, a + 9.); if (z > .99999) b = a + 5.; if (b <= a) { gl_FragColor = vec4(0., 0., 0., 1.); return; } float st = (b - a) / float(STEPS), j = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233)) + t) * 43758.5453); vec3 c = vec3(0.); float tr = 1.;
        for (int s = 0; s < STEPS; s++) { vec3 p = eye + d * (a + (float(s) + j) * st); if (p.y < 0.) break; float low = exp(-p.y * 1.15), n = n1(p.xz * .035 + vec2(t * .006, p.y * .06 - t * .003)) * .75 + n1(p.xz * .09 - vec2(t * .011, 0.)) * .5; float den = low * smoothstep(.34, .86, n) * fogK; vec3 l = fogC * .6;
          for (int i = 0; i < ${MAXL}; i++) { if (uC[i].a < .01) continue; float g = lampAt(i, p.xz); if (g < .004) continue; vec3 q = vec3(uL[i].x, uL[i].z, uL[i].y) - p; l += uC[i].rgb * g * (1. - hidden(i, p)) * (.55 + 2.6 / (1. + dot(q, q) * 1.5)); }
          float k = den * st * .46; c += tr * l * k; tr *= exp(-k * .9); }
        if (end.y < .06) { vec4 a4 = texture2D(mA, sheet(end.xz)), b4 = texture2D(mB, sheet(end.xz)); float m = max(max(max(a4.r, a4.g), max(a4.b, a4.a)), max(b4.r, b4.g)); c *= 1. - m * .8; tr = mix(tr, 1., m * .8); } gl_FragColor = vec4(c, tr); }` }));
    this.mix = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: { a: { value: null }, m: { value: null }, px: { value: new THREE.Vector2() }, on: { value: steps ? 1 : 0 } }, depthTest: false, depthWrite: false, vertexShader: QUAD, fragmentShader: "varying vec2 v; uniform sampler2D a, m; uniform vec2 px; uniform float on; void main(){ vec3 c = texture2D(a, v).rgb; if (on > .5) { vec4 f = vec4(0.); for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) f += texture2D(m, v + vec2(x, y) * px * 1.3); f /= 9.; c = c * f.a + f.rgb; } gl_FragColor = vec4(c, 1.); }" }));
  }
  setSize(w, h) { this.main.setSize(w, h); this.mist.setSize(Math.max(1, w >> 1), Math.max(1, h >> 1)); this.mix.material.uniforms.px.value.set(2 / w, 2 / h); }
  render(r, write) {
    r.setRenderTarget(this.main); r.clear(); r.render(this.scene, this.camera); const M = this.mix.material.uniforms;
    if (M.on.value > .5) { this.u.eye.value.copy(this.camera.position); this.u.inv.value.multiplyMatrices(this.camera.matrixWorld, this.camera.projectionMatrixInverse); r.setRenderTarget(this.mist); this.fog.render(r); }
    M.a.value = this.main.texture; M.m.value = this.mist.texture; r.setRenderTarget(this.renderToScreen ? null : write); this.mix.render(r);
  }
  dispose() { this.main.dispose(); this.mist.dispose(); this.fog.material.dispose(); this.mix.material.dispose(); this.fog.dispose(); this.mix.dispose(); }
}
const GRADE = { uniforms: { tDiffuse: { value: null }, t: { value: 0 }, hurt: { value: 0 }, punch: { value: 0 }, dim: { value: 0 }, sat: { value: 1 }, cool: { value: new THREE.Color(.93, .98, 1.1) }, hot: { value: new THREE.Color(1.06, 1, .92) } }, vertexShader: QUAD.replace("vec4(position.xy, 0., 1.)", "projectionMatrix * modelViewMatrix * vec4(position, 1.)"),
  fragmentShader: `uniform sampler2D tDiffuse; uniform float t, hurt, punch, dim, sat; uniform vec3 cool, hot; varying vec2 v; void main(){ vec2 c = v - .5; float r = dot(c, c); vec2 o = c * (r * (.003 + hurt * .03) + punch * .007); vec3 k = vec3(texture2D(tDiffuse, v + o).r, texture2D(tDiffuse, v).g, texture2D(tDiffuse, v - o).b);
    float l = dot(k, vec3(.299, .587, .114)); k = mix(vec3(l), k, 1.08 * sat); k *= mix(cool, hot, smoothstep(.04, .55, l)); k = mix(k, k * k * (3. - 2. * k), .3); k *= 1. - smoothstep(.2, .72, r) * .5; k = mix(k, k * vec3(1.2, .3, .24) + vec3(.09, 0., 0.), hurt * smoothstep(.03, .4, r)); k *= 1. - dim; k += (fract(sin(dot(v * 917. + t, vec2(12.9898, 78.233))) * 43758.5453) - .5) * .014; gl_FragColor = vec4(k, 1.); }` };

export function makeStage(holder, { low = false, label = "" } = {}) {
  const r = new THREE.WebGLRenderer({ antialias: false, powerPreference: "high-performance" }), q = new URLSearchParams(location.search).get("q"); if (q) low = q === "low";
  r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.1; const dom = r.domElement; dom.tabIndex = 0; dom.setAttribute("role", "application"); dom.setAttribute("aria-label", label); holder.append(dom);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, 1, 140), sheets = makeSheets(r, low ? 1280 : 3072), noise = noiseMap();
  const uni = { uL: { value: Array.from({ length: MAXL }, () => new THREE.Vector4(0, 0, 2.6, 1)) }, uC: { value: Array.from({ length: MAXL }, () => new THREE.Vector4()) }, tA: { value: sheets.sets.all[0].texture }, tB: { value: sheets.sets.all[1].texture }, mA: { value: sheets.sets.mine[0].texture }, mB: { value: sheets.sets.mine[1].texture }, tN: { value: noise }, t: { value: 0 } };
  // 젖은 바닥에 비친 모습: 바닥 아래에서 올려다보는 카메라로 한 번 더 그린다
  const mirror = { rt: new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 2 }), cam: new THREE.PerspectiveCamera(), m: new THREE.Matrix4(), on: 0, hide: [] }, look = new THREE.Vector3(), bias = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1);
  mirror.draw = () => { const c = mirror.cam, v = scene.background; camera.updateMatrixWorld(); camera.getWorldDirection(look).add(camera.position); c.position.set(camera.position.x, -camera.position.y, camera.position.z); c.up.set(0, -1, 0); c.lookAt(look.x, -look.y, look.z); c.projectionMatrix.copy(camera.projectionMatrix); c.updateMatrixWorld(); mirror.m.copy(bias).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse); const was = mirror.hide.map((o) => o.visible); mirror.hide.forEach((o) => { o.visible = false; }); const old = r.getRenderTarget(); r.setRenderTarget(mirror.rt); r.clear(); r.render(scene, c); r.setRenderTarget(old); mirror.hide.forEach((o, i) => { o.visible = was[i]; }); scene.background = v; };
  const comp = new EffectComposer(r, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false })), pass = new ScenePass(scene, camera, uni, low ? 7 : 16), bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .5, .65, .82), grade = new ShaderPass(GRADE);
  comp.addPass(pass); comp.addPass(bloom); comp.addPass(new OutputPass()); comp.addPass(grade);
  let pr = Math.min(devicePixelRatio || 1, low ? 1.3 : 1.75), n = 0, spent = 0, step = 0; const fixed = !!q || /[?&]bench/.test(location.search);
  const size = (fit) => { const w = holder.clientWidth, h = holder.clientHeight; if (!w || !h) return; r.setPixelRatio(pr); r.setSize(w, h, false); comp.setPixelRatio(pr); comp.setSize(w, h); mirror.rt.setSize(Math.max(2, Math.round(w * pr * .5)), Math.max(2, Math.round(h * pr * .5))); camera.aspect = w / h; fit?.(w / h); camera.updateProjectionMatrix(); };
  return { r, scene, camera, mirror, comp, bloom, pass, sheets, noise, uni, low, grade: grade.uniforms, size,
    /** 느린 기기에서는 해상도를 낮추고, 그래도 느리면 안개를 걷고, 끝으로 빛 번짐을 끈다 */
    watch(dt, fit) { if (fixed) return; spent += dt; if (++n < 60) return; const a = spent / n; n = spent = 0; if (a < .0235) return; if (pr > 1.05) pr = Math.max(1, pr * .78); else if (step === 0) { step = 1; pass.mix.material.uniforms.on.value = 0; mirror.off = true; } else if (pr > .62) pr *= .82; else if (step === 1) { step = 2; bloom.enabled = false; } else return; size(fit); },
    dispose() { mirror.rt.dispose(); pass.dispose(); bloom.dispose(); comp.dispose(); sheets.dispose(); noise.dispose(); r.dispose(); } };
}
