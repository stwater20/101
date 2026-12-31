import { heightText, formatHeight, reached } from './rules.js';
import * as D from './draw.js';
const { C } = D, FONT = '"Dela Gothic One","PingFang TC","Noto Sans TC",sans-serif';

const link = (f) => `${location.origin}${location.pathname}#beat=${Math.floor(f.height)}`;
const words = (f) => `我的台北 101 飛到 ${heightText(f.height)}，到了${reached(f.height).name}。你的能飛多高？`;

function card(f) {
  const cv = document.createElement('canvas'), c = cv.getContext('2d'); cv.width = 1080; cv.height = 1350;
  const text = (s, x, y, size, col, max = 960) => { c.font = `${size}px ${FONT}`; const w = c.measureText(s).width; if (w > max) { size *= max / w; c.font = `${size}px ${FONT}`; } c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = size * 0.2; c.strokeStyle = C.ink; c.strokeText(s, x, y); c.fillStyle = col; c.fillText(s, x, y); };
  const { num, unit } = formatHeight(f.height), p = f.p;
  c.translate(540, 0); D.sky(c, 1080, 1350, p, 0); D.stars(c, 1080, 1350, 0, D.smooth(34, 46, p));
  if (p > 70) D.moon(c, -360, 700, 130); else if (p > 34) D.earth(c, 0, 1350 + 1150, 1350, 0);
  if (p < 36) for (const [x, y, s] of [[-400, 780, 2], [390, 640, 1.7], [-330, 1130, 2.4], [400, 1060, 2.1]]) D.cloud(c, x, y, s, C.cream, C.pink);
  for (const b of [{ x: -330, y: 610, r: 150, n: 18, a: 0.1, c: C.yolk, c2: C.cream }, { x: 340, y: 860, r: 170, n: 20, a: 0.3, c: C.pink, c2: C.yolk }]) D.burst(c, b, 0.45);
  c.save(); c.translate(38, 520); c.rotate(0.13); c.scale(1.4, 1.4); D.flame(c, D.bottomOf(8) - 2, 2.2, 0.4); D.tower(c, { t: 1, swing: 0.4 }); c.restore();
  text('我的 101 飛到', 0, 110, 62, C.cream); text(num, 0, 268, 210, C.yolk); text(unit, 0, 420, 78, C.yolk);
  c.fillStyle = C.ink; c.fillRect(-540, 1226, 1080, 124); text(`${reached(f.height).name}　完美分節 ${f.perfects}/8`, -0, 1270, 42, C.cream); text('101.sectools.tw', 0, 1318, 32, C.yolk);
  return cv;
}

/** 能叫出系統分享就用系統分享，不行就下載圖片並複製連結。 */
export async function shareCard(f) {
  await document.fonts.ready;
  const blob = await new Promise((ok) => card(f).toBlob(ok, 'image/png')), file = new File([blob], 'launch-101.png', { type: 'image/png' });
  const data = { files: [file], text: `${words(f)}\n${link(f)}` };
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.(data)) { try { await navigator.share(data); } catch (e) { if (e.name !== 'AbortError') throw e; } return ''; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'launch-101.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  return (await copyLink(f)) ? '圖片已下載，文字和連結也複製好了' : '圖片已下載';
}
export async function copyLink(f) { try { await navigator.clipboard.writeText(`${words(f)}\n${link(f)}`); return true; } catch { return false; } }
export { card };
