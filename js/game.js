import { Flight, MILESTONES, SEGMENTS, ZONE, countdownText, formatHeight, heightText, ignition, nextNewYear, nextOf, progressOf, reached, scrollSpeed, towersText } from './rules.js';
import * as D from './draw.js';
import { isMuted, setMuted, sfx, suspend, thrust, unlock } from './audio.js';
import { copyLink, shareCard } from './share.js';
import { drawFigures } from './figures.js';

const { C, clamp, lerp, smooth } = D;
const $ = (id) => document.getElementById(id);
const stage = $('stage'), cv = $('cv'), ctx = cv.getContext('2d', { alpha: false });
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const rnd = (a = 1, b = 0) => b + Math.random() * (a - b);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const FONT = '"Dela Gothic One","PingFang TC","Noto Sans TC",sans-serif';
const SMALL = '"PingFang TC","Noto Sans TC","Microsoft JhengHei",sans-serif';
const buzz = (v) => { if (navigator.userActivation?.hasBeenActive !== false) navigator.vibrate?.(v); };
const store = {
  get: (k) => { try { return localStorage.getItem(`launch101.${k}`); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem(`launch101.${k}`, v); } catch { /* 無痕模式 */ } },
};

let best = Number(store.get('best')) || 0, learned = store.get('learned') === '1';
const rival = (() => { const h = Number(new URLSearchParams(location.hash.slice(1)).get('beat')); return h > 0 && h < 1e14 ? h : 0; })();

/* ---------- 畫面大小 ---------- */
let cssW = 0, cssH = 0, dpr = 1, unit = 1;
function resize() {
  cssW = stage.clientWidth; cssH = stage.clientHeight; dpr = Math.min(devicePixelRatio || 1, 2); unit = cssH / 800;
  cv.width = Math.round(cssW * dpr); cv.height = Math.round(cssH * dpr);
}
resize();

/* ---------- 狀態 ---------- */
let state = 'title', paused = false, held = false, onScreen = true; // held 只給自動測試用
let now = 0, count = 0, lift = 0, climbed = 0, shake = 0, freeze = 0, landT = 0, celebrate = 0;
let f = new Flight(), x = 0, tx = 0, vx = 0, tilt = 0, swing = 0, swingV = 0, rowGap = 0, sinceTea = 0, wasHot = false, wasDry = false, passed = 0;
let things = [], lines = [], debris = [], bits = [], bursts = [], pops = [], clouds = [], marks = [];
const keys = new Set();

const setState = (s) => { state = s; document.body.dataset.state = s; };

function reset() {
  f = new Flight(); x = tx = vx = tilt = swing = swingV = 0; lift = climbed = shake = freeze = landT = 0; rowGap = 150; sinceTea = 0; wasHot = wasDry = false; passed = 0;
  things = []; lines = []; debris = []; bits = []; bursts = []; pops = [];
  clouds = Array.from({ length: 5 }, (_, i) => ({ x: rnd(1, -1), y: i * 190 - 80, s: rnd(1.1, 0.6), k: rnd(0.55, 0.3) }));
  marks = MILESTONES.slice(1).map((m) => ({ p: m.p, m }));
  if (best > 400) marks.push({ p: progressOf(best), text: '你的紀錄', c: C.pink });
  if (rival) marks.push({ p: progressOf(rival), text: '朋友的紀錄', c: C.jadeHi });
  marks.sort((a, b) => a.p - b.p);
}

function start() {
  unlock(); reset(); count = 2.7; setState('count'); document.activeElement?.blur(); scrollTo(0, 0);
  $('hint').textContent = '數到 0 的瞬間，按下去點火'; sfx.tick();
}
function ignite(offset) {
  const ig = ignition(offset); f = new Flight(ig.boost); setState('fly'); sfx.go();
  shake = 16; buzz(60);
  const word = { perfect: '完美點火', good: '點火', late: '慢半拍' }[ig.grade];
  pops.push({ text: word, c: ig.grade === 'perfect' ? C.yolk : C.cream, t: 0, y: 0 });
  for (let i = 0; i < 46; i++) smoke(rnd(60, -60), D.FULL - 20, rnd(330, -330), rnd(40, -90), rnd(34, 14), rnd(1.5, 0.8));
  if (ig.grade === 'perfect') sideFire(7);
  $('hint').textContent = matchMedia('(pointer: coarse)').matches ? '手指左右拖，閃開障礙' : '滑鼠或 ← → 閃開障礙';
  setTimeout(() => { if (state === 'fly' && learned) $('hint').textContent = ''; }, 2600);
}
function press() {
  if (state === 'count') { if (count < 0.6) ignite(count); else sfx.hold(); } else if (state === 'fly') split();
}
function split() {
  if (paused) return;
  const r = f.separate(); if (!r) return;
  if (r.grade === 'hold') { sfx.hold(); pops.push({ text: '還有油', c: C.cream, t: 0.4, y: 90 }); return; }
  onSplit(r);
}
const WORDS = { perfect: '完美', good: '不錯', early: '太早', late: '太晚' };
function onSplit(r) {
  const y = D.bottomOf(r.left);
  debris.push({ x, y: tipY() + y, vx: rnd(60, -60), vy: 120, a: tilt, va: rnd(1.6, -1.6), t: 0 });
  sfx.separate(r.grade, r.combo); shake = Math.max(shake, r.grade === 'perfect' ? 11 : 6); buzz(r.grade === 'perfect' ? [20, 30, 20] : 20);
  pops.push({ text: r.combo > 1 ? `完美 ×${r.combo}` : WORDS[r.grade], c: { perfect: C.yolk, good: C.jadeHi, early: C.cream, late: C.pink }[r.grade], t: 0, y: 40 });
  if (r.grade === 'perfect') { sideFire(3 + Math.min(r.combo, 6)); if (!calm) freeze = 0.05; }
  for (let i = 0; i < 9; i++) smoke(rnd(22, -22), y, rnd(150, -150), rnd(90, 10), rnd(17, 8), rnd(0.8, 0.4));
  if (!learned) { learned = true; store.set('learned', '1'); $('hint').textContent = '每一節快燒完時都按一次'; setTimeout(() => { if (state === 'fly') $('hint').textContent = ''; }, 2400); }
  wasHot = wasDry = false;
}

/** 從樓身兩側噴出去的煙火，跟跨年那一套一樣。 */
function sideFire(n) {
  for (let i = 0; i < n; i++) for (const s of [-1, 1]) {
    const y = D.TOP + rnd(Math.max(1, f.left) * D.T.seg), c = pick([C.yolk, C.cream, C.pink, C.jadeHi]);
    for (let j = 0; j < (calm ? 3 : 7); j++) bits.push({ kind: 'spark', x: x + s * 24, y: tipY() + y, vx: s * rnd(620, 260), vy: rnd(120, -260), r: rnd(4, 2), t: 0, life: rnd(0.9, 0.45), c });
  }
}
function smoke(dx, dy, svx, svy, r, life) { bits.push({ kind: 'smoke', x: x + dx, y: tipY() + dy, vx: svx, vy: svy, r, t: 0, life, c: pick([C.cream, C.cream, '#FFD9A8', C.pink]) }); }

/* ---------- 尺寸換算 ---------- */
const zoom = () => lerp(1, 0.74, smooth(0, 1, lift));
const viewH = () => 800 / zoom();
const viewW = () => cssW / (unit * zoom());
const tipY = () => lerp(lerp(112, viewH() * 0.44, smooth(0, 1, lift)), 168, state === 'result' ? 1 : state === 'land' ? smooth(0, 1.4, landT) : 0); // 降落時移到上方，讓出成績卡的位置
const field = () => Math.min(viewW() / 2 - 32, 250);

/* ---------- 出怪 ---------- */
const WHERE = [
  [8, ['lantern', 'lantern', 'drone']], [20, ['storm', 'lantern', 'balloon']], [30, ['balloon', 'storm', 'balloon', 'drone']],
  [42, ['meteor', 'balloon', 'satellite']], [54, ['satellite', 'junk', 'meteor']], [70, ['satellite', 'junk', 'meteor', 'ufo']], [1e9, ['meteor', 'ufo', 'meteor']],
];
function add(kind, ox, good = false) {
  const o = { kind, x: ox, x0: ox, y: -70, vx: 0, vy: 0, t: rnd(9), good, r: D.HITBOX[kind], sway: 0, dead: 0 };
  if (kind === 'drone' || kind === 'ufo') o.sway = rnd(75, 35);
  if (kind === 'meteor') { o.vy = rnd(150, 60); o.vx = rnd(30, -30); }
  if (kind === 'balloon' || kind === 'lantern') o.vy = -rnd(45, 15);
  things.push(o);
}
function spawnRow() {
  const F = field(), hard = clamp(f.p / 60, 0, 1), aimed = () => clamp(x + rnd(50, -50), -F, F);
  rowGap = lerp(300, 215, hard) * rnd(1.15, 0.9); sinceTea++;
  if (sinceTea > 8 || (sinceTea > 3 && Math.random() < 0.17)) { sinceTea = 0; add('tea', rnd(F, -F), true); return; }
  if (Math.random() < 0.05) { add('rocket', rnd(F, -F), true); return; }
  const kinds = WHERE.find(([p]) => f.p < p)[1], a = Math.random() < 0.42 ? aimed() : rnd(F, -F);
  add(pick(kinds), a);
  if (Math.random() < lerp(0.08, 0.42, hard)) { const b = a + (a > 0 ? -1 : 1) * rnd(F * 1.25, 165); if (Math.abs(b) <= F) add(pick(kinds), b); }
}

/* ---------- 更新 ---------- */
function update(dt) {
  now += dt;
  if (state === 'title' || state === 'count') {
    if (Math.random() < dt * (celebrate > 0 ? 5 : 0.75)) bloom(rnd(0.46, -0.46) * viewW(), rnd(430, 110), rnd(95, 45));
    celebrate = Math.max(0, celebrate - dt);
  }
  if (state === 'count') {
    const before = Math.ceil(count / 0.9); count -= dt; const after = Math.ceil(count / 0.9);
    if (after !== before && after > 0) sfx.tick();
    if (count < 1) smoke(rnd(40, -40), D.FULL - 12, rnd(160, -160), rnd(0, -30), rnd(15, 7), 0.7);
    if (count < -0.5) ignite(count);
  }
  if (state === 'fly') fly(dt);
  if (state === 'land') {
    landT += dt; const ds = -46 * dt; climbed += ds; moveWorld(ds, dt); x += (0 - x) * dt * 1.5; tilt = Math.sin(now * 1.4) * 0.09; swingV += (-Math.sin(swing) * 22 - swingV * 0.5) * dt; swing += swingV * dt;
    if (landT > 1.5) finish();
  }
  if (state === 'result') { tilt = Math.sin(now * 1.4) * 0.09; moveWorld(-46 * dt, dt); swing = Math.sin(now * 1.4 + 1) * 0.4; if (Math.random() < dt * 0.7) bloom(rnd(0.46, -0.46) * viewW(), rnd(0.5, 0.05) * viewH(), rnd(90, 45)); }
  shake *= Math.exp(-dt * 6);
  for (const b of bits) { b.t += dt; b.x += b.vx * dt; b.y += b.vy * dt; if (b.kind === 'spark') { b.vx *= Math.exp(-dt * 2.4); b.vy += 330 * dt; } else { b.vx *= Math.exp(-dt * 2); } }
  bits = bits.filter((b) => b.t < b.life).slice(-520);
  for (const b of bursts) b.t += dt; bursts = bursts.filter((b) => b.t < 1.2);
  for (const p of pops) p.t += dt; pops = pops.filter((p) => p.t < 1.1).slice(-3);
}
function bloom(bx, by, r) { bursts.push({ x: bx, y: by, r, t: 0, a: rnd(1), n: pick([12, 16, 20]), c: pick([C.yolk, C.cream, C.pink]), c2: pick([C.cream, C.yolk, C.jadeHi]) }); }

function moveWorld(ds, dt) {
  const H = viewH();
  for (const c of clouds) { c.y += ds * c.k; if (c.y > H + 90) { c.y = -90; c.x = rnd(1, -1); c.s = rnd(1.25, 0.6); } if (c.y < -100) c.y = H + 80; }
  for (const l of lines) l.y += ds; lines = lines.filter((l) => l.y < H + 460 && l.y > -300);
  for (const d of debris) { d.t += dt; d.vy = Math.min(d.vy + 340 * dt, d.t > 0.55 ? 150 : 400); d.x += d.vx * dt; d.y += d.vy * dt + ds * 0.35; d.a += (d.t > 0.55 ? -d.a * 3 : d.va) * dt; } debris = debris.filter((d) => d.y < H + 140);
  for (const b of bits) b.y += ds * (b.kind === 'smoke' ? 0.8 : 0.3);
  for (const o of things) { o.t += dt; o.x0 += o.vx * dt; o.x = o.x0 + (o.sway ? Math.sin(o.t * 1.9) * o.sway : 0); o.y += ds + o.vy * dt; if (o.dead) o.dead += dt; }
  things = things.filter((o) => o.y < H + 90 && o.dead < 0.8 && o.y > -260);
}

function fly(dt) {
  // 第一次玩：快燒完時放慢，讓玩家看懂要按哪裡
  if (!learned && f.hot) { dt *= 0.22; $('hint').textContent = matchMedia('(pointer: coarse)').matches ? '就是現在！點一下，丟掉燒完的那節' : '就是現在！按空白鍵或滑鼠左鍵，丟掉燒完的那節'; }
  lift = Math.min(1, lift + dt / 1.7);
  const auto = f.step(dt); if (auto) onSplit(auto);
  const F = field(), dir = (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0);
  if (dir) tx = clamp(x + dir * 120, -F, F);
  tx = clamp(tx, -F, F);
  const want = clamp((tx - x) * 9, -680, 680) * smooth(0.1, 0.8, lift), pv = vx;
  vx += (want - vx) * (1 - Math.exp(-dt * 14)); x += vx * dt;
  tilt += (clamp(vx / 2100, -0.24, 0.24) + (f.safe > 0.3 ? Math.sin(now * 26) * 0.05 : 0) - tilt) * (1 - Math.exp(-dt * 10));
  swingV += (-Math.sin(swing) * 40 - swingV * 1.4 - clamp((vx - pv) / Math.max(dt, 0.004), -5000, 5000) * 0.006) * dt; swing = clamp(swing + swingV * dt, -1.2, 1.2);

  const ds = scrollSpeed(f.speed) * dt * smooth(0, 0.5, lift + 0.12); climbed += ds; moveWorld(ds, dt);
  // 里程碑：提早放到畫面上方，飛到的時候剛好碰到塔尖
  const ahead = (f.speed * (tipY() + 60)) / Math.max(60, scrollSpeed(f.speed));
  while (marks.length && marks[0].p - f.p < ahead) { const m = marks.shift(); if (m.p > f.p - 1) lines.push({ y: -60, ...m }); }
  while (passed < MILESTONES.length - 1 && f.p >= MILESTONES[passed + 1].p) { passed++; sfx.milestone(); }

  if (f.t > 1.3 && f.left + f.speed > 0.6) { rowGap -= ds; if (rowGap <= 0) spawnRow(); }
  collide();

  // 噴煙
  if (f.burning) { const by = D.bottomOf(f.left); for (let i = 0; i < (calm ? 1 : 2); i++) if (Math.random() < dt * 60) smoke(rnd(10, -10) - tilt * by * 0.5, by + 40 + rnd(26), rnd(34, -34), rnd(160, 70), rnd(12, 5), rnd(0.55, 0.3)); }
  thrust(f.burning ? 0.6 + f.speed * 0.45 : f.left ? 0.12 : 0);
  if (f.hot && !wasHot) { sfx.hot(); wasHot = true; }
  if (f.left && f.fuel <= 0 && !wasDry) { sfx.dry(); wasDry = true; }
  if (f.fuel > ZONE.good) wasHot = wasDry = false;
  if (f.done) { thrust(0); setState('land'); landT = 0; $('hint').textContent = ''; sfx.land(); things = []; }
}

function collide() {
  const ty = tipY(), bottom = D.bottomOf(f.left), mid = bottom / 2;
  for (const o of things) {
    if (o.dead) continue;
    const ry = o.y - ty; if (ry < -o.r || ry > bottom + o.r * 0.6) continue;
    const hw = ry < 0 ? 0 : ry < 58 ? 4 : ry < 100 ? 16 : 23, cx = x + (mid - clamp(ry, 0, bottom)) * tilt, dx = Math.abs(o.x - cx), gap = ry < 0 ? Math.hypot(dx, ry) : dx - hw;
    if (gap > o.r * (o.good ? 1 : ry < 100 ? 0.84 : 0.62)) continue; // 樓身很長，下半部判定放寬
    if (o.good) {
      o.dead = 0.01; o.taken = true;
      if (o.kind === 'tea') { f.tea(); sfx.tea(); pops.push({ text: '珍奶加油', c: C.jadeHi, t: 0, y: 60 }); } else { f.rocket(); sfx.rocket(); shake = 9; sideFire(4); pops.push({ text: '沖天炮', c: C.yolk, t: 0, y: 60 }); }
    } else if (f.shield > 0) { knock(o); sfx.firework(); } else if (f.hit()) {
      knock(o); sfx.hit(); shake = 20; if (!calm) freeze = 0.07; buzz(90); pops.push({ text: '撞到了', c: C.pink, t: 0, y: 60 });
    }
  }
}
function knock(o) {
  o.dead = 0.01; o.vx = (o.x >= x ? 1 : -1) * 420; o.vy = -260; o.sway = 0;
  for (let i = 0; i < 12; i++) bits.push({ kind: 'spark', x: o.x, y: o.y, vx: rnd(360, -360), vy: rnd(200, -360), r: rnd(5, 2), t: 0, life: rnd(0.7, 0.35), c: pick([C.yolk, C.cream, C.pink]) });
}

/* ---------- 結果 ---------- */
function finish() {
  setState('result');
  const h = f.height, m = reached(h), { num, unit: u } = formatHeight(h), record = h > best;
  if (record) { best = h; store.set('best', String(h)); }
  $('r-num').textContent = num; $('r-unit').textContent = u; $('r-place').textContent = m.name; $('r-note').textContent = m.note;
  const next = nextOf(h);
  $('r-stack').textContent = towersText(h);
  $('r-perfect').textContent = `${f.perfects} / ${SEGMENTS}`; $('r-best').textContent = heightText(best);
  $('r-tag').textContent = rival ? (h > rival ? '贏過朋友了' : `朋友飛到 ${heightText(rival)}`) : record ? '新紀錄' : next ? `下一站是${next.name}` : '到頂了';
  $('live').textContent = `飛到 ${num} ${u}，抵達${m.name}。`;
  setTimeout(() => { if (state === 'result') $('again').focus({ preventScroll: true }); }, 700);
}

/* ---------- 繪圖 ---------- */
// 標題字型在 30 以下會糊成一團，小字改用系統字體
function label(text, lx, ly, size, col, align = 'center', w = size * 0.2) {
  ctx.font = size < 30 ? `800 ${size}px ${SMALL}` : `${size}px ${FONT}`; ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  ctx.lineWidth = w; ctx.strokeStyle = C.ink; ctx.strokeText(text, lx, ly); ctx.fillStyle = col; ctx.fillText(text, lx, ly);
}
function render() {
  const z = zoom(), k = dpr * unit * z, W = viewW(), H = viewH(), p = f.p, ty = tipY();
  const sx = calm ? 0 : Math.sin(now * 91) * shake * 0.5, sy = calm ? 0 : Math.cos(now * 77) * shake * 0.5;
  ctx.setTransform(k, 0, 0, k, cv.width / 2 + sx * k, sy * k);
  D.sky(ctx, W + 40, H + 20, p, now);
  D.stars(ctx, W, H, climbed, smooth(34, 46, p));

  // 天體
  if (p > 76) { const q = smooth(76, 95, p); D.mars(ctx, W * 0.22, lerp(-60, H * 0.24, q), 16 + 190 * q * q); }
  if (p > 60) { const q = smooth(60, 75, p), after = Math.max(0, p - 75); D.moon(ctx, -Math.min(W * 0.26, 190), lerp(70, H * 0.24, q) + after * 120, 12 + 150 * q ** 2.4 + after * 12); }
  if (p > 32 && p < 74) { const q = smooth(50, 72, p), r = Math.max(6, lerp(1500, 0, q ** 0.45)); D.earth(ctx, lerp(0, W * 0.2, q), lerp(H + r - 40 - 80 * smooth(32, 46, p), H * 0.86, q), r, now); }

  for (const b of bursts) D.burst(ctx, b, b.t / 1.2);

  // 地面
  const gy = ty + D.FULL + climbed;
  if (gy - climbed * 0.55 < H + 200) D.hills(ctx, W, gy - climbed * 0.55);
  for (const l of lines) if (l.m?.key === 'yushan') D.mountain(ctx, -W * 0.3, l.y, 1, false); else if (l.m?.key === 'everest') D.mountain(ctx, W * 0.3, l.y, 1.25, true);
  const ca = Math.min(smooth(3, 8, p), 1 - smooth(30, 37, p));
  if (ca > 0) { ctx.globalAlpha = ca; for (const c of clouds) D.cloud(ctx, c.x * W * 0.52, c.y, c.s * 1.25, C.cream, p < 17 ? C.pink : '#8CCBC0'); ctx.globalAlpha = 1; }
  if (gy - climbed * 0.25 < H + 130) D.city(ctx, W, gy - climbed * 0.25, now);
  for (const l of lines) if (l.m?.key === 'iss') D.station(ctx, W * 0.24, l.y + 90, 1.05, now);

  // 高度線
  for (const l of lines) {
    const col = l.c ?? C.yolk, s = Math.min(23, W / 21), text = l.text ? `${l.text} ${heightText(l.p ? (l.text === '你的紀錄' ? best : rival) : 0)}` : `${l.m.name} ${heightText(l.m.h)}`;
    ctx.setLineDash([16, 11]); ctx.lineWidth = 4; ctx.strokeStyle = col; ctx.beginPath(); ctx.moveTo(-W / 2, l.y); ctx.lineTo(W / 2, l.y); ctx.stroke(); ctx.setLineDash([]);
    label(text, l.text ? W / 2 - 14 : -W / 2 + 14, l.y - 21, l.text ? s * 0.85 : s, col, l.text ? 'right' : 'left');
  }

  const front = state === 'count' || state === 'title' || lift < 0.5;
  if (state === 'count') countdown(ty);
  if (gy < H + 220) { D.base(ctx, gy); D.crowd(ctx, W, gy + 14, 900, now); }
  if (!front) drawBits('smoke');
  for (const d of debris) { ctx.save(); ctx.translate(d.x, d.y); ctx.rotate(d.a); if (d.t > 0.5) D.parachute(ctx, 0, 0.75 * smooth(0.5, 0.8, d.t)); ctx.translate(0, -D.TOP); ctx.beginPath(); ctx.rect(-40, D.TOP - 6, 80, 46); ctx.clip(); D.tower(ctx, { left: 1, burn: 0, t: 0 }); ctx.restore(); }

  // 101 本人
  const bottom = D.bottomOf(f.left), mid = bottom / 2, flying = state === 'fly';
  const jig = state === 'count' && count < 1.8 && !calm ? Math.sin(now * 70) * (1.8 - count) * 1.1 : 0;
  ctx.save(); ctx.translate(x + jig, ty + mid); ctx.rotate(tilt); ctx.translate(0, -mid);
  if (state === 'land' || state === 'result') D.parachute(ctx, 6, 1.5 * smooth(0, 0.7, state === 'land' ? landT : 1));
  if (flying && f.burning) D.flame(ctx, bottom - 2, f.speed, now);
  if (flying && f.shield > 0) { ctx.strokeStyle = C.yolk; ctx.lineWidth = 5; ctx.beginPath(); for (let i = 0; i < 9; i++) { const a = -Math.PI * (0.1 + (0.8 * i) / 8); ctx.moveTo(Math.cos(a) * 58, 62 + Math.sin(a) * 78); ctx.lineTo(Math.cos(a) * (76 + 7 * Math.sin(now * 30 + i)), 62 + Math.sin(a) * 98); } ctx.stroke(); }
  if (!(flying && f.safe > 0 && Math.floor(now * 16) % 2 && !calm)) D.tower(ctx, { left: f.left, burn: flying ? f.fuel : null, hot: f.hot, t: now, swing });
  ctx.restore();

  for (const o of things) { if (o.taken) continue; ctx.save(); ctx.translate(o.x, o.y); if (o.dead) { ctx.rotate(o.dead * 9); ctx.scale(1 - o.dead, 1 - o.dead); } (o.good ? D.PICKUPS : D.ACTORS)[o.kind](ctx, o.t); ctx.restore(); }
  if (front) drawBits('smoke'); drawBits('spark');
  if (flying && f.left) gauge(ty, W);
  for (const q of pops) { const s = Math.min(1, q.t * 9), y = ty + q.y - 62 - q.t * 46; ctx.globalAlpha = 1 - smooth(0.75, 1.1, q.t); ctx.save(); ctx.translate(clamp(x, -W / 2 + 110, W / 2 - 110), y); ctx.scale(s * (1.25 - 0.25 * Math.min(1, q.t * 5)), s); label(q.text, 0, 0, 40, q.c); ctx.restore(); ctx.globalAlpha = 1; }
}
function drawBits(kind) {
  for (const b of bits) {
    if (b.kind !== kind) continue; const q = b.t / b.life; ctx.fillStyle = b.c;
    if (kind === 'smoke') { ctx.beginPath(); ctx.arc(b.x, b.y, b.r * (q < 0.3 ? 0.6 + q * 1.6 : 1.08 * (1 - (q - 0.3) / 0.75)), 0, 6.29); ctx.fill(); } else { ctx.strokeStyle = b.c; ctx.lineWidth = b.r * (1 - q) + 0.5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x - b.vx * 0.05, b.y - b.vy * 0.05); ctx.stroke(); }
  }
}
function countdown(ty) {
  const n = Math.max(0, Math.ceil(count / 0.9)), q = 1 - (((count / 0.9) % 1) + 1) % 1, cy = ty + 236;
  ctx.save(); ctx.translate(0, cy); const s = calm ? 1 : 1.12 - 0.12 * smooth(0, 0.3, q); ctx.scale(s, s); label(String(n), 0, 0, 400, n ? C.cream : C.yolk, 'center', 20); ctx.restore();
  ctx.lineWidth = 7; ctx.strokeStyle = C.ink; ctx.beginPath(); ctx.arc(0, cy, 74, 0, 6.29); ctx.stroke();
  ctx.lineWidth = 9; ctx.strokeStyle = C.yolk; ctx.beginPath(); ctx.arc(0, cy, 74 + Math.max(0, count) * 78, 0, 6.29); ctx.stroke();
}
function gauge(ty, W) {
  const s = x > W / 2 - 92 ? -1 : 1, gx = x + s * 50, y = ty + 66, h = 118, hot = f.hot, dry = f.fuel <= 0, beat = hot && !calm ? 1 + Math.sin(now * 34) * 0.12 : 1;
  ctx.save(); ctx.translate(gx, y + h / 2); ctx.scale(beat, beat); ctx.translate(0, -h / 2);
  ctx.fillStyle = C.ink; ctx.beginPath(); ctx.roundRect(-11, -4, 22, h + 8, 7); ctx.fill();
  ctx.fillStyle = C.cream; ctx.fillRect(-7, 0, 14, h); ctx.fillStyle = C.yolk; ctx.fillRect(-7, h * (1 - ZONE.good), 14, h * ZONE.good); ctx.fillStyle = C.red; ctx.fillRect(-7, h * (1 - ZONE.perfect), 14, h * ZONE.perfect);
  ctx.fillStyle = dry ? C.ink : hot ? '#fff' : C.jade; ctx.fillRect(-4, h * (1 - f.fuel), 8, h * f.fuel);
  ctx.beginPath(); const ny = h * (1 - f.fuel); ctx.moveTo(s * 9, ny); ctx.lineTo(s * 22, ny - 8); ctx.lineTo(s * 22, ny + 8); ctx.closePath(); ctx.fillStyle = hot || dry ? C.red : C.cream; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = C.ink; ctx.stroke();
  ctx.restore();
}

/* ---------- HUD ---------- */
const hud = { num: $('h-num'), unit: $('h-unit'), next: $('h-next'), bar: $('h-bar'), sep: $('sep') }, last = {};
const put = (k, v, fn) => { if (last[k] !== v) { last[k] = v; fn(v); } };
function paintHud() {
  if (state !== 'fly' && state !== 'land') return;
  const h = f.height, { num, unit: u } = formatHeight(h), m = reached(h), n = nextOf(h);
  put('num', num, (v) => (hud.num.textContent = v)); put('unit', u, (v) => (hud.unit.textContent = v));
  put('next', n?.name ?? '宇宙深處', (v) => (hud.next.textContent = `往${v}`));
  put('bar', n ? Math.round(clamp((f.p - m.p) / (n.p - m.p), 0, 1) * 100) : 100, (v) => (hud.bar.style.transform = `scaleX(${v / 100})`));
  put('sep', f.left === 0 ? 'none' : f.fuel <= 0 ? 'dry' : f.hot ? 'hot' : f.fuel <= ZONE.good ? 'near' : 'wait', (v) => (hud.sep.dataset.s = v));
}

/* ---------- 迴圈 ---------- */
let prev = 0;
function frame(ts) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.04, (ts - prev) / 1000 || 0); prev = ts;
  if (!onScreen || paused || held || document.hidden) return;
  if (freeze > 0) { freeze -= dt; dt *= 0.08; }
  update(dt); render(); paintHud();
}
reset(); requestAnimationFrame(frame);
new ResizeObserver(() => { resize(); render(); }).observe(stage); // 改尺寸會清空畫布，馬上補畫
new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; }).observe(stage);

/* ---------- 操作 ---------- */
let steer = null;
const toX = (cx) => (cx - stage.getBoundingClientRect().left - cssW / 2) / (unit * zoom());
stage.addEventListener('pointerdown', (e) => {
  if (paused || e.target.closest('a,button:not(#sep)') || (state !== 'count' && state !== 'fly')) return;
  if (state === 'count') { press(); if (e.pointerType !== 'mouse') steer = { id: e.pointerId, x: e.clientX, x0: e.clientX, tx: 0, t: Infinity }; return; }
  if (e.target.closest('#sep') || e.pointerType === 'mouse') { if (!e.button) split(); return; }
  if (steer) { split(); return; }
  steer = { id: e.pointerId, x: e.clientX, x0: e.clientX, tx: x, t: e.timeStamp }; tx = x;
});
addEventListener('pointermove', (e) => {
  if (state !== 'fly' || paused) return;
  if (e.pointerType === 'mouse') { if (!keys.size) tx = toX(e.clientX); } else if (steer?.id === e.pointerId) tx = steer.tx + ((e.clientX - steer.x) * 1.35) / (unit * zoom());
});
const release = (e) => { if (steer?.id !== e.pointerId) return; const s = steer; steer = null; if (state === 'fly' && e.type === 'pointerup' && e.timeStamp - s.t < 230 && Math.abs(e.clientX - s.x0) < 14) split(); };
addEventListener('pointerup', release); addEventListener('pointercancel', release);
stage.addEventListener('touchmove', (e) => { if (state === 'count' || state === 'fly') e.preventDefault(); }, { passive: false });
$('sep').addEventListener('keydown', (e) => { if (e.code === 'Enter') split(); });

addEventListener('keydown', (e) => {
  if (state !== 'count' && state !== 'fly') return;
  if (e.code === 'Escape' || e.code === 'KeyP') { if (state === 'fly') setPaused(!paused); return; }
  if (paused) return;
  if (['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD'].includes(e.code)) { keys.add(e.code); e.preventDefault(); }
  if (['Space', 'ArrowUp', 'ArrowDown', 'Enter'].includes(e.code)) { e.preventDefault(); if (!e.repeat) press(); }
});
addEventListener('keyup', (e) => { if (keys.delete(e.code) && !keys.size) tx = x; if (e.code === 'Space' && (state === 'count' || state === 'fly') && !paused) e.preventDefault(); });

function setPaused(v) { paused = v; $('pause').hidden = !v; keys.clear(); steer = null; suspend(v); if (v) $('resume').focus(); }
$('resume').addEventListener('click', () => setPaused(false));
document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'fly' && !held) setPaused(true); });
addEventListener('blur', () => keys.clear());

$('start').addEventListener('click', start);
for (const b of document.querySelectorAll('[data-start]')) b.addEventListener('click', (e) => { e.preventDefault(); start(); });
$('again').addEventListener('click', start);
$('home').addEventListener('click', () => { reset(); setState('title'); });
const paintSound = () => { $('sound').setAttribute('aria-pressed', String(!isMuted())); $('sound').title = isMuted() ? '開啟音效' : '關閉音效'; };
$('sound').addEventListener('click', () => { unlock(); setMuted(!isMuted()); paintSound(); }); paintSound();

const say = (t) => { $('toast').textContent = t; $('toast').classList.add('on'); clearTimeout(say.t); say.t = setTimeout(() => $('toast').classList.remove('on'), 2200); };
$('share').addEventListener('click', async () => { $('share').disabled = true; try { const r = await shareCard(f); if (r) say(r); } catch { say('分享沒有成功，請改用複製連結'); } finally { $('share').disabled = false; } });
$('copy').addEventListener('click', async () => say((await copyLink(f)) ? '已複製，貼給朋友' : '瀏覽器不讓我複製，請手動複製網址'));

/* ---------- 跨年倒數 ---------- */
let year = nextNewYear().year;
function clock() {
  const n = nextNewYear(), day = new Date(Date.now() + 8 * 36e5);
  if (n.year !== year) { year = n.year; celebrate = 90; }
  $('ny').textContent = day.getUTCMonth() === 0 && day.getUTCDate() === 1 ? `${n.year - 1} 新年快樂！` : `台北跨年 ${n.year}，還有 ${countdownText(n.ms)}`;
}
clock(); setInterval(clock, 500);
if (rival) { $('dare').textContent = `朋友的 101 飛到 ${heightText(rival)}，換你。`; $('dare').hidden = false; }
drawFigures();

// 給自動測試用的把手，只在本機開
if (['localhost', '127.0.0.1'].includes(location.hostname)) window.__game = { get f() { return f; }, get state() { return state; }, get things() { return things; }, get x() { return x; }, set tx(v) { tx = v; }, start, press, split, jump(p) { f.p = p; lift = 1; climbed = 9000; marks = marks.filter((m) => m.p > p); while (passed < MILESTONES.length - 1 && p >= MILESTONES[passed + 1].p) passed++; }, tipY, field, tick(dt) { update(dt); render(); paintHud(); }, hold(v) { held = v; } };
