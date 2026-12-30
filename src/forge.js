// 모양 빚기: 조각을 색칠해 한 덩어리로 합치고, 규칙과 같은 불빛을 받는 재질을 만든다
import { THREE } from "./stage.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { LIGHTS, NOISE, MAXL } from "./glsl.js";

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color();
/** 조각을 모은다. put(도형, 색, [x,y,z], [rx,ry,rz], 크기) */
export function forge() {
  const list = [];
  const api = {
    put(geo, color, at = [0, 0, 0], rot = [0, 0, 0], size = 1, shade = 0) {
      const g = (geo.index ? geo.toNonIndexed() : geo.clone()); for (const k of Object.keys(g.attributes)) if (k !== "position" && k !== "normal") g.deleteAttribute(k); const s = Array.isArray(size) ? size : [size, size, size]; g.applyMatrix4(M.compose(P.set(...at), Q.setFromEuler(E.set(...rot)), S.set(...s)));
      const n = g.attributes.position.count, c = new Float32Array(n * 3); C.set(color); g.computeBoundingBox(); const lo = g.boundingBox.min.y, h = g.boundingBox.max.y - lo || 1; for (let i = 0; i < n; i++) { const k = 1 - shade * (1 - (g.attributes.position.getY(i) - lo) / h); c[i * 3] = C.r * k; c[i * 3 + 1] = C.g * k; c[i * 3 + 2] = C.b * k; } g.setAttribute("color", new THREE.BufferAttribute(c, 3)); list.push(g); return api;
    },
    get empty() { return !list.length; },
    geo() { const g = mergeGeometries(list); list.forEach((q) => q.dispose()); list.length = 0; g.computeBoundingSphere(); return g; },
    mesh(mat) { return new THREE.Mesh(api.geo(), mat); },
  };
  return api;
}
export const box = (x, y, z) => new THREE.BoxGeometry(x, y, z), tube = (a, b, h, n = 12, open = false) => new THREE.CylinderGeometry(a, b, h, n, 1, open), ball = (r, a = 14, b = 10) => new THREE.SphereGeometry(r, a, b);
/** [높이, 반지름] 목록을 돌려 만든 몸. 규칙의 몸과 같은 숫자를 쓴다 */
export function lathe(body, n = 28, fold = 0, folds = 9) {
  const pts = body.map(([z, r]) => new THREE.Vector2(Math.max(.001, r), z)), g = new THREE.LatheGeometry(pts, n); if (fold) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), k = 1 - fold * (.5 + .5 * Math.cos(a * folds)) * Math.max(0, 1 - y / body[body.length - 1][0]); p.setXYZ(i, x * k, y, z * k); } } g.computeVertexNormals(); return g;
}

/** 규칙과 같은 불을 받는 재질. own이면 도장 대신 제 몫의 가림(vis)을 쓴다(제 그림자에 제가 가려지지 않게) */
export function lit(uni, { own = false, rough = .85, metal = 0, stain = .5, side = THREE.FrontSide, rim = 0, moss = 0, snow = 0, glowBack = 0 } = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, metalness: metal, side }), u = { vis: { value: new Float32Array(MAXL).fill(1) }, rimC: { value: new THREE.Color(0x8fb8ff) }, rimP: { value: rim }, flash: { value: 0 }, gone: { value: 0 }, lift: { value: 0 }, side: { value: 0 }, slit: { value: 0 }, dusk: { value: 0 }, cutN: { value: new THREE.Vector3(0, 1, 0) }, cutO: { value: new THREE.Vector3() }, veil: { value: 0 }, sway: { value: new THREE.Vector3() } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uni, u);
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vW, vL, vNw; uniform vec3 sway; uniform float t;").replace("#include <begin_vertex>", `#include <begin_vertex>\nvL = position; ${own ? "{ float low = clamp(1. - position.y / 1.15, 0., 1.); low *= low; transformed.xz += sway.xy * low; transformed.x += sin(t * 5. + position.y * 5. + position.z * 4.) * .02 * low * (1. + sway.z * 3.); }" : ""}`)
      .replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\n{ vec4 qq = vec4(transformed, 1.);\n#ifdef USE_INSTANCING\nqq = instanceMatrix * qq;\n#endif\nvW = (modelMatrix * qq).xyz; vec3 nn = objectNormal;\n#ifdef USE_INSTANCING\nnn = mat3(instanceMatrix) * nn;\n#endif\nvNw = normalize(mat3(modelMatrix) * nn); }");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vW, vL, vNw; uniform float vis[${MAXL}]; uniform vec3 rimC; uniform float rimP, flash, gone, veil, lift, side, slit, dusk, t; uniform sampler2D mA, mB; float sh = 0.; uniform vec3 cutN, cutO; float gash = 0.; ${LIGHTS} float shaded(int i, vec3 p){ float h = uL[i].z; if (p.y > h - .1) return 0.; vec2 q = uL[i].xy + (p.xz - uL[i].xy) * h / (h - p.y), u = sheet(clamp(q, vec2(-13.9, -9.9), vec2(13.9, 9.9))); return i < 4 ? pick(texture2D(mA, u), vec4(0.), i) : pick(vec4(0.), texture2D(mB, u), i); } ${NOISE}`)
      .replace("#include <map_fragment>", `#include <map_fragment>
        vec3 qv = ${own ? "vL" : "vW"}; float gr = n2(qv.xy * .37 + qv.z * .31) * .5 + n2(qv.zy * .41) * .5, cl = n1(qv.xz * .11 + qv.y * .07); diffuseColor.rgb *= mix(1., .5 + gr * .75 + cl * .3, ${stain.toFixed(2)});
        ${moss ? `diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.09, .13, .05) * (.6 + gr), smoothstep(.5, .72, cl + vNw.y * .12) * ${moss.toFixed(2)});` : ""}${snow ? `diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.72, .78, .88), smoothstep(.35, .7, vNw.y + (gr - .5) * .5) * ${snow.toFixed(2)});` : ""}
        if (side != 0.) { float d = dot(cutN, vW - cutO) * side + (n2(vL.xy * .8) - .5) * .07; if (d < 0.) discard; gash = smoothstep(.075, .0, d); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.004, .005, .012), smoothstep(.22, .05, d)); }
        if (gone > 0.) { float b = n2(vL.xy * .6 + vL.z * .4) - gone * 1.2; if (b < 0.) discard; diffuseColor.rgb = mix(vec3(.01, .012, .025), diffuseColor.rgb, smoothstep(0., .35, b) * (1. - gone)); }
        if (veil > 0.) { if (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) < veil) discard; }`)
      .replace("#include <lights_fragment_begin>", `#include <lights_fragment_begin>
        { IncidentLight dl; dl.visible = true; for (int i = 0; i < ${MAXL}; i++) { float g = lampAt(i, vW.xz); if (g < .001) continue; ${own ? "if (dusk > 0.) { float mh = shaded(i, vW) * vis[i]; sh = max(sh, mh); g *= 1. - .82 * mh; }" : ""} g *= ${own ? "vis[i]" : "1. - hidden(i, vW + vNw * .04)"}; vec3 d = vec3(uL[i].x, uL[i].z, uL[i].y) - vW; dl.direction = normalize((viewMatrix * vec4(d, 0.)).xyz); ${own ? "vec3 lc = mix(uC[i].rgb, vec3(.92, .8, .7), .5);" : "vec3 lc = uC[i].rgb;"} dl.color = lc * g * ${own ? "8." : "7.5"}; RE_Direct(dl, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight); ${own ? "reflectedLight.directDiffuse += diffuseColor.rgb * lc * g * .5;" : ""} ${glowBack ? `reflectedLight.directDiffuse += diffuseColor.rgb * uC[i].rgb * g * ${glowBack.toFixed(2)};` : ""} } }`)
      .replace("#include <opaque_fragment>", `float fr = pow(1. - max(0., dot(normalize(vViewPosition), normal)), 2.3); outgoingLight += rimC * fr * rimP * (.55 + .75 * max(0., vNw.y + .35)); outgoingLight += diffuseColor.rgb * lift; outgoingLight = mix(outgoingLight, vec3(.92, .88, .84), flash * .85); outgoingLight += vec3(1.1, 2.2, 3.4) * gash * (1. - gone); ${own ? "if (dusk > 0. && sh > .001) { float w = max(fwidth(sh), .0001), ed = 1. - smoothstep(.6, 2., abs(sh - .5) / w); outgoingLight = mix(outgoingLight, outgoingLight * vec3(.5, .6, .95) + vec3(.004, .008, .02), sh * .55); outgoingLight += vec3(.5, 1.1, 1.7) * ed * (.35 + dusk) * step(.02, w); }" : ""} if (slit > 0.) { float d = abs(dot(cutN, vW - cutO)), a = .55 + .45 * sin(vL.x * 9. + vL.z * 9. - t * 9.); outgoingLight = mix(outgoingLight, vec3(.01, .015, .03), smoothstep(.075, .03, d) * slit * .8); outgoingLight += vec3(1.1, 1.9, 2.8) * smoothstep(.028, .008, d) * slit * slit * (1.2 + a * 1.4); }\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `lit${own}${stain}${moss}${snow}${glowBack}`; m.userData.u = u; return m;
}
