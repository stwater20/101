// 說明區的小圖，直接用遊戲裡的畫法。
import * as D from './draw.js';
const { C } = D;
const scenes = {
  ignite(c) { c.scale(0.4, 0.4); D.base(c, 250); c.save(); c.translate(0, 250 - D.FULL); D.tower(c, { t: 1 }); c.restore(); c.lineWidth = 14; c.strokeStyle = C.yolk; c.beginPath(); c.arc(0, 0, 152, 0, 7); c.stroke(); c.strokeStyle = C.ink; c.lineWidth = 10; c.beginPath(); c.arc(0, 0, 112, 0, 7); c.stroke(); },
  steer(c) { c.save(); c.translate(-18, -40); c.rotate(-0.2); c.scale(0.6, 0.6); D.flame(c, D.bottomOf(4) - 2, 1.4, 0.3); D.tower(c, { left: 4, t: 1, swing: 0.6 }); c.restore(); c.save(); c.translate(48, -28); D.ACTORS.lantern(c, 1); c.restore(); c.save(); c.translate(-66, 26); c.scale(0.8, 0.8); D.PICKUPS.tea(c, 0); c.restore(); },
  split(c) { c.save(); c.translate(0, -112); c.scale(0.62, 0.62); D.flame(c, D.bottomOf(3) - 2, 1.5, 0.3); D.tower(c, { left: 3, t: 1 }); c.restore(); c.save(); c.translate(46, 62); c.rotate(0.3); c.scale(0.62, 0.62); D.parachute(c, 0, 0.8); c.beginPath(); c.rect(-40, -4, 80, 46); c.clip(); c.translate(0, -D.TOP); D.tower(c, { left: 1, burn: 0 }); c.restore(); D.burst(c, { x: -58, y: 10, r: 34, n: 12, a: 0, c: C.yolk, c2: C.cream }, 0.4); },
};
export function drawFigures() {
  for (const el of document.querySelectorAll('canvas[data-fig]')) {
    const c = el.getContext('2d'), s = 2, w = Number(el.getAttribute('width')), h = Number(el.getAttribute('height')), k = el.dataset.fig;
    el.width = w * s; el.height = h * s; c.scale(s, s); c.translate(w / 2, h / 2);
    if (scenes[k]) { c.save(); c.translate(0, -h / 2); D.sky(c, w, h, { ignite: 1, steer: 14, split: 24 }[k], 0); c.restore(); scenes[k](c); } else (D.ACTORS[k] ?? D.PICKUPS[k])(c, k === 'junk' || k === 'meteor' ? 0.2 : 0);
  }
}
