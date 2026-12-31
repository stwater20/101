import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Flight, MILESTONES, SEGMENTS, ZONE, altitude, countdownText, formatHeight, heightText, ignition, nextNewYear, nextOf, progressOf, reached, towersText } from '../js/rules.js';

const fly = (aim, extra = () => {}) => { const f = new Flight(1); while (!f.done) { f.step(1 / 60); if (f.left && f.fuel <= aim) f.separate(); extra(f); assert.ok(f.t < 200, '一局要會結束'); } return f; };

test('高度一路往上，里程碑對得準，也能換算回去', () => {
  let last = -1;
  for (let p = 0; p < 130; p += 0.25) { const h = altitude(p); assert.ok(h > last || p === 0); last = h; assert.ok(Math.abs(progressOf(h) - p) < 1e-6); }
  for (const m of MILESTONES) assert.ok(Math.abs(altitude(m.p) - m.h) <= m.h * 1e-9);
  assert.ok(altitude(130) < MILESTONES.at(-1).h * 3, '過了火星不能爆炸');
});
test('到達哪一站', () => {
  assert.equal(reached(0).key, 'xinyi'); assert.equal(reached(3951).key, 'tower'); assert.equal(reached(3952).key, 'yushan');
  assert.equal(nextOf(3952).key, 'everest'); assert.equal(nextOf(1e12), null);
});
test('高度文字', () => {
  assert.equal(heightText(508), '508 公尺'); assert.equal(heightText(8849), '8,849 公尺'); assert.equal(heightText(20000), '20 公里');
  assert.equal(heightText(400000), '400 公里'); assert.equal(heightText(35786000), '35,786 公里'); assert.equal(heightText(384400000), '38.4 萬公里'); assert.equal(heightText(54600000000), '5,460 萬公里');
  assert.deepEqual(formatHeight(0), { num: '0', unit: '公尺' });
  assert.equal(towersText(508), '1.0 棟'); assert.equal(towersText(400000), '787 棟'); assert.equal(towersText(384400000), '75 萬棟');
});
test('分節：越準越好，油還多時不會誤觸', () => {
  const at = (fuel) => { const f = new Flight(); f.fuel = fuel; return [f.separate().grade, f.left, f.boost]; };
  assert.deepEqual(at(0.9), ['hold', 8, 0]); assert.equal(at(ZONE.early)[0], 'early'); assert.equal(at(ZONE.good)[0], 'good'); assert.equal(at(ZONE.perfect)[0], 'perfect'); assert.equal(at(0)[0], 'late');
  assert.ok(at(0.1)[2] > at(0.2)[2] && at(0.2)[2] > at(0.4)[2] && at(0.4)[2] > at(0)[2]);
});
test('技術好的人飛得比較高，放著不管也會結束', () => {
  const ace = fly(0.05), fair = fly(0.25), idle = fly(-1);
  assert.ok(ace.p > fair.p && fair.p > idle.p, `${ace.p} ${fair.p} ${idle.p}`);
  assert.equal(ace.perfects, SEGMENTS); assert.equal(idle.perfects, 0); assert.equal(idle.left, 0);
});
test('撞到會漏油，有短暫無敵；沖天炮期間撞不壞', () => {
  const f = new Flight(); f.combo = 3; assert.equal(f.hit(), true); assert.equal(f.fuel, 0.75); assert.equal(f.combo, 0); assert.equal(f.hit(), false);
  const g = new Flight(); g.rocket(); assert.equal(g.hit(), false); assert.equal(g.fuel, 1);
  const h = new Flight(); h.fuel = 0.9; h.tea(); assert.equal(h.fuel, 1);
  assert.ok(fly(0.05, (x) => x.hit()).p < fly(0.05).p);
});
test('點火時機', () => { assert.equal(ignition(0.05).grade, 'perfect'); assert.equal(ignition(-0.2).grade, 'good'); assert.equal(ignition(0.5).grade, 'late'); });
test('跨年倒數用台北時間', () => {
  const t = Date.UTC(2026, 11, 31, 15, 59, 50); // 台北 23:59:50
  assert.deepEqual(nextNewYear(t), { year: 2027, ms: 10000 }); assert.equal(nextNewYear(t + 10000).year, 2028);
  assert.equal(countdownText(10000), '00:00:10'); assert.equal(countdownText(86400000 * 2 + 3661000), '2 天 01:01:01');
});
test('大字用的字型 Dela Gothic One 沒有這些字，用了會混進系統字體', () => {
  const none = /[丟啟垃圾奶氧值]/, game = readFileSync(new URL('../js/game.js', import.meta.url), 'utf8'), shown = [...MILESTONES.map((m) => m.name), ...[...game.matchAll(/pops\.push\(\{ text: ([^,]+),/g)].map((m) => m[1])];
  assert.ok(shown.length > MILESTONES.length + 3); for (const s of shown) assert.doesNotMatch(s, none);
});
