// 全部的圖都在這裡用 Canvas 畫。風格是沖天炮包裝紙：平塗、墨線、少少幾種油墨。
import { SEGMENTS } from './rules.js';

export const C = {
  ink: '#16203D', red: '#E03C2A', wine: '#9C1F2E', yolk: '#FFC42E', cream: '#FFF1CF', pink: '#FF8E8A',
  jade: '#2BA084', jadeLo: '#1A7565', jadeHi: '#86D8BC', sky: '#3E9DBB', tea: '#E3AE7C',
};
const TAU = Math.PI * 2;
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const hash = (n) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };

const circle = (c, x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, TAU); };
const poly = (c, pts) => { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); };
const fill = (c, f) => { c.fillStyle = f; c.fill(); };
const line = (c, w = 2.5, s = C.ink) => { c.lineWidth = w; c.strokeStyle = s; c.lineJoin = c.lineCap = 'round'; c.stroke(); };

/* ---------- 天空 ---------- */
const SKY = [
  [0, '#B4222F', '#E2432C', '#FF9B3D'],
  [9, '#C92C2F', '#EA5530', '#FFB04A'],
  [17, '#EE6A35', '#FA9A48', '#FFD98A'],
  [23, '#F7B25C', '#FCD98F', '#FFF1CF'],
  [30, '#5FB3C0', '#A5D8CF', '#FBEBC2'],
  [37, '#1F6C93', '#3E9DBB', '#A9DCD0'],
  [44, '#152A52', '#1E4C78', '#3A86A5'],
  [53, '#121B38', '#16264B', '#1F3C66'],
  [64, '#10172F', '#131D3C', '#18264A'],
  [200, '#10172F', '#131D3C', '#18264A'],
].map(([p, ...cs]) => [p, cs.map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)))]);
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

export function sky(c, W, H, p, t) {
  let i = 0;
  while (i < SKY.length - 2 && p > SKY[i + 1][0]) i++;
  const k = clamp((p - SKY[i][0]) / (SKY[i + 1][0] - SKY[i][0]), 0, 1);
  const [a, b, d] = [0, 1, 2].map((n) => mix(SKY[i][1][n], SKY[i + 1][1][n], k));
  const N = 9, bh = H / N, step = 30;
  for (let n = 0; n < N; n++) {
    const u = n / (N - 1), col = u < 0.5 ? mix(a, b, u * 2) : mix(b, d, u * 2 - 1);
    c.fillStyle = `rgb(${col.map(Math.round).join()})`;
    const y = n * bh;
    c.beginPath(); c.rect(-W / 2, y, W, bh + 1);
    if (n) { // 圓齒邊，像剪紙的雲
      const off = ((t * (n % 2 ? 5 : -5)) % step + step) % step;
      for (let x = -W / 2 - step + off; x < W / 2 + step; x += step) { c.moveTo(x + 15, y); c.arc(x, y + 2, 15.6, Math.PI, 0); }
    }
    c.fill();
  }
}

export function stars(c, W, H, scroll, a) {
  if (a <= 0) return;
  c.globalAlpha = a;
  for (let i = 0; i < 90; i++) {
    const depth = 0.04 + hash(i) * 0.12, x = (hash(i + 200) - 0.5) * W, y = (hash(i + 400) * H + scroll * depth) % H, r = 1 + hash(i + 600) * 1.8;
    c.fillStyle = i % 9 ? C.cream : C.yolk;
    if (i % 7) c.fillRect(x, y, r, r);
    else { const s = r * 3.2; poly(c, [[x, y - s], [x + s * 0.2, y - s * 0.2], [x + s, y], [x + s * 0.2, y + s * 0.2], [x, y + s], [x - s * 0.2, y + s * 0.2], [x - s, y], [x - s * 0.2, y - s * 0.2]]); c.fill(); }
  }
  c.globalAlpha = 1;
}

/** 祥雲：平底、同心圓線。 */
export function cloud(c, x, y, s, body = C.cream, edge = C.pink) {
  c.save(); c.translate(x, y); c.scale(s, s);
  const lobes = [[-46, -10, 22], [-14, -24, 32], [26, -16, 26], [54, -6, 16]];
  c.beginPath(); lobes.forEach(([lx, ly, r]) => { c.moveTo(lx + r, ly); c.arc(lx, ly, r, 0, TAU); }); c.rect(-62, -12, 126, 14); fill(c, body);
  c.beginPath(); lobes.forEach(([lx, ly, r]) => { for (let q = r - 6; q > 4; q -= 7) { c.moveTo(lx + q * Math.cos(-0.35), ly + q * Math.sin(-0.35)); c.arc(lx, ly, q, -0.35, -Math.PI * 0.95, true); } }); line(c, 2, edge);
  c.beginPath(); c.moveTo(-70, 9); c.lineTo(28, 9); c.moveTo(-34, 17); c.lineTo(66, 17); line(c, 5, body);
  c.restore();
}

/* ---------- 地面 ---------- */
export function hills(c, W, y) {
  c.beginPath(); c.moveTo(-W / 2, y + 40);
  for (let x = -W / 2; x <= W / 2 + 20; x += 20) c.lineTo(x, y - 66 - Math.sin(x * 0.006 + 1) * 26 - Math.sin(x * 0.017) * 12);
  c.lineTo(W / 2 + 20, y + 40); c.closePath(); fill(c, '#B92B34');
}
export function city(c, W, y, t) {
  // 後排
  for (let i = -Math.ceil(W / 76); i <= W / 76; i++) {
    const h = 46 + hash(i + 50) * 62, w = 30 + hash(i + 70) * 14, x = i * 38;
    if (Math.abs(x) < 58) continue;
    c.fillStyle = '#7C1B33'; c.fillRect(x - w / 2, y - h, w, h + 30);
    c.fillStyle = '#F2823A';
    for (let r = 0; r < 7; r++) for (let q = 0; q < 3; q++) if (hash(i * 31 + r * 7 + q) > 0.62 && r * 11 + 14 < h) c.fillRect(x - w / 2 + 6 + q * 9, y - h + 8 + r * 11, 4, 5);
  }
  // 摩天輪
  const fx = -Math.min(W * 0.36, 250), fy = y - 104;
  circle(c, fx, fy, 38); line(c, 3, C.ink);
  c.beginPath(); for (let i = 0; i < 6; i++) { const a = t * 0.12 + (i * TAU) / 12; c.moveTo(fx + Math.cos(a) * 38, fy + Math.sin(a) * 38); c.lineTo(fx - Math.cos(a) * 38, fy - Math.sin(a) * 38); } line(c, 1.3, C.ink);
  for (let i = 0; i < 12; i++) { const a = t * 0.12 + (i * TAU) / 12; circle(c, fx + Math.cos(a) * 38, fy + Math.sin(a) * 38, 3.6); fill(c, i % 2 ? C.yolk : C.pink); }
  // 前排
  for (let i = -Math.ceil(W / 108); i <= W / 108; i++) {
    const x = i * 54, h = 26 + hash(i + 5) * 58, w = 46 + hash(i + 9) * 14;
    if (Math.abs(x) < 80) continue;
    c.fillStyle = C.ink; c.fillRect(x - w / 2, y - h, w, h + 30);
    if (hash(i + 3) > 0.6) c.fillRect(x - 2, y - h - 14, 3, 16);
    for (let r = 0; r < 6; r++) for (let q = 0; q < 4; q++) if (r * 12 + 14 < h && hash(i * 17 + r * 5 + q) > 0.5) { c.fillStyle = hash(i + r + q * 3) > 0.8 ? C.jadeHi : C.yolk; c.fillRect(x - w / 2 + 7 + q * 10, y - h + 8 + r * 12, 5, 6); }
  }
}
export function crowd(c, W, y, depth, t) {
  c.fillStyle = C.ink; c.fillRect(-W / 2, y, W, depth);
  c.beginPath();
  for (let i = -Math.ceil(W / 44); i <= W / 44; i++) { const x = i * 22 + hash(i) * 8, r = 8 + hash(i + 40) * 3, yy = y + 2 - Math.abs(Math.sin(t * 1.6 + hash(i + 80) * 6)) * 2; c.moveTo(x + r, yy); c.arc(x, yy, r, 0, TAU); }
  fill(c, C.ink);
  for (let i = -Math.ceil(W / 44); i <= W / 44; i++) if (hash(i + 90) > 0.55) { const x = i * 22 + 11, yy = y - 13 - hash(i + 91) * 7; c.fillStyle = C.ink; c.fillRect(x - 1, yy + 6, 3, 14); c.fillStyle = Math.sin(t * 2 + i * 1.7) > 0.75 ? '#fff' : C.cream; c.fillRect(x - 4.5, yy - 3, 9, 13); }
}

/* ---------- 台北 101 ---------- */
export const T = { spire: 58, crown: 42, seg: 34, base: 108 };
export const TOP = T.spire + T.crown;               // 塔尖到第一節頂
export const FULL = TOP + SEGMENTS * T.seg + T.base; // 塔尖到地面
export const bottomOf = (left) => TOP + left * T.seg;

function segment(c, y, row, lit) {
  const h = T.seg, a = 26, b = 18.5;
  poly(c, [[-a, y], [a, y], [b, y + h], [-b, y + h]]); fill(c, C.jade);
  poly(c, [[-a, y], [-a + 10, y], [-b + 6, y + h], [-b, y + h]]); fill(c, C.jadeHi);
  poly(c, [[a - 11, y], [a, y], [b, y + h], [b - 7, y + h]]); fill(c, C.jadeLo);
  for (let r = 0; r < 5; r++) {
    const yy = y + 9 + r * 4.9, hw = lerp(a, b, (yy - y) / h) - 4;
    for (let q = 0; q < 5; q++) { c.fillStyle = lit(r, q) ?? '#125648'; c.fillRect(-hw + (q * hw * 2) / 5 + 0.6, yy, (hw * 2) / 5 - 1.4, 3); }
  }
  poly(c, [[-a, y], [a, y], [b, y + h], [-b, y + h]]); line(c, 2);
  c.beginPath(); c.rect(-a - 2.5, y - 1, a * 2 + 5, 5); fill(c, C.cream); line(c, 1.8);
  // 如意
  circle(c, -3.4, y + 5, 3.4); fill(c, C.yolk); line(c, 1.3); circle(c, 3.4, y + 5, 3.4); fill(c, C.yolk); line(c, 1.3);
}

export function crown(c, swing = 0, beacon = true) {
  c.beginPath(); c.moveTo(-1, 0); c.lineTo(1, 0); c.lineTo(3.4, T.spire); c.lineTo(-3.4, T.spire); c.closePath(); fill(c, C.cream); line(c, 1.8);
  for (const [y, w] of [[26, 3.6], [38, 4.6], [48, 6]]) { c.beginPath(); c.rect(-w, y, w * 2, 4); fill(c, C.jade); line(c, 1.5); }
  circle(c, 0, 0, 3.4); fill(c, beacon ? C.red : C.cream); line(c, 1.5);
  for (const [y, w, h] of [[58, 9, 9], [67, 14, 9]]) { c.beginPath(); c.rect(-w, y, w * 2, h); fill(c, C.jade); c.fillStyle = C.jadeHi; c.fillRect(-w, y, w * 0.45, h); c.fillStyle = C.jadeLo; c.fillRect(w * 0.55, y, w * 0.45, h); c.beginPath(); c.rect(-w, y, w * 2, h); line(c, 1.8); }
  poly(c, [[-20, 76], [20, 76], [23, 100], [-23, 100]]); fill(c, C.jade); poly(c, [[-20, 76], [-11, 76], [-13, 100], [-23, 100]]); fill(c, C.jadeHi); poly(c, [[11, 76], [20, 76], [23, 100], [13, 100]]); fill(c, C.jadeLo);
  poly(c, [[-20, 76], [20, 76], [23, 100], [-23, 100]]); line(c, 2);
  // 風阻尼器
  circle(c, 0, 88, 9.5); fill(c, C.ink);
  const bx = Math.sin(swing) * 6, by = 80 + Math.cos(swing) * 8.5;
  c.beginPath(); c.moveTo(0, 79.5); c.lineTo(bx, by); line(c, 1.2, C.cream);
  circle(c, bx, by, 4.8); fill(c, C.yolk); circle(c, bx - 1.5, by - 1.6, 1.3); fill(c, '#fff');
  circle(c, 0, 88, 9.5); line(c, 1.8, C.cream);
}

/** 塔尖在 (0,0)。burn 是最下面那節剩的油，hot 代表現在可以完美分節。 */
export function tower(c, { left = SEGMENTS, burn = null, hot = false, t = 0, swing = 0 } = {}) {
  for (let i = left - 1; i >= 0; i--) {
    const last = i === left - 1 && burn !== null, on = hot && Math.floor(t * 12) % 2 ? '#fff' : hot ? C.red : C.yolk;
    segment(c, TOP + i * T.seg, i, (r, q) => (last ? (r >= Math.round((1 - burn) * 5) ? on : null) : hash(i * 13 + r * 5 + q * 3 + (Math.floor(t * 0.7 + i) % 5) * 0.01) > 0.42 ? C.yolk : null));
  }
  crown(c, swing, Math.sin(t * 5) > -0.3);
}

/** 裙樓與底座，留在地面。y 是地面。 */
export function base(c, y) {
  const top = y - T.base;
  c.beginPath(); c.rect(30, y - 34, 74, 36); fill(c, C.cream); c.fillStyle = C.jadeLo; for (let i = 0; i < 6; i++) c.fillRect(48 + i * 9, y - 25, 5, 16); c.beginPath(); c.rect(30, y - 34, 74, 36); line(c, 2.2);
  const p = [[-23, top], [23, top], [43, y + 2], [-43, y + 2]];
  poly(c, p); fill(c, C.jade); poly(c, [[-23, top], [-13, top], [-27, y + 2], [-43, y + 2]]); fill(c, C.jadeHi); poly(c, [[13, top], [23, top], [43, y + 2], [26, y + 2]]); fill(c, C.jadeLo);
  for (let r = 0; r < 12; r++) { const yy = top + 24 + r * 6.4, hw = lerp(23, 43, (yy - top) / T.base) - 5; for (let q = 0; q < 6; q++) { c.fillStyle = hash(r * 9 + q * 4 + 3) > 0.45 ? C.yolk : '#125648'; c.fillRect(-hw + (q * hw * 2) / 6 + 0.6, yy, (hw * 2) / 6 - 1.6, 3.6); } }
  poly(c, p); line(c, 2.4);
  c.beginPath(); c.rect(-26, top - 1, 52, 5); fill(c, C.cream); line(c, 1.8);
  // 古錢
  circle(c, 0, top + 13, 7.5); fill(c, C.yolk); line(c, 1.6); c.beginPath(); c.rect(-2.3, top + 10.7, 4.6, 4.6); fill(c, C.ink);
}

export function flame(c, y, power, t) {
  const w = 15 + power * 3, len = (46 + power * 34) * (0.88 + 0.12 * Math.sin(t * 47)), sway = Math.sin(t * 31) * 3;
  const f = (k, col, ink) => { c.beginPath(); c.moveTo(-w * k, y); c.bezierCurveTo(-w * k * 1.5, y + len * k * 0.45, sway - 4, y + len * k * 0.7, sway, y + len * k); c.bezierCurveTo(sway + 4, y + len * k * 0.7, w * k * 1.5, y + len * k * 0.45, w * k, y); c.closePath(); fill(c, col); if (ink) line(c, 2.2); };
  f(1, C.yolk, true); f(0.72, C.pink); f(0.5, C.cream);
}

export function parachute(c, y, s = 1) {
  c.save(); c.translate(0, y); c.scale(s, s);
  c.beginPath(); for (const x of [-40, -14, 14, 40]) { c.moveTo(x, -44); c.lineTo(0, 0); } line(c, 1.6);
  c.beginPath(); c.moveTo(-42, -44); c.bezierCurveTo(-42, -96, 42, -96, 42, -44); c.quadraticCurveTo(28, -54, 14, -44); c.quadraticCurveTo(0, -54, -14, -44); c.quadraticCurveTo(-28, -54, -42, -44); c.closePath(); fill(c, C.red); line(c, 2.4);
  c.beginPath(); c.moveTo(-14, -44); c.bezierCurveTo(-16, -70, -8, -82, 0, -83); c.bezierCurveTo(8, -82, 16, -70, 14, -44); c.quadraticCurveTo(0, -54, -14, -44); c.closePath(); fill(c, C.yolk); line(c, 2);
  c.restore();
}

/** 印刷感的煙火花。k 從 0 走到 1。 */
export function burst(c, b, k) {
  const e = 1 - (1 - k) ** 3, r1 = b.r * e, r0 = b.r * smooth(0.15, 1, k) * 0.92, w = (1 - k) * 3.4 + 0.4;
  c.beginPath(); for (let i = 0; i < b.n; i++) { const a = b.a + (i * TAU) / b.n; c.moveTo(b.x + Math.cos(a) * r0, b.y + Math.sin(a) * r0); c.lineTo(b.x + Math.cos(a) * r1, b.y + Math.sin(a) * r1); } line(c, w, b.c);
  c.beginPath(); for (let i = 0; i < b.n; i++) { const a = b.a + ((i + 0.5) * TAU) / b.n, q = r1 * 0.68, s = (1 - k) * 4; c.moveTo(b.x + Math.cos(a) * q + s, b.y + Math.sin(a) * q); c.arc(b.x + Math.cos(a) * q, b.y + Math.sin(a) * q, s, 0, TAU); } fill(c, b.c2);
}

/* ---------- 障礙與補給，半徑約 24 ---------- */
export const ACTORS = {
  lantern(c, t) {
    c.rotate(Math.sin(t * 1.3) * 0.1);
    c.beginPath(); c.moveTo(-15, 22); c.lineTo(-22, -14); c.quadraticCurveTo(-20, -28, 0, -28); c.quadraticCurveTo(20, -28, 22, -14); c.lineTo(15, 22); c.closePath(); fill(c, C.cream); line(c);
    c.beginPath(); c.moveTo(-7, 22); c.lineTo(-10, -26); c.moveTo(7, 22); c.lineTo(10, -26); line(c, 1.6, C.pink);
    c.beginPath(); c.moveTo(0, -14); c.lineTo(9, -4); c.lineTo(0, 6); c.lineTo(-9, -4); c.closePath(); fill(c, C.red);
    circle(c, 0, 24, 5 + Math.sin(t * 20)); fill(c, C.yolk); line(c, 1.8);
  },
  drone(c, t) {
    c.rotate(Math.sin(t * 2.2) * 0.12);
    c.beginPath(); c.moveTo(-24, -9); c.lineTo(24, -9); line(c, 5);
    for (const x of [-24, 24]) { c.beginPath(); c.ellipse(x, -15, 13, 3 + Math.abs(Math.sin(t * 40)) * 2, 0, 0, TAU); fill(c, C.cream); line(c, 1.8); }
    c.beginPath(); c.roundRect(-13, -12, 26, 20, 7); fill(c, C.pink); line(c); circle(c, 0, 8, 6); fill(c, C.ink); circle(c, 2, 7, 2); fill(c, C.jadeHi);
  },
  storm(c, t) {
    poly(c, [[-4, 8], [10, 8], [3, 20], [12, 20], [-6, 42], [-1, 26], [-10, 26]]); fill(c, Math.sin(t * 9) > -0.4 ? C.yolk : C.cream); line(c, 2.2);
    c.beginPath(); for (const [x, y, r] of [[-20, 0, 13], [-3, -10, 18], [18, -1, 14]]) { c.moveTo(x + r, y); c.arc(x, y, r, 0, TAU); } c.rect(-24, -2, 46, 15); fill(c, C.ink);
    c.beginPath(); c.arc(-3, -10, 11, -0.3, -2.8, true); c.moveTo(-14, 0); c.arc(-20, 0, 7, -0.3, -2.8, true); line(c, 2, C.pink);
  },
  balloon(c, t) {
    c.rotate(Math.sin(t * 1.1) * 0.12);
    c.beginPath(); c.moveTo(0, 12); c.quadraticCurveTo(5, 22, 0, 30); line(c, 1.8); c.beginPath(); c.rect(-7, 29, 14, 10); fill(c, C.red); line(c, 2);
    circle(c, 0, -8, 22); fill(c, C.cream); line(c); c.beginPath(); c.arc(0, -8, 15, -1.9, -2.9, true); line(c, 3, '#fff'); poly(c, [[-4, 18], [4, 18], [0, 12]]); fill(c, C.ink);
  },
  meteor(c, t) {
    poly(c, [[-15, -8], [0, -58], [3, -34], [12, -48], [15, -6]]); fill(c, C.yolk); line(c, 2);
    c.rotate(t * 1.4); poly(c, [[-19, -5], [-10, -18], [8, -19], [20, -6], [16, 13], [-1, 20], [-16, 13]]); fill(c, C.wine); line(c); circle(c, -5, -4, 4.5); fill(c, C.red); circle(c, 7, 6, 3); fill(c, C.red);
  },
  satellite(c, t) {
    c.rotate(Math.sin(t * 0.7) * 0.5 + 0.4);
    for (const s of [-1, 1]) { c.beginPath(); c.rect(s > 0 ? 13 : -39, -10, 26, 20); fill(c, C.sky); line(c, 2, C.cream); c.beginPath(); c.moveTo(s * 26, -10); c.lineTo(s * 26, 10); c.moveTo(s * 13, 0); c.lineTo(s * 39, 0); line(c, 1.4, C.cream); }
    c.beginPath(); c.roundRect(-12, -14, 24, 28, 4); fill(c, C.yolk); line(c); c.beginPath(); c.arc(0, -20, 9, 0.2, Math.PI - 0.2); fill(c, C.cream); line(c, 2);
  },
  junk(c, t) {
    c.rotate(t * 1.8); poly(c, [0, 1, 2, 3, 4, 5].map((i) => [Math.cos((i * TAU) / 6) * 20, Math.sin((i * TAU) / 6) * 20])); fill(c, '#B9C4CF'); line(c, 2.5, C.cream); circle(c, 0, 0, 8.5); fill(c, C.ink); line(c, 2, C.cream);
  },
  ufo(c, t) {
    c.rotate(Math.sin(t * 2) * 0.14); c.beginPath(); c.arc(0, -4, 14, Math.PI, 0); c.closePath(); fill(c, C.jadeHi); line(c, 2.2);
    c.beginPath(); c.ellipse(0, 2, 30, 10, 0, 0, TAU); fill(c, C.pink); line(c, 2.5, C.cream); for (let i = -2; i <= 2; i++) { circle(c, i * 10, 3 + (2 - Math.abs(i)) * 1.2, 2.6); fill(c, Math.floor(t * 6 + i) % 2 ? C.yolk : C.red); }
  },
};
function badge(c, t, col) {
  c.save(); c.rotate(t * 0.5); c.beginPath(); for (let i = 0; i < 24; i++) { const r = i % 2 ? 27 : 33, a = (i * TAU) / 24; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); fill(c, col); line(c, 2.4); c.restore();
}
export const PICKUPS = {
  tea(c, t) {
    badge(c, t, C.jadeHi);
    c.beginPath(); c.moveTo(3, -10); c.lineTo(8, -25); line(c, 5); c.beginPath(); c.moveTo(3, -10); c.lineTo(8, -25); line(c, 2.6, C.red);
    poly(c, [[-12, -9], [12, -9], [8.5, 19], [-8.5, 19]]); fill(c, C.tea); for (const [x, y] of [[-5, 15], [0, 15.5], [5, 15], [-2.5, 11], [2.7, 11], [-5.5, 8]]) { circle(c, x, y, 2.4); fill(c, C.ink); }
    poly(c, [[-12, -9], [12, -9], [8.5, 19], [-8.5, 19]]); line(c, 2.2); c.beginPath(); c.roundRect(-14, -13, 28, 5, 2); fill(c, C.cream); line(c, 2);
  },
  rocket(c, t) {
    badge(c, -t, C.yolk); c.rotate(0.5);
    c.beginPath(); c.moveTo(0, 4); c.lineTo(0, 25); line(c, 3); c.beginPath(); c.rect(-6, -11, 12, 20); fill(c, C.red); line(c, 2.2); c.fillStyle = C.cream; c.fillRect(-5, -4, 10, 3.5); c.fillRect(-5, 2, 10, 3.5); poly(c, [[-9, -11], [9, -11], [0, -25]]); fill(c, C.jade); line(c, 2.2);
  },
};
export const HITBOX = { lantern: 19, drone: 20, storm: 23, balloon: 21, meteor: 19, satellite: 21, junk: 18, ufo: 20, tea: 34, rocket: 34 };

/* ---------- 遠景 ---------- */
export function mountain(c, x, y, s, snow) {
  c.save(); c.translate(x, y); c.scale(s, s);
  poly(c, [[-210, 300], [-120, 150], [-86, 164], [-30, 40], [0, 0], [26, 46], [64, 88], [92, 80], [150, 176], [230, 300]]); fill(c, '#2C2A55');
  poly(c, [[0, 0], [26, 46], [64, 88], [92, 80], [150, 176], [230, 300], [60, 300], [34, 170], [44, 110], [6, 70]]); fill(c, C.ink);
  if (snow) { poly(c, [[-30, 40], [0, 0], [26, 46], [50, 72], [30, 66], [16, 86], [2, 60], [-14, 78], [-24, 56], [-44, 72]]); fill(c, C.cream); }
  for (const [cx, cy, cs] of [[-130, 292, 1.5], [20, 300, 1.8], [160, 290, 1.4]]) cloud(c, cx, cy, cs, C.cream, C.pink);
  c.restore();
}
export function station(c, x, y, s, t) {
  c.save(); c.translate(x, y); c.scale(s, s); c.rotate(-0.18);
  c.beginPath(); c.rect(-96, -4, 192, 8); fill(c, '#B9C4CF'); line(c, 2, C.cream);
  for (const px of [-92, -62, 48, 78]) for (const sy of [-1, 1]) { c.beginPath(); c.rect(px, sy > 0 ? 7 : -53, 18, 46); fill(c, '#D98A34'); line(c, 2, C.cream); c.beginPath(); c.moveTo(px + 9, sy > 0 ? 7 : -53); c.lineTo(px + 9, sy > 0 ? 53 : -7); line(c, 1.2, C.cream); }
  for (const [mx, my, w, h] of [[-32, -9, 64, 18], [-9, -32, 18, 64]]) { c.beginPath(); c.roundRect(mx, my, w, h, 8); fill(c, C.cream); line(c, 2); }
  circle(c, 0, 0, 5); fill(c, C.sky); line(c, 1.6); if (Math.sin(t * 4) > 0) { circle(c, 96, 0, 3); fill(c, C.red); }
  c.restore();
}
export function earth(c, x, y, r, t) {
  c.save(); c.translate(x, y);
  circle(c, 0, 0, r * 1.03 + 5); fill(c, C.jadeHi); circle(c, 0, 0, r); fill(c, C.sky);
  circle(c, 0, 0, r); c.clip();
  // 台灣和鄰近的陸地，畫在最靠近鏡頭的那一面
  const k = Math.min(1, r / 500); c.save(); c.translate(0, -r + 78 * k); c.scale(k, k);
  c.beginPath(); c.moveTo(12, -40); c.bezierCurveTo(26, -32, 20, 0, 4, 34); c.bezierCurveTo(-4, 30, -16, 8, -12, -10); c.bezierCurveTo(-8, -26, 0, -42, 12, -40); fill(c, C.jade); line(c, 2, C.cream);
  c.beginPath(); c.moveTo(-900, -20); c.lineTo(-260, -52); c.bezierCurveTo(-120, -60, -100, -30, -130, -4); c.bezierCurveTo(-160, 40, -280, 70, -340, 120); c.lineTo(-900, 700); c.closePath(); fill(c, C.jade);
  c.beginPath(); c.moveTo(200, -20); c.bezierCurveTo(240, -40, 330, -30, 400, 10); c.bezierCurveTo(330, 6, 260, 14, 200, -20); fill(c, C.jade);
  c.restore();
  if (r > 60) for (let i = 0; i < 7; i++) cloud(c, (((hash(i) * 1400 + t * 6) % 1400) - 700) * k, -r + (60 + hash(i + 8) * 150) * k, 0.7 * k, C.cream, C.jadeHi);
  c.restore();
}
export function moon(c, x, y, r) {
  c.save(); c.translate(x, y); circle(c, 0, 0, r); fill(c, C.cream); c.save(); circle(c, 0, 0, r); c.clip();
  circle(c, r * 0.22, r * 0.16, r); c.lineWidth = r * 0.12; c.strokeStyle = '#F3D9A4'; c.stroke();
  for (const [mx, my, mr] of [[-0.5, -0.45, 0.15], [0.45, -0.55, 0.1], [0.6, 0.35, 0.17], [-0.62, 0.4, 0.1], [0.1, 0.72, 0.12]]) { circle(c, mx * r, my * r, mr * r); fill(c, '#F3D9A4'); }
  c.restore();
  // 玉兔和杵臼
  c.scale(r / 100, r / 100); c.fillStyle = C.ink;
  for (const a of [-0.5, -0.15]) { c.save(); c.translate(-18, -26); c.rotate(a); c.beginPath(); c.ellipse(0, -17, 5, 17, 0, 0, TAU); c.fill(); c.restore(); }
  circle(c, -14, -20, 12); c.fill(); c.beginPath(); c.ellipse(-20, 10, 16, 22, 0.15, 0, TAU); c.fill(); circle(c, -36, 24, 6); c.fill();
  c.beginPath(); c.moveTo(-12, 0); c.lineTo(12, -6); line(c, 7); c.beginPath(); c.moveTo(14, -34); c.lineTo(14, 12); line(c, 6); poly(c, [[0, 10], [30, 10], [24, 32], [6, 32]]); c.fill();
  circle(c, -10, -22, 1.8); fill(c, C.red); c.restore();
}
export function mars(c, x, y, r) {
  c.save(); c.translate(x, y); circle(c, 0, 0, r); fill(c, C.red); circle(c, 0, 0, r); c.clip();
  for (let i = -3; i < 4; i++) { c.beginPath(); c.ellipse(Math.sin(i * 2) * r * 0.3, i * r * 0.28, r * 0.8, r * 0.06, 0.05, 0, TAU); fill(c, i % 2 ? '#C22F27' : '#F0693F'); }
  c.beginPath(); c.ellipse(0, -r * 0.97, r * 0.4, r * 0.14, 0, 0, TAU); fill(c, C.cream); c.restore();
}
