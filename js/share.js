import { heightText, formatHeight, reached } from './rules.js';
import { C, smooth } from './kit.js';
import { REST } from './view.js';
const FONT = '"Dela Gothic One","PingFang TC","Noto Sans TC",sans-serif';

const link = (f) => `${location.origin}${location.pathname}#beat=${Math.floor(f.height)}`;
const words = (f) => `我的台北 101 飛到 ${heightText(f.height)}，到了${reached(f.height).name}。你的能飛多高？`;

/** 成績圖：把 101 放在它飛到的地方，拍一張。 */
function card(f, view) {
  const cv = document.createElement('canvas'), c = cv.getContext('2d'), W = 1080, H = 1350, p = f.p, up = smooth(3, 10, p); cv.width = W; cv.height = H;
  if (view) c.drawImage(view.shot(W, H, { ...REST, p, t: 3.2, lift: 1, climbed: 200 + p * 330, viewH: 900, ty: 330, x: 20, tilt: 0.17, spin: 0.15, swing: 0.4, flying: true, burning: true, speed: 1.5,
    bursts: up < 1 ? [{ x: -260, y: 470, z: -500, r: 230, t: 0.6, a: 1, kind: 'peony', c: '#ffb52e', c2: '#fff4dc' }, { x: 300, y: 560, z: -600, r: 210, t: 0.7, a: 2, kind: 'peony', c: '#ff4a3a', c2: '#ffc65a' }] : [] }), 0, 0);
  const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgb(7 11 30 / .82)'); g.addColorStop(0.36, 'rgb(7 11 30 / .28)'); g.addColorStop(0.5, 'rgb(7 11 30 / 0)'); g.addColorStop(0.84, 'rgb(7 11 30 / 0)'); g.addColorStop(1, 'rgb(7 11 30 / .9)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  c.translate(W / 2, 0);
  const text = (s, y, size, col, max = 960) => { c.font = `${size}px ${FONT}`; const w = c.measureText(s).width; if (w > max) { size *= max / w; c.font = `${size}px ${FONT}`; } c.textAlign = 'center'; c.textBaseline = 'middle'; c.shadowColor = 'rgb(0 0 0 / .6)'; c.shadowBlur = size * 0.2; c.fillStyle = col; c.fillText(s, 0, y); c.shadowBlur = 0; };
  const { num, unit } = formatHeight(f.height);
  text('我的 101 飛到', 96, 52, C.cream); text(num, 236, 200, C.yolk); text(unit, 376, 66, C.yolk);
  text(`${reached(f.height).name}　完美分節 ${f.perfects}/8`, 1248, 46, C.cream); text('101.sectools.tw', 1306, 32, C.yolk);
  return cv;
}

/** 能叫出系統分享就用系統分享，不行就下載圖片並複製連結。 */
export async function shareCard(f, view) {
  await document.fonts.ready;
  const blob = await new Promise((ok) => card(f, view).toBlob(ok, 'image/png')), file = new File([blob], 'launch-101.png', { type: 'image/png' });
  const data = { files: [file], text: `${words(f)}\n${link(f)}` };
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.(data)) { try { await navigator.share(data); } catch (e) { if (e.name !== 'AbortError') throw e; } return ''; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'launch-101.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  return (await copyLink(f)) ? '圖片已下載，文字和連結也複製好了' : '圖片已下載';
}
export async function copyLink(f) { try { await navigator.clipboard.writeText(`${words(f)}\n${link(f)}`); return true; } catch { return false; } }
export { card };
