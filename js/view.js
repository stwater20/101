// 把前景（101、障礙、特效）和背景世界畫在一起。遊戲座標 x 置中、y 往下，剛好是 3D 的 z=0 平面。
import * as THREE from 'three';
import { C, clamp, G, hash, lerp, smooth } from './kit.js';
import { bottomOf, FULL, glassLight, T, TOP, Tower } from './tower3d.js';
import { World, stationModel } from './world3d.js';
import { Post } from './post.js';
import { firework, Halos, LIFE, makeFlame, makeShield, Puffs, Streaks } from './fx3d.js';
import { GOOD, KINDS, makeChute, Pool } from './models.js';

const FOV = 30, TAN = Math.tan((FOV / 2) * Math.PI / 180), cols = new Map();
const col = (hex) => { let c = cols.get(hex); if (!c) cols.set(hex, (c = new THREE.Color(hex))); return c; };
const DARK = col('#39415f'), DARK2 = col('#5a648c'), GREY = col('#8a7c78');

/** 三種環境反射：夜晚的城市、白天、太空。 */
function environments(renderer) {
  const gen = new THREE.PMREMGenerator(renderer), make = (top, hor, low, lamps) => {
    const s = new THREE.Scene(); s.add(new THREE.Mesh(new THREE.SphereGeometry(50, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { a: { value: col(top) }, b: { value: col(hor) }, c: { value: col(low) } }, vertexShader: 'varying vec3 v; void main(){ v=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec3 v; uniform vec3 a,b,c; void main(){ gl_FragColor=vec4(v.y>0.?mix(b,a,smoothstep(0.,.5,v.y)):mix(b,c,smoothstep(0.,-.35,v.y)),1.); }' })));
    for (const [x, y, z, w, h, c, k] of lamps) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: col(c).clone().multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); }
    return gen.fromScene(s, 0.02).texture;
  };
  const out = [
    make('#0c1a4a', '#b0644a', '#1c1426', [[-26, 12, 26, 9, 40, '#bcd0ff', 5], [30, 4, 18, 5, 34, '#ffb070', 6], [4, 32, 20, 30, 5, '#8fa6ff', 3], [0, -26, 22, 46, 8, '#ff9a4a', 2.4]]),
    make('#2f74cc', '#fff0d8', '#b8c4dc', [[-22, 24, 26, 18, 18, '#ffffff', 4], [30, 6, 16, 6, 36, '#fff0d8', 3]]),
    make('#020308', '#060a18', '#0a1838', [[-26, 20, 24, 15, 15, '#ffffff', 12], [30, -8, 12, 8, 40, '#5a8cff', 2.6], [0, -34, 12, 60, 14, '#4a86ff', 2]]),
  ]; gen.dispose(); return out;
}

export class View {
  constructor(canvas) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false }); r.autoClear = false; r.toneMapping = THREE.NoToneMapping; r.info.autoReset = false; if (!r.capabilities.isWebGL2) throw new Error('webgl2');
    this.post = new Post(r); this.env = environments(r); this.scale = 1; this.seen = 0; this.avg = 0; this.trial = null; this.fixed = false;
    const s = this.scene = new THREE.Scene(), w = this.world = new World(); this.cam = new THREE.PerspectiveCamera(FOV, 1, 60, 9000);
    this.key = new THREE.DirectionalLight('#fff', 1); this.rim = new THREE.DirectionalLight('#fff', 1); this.hemi = new THREE.HemisphereLight('#fff', '#222', 1); this.fire = new THREE.PointLight('#ff7a30', 0, 900, 1.6); s.add(this.key, this.key.target, this.rim, this.rim.target, this.hemi, this.fire);
    this.pivot = new THREE.Group(); this.tower = new Tower(); this.flame = makeFlame(); this.shield = makeShield(); this.chute = makeChute(); this.pivot.add(this.tower.group, this.flame, this.shield, this.chute); s.add(this.pivot);
    this.station = stationModel(); this.station.scale.setScalar(1.15); s.add(this.station);
    this.puffs = new Puffs(620); this.streaks = new Streaks(3400); this.halos = new Halos(200); this.puffs.mesh.renderOrder = 4; this.halos.mesh.renderOrder = 5; this.streaks.mesh.renderOrder = 8; s.add(this.puffs.mesh, this.streaks.mesh, this.halos.mesh);
    this.things = new THREE.Group(); s.add(this.things); this.pool = new Pool(this.things); this.pool.warm();
    this.hoops = Array.from({ length: 5 }, () => { const m = new THREE.Mesh(G.torus(1, 0.0075, 6, 120), new THREE.MeshBasicMaterial({ color: '#fff' })); m.rotation.x = Math.PI / 2; m.visible = false; s.add(m); return m; });
    this.shed = []; this.fg = {}; this.yaw = 0.62;
  }
  /** 編譯好所有 shader，第一次出現新東西時才不會卡一下。 */
  warm() {
    const on = []; for (const s of [this.scene, this.world.scene]) s.traverse((o) => { if (!o.visible) { on.push(o); o.visible = true; } });
    const t = this.shedAt(0); t.visible = true; this.r.compile(this.scene, this.cam); this.r.compile(this.world.scene, this.world.cam); for (const o of on) o.visible = false; t.visible = false;
  }
  /** 先把各個高度都畫過一次（馬上會被正常畫面蓋掉），貼圖和 shader 才不會等到飛到那裡才載入。每次呼叫畫一站，全部畫完回傳 true。 */
  prime() {
    if (!this.world.ready) return false; const p = [2, 10, 16, 24, 31, 40, 52, 64, 75, 92][this.primed ?? 0]; if (p === undefined) return true;
    this.shedAt(this.primed ?? 0); this.primed = (this.primed ?? 0) + 1; const line = { y: 300, m: { key: 'iss' } };
    this.render({ ...REST, p, lift: 1, climbed: 250 + p * 330, viewH: 1081, viewW: (1081 * this.w) / this.h, ty: 475, flying: true, burning: true, speed: 1, shield: 1, chute: 0.5, t: 0.26, lines: [line, line], things: KINDS.map((kind, i) => ({ kind, id: i, x: i * 30 - 130, y: 300, t: 0.26, vx: 0, dead: 0 })), debris: this.shed.map((_, i) => ({ x: i * 20, y: 500, a: 0, t: 1 })), bits: [{ kind: 'smoke', x: 0, y: 400, r: 20, t: 0.2, life: 1, c: '#d9d6d8' }] });
    for (const m of this.pool.live.values()) m.visible = false; return false;
  }
  /** 3D 畫布最多約 500 萬像素，超大螢幕才有餘裕。文字在另一層，不受影響。 */
  resize(w, h, dpr) { this.w = w; this.h = h; this.dpr = dpr; const k = Math.min(dpr, Math.sqrt(5e6 / Math.max(1, w * h))) * this.scale; this.r.setPixelRatio(1); this.r.setSize(Math.max(2, Math.round(w * k)), Math.max(2, Math.round(h * k)), false); this.post.size(this.r.domElement.width, this.r.domElement.height, 4); }
  /** 太慢就降解析度。降了卻沒變快，代表是省電模式之類的在限速，就還原並且不再嘗試。 */
  pace(ms) {
    if (ms > 200 || this.fixed) return; this.avg = this.avg ? this.avg * 0.96 + ms * 0.04 : ms; if (++this.seen < 90) return;
    const set = (k) => { this.scale = k; this.avg = 0; this.seen = 0; this.resize(this.w, this.h, this.dpr); };
    if (this.trial) { const { ms: before, scale } = this.trial; this.trial = null; if (this.avg > before * 0.88) { this.fixed = true; set(scale); return; } }
    if (this.avg > 21 && this.scale * this.dpr > 0.8) { this.trial = { ms: this.avg, scale: this.scale }; set(this.scale * 0.8); }
  }
  shedAt(i) { while (this.shed.length <= i) { const g = this.tower.shed(), c = makeChute(); c.scale.setScalar(0.55); c.position.y = T.seg / 2; g.add(c); g.userData.chute = c; g.visible = false; this.scene.add(g); this.shed.push(g); } return this.shed[i]; }

  render(S, target = null) {
    const { p, t, lift, x, ty, viewH: H, viewW: W } = S, Y = (y) => H / 2 - y, cam = this.cam, { puffs, streaks, halos, world } = this, calm = S.calm;
    const dist = H / 2 / TAN, sx = calm ? 0 : Math.sin(t * 91) * S.shake * 0.4, sy = calm ? 0 : Math.cos(t * 77) * S.shake * 0.4, vac = smooth(26, 46, p);
    cam.aspect = W / H; cam.position.set(sx, sy, dist); cam.near = dist * 0.3; cam.far = dist + 3000; cam.updateProjectionMatrix();
    world.update({ p, lift, climbed: S.climbed, t, px: this.r.domElement.height / 800 }, { aspect: cam.aspect, dist, fov: FOV, groundEye: ty + FULL - H / 2, panX: sx * 0.5 + x * 0.4 * lift, yaw: -x * 0.00016 }); world.base.rotation.y = this.yaw;

    // 光：主光擺在斜前方，太陽本身當逆光
    const m = world.mood, day = smooth(13, 24, p) * (1 - smooth(36, 46, p)), flash = S.bursts.reduce((a, b) => a + Math.max(0, 1 - b.t * 2.4), 0), env = this.env[p < 14 ? 0 : p < 41 ? 1 : 2], kd = this.key.position.set(m.sun.x * 1.2 - 0.75, Math.max(0.45, m.sun.y + 0.35), 0.8).normalize();
    this.scene.environment = env; world.scene.environment = this.env[0]; this.key.color.copy(m.key); this.key.intensity = m.keyI * lerp(1.25, 0.7, smooth(10, 20, p)); this.rim.position.copy(m.sun).setY(Math.max(0.12, m.sun.y)); this.rim.color.copy(m.hor).lerp(m.key, 0.5); this.rim.intensity = 1.2 + m.keyI * 1.3; this.hemi.color.copy(m.amb).lerp(col('#ffd9a0'), Math.min(0.5, flash * 0.25)); this.hemi.groundColor.copy(m.hor); this.hemi.intensity = 1.5 - day * 0.8 + Math.min(1.4, flash * 0.7);
    glassLight.uTime.value = t; glassLight.uSun.value.copy(kd); glassLight.uSunCol.value.copy(m.key).multiplyScalar(m.keyI * lerp(0.25, 0.32, smooth(12, 22, p))); glassLight.uTopCol.value.copy(m.top).multiplyScalar(1 + flash * 0.4); glassLight.uHorCol.value.copy(m.hor).lerp(col('#ffc070'), Math.min(0.5, flash * 0.2)).multiplyScalar(1 - day * 0.72); glassLight.uNight.value = 1 - day * 0.75;
    puffs.u.uKey.value.copy(m.key).multiplyScalar(0.25 + m.keyI * 0.3); puffs.u.uAmb.value.copy(m.amb).multiplyScalar(1.3).lerp(m.hor, 0.18); puffs.u.uDir.value.copy(kd);
    puffs.begin(); streaks.begin(); halos.begin();

    // 101
    const bottom = bottomOf(S.left), mid = bottom / 2, pv = this.pivot, pow = S.burning ? smooth(0, 0.12, S.fuel) * (0.75 + 0.25 * Math.min(2, S.speed)) : 0;
    pv.position.set(x + S.jig, Y(ty + mid), 0); pv.rotation.set(0.16 * lift, 0, -S.tilt); this.tower.group.position.y = mid; this.tower.body.rotation.y = this.yaw + S.spin; this.tower.body.visible = !S.blink;
    this.tower.set({ left: S.left, fuel: S.fuel, hot: S.hot, flying: S.flying, swing: S.swing });
    const flick = calm ? 1 : 0.9 + 0.1 * Math.sin(t * 60) * Math.sin(t * 37), fl = this.flame, on = S.flying && S.burning; fl.visible = on;
    if (on) { const L = (230 + 130 * Math.min(2.4, S.speed)) * flick * lerp(1, 0.9, vac); fl.position.set(0, mid - bottom - 9, 4); fl.scale.set(lerp(190, 470, vac), L, 1); const u = fl.material.uniforms; u.uTime.value = t; u.uVac.value = vac; u.uPow.value = Math.min(1.6, S.speed); halos.push(x - S.tilt * mid * 1, Y(ty + bottom + 26), 6, lerp(120, 190, vac), col('#ff7a2c'), 0.38 * flick * pow); }
    this.fire.position.set(x, Y(ty + bottom + 34), 46); this.fire.intensity = on ? 2600 * flick * pow : S.sparkle ? 900 * flick : 0; glassLight.uFire.value = on ? 0.75 * flick * pow : S.sparkle ? 0.5 * flick : 0; glassLight.uFireY.value = Y(ty + bottom);
    const sh = this.shield; sh.visible = S.flying && S.shield > 0; if (sh.visible) { sh.position.y = mid - bottom * 0.42; sh.scale.set(62, bottom * 0.66 + 26, 62); sh.material.uniforms.uTime.value = t; sh.material.uniforms.uA.value = smooth(0, 0.35, S.shield); }
    const ch = this.chute; ch.visible = S.chute > 0.01; if (ch.visible) { ch.position.y = mid - 6; ch.scale.set(1.5 * S.chute, 1.5 * lerp(0.6, 1, S.chute), 1.5 * S.chute); ch.rotation.y = t * 0.12; }

    // 丟掉的樓層
    S.debris.forEach((d, i) => { const g = this.shedAt(i); g.visible = true; g.position.set(d.x, Y(d.y + T.seg / 2), d.z ?? -30); g.rotation.set(d.a * 0.6, this.yaw + d.t * 0.8, -d.a); const o = smooth(0.5, 0.95, d.t), c = g.userData.chute; c.visible = o > 0; c.scale.setScalar(0.55 * Math.max(0.05, o)); }); for (let i = S.debris.length; i < this.shed.length; i++) this.shed[i].visible = false;

    // 障礙與補給
    for (const [o, g] of this.pool.sync(S.things)) {
      const u = g.userData, y = Y(o.y), k = o.taken ? Math.max(0, 1 - o.dead * 7) : o.dead ? Math.max(0.01, 1 - o.dead * 1.2) : 1; u.base ??= g.scale.x; g.scale.setScalar(u.base * k); g.position.set(o.x, y, 0);
      if (u.tumble) g.rotation.set(o.t * u.tumble * 0.6, o.t * u.tumble, o.t * u.tumble * 0.35); else g.rotation.set(u.pitch ?? 0.1, u.yaw ? o.t * u.yaw : Math.sin(o.t * 0.8) * 0.7 + (GOOD.has(o.kind) ? o.t : 0), (u.lean ?? 0) + Math.sin(o.t * 1.7) * (u.sway ?? 0.07) - clamp(o.swayV ?? 0, -1, 1) * 0.3); if (o.dead) g.rotation.z += o.dead * 9;
      if (u.halo && k > 0.05) halos.push(o.x, y, -8, u.halo[2] * k * (1 + 0.07 * Math.sin(o.t * 5)), col(u.halo[0]), u.halo[1], u.halo[3] ?? 0);
      if (u.spin) for (const b of u.spin) b.rotation.y = o.t * 31;
      if (o.kind === 'storm') { const f = Math.max(0, Math.sin(o.t * 5.1) * Math.sin(o.t * 13.7 + 1)) ** 3, lit = f > 0.12; u.bolt.visible = lit && !o.dead; for (let i = 0; i < 11; i++) { const a = i * 2.4, r = 21 * Math.sqrt(i / 11); puffs.push(o.x + Math.cos(a) * r * 1.35, y + 3 + Math.sin(a) * r * 0.55, (i % 3) * 5 - 4, 17 + hash(i + o.id) * 9, a + o.t * 0.12, 0.92 * k, lit ? 0.12 : 0, hash(i + o.id * 3), lit ? DARK2 : DARK); } if (lit) halos.push(o.x, y - 6, 8, 52, col('#8fb0ff'), 1.1 * f); }
      if (o.kind === 'meteor' && !o.dead) for (let i = 0; i < 9; i++) { const q = ((i / 9 + o.t * 1.6) % 1), w = hash(i * 7 + o.id) - 0.5; puffs.push(o.x + w * 26 * q - (o.vx ?? 0) * q * 0.5, y + 8 + q * 92, -6, 15 + q * 9, i + o.t, 0.75 * (1 - q), 1.05 * (1 - q) ** 1.5, hash(i), GREY); }
      if (o.kind === 'rocket' && !o.dead) for (let i = 0; i < 5; i++) { const q = (i / 5 + o.t * 2.3) % 1, a = hash(i + Math.floor(o.t * 2.3 + i / 5) * 9) * 6.3; streaks.push(o.x - 6 + Math.cos(a) * 30 * q, y - 20 + Math.sin(a) * 24 * q - 14 * q * q, 6, o.x - 6 + Math.cos(a) * 20 * q, y - 20 + Math.sin(a) * 16 * q, 6, 0.9, 5 * (1 - q), 3 * (1 - q), 1 * (1 - q)); }
    }

    // 從旁邊掠過的光點，讓速度看得出來
    if (S.flying && p > 38) { const sp = Math.min(2.6, S.speed), n = calm ? 14 : 46, br = 0.42 * smooth(38, 50, p) * smooth(0.3, 1, lift), HH = H + 260; for (let i = 0; i < n; i++) { const z = lerp(-900, 420, hash(i + 40)), par = 1 + z / 1400, yy = ((hash(i + 90) * HH + S.climbed * par * 1.5) % HH) - 130, xx = (hash(i + 7) - 0.5) * W * (1.25 - z / 2200), len = (14 + 46 * sp) * par; streaks.push(xx, Y(yy), z, xx, Y(yy - len), z, 0.7 + hash(i) * 0.6, br * 0.9, br, br * 1.25); } }
    // 煙和火花
    for (const b of S.bits) {
      const q = b.t / b.life, y = Y(b.y);
      if (b.kind === 'smoke') { const grow = b.grow ?? 1.6; puffs.push(b.x, y, b.z ?? 0, b.r * (0.55 + grow * (1 - (1 - q) ** 2)), (b.seed ?? 0) * 6.3 + b.t * 0.5 * ((b.seed ?? 0) > 0.5 ? 1 : -1), (b.al ?? 0.6) * smooth(0, 0.08, q) * (1 - q) ** 1.2, (b.heat ?? 0) * (1 - q) ** 3, b.seed ?? 0, col(b.c)); }
      else { const c = col(b.c), e = 8 * (1 - q) ** 1.4; streaks.push(b.x, y, b.z ?? 10, b.x - b.vx * 0.07, y + b.vy * 0.07, b.z ?? 10, b.r * 0.55, c.r * e + 1.4 * (1 - q) ** 6, c.g * e + (1 - q) ** 6, c.b * e); }
    }
    for (const b of S.bursts) firework({ ...b, y: Y(b.y), c: col(b.c), c2: col(b.c2) }, streaks, halos);
    this.hoops.forEach((h, i) => { const l = S.lines[i]; h.visible = !!l; if (!l) return; const R = Math.min(300, W * 0.47); h.position.set(0, Y(l.y), 0); h.scale.set(R, R, R * 1.4); h.material.color.copy(col(l.c ?? C.yolk)).multiplyScalar(2.6); });
    const iss = S.lines.find((l) => l.m?.key === 'iss'), st = this.station; st.visible = !!iss; if (iss) { st.position.set(Math.min(W * 0.34, 330), Y(iss.y + 60), -420); st.rotation.set(0.5, -0.5 + t * 0.06, 0.32); }
    puffs.end(); streaks.end(); halos.end();

    const u = this.post.mix.uniforms; u.tilt.value = (1 - smooth(0, 0.6, lift)) * 0.85; u.flash.value = S.flash ?? 0; u.bloom.value = lerp(0.9, 0.42, day); u.expo.value = lerp(1.12, 0.86, day); u.focus.value.set(0.3, 0.62);
    const r = this.r; r.info.reset(); r.setRenderTarget(this.post.main); r.setClearColor(0x000000, 1); r.clear(); r.render(world.scene, world.cam); r.clearDepth(); r.render(this.scene, cam); this.post.finish(target, t);
  }
  /** 拍一張指定大小的照片，拍完恢復原本尺寸。 */
  shot(w, h, S) {
    const { w: w0, h: h0, dpr, scale } = this; this.scale = 1; this.resize(w, h, 1); const gr = this.post.mix.uniforms.grain; gr.value = 0.003; this.render({ ...S, viewH: S.viewH ?? 800, viewW: ((S.viewH ?? 800) * w) / h });
    const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(this.r.domElement, 0, 0); gr.value = 0.016; this.scale = scale; if (w0) this.resize(w0, h0, dpr); return c;
  }
}
/** 一個什麼都沒發生的畫面，拍照和首頁用。 */
export const REST = { p: 0, t: 0, lift: 0, climbed: 0, x: 0, ty: 112, tilt: 0, spin: 0, jig: 0, left: 8, fuel: 1, speed: 0, swing: 0, shield: 0, chute: 0, shake: 0, flash: 0, hot: false, flying: false, burning: false, blink: false, sparkle: false, calm: false, things: [], debris: [], bits: [], bursts: [], lines: [] };
export { bottomOf, FULL, LIFE, T, TOP };
