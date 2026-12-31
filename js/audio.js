// 音效全部即時合成，沒有音檔。
let ac, out, engine, noiseBuf;
let muted = false;
try { muted = localStorage.getItem('launch101.muted') === '1'; } catch { /* 無痕模式 */ }

export const isMuted = () => muted;
export function setMuted(v) {
  muted = v;
  try { localStorage.setItem('launch101.muted', v ? '1' : '0'); } catch { /* 無痕模式 */ }
  if (out) out.gain.setTargetAtTime(v ? 0 : 0.55, ac.currentTime, 0.03);
}
/** 只能在使用者按過之後呼叫，瀏覽器才准出聲。 */
export function unlock() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  if (!ac) {
    ac = new AC();
    const comp = ac.createDynamicsCompressor(); comp.connect(ac.destination);
    out = ac.createGain(); out.gain.value = muted ? 0 : 0.55; out.connect(comp);
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ac.state === 'suspended') ac.resume();
}
export function suspend(on) { if (ac) on ? ac.suspend() : ac.resume(); }

function tone(f0, f1, dur, vol, type = 'triangle', at = 0) {
  if (!ac) return;
  const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(out); o.start(t); o.stop(t + dur + 0.02);
}
function noise(freq, dur, vol, type = 'bandpass', at = 0, q = 1) {
  if (!ac) return;
  const t = ac.currentTime + at, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noiseBuf; f.type = type; f.frequency.value = freq; f.Q.value = q;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(out); s.start(t, Math.random()); s.stop(t + dur + 0.02);
}

/** 引擎聲。power 0 會停下來。 */
export function thrust(power) {
  if (!ac) return;
  if (!engine) {
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noiseBuf; s.loop = true; f.type = 'lowpass'; f.frequency.value = 200; g.gain.value = 0;
    s.connect(f).connect(g).connect(out); s.start(); engine = { f, g };
  }
  engine.g.gain.setTargetAtTime(Math.min(0.42, power * 0.2), ac.currentTime, 0.08);
  engine.f.frequency.setTargetAtTime(180 + power * 260, ac.currentTime, 0.1);
}

const SCALE = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568];
export const sfx = {
  tick: () => tone(660, 640, 0.12, 0.25, 'square'),
  go: () => { tone(1320, 1300, 0.35, 0.25, 'square'); noise(120, 1.2, 0.9, 'lowpass'); },
  firework: (at = 0) => { noise(300, 0.5, 0.28, 'lowpass', at); for (let i = 0; i < 6; i++) noise(3500 + Math.random() * 3000, 0.05, 0.08, 'bandpass', at + 0.12 + Math.random() * 0.5, 3); },
  separate(grade, combo) {
    noise(180, 0.35, 0.8, 'lowpass'); tone(150, 50, 0.3, 0.5, 'sine');
    if (grade === 'perfect') { const n = Math.min(combo, 8); tone(SCALE[n - 1], SCALE[n - 1], 0.3, 0.28); tone(SCALE[n], SCALE[n], 0.4, 0.28, 'triangle', 0.09); this.firework(0.05); }
    else if (grade === 'good') tone(523, 523, 0.25, 0.2);
  },
  hold: () => tone(190, 150, 0.1, 0.18, 'square'),
  hot: () => tone(980, 980, 0.06, 0.14, 'square'),
  dry: () => { for (let i = 0; i < 3; i++) noise(260, 0.09, 0.5, 'lowpass', i * 0.13); },
  hit: () => { noise(420, 0.28, 0.9, 'lowpass'); tone(210, 60, 0.35, 0.5, 'sawtooth'); },
  tea: () => { for (let i = 0; i < 4; i++) tone(380 + i * 120, 560 + i * 150, 0.07, 0.2, 'sine', i * 0.065); },
  rocket: () => { tone(400, 2200, 0.55, 0.2, 'sawtooth'); noise(2500, 0.5, 0.25); },
  milestone: () => { tone(784, 784, 0.16, 0.18); tone(1175, 1175, 0.3, 0.18, 'triangle', 0.12); },
  land: () => { [784, 659, 523, 587, 784].forEach((f, i) => tone(f, f, 0.32, 0.2, 'triangle', i * 0.15)); },
};
