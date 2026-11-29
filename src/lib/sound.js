// Web Audio で作る、木を叩いたような短い効果音
let ctx = null;
let enabled = true;

export function setSoundEnabled(v) {
  enabled = v;
  setAudioSession();
}

// iPhone はマナーモード(消音スイッチ)だと Web Audio の音が消える。
// 'playback' にするとマナーモードでも鳴る(iOS 17 以降の Safari)。
function setAudioSession() {
  try {
    if (navigator.audioSession) navigator.audioSession.type = enabled ? 'playback' : 'ambient';
  } catch {
    /* 対応していないブラウザ */
  }
}

// タップ・クリック・キー操作のたびに呼ぶ(ブラウザは操作前に音を鳴らせない)
let primed = false;
export function unlockAudio() {
  if (!enabled) return;
  try {
    setAudioSession();
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state !== 'running') ctx.resume();
    if (!primed) {
      // iOS は操作の中で一度音を鳴らすと、その後も鳴らせるようになる
      const src = ctx.createBufferSource();
      src.buffer = ctx.createBuffer(1, 1, 22050);
      src.connect(ctx.destination);
      src.start(0);
      primed = true;
    }
  } catch {
    ctx = null;
  }
}

if (typeof window !== 'undefined') {
  // iOS Safari は touchend / click の中でないと音を許可しないため、ページ全体で拾う
  for (const ev of ['touchend', 'click', 'keydown', 'pointerup']) {
    window.addEventListener(ev, unlockAudio, { capture: true, passive: true });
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

export const canVibrate = typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';

// Android など: 振動 API で震わせる
export function vibrate(ms) {
  if (!canVibrate) return;
  try {
    navigator.vibrate(ms);
  } catch {
    /* 振動に対応していない端末 */
  }
}

// iPhone(iOS 18 以降の Safari): 振動 API がないため、
// スイッチ型チェックボックスを切り替えたときの「コツッ」という触覚を使う。
// タップの処理の中から呼んだときだけ効く。
let hapticLabel = null;
export function haptic() {
  if (canVibrate) {
    vibrate(15);
    return;
  }
  try {
    if (!hapticLabel) {
      const label = document.createElement('label');
      label.setAttribute('aria-hidden', 'true');
      label.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0;pointer-events:none';
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.setAttribute('switch', '');
      input.tabIndex = -1;
      label.appendChild(input);
      document.body.appendChild(label);
      hapticLabel = label;
    }
    hapticLabel.click();
  } catch {
    /* 触覚に対応していない端末 */
  }
}
