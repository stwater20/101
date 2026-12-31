// 3D 模型的共用工具。每個模型都烘成一個 mesh，顏色、金屬感、發光都存在頂點上，畫一次就好。
import * as THREE from 'three';

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const hash = (n) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };

export const C = { ink: '#070B1E', panel: '#121B3D', red: '#FF4A2E', yolk: '#FFC65A', cream: '#FFF4DC', jade: '#2FC79C', jadeHi: '#8FFFD8', pink: '#FF9A94' };

export const NOISE = /* glsl */`
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float h31(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float vn3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*vn(p); p=mat2(1.6,1.2,-1.2,1.6)*p; a*=.5; } return s; }
float fbm3(vec3 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*vn3(p); p=p*2.03+7.1; a*=.5; } return s; }
`;

const _c = new THREE.Color(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3();
/** parts: { g, c 顏色, e 發光, m 金屬, r 粗糙, p 位置, rot 旋轉, s 縮放 } */
export function bake(parts) {
  const P = [], N = [], K = [], G = [], M = [];
  for (const o of parts) {
    const g = (o.g.index ? o.g.toNonIndexed() : o.g.clone()), n = g.attributes.position.count;
    const s = o.s ?? 1; _m.compose(_v.set(...(o.p ?? [0, 0, 0])), _q.setFromEuler(_e.set(...(o.rot ?? [0, 0, 0]))), typeof s === 'number' ? _s.setScalar(s) : _s.set(...s));
    g.applyMatrix4(_m); if (!g.attributes.normal) g.computeVertexNormals();
    P.push(...g.attributes.position.array); N.push(...g.attributes.normal.array); _c.set(o.c ?? '#fff');
    for (let i = 0; i < n; i++) { K.push(_c.r, _c.g, _c.b); G.push(o.e ?? 0); M.push(o.m ?? 0.1, o.r ?? 0.6); }
  }
  const out = new THREE.BufferGeometry(), set = (k, a, n) => out.setAttribute(k, new THREE.BufferAttribute(new Float32Array(a), n));
  set('position', P, 3); set('normal', N, 3); set('color', K, 3); set('glow', G, 1); set('mr', M, 2);
  return out;
}
/** 所有烘好的模型共用這個材質。fade 用在消失的時候。 */
export function paint(opts = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 1, roughness: 1, envMapIntensity: 1, ...opts });
  m.userData.pulse = { value: 1 };
  m.onBeforeCompile = (s) => {
    s.uniforms.uPulse = m.userData.pulse;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float glow; attribute vec2 mr; varying float vGlow; varying vec2 vMR;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow=glow; vMR=mr;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGlow; varying vec2 vMR; uniform float uPulse;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vMR.y;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMR.x;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vColor.rgb * vGlow * uPulse;');
  };
  m.customProgramCacheKey = () => 'paint';
  return m;
}
export const G = {
  box: (x, y, z) => new THREE.BoxGeometry(x, y, z), cyl: (a, b, h, n = 20, open = false) => new THREE.CylinderGeometry(a, b, h, n, 1, open), ball: (r, a = 20, b = 14) => new THREE.SphereGeometry(r, a, b),
  torus: (r, t, a = 8, b = 28) => new THREE.TorusGeometry(r, t, a, b), cone: (r, h, n = 20) => new THREE.ConeGeometry(r, h, n), lathe: (pts, n = 28) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), n), ico: (r, d = 1) => new THREE.IcosahedronGeometry(r, d),
};
export function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
/** 依 p 在表格裡內插。每列：[p, 數字或顏色...] */
export function track(rows) {
  const R = rows.map((r) => r.map((v) => (typeof v === 'string' ? new THREE.Color(v) : v))), out = R[0].slice(1).map((v) => (v.isColor ? v.clone() : v));
  return (p) => { let i = 0; while (i < R.length - 2 && p > R[i + 1][0]) i++; const a = R[i], b = R[i + 1], t = clamp((p - a[0]) / (b[0] - a[0]), 0, 1); for (let k = 1; k < a.length; k++) { if (a[k].isColor) out[k - 1].lerpColors(a[k], b[k], t); else out[k - 1] = lerp(a[k], b[k], t); } return out; };
}
