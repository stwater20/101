// 路上會遇到的東西。原點在中心，大小跟判定範圍對得上。
import * as THREE from 'three';
import { bake, C, canvasTex, G, hash, paint } from './kit.js';

export const HITBOX = { lantern: 19, drone: 20, storm: 23, balloon: 21, meteor: 19, satellite: 21, junk: 18, ufo: 20, tea: 34, rocket: 34 };
export const GOOD = new Set(['tea', 'rocket']);
const TAU = Math.PI * 2, ring = (n, fn) => Array.from({ length: n }, (_, i) => fn((i / n) * TAU, i)).flat(), at = (a, r, y = 0) => [Math.cos(a) * r, y, Math.sin(a) * r];
const cache = {}, once = (k, fn) => (cache[k] ??= fn());
const PAINT = () => once('paint', () => paint({ side: THREE.DoubleSide }));

function rock(r, seed) {
  const g = new THREE.IcosahedronGeometry(r, 3), p = g.attributes.position; // 直接推頂點，保留面的稜角
  for (let i = 0; i < p.count; i++) { const x = p.getX(i) / r, y = p.getY(i) / r, z = p.getZ(i) / r, n = Math.sin(x * 3.1 + seed) * Math.cos(y * 2.7 - seed) + 0.5 * Math.sin(z * 5.3 + x * 4 + seed) + 0.3 * Math.sin(y * 9 + z * 7), k = 1 + n * 0.17; p.setXYZ(i, x * r * k, y * r * k, z * r * k); }
  g.computeVertexNormals(); return g;
}
/** 上半球分瓣的傘面 */
function canopy(R, H, gores, cols) {
  const P = [], K = [], c = new THREE.Color(), rows = 12, sub = 4, pt = (a, v) => { const bulge = 1 - 0.1 * (1 - Math.abs(Math.sin(a * gores / 2))) * v, r = Math.sin(v * 1.62) * R * bulge, y = Math.cos(v * 1.62) * H; return [Math.cos(a) * r, y, Math.sin(a) * r]; };
  for (let i = 0; i < gores * sub; i++) { c.set(cols[Math.floor(i / sub) % cols.length]); const a0 = (i / (gores * sub)) * TAU, a1 = ((i + 1) / (gores * sub)) * TAU; for (let j = 0; j < rows; j++) { const v0 = Math.max(0.04, j / rows), v1 = (j + 1) / rows, q = [pt(a0, v0), pt(a1, v0), pt(a1, v1), pt(a0, v1)]; for (const k of [0, 1, 2, 0, 2, 3]) { P.push(...q[k]); K.push(c.r, c.g, c.b); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.computeVertexNormals(); return g;
}
/** 降落傘：繩子收在原點，傘面在上方。 */
export function makeChute() {
  const g = new THREE.Group(), top = new THREE.Mesh(canopy(96, 66, 14, ['#e8321f', '#fff2dc', '#ffb52e', '#fff2dc']), new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.75, emissive: '#ff8a50', emissiveIntensity: 0.05 })); top.position.y = 128;
  const L = []; for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; L.push(0, 0, 0, Math.cos(a) * 95, 125, Math.sin(a) * 95); }
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(L, 3)); g.add(top, new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: '#cfc6b4', transparent: true, opacity: 0.6 }))); return g;
}

const lanternTex = () => once('lantern', () => canvasTex(256, 256, (c, w, h) => {
  const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#b8280c'); g.addColorStop(0.45, '#ff6a1c'); g.addColorStop(1, '#ffd06a'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.globalAlpha = 0.09; for (let i = 0; i < 500; i++) { c.fillStyle = i % 2 ? '#fff' : '#5a0a00'; c.fillRect(hash(i) * w, hash(i + 900) * h, 1 + hash(i + 5) * 22, 1); } c.globalAlpha = 1;
  c.fillStyle = '#4a0d04'; c.font = '700 78px "PingFang TC","Noto Sans TC","Microsoft JhengHei",sans-serif'; c.textAlign = 'center'; for (const [x, s] of [[w * 0.25, '平安'], [w * 0.75, '發財']]) [...s].forEach((ch, i) => c.fillText(ch, x, 106 + i * 86));
}));
const teaTex = () => once('tea', () => canvasTex(128, 128, (c, w, h) => {
  const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#f3dcb6'); g.addColorStop(0.35, '#d9a86c'); g.addColorStop(1, '#a96a34'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.fillStyle = 'rgba(255,240,214,.35)'; for (let i = 0; i < 7; i++) { c.beginPath(); c.ellipse(hash(i) * w, 26 + hash(i + 9) * 40, 16, 5 + hash(i + 4) * 14, 0.6, 0, TAU); c.fill(); }
}));

const BUILD = {
  lantern() {
    const g = new THREE.Group(), body = new THREE.Mesh(G.lathe([[0.1, 23], [9, 22.5], [16, 18], [18.5, 9], [17, -8], [12.5, -20]], 20), new THREE.MeshBasicMaterial({ map: lanternTex(), side: THREE.DoubleSide, color: new THREE.Color(1.75, 1.6, 1.5) }));
    const fire = new THREE.Mesh(bake([{ g: G.torus(12.4, 0.8, 6, 24), p: [0, -20, 0], rot: [Math.PI / 2, 0, 0], c: '#5a3018' }, { g: G.ball(4, 12, 10), p: [0, -17, 0], s: [1, 1.5, 1], c: '#ffd27a', e: 9 }]), PAINT()); g.add(body, fire); g.userData.halo = ['#ff7a2a', 0.55, 46]; return g;
  },
  drone() {
    const g = new THREE.Group(), arm = ring(4, (a) => { const b = a + Math.PI / 4; return [{ g: G.box(22, 1.7, 2.4), p: at(b, 11), rot: [0, -b, 0], c: '#cfd6de', m: 0.5, r: 0.4 }, { g: G.cyl(2.5, 2.9, 4.6, 14), p: at(b, 21, 1.4), c: '#262c38', m: 0.6, r: 0.4 }, { g: G.torus(9.4, 0.65, 6, 28), p: at(b, 21, 3), rot: [Math.PI / 2, 0, 0], c: '#e9eef3', m: 0.2, r: 0.5 }, { g: G.ball(1.4, 8, 6), p: at(b, 21, -1.6), c: Math.sin(b) > 0 ? '#38ff9a' : '#ff3322', e: 9 }]; });
    g.add(new THREE.Mesh(bake([...arm, { g: G.ball(8, 20, 14), s: [1.15, 0.62, 1.4], c: '#f2f5f8', m: 0.25, r: 0.32 }, { g: G.ball(6, 16, 10), p: [0, 2.8, 0], s: [1, 0.5, 1.2], c: '#28303e', m: 0.6, r: 0.25 }, { g: G.cyl(3, 3, 4, 16), p: [0, -4.5, 9.5], rot: [Math.PI / 2, 0, 0], c: '#10141c', m: 0.8, r: 0.2 }, { g: G.cyl(1.7, 1.7, 0.5, 14), p: [0, -4.5, 11.8], rot: [Math.PI / 2, 0, 0], c: '#66ccff', e: 4 }]), PAINT()));
    const blade = once('blade', () => new THREE.MeshBasicMaterial({ color: '#dfe9f5', transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false })); g.userData.spin = [0, 1, 2, 3].map((k) => { const b = (k + 0.5) * Math.PI / 2, m = new THREE.Mesh(new THREE.CircleGeometry(9, 24, 0, 1.1).rotateX(-Math.PI / 2), blade), n = new THREE.Mesh(new THREE.CircleGeometry(9, 24, Math.PI, 1.1).rotateX(-Math.PI / 2), blade), h = new THREE.Group(); h.add(m, n); h.position.set(...at(b, 21, 3.4)); g.add(h); return h; });
    g.userData.pitch = 0.4; return g;
  },
  storm() { // 雲的部分由煙霧系統畫，這裡只放閃電
    const g = new THREE.Group(), bolt = (pts, w) => pts.slice(1).map((b, i) => { const a = pts[i], dx = b[0] - a[0], dy = b[1] - a[1]; return { g: G.box(w * (1 - i * 0.16), Math.hypot(dx, dy) * 1.1, w * 0.6), p: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 8], rot: [0, 0, -Math.atan2(dx, dy)], c: '#cfe0ff', e: 9 }; });
    const m = new THREE.Mesh(bake([...bolt([[2, -6], [-6, -18], [3, -21], [-5, -40]], 2.6), ...bolt([[12, -6], [8, -15], [14, -18], [9, -30]], 1.7)]), PAINT()); g.add(m); g.userData.bolt = m; return g;
  },
  balloon() {
    const g = new THREE.Group(), skin = new THREE.Mesh(G.lathe([[0.1, 30], [9, 28.6], [16.5, 22], [19.6, 12], [18.4, 2], [12.5, -8], [5, -15], [1.6, -18.5]], 30), once('latex', () => new THREE.MeshStandardMaterial({ color: '#e9d8c8', roughness: 0.34, metalness: 0, transparent: true, opacity: 0.86, side: THREE.DoubleSide, emissive: '#ffb890', emissiveIntensity: 0.05 }))); skin.position.y = 4;
    g.add(skin, new THREE.Mesh(bake([{ g: G.cyl(0.35, 0.35, 16, 5), p: [0, -22, 0], c: '#e8e2d4' }, { g: G.box(9.5, 8, 8), p: [0, -33, 0], c: '#f6f2e6', r: 0.7 }, { g: G.box(9.8, 2.2, 8.3), p: [0, -31.5, 0], c: '#ff4a2e', r: 0.6 }, { g: G.cyl(0.3, 0.3, 9, 5), p: [0, -41, 0], c: '#9aa6b4', m: 0.8 }, { g: G.ball(1.3, 8, 6), p: [0, -33, 4.6], c: '#5affc0', e: 9 }]), PAINT())); return g;
  },
  meteor() { const g = new THREE.Group(); g.add(new THREE.Mesh(bake([{ g: rock(17, 2.2), c: '#5b4438', r: 0.92 }, { g: rock(16.4, 5.1), rot: [1, 2, 0], c: '#ff4a10', e: 0.9 }]), PAINT())); g.userData.halo = ['#ff5a1e', 0.75, 48]; g.userData.tumble = 1.6; return g; },
  satellite() {
    const g = new THREE.Group(), P = [{ g: G.box(15, 19, 13), c: '#e8a93c', m: 0.92, r: 0.34 }, { g: G.box(15.6, 1.2, 13.6), p: [0, 6, 0], c: '#fff0cc', m: 0.6 }, { g: G.box(15.6, 1.2, 13.6), p: [0, -6, 0], c: '#fff0cc', m: 0.6 }, { g: G.lathe([[0.1, 0], [4, 0.8], [7.6, 3], [9, 5]], 22), p: [0, 10, 0], c: '#f3f6fa', m: 0.3, r: 0.35 }, { g: G.cyl(0.4, 0.4, 7, 6), p: [0, 14, 0], c: '#ccd4dc', m: 0.8 }, { g: G.ball(1.5, 8, 6), p: [0, -10.6, 0], c: '#ff3a2a', e: 9 }];
    for (const s of [-1, 1]) { P.push({ g: G.cyl(0.7, 0.7, 12, 6), p: [s * 12, 0, 0], rot: [0, 0, Math.PI / 2], c: '#ccd4dc', m: 0.8 }, { g: G.box(25, 15, 0.8), p: [s * 29, 0, 0], c: '#12308a', m: 0.75, r: 0.22, e: 0.1 }); for (let i = 0; i < 6; i++) P.push({ g: G.box(0.5, 15.4, 1.1), p: [s * (16.6 + i * 5), 0, 0], c: '#cfd8ea', m: 0.8, r: 0.3 }); for (const y of [-7.6, 0, 7.6]) P.push({ g: G.box(25.4, 0.5, 1.1), p: [s * 29, y, 0], c: '#cfd8ea', m: 0.8, r: 0.3 }); }
    g.add(new THREE.Mesh(bake(P), PAINT())); g.scale.setScalar(0.82); g.userData.tumble = 0.35; return g;
  },
  junk() {
    const hex = (R, h) => new THREE.CylinderGeometry(R, R, h, 6), s = new THREE.Shape(); for (let i = 0; i < 6; i++) s[i ? 'lineTo' : 'moveTo'](Math.cos((i / 6) * TAU) * 17, Math.sin((i / 6) * TAU) * 17); s.closePath(); const h = new THREE.Path(); h.absarc(0, 0, 8.6, 0, TAU, true); s.holes.push(h);
    const nut = new THREE.ExtrudeGeometry(s, { depth: 10, bevelEnabled: true, bevelSize: 1.4, bevelThickness: 1.4, bevelSegments: 2, curveSegments: 20 }); nut.translate(0, 0, -5);
    const g = new THREE.Group(); g.add(new THREE.Mesh(bake([{ g: nut, c: '#c7cfd8', m: 0.95, r: 0.3 }, ...[-3, 0, 3].map((z) => ({ g: G.torus(8.6, 0.6, 5, 24), p: [0, 0, z], c: '#7a838e', m: 0.95, r: 0.35 })), { g: hex(6.4, 5), p: [22, 13, -3], rot: [0.7, 0, 0.5], c: '#b98a4a', m: 0.95, r: 0.3 }, { g: G.cyl(3, 3, 17, 12), p: [17, 4, -3], rot: [0.7, 0, 0.5], c: '#a47a40', m: 0.95, r: 0.35 }]), PAINT())); g.userData.tumble = 0.9; return g;
  },
  ufo() {
    const g = new THREE.Group(), hull = G.lathe([[0.1, -6], [8, -6], [14, -4], [23, 0], [23.4, 1], [15, 4.6], [9.5, 6], [0.1, 6.2]], 40);
    g.add(new THREE.Mesh(bake([{ g: hull, c: '#b9c6d8', m: 0.95, r: 0.22 }, ...ring(12, (a, i) => ({ g: G.ball(1.55, 8, 6), p: at(a, 20.6, -1), c: i % 2 ? '#7dffcf' : '#ff8ae0', e: 7 })), { g: G.cyl(7, 7, 0.8, 24), p: [0, -6.3, 0], c: '#9dffe0', e: 6 }, { g: G.ball(3.4, 12, 10), p: [0, 9, 0], s: [1, 1.25, 1], c: '#7ddf6a', r: 0.5, e: 0.3 }, { g: G.ball(0.9, 8, 6), p: [-1.4, 10, 2.9], c: '#0a0f14' }, { g: G.ball(0.9, 8, 6), p: [1.4, 10, 2.9], c: '#0a0f14' }]), PAINT()));
    const dome = new THREE.Mesh(new THREE.SphereGeometry(9.4, 24, 14, 0, TAU, 0, Math.PI / 2), once('dome', () => new THREE.MeshStandardMaterial({ color: '#bfe8ff', transparent: true, opacity: 0.32, roughness: 0.05, metalness: 0.3, depthWrite: false }))); dome.position.y = 5.6;
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(6, 21, 58, 28, 1, true).translate(0, -36, 0), once('beam', () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 vUv; void main(){ gl_FragColor=vec4(vec3(.35,1.,.75)*pow(clamp(vUv.y,0.,1.),1.8)*.4,1.); }' }))); g.add(dome, beam); g.userData.pitch = 0.32; g.userData.yaw = 2.4; return g;
  },
  tea() {
    const g = new THREE.Group(), cup = new THREE.Mesh(new THREE.CylinderGeometry(13.6, 10.4, 34, 28), new THREE.MeshStandardMaterial({ map: teaTex(), roughness: 0.25, emissive: '#c98a4e', emissiveIntensity: 0.4 })); cup.position.y = -5;
    const shell = new THREE.Mesh(new THREE.CylinderGeometry(15, 11.4, 39, 28, 1, true), new THREE.MeshStandardMaterial({ color: '#ffffff', transparent: true, opacity: 0.2, roughness: 0.05, metalness: 0.2, depthWrite: false })); shell.position.y = -4;
    const pearls = ring(12, (a, i) => [0, 1, 2].map((k) => ({ g: G.ball(2.5, 9, 7), p: at(a + k * 0.26 + i * 0.03, 10.4 + k * 0.45, -19 + k * 4.1), c: '#1c0d0a', m: 0.2, r: 0.16 })));
    g.add(cup, shell, new THREE.Mesh(bake([...pearls, { g: G.cyl(15.6, 15.6, 2.4, 30), p: [0, 16, 0], c: '#fff7ea', r: 0.3, e: 0.2 }, { g: new THREE.SphereGeometry(14.6, 26, 10, 0, TAU, 0, Math.PI / 2), p: [0, 16.8, 0], s: [1, 0.42, 1], c: '#ffffff', r: 0.2, e: 0.16 }, { g: G.cyl(2.3, 2.3, 34, 14), p: [4.4, 25, 0], rot: [0, 0, -0.2], c: '#ff4a6a', r: 0.35, e: 0.35 }]), PAINT())); g.scale.setScalar(0.86); g.userData.halo = [C.jadeHi, 0.6, 58, 1]; g.userData.sway = 0.18; return g;
  },
  rocket() {
    const g = new THREE.Group(), stripes = [-10, -2, 6].map((y) => ({ g: G.cyl(8.3, 8.3, 2.4, 24), p: [0, y, 0], c: '#ffc540', m: 0.85, r: 0.3, e: 0.35 }));
    g.add(new THREE.Mesh(bake([{ g: G.cyl(8, 8, 28, 24), p: [0, 0, 0], c: '#e4241c', r: 0.5, e: 0.28 }, ...stripes, { g: G.cone(10.5, 15, 24), p: [0, 21, 0], c: '#ffd04a', m: 0.5, r: 0.35, e: 0.35 }, { g: G.cyl(1.3, 1.3, 58, 8), p: [6.5, -24, -5], c: '#d8b27a', r: 0.8 }, { g: G.cyl(0.9, 0.9, 8, 6), p: [0, -18, 0], rot: [0, 0, 0.4], c: '#ffe6b0', e: 1 }, { g: G.ball(2, 8, 6), p: [1.6, -22, 0], c: '#ffb040', e: 12 }]), PAINT())); g.scale.setScalar(0.9); g.userData.halo = [C.yolk, 0.6, 58, 1]; g.userData.lean = -0.3; return g;
  },
};
export const KINDS = Object.keys(BUILD);
/** 同一種東西重複用，不要每次都重建。 */
export class Pool {
  constructor(parent) { this.parent = parent; this.free = {}; this.live = new Map(); }
  sync(list) {
    const keep = new Set(list); for (const [o, m] of this.live) if (!keep.has(o)) { m.visible = false; (this.free[o.kind] ??= []).push(m); this.live.delete(o); }
    for (const o of list) if (!this.live.has(o)) { const m = this.free[o.kind]?.pop() ?? BUILD[o.kind](); if (!m.parent) this.parent.add(m); m.visible = true; this.live.set(o, m); }
    return this.live;
  }
  warm() { for (const k of KINDS) { const m = BUILD[k](); m.visible = false; this.parent.add(m); (this.free[k] ??= []).push(m); } }
}
