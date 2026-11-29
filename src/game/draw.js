// 木目つきの積み木ブロックと、くるみ材の盤面を描く。
// 毎フレーム描き直すと重いので、色・大きさごとに一度だけ作って使い回す。

const sprites = new Map();
const boards = new Map();

// 決まった種(seed)から毎回同じ乱数列を出す
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const hash = (str) => [...str].reduce((h, ch) => Math.imul(h ^ ch.charCodeAt(0), 16777619), 2166136261);

// ゆらぎのある木目の線を何本も引く
function grain(c, w, h, r, { lines, color, alphaMin, alphaMax, widthMin, widthMax, wave, vertical = false }) {
  for (let i = 0; i < lines; i++) {
    const base = r() * (vertical ? w : h);
    const amp = (0.3 + r()) * wave;
    const freq = 0.6 + r() * 1.6;
    const phase = r() * Math.PI * 2;
    c.strokeStyle = `rgba(${color},${alphaMin + r() * (alphaMax - alphaMin)})`;
    c.lineWidth = widthMin + r() * (widthMax - widthMin);
    c.beginPath();
    const len = vertical ? h : w;
    for (let t = 0; t <= len; t += Math.max(1, len / 24)) {
      const off = Math.sin((t / len) * Math.PI * freq + phase) * amp;
      if (vertical) c.lineTo(base + off, t); else c.lineTo(t, base + off);
    }
    c.stroke();
  }
}

function makeSprite(color, size, variant) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const c = cv.getContext('2d');
  const s = size;
  const r = rng(hash(color) + variant * 977);

  c.fillStyle = color;
  c.fillRect(0, 0, s, s);
  // 塗装の下に透ける木目
  grain(c, s, s, r, { lines: 7, color: '60,28,8', alphaMin: 0.08, alphaMax: 0.2, widthMin: s * 0.015, widthMax: s * 0.06, wave: s * 0.08 });
  grain(c, s, s, r, { lines: 3, color: '255,240,210', alphaMin: 0.06, alphaMax: 0.12, widthMin: s * 0.01, widthMax: s * 0.03, wave: s * 0.06 });
  // ふっくらした光沢
  const g = c.createRadialGradient(s * 0.3, s * 0.25, s * 0.05, s * 0.5, s * 0.5, s * 0.75);
  g.addColorStop(0, 'rgba(255,255,255,.22)');
  g.addColorStop(1, 'rgba(0,0,0,.12)');
  c.fillStyle = g;
  c.fillRect(0, 0, s, s);
  // 面取り(左上は明るく、右下は暗く)
  const b = Math.max(2, s * 0.13);
  c.fillStyle = 'rgba(255,248,230,.42)';
  c.beginPath();
  c.moveTo(0, 0); c.lineTo(s, 0); c.lineTo(s - b, b); c.lineTo(b, b); c.lineTo(b, s - b); c.lineTo(0, s);
  c.fill();
  c.fillStyle = 'rgba(40,18,4,.38)';
  c.beginPath();
  c.moveTo(s, s); c.lineTo(0, s); c.lineTo(b, s - b); c.lineTo(s - b, s - b); c.lineTo(s - b, b); c.lineTo(s, 0);
  c.fill();
  c.strokeStyle = 'rgba(30,12,2,.55)';
  c.lineWidth = Math.max(1, s * 0.03);
  c.strokeRect(0.5, 0.5, s - 1, s - 1);
  return cv;
}

// 積み木を 1 マス描く。variant で木目の模様を変える
export function drawBlock(c, x, y, s, color, alpha = 1, variant = 0) {
  const dpr = window.devicePixelRatio || 1;
  const px = Math.max(8, Math.round(s * dpr));
  const key = `${color}|${px}|${variant % 4}`;
  let sp = sprites.get(key);
  if (!sp) {
    sp = makeSprite(color, px, variant % 4);
    sprites.set(key, sp);
  }
  c.globalAlpha = alpha;
  c.drawImage(sp, x, y, s, s);
  c.globalAlpha = 1;
}

// くるみ材の盤面(縦の木目と、彫り込んだ溝のマス目)
export function drawBoardBg(c, cols, rows, s) {
  const dpr = window.devicePixelRatio || 1;
  const w = cols * s;
  const h = rows * s;
  const key = `${w}x${h}@${dpr}`;
  let bg = boards.get(key);
  if (!bg) {
    bg = document.createElement('canvas');
    bg.width = Math.round(w * dpr);
    bg.height = Math.round(h * dpr);
    const b = bg.getContext('2d');
    b.scale(dpr, dpr);
    const lg = b.createLinearGradient(0, 0, w, 0);
    lg.addColorStop(0, '#24150b');
    lg.addColorStop(0.5, '#33200f');
    lg.addColorStop(1, '#24150b');
    b.fillStyle = lg;
    b.fillRect(0, 0, w, h);
    const r = rng(7);
    grain(b, w, h, r, { lines: 60, color: '12,6,2', alphaMin: 0.15, alphaMax: 0.45, widthMin: 0.6, widthMax: 2.4, wave: s * 0.5, vertical: true });
    grain(b, w, h, r, { lines: 30, color: '120,78,40', alphaMin: 0.05, alphaMax: 0.14, widthMin: 0.5, widthMax: 1.5, wave: s * 0.4, vertical: true });
    // 溝: 暗い線と、その右下に光が当たる細い線
    for (let x = 1; x < cols; x++) {
      b.fillStyle = 'rgba(0,0,0,.38)'; b.fillRect(x * s - 1, 0, 1, h);
      b.fillStyle = 'rgba(255,210,150,.07)'; b.fillRect(x * s, 0, 1, h);
    }
    for (let y = 1; y < rows; y++) {
      b.fillStyle = 'rgba(0,0,0,.38)'; b.fillRect(0, y * s - 1, w, 1);
      b.fillStyle = 'rgba(255,210,150,.07)'; b.fillRect(0, y * s, w, 1);
    }
    // 四辺を少し暗く(箱の内側の影)
    const vg = b.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.75);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,.45)');
    b.fillStyle = vg;
    b.fillRect(0, 0, w, h);
    if (boards.size > 6) boards.clear();
    boards.set(key, bg);
  }
  c.drawImage(bg, 0, 0, w, h);
}

// キャンバスを CSS ピクセルサイズに合わせ、高解像度でくっきり描けるようにする
export function fitCanvas(cv, w, h) {
  const dpr = window.devicePixelRatio || 1;
  if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(h * dpr);
  }
  cv.style.width = `${w}px`;
  cv.style.height = `${h}px`;
  const c = cv.getContext('2d');
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  return c;
}
