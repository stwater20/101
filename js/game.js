import { Flight, MILESTONES, SEGMENTS, ZONE, countdownText, formatHeight, heightText, ignition, nextNewYear, nextOf, progressOf, reached, scrollSpeed, towersText } from './rules.js';
import { C, clamp, lerp, smooth } from './kit.js';
import { bottomOf, FULL, LIFE, T, TOP, View } from './view.js';
import { HITBOX } from './models.js';
import { isMuted, setMuted, sfx, suspend, thrust, unlock } from './audio.js';
import { copyLink, shareCard } from './share.js';

const $ = (id) => document.getElementById(id);
const stage = $('stage'), ov = $('ov'), ctx = ov.getContext('2d');
const view = (() => { try { return new View($('cv')); } catch (e) { console.warn('3D 畫面開不起來', e); stage.classList.add('no3d'); document.querySelector('.lead').textContent = '這個瀏覽器開不了 3D 畫面，請更新瀏覽器或換一台裝置再玩。'; return null; } })();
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
  ov.width = Math.round(cssW * dpr); ov.height = Math.round(cssH * dpr); if (cssW && cssH) view?.resize(cssW, cssH, dpr);
}
resize();

/* ---------- 狀態 ---------- */
let state = 'title', paused = false, held = false, onScreen = true; // held 只給自動測試用
let now = 0, count = 0, lift = 0, climbed = 0, shake = 0, freeze = 0, landT = 0, celebrate = 0, nextBloom = 0.2, bloomSide = 1, keyT = 0, keyDir = 0;
let f = new Flight(), x = 0, tx = 0, vx = 0, tilt = 0, swing = 0, swingV = 0, rowGap = 0, sinceTea = 0, wasHot = false, wasDry = false, passed = 0;
let things = [], lines = [], debris = [], bits = [], bursts = [], pops = [], marks = [], spin = 0, flash = 0, ids = 0;
const keys = new Set();

const setState = (s) => { state = s; document.body.dataset.state = s; };

function reset() {
  f = new Flight(); x = tx = vx = tilt = swing = swingV = 0; lift = climbed = shake = freeze = landT = 0; rowGap = 150; sinceTea = 0; wasHot = wasDry = false; passed = 0;
  things = []; lines = []; debris = []; bits = []; bursts = []; pops = [];
  marks = MILESTONES.slice(1).map((m) => ({ p: m.p, m }));
  if (best > 400) marks.push({ p: progressOf(best), text: '你的紀錄', c: C.pink });
  if (rival) marks.push({ p: progressOf(rival), text: '朋友的紀錄', c: C.jadeHi });
  marks.sort((a, b) => a.p - b.p);
}

function start() {
  if (!view) return;
  unlock(); reset(); count = 2.7; setState('count'); document.activeElement?.blur(); scrollTo(0, 0);
  $('hint').textContent = '數到 0 的瞬間，按下去點火'; sfx.tick();
}
function ignite(offset) {
  const ig = ignition(offset); f = new Flight(ig.boost); setState('fly'); sfx.go();
  shake = 16; buzz(60);
  const word = { perfect: '完美點火', good: '點火', late: '慢半拍' }[ig.grade];
  pops.push({ text: word, c: ig.grade === 'perfect' ? C.yolk : C.cream, t: 0, y: 0 });
  flash = calm ? 0 : 0.42; for (let i = 0; i < 60; i++) billow(1);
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
  const y = bottomOf(r.left);
  debris.push({ x, y: tipY() + y, vx: rnd(60, -60), vy: 120, a: tilt, va: rnd(1.6, -1.6), t: 0 });
  sfx.separate(r.grade, r.combo); shake = Math.max(shake, r.grade === 'perfect' ? 11 : 6); buzz(r.grade === 'perfect' ? [20, 30, 20] : 20);
  pops.push({ text: r.combo > 1 ? `完美 ×${r.combo}` : WORDS[r.grade], c: { perfect: C.yolk, good: C.jadeHi, early: C.cream, late: C.pink }[r.grade], t: 0, y: 40 });
  if (r.grade === 'perfect') { sideFire(3 + Math.min(r.combo, 6)); if (!calm) freeze = 0.05; }
  for (let i = 0; i < 12; i++) smoke(rnd(26, -26), y, rnd(230, -230), rnd(120, 10), rnd(26, 14), rnd(1, 0.5), 0.6, 0.55);
  if (!learned) { learned = true; store.set('learned', '1'); $('hint').textContent = '每一節快燒完時都按一次'; setTimeout(() => { if (state === 'fly') $('hint').textContent = ''; }, 2400); }
  wasHot = wasDry = false;
}

/** 從樓身兩側噴出去的煙火，跟跨年那一套一樣。 */
function sideFire(n) {
  for (let i = 0; i < n; i++) for (const s of [-1, 1]) {
    const y = TOP + rnd(Math.max(1, f.left) * T.seg), c = pick([C.yolk, C.cream, C.pink, C.jadeHi]);
    for (let j = 0; j < (calm ? 3 : 10); j++) bits.push({ kind: 'spark', x: x + s * 24, y: tipY() + y, vx: s * rnd(760, 300), vy: rnd(120, -280), z: rnd(40, -40), r: rnd(3.4, 1.6), t: 0, life: rnd(1.1, 0.5), c });
  }
}
function smoke(dx, dy, svx, svy, r, life, heat = 0.8, al = 0.5) { bits.push({ kind: 'smoke', x: x + dx, y: tipY() + dy, z: rnd(26, -44), vx: svx, vy: svy, r, t: 0, life, heat, al, seed: Math.random(), c: pick(['#d9d6d8', '#c8c6d0', '#e6ddd6']) }); }
/** 發射台往兩邊翻滾的濃煙 */
function billow(k) { const s = Math.random() < 0.5 ? -1 : 1, low = Math.random(); bits.push({ kind: 'smoke', x: rnd(46, -46), y: tipY() + bottomOf(8) + climbed + 6 + low * 96, z: rnd(110, -70), vx: s * rnd(520, 60) * k, vy: rnd(120, -50) * k, r: rnd(46, 22), grow: 2, t: 0, life: rnd(3, 1.6), heat: rnd(1.5, 0.5), al: 0.72, seed: Math.random(), c: pick(['#d9d6d8', '#c4c2ce', '#e6ddd6']) }); }

/* ---------- 尺寸換算 ---------- */
const zoom = () => lerp(1, 0.74, smooth(0, 1, lift));
const viewH = () => 800 / zoom();
const viewW = () => cssW / (unit * zoom());
const tipY = () => lerp(lerp(112, viewH() * 0.44, smooth(0, 1, lift)), 168, state === 'result' ? 1 : state === 'land' ? smooth(0, 1.4, landT) : 0); // 降落時移到上方，讓出成績卡的位置
const touch = matchMedia('(pointer: coarse)');
/** 左右能飛多遠：跟著畫面寬度走，超寬螢幕封頂。橫拿手機時兩側多留一點，才不會飛到「分節」按鈕底下。 */
const field = () => { const half = viewW() / 2; return clamp(half - Math.max(32, half * 0.1, touch.matches && cssW > cssH ? 128 / (unit * zoom()) : 0), 120, 1000); };
/** 左右移動的最高速度。場地寬就飛快一點，從一頭到另一頭才不會太久。 */
const topSpeed = () => 680 * Math.max(1, field() / 217) ** 0.68;

/* ---------- 出怪 ---------- */
const WHERE = [
  [8, ['lantern', 'lantern', 'drone']], [20, ['storm', 'lantern', 'balloon']], [30, ['balloon', 'storm', 'balloon', 'drone']],
  [42, ['meteor', 'balloon', 'satellite']], [54, ['satellite', 'junk', 'meteor']], [70, ['satellite', 'junk', 'meteor', 'ufo']], [1e9, ['meteor', 'ufo', 'meteor']],
];
function add(kind, ox, good = false, up = 0) {
  const o = { kind, id: ++ids % 97, x: ox, x0: ox, y: -70 - up, vx: 0, vy: 0, t: rnd(9), good, r: HITBOX[kind], sway: 0, dead: 0 };
  if (kind === 'drone' || kind === 'ufo') o.sway = rnd(75, 35);
  if (kind === 'meteor') { o.vy = rnd(150, 60); o.vx = rnd(30, -30); }
  if (kind === 'balloon' || kind === 'lantern') o.vy = -rnd(45, 15);
  things.push(o);
}
/* 難度的目標：不管畫面多寬，玩家身邊的障礙密度都差不多。畫面寬就一排多放幾個，高低錯開，永遠留 LANE 寬的縫。 */
const LANE = 165;
function spawnRow() {
  const F = field(), hard = clamp(f.p / 60, 0, 1), twice = lerp(0.08, 0.42, hard), wide = smooth(220, 560, F); // 場地寬比較好躲，wide 用來補回難度
  rowGap = lerp(300, 215, hard) * rnd(1.15, 0.9); sinceTea++;
  const reach = Math.min(F, 430), handy = () => clamp(x, reach - F, F - reach) + rnd(reach, -reach); // 補給要放在飛得到的地方
  if (sinceTea > 8 || (sinceTea > 3 && Math.random() < 0.17)) { sinceTea = 0; add('tea', handy(), true); return; }
  if (Math.random() < 0.05) { add('rocket', handy(), true); return; }
  const kinds = WHERE.find(([p]) => f.p < p)[1], aim = Math.random() < lerp(0.42, 0.54, wide), a = aim ? clamp(x + rnd(50, -50), -F, F) : rnd(F, -F);
  const n = Math.round((F / 217) * (1 + twice * 0.8) * (1 + 0.2 * wide));
  if (n < 2) {
    add(pick(kinds), a);
    if (Math.random() < twice) { const b = a + (a > 0 ? -1 : 1) * rnd(F * 1.25, LANE); if (Math.abs(b) <= F) add(pick(kinds), b); }
    return;
  }
  const w = (2 * F) / n, room = (w - LANE) / 2, k0 = Math.ceil((-F - a) / w);
  for (let k = k0; a + k * w <= F; k++) add(pick(kinds), k ? clamp(a + k * w + rnd(room, -room), -F, F) : a, false, k ? rnd(170) : 0);
}

/* ---------- 更新 ---------- */
function update(dt) {
  now += dt;
  if (state === 'title' || state === 'count') {
    // 輪流放在 101 兩側，間隔固定才不會好幾秒沒有煙火；跨年那一刻放得最密
    if ((nextBloom -= dt) < 0 && bursts.length < 9) {
      nextBloom = celebrate > 0 ? rnd(0.3, 0.12) : rnd(1.1, 0.55) * (calm ? 2.5 : 1); bloomSide = -bloomSide;
      const far = Math.min(viewW() * 0.46, 800); bloom(bloomSide * rnd(far, far * 0.3), rnd(430, 90));
    }
    if (state === 'title' && Math.random() < dt * 0.16) sideFire(8);
    celebrate = Math.max(0, celebrate - dt);
  }
  if (state === 'count') {
    const before = Math.ceil(count / 0.9); count -= dt; const after = Math.ceil(count / 0.9);
    if (after !== before && after > 0) sfx.tick();
    if (count < 1 && Math.random() < dt * 40) billow(0.45);
    if (count < -0.5) ignite(count);
  }
  if (state === 'fly') fly(dt);
  if (state === 'land') {
    landT += dt; const ds = -46 * dt; climbed += ds; moveWorld(ds, dt); x += (0 - x) * dt * 1.5; tilt = Math.sin(now * 1.4) * 0.09; swingV += (-Math.sin(swing) * 22 - swingV * 0.5) * dt; swing += swingV * dt;
    if (landT > 1.5) finish();
  }
  if (state === 'result') { tilt = Math.sin(now * 1.4) * 0.09; moveWorld(-46 * dt, dt); swing = Math.sin(now * 1.4 + 1) * 0.4; if (Math.random() < dt * 0.7) bloom(rnd(0.5, -0.5) * viewW(), rnd(0.5, 0.05) * viewH()); }
  shake *= Math.exp(-dt * 6); flash *= Math.exp(-dt * 5); spin = lerp(spin, state === 'fly' ? (vx / topSpeed()) * 0.75 + Math.sin(now * 0.5) * 0.12 : Math.sin(now * 0.25) * 0.1, 1 - Math.exp(-dt * 5));
  for (const b of bits) { b.t += dt; b.x += b.vx * dt; b.y += b.vy * dt; if (b.kind === 'spark') { b.vx *= Math.exp(-dt * 2.4); b.vy += 330 * dt; } else { b.vx *= Math.exp(-dt * 2); } }
  bits = bits.filter((b) => b.t < b.life).slice(-520);
  for (const b of bursts) b.t += dt; bursts = bursts.filter((b) => b.t < LIFE);
  for (const p of pops) p.t += dt; pops = pops.filter((p) => p.t < 1.1).slice(-3);
}
function bloom(bx, by) { const z = -rnd(1500, 350), k = 1 - z / 1493; bursts.push({ x: bx * k, y: viewH() / 2 + (by - viewH() / 2) * k, z, r: rnd(300, 150), t: 0, a: rnd(6), kind: pick(['peony', 'peony', 'willow', 'ring']), ...pick([{ c: '#ffb52e', c2: '#fff4dc' }, { c: '#ff4a3a', c2: '#ffc65a' }, { c: '#ff6fa8', c2: '#8fffd8' }, { c: '#4ad8ff', c2: '#fff4dc' }, { c: '#7dff9a', c2: '#ffc65a' }]) }); }

function moveWorld(ds, dt) {
  const H = viewH();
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
  if (lift < 0.8 && Math.random() < dt * 60) billow(1);
  const auto = f.step(dt); if (auto) onSplit(auto);
  const F = field(), V = topSpeed(), dir = (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0);
  keyT = dir && dir === keyDir ? keyT + dt : 0; keyDir = dir; if (dir) tx = x + (dir * lerp(Math.min(V, 760), V, smooth(0.05, 0.4, keyT))) / 9; // 點一下是微調，按住才加到全速
  tx = clamp(tx, -F, F);
  const want = clamp((tx - x) * 9, -V, V) * smooth(0.1, 0.8, lift), pv = vx;
  vx += (want - vx) * (1 - Math.exp(-dt * 14)); x += vx * dt;
  tilt += (clamp((vx / V) * 0.324, -0.24, 0.24) + (f.safe > 0.3 ? Math.sin(now * 26) * 0.05 : 0) - tilt) * (1 - Math.exp(-dt * 10));
  swingV += (-Math.sin(swing) * 40 - swingV * 1.4 - clamp((vx - pv) / Math.max(dt, 0.004), -5000, 5000) * 0.006) * dt; swing = clamp(swing + swingV * dt, -1.2, 1.2);

  const ds = scrollSpeed(f.speed) * dt * smooth(0, 0.5, lift + 0.12); climbed += ds; moveWorld(ds, dt);
  // 里程碑：提早放到畫面上方，飛到的時候剛好碰到塔尖
  const ahead = (f.speed * (tipY() + 60)) / Math.max(60, scrollSpeed(f.speed));
  while (marks.length && marks[0].p - f.p < ahead) { const m = marks.shift(); if (m.p > f.p - 1) lines.push({ y: -60, ...m }); }
  while (passed < MILESTONES.length - 1 && f.p >= MILESTONES[passed + 1].p) { passed++; sfx.milestone(); }

  if (f.t > 1.3 && f.left + f.speed > 0.6) { rowGap -= ds; if (rowGap <= 0) spawnRow(); }
  // 穿雲
  const cloudy = Math.exp(-(((f.p - 8.7) / 1.1) ** 2)) + 0.13 * smooth(9, 13, f.p) * (1 - smooth(27, 32, f.p)); if (!calm && Math.random() < dt * 24 * cloudy) bits.push({ kind: 'smoke', x: rnd(0.62, -0.62) * viewW(), y: -190, z: pick([-420, -260, 90]), vx: 0, vy: 160, r: rnd(150, 80), grow: 0.8, t: 0, life: 2.6, heat: 0, al: 0.34, seed: Math.random(), c: '#e9e4ea' });
  collide();

  // 噴煙
  if (f.burning) { const by = bottomOf(f.left); for (let i = 0; i < (calm ? 1 : 2); i++) if (Math.random() < dt * 30 && f.p < 38) smoke(rnd(12, -12) - tilt * by * 0.5, by + 120 + rnd(60), rnd(50, -50), rnd(220, 90), rnd(20, 11), rnd(1.1, 0.6), 0.9, 0.34 * (1 - smooth(24, 38, f.p))); }
  thrust(f.burning ? 0.6 + f.speed * 0.45 : f.left ? 0.12 : 0);
  if (f.hot && !wasHot) { sfx.hot(); wasHot = true; }
  if (f.left && f.fuel <= 0 && !wasDry) { sfx.dry(); wasDry = true; }
  if (f.fuel > ZONE.good) wasHot = wasDry = false;
  if (f.done) { thrust(0); setState('land'); landT = 0; $('hint').textContent = ''; sfx.land(); things = []; }
}

function collide() {
  const ty = tipY(), bottom = bottomOf(f.left), mid = bottom / 2;
  for (const o of things) {
    if (o.dead) continue;
    const ry = o.y - ty; if (ry < -o.r || ry > bottom + o.r * 0.6) continue;
    const hw = ry < 0 ? 0 : ry < 58 ? 4 : ry < 100 ? 16 : 23, cx = x + (mid - clamp(ry, 0, bottom)) * tilt, dx = Math.abs(o.x - cx), gap = ry < 0 ? Math.hypot(dx, ry) : dx - hw;
    if (gap > o.r * (o.good ? 1 : ry < 100 ? 0.84 : 0.62)) continue; // 樓身很長，下半部判定放寬
    if (o.good) {
      o.dead = 0.01; o.taken = true;
      if (o.kind === 'tea') { f.tea(); sfx.tea(); pops.push({ text: '珍珠加油', c: C.jadeHi, t: 0, y: 60 }); } else { f.rocket(); sfx.rocket(); shake = 9; sideFire(4); pops.push({ text: '沖天炮', c: C.yolk, t: 0, y: 60 }); }
    } else if (f.shield > 0) { knock(o); sfx.firework(); } else if (f.hit()) {
      knock(o); sfx.hit(); shake = 20; if (!calm) freeze = 0.07; buzz(90); pops.push({ text: '撞到了', c: C.pink, t: 0, y: 60 });
    }
  }
}
function knock(o) {
  o.dead = 0.01; o.vx = (o.x >= x ? 1 : -1) * 420; o.vy = -260; o.sway = 0;
  for (let i = 0; i < 24; i++) bits.push({ kind: 'spark', x: o.x, y: o.y, vx: rnd(460, -460), vy: rnd(260, -460), r: rnd(4, 1.6), t: 0, life: rnd(0.7, 0.35), c: pick([C.yolk, C.cream, C.pink]) });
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
// 場景交給 view.js；文字、油表、倒數畫在上面那層 2D 畫布，才會銳利。
// 發光用幾層半透明粗筆畫疊出來。canvas 的 shadowBlur 在大螢幕上會卡住一整格。
function label(text, lx, ly, size, col, align = 'center', big = size >= 30, glow = false) {
  ctx.font = big ? `${size}px ${FONT}` : `800 ${size}px ${SMALL}`; ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  if (glow) { const a = ctx.globalAlpha; ctx.strokeStyle = col; for (const [w, k] of [[0.62, 0.07], [0.46, 0.09], [0.32, 0.12]]) { ctx.globalAlpha = a * k; ctx.lineWidth = size * w; ctx.strokeText(text, lx, ly); } ctx.globalAlpha = a; }
  ctx.lineWidth = size * (big ? 0.15 : 0.24); ctx.strokeStyle = `rgb(7 11 30 / ${big ? 0.8 : 0.6})`; ctx.strokeText(text, lx, ly); ctx.fillStyle = col; ctx.fillText(text, lx, ly);
}
const sceneNow = () => ({
  p: f.p, t: now, lift, climbed, x, ty: tipY(), viewH: viewH(), viewW: viewW(), tilt, spin, left: f.left, fuel: f.fuel, speed: f.speed, swing, shield: f.shield, shake, flash, hot: f.hot, flying: state === 'fly', burning: f.burning, calm,
  jig: state === 'count' && count < 1.8 && !calm ? Math.sin(now * 70) * (1.8 - count) * 1.1 : 0, sparkle: state === 'count' && count < 1, blink: state === 'fly' && f.safe > 0 && !calm && Math.floor(now * 16) % 2 === 1,
  chute: state === 'land' ? smooth(0, 0.7, landT) : state === 'result' ? 1 : 0, things, debris, bits, bursts, lines,
});
function render() {
  if (!cssW || !cssH) return;
  view?.render(sceneNow());
  const k = dpr * unit * zoom(), W = viewW(), H = viewH(), ty = tipY();
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, ov.width, ov.height); ctx.setTransform(k, 0, 0, k, ov.width / 2, 0);
  for (const l of lines) {
    const col = l.c ?? C.yolk, s = Math.max(Math.min(25, W / 20), 14 / (unit * zoom())), // 換算後至少 14px，手機橫放才讀得到
       mine = !!l.text, text = mine ? `${l.text} ${heightText(l.text === '你的紀錄' ? best : rival)}` : `${l.m.name} ${heightText(l.m.h)}`;
    if (l.y > -40 && l.y < H + 40) { ctx.globalAlpha = smooth(62, 84, (l.y - 20) * unit * zoom()); label(text, mine ? W / 2 - 16 : -W / 2 + 16, l.y - 20, mine ? s * 0.86 : s, col, mine ? 'right' : 'left', false); ctx.globalAlpha = 1; } // 離開上方按鈕才出現
  }
  if (state === 'count') countdown(ty);
  if (state === 'fly' && f.left) gauge(ty, W);
  for (const q of pops) { const s = Math.min(1, q.t * 9), y = Math.max(ty + q.y - 62, 178 / (unit * zoom())) - q.t * 46; ctx.globalAlpha = 1 - smooth(0.75, 1.1, q.t); ctx.save(); ctx.translate(clamp(x, -W / 2 + 110, W / 2 - 110), y); ctx.scale(s * (1.25 - 0.25 * Math.min(1, q.t * 5)), s); label(q.text, 0, 0, Math.max(44, 22 / (unit * zoom())), q.c, 'center', true, true); ctx.restore(); ctx.globalAlpha = 1; }
}
function countdown(ty) {
  const n = Math.max(0, Math.ceil(count / 0.9)), q = 1 - (((count / 0.9) % 1) + 1) % 1, cy = ty + 190, near = Math.abs(count) < 0.14;
  const g = ctx.createRadialGradient(0, cy, 0, 0, cy, 190); g.addColorStop(0, 'rgb(7 11 30 / .62)'); g.addColorStop(0.5, 'rgb(7 11 30 / .5)'); g.addColorStop(1, 'rgb(7 11 30 / 0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, cy, 190, 0, 6.29); ctx.fill();
  ctx.save(); ctx.translate(0, cy); const s = calm ? 1 : 1.16 - 0.16 * smooth(0, 0.3, q); ctx.scale(s, s); label(String(n), 0, 0, 150, n ? C.cream : C.yolk, 'center', true, true); ctx.restore();
  ctx.lineWidth = 5; ctx.strokeStyle = near ? '#fff' : 'rgb(255 244 220 / .8)'; ctx.beginPath(); ctx.arc(0, cy, 104, 0, 6.29); ctx.stroke();
  ctx.save(); ctx.strokeStyle = C.yolk; ctx.beginPath(); ctx.arc(0, cy, 104 + Math.max(0, count) * 88, 0, 6.29); for (const [w, a] of [[26, 0.08], [17, 0.14], [near ? 9 : 6, 1]]) { ctx.globalAlpha = a; ctx.lineWidth = w; ctx.stroke(); } ctx.restore();
}
function gauge(ty, W) {
  const s = x > W / 2 - 96 ? -1 : 1, gx = x + s * 58, y = ty + 60, h = 130, hot = f.hot, dry = f.fuel <= 0, beat = hot && !calm ? 1 + Math.sin(now * 34) * 0.12 : 1, ny = h * (1 - f.fuel);
  ctx.save(); ctx.translate(gx, y + h / 2); ctx.scale(beat, beat); ctx.translate(0, -h / 2);
  ctx.fillStyle = 'rgb(7 11 30 / .72)'; ctx.beginPath(); ctx.roundRect(-9, -5, 18, h + 10, 9); ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgb(255 244 220 / .45)'; ctx.stroke();
  ctx.beginPath(); ctx.roundRect(-5, 0, 10, h, 5); ctx.save(); ctx.clip(); ctx.fillStyle = '#26305c'; ctx.fillRect(-5, 0, 10, h); ctx.fillStyle = C.yolk; ctx.fillRect(-5, h * (1 - ZONE.good), 10, h * ZONE.good); ctx.fillStyle = C.red; ctx.fillRect(-5, h * (1 - ZONE.perfect), 10, h * ZONE.perfect);
  ctx.fillStyle = dry ? C.ink : hot ? '#fff' : C.jadeHi; ctx.fillRect(-5, ny, 10, Math.max(0, h * (1 - ZONE.good) - ny)); ctx.globalAlpha = 0.55; ctx.fillRect(-2, ny, 4, h); ctx.restore();
  ctx.beginPath(); ctx.moveTo(s * 10, ny); ctx.lineTo(s * 24, ny - 9); ctx.lineTo(s * 24, ny + 9); ctx.closePath(); ctx.fillStyle = hot || dry ? C.red : C.cream; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = 'rgb(7 11 30 / .8)'; ctx.stroke();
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
  const raw = ts - prev; let dt = Math.min(0.04, raw / 1000 || 0); prev = ts;
  if (!onScreen || paused || held || document.hidden) return;
  view?.pace(raw);
  if (freeze > 0) { freeze -= dt; dt *= 0.08; }
  if (!primed && (state === 'title' || state === 'count') && ts - primeAt > 60) { primeAt = ts; primed = view ? view.prime() : true; }
  update(dt); render(); paintHud();
}
let primed = false, primeAt = 0;
reset(); view?.warm(); requestAnimationFrame(frame);
new ResizeObserver(() => { resize(); render(); }).observe(stage); // 改尺寸會清空畫布，馬上補畫
new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; }).observe(stage);

/* ---------- 操作 ---------- */
let steer = null;
/** 手指拖 260px 左右就能從一頭到另一頭，橫拿時拇指才搆得到。 */
const dragGain = () => clamp((2 * field() * unit * zoom()) / 260, 1.35, 2.4);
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
  if (e.pointerType === 'mouse') { if (!keys.size) tx = toX(e.clientX); } else if (steer?.id === e.pointerId) tx = steer.tx + ((e.clientX - steer.x) * dragGain()) / (unit * zoom());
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

// 首頁點一下夜空，就在那裡放一發
stage.addEventListener('click', (e) => {
  if (state !== 'title' || !view || e.target.closest('a,button')) return;
  const r = stage.getBoundingClientRect(), k = unit * zoom(); unlock(); sfx.firework(); if (bursts.length > 11) bursts.shift();
  bloom((e.clientX - r.left - cssW / 2) / k, (e.clientY - r.top) / k);
});
$('start').addEventListener('click', start);
$('hold').addEventListener('click', () => { if (state === 'fly') setPaused(true); });
for (const b of document.querySelectorAll('[data-start]')) b.addEventListener('click', (e) => { e.preventDefault(); start(); });
$('again').addEventListener('click', start);
$('home').addEventListener('click', () => { reset(); setState('title'); });
const paintSound = () => { $('sound').setAttribute('aria-pressed', String(!isMuted())); $('sound').title = isMuted() ? '開啟音效' : '關閉音效'; };
$('sound').addEventListener('click', () => { unlock(); setMuted(!isMuted()); paintSound(); }); paintSound();

const say = (t) => { $('toast').textContent = t; $('toast').classList.add('on'); clearTimeout(say.t); say.t = setTimeout(() => $('toast').classList.remove('on'), 2200); };
$('share').addEventListener('click', async () => { $('share').disabled = true; try { const r = await shareCard(f, view); if (r) say(r); } catch { say('分享沒有成功，請改用複製連結'); } finally { $('share').disabled = false; } });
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

// 給自動測試用的把手，只在本機開
if (['localhost', '127.0.0.1'].includes(location.hostname)) window.__game = { get f() { return f; }, get state() { return state; }, get things() { return things; }, get x() { return x; }, set tx(v) { tx = v; }, start, press, split, jump(p) { f.p = p; lift = 1; climbed = p * 330; marks = marks.filter((m) => m.p > p); while (passed < MILESTONES.length - 1 && p >= MILESTONES[passed + 1].p) passed++; }, tipY, field, tick(dt) { update(dt); render(); paintHud(); }, hold(v) { held = v; }, view, set(o) { ({ x = x, tx = tx, tilt = tilt, lift = lift, climbed = climbed } = o); }, scene: sceneNow, add };
