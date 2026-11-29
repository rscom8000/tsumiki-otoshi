// Web Audio で作る、木を叩いたような短い効果音
let ctx = null;
let enabled = true;

export function setSoundEnabled(v) {
  enabled = v;
}

// 最初のタップ・キー操作のときに呼ぶ(ブラウザは操作前に音を鳴らせない)
export function unlockAudio() {
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
  } catch {
    ctx = null;
  }
}

function tone(freq, dur = 0.06, { type = 'triangle', vol = 0.18, delay = 0, slide = 0 } = {}) {
  if (!enabled || !ctx) return;
  try {
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(ctx.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  } catch {
    /* 音が出せない環境では何もしない */
  }
}

const SCALE = [523, 659, 784, 1047, 1319];

export const sfx = {
  move: () => tone(880, 0.025, { vol: 0.06, type: 'square' }),
  rotate: () => tone(1175, 0.04, { vol: 0.08 }),
  hold: () => tone(660, 0.08, { vol: 0.1, slide: 220 }),
  lock: () => tone(180, 0.08, { vol: 0.22, slide: -60 }),
  harddrop: () => tone(140, 0.12, { vol: 0.28, slide: -80, type: 'sine' }),
  clear: (n, special) => {
    const count = Math.max(1, n) + (special ? 1 : 0);
    for (let i = 0; i < count; i++) tone(SCALE[i % SCALE.length], 0.12, { delay: i * 0.06, vol: 0.16 });
  },
  levelup: () => [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.1, { delay: i * 0.07, vol: 0.14, type: 'square' })),
  over: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.22, { delay: i * 0.16, vol: 0.18 })),
  done: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, 0.14, { delay: i * 0.09, vol: 0.16 })),
};

export function vibrate(ms) {
  try {
    navigator.vibrate?.(ms);
  } catch {
    /* 振動に対応していない端末 */
  }
}
