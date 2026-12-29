// 셰이더가 함께 쓰는 조각. 바닥, 벽, 안개가 모두 같은 그림자 도장(sheet)을 읽는다
export const MAXL = 6, WX = 14, WY = 10; // 도장이 덮는 땅: x는 -14에서 14, y는 -10에서 10
export const LIGHTS = `
uniform vec4 uL[${MAXL}]; uniform vec4 uC[${MAXL}]; uniform sampler2D tA, tB;
float pick(vec4 a, vec4 b, int i){ return i == 0 ? a.r : i == 1 ? a.g : i == 2 ? a.b : i == 3 ? a.a : i == 4 ? b.r : b.g; }
vec2 sheet(vec2 q){ return q / vec2(${(WX * 2).toFixed(1)}, ${(WY * 2).toFixed(1)}) + .5; }
float lampAt(int i, vec2 q){ vec2 d = q - uL[i].xy; float d2 = dot(d, d), w = max(0., 1. - d2 / (uL[i].w * uL[i].w)); return uC[i].a * w * w / (1. + d2 / 7.); }
/* 공중의 한 점이 i번째 불에서 가려졌는가: 불에서 그 점을 지나 바닥에 닿는 자리를 본다 */
float hidden(int i, vec3 p){ float h = uL[i].z; if (p.y > h - .1) return 0.; vec2 q = uL[i].xy + (p.xz - uL[i].xy) * h / (h - p.y); vec2 u = sheet(clamp(q, vec2(-13.9, -9.9), vec2(13.9, 9.9))); return i < 4 ? pick(texture2D(tA, u), vec4(0.), i) : pick(vec4(0.), texture2D(tB, u), i); }
`;
export const NOISE = `uniform sampler2D tN; float n1(vec2 p){ return texture2D(tN, p).r; } float n2(vec2 p){ return texture2D(tN, p).g; }`;
