// 飛行規則。這裡沒有畫面也沒有 DOM，測試和遊戲用同一份。

export const SEGMENTS = 8;

/* p 是遊戲裡的飛行進度，h 是換算出來的高度（公尺）。
   高度跨了八個數量級，所以兩個里程碑之間用對數內插。 */
export const MILESTONES = [
  { p: 0, h: 0, key: 'xinyi', name: '信義區', note: '還沒飛過自己的身高，鄰居以為只是煙火。' },
  { p: 5, h: 508, key: 'tower', name: '101 塔尖', note: '超過自己原本的塔尖，底下剛好可以再放一棟 101。' },
  { p: 12, h: 3952, key: 'yushan', name: '玉山', note: '跟玉山主峰一樣高，山頂的人正在等日出。' },
  { p: 19, h: 8849, key: 'everest', name: '聖母峰', note: '地面上已經沒有東西比你高了。' },
  { p: 27, h: 20000, key: 'ozone', name: '臭氧層', note: '雲都在腳下，先看到新年第一道曙光。' },
  { p: 35, h: 50000, key: 'strato', name: '平流層頂', note: '天空開始變黑，阻尼器還是很穩。' },
  { p: 43, h: 100000, key: 'karman', name: '卡門線', note: '過了這條線就算太空，101 正式成為太空船。' },
  { p: 52, h: 400000, key: 'iss', name: '國際太空站', note: '太空人從窗戶看到一棟大樓經過。' },
  { p: 63, h: 35786000, key: 'geo', name: '地球同步軌道', note: '從這裡開始跟著地球一起轉，底下永遠是同一片海。' },
  { p: 75, h: 384400000, key: 'moon', name: '月球', note: '玉兔放下手上的杵，看了你一眼。' },
  { p: 92, h: 54600000000, key: 'mars', name: '火星', note: '這裡沒有人跨年，你是第一個。' },
];

export function altitude(p) {
  if (p <= 0) return 0;
  const M = MILESTONES;
  if (p <= M[1].p) return M[1].h * (p / M[1].p) ** 1.5;
  const end = M.at(-1);
  if (p > end.p) return end.h * (1 + (p - end.p) * 0.04); // 過了最後一站改成慢慢加，不然數字會爆掉
  let i = 1;
  while (i < M.length - 2 && p > M[i + 1].p) i++;
  const a = M[i], b = M[i + 1], t = (p - a.p) / (b.p - a.p);
  return Math.exp(Math.log(a.h) + (Math.log(b.h) - Math.log(a.h)) * t);
}

export function progressOf(h) {
  if (!(h > 0)) return 0;
  const M = MILESTONES;
  if (h <= M[1].h) return M[1].p * (h / M[1].h) ** (1 / 1.5);
  const end = M.at(-1);
  if (h > end.h) return end.p + (h / end.h - 1) / 0.04;
  let i = 1;
  while (i < M.length - 2 && h > M[i + 1].h) i++;
  const a = M[i], b = M[i + 1];
  return a.p + ((Math.log(h) - Math.log(a.h)) / (Math.log(b.h) - Math.log(a.h))) * (b.p - a.p);
}

export const reached = (h) => MILESTONES.findLast((m) => h >= m.h) ?? MILESTONES[0];
export const nextOf = (h) => MILESTONES.find((m) => h < m.h) ?? null;

/** 508 公尺 → 「508」「公尺」；太大就換成公里、萬公里。 */
export function formatHeight(h) {
  const f = (n, d = 0) => n.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
  if (h < 10000) return { num: f(Math.floor(h)), unit: '公尺' };
  const km = h / 1000;
  if (km < 100) return { num: f(Math.floor(km * 10) / 10, 1), unit: '公里' };
  if (km < 100000) return { num: f(Math.floor(km)), unit: '公里' };
  const wan = km / 10000;
  return wan < 1000 ? { num: f(Math.floor(wan * 10) / 10, 1), unit: '萬公里' } : { num: f(Math.floor(wan)), unit: '萬公里' };
}
/** 這個高度等於幾棟 101。 */
export function towersText(h) {
  const n = h / 508, f = (v) => (v < 10 ? (Math.floor(v * 10) / 10).toFixed(1) : Math.floor(v).toLocaleString('en-US'));
  return n >= 1e8 ? `${f(n / 1e8)} 億棟` : n >= 1e4 ? `${f(n / 1e4)} 萬棟` : `${f(n)} 棟`;
}
export const heightText = (h) => { const { num, unit } = formatHeight(h); return `${num.replace(/\.0$/, '')} ${unit}`; };

export const ZONE = { perfect: 0.14, good: 0.28, early: 0.42 };
const KICK = { perfect: 1.45, good: 1.1, early: 0.5, late: 0 };
const BURN = 6.4, BURN_STEP = 0.3, DRY_LIMIT = 2.2;

/** 倒數歸零前後差幾秒按下，決定點火的力道。 */
export function ignition(offset) {
  const d = Math.abs(offset);
  if (d <= 0.12) return { grade: 'perfect', boost: 1.6 };
  if (d <= 0.3) return { grade: 'good', boost: 0.9 };
  return { grade: 'late', boost: 0.3 };
}

export class Flight {
  constructor(boost = 0) {
    this.left = SEGMENTS; this.fuel = 1; this.v = 0.2; this.boost = boost;
    this.p = 0; this.t = 0; this.dry = 0; this.coast = 0;
    this.combo = 0; this.perfects = 0; this.hits = 0; this.shield = 0; this.safe = 0; this.done = false;
  }
  get stage() { return SEGMENTS - this.left; }
  get speed() { return this.v + this.boost; }
  get height() { return altitude(this.p); }
  get burning() { return this.left > 0 && this.fuel > 0; }
  get burnTime() { return BURN - this.stage * BURN_STEP; }
  get cruise() { return 0.74 + this.stage * 0.1 + Math.min(this.combo, 8) * 0.05; }
  get hot() { return this.left > 0 && this.fuel <= ZONE.perfect && this.fuel > 0; }

  /** 前進 dt 秒。油燒乾太久會自己脫落，這時回傳分節結果。 */
  step(dt) {
    if (this.done) return null;
    this.t += dt;
    this.shield = Math.max(0, this.shield - dt); this.safe = Math.max(0, this.safe - dt);
    const burning = this.burning;
    this.v += ((burning ? this.cruise : 0) - this.v) * (1 - Math.exp(-dt * (burning ? 1.6 : this.left ? 2.4 : 0.6)));
    this.boost *= Math.exp(-dt * 0.75);
    this.p += this.speed * dt;
    if (burning) this.fuel = Math.max(0, this.fuel - dt / this.burnTime);
    if (this.left > 0 && this.fuel <= 0) { this.dry += dt; if (this.dry >= DRY_LIMIT) return this.separate(); }
    if (this.left === 0) { this.coast += dt; if (this.speed < 0.12 || this.coast > 6) this.done = true; }
    return null;
  }

  /** 丟掉最下面那一節。油還很多時不會動作，避免誤觸。 */
  separate() {
    if (this.done || this.left === 0) return null;
    const f = this.fuel;
    if (f > ZONE.early) return { grade: 'hold' };
    const grade = f <= 0 ? 'late' : f <= ZONE.perfect ? 'perfect' : f <= ZONE.good ? 'good' : 'early';
    if (grade === 'perfect') { this.combo++; this.perfects++; } else if (grade !== 'good') this.combo = 0;
    if (grade === 'late') this.v *= 0.5;
    this.boost += KICK[grade];
    this.left--; this.fuel = this.left ? 1 : 0; this.dry = 0;
    return { grade, combo: this.combo, left: this.left };
  }

  hit() {
    if (this.done || this.shield > 0 || this.safe > 0) return false;
    this.hits++; this.combo = 0; this.safe = 1.3;
    this.v *= 0.55; this.boost *= 0.3;
    if (this.left) this.fuel = Math.max(0, this.fuel - 0.25);
    return true;
  }
  tea() { if (this.left) { this.fuel = Math.min(1, this.fuel + 0.3); this.dry = 0; } else this.boost += 0.4; }
  rocket() { this.boost += 1.3; this.shield = 1.8; }
}

/** 畫面捲動速度，壓縮過，飛很快的時候還來得及閃。 */
export const scrollSpeed = (speed) => 330 * Math.max(0, speed) ** 0.6;

/** 台北時間的下一個跨年。 */
export function nextNewYear(now = Date.now()) {
  const year = new Date(now + 8 * 36e5).getUTCFullYear() + 1;
  return { year, ms: Date.UTC(year, 0, 1) - 8 * 36e5 - now };
}
export function countdownText(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000)), d = Math.floor(s / 86400), z = (n) => String(n).padStart(2, '0');
  const clock = `${z(Math.floor(s / 3600) % 24)}:${z(Math.floor(s / 60) % 60)}:${z(s % 60)}`;
  return d ? `${d} 天 ${clock}` : clock;
}
